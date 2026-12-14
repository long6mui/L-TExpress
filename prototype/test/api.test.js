// Test tích hợp API: chạy server thật trên cổng ngẫu nhiên, đi hết S1..S6 (cùng file kịch bản với giao diện),
// cộng gán đồng thời qua HTTP, mã lỗi tầng giao tiếp, che số điện thoại, OTP và token, các lớp vá bảo mật và phục vụ file tĩnh.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server.js';
import { SCENARIOS, runScenario } from '../public/scenarios.js';

let app;
let base;

before(async () => {
  app = createApp();
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${app.server.address().port}`;
});
after(() => new Promise((resolve) => app.server.close(resolve)));

async function call(method, path, { role, actor, body, raw, headers: extra = {} } = {}) {
  const headers = { 'content-type': 'application/json', ...extra };
  if (role) headers['x-role'] = role;
  if (actor) headers['x-actor'] = actor;
  const res = await fetch(base + path, { method, headers, body: method === 'GET' ? undefined : raw ?? JSON.stringify(body ?? {}) });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* file tĩnh */ }
  return { status: res.status, json, text, type: res.headers.get('content-type'), headers: res.headers };
}
/** Công cụ demo chỉ cho quản lý (đặt lại, tua đồng hồ, giả lập SMS lỗi). */
const demo = (path, body = {}) => call('POST', path, { role: 'manager', actor: 'ql-01', body });
const otpFor = async (id) => (await call('GET', '/api/mailbox', { role: 'customer' })).json.mailbox.filter((m) => m.orderId === id && m.kind === 'OTP').at(-1)?.otp;

describe('Kịch bản S1–S6 qua HTTP (public/scenarios.js)', () => {
  for (const sc of SCENARIOS) {
    test(`${sc.id}: ${sc.title}`, async () => {
      const results = await runScenario(sc, { base });
      const problems = results.flatMap((r, i) => r.problems.map((p) => `bước ${i + 1} "${sc.steps[i].say}": ${p}`));
      assert.deepEqual(problems, []);
      assert.equal(results.length, sc.steps.length);
    });
  }

  test('các kịch bản cùng nhau dùng đủ 14 Application Service', () => {
    const used = new Set(SCENARIOS.flatMap((sc) => sc.steps.map((s) => s.as).filter(Boolean)));
    assert.deepEqual([...used].sort(), Array.from({ length: 14 }, (_, i) => `AS-${String(i + 1).padStart(2, '0')}`));
  });
});

describe('R1 qua HTTP: gán đồng thời', () => {
  test('6 lệnh gán song song tranh 1 chỗ cuối của SANG-15: đúng 1 ASSIGNED, 5 QUEUED, reserved = capacity', async () => {
    await demo('/api/demo/reset');
    await call('POST', '/api/shifts/SANG-15/assignments', { role: 'dispatcher', body: { orderIds: ['DH-001', 'DH-002', 'DH-003', 'DH-004'] } });
    const ids = ['DH-005', 'DH-006', 'DH-007', 'DH-008', 'DH-009', 'DH-010'];
    const rs = await Promise.all(ids.map((id, i) => call('POST', '/api/shifts/SANG-15/assignments', { role: 'dispatcher', actor: `dp-0${i + 1}`, body: { orderId: id } })));
    assert.ok(rs.every((r) => r.status === 200));
    assert.deepEqual(rs.map((r) => r.json.result).sort(), ['ASSIGNED', 'QUEUED', 'QUEUED', 'QUEUED', 'QUEUED', 'QUEUED']);
    const state = await call('GET', '/api/state', { role: 'manager' });
    const L = state.json.shifts.find((s) => s.id === 'SANG-15').ledger;
    assert.deepEqual([L.reserved, L.capacity], [5, 5]);
    const kpi = await call('GET', '/api/kpi', { role: 'manager' });
    assert.equal(kpi.json.r1Violations, 0);
  });
});

describe('Tầng giao tiếp và quyền', () => {
  test('thiếu X-Role → 403 ERR_ROLE; vai trò sai cho KPI → 403; X-Role system bị từ chối', async () => {
    await demo('/api/demo/reset');
    const a = await call('POST', '/api/shifts/SANG-15/assignments', { body: { orderId: 'DH-001' } });
    assert.deepEqual([a.status, a.json.error.code], [403, 'ERR_ROLE']);
    const b = await call('GET', '/api/kpi', { role: 'courier' });
    assert.deepEqual([b.status, b.json.error.code], [403, 'ERR_ROLE']);
    for (const [m, path] of [['GET', '/api/state'], ['POST', '/api/shifts/SANG-15/assignments'], ['POST', '/api/demo/clock']]) {
      const r = await call(m, path, { role: 'system', body: { orderId: 'DH-001', advanceH: 1 } });
      assert.deepEqual([r.status, r.json.error.code], [403, 'ERR_ROLE'], `${m} ${path}`);
    }
  });

  test('công cụ demo chỉ cho quản lý và chỉ nhận lệnh cùng nguồn; lệnh ghi phải là JSON', async () => {
    const a = await call('POST', '/api/demo/clock', { role: 'dispatcher', body: { advanceH: 1 } });
    assert.deepEqual([a.status, a.json.error.code], [403, 'ERR_ROLE']);
    const b = await call('POST', '/api/demo/reset', { role: 'manager', headers: { origin: 'https://evil.example' } });
    assert.deepEqual([b.status, b.json.error.code], [403, 'ERR_ROLE']);
    const c = await call('POST', '/api/demo/reset', { role: 'manager', headers: { origin: base } });
    assert.equal(c.status, 200);
    const d = await call('POST', '/api/shifts/SANG-15/assignments', { role: 'dispatcher', raw: 'orderId=DH-001', headers: { 'content-type': 'application/x-www-form-urlencoded' } });
    assert.deepEqual([d.status, d.json.error.code], [400, 'ERR_BAD_REQUEST']);
  });

  test('/healthz, header bảo mật, đường dẫn mã hóa sai trả 400, lỗi không lộ chi tiết máy chủ', async () => {
    const h = await call('GET', '/healthz');
    assert.deepEqual([h.status, h.text], [200, 'ok']);
    const s = await call('GET', '/api/state', { role: 'manager' });
    assert.deepEqual([s.headers.get('x-content-type-options'), s.headers.get('x-frame-options'), s.headers.get('referrer-policy')], ['nosniff', 'DENY', 'no-referrer']);
    const bad = await call('GET', '/api/orders/%E0%A4%A/events', { role: 'care' });
    assert.deepEqual([bad.status, bad.json.error.code], [400, 'ERR_BAD_REQUEST']);
    const proto = await call('GET', '/api/orders/__proto__/events', { role: 'care' });
    assert.deepEqual([proto.status, proto.json.error.code], [400, 'ERR_BAD_REQUEST']);
    assert.equal((await call('GET', '/%E0%A4%A')).status, 400);
  });

  test('mã HTTP của lỗi nghiệp vụ theo glossary 5.2', async () => {
    await demo('/api/demo/reset');
    const unknownShift = await call('POST', '/api/shifts/TOI-99/assignments', { role: 'dispatcher', body: { orderId: 'DH-001' } });
    assert.deepEqual([unknownShift.status, unknownShift.json.error.code], [404, 'ERR_SHIFT_UNKNOWN']);
    const state = await call('POST', '/api/orders/DH-001/attempts', { role: 'courier' });
    assert.deepEqual([state.status, state.json.error.code], [409, 'ERR_STATE']);
    await call('POST', '/api/shifts/SANG-15/assignments', { role: 'dispatcher', body: { orderId: 'DH-001' } });
    await demo('/api/demo/clock', { to: '2026-12-15T08:00' });
    await call('POST', '/api/orders/DH-001/attempts', { role: 'courier', actor: 'sp-01' });
    const owner = await call('POST', '/api/orders/DH-001/pod', { role: 'courier', actor: 'sp-02', body: { otpCode: '0000' } });
    assert.deepEqual([owner.status, owner.json.error.code], [403, 'ERR_NOT_ATTEMPT_OWNER']);
    const otp = await call('POST', '/api/orders/DH-001/pod', { role: 'courier', actor: 'sp-01', body: { otpCode: (await otpFor('DH-001')) === '0000' ? '1111' : '0000' } });
    assert.deepEqual([otp.status, otp.json.error.code], [422, 'ERR_OTP_INVALID']);
    const ev = await call('POST', '/api/orders/DH-001/failures', { role: 'courier', actor: 'sp-01', body: { reasonCode: 'RC-ABSENT' } });
    assert.deepEqual([ev.status, ev.json.error.code], [422, 'ERR_EVIDENCE_REQUIRED']);
  });

  test('lỗi kỹ thuật: đơn không tồn tại 404 ERR_NOT_FOUND, JSON hỏng 400 ERR_BAD_REQUEST, endpoint lạ 404', async () => {
    const a = await call('GET', '/api/orders/DH-999/events', { role: 'care' });
    assert.deepEqual([a.status, a.json.error.code], [404, 'ERR_NOT_FOUND']);
    const b = await call('POST', '/api/orders/DH-001/pod', { role: 'courier', raw: '{otp:' });
    assert.deepEqual([b.status, b.json.error.code], [400, 'ERR_BAD_REQUEST']);
    const c = await call('DELETE', '/api/orders/DH-001', { role: 'manager' });
    assert.deepEqual([c.status, c.json.error.code], [404, 'ERR_NOT_FOUND']);
  });

  test('lệnh bị từ chối qua HTTP không sinh sự kiện (NFR-T1)', async () => {
    await demo('/api/demo/reset');
    const before = (await call('GET', '/api/state', { role: 'manager' })).json.eventCount;
    await call('POST', '/api/orders/DH-001/pod', { role: 'courier', body: {} });
    await call('POST', '/api/orders/DH-001/budget-exceptions', { role: 'manager' });
    await call('POST', '/api/receipts', { role: 'hub', body: { kind: 'RETURN', orderId: 'DH-001' } });
    const afterCount = (await call('GET', '/api/state', { role: 'manager' })).json.eventCount;
    assert.equal(afterCount, before);
  });

  test('NFR-S1: shipper chỉ thấy số điện thoại của đơn mình đang giao; điều phối thấy đầy đủ', async () => {
    await demo('/api/demo/reset');
    await call('POST', '/api/shifts/SANG-15/assignments', { role: 'dispatcher', body: { orderIds: ['DH-001', 'DH-002'] } });
    await demo('/api/demo/clock', { to: '2026-12-15T08:00' });
    const waiting = await call('GET', '/api/state', { role: 'courier', actor: 'sp-01' });
    assert.equal(waiting.json.orders.find((o) => o.id === 'DH-001').phone, '*******001', 'chưa nhận hàng: che');
    const out = await call('POST', '/api/orders/DH-001/attempts', { role: 'courier', actor: 'sp-01' });
    assert.equal(out.json.order.phone, '0900000001');
    const other = await call('GET', '/api/state', { role: 'courier', actor: 'sp-02' });
    assert.equal(other.json.orders.find((o) => o.id === 'DH-001').phone, '*******001', 'shipper khác: che');
    const done = await call('POST', '/api/orders/DH-001/pod', { role: 'courier', actor: 'sp-01', body: { otpCode: await otpFor('DH-001') } });
    assert.equal(done.json.order.phone, '*******001');
    const courierView = await call('GET', '/api/state', { role: 'courier' });
    assert.equal(courierView.json.orders.find((o) => o.id === 'DH-001').phone, '*******001');
    const dispatcherView = await call('GET', '/api/state', { role: 'dispatcher' });
    assert.equal(dispatcherView.json.orders.find((o) => o.id === 'DH-001').phone, '0900000001');
  });

  test('OTP và token liên kết chỉ khách thấy: shipper và nhân viên nhận tin đã che; danh sách đơn không trả token', async () => {
    await demo('/api/demo/reset');
    await call('POST', '/api/shifts/SANG-15/assignments', { role: 'dispatcher', body: { orderId: 'DH-001' } });
    await demo('/api/demo/clock', { to: '2026-12-15T08:00' });
    await call('POST', '/api/orders/DH-001/attempts', { role: 'courier', actor: 'sp-01' });
    const otp = await otpFor('DH-001');
    assert.match(otp, /^\d{4}$/);
    for (const role of ['courier', 'dispatcher', 'manager']) {
      const mb = (await call('GET', '/api/mailbox', { role })).json.mailbox;
      const st = (await call('GET', '/api/state', { role })).json;
      assert.ok(!JSON.stringify(mb).includes(otp) && !JSON.stringify(st.mailbox).includes(otp), `${role} không thấy OTP`);
      assert.ok(!JSON.stringify(st.attempts).includes('otpHash'));
    }
    const o = (await call('GET', '/api/state', { role: 'dispatcher' })).json.orders.find((x) => x.id === 'DH-001');
    const at = { lat: o.lat + 0.0004, lng: o.lng, calledAt: '2026-12-15T08:00' };
    const f = await call('POST', '/api/orders/DH-001/failures', { role: 'courier', actor: 'sp-01', body: { reasonCode: 'RC-ABSENT', evidence: at } });
    assert.equal(f.status, 200);
    assert.ok(!('rescheduleToken' in f.json.order));
    const link = (await call('GET', '/api/mailbox', { role: 'customer' })).json.mailbox.find((m) => m.kind === 'LINK').link;
    const token = new URL(link, base).searchParams.get('token');
    assert.match(token, /^[0-9a-f]{24}$/);
    assert.match((await call('GET', '/api/mailbox', { role: 'courier' })).json.mailbox.find((m) => m.kind === 'LINK').link, /token=••••$/);
    const noToken = await call('GET', '/api/orders/DH-001/reschedule', { role: 'customer' });
    assert.deepEqual([noToken.status, noToken.json.error.code], [403, 'ERR_LINK_INVALID']);
    const ok = await call('GET', `/api/orders/DH-001/reschedule?token=${token}`, { role: 'customer' });
    assert.deepEqual([ok.status, ok.json.canDispute], [200, true]);
    const booked = await call('POST', '/api/orders/DH-001/reschedule', { role: 'customer', body: { shiftId: 'CHIEU-15', token } });
    assert.equal(booked.json.result, 'BOOKED');
    const reuse = await call('POST', '/api/orders/DH-001/reschedule', { role: 'customer', body: { shiftId: 'CHIEU-15', token } });
    assert.equal(reuse.status, 409, 'liên kết đã dùng: đơn không còn chờ hẹn');
  });

  test('phục vụ giao diện: /, /app.js, /scenarios.js; chặn đọc file ngoài public/', async () => {
    const home = await call('GET', '/');
    assert.equal(home.status, 200);
    assert.match(home.type, /text\/html/);
    assert.match(home.text, /L&amp;T Express/);
    for (const f of ['/app.js', '/scenarios.js', '/style.css']) assert.equal((await call('GET', f)).status, 200);
    assert.equal((await call('GET', '/..%2Fserver.js')).status, 404);
    assert.equal((await call('GET', '/../config/policy.json')).status, 404);
  });
});

describe('Số điện thoại và OTP gửi lại qua HTTP', () => {
  test('NFR-S1: shipper đang cầm hàng vẫn thấy số khách sau giờ ca (#17); khách và thủ kho chỉ thấy số đã che', async () => {
    await demo('/api/demo/reset');
    await call('POST', '/api/shifts/SANG-15/assignments', { role: 'dispatcher', body: { orderId: 'DH-002' } });
    await demo('/api/demo/clock', { to: '2026-12-15T08:00' });
    await call('POST', '/api/orders/DH-002/attempts', { role: 'courier', actor: 'sp-01' });
    await demo('/api/demo/clock', { to: '2026-12-15T12:30' });
    const phoneAs = async (role, actor) => (await call('GET', '/api/state', { role, actor })).json.orders.find((o) => o.id === 'DH-002');
    const held = await phoneAs('courier', 'sp-01');
    assert.deepEqual([held.owner, held.phone], ['dispatcher', '0900000002'], 'sau #17 đơn do điều phối giữ, shipper vẫn gọi được khách');
    assert.equal((await phoneAs('customer', 'khach')).phone, '*******002');
    assert.equal((await phoneAs('hub', 'kho-01')).phone, '*******002');
    assert.equal((await phoneAs('care', 'cskh-01')).phone, '0900000002');
  });

  test('AS-02 { resendOtp: true }: khách nhận mã mới qua tin nhắn, shipper chỉ thấy tin đã che', async () => {
    await demo('/api/demo/reset');
    await call('POST', '/api/shifts/SANG-15/assignments', { role: 'dispatcher', body: { orderId: 'DH-001' } });
    await demo('/api/demo/clock', { to: '2026-12-15T08:00' });
    await call('POST', '/api/orders/DH-001/attempts', { role: 'courier', actor: 'sp-01' });
    const r = await call('POST', '/api/orders/DH-001/attempts', { role: 'courier', actor: 'sp-01', body: { resendOtp: true } });
    assert.deepEqual([r.status, r.json.events[0].type, r.json.order.status], [200, 'OTP_RESENT', 'OUT_FOR_DELIVERY']);
    const otps = (await call('GET', '/api/mailbox', { role: 'customer' })).json.mailbox.filter((m) => m.orderId === 'DH-001' && m.kind === 'OTP');
    assert.equal(otps.length, 2);
    const seen = (await call('GET', '/api/mailbox', { role: 'courier', actor: 'sp-01' })).json.mailbox.filter((m) => m.orderId === 'DH-001' && m.kind === 'OTP');
    assert.ok(seen.every((m) => !m.otp && !/\d{4}\./.test(m.text)));
    const done = await call('POST', '/api/orders/DH-001/pod', { role: 'courier', actor: 'sp-01', body: { otpCode: otps.at(-1).otp } });
    assert.equal(done.json.order.status, 'DELIVERED');
  });
});
