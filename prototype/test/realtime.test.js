// Test công cụ demo nhiều thiết bị: luồng SSE /api/stream, /api/demo/hosts, file PWA, và bộ sinh mã QR public/qr.js.
// Không phải Application Service, nên không đụng tới 13 dịch vụ hay domain/.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../server.js';
import { qrMatrix, qrSvg, rsGenerator, rsRemainder, formatBits } from '../public/qr.js';

let app;
let base;
before(async () => {
  app = createApp();
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${app.server.address().port}`;
});
after(() => new Promise((resolve) => app.server.close(resolve)));

/** Mở một luồng SSE; trả về hàng đợi sự kiện và hàm chờ sự kiện thỏa điều kiện. */
function openStream(query) {
  const events = [];
  const waiters = [];
  let buf = '';
  const req = http.get(`${base}/api/stream?${query}`, (res) => {
    res.setEncoding('utf8');
    res.on('data', (chunk) => {
      buf += chunk;
      let k;
      while ((k = buf.indexOf('\n\n')) !== -1) {
        const block = buf.slice(0, k);
        buf = buf.slice(k + 2);
        const data = block.split('\n').filter((l) => l.startsWith('data: ')).map((l) => l.slice(6)).join('\n');
        if (!data) continue;
        const ev = JSON.parse(data);
        events.push(ev);
        for (const w of [...waiters]) if (w.pred(ev)) { waiters.splice(waiters.indexOf(w), 1); w.resolve(ev); }
      }
    });
  });
  req.on('error', () => {});
  const next = (pred, ms = 2000) => {
    const hit = events.find(pred);
    if (hit) return Promise.resolve(hit);
    return new Promise((resolve, reject) => {
      const w = { pred, resolve };
      waiters.push(w);
      setTimeout(() => reject(new Error('Hết thời gian chờ sự kiện SSE')), ms).unref();
    });
  };
  return { events, next, close: () => req.destroy(), res: () => req };
}

const post = (path, body, headers = {}) => fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body ?? {}) });

describe('Đồng bộ nhiều thiết bị qua SSE', () => {
  test('thiết bị kết nối được đếm theo loại và vai trò', async () => {
    const phone = openStream('client=dt-1&kind=mobile&role=courier');
    const ev = await phone.next((e) => e.type === 'presence' && e.client === 'dt-1');
    assert.equal(ev.connected.total, 1);
    assert.equal(ev.connected.mobile, 1);
    assert.deepEqual(ev.connected.byRole, { courier: 1 });
    const desk = openStream('client=lap-1&kind=desk&role=dispatcher');
    const ev2 = await phone.next((e) => e.type === 'presence' && e.client === 'lap-1');
    assert.equal(ev2.connected.total, 2);
    desk.close();
    const ev3 = await phone.next((e) => e.type === 'presence' && e.client === 'lap-1' && e.connected.total === 1);
    assert.equal(ev3.connected.mobile, 1);
    phone.close();
  });

  test('lệnh POST thành công phát sự kiện change có rev tăng dần, đường dẫn, vai trò và mã thiết bị gửi', async () => {
    const phone = openStream('client=dt-2&kind=mobile&role=courier');
    await phone.next((e) => e.client === 'dt-2');
    await post('/api/demo/reset', {}, { 'x-role': 'manager', 'x-client': 'lap-9' });
    const a = await phone.next((e) => e.type === 'change' && e.path === '/api/demo/reset');
    assert.equal(a.client, 'lap-9');
    assert.equal(a.actorRole, 'manager');
    assert.equal(a.from, null, 'thiết bị gửi chưa mở luồng đồng bộ thì không rõ nguồn');
    const r = await post('/api/shifts/SANG-15/assignments', { orderId: 'DH-001' }, { 'x-role': 'dispatcher' });
    assert.equal(r.status, 200);
    const b = await phone.next((e) => e.type === 'change' && e.path === '/api/shifts/SANG-15/assignments');
    assert.equal(b.rev, a.rev + 1);
    assert.equal(b.now, '2026-12-15T07:00');
    phone.close();
  });

  test('lệnh bị từ chối không phát sự kiện (không làm các màn hình khác tải lại vô ích)', async () => {
    const phone = openStream('client=dt-3&kind=mobile&role=courier');
    await phone.next((e) => e.client === 'dt-3');
    const bad = await post('/api/orders/DH-001/pod', {}, { 'x-role': 'courier' });
    assert.notEqual(bad.status, 200);
    await post('/api/demo/notifier', { down: false }, { 'x-role': 'manager', 'x-client': 'dt-3' });
    const ev = await phone.next((e) => e.type === 'change');
    assert.equal(ev.path, '/api/demo/notifier', 'sự kiện đầu tiên phải là lệnh thành công, không phải lệnh POD bị từ chối');
    assert.equal(ev.from, 'mobile', 'lệnh gửi từ điện thoại đang kết nối được gắn nguồn mobile');
    phone.close();
  });

  test('hỏi định kỳ ?since= (khi proxy giữ luồng SSE): được đếm trực tuyến, nhận thay đổi sau rev đã biết, gắn nguồn mobile', async () => {
    const ask = async (since) => (await fetch(`${base}/api/stream?since=${since}&client=dt-4&kind=mobile&role=customer`)).json();
    const first = await ask(0);
    assert.equal(first.ok, true);
    assert.equal(first.connected.byRole.customer, 1, 'màn hình hỏi định kỳ được đếm như đang kết nối');
    const desk = openStream('client=lap-4&kind=desk&role=desk');
    await desk.next((e) => e.client === 'lap-4');
    await post('/api/demo/notifier', { down: false }, { 'x-role': 'manager', 'x-client': 'dt-4' });
    const ev = await desk.next((e) => e.type === 'change' && e.client === 'dt-4');
    assert.equal(ev.from, 'mobile', 'lệnh từ điện thoại đang hỏi định kỳ vẫn được gắn nguồn mobile');
    const next = await ask(first.rev);
    assert.equal(next.rev, first.rev + 1);
    assert.deepEqual(next.events.map((e) => e.path), ['/api/demo/notifier']);
    assert.deepEqual((await ask(next.rev)).events, [], 'không trả lại sự kiện đã nhận');
    desk.close();
  });

  test('GET /api/demo/hosts trả địa chỉ LAN để điện thoại quét QR', async () => {
    const r = await (await fetch(`${base}/api/demo/hosts`)).json();
    assert.equal(r.ok, true);
    assert.ok(Array.isArray(r.hosts));
    for (const h of r.hosts) assert.match(h.url, /^http:\/\/\d+\.\d+\.\d+\.\d+:\d+$/);
    assert.ok('publicUrl' in r);
  });

  test('phục vụ qr.js và manifest PWA với đúng kiểu nội dung', async () => {
    const js = await fetch(`${base}/qr.js`);
    assert.equal(js.status, 200);
    assert.match(js.headers.get('content-type'), /javascript/);
    const mf = await fetch(`${base}/manifest.json`);
    assert.equal(mf.status, 200);
    const m = await mf.json();
    assert.equal(m.display, 'standalone');
    assert.match(m.start_url, /mode=mobile/);
    assert.ok(m.icons.some((i) => i.sizes === '512x512'));
  });
});

// ---------------------------------------------------------------- QR: kiểm bằng giá trị chuẩn và bộ giải mã độc lập
const GF_EXP = [];
const GF_LOG = [];
for (let i = 0, x = 1; i < 255; i++) { GF_EXP[i] = x; GF_LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11d; }
const gmul = (a, b) => (a && b ? GF_EXP[(GF_LOG[a] + GF_LOG[b]) % 255] : 0);

/** Giải mã một ma trận QR chế độ byte: dựng lại vùng chức năng theo chuẩn, đọc định dạng, bỏ mặt nạ, kiểm hội chứng RS, đọc chuỗi. */
function decode(q) {
  const n = q.size, ver = (n - 17) / 4, M = q.modules;
  const fn = Array.from({ length: n }, () => new Array(n).fill(false));
  const mark = (x0, y0, w, h) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (x >= 0 && y >= 0 && x < n && y < n) fn[y][x] = true; };
  mark(0, 0, 9, 9); mark(n - 8, 0, 8, 9); mark(0, n - 8, 9, 8); // ô dò + vạch phân cách + vùng định dạng
  mark(6, 0, 1, n); mark(0, 6, n, 1);
  if (ver >= 2) {
    const cnt = Math.floor(ver / 7) + 2;
    const step = Math.ceil((ver * 4 + 4) / (cnt * 2 - 2)) * 2;
    const pos = [6];
    for (let p = n - 7; pos.length < cnt; p -= step) pos.splice(1, 0, p);
    const last = pos.length - 1;
    pos.forEach((x, i) => pos.forEach((y, j) => {
      if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return; // trùng ô dò
      mark(x - 2, y - 2, 5, 5);
    }));
  }
  if (ver >= 7) { mark(n - 11, 0, 3, 6); mark(0, n - 11, 6, 3); }
  // Định dạng: đọc bản sao quanh ô dò trên-trái, đối chiếu với 32 tổ hợp hợp lệ
  let f = 0;
  const seq = [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]];
  seq.forEach(([x, y], i) => { if (M[y][x]) f |= 1 << i; });
  let f2 = 0;
  for (let i = 0; i < 8; i++) if (M[8][n - 1 - i]) f2 |= 1 << i;
  for (let i = 8; i < 15; i++) if (M[n - 15 + i][8]) f2 |= 1 << i;
  assert.equal(f, f2, 'hai bản sao thông tin định dạng phải giống nhau');
  let ecl, mask;
  for (const e of ['L', 'M', 'Q', 'H']) for (let m = 0; m < 8; m++) if (formatBits(e, m) === f) { ecl = e; mask = m; }
  assert.ok(ecl, 'thông tin định dạng không hợp lệ');
  assert.equal(M[n - 8][8], true, 'module tối cố định');
  const maskFn = [(x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
    (x, y) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
    (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0][mask];
  const bits = [];
  let upward = true;
  for (let c = n - 1; c > 0; c -= 2) {
    if (c === 6) c--;
    for (let k = 0; k < n; k++) {
      const y = upward ? n - 1 - k : k;
      for (const x of [c, c - 1]) if (!fn[y][x]) bits.push(M[y][x] !== maskFn(x, y) ? 1 : 0);
    }
    upward = !upward;
  }
  const words = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) words.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
  // Tách khối theo bảng chuẩn (phiên bản ≤ 10)
  const T = { L: [[1, 19, 7], [1, 34, 10], [1, 55, 15], [1, 80, 20], [1, 108, 26], [2, 68, 18], [2, 78, 20], [2, 97, 24], [2, 116, 30], [4, 86, 18]],
    M: [[1, 16, 10], [1, 28, 16], [1, 44, 26], [2, 32, 18], [2, 43, 24], [4, 27, 16], [4, 31, 18], [4, 39, 22], [5, 36, 22], [5, 43, 26]] }[ecl];
  assert.ok(T, `test chỉ có bảng khối cho L/M, nhận ${ecl}`);
  const [nb, , eccLen] = T[ver - 1];
  const total = Math.floor(words.length);
  const shortTotal = Math.floor(total / nb);
  const nShort = nb - (total % nb);
  const blocks = Array.from({ length: nb }, (_, j) => new Array(shortTotal + (j < nShort ? 0 : 1)));
  let k = 0;
  for (let i = 0; i < shortTotal - eccLen; i++) for (let j = 0; j < nb; j++) blocks[j][i] = words[k++];
  for (let j = nShort; j < nb; j++) blocks[j][shortTotal - eccLen] = words[k++];
  for (let i = 0; i < eccLen; i++) for (let j = 0; j < nb; j++) blocks[j][blocks[j].length - eccLen + i] = words[k++];
  const data = [];
  for (const b of blocks) {
    for (let r = 0; r < eccLen; r++) { // hội chứng: đa thức khối tại α^r phải bằng 0
      let s = 0;
      for (const w of b) s = gmul(s, GF_EXP[r]) ^ w;
      assert.equal(s, 0, `hội chứng RS thứ ${r} khác 0`);
    }
    data.push(...b.slice(0, b.length - eccLen));
  }
  const bitsOf = data.flatMap((w) => [7, 6, 5, 4, 3, 2, 1, 0].map((i) => (w >>> i) & 1));
  const read = (p, len) => bitsOf.slice(p, p + len).reduce((a, b) => (a << 1) | b, 0);
  assert.equal(read(0, 4), 0b0100, 'chế độ byte');
  const cntBits = ver <= 9 ? 8 : 16;
  const len = read(4, cntBits);
  const bytes = Array.from({ length: len }, (_, i) => read(4 + cntBits + i * 8, 8));
  return { text: new TextDecoder().decode(new Uint8Array(bytes)), ecl, mask, ver };
}

describe('Mã QR offline (public/qr.js)', () => {
  test('Reed–Solomon khớp ví dụ chuẩn "HELLO WORLD" 1-M', () => {
    const data = [32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17];
    assert.deepEqual(rsRemainder(data, rsGenerator(10)), [196, 35, 39, 119, 235, 215, 231, 226, 93, 23]);
  });

  test('15 bit định dạng khớp bảng chuẩn', () => {
    const b = (s) => parseInt(s, 2);
    assert.equal(formatBits('M', 0), b('101010000010010'));
    assert.equal(formatBits('M', 5), b('100000011001110'));
    assert.equal(formatBits('L', 0), b('111011111000100'));
    assert.equal(formatBits('L', 4), b('110011000101111'));
  });

  const samples = [
    'http://192.168.1.23:3000/?mode=mobile&role=courier',
    'http://192.168.137.1:3000/?mode=mobile&role=customer&order=DH-007',
    'https://lt-express-demo.onrender.com/?mode=mobile&role=hub',
    'Xin chào L&T Express',
    'x'.repeat(200),
  ];
  for (const s of samples) {
    test(`giải mã lại đúng chuỗi gốc (${s.length} byte)`, () => {
      const q = qrMatrix(s);
      const d = decode(q);
      assert.equal(d.text, s);
      assert.equal(d.mask, q.mask);
      assert.equal(d.ver, q.version);
    });
  }

  test('mức L cũng giải mã được, và chuỗi quá dài bị báo lỗi rõ ràng', () => {
    assert.equal(decode(qrMatrix('http://10.0.0.5:3000/?mode=mobile&role=care', 'L')).text, 'http://10.0.0.5:3000/?mode=mobile&role=care');
    assert.throws(() => qrMatrix('y'.repeat(400)), /quá dài/);
  });

  test('SVG có lề trắng 4 module', () => {
    const q = qrMatrix('abc');
    const svg = qrSvg('abc');
    assert.match(svg, new RegExp(`viewBox="0 0 ${q.size + 8} ${q.size + 8}"`));
  });
});
