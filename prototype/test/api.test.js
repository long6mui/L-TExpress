// Test tích hợp API: chạy server thật trên cổng ngẫu nhiên, đi hết S1..S5 (cùng file kịch bản với giao diện),
// cộng gán đồng thời qua HTTP, mã lỗi tầng giao tiếp, che số điện thoại và phục vụ file tĩnh.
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

async function call(method, path, { role, actor, body, raw } = {}) {
  const headers = { 'content-type': 'application/json' };
  if (role) headers['x-role'] = role;
  if (actor) headers['x-actor'] = actor;
  const res = await fetch(base + path, { method, headers, body: method === 'GET' ? undefined : raw ?? JSON.stringify(body ?? {}) });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* file tĩnh */ }
  return { status: res.status, json, text, type: res.headers.get('content-type') };
}

describe('Kịch bản S1–S5 qua HTTP (public/scenarios.js)', () => {
  for (const sc of SCENARIOS) {
    test(`${sc.id}: ${sc.title}`, async () => {
      const results = await runScenario(sc, { base });
      const problems = results.flatMap((r, i) => r.problems.map((p) => `bước ${i + 1} "${sc.steps[i].say}": ${p}`));
      assert.deepEqual(problems, []);
      assert.equal(results.length, sc.steps.length);
    });
  }

  test('các kịch bản cùng nhau dùng đủ 13 Application Service', () => {
    const used = new Set(SCENARIOS.flatMap((sc) => sc.steps.map((s) => s.as).filter(Boolean)));
    assert.deepEqual([...used].sort(), Array.from({ length: 13 }, (_, i) => `AS-${String(i + 1).padStart(2, '0')}`));
  });
});

describe('R1 qua HTTP: gán đồng thời', () => {
  test('6 lệnh gán song song tranh 1 chỗ cuối của SANG-15: đúng 1 ASSIGNED, 5 QUEUED, reserved = capacity', async () => {
    await call('POST', '/api/demo/reset');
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
  test('thiếu X-Role → 403 ERR_ROLE; vai trò sai cho KPI → 403', async () => {
    await call('POST', '/api/demo/reset');
    const a = await call('POST', '/api/shifts/SANG-15/assignments', { body: { orderId: 'DH-001' } });
    assert.deepEqual([a.status, a.json.error.code], [403, 'ERR_ROLE']);
    const b = await call('GET', '/api/kpi', { role: 'courier' });
    assert.deepEqual([b.status, b.json.error.code], [403, 'ERR_ROLE']);
  });

  test('mã HTTP của lỗi nghiệp vụ theo glossary 5.2', async () => {
    await call('POST', '/api/demo/reset');
    const unknownShift = await call('POST', '/api/shifts/TOI-99/assignments', { role: 'dispatcher', body: { orderId: 'DH-001' } });
    assert.deepEqual([unknownShift.status, unknownShift.json.error.code], [404, 'ERR_SHIFT_UNKNOWN']);
    const state = await call('POST', '/api/orders/DH-001/attempts', { role: 'courier' });
    assert.deepEqual([state.status, state.json.error.code], [409, 'ERR_STATE']);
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
    await call('POST', '/api/demo/reset');
    const before = (await call('GET', '/api/state', { role: 'manager' })).json.eventCount;
    await call('POST', '/api/orders/DH-001/pod', { role: 'courier', body: {} });
    await call('POST', '/api/orders/DH-001/budget-exceptions', { role: 'manager' });
    await call('POST', '/api/receipts', { role: 'hub', body: { kind: 'RETURN', orderId: 'DH-001' } });
    const afterCount = (await call('GET', '/api/state', { role: 'manager' })).json.eventCount;
    assert.equal(afterCount, before);
  });

  test('NFR-S1: app shipper thấy số điện thoại bị che sau khi đơn đã giao; điều phối thấy đầy đủ', async () => {
    await call('POST', '/api/demo/reset');
    await call('POST', '/api/shifts/SANG-15/assignments', { role: 'dispatcher', body: { orderId: 'DH-001' } });
    await call('POST', '/api/demo/clock', { body: { to: '2026-12-15T08:00' } });
    const out = await call('POST', '/api/orders/DH-001/attempts', { role: 'courier' });
    assert.equal(out.json.order.phone, '0900000001');
    const done = await call('POST', '/api/orders/DH-001/pod', { role: 'courier', body: { otpCode: '4821' } });
    assert.equal(done.json.order.phone, '*******001');
    const courierView = await call('GET', '/api/state', { role: 'courier' });
    assert.equal(courierView.json.orders.find((o) => o.id === 'DH-001').phone, '*******001');
    const dispatcherView = await call('GET', '/api/state', { role: 'dispatcher' });
    assert.equal(dispatcherView.json.orders.find((o) => o.id === 'DH-001').phone, '0900000001');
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
