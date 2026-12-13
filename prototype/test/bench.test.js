// Benchmark NFR-A2 trên server thật: ngày cao điểm 8.400 đơn (GD-05: 140 shipper × 2 ca × 30 điểm dừng).
// Đo (1) gán lô 8.400 đơn vào ca qua AS-01, kể cả bước phân lại đơn tràn, cộng sắp tuyến AS-12 cho ba ca;
//    (2) độ trễ một lệnh gán đơn lẻ (p50/p95/max), tuần tự và khi 20 lệnh chạy song song.
// Kết quả ghi vào bench/nfr-a2.json để Chương 8 trích dẫn. Đây là số đo trên máy chạy test, một tiến trình,
// dữ liệu trong bộ nhớ: chỉ là ước lượng dưới, không thay cho thử tải trên PostgreSQL thật (ghi rõ trong báo cáo).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import { createApp } from '../server.js';
import { POLICY } from '../testkit/helpers.js';

const N = 8400;
const LIMIT_BATCH_MS = 5 * 60 * 1000;
const LIMIT_P95_MS = 300;
const CHUNK = 500;

function peakDay() {
  let x = 20231215;
  const rnd = () => ((x = (x * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  const centres = { DD: [21.0145, 105.8255], HBT: [21.0080, 105.8530], TX: [20.9935, 105.8090] };
  const districts = Object.keys(centres);
  const orders = Array.from({ length: N }, (_, i) => {
    const d = districts[i % 3];
    const [lat, lng] = centres[d];
    return {
      id: `DH-${String(i + 1).padStart(5, '0')}`, shop: `Shop ${1 + (i % 40)}`, customer: `Khách ${i + 1}`, phone: `09${String(10000000 + i)}`,
      district: d, address: `Địa chỉ ${i + 1}`, lat: lat + (rnd() - 0.5) * 0.03, lng: lng + (rnd() - 0.5) * 0.03,
      preferredSlot: rnd() < 0.2 ? 'TOI' : 'ANY',
    };
  });
  return {
    now: '2026-12-15T06:00',
    stopsPerCourier: 30,
    hub: { name: 'Hub', lat: 21.0122, lng: 105.8240 },
    routeIds: { DD: 'TUY-DD', HBT: 'TUY-HBT', TX: 'TUY-TX' },
    shifts: [
      { id: 'SANG-15', date: '2026-12-15', slot: 'SANG', courierCount: 110 },
      { id: 'CHIEU-15', date: '2026-12-15', slot: 'CHIEU', courierCount: 110 },
      { id: 'TOI-15', date: '2026-12-15', slot: 'TOI', courierCount: 60 },
      { id: 'SANG-16', date: '2026-12-16', slot: 'SANG', courierCount: 110 },
    ],
    orders,
  };
}

async function start(seed) {
  const app = createApp({ seed, policy: POLICY });
  await new Promise((r) => app.server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  const post = async (path, body, role = 'dispatcher') => {
    const res = await fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json', 'x-role': role, 'x-actor': 'bench' }, body: JSON.stringify(body ?? {}) });
    return res.json();
  };
  const get = async (path, role = 'manager') => (await fetch(base + path, { headers: { 'x-role': role } })).json();
  return { app, post, get, close: () => new Promise((r) => app.server.close(r)) };
}

const pctl = (arr, p) => { const s = [...arr].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1)]; };
const round = (v) => Math.round(v * 100) / 100;
const chunks = (arr, n) => Array.from({ length: Math.ceil(arr.length / n) }, (_, i) => arr.slice(i * n, (i + 1) * n));

test('NFR-A2: gán lô 8.400 đơn ≤ 5 phút, lệnh gán đơn lẻ p95 ≤ 300 ms', { timeout: LIMIT_BATCH_MS + 60_000 }, async () => {
  const seed = peakDay();

  // (1) Gán lô: đợt 1 vào SANG, đơn tràn phân lại sang CHIEU rồi TOI, theo lô 500 đơn mỗi request
  const A = await start(seed);
  let pending = seed.orders.map((o) => o.id);
  const stages = [];
  const t0 = performance.now();
  for (const shiftId of ['SANG-15', 'CHIEU-15', 'TOI-15']) {
    const ts = performance.now();
    const next = [];
    const sum = { ASSIGNED: 0, QUEUED: 0, rejected: 0 };
    for (const part of chunks(pending, CHUNK)) {
      const r = await A.post(`/api/shifts/${shiftId}/assignments`, { orderIds: part });
      assert.equal(r.ok, true);
      for (const k of Object.keys(sum)) sum[k] += r.summary[k];
      for (const x of r.results) if (x.result !== 'ASSIGNED') next.push(x.orderId);
    }
    stages.push({ shiftId, requests: Math.ceil(pending.length / CHUNK), input: pending.length, ...sum, ms: round(performance.now() - ts) });
    pending = next;
  }
  const assignMs = performance.now() - t0;
  const tr = performance.now();
  const routes = {};
  for (const shiftId of ['SANG-15', 'CHIEU-15', 'TOI-15']) {
    const r = await A.post(`/api/shifts/${shiftId}/route-plan`);
    routes[shiftId] = { routes: r.routes.length, stops: r.stops };
  }
  const routeMs = performance.now() - tr;
  // (1b) Tua đồng hồ qua hết ca Sáng: 3.300 đơn chưa nhận hàng cùng đến hạn, bộ hẹn giờ chạy #16 cho từng đơn
  const tc = performance.now();
  const clock = await A.post('/api/demo/clock', { to: '2026-12-15T12:00' }, 'manager');
  const shiftEnd = { orders: clock.fired.length, ms: round(performance.now() - tc) };
  assert.equal(clock.fired.length, 3300);
  assert.ok(clock.fired.every((e) => e.transition === 16));
  const kpi = await A.get('/api/kpi');
  await A.close();

  const assigned = stages.reduce((n, s) => n + s.ASSIGNED, 0);
  assert.equal(kpi.r1Violations, 0);
  assert.equal(assigned + pending.length, N);
  assert.equal(assigned, 3300 + 3300 + 1350, 'đơn mới không dùng 450 chỗ dự phòng ca Tối');

  // (2) Lệnh đơn lẻ trên trạng thái đủ 8.400 đơn: 300 lệnh tuần tự, rồi 300 lệnh theo đợt 20 song song
  const B = await start(seed);
  const shiftsFor = ['SANG-15', 'CHIEU-15', 'TOI-15'];
  const seq = [];
  for (let i = 0; i < 300; i++) {
    const t = performance.now();
    const r = await B.post(`/api/shifts/${shiftsFor[i % 3]}/assignments`, { orderId: seed.orders[i].id });
    seq.push(performance.now() - t);
    assert.equal(r.ok, true);
  }
  const conc = [];
  for (let i = 300; i < 600; i += 20) {
    await Promise.all(Array.from({ length: 20 }, async (_, j) => {
      const t = performance.now();
      const r = await B.post(`/api/shifts/${shiftsFor[(i + j) % 3]}/assignments`, { orderId: seed.orders[i + j].id });
      conc.push(performance.now() - t);
      assert.equal(r.ok, true);
    }));
  }
  await B.close();

  const single = {
    sequential: { n: seq.length, p50: round(pctl(seq, 50)), p95: round(pctl(seq, 95)), max: round(Math.max(...seq)) },
    concurrent20: { n: conc.length, p50: round(pctl(conc, 50)), p95: round(pctl(conc, 95)), max: round(Math.max(...conc)) },
  };
  const batch = { orders: N, chunkSize: CHUNK, stages, assignMs: round(assignMs), routePlanMs: round(routeMs), totalMs: round(assignMs + routeMs), assigned, stillPending: pending.length, routes, shiftEnd };
  const pass = batch.totalMs <= LIMIT_BATCH_MS && single.sequential.p95 <= LIMIT_P95_MS && single.concurrent20.p95 <= LIMIT_P95_MS;
  const report = {
    nfr: 'NFR-A2',
    measuredAt: new Date().toISOString(),
    environment: { node: process.version, platform: `${os.type()} ${os.release()} ${os.arch()}`, cpu: os.cpus()[0]?.model?.trim(), cores: os.cpus().length, memoryGB: round(os.totalmem() / 2 ** 30) },
    setup: 'Một tiến trình node server.js, dữ liệu trong bộ nhớ, gọi qua HTTP localhost. 4 ca: SANG/CHIEU 110 shipper, TOI 60 shipper, 30 điểm dừng/shipper (GD-04, GD-05); dự phòng ca Tối 0,25.',
    thresholds: { batchMs: LIMIT_BATCH_MS, singleP95Ms: LIMIT_P95_MS },
    batch,
    single,
    r1Violations: kpi.r1Violations,
    pass,
    caveat: 'Ước lượng trên prototype: không có độ trễ mạng, khóa dòng và ghi đĩa của PostgreSQL. Chỉ chứng minh thuật toán đặt chỗ và sắp tuyến không phải nút thắt.',
  };
  fs.mkdirSync(new URL('../bench/', import.meta.url), { recursive: true });
  fs.writeFileSync(new URL('../bench/nfr-a2.json', import.meta.url), `${JSON.stringify(report, null, 2)}\n`);

  assert.ok(batch.totalMs <= LIMIT_BATCH_MS, `gán lô + sắp tuyến ${batch.totalMs} ms`);
  assert.ok(single.sequential.p95 <= LIMIT_P95_MS, `p95 tuần tự ${single.sequential.p95} ms`);
  assert.ok(single.concurrent20.p95 <= LIMIT_P95_MS, `p95 song song ${single.concurrent20.p95} ms`);
});
