// Mock REST API (TN-01: một tiến trình Node) + phục vụ giao diện web trong public/.
// Mỗi endpoint /api/* ứng với đúng một Application Service AS-01..AS-13 (glossary mục 3.2).
// Vai trò gửi qua header X-Role (dispatcher | courier | customer | care | manager | hub), người thao tác qua X-Actor.
// Không xác thực thật (ngoài phạm vi, requirements.md mục 5). Dữ liệu giữ trong bộ nhớ (TN-02 mô phỏng).
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as M from './domain/orderStateMachine.js';
import { computeKpi } from './domain/kpi.js';
import { relay, maskPhone } from './domain/notificationGateway.js';
import { DomainError } from './domain/errors.js';
import { addHours } from './domain/time.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(ROOT, 'public');
// Mã phiên bản giao diện: đổi khi file trong public/ đổi; màn hình đang mở thấy mã khác thì tự tải lại trang
const BUILD = crypto.createHash('sha1')
  .update(fs.readdirSync(PUBLIC).filter((f) => /\.(js|css|html)$/.test(f)).sort().map((f) => fs.readFileSync(path.join(PUBLIC, f), 'utf8')).join('\n'))
  .digest('hex').slice(0, 10);
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
// Địa chỉ https cho mã QR: PUBLIC_URL đặt tay (đường hầm), hoặc RENDER_EXTERNAL_URL do Render tự cấp
const publicUrl = () => (process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || '').replace(/\/+$/, '') || null;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png' };

/** Địa chỉ IPv4 trong mạng LAN / Hotspot của máy chạy server, để điện thoại quét QR vào được. */
export function lanHosts(port) {
  const virtual = /vEthernet|VirtualBox|VMware|WSL|Hyper-V|docker|br-|veth|utun|Loopback/i;
  const out = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const a of list ?? []) {
      if ((a.family === 'IPv4' || a.family === 4) && !a.internal) out.push({ name, url: `http://${a.address}:${port}`, virtual: virtual.test(name) });
    }
  }
  return out.sort((x, y) => Number(x.virtual) - Number(y.virtual));
}

/** Che số điện thoại trên app shipper sau khi đơn kết thúc (NFR-S1). */
export function orderView(o, role) {
  if (role === 'courier' && M.TERMINAL.has(o.status)) return { ...o, phone: maskPhone(o.phone) };
  return { ...o };
}

function stateView(s, role) {
  return {
    now: s.now,
    policy: s.policy,
    policyVersion: s.policyVersion,
    policyLog: s.policyLog,
    stopsPerCourier: s.stopsPerCourier,
    shifts: s.shiftOrder.map((id) => M.shiftView(s, id)),
    orders: Object.values(s.orders).map((o) => ({ ...orderView(o, role), budget: M.budgetView(s, o.id) })),
    attempts: s.attempts,
    pods: s.pods,
    collects: Object.values(s.collects),
    receipts: Object.values(s.receipts),
    routes: s.routes,
    routeStale: s.routeStale,
    mailbox: s.mailbox,
    notifier: { down: s.notifier.down },
    outbox: { cursor: s.outbox.cursor, pending: s.events.length - s.outbox.cursor },
    // Đơn hết ca chưa nhận hàng (#16) mất shiftId; giữ dấu ca cũ để app Shipper ghi vào lịch sử "trả kho"
    shiftEndRequeues: s.events.filter((e) => e.transition === 16).map((e) => ({ orderId: e.orderId, shiftId: e.data.shiftId, at: e.at })),
    eventCount: s.events.length,
    recentEvents: s.events.slice(-40).reverse(),
  };
}

export function createApp({ seed = readJson('data/seed.json'), policy = readJson('config/policy.json') } = {}) {
  let s = M.createState(seed, policy);
  const reset = () => { s = M.createState(seed, policy); return s; };

  // Đồng bộ nhiều thiết bị (công cụ demo, không phải Application Service): Server-Sent Events.
  // Sau mỗi lệnh POST thành công, mọi màn hình đang mở nhận { rev, now, path, actorRole, client } và tự tải lại trạng thái.
  // Proxy giữ luồng SSE (đường hầm cloudflared nhanh): màn hình chuyển sang hỏi định kỳ GET /api/stream?since=<rev>.
  const clients = new Set(); // { res, kind: 'desk' | 'mobile', role, id }
  const pollers = new Map(); // id → { kind, role, id, seen }: màn hình hỏi định kỳ, quá 8 giây không hỏi coi như rời đi
  const log = []; // 50 sự kiện 'change' gần nhất cho màn hình hỏi định kỳ
  let rev = 0;
  const online = () => {
    const t = Date.now();
    for (const [id, p] of pollers) if (t - p.seen > 8000) pollers.delete(id);
    return [...clients, ...pollers.values()];
  };
  const presence = () => {
    const list = online();
    const byRole = {};
    for (const c of list) if (c.role) byRole[c.role] = (byRole[c.role] ?? 0) + 1;
    return { total: list.length, mobile: list.filter((c) => c.kind === 'mobile').length, byRole };
  };
  const broadcast = (info) => {
    const ev = { rev, build: BUILD, now: s.now, connected: presence(), ...info };
    if (ev.type === 'change') { log.push(ev); if (log.length > 50) log.shift(); }
    const msg = `data: ${JSON.stringify(ev)}\n\n`;
    for (const c of clients) c.res.write(msg);
  };
  function openStream(req, res, url) {
    const q = url.searchParams;
    const c = { res, kind: q.get('kind') === 'mobile' ? 'mobile' : 'desk', role: q.get('role') || null, id: q.get('client') || null };
    if (q.has('since')) { // hỏi định kỳ: trả JSON các thay đổi sau rev đã biết
      const since = Number(q.get('since')) || 0;
      const isNew = c.id && !online().some((x) => x.id === c.id);
      for (const x of clients) if (c.id && x.id === c.id) { clients.delete(x); x.res.end(); } // luồng SSE bị proxy giữ lại
      if (c.id) pollers.set(c.id, { kind: c.kind, role: c.role, id: c.id, seen: Date.now() });
      if (isNew) broadcast({ type: 'presence', client: c.id });
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
      return res.end(JSON.stringify({ ok: true, rev, build: BUILD, now: s.now, connected: presence(), events: log.filter((e) => e.rev > since) }));
    }
    res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-cache, no-transform', connection: 'keep-alive', 'x-accel-buffering': 'no' });
    pollers.delete(c.id);
    clients.add(c);
    res.write('retry: 2000\n\n');
    broadcast({ type: 'presence', client: c.id });
    req.on('close', () => { clients.delete(c); broadcast({ type: 'presence', client: c.id }); });
  }
  const ping = setInterval(() => { for (const c of clients) c.res.write(': ping\n\n'); }, 20000);
  ping.unref();

  const ok = (res, role, extra = {}) => ({ ok: true, now: s.now, ...res, ...(res.order ? { order: orderView(res.order, role) } : {}), ...extra });

  // [method, regex, handler(ctx, params, body)] — trả object; DomainError được đổi thành HTTP status
  const routes = [
    ['POST', /^\/api\/shifts\/([^/]+)\/assignments$/, (c, [shiftId], b) => {
      if (Array.isArray(b.orderIds)) return { ok: true, now: s.now, ...M.assignBatch(s, c, shiftId, b.orderIds) }; // AS-01 (lô)
      return ok(M.assignToShift(s, c, shiftId, b.orderId), c.role); // AS-01
    }],
    ['POST', /^\/api\/orders\/([^/]+)\/attempts$/, (c, [id], b) => ok(M.startAttempt(s, c, id, b), c.role)], // AS-02
    ['POST', /^\/api\/orders\/([^/]+)\/pod$/, (c, [id], b) => ok(M.recordPod(s, c, id, b), c.role)], // AS-03
    ['POST', /^\/api\/orders\/([^/]+)\/failures$/, (c, [id], b) => ok(M.recordFailure(s, c, id, b), c.role)], // AS-04
    ['GET', /^\/api\/orders\/([^/]+)\/reschedule$/, (c, [id]) => ({ ok: true, now: s.now, ...M.rescheduleOptions(s, c, id) })], // AS-05 GET
    ['POST', /^\/api\/orders\/([^/]+)\/reschedule$/, (c, [id], b) => ok(M.reschedule(s, c, id, b), c.role)], // AS-05 POST
    ['POST', /^\/api\/orders\/([^/]+)\/budget-exceptions$/, (c, [id]) => ok(M.approveException(s, c, id), c.role)], // AS-06
    ['POST', /^\/api\/orders\/([^/]+)\/return$/, (c, [id], b) => ok(M.requestReturn(s, c, id, b), c.role)], // AS-07
    ['POST', /^\/api\/receipts$/, (c, _p, b) => ok(M.confirmReceipt(s, c, b), c.role)], // AS-08
    ['GET', /^\/api\/orders\/([^/]+)\/events$/, (c, [id]) => ({ ok: true, now: s.now, ...M.orderEvents(s, c, id) })], // AS-09
    ['GET', /^\/api\/kpi$/, (c) => { // AS-10
      if (!M.AS_ROLES['AS-10'].includes(c.role)) throw new DomainError('ERR_ROLE', `Vai trò "${c.role}" không được gọi AS-10`);
      return { ok: true, ...computeKpi(s) };
    }],
    ['POST', /^\/api\/admin\/policy$/, (c, _p, b) => ({ ok: true, now: s.now, ...M.updatePolicy(s, c, b) })], // AS-11
    ['POST', /^\/api\/shifts\/([^/]+)\/route-plan$/, (c, [shiftId]) => ({ ok: true, now: s.now, shiftId, ...M.planRoute(s, c, shiftId) })], // AS-12
    ['POST', /^\/api\/orders\/([^/]+)\/exchanges$/, (c, [id]) => ok(M.createExchange(s, c, id), c.role)], // AS-13

    // Công cụ demo (không phải Application Service): xem trạng thái, đặt lại, tua đồng hồ, giả lập SMS lỗi
    ['GET', /^\/api\/state$/, (c) => ({ ok: true, ...stateView(s, c.role) })],
    ['GET', /^\/api\/mailbox$/, () => ({ ok: true, now: s.now, mailbox: s.mailbox, outboxPending: s.events.length - s.outbox.cursor })],
    ['POST', /^\/api\/demo\/reset$/, () => { reset(); return { ok: true, now: s.now }; }],
    ['POST', /^\/api\/demo\/clock$/, (_c, _p, b) => {
      const to = b.to ?? (Number.isFinite(b.advanceH) ? addHours(s.now, b.advanceH) : undefined);
      const r = M.advanceClock(s, to);
      return { ok: true, now: r.now, fired: r.fired };
    }],
    ['POST', /^\/api\/demo\/notifier$/, (_c, _p, b) => { s.notifier.down = Boolean(b.down); return { ok: true, notifier: { down: s.notifier.down } }; }],
    ['GET', /^\/api\/demo\/hosts$/, (_c, _p, _b, req) => {
      const port = Number((req.headers.host ?? '').split(':')[1]) || server.address()?.port || 80;
      return { ok: true, publicUrl: publicUrl(), hosts: process.env.RENDER ? [] : lanHosts(port) /* trên Render IP nội bộ không mở được từ điện thoại */, connected: presence() };
    }],
  ];

  async function handle(req, res) {
    const url = new URL(req.url, 'http://localhost');
    if (!url.pathname.startsWith('/api/')) return serveStatic(url.pathname, res);
    if (req.method === 'GET' && url.pathname === '/api/stream') return openStream(req, res, url);
    const ctx = { role: (req.headers['x-role'] || '').toString().trim() || null, actor: (req.headers['x-actor'] || '').toString().trim() || null };
    let status = 200;
    let payload;
    try {
      const route = routes.find(([m, re]) => m === req.method && re.test(url.pathname));
      if (!route) throw new DomainError('ERR_NOT_FOUND', `Không có endpoint ${req.method} ${url.pathname}`);
      const params = route[1].exec(url.pathname).slice(1).map(decodeURIComponent);
      const body = req.method === 'POST' ? await readBody(req) : {};
      payload = route[2](ctx, params, body, req);
      if (req.method === 'POST') relay(s); // ADR-003: phát outbox sau khi lệnh đã ghi xong
      payload.outboxPending = s.events.length - s.outbox.cursor;
    } catch (e) {
      if (!(e instanceof DomainError)) {
        console.error(e);
        status = 500;
        payload = { ok: false, error: { code: 'ERR_INTERNAL', message: e.message } };
      } else {
        status = e.http;
        payload = { ok: false, error: { code: e.code, message: e.message } };
      }
    }
    const json = JSON.stringify(payload);
    res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    res.end(json);
    if (req.method === 'POST' && status === 200) {
      rev++;
      const client = (req.headers['x-client'] || '').toString() || null;
      const from = client ? (online().find((c) => c.id === client)?.kind ?? null) : null; // 'mobile' | 'desk' | null (kịch bản, curl)
      broadcast({ type: 'change', path: url.pathname, actorRole: ctx.role, client, from });
    }
  }

  const server = http.createServer((req, res) => {
    handle(req, res).catch((e) => { console.error(e); res.writeHead(500); res.end(); });
  });
  // Đóng server thì đóng luôn các luồng SSE, nếu không server.close() chờ mãi (node --test bị treo)
  const close = server.close.bind(server);
  server.close = (cb) => {
    clearInterval(ping);
    for (const c of clients) c.res.end();
    clients.clear();
    return close(cb);
  };
  return { server, get state() { return s; }, reset, presence };
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > 5e6) { reject(new DomainError('ERR_BAD_REQUEST', 'Thân request quá lớn')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) return resolve({});
      try {
        const v = JSON.parse(raw);
        if (v === null || typeof v !== 'object' || Array.isArray(v)) throw new Error();
        resolve(v);
      } catch {
        reject(new DomainError('ERR_BAD_REQUEST', 'Thân request phải là JSON object'));
      }
    });
    req.on('error', reject);
  });
}

function serveStatic(pathname, res) {
  const rel = pathname === '/' ? 'index.html' : decodeURIComponent(pathname).replace(/^\/+/, '');
  const file = path.resolve(PUBLIC, rel);
  if (!file.startsWith(PUBLIC + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    return res.end('Không tìm thấy');
  }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
  fs.createReadStream(file).pipe(res);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const port = Number(process.env.PORT) || 3000;
  const host = process.env.HOST || '0.0.0.0'; // 0.0.0.0: điện thoại cùng Wi-Fi / Hotspot truy cập được
  createApp().server.listen(port, host, () => {
    console.log(`L&T Express prototype: http://localhost:${port}`);
    for (const h of lanHosts(port).filter((x) => !x.virtual)) console.log(`  Điện thoại cùng mạng (${h.name}): ${h.url}`);
    if (publicUrl()) console.log(`  Địa chỉ công khai: ${publicUrl()}`);
    console.log('Dừng: Ctrl+C. Chạy test: node --test');
  });
}
