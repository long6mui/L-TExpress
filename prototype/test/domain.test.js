// Unit test tầng domain: R1–R4, NFR-T1, outbox, AS-12, và đối chiếu bảng glossary (10 trạng thái, 17 chuyển, 9 mã lỗi).
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../domain/orderStateMachine.js';
import { createLedger, tryReserve, reserved } from '../domain/capacityLedger.js';
import { relay, consume } from '../domain/notificationGateway.js';
import { DOMAIN_ERRORS, DomainError } from '../domain/errors.js';
import { computeKpi } from '../domain/kpi.js';
import { fresh, snapshot, outForDelivery, failAndBook, toDecision, DP, DP2, SP, KH, CS, QL, KHO } from '../testkit/helpers.js';

/** Lệnh phải bị từ chối với đúng mã lỗi, không đổi dữ liệu và không sinh sự kiện (glossary 5.2, NFR-T1). */
function rejects(s, fn, code) {
  const before = snapshot(s);
  const events = s.events.length;
  assert.throws(fn, (e) => e instanceof DomainError && e.code === code, `mong đợi ${code}`);
  assert.equal(s.events.length, events, `${code}: không được sinh sự kiện`);
  assert.equal(snapshot(s), before, `${code}: không được đổi dữ liệu`);
}

const transitionsOf = (s, id) => s.events.filter((e) => e.orderId === id && e.transition).map((e) => e.transition);

describe('Đối chiếu glossary', () => {
  test('10 trạng thái, 17 chuyển trạng thái, 9 mã lỗi nghiệp vụ, 13 Application Service', () => {
    assert.equal(M.STATUSES.length, 10);
    assert.deepEqual(Object.keys(M.TRANSITIONS).map(Number), Array.from({ length: 17 }, (_, i) => i + 1));
    for (const t of Object.values(M.TRANSITIONS)) {
      assert.ok(M.STATUSES.includes(t.to));
      for (const f of t.from) assert.ok(M.STATUSES.includes(f));
    }
    assert.deepEqual(Object.keys(DOMAIN_ERRORS).sort(), ['ERR_CAPACITY_FULL', 'ERR_COLLECT_REQUIRED', 'ERR_EXCEPTION_USED', 'ERR_EXCHANGE_EXISTS', 'ERR_POD_REQUIRED', 'ERR_RECEIPT_REQUIRED', 'ERR_ROLE', 'ERR_SHIFT_UNKNOWN', 'ERR_STATE']);
    assert.equal(Object.keys(M.AS_ROLES).length, 13);
  });

  test('seed: SANG 5, CHIEU 5, TOI 4 với 1 chỗ dự phòng; 12 đơn CREATED có chủ là điều phối', () => {
    const s = fresh();
    assert.deepEqual(s.shiftOrder.map((id) => [id, s.ledgers[id].capacity, s.ledgers[id].retryReserve]), [
      ['SANG-15', 5, 0], ['CHIEU-15', 5, 0], ['TOI-15', 4, 1], ['SANG-16', 5, 0], ['CHIEU-16', 5, 0], ['TOI-16', 4, 1],
    ]);
    assert.equal(Object.keys(s.orders).length, 12);
    assert.ok(Object.values(s.orders).every((o) => o.status === 'CREATED' && o.owner === 'dispatcher'));
  });

  test('phủ đủ 17 chuyển trạng thái, mỗi sự kiện khớp from/to của bảng 5.1', () => {
    const seen = new Set();
    const collect = (s) => {
      for (const e of s.events.filter((x) => x.transition)) {
        const t = M.TRANSITIONS[e.transition];
        assert.ok(t.from.includes(e.fromStatus) && t.to === e.toStatus, `#${e.transition}: ${e.fromStatus} → ${e.toStatus}`);
        seen.add(e.transition);
      }
    };
    // 1, 3, 5, 6, 9, 7, 14, 15 (S3)
    let s = fresh();
    toDecision(s);
    M.requestReturn(s, QL, 'DH-007');
    M.confirmReceipt(s, KHO, { kind: 'RETURN', orderId: 'DH-007', receiptNo: 'KHO-1' });
    collect(s);
    // 2, 10, 4, 8, 16 (DH-005 xếp ca Sáng nhưng không nhận hàng), 11, 12, 13
    s = fresh();
    for (const id of ['DH-001', 'DH-002', 'DH-003', 'DH-004', 'DH-005']) M.assignToShift(s, DP, 'SANG-15', id);
    M.assignToShift(s, DP, 'SANG-15', 'DH-006'); // #2
    M.assignToShift(s, DP, 'TOI-15', 'DH-008');
    M.assignToShift(s, DP, 'TOI-15', 'DH-009');
    M.assignToShift(s, DP, 'TOI-15', 'DH-010');
    M.advanceClock(s, '2026-12-15T08:00');
    for (const id of ['DH-001', 'DH-002', 'DH-003', 'DH-004']) M.startAttempt(s, SP, id);
    M.recordPod(s, SP, 'DH-001', { otpCode: '1111' }); // #4
    M.recordFailure(s, SP, 'DH-002', { reasonCode: 'RC-REFUSED' }); // #8
    M.recordFailure(s, SP, 'DH-003', { reasonCode: 'RC-ABSENT' });
    M.recordFailure(s, SP, 'DH-004', { reasonCode: 'RC-ABSENT' });
    M.reschedule(s, KH, 'DH-003', { shiftId: 'TOI-15' }); // #9 lấy chỗ dự phòng
    M.reschedule(s, KH, 'DH-004', { shiftId: 'TOI-15' }); // #10 vừa hết
    M.advanceClock(s, '2026-12-17T09:00'); // không còn đơn chờ hẹn → không có #11
    collect(s);
    s = fresh();
    outForDelivery(s, 'DH-011');
    M.recordFailure(s, SP, 'DH-011', { reasonCode: 'RC-ABSENT' });
    outForDelivery(s, 'DH-012'); // hết ca Sáng vẫn đang giao, chưa báo kết quả → #17
    M.advanceClock(s, '2026-12-17T09:00'); // #11 rồi #12
    collect(s);
    s = fresh();
    toDecision(s);
    M.approveException(s, QL, 'DH-007'); // #13
    collect(s);
    assert.deepEqual([...seen].sort((a, b) => a - b), Array.from({ length: 17 }, (_, i) => i + 1));
  });
});

describe('R1: không bao giờ gán vượt sức chứa ca (ADR-001)', () => {
  test('S2: đơn thứ 6 vào hàng chờ, reserved giữ 5; gán lại ca đầy bị ERR_CAPACITY_FULL; ca còn chỗ thì được', () => {
    const s = fresh();
    for (const id of ['DH-001', 'DH-002', 'DH-003', 'DH-004', 'DH-005']) assert.equal(M.assignToShift(s, DP, 'SANG-15', id).result, 'ASSIGNED');
    const r = M.assignToShift(s, DP, 'SANG-15', 'DH-006');
    assert.equal(r.result, 'QUEUED');
    assert.equal(r.order.status, 'PENDING_REASSIGN');
    assert.equal(reserved(s.ledgers['SANG-15']), 5);
    rejects(s, () => M.assignToShift(s, DP, 'SANG-15', 'DH-006'), 'ERR_CAPACITY_FULL');
    assert.equal(M.assignToShift(s, DP, 'CHIEU-15', 'DH-006').order.status, 'ASSIGNED');
  });

  test('hai điều phối viên gán đồng thời vào chỗ cuối cùng: đúng một lệnh lấy được chỗ', async () => {
    const s = fresh();
    for (const id of ['DH-001', 'DH-002', 'DH-003', 'DH-004']) M.assignToShift(s, DP, 'SANG-15', id);
    const results = await Promise.all([
      Promise.resolve().then(() => M.assignToShift(s, DP, 'SANG-15', 'DH-005')),
      Promise.resolve().then(() => M.assignToShift(s, DP2, 'SANG-15', 'DH-006')),
    ]);
    assert.deepEqual(results.map((r) => r.result).sort(), ['ASSIGNED', 'QUEUED']);
    assert.equal(reserved(s.ledgers['SANG-15']), 5);
  });

  test('tryReserve giữ bất biến reserved ≤ capacity và reservedNew ≤ capacity − retryReserve với mọi tỷ lệ (thử ngẫu nhiên 2.000 dãy)', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
    for (let run = 0; run < 2000; run++) {
      const ratio = [0, 0.1, 0.25, 0.5, 1][run % 5];
      const L = createLedger({ id: 'X', slot: 'TOI' }, 1 + Math.floor(rnd() * 40), ratio);
      for (let i = 0; i < 80; i++) {
        tryReserve(L, rnd() < 0.6 ? 'new' : 'retry');
        assert.ok(reserved(L) <= L.capacity);
        assert.ok(L.reservedNew <= L.capacity - L.retryReserve);
      }
    }
  });

  test('ca Tối (S5): đơn mới thứ 4 không được dùng chỗ dự phòng, đơn giao lại thì được', () => {
    const s = fresh();
    for (const id of ['DH-001', 'DH-002', 'DH-003']) M.assignToShift(s, DP, 'TOI-16', id);
    assert.equal(M.assignToShift(s, DP, 'TOI-16', 'DH-004').result, 'QUEUED');
    outForDelivery(s, 'DH-011');
    M.recordFailure(s, SP, 'DH-011', { reasonCode: 'RC-ABSENT' });
    assert.equal(M.reschedule(s, KH, 'DH-011', { shiftId: 'TOI-16' }).result, 'BOOKED');
    assert.deepEqual([s.ledgers['TOI-16'].reservedNew, s.ledgers['TOI-16'].reservedRetry], [3, 1]);
  });

  test('đơn đổi cũng đặt chỗ như đơn mới; AS-12 không đổi trạng thái hay sổ sức chứa', () => {
    const s = fresh();
    outForDelivery(s, 'DH-001');
    M.recordPod(s, SP, 'DH-001', { otpCode: '1234' });
    const { exchangeOrder } = M.createExchange(s, DP, 'DH-001');
    M.assignToShift(s, DP, 'CHIEU-15', exchangeOrder.id);
    assert.equal(s.ledgers['CHIEU-15'].reservedNew, 1);
    M.assignToShift(s, DP, 'CHIEU-15', 'DH-003');
    const ordersBefore = JSON.stringify(s.orders);
    const ledgersBefore = JSON.stringify(s.ledgers);
    const eventsBefore = s.events.length;
    const plan = M.planRoute(s, DP, 'CHIEU-15');
    assert.deepEqual(plan.routes.map((r) => r.id), ['TUY-DD-CHIEU-15', 'TUY-HBT-CHIEU-15']);
    assert.equal(plan.routes.reduce((n, r) => n + r.stops.length, 0), 2);
    assert.equal(JSON.stringify(s.orders), ordersBefore);
    assert.equal(JSON.stringify(s.ledgers), ledgersBefore);
    assert.equal(s.events.length, eventsBefore);
  });

  test('AS-11 không cho hạ sức chứa dưới số chỗ đã đặt; giảm 20% trước khi gán thì chỉ 4 đơn vào ca (S4a)', () => {
    const s = fresh();
    for (const id of ['DH-001', 'DH-002', 'DH-003', 'DH-004', 'DH-005']) M.assignToShift(s, DP, 'SANG-15', id);
    assert.throws(() => M.updatePolicy(s, QL, { shifts: { 'SANG-15': 4 } }), (e) => e.code === 'ERR_BAD_REQUEST');
    const t = fresh();
    M.updatePolicy(t, QL, { shifts: { 'SANG-15': 4 } });
    const results = ['DH-001', 'DH-002', 'DH-003', 'DH-004', 'DH-005'].map((id) => M.assignToShift(t, DP, 'SANG-15', id).result);
    assert.deepEqual(results, ['ASSIGNED', 'ASSIGNED', 'ASSIGNED', 'ASSIGNED', 'QUEUED']);
  });
});

describe('R2: giao lại chỉ khi còn ngân sách; ngoại lệ tối đa một lần (ADR-002)', () => {
  test('S3: chi phí 0 → 18.000 → 36.000; thất bại lần 3 thì AWAITING_DECISION, không bao giờ vượt ngân sách', () => {
    const s = fresh();
    const o = toDecision(s);
    assert.deepEqual(s.attempts.filter((a) => a.orderId === 'DH-007').map((a) => a.cost), [0, 18000, 18000]);
    assert.equal(o.retrySpent, 36000);
    assert.equal(o.status, 'AWAITING_DECISION');
    assert.deepEqual(transitionsOf(s, 'DH-007'), [1, 3, 5, 6, 9, 3, 5, 6, 9, 3, 5, 7]);
    assert.equal(computeKpi(s).retryCost.overBudget, 0);
  });

  test('RC-REFUSED hoàn ngay qua AS-07 (#8), không dùng ngân sách', () => {
    const s = fresh();
    outForDelivery(s, 'DH-002');
    const r = M.recordFailure(s, SP, 'DH-002', { reasonCode: 'RC-REFUSED' });
    assert.equal(r.decision, 'RETURN');
    assert.equal(r.order.status, 'RETURN_REQUESTED');
    assert.equal(r.events[1].data.via, 'AS-07');
    assert.equal(s.budgets['DH-002'].spent, 0);
  });

  test('duyệt ngoại lệ: thêm đúng một lần giao (limit 54.000), lần thứ hai bị ERR_EXCEPTION_USED', () => {
    const s = fresh();
    toDecision(s);
    const r = M.approveException(s, QL, 'DH-007');
    assert.equal(r.order.status, 'AWAITING_RESCHEDULE');
    assert.equal(r.budget.limit, 54000);
    assert.equal(r.budget.exceptionApprovedBy, 'ql-01');
    M.reschedule(s, KH, 'DH-007', { shiftId: 'SANG-16' });
    M.advanceClock(s, '2026-12-16T08:00');
    M.startAttempt(s, SP, 'DH-007');
    assert.equal(M.recordFailure(s, SP, 'DH-007', { reasonCode: 'RC-ABSENT' }).order.status, 'AWAITING_DECISION');
    rejects(s, () => M.approveException(s, QL, 'DH-007'), 'ERR_EXCEPTION_USED');
    assert.equal(M.requestReturn(s, QL, 'DH-007').order.status, 'RETURN_REQUESTED');
  });

  test('NFR-B4: hạ ngân sách giữa chừng có hiệu lực ngay ở lần đánh giá kế tiếp', () => {
    const s = fresh();
    outForDelivery(s, 'DH-007');
    failAndBook(s, 'DH-007', 'CHIEU-15');
    M.updatePolicy(s, QL, { policy: { retryBudget: 18000 } });
    M.advanceClock(s, '2026-12-15T13:00');
    M.startAttempt(s, SP, 'DH-007');
    assert.equal(M.recordFailure(s, SP, 'DH-007', { reasonCode: 'RC-ABSENT' }).decision, 'DECISION');
  });

  test('chính sách sai kiểu bị từ chối, không đổi gì', () => {
    const s = fresh();
    for (const bad of [{ retryBudget: -1 }, { eveningRetryReserveRatio: 1.5 }, { costPerAttempt: '18000' }, { unknown: 1 }]) {
      rejects(s, () => M.updatePolicy(s, QL, { policy: bad }), 'ERR_BAD_REQUEST');
    }
  });
});

describe('R3: POD, mã kiện thu hồi và biên nhận kho', () => {
  test('POD trống bị ERR_POD_REQUIRED; ảnh kiện tại cửa là đủ', () => {
    const s = fresh();
    outForDelivery(s, 'DH-001');
    rejects(s, () => M.recordPod(s, SP, 'DH-001', {}), 'ERR_POD_REQUIRED');
    rejects(s, () => M.recordPod(s, SP, 'DH-001', { otpCode: '   ' }), 'ERR_POD_REQUIRED');
    assert.equal(M.recordPod(s, SP, 'DH-001', { photoRef: 'IMG-door-001' }).order.status, 'DELIVERED');
  });

  test('đổi hàng: liên kết hai chiều, đơn gốc chỉ có một đơn đổi, chỉ đổi đơn DELIVERY đã giao', () => {
    const s = fresh();
    rejects(s, () => M.createExchange(s, DP, 'DH-002'), 'ERR_STATE');
    outForDelivery(s, 'DH-001');
    M.recordPod(s, SP, 'DH-001', { otpCode: '1234' });
    const r = M.createExchange(s, DP, 'DH-001');
    assert.equal(r.exchangeOrder.id, 'DH-013');
    assert.equal(r.exchangeOrder.parentOrderId, 'DH-001');
    assert.equal(s.orders['DH-001'].exchangeOrderId, 'DH-013');
    assert.equal(r.exchangeOrder.status, 'CREATED');
    rejects(s, () => M.createExchange(s, DP, 'DH-001'), 'ERR_EXCHANGE_EXISTS');
  });

  test('POD đơn đổi phải có collectId; kiện thu hồi chỉ về kho khi có biên nhận', () => {
    const s = fresh();
    outForDelivery(s, 'DH-001');
    M.recordPod(s, SP, 'DH-001', { otpCode: '1234' });
    M.createExchange(s, DP, 'DH-001');
    outForDelivery(s, 'DH-013');
    rejects(s, () => M.recordPod(s, SP, 'DH-013', { otpCode: '5930' }), 'ERR_COLLECT_REQUIRED');
    const r = M.recordPod(s, SP, 'DH-013', { otpCode: '5930', collectId: 'KTH-001' });
    assert.deepEqual([r.collect.status, r.collect.originalOrderId], ['COLLECTED', 'DH-001']);
    rejects(s, () => M.createExchange(s, DP, 'DH-013'), 'ERR_STATE'); // đơn đổi không được đổi tiếp
    rejects(s, () => M.confirmReceipt(s, KHO, { kind: 'COLLECT', collectId: 'KTH-001' }), 'ERR_RECEIPT_REQUIRED');
    M.confirmReceipt(s, KHO, { kind: 'COLLECT', collectId: 'KTH-001', receiptNo: 'KHO-0001' });
    assert.equal(s.collects['KTH-001'].status, 'RECEIVED_AT_HUB');
    assert.equal(s.orders['DH-013'].status, 'DELIVERED');
    rejects(s, () => M.confirmReceipt(s, KHO, { kind: 'COLLECT', collectId: 'KTH-001', receiptNo: 'KHO-0002' }), 'ERR_STATE');
  });

  test('hàng hoàn chỉ RETURNED khi có biên nhận (#15)', () => {
    const s = fresh();
    outForDelivery(s, 'DH-002');
    M.recordFailure(s, SP, 'DH-002', { reasonCode: 'RC-REFUSED' });
    rejects(s, () => M.confirmReceipt(s, KHO, { kind: 'RETURN', orderId: 'DH-002', receiptNo: '' }), 'ERR_RECEIPT_REQUIRED');
    assert.equal(M.confirmReceipt(s, KHO, { kind: 'RETURN', orderId: 'DH-002', receiptNo: 'KHO-0009' }).order.status, 'RETURNED');
    rejects(s, () => M.confirmReceipt(s, KHO, { kind: 'RETURN', orderId: 'DH-002', receiptNo: 'KHO-0010' }), 'ERR_STATE');
  });
});

describe('R4: mọi đơn chờ đều có chủ và hạn; quá hạn thì chuyển cấp', () => {
  test('#2 tràn ca: chủ điều phối, hạn = đầu ca kế', () => {
    const s = fresh();
    for (const id of ['DH-001', 'DH-002', 'DH-003', 'DH-004', 'DH-005']) M.assignToShift(s, DP, 'SANG-15', id);
    const o = M.assignToShift(s, DP, 'SANG-15', 'DH-006').order;
    assert.deepEqual([o.owner, o.deadline], ['dispatcher', '2026-12-15T13:00']);
  });

  test('#6 khách vắng: chủ khách, hạn +24h; sai địa chỉ: chủ CSKH ngay', () => {
    const s = fresh();
    outForDelivery(s, 'DH-001');
    outForDelivery(s, 'DH-002');
    const a = M.recordFailure(s, SP, 'DH-001', { reasonCode: 'RC-ABSENT' }).order;
    const b = M.recordFailure(s, SP, 'DH-002', { reasonCode: 'RC-BAD-ADDRESS' }).order;
    assert.deepEqual([a.owner, a.deadline], ['customer', '2026-12-16T08:00']);
    assert.deepEqual([b.owner, b.deadline], ['care', '2026-12-16T08:00']);
  });

  test('bộ hẹn giờ: 24h không phản hồi → CSKH (#11, 1 sự kiện); thêm 24h → hoàn qua AS-07 (#12)', () => {
    const s = fresh();
    outForDelivery(s, 'DH-001');
    M.recordFailure(s, SP, 'DH-001', { reasonCode: 'RC-ABSENT' });
    const n = s.events.length;
    M.advanceClock(s, '2026-12-16T08:00');
    assert.equal(s.events.length, n + 1);
    assert.deepEqual([s.orders['DH-001'].status, s.orders['DH-001'].owner, s.orders['DH-001'].deadline], ['AWAITING_RESCHEDULE', 'care', '2026-12-17T08:00']);
    M.advanceClock(s, '2026-12-17T08:00');
    assert.equal(s.orders['DH-001'].status, 'RETURN_REQUESTED');
    assert.deepEqual(transitionsOf(s, 'DH-001').slice(-3), [6, 11, 12]);
  });

  test('#7 chờ quyết định: chủ quản lý, hạn 4h; quá hạn hệ thống tự yêu cầu hoàn (#14)', () => {
    const s = fresh();
    const o = toDecision(s);
    assert.deepEqual([o.owner, o.deadline], ['manager', '2026-12-15T22:00']);
    const r = M.advanceClock(s, '2026-12-15T23:00');
    assert.equal(r.fired[0].transition, 14);
    assert.equal(r.fired[0].actorRole, 'system');
    assert.equal(o.status, 'RETURN_REQUESTED');
  });

  test('#10 khách chọn ca vừa hết: QUEUED (không phải lỗi), preferredSlot = TOI, hạn = đầu ca Tối gần nhất', () => {
    const s = fresh();
    for (const id of ['DH-008', 'DH-009', 'DH-010']) M.assignToShift(s, DP, 'TOI-15', id);
    outForDelivery(s, 'DH-011');
    outForDelivery(s, 'DH-012');
    M.recordFailure(s, SP, 'DH-011', { reasonCode: 'RC-ABSENT' });
    M.recordFailure(s, SP, 'DH-012', { reasonCode: 'RC-ABSENT' });
    assert.ok(M.rescheduleOptions(s, KH, 'DH-012').shifts.some((x) => x.id === 'TOI-15'));
    M.reschedule(s, KH, 'DH-011', { shiftId: 'TOI-15' });
    assert.ok(!M.rescheduleOptions(s, KH, 'DH-012').shifts.some((x) => x.id === 'TOI-15'), 'GET chỉ hiện ca còn chỗ');
    const r = M.reschedule(s, KH, 'DH-012', { shiftId: 'TOI-15' });
    assert.deepEqual([r.result, r.reason, r.order.status, r.order.preferredSlot, r.order.owner, r.order.deadline], ['QUEUED', 'CAPACITY_FULL', 'PENDING_REASSIGN', 'TOI', 'dispatcher', '2026-12-15T18:00']);
    // ERR_CAPACITY_FULL giữ nguyên owner, deadline, preferredSlot
    rejects(s, () => M.assignToShift(s, DP, 'TOI-15', 'DH-012'), 'ERR_CAPACITY_FULL');
    const placed = M.assignToShift(s, DP, 'TOI-16', 'DH-012');
    assert.equal(placed.events[0].data.slotMatch, true);
  });

  test('preferredSlot: có ca trống sớm nhất thì đặt luôn; CSKH được hẹn hộ khách', () => {
    const s = fresh();
    outForDelivery(s, 'DH-001');
    M.recordFailure(s, SP, 'DH-001', { reasonCode: 'RC-BAD-ADDRESS' });
    const r = M.reschedule(s, CS, 'DH-001', { preferredSlot: 'TOI' });
    assert.deepEqual([r.result, r.order.shiftId], ['BOOKED', 'TOI-15']);
    assert.equal(r.events[0].actorRole, 'care');
  });

  test('#16 hết ca: đơn chưa nhận hàng về hàng chờ có chủ, không tính lượt giao; đơn đang đi giao sang #17 và vẫn báo kết quả được', () => {
    const s = fresh();
    for (const id of ['DH-001', 'DH-002', 'DH-003', 'DH-004', 'DH-005']) M.assignToShift(s, DP, 'SANG-15', id);
    M.advanceClock(s, '2026-12-15T08:00');
    for (const id of ['DH-001', 'DH-002']) { M.startAttempt(s, SP, id); M.recordPod(s, SP, id, { otpCode: '1111' }); }
    M.startAttempt(s, SP, 'DH-003');
    const n = s.events.length;
    const r = M.advanceClock(s, '2026-12-16T07:00'); // qua đêm, trước ca Sáng 16
    assert.deepEqual(r.fired.map((e) => [e.orderId, e.transition, e.actorRole, e.at]), [
      ['DH-003', 17, 'system', '2026-12-15T12:00'], ['DH-004', 16, 'system', '2026-12-15T12:00'], ['DH-005', 16, 'system', '2026-12-15T12:00']]);
    assert.equal(s.events.length, n + 3, 'đúng một sự kiện mỗi đơn');
    for (const id of ['DH-004', 'DH-005']) {
      const o = s.orders[id];
      assert.deepEqual([o.status, o.owner, o.deadline, o.preferredSlot, o.shiftId, o.attemptCount, s.budgets[id].spent],
        ['PENDING_REASSIGN', 'dispatcher', '2026-12-16T08:00', 'SANG', null, 0, 0]);
    }
    assert.equal(s.orders['DH-003'].status, 'OUT_FOR_DELIVERY', '#16 không chạm đơn đã nhận hàng');
    assert.equal(s.orders['DH-003'].owner, 'dispatcher', '#17 chuyển đơn đang giao cho điều phối');
    M.recordFailure(s, SP, 'DH-003', { reasonCode: 'RC-ABSENT' });
    assert.equal(s.orders['DH-003'].status, 'AWAITING_RESCHEDULE');
    assert.equal(reserved(s.ledgers['SANG-15']), 5, 'sổ của ca đã đóng giữ nguyên');
    const again = M.assignToShift(s, DP, 'SANG-16', 'DH-004');
    assert.deepEqual([again.order.status, again.events[0].data.kind, s.ledgers['SANG-16'].reservedNew], ['ASSIGNED', 'new', 1]);
  });

  test('#17 hết ca mà đơn đang giao chưa có kết quả: điều phối nhận, hạn đầu ca kế, chạy một lần, không đổi ngân sách và sổ ca', () => {
    const s = fresh();
    outForDelivery(s, 'DH-001');
    failAndBook(s, 'DH-001', 'CHIEU-15');
    M.advanceClock(s, '2026-12-15T13:00');
    M.startAttempt(s, SP, 'DH-001', { courierId: 'sp-02' }); // lần giao thứ hai, có trừ ngân sách
    const before = { spent: s.budgets['DH-001'].spent, no: s.orders['DH-001'].attemptCount, ledger: { ...s.ledgers['CHIEU-15'] } };
    const r = M.advanceClock(s, '2026-12-16T12:00'); // qua hạn đầu ca kế: không có lần chạy thứ hai
    assert.deepEqual(r.fired.map((e) => [e.orderId, e.transition, e.type, e.at]), [['DH-001', 17, 'SHIFT_ENDED_UNREPORTED', '2026-12-15T17:00']]);
    assert.deepEqual(r.fired[0].data, { shiftId: 'CHIEU-15', no: 2, courierId: 'sp-02', reason: 'SHIFT_ENDED' });
    const o = s.orders['DH-001'];
    assert.deepEqual([o.status, o.owner, o.deadline, o.shiftId, o.attemptCount, s.budgets['DH-001'].spent],
      ['OUT_FOR_DELIVERY', 'dispatcher', '2026-12-15T18:00', 'CHIEU-15', before.no, before.spent]);
    assert.deepEqual(s.ledgers['CHIEU-15'], before.ledger);
    const kpi = computeKpi(s);
    assert.deepEqual([kpi.unreported.count, kpi.unreported.overdue, kpi.unreported.orders], [1, 1, ['DH-001']]);
    const pod = M.recordPod(s, SP, 'DH-001', { photoRef: 'anh-cua.jpg' }); // giao rồi mà quên ghi: vẫn đóng được đơn
    assert.deepEqual([pod.order.status, pod.order.owner, pod.order.deadline], ['DELIVERED', null, null]);
    assert.deepEqual(transitionsOf(s, 'DH-001'), [1, 3, 5, 6, 9, 3, 17, 4]);
    assert.equal(computeKpi(s).unreported.count, 0);
  });

  test('advanceClock giữ đúng thứ tự (thời điểm, mã đơn) và chạy tiếp hạn mới sinh ra trong cùng lần tua (#11 rồi #12)', () => {
    const s = fresh();
    for (const id of ['DH-002', 'DH-001']) { outForDelivery(s, id); M.recordFailure(s, SP, id, { reasonCode: 'RC-ABSENT' }); }
    const r = M.advanceClock(s, '2026-12-17T12:00');
    assert.deepEqual(r.fired.map((e) => [e.orderId, e.transition]), [['DH-001', 11], ['DH-002', 11], ['DH-001', 12], ['DH-002', 12]]);
    assert.ok(r.fired.every((e, i) => i === 0 || r.fired[i - 1].at <= e.at), 'thời điểm không giảm');
  });

  test('#16 với đơn giao lại khách đã hẹn: giữ là đơn giao lại, ưu tiên đúng khung khách hẹn, ngân sách không đổi', () => {
    const s = fresh();
    outForDelivery(s, 'DH-001');
    failAndBook(s, 'DH-001', 'CHIEU-15');
    const spent = s.budgets['DH-001'].spent;
    M.advanceClock(s, '2026-12-15T17:00');
    const o = s.orders['DH-001'];
    assert.deepEqual([o.status, o.preferredSlot, o.deadline, o.attemptCount, s.budgets['DH-001'].spent], ['PENDING_REASSIGN', 'CHIEU', '2026-12-16T13:00', 1, spent]);
    assert.deepEqual(transitionsOf(s, 'DH-001'), [1, 3, 5, 6, 9, 16]);
    const placed = M.assignToShift(s, DP, 'CHIEU-16', 'DH-001');
    assert.deepEqual([placed.events[0].data.kind, placed.events[0].data.slotMatch, s.ledgers['CHIEU-16'].reservedRetry], ['retry', true, 1]);
  });
});

describe('Từ chối lệnh: đúng mã lỗi, 0 sự kiện, không đổi dữ liệu', () => {
  test('ERR_ROLE cho từng Application Service khi gọi sai vai trò', () => {
    const s = fresh();
    rejects(s, () => M.assignToShift(s, SP, 'SANG-15', 'DH-001'), 'ERR_ROLE');
    rejects(s, () => M.startAttempt(s, DP, 'DH-001'), 'ERR_ROLE');
    rejects(s, () => M.recordPod(s, KH, 'DH-001', { otpCode: '1' }), 'ERR_ROLE');
    rejects(s, () => M.recordFailure(s, QL, 'DH-001', { reasonCode: 'RC-ABSENT' }), 'ERR_ROLE');
    rejects(s, () => M.reschedule(s, SP, 'DH-001', { shiftId: 'TOI-15' }), 'ERR_ROLE');
    rejects(s, () => M.approveException(s, DP, 'DH-001'), 'ERR_ROLE');
    rejects(s, () => M.requestReturn(s, KHO, 'DH-001'), 'ERR_ROLE');
    rejects(s, () => M.confirmReceipt(s, QL, { kind: 'RETURN', orderId: 'DH-001', receiptNo: 'X' }), 'ERR_ROLE');
    rejects(s, () => M.orderEvents(s, { role: null }, 'DH-001'), 'ERR_ROLE');
    rejects(s, () => M.updatePolicy(s, DP, { policy: { retryBudget: 1 } }), 'ERR_ROLE');
    rejects(s, () => M.planRoute(s, QL, 'SANG-15'), 'ERR_ROLE');
    rejects(s, () => M.createExchange(s, SP, 'DH-001'), 'ERR_ROLE');
  });

  test('ERR_STATE, ERR_SHIFT_UNKNOWN và lệnh sai thời điểm ca', () => {
    const s = fresh();
    rejects(s, () => M.assignToShift(s, DP, 'TOI-99', 'DH-001'), 'ERR_SHIFT_UNKNOWN');
    rejects(s, () => M.startAttempt(s, SP, 'DH-001'), 'ERR_STATE');
    M.assignToShift(s, DP, 'SANG-15', 'DH-001');
    rejects(s, () => M.startAttempt(s, SP, 'DH-001'), 'ERR_STATE'); // 07:00, ca chưa chạy
    rejects(s, () => M.assignToShift(s, DP, 'CHIEU-15', 'DH-001'), 'ERR_STATE');
    rejects(s, () => M.rescheduleOptions(s, KH, 'DH-001'), 'ERR_STATE');
    rejects(s, () => M.approveException(s, QL, 'DH-001'), 'ERR_STATE');
    rejects(s, () => M.requestReturn(s, QL, 'DH-001'), 'ERR_STATE');
  });
});

describe('NFR-T1: đúng 1 sự kiện mỗi chuyển trạng thái, 0 khi bị từ chối', () => {
  test('đếm sự kiện của từng lệnh thành công', () => {
    const s = fresh();
    const step = (fn, expected) => {
      const n = s.events.length;
      fn();
      assert.equal(s.events.length - n, expected);
    };
    step(() => M.assignToShift(s, DP, 'SANG-15', 'DH-007'), 1);
    step(() => M.advanceClock(s, '2026-12-15T08:00'), 0);
    step(() => M.startAttempt(s, SP, 'DH-007'), 1);
    step(() => M.recordFailure(s, SP, 'DH-007', { reasonCode: 'RC-ABSENT' }), 2); // #5 + #6
    step(() => M.rescheduleOptions(s, KH, 'DH-007'), 0);
    step(() => M.advanceClock(s, '2026-12-16T08:00'), 1); // #11 đổi chủ cũng là một sự kiện
    step(() => M.reschedule(s, CS, 'DH-007', { shiftId: 'CHIEU-16' }), 1);
    step(() => M.planRoute(s, DP, 'CHIEU-16'), 0);
    step(() => M.orderEvents(s, QL, 'DH-007'), 0);
    assert.deepEqual(s.events.map((e) => e.seq), s.events.map((_, i) => i + 1), 'seq tăng liên tục');
  });
});

describe('Outbox và cổng thông báo (ADR-003)', () => {
  test('nhà cung cấp SMS lỗi: lệnh shipper vẫn thành công, tin nằm chờ; hoạt động lại thì phát theo thứ tự seq', () => {
    const s = fresh();
    outForDelivery(s, 'DH-001');
    outForDelivery(s, 'DH-002');
    relay(s);
    s.notifier.down = true;
    M.recordFailure(s, SP, 'DH-001', { reasonCode: 'RC-ABSENT' });
    M.recordFailure(s, SP, 'DH-002', { reasonCode: 'RC-ABSENT' });
    relay(s);
    assert.equal(s.mailbox.length, 0);
    assert.ok(s.events.length - s.outbox.cursor >= 3);
    s.notifier.down = false;
    relay(s);
    assert.deepEqual(s.mailbox.map((m) => m.orderId), ['DH-001', 'DH-002']);
    assert.ok(s.mailbox[0].eventSeq < s.mailbox[1].eventSeq);
    assert.equal(s.outbox.cursor, s.events.length);
  });

  test('giao lại cùng sự kiện (at-least-once) không sinh tin trùng: chống trùng theo seq', () => {
    const s = fresh();
    outForDelivery(s, 'DH-001');
    M.recordFailure(s, SP, 'DH-001', { reasonCode: 'RC-ABSENT' });
    relay(s);
    const ev = s.events.find((e) => e.transition === 6);
    consume(s, ev);
    consume(s, ev);
    s.outbox.cursor = 0; // giả lập relay khởi động lại và phát lại từ đầu
    relay(s);
    assert.equal(s.mailbox.length, 1);
    assert.equal(s.mailbox[0].eventSeq, ev.seq);
  });

  test('duyệt ngoại lệ (#13) cũng gửi liên kết hẹn; số điện thoại trong tin bị che', () => {
    const s = fresh();
    toDecision(s);
    relay(s);
    const before = s.mailbox.length;
    M.approveException(s, QL, 'DH-007');
    relay(s);
    assert.equal(s.mailbox.length, before + 1);
    assert.match(s.mailbox.at(-1).to, /^\*+007$/);
  });
});

describe('KPI (AS-10)', () => {
  test('FADR, hàng chờ theo khung, tỷ lệ hẹn đúng khung', () => {
    const s = fresh();
    for (const id of ['DH-001', 'DH-002']) outForDelivery(s, id);
    M.recordPod(s, SP, 'DH-001', { otpCode: '1' });
    M.recordFailure(s, SP, 'DH-002', { reasonCode: 'RC-ABSENT' });
    M.reschedule(s, KH, 'DH-002', { preferredSlot: 'TOI' });
    const k = computeKpi(s);
    assert.equal(k.fadr.value, 0.5);
    assert.equal(k.rescheduleSlotMatch.value, 1);
    assert.equal(k.r1Violations, 0);
    assert.equal(k.notifications.outboxPending, s.events.length);
  });
});
