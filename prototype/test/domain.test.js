// Unit test tầng domain: R1–R4, NFR-T1, GD-25/GD-26 (chi phí, bằng chứng, khiếu nại), OTP, outbox, AS-12, AS-14,
// và đối chiếu bảng glossary (10 trạng thái, 18 chuyển, 14 mã lỗi nghiệp vụ, 14 Application Service).
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../domain/orderStateMachine.js';
import { createLedger, tryReserve, reserved } from '../domain/capacityLedger.js';
import { relay, notify, outboxPending } from '../domain/notificationGateway.js';
import { DOMAIN_ERRORS, DomainError } from '../domain/errors.js';
import { computeKpi } from '../domain/kpi.js';
import { POLICY, fresh, snapshot, outForDelivery, failAndBook, toDecision, otpOf, evidence, deliver, failWith, book, DP, DP2, SP, SP2, KH, CS, QL, KHO } from '../testkit/helpers.js';

/** Lệnh phải bị từ chối với đúng mã lỗi, không đổi dữ liệu và không sinh sự kiện (glossary 5.2, NFR-T1). */
function rejects(s, fn, code) {
  const before = snapshot(s);
  const events = s.events.length;
  assert.throws(fn, (e) => e instanceof DomainError && e.code === code, `mong đợi ${code}`);
  assert.equal(s.events.length, events, `${code}: không được sinh sự kiện`);
  assert.equal(snapshot(s), before, `${code}: không được đổi dữ liệu`);
}

const transitionsOf = (s, id) => s.events.filter((e) => e.orderId === id && e.transition).map((e) => e.transition);
const typesOf = (r) => r.events.map((e) => e.transition ?? e.type);
const HUB = { lat: 21.0122, lng: 105.8240 };
const kinds = (s, id) => s.mailbox.filter((m) => m.orderId === id).map((m) => m.kind);
/** Như outForDelivery nhưng chạy relay sau mỗi lệnh, giống server (tin gửi khi đơn còn đúng trạng thái). */
function liveOut(s, id, shiftId = 'SANG-15') {
  M.assignToShift(s, DP, shiftId, id);
  relay(s);
  if (s.now < s.shifts[shiftId].start) M.advanceClock(s, s.shifts[shiftId].start);
  M.startAttempt(s, SP, id);
  relay(s);
}

describe('Đối chiếu glossary', () => {
  test('10 trạng thái, 18 chuyển trạng thái, 14 mã lỗi nghiệp vụ, 14 Application Service', () => {
    assert.equal(M.STATUSES.length, 10);
    assert.deepEqual(Object.keys(M.TRANSITIONS).map(Number), Array.from({ length: 18 }, (_, i) => i + 1));
    for (const t of Object.values(M.TRANSITIONS)) {
      assert.ok(M.STATUSES.includes(t.to));
      for (const f of t.from) assert.ok(M.STATUSES.includes(f));
    }
    assert.deepEqual(Object.keys(DOMAIN_ERRORS).sort(), ['ERR_ADDRESS_UNVERIFIED', 'ERR_CAPACITY_FULL', 'ERR_COLLECT_REQUIRED', 'ERR_EVIDENCE_REQUIRED', 'ERR_EXCEPTION_USED', 'ERR_EXCHANGE_EXISTS',
      'ERR_LINK_INVALID', 'ERR_NOT_ATTEMPT_OWNER', 'ERR_OTP_INVALID', 'ERR_POD_REQUIRED', 'ERR_RECEIPT_REQUIRED', 'ERR_ROLE', 'ERR_SHIFT_UNKNOWN', 'ERR_STATE']);
    assert.equal(Object.keys(M.AS_ROLES).length, 14);
    assert.deepEqual([M.TRANSITIONS[18].from, M.TRANSITIONS[18].to, M.TRANSITIONS[18].by], [['OUT_FOR_DELIVERY'], 'PENDING_REASSIGN', 'AS-14']);
    assert.deepEqual(M.AS_ROLES['AS-07'].slice().sort(), ['care', 'manager']);
    assert.deepEqual(M.AS_ROLES['AS-14'].slice().sort(), ['dispatcher', 'manager']);
  });

  test('seed: SANG 5, CHIEU 5, TOI 4 với 1 chỗ dự phòng; 12 đơn CREATED có chủ là điều phối', () => {
    const s = fresh();
    assert.deepEqual(s.shiftOrder.map((id) => [id, s.ledgers[id].capacity, s.ledgers[id].retryReserve]), [
      ['SANG-15', 5, 0], ['CHIEU-15', 5, 0], ['TOI-15', 4, 1], ['SANG-16', 5, 0], ['CHIEU-16', 5, 0], ['TOI-16', 4, 1],
    ]);
    assert.equal(Object.keys(s.orders).length, 12);
    assert.ok(Object.values(s.orders).every((o) => o.status === 'CREATED' && o.owner === 'dispatcher'));
  });

  test('phủ đủ 18 chuyển trạng thái, mỗi sự kiện khớp from/to của bảng 5.1', () => {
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
    M.confirmReceipt(s, KHO, { kind: 'RETURN', orderId: 'DH-007', receiptNo: 'KHO-0001' });
    collect(s);
    // 2, 10, 4, 8, 16 (DH-005 xếp ca Sáng nhưng không nhận hàng)
    s = fresh();
    for (const id of ['DH-001', 'DH-002', 'DH-003', 'DH-004', 'DH-005']) M.assignToShift(s, DP, 'SANG-15', id);
    M.assignToShift(s, DP, 'SANG-15', 'DH-006'); // #2
    for (const id of ['DH-008', 'DH-009', 'DH-010']) M.assignToShift(s, DP, 'TOI-15', id);
    M.advanceClock(s, '2026-12-15T08:00');
    for (const id of ['DH-001', 'DH-002', 'DH-003', 'DH-004']) M.startAttempt(s, SP, id);
    deliver(s, 'DH-001'); // #4
    failWith(s, 'DH-002', 'RC-REFUSED'); // #8
    failWith(s, 'DH-003');
    failWith(s, 'DH-004');
    book(s, 'DH-003', { shiftId: 'TOI-15' }); // #9 lấy chỗ dự phòng
    book(s, 'DH-004', { shiftId: 'TOI-15' }); // #10 vừa hết
    M.advanceClock(s, '2026-12-17T09:00');
    collect(s);
    // 11, 12, 17, 18
    s = fresh();
    outForDelivery(s, 'DH-011');
    failWith(s, 'DH-011');
    outForDelivery(s, 'DH-012'); // hết ca Sáng vẫn đang giao, chưa báo kết quả → #17
    M.advanceClock(s, '2026-12-17T09:00'); // #11 rồi #12
    M.reconcile(s, DP, 'DH-012', { outcome: 'NOT_REACHED' }); // #18
    collect(s);
    // 13
    s = fresh();
    toDecision(s);
    M.approveException(s, QL, 'DH-007');
    collect(s);
    assert.deepEqual([...seen].sort((a, b) => a - b), Array.from({ length: 18 }, (_, i) => i + 1));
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
    failWith(s, 'DH-011');
    assert.equal(book(s, 'DH-011', { shiftId: 'TOI-16' }).result, 'BOOKED');
    assert.deepEqual([s.ledgers['TOI-16'].reservedNew, s.ledgers['TOI-16'].reservedRetry], [3, 1]);
  });

  test('gán lô: bỏ mã trùng (duplicatesIgnored), tối đa 1.000 đơn mỗi lô', () => {
    const s = fresh();
    const r = M.assignBatch(s, DP, 'SANG-15', ['DH-001', 'DH-002', 'DH-001']);
    assert.deepEqual([r.summary.ASSIGNED, r.duplicatesIgnored, reserved(s.ledgers['SANG-15'])], [2, 1, 2]);
    rejects(s, () => M.assignBatch(s, DP, 'SANG-15', Array.from({ length: 1001 }, (_, i) => `DH-${1000 + i}`)), 'ERR_BAD_REQUEST');
  });

  test('đơn đổi cũng đặt chỗ như đơn mới; AS-12 không đổi trạng thái hay sổ sức chứa', () => {
    const s = fresh();
    outForDelivery(s, 'DH-001');
    deliver(s, 'DH-001');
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

  test('AS-12 theo đợt: đơn đã xuất phát giữ nguyên tuyến, đơn mới gán thành đợt bổ sung; ca đã kết thúc không sắp lại', () => {
    const s = fresh();
    for (const id of ['DH-001', 'DH-003']) M.assignToShift(s, DP, 'SANG-15', id);
    M.advanceClock(s, '2026-12-15T08:00');
    const first = M.planRoute(s, DP, 'SANG-15').routes.map((r) => r.id);
    M.startAttempt(s, SP, 'DH-001');
    M.assignToShift(s, DP, 'SANG-15', 'DH-007');
    const plan = M.planRoute(s, DP, 'SANG-15');
    assert.deepEqual(plan.routes.slice(0, first.length).map((r) => r.id), first, 'các tuyến đợt 1 giữ nguyên');
    const added = plan.routes.slice(first.length);
    assert.ok(added.length >= 1 && added.every((r) => r.wave === 2 && r.id.endsWith('.2')));
    assert.deepEqual(added.flatMap((r) => r.stops.map((x) => x.orderId)), ['DH-007']);
    M.advanceClock(s, '2026-12-15T12:00');
    rejects(s, () => M.planRoute(s, DP, 'SANG-15'), 'ERR_BAD_REQUEST');
  });

  test('AS-11 không cho hạ sức chứa dưới số chỗ đã đặt; giảm 20% trước khi gán thì chỉ 4 đơn vào ca (S4a)', () => {
    const s = fresh();
    for (const id of ['DH-001', 'DH-002', 'DH-003', 'DH-004', 'DH-005']) M.assignToShift(s, DP, 'SANG-15', id);
    rejects(s, () => M.updatePolicy(s, QL, { shifts: { 'SANG-15': 4 } }), 'ERR_BAD_REQUEST');
    const t = fresh();
    M.updatePolicy(t, QL, { shifts: { 'SANG-15': 4 } });
    const results = ['DH-001', 'DH-002', 'DH-003', 'DH-004', 'DH-005'].map((id) => M.assignToShift(t, DP, 'SANG-15', id).result);
    assert.deepEqual(results, ['ASSIGNED', 'ASSIGNED', 'ASSIGNED', 'ASSIGNED', 'QUEUED']);
  });

  test('AS-11 không sửa ca đã kết thúc; số shipper mỗi ca tối đa 140', () => {
    const s = fresh();
    rejects(s, () => M.updatePolicy(s, QL, { shifts: { 'SANG-15': 141 } }), 'ERR_BAD_REQUEST');
    M.advanceClock(s, '2026-12-15T12:00');
    rejects(s, () => M.updatePolicy(s, QL, { shifts: { 'SANG-15': 6 } }), 'ERR_BAD_REQUEST');
    assert.equal(M.updatePolicy(s, QL, { shifts: { 'CHIEU-15': 6 } }).policyVersion, 2);
  });
});

describe('R2 + GD-25: giao lại trong trần chi phí L&T tự chịu; lần thêm ngoài trần chỉ khi shop yêu cầu (ADR-002)', () => {
  test('S3: chi phí 0 → 18.000 → 36.000; thất bại lần 3 thì AWAITING_DECISION, không bao giờ vượt trần', () => {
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
    const r = failWith(s, 'DH-002', 'RC-REFUSED');
    assert.equal(r.decision, 'RETURN');
    assert.equal(r.order.status, 'RETURN_REQUESTED');
    assert.equal(r.events[1].data.via, 'AS-07');
    assert.equal(s.budgets['DH-002'].spent, 0);
  });

  test('duyệt ngoại lệ: thêm đúng một lần giao (limit 54.000, phí tính shop), lần thứ hai bị ERR_EXCEPTION_USED', () => {
    const s = fresh();
    toDecision(s);
    const r = M.approveException(s, QL, 'DH-007');
    assert.equal(r.order.status, 'AWAITING_RESCHEDULE');
    assert.equal(r.budget.limit, 54000);
    assert.equal(r.budget.exceptionApprovedBy, 'ql-01');
    assert.equal(r.events[0].data.chargedTo, 'shop');
    book(s, 'DH-007', { shiftId: 'SANG-16' });
    M.advanceClock(s, '2026-12-16T08:00');
    M.startAttempt(s, SP, 'DH-007');
    assert.equal(failWith(s, 'DH-007').order.status, 'AWAITING_DECISION');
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
    assert.equal(failWith(s, 'DH-007').decision, 'DECISION');
  });

  test('trần của đơn chốt lúc đánh giá: hạ ngân sách về sau không làm đơn cũ thành "vượt định mức" (không hồi tố)', () => {
    const s = fresh();
    toDecision(s);
    assert.equal(s.budgets['DH-007'].limit, 36000);
    M.updatePolicy(s, QL, { policy: { retryBudget: 18000 } });
    assert.equal(computeKpi(s).retryCost.overBudget, 0);
    assert.equal(M.budgetView(s, 'DH-007').limit, 36000);
  });

  test('chính sách sai kiểu hoặc ngoài miền bị từ chối, không đổi gì', () => {
    const s = fresh();
    const dup = [{ reasonCode: 'RC-ABSENT', action: 'RESCHEDULE' }, { reasonCode: 'RC-ABSENT', action: 'RETURN' }];
    for (const bad of [{ retryBudget: -1 }, { eveningRetryReserveRatio: 1.5 }, { costPerAttempt: '18000' }, { costPerAttempt: 500 }, { unknown: 1 },
      { rescheduleTimeoutH: 73 }, { decisionTimeoutH: 0 }, { rescheduleHorizonDays: 8 }, { evidenceRadiusM: 10 }, { rules: dup }, { rules: POLICY.rules.map((r) => (r.reasonCode === 'RC-ABSENT' ? { ...r, callRequired: 'yes' } : r)) }]) {
      rejects(s, () => M.updatePolicy(s, QL, { policy: bad }), 'ERR_BAD_REQUEST');
    }
  });
});

describe('R3 + GD-16: OTP theo lần giao, ảnh tại cửa có hậu kiểm, mã kiện thu hồi và biên nhận kho', () => {
  test('nhận hàng sinh OTP 4 số gửi khách qua outbox; chỉ lưu băm trên lần giao, sự kiện không chứa mã', () => {
    const s = fresh();
    M.assignToShift(s, DP, 'SANG-15', 'DH-001');
    relay(s);
    M.advanceClock(s, '2026-12-15T08:00');
    M.startAttempt(s, SP, 'DH-001');
    const otp = otpOf(s, 'DH-001');
    assert.match(otp, /^\d{4}$/);
    const att = M.currentAttempt(s, 'DH-001');
    assert.match(att.otpHash, /^[0-9a-f]{64}$/);
    assert.ok(!JSON.stringify(s.events).includes(att.otpHash));
    relay(s);
    assert.deepEqual(kinds(s, 'DH-001'), ['SHIFT', 'OTP']);
    assert.equal(s.mailbox.at(-1).otp, otp);
    assert.deepEqual(s.otpQueue, {}, 'đã gửi thì xóa bản rõ khỏi outbox');
    const r = deliver(s, 'DH-001');
    assert.deepEqual([r.pod.method, r.pod.audit, r.events[0].data.pod], ['OTP', false, 'OTP']);
    assert.ok(!JSON.stringify(s.events).includes(`"${otp}"`), 'nhật ký không lưu mã OTP');
  });

  test('OTP sai bị ERR_OTP_INVALID: 0 sự kiện, đơn không đổi, chỉ bộ đếm sai tăng; sai 5 lần thì khóa, vẫn giao được bằng ảnh', () => {
    const s = fresh();
    outForDelivery(s, 'DH-001');
    const otp = otpOf(s, 'DH-001');
    const wrong = otp === '0000' ? '1111' : '0000';
    const idx = s.attempts.length - 1;
    const order = JSON.stringify(s.orders['DH-001']);
    const n = s.events.length;
    for (let i = 1; i <= 5; i++) {
      assert.throws(() => M.recordPod(s, SP, 'DH-001', { otpCode: wrong }), (e) => e.code === 'ERR_OTP_INVALID');
      assert.equal(s.otpFails[idx], i);
    }
    assert.equal(s.events.length, n);
    assert.equal(JSON.stringify(s.orders['DH-001']), order);
    assert.throws(() => M.recordPod(s, SP, 'DH-001', { otpCode: otp }), (e) => e.code === 'ERR_OTP_INVALID', 'đã khóa thì mã đúng cũng bị từ chối');
    const r = M.recordPod(s, SP, 'DH-001', { photoRef: 'anh-cua-DH-001.jpg' });
    assert.deepEqual([r.order.status, r.pod.method, r.pod.audit, r.events[0].data.audit], ['DELIVERED', 'PHOTO', true, true]);
    assert.equal(computeKpi(s).podAudit, 1);
  });

  test('POD trống bị ERR_POD_REQUIRED; ảnh sai khuôn dạng bị ERR_BAD_REQUEST', () => {
    const s = fresh();
    outForDelivery(s, 'DH-001');
    rejects(s, () => M.recordPod(s, SP, 'DH-001', {}), 'ERR_POD_REQUIRED');
    rejects(s, () => M.recordPod(s, SP, 'DH-001', { otpCode: '   ' }), 'ERR_POD_REQUIRED');
    rejects(s, () => M.recordPod(s, SP, 'DH-001', { photoRef: '../../etc/passwd' }), 'ERR_BAD_REQUEST');
    assert.equal(M.recordPod(s, SP, 'DH-001', { photoRef: 'IMG-door-001' }).order.status, 'DELIVERED');
  });

  test('đổi hàng: liên kết hai chiều, tem thu hồi KTH-<mã đơn gốc>, đơn gốc chỉ có một đơn đổi đang mở', () => {
    const s = fresh();
    rejects(s, () => M.createExchange(s, DP, 'DH-002'), 'ERR_STATE');
    outForDelivery(s, 'DH-001');
    deliver(s, 'DH-001');
    const r = M.createExchange(s, DP, 'DH-001');
    assert.deepEqual([r.exchangeOrder.id, r.exchangeOrder.parentOrderId, r.exchangeOrder.expectedCollectId, r.exchangeOrder.status], ['DH-013', 'DH-001', 'KTH-DH-001', 'CREATED']);
    assert.equal(s.orders['DH-001'].exchangeOrderId, 'DH-013');
    rejects(s, () => M.createExchange(s, DP, 'DH-001'), 'ERR_EXCHANGE_EXISTS');
  });

  test('POD đơn đổi bắt buộc OTP và đúng tem thu hồi; kiện thu hồi chỉ về kho khi có biên nhận', () => {
    const s = fresh();
    outForDelivery(s, 'DH-001');
    deliver(s, 'DH-001');
    M.createExchange(s, DP, 'DH-001');
    outForDelivery(s, 'DH-013');
    const otp = otpOf(s, 'DH-013');
    rejects(s, () => M.recordPod(s, SP, 'DH-013', { otpCode: otp }), 'ERR_COLLECT_REQUIRED');
    rejects(s, () => M.recordPod(s, SP, 'DH-013', { photoRef: 'anh.jpg', collectId: 'KTH-DH-001' }), 'ERR_OTP_INVALID');
    rejects(s, () => M.recordPod(s, SP, 'DH-013', { otpCode: otp, collectId: 'KTH-001' }), 'ERR_BAD_REQUEST');
    const r = M.recordPod(s, SP, 'DH-013', { otpCode: otp, collectId: 'KTH-DH-001' });
    assert.deepEqual([r.collect.status, r.collect.originalOrderId, r.collect.courierId], ['COLLECTED', 'DH-001', 'sp-01']);
    rejects(s, () => M.createExchange(s, DP, 'DH-013'), 'ERR_STATE'); // đơn đổi không được đổi tiếp
    rejects(s, () => M.confirmReceipt(s, KHO, { kind: 'COLLECT', collectId: 'KTH-DH-001' }), 'ERR_RECEIPT_REQUIRED');
    M.confirmReceipt(s, KHO, { kind: 'COLLECT', collectId: 'KTH-DH-001', receiptNo: 'KHO-0001' });
    assert.equal(s.collects['KTH-DH-001'].status, 'RECEIVED_AT_HUB');
    assert.equal(s.orders['DH-013'].status, 'DELIVERED');
    rejects(s, () => M.confirmReceipt(s, KHO, { kind: 'COLLECT', collectId: 'KTH-DH-001', receiptNo: 'KHO-0002' }), 'ERR_STATE');
  });

  test('đơn đổi trước đã hoàn kho thì shop được yêu cầu đổi lại', () => {
    const s = fresh();
    outForDelivery(s, 'DH-001');
    deliver(s, 'DH-001');
    M.createExchange(s, DP, 'DH-001');
    outForDelivery(s, 'DH-013');
    failWith(s, 'DH-013', 'RC-REFUSED');
    rejects(s, () => M.createExchange(s, DP, 'DH-001'), 'ERR_EXCHANGE_EXISTS');
    M.confirmReceipt(s, KHO, { kind: 'RETURN', orderId: 'DH-013', receiptNo: 'KHO-0003' });
    const r = M.createExchange(s, DP, 'DH-001');
    assert.deepEqual([r.exchangeOrder.id, r.events[0].data.previousExchangeId], ['DH-014', 'DH-013']);
  });

  test('hàng hoàn chỉ RETURNED khi có biên nhận đúng khuôn dạng, không trùng (#15)', () => {
    const s = fresh();
    outForDelivery(s, 'DH-002');
    failWith(s, 'DH-002', 'RC-REFUSED');
    rejects(s, () => M.confirmReceipt(s, KHO, { kind: 'RETURN', orderId: 'DH-002', receiptNo: '' }), 'ERR_RECEIPT_REQUIRED');
    rejects(s, () => M.confirmReceipt(s, KHO, { kind: 'RETURN', orderId: 'DH-002', receiptNo: 'phieu-1' }), 'ERR_BAD_REQUEST');
    assert.equal(M.confirmReceipt(s, KHO, { kind: 'RETURN', orderId: 'DH-002', receiptNo: 'KHO-0009' }).order.status, 'RETURNED');
    rejects(s, () => M.confirmReceipt(s, KHO, { kind: 'RETURN', orderId: 'DH-002', receiptNo: 'KHO-0010' }), 'ERR_STATE');
  });
});

describe('GD-26: chỉ shipper của lần giao ghi kết quả, báo thất bại phải có bằng chứng', () => {
  test('shipper khác không ghi POD hay thất bại thay (ERR_NOT_ATTEMPT_OWNER); mã shipper lấy từ người thao tác', () => {
    const s = fresh();
    outForDelivery(s, 'DH-001', 'SANG-15', SP2);
    assert.equal(M.currentAttempt(s, 'DH-001').courierId, 'sp-02');
    rejects(s, () => M.recordPod(s, SP, 'DH-001', { otpCode: otpOf(s, 'DH-001') }), 'ERR_NOT_ATTEMPT_OWNER');
    rejects(s, () => M.recordFailure(s, SP, 'DH-001', { reasonCode: 'RC-ABSENT', evidence: evidence(s, 'DH-001') }), 'ERR_NOT_ATTEMPT_OWNER');
    assert.equal(deliver(s, 'DH-001', SP2).order.status, 'DELIVERED');
  });

  test('thiếu vị trí, ở xa địa chỉ, chưa gọi khách hoặc gọi trước khi nhận hàng: ERR_EVIDENCE_REQUIRED', () => {
    const s = fresh();
    outForDelivery(s, 'DH-001');
    const fail = (ev, rc = 'RC-ABSENT') => () => M.recordFailure(s, SP, 'DH-001', { reasonCode: rc, evidence: ev });
    rejects(s, fail(undefined), 'ERR_EVIDENCE_REQUIRED');
    rejects(s, fail({ ...HUB, calledAt: s.now }), 'ERR_EVIDENCE_REQUIRED');
    rejects(s, fail(evidence(s, 'DH-001', { call: false })), 'ERR_EVIDENCE_REQUIRED');
    rejects(s, fail(evidence(s, 'DH-001', { call: false }), 'RC-BAD-ADDRESS'), 'ERR_EVIDENCE_REQUIRED');
    rejects(s, fail({ ...evidence(s, 'DH-001'), calledAt: '2026-12-15T07:59' }), 'ERR_EVIDENCE_REQUIRED');
    rejects(s, fail({ ...evidence(s, 'DH-001'), calledAt: '2026-02-30T10:00' }), 'ERR_EVIDENCE_REQUIRED');
    const r = failWith(s, 'DH-001');
    assert.deepEqual([r.events[0].data.called, r.events[0].data.distanceM < 300], [true, true]);
    assert.equal(M.currentAttempt(s, 'DH-001').evidence.calledAt, '2026-12-15T08:00');
  });

  test('RC-REFUSED cần vị trí nhưng không bắt buộc cuộc gọi; bán kính đọc từ chính sách', () => {
    const s = fresh();
    outForDelivery(s, 'DH-002');
    const loc = { lat: s.orders['DH-002'].lat + 0.002, lng: s.orders['DH-002'].lng }; // ~220 m
    M.updatePolicy(s, QL, { policy: { evidenceRadiusM: 100 } });
    rejects(s, () => M.recordFailure(s, SP, 'DH-002', { reasonCode: 'RC-REFUSED', evidence: loc }), 'ERR_EVIDENCE_REQUIRED');
    M.updatePolicy(s, QL, { policy: { evidenceRadiusM: 300 } });
    assert.equal(M.recordFailure(s, SP, 'DH-002', { reasonCode: 'RC-REFUSED', evidence: loc }).order.status, 'RETURN_REQUESTED');
  });

  test('khách khiếu nại "tôi có ở nhà": gắn cờ lần giao, bù một lượt vào trần, tối đa một lần; KPI theo shipper ghi nhận', () => {
    const s = fresh();
    outForDelivery(s, 'DH-001');
    failWith(s, 'DH-001');
    assert.equal(M.rescheduleOptions(s, KH, 'DH-001', { token: s.orders['DH-001'].rescheduleToken }).canDispute, true);
    rejects(s, () => M.reschedule(s, CS, 'DH-001', { shiftId: 'CHIEU-15', dispute: true }), 'ERR_BAD_REQUEST');
    const r = book(s, 'DH-001', { shiftId: 'CHIEU-15', dispute: true });
    assert.deepEqual(typesOf(r), ['DELIVERY_DISPUTED', 9]);
    assert.deepEqual([r.budget.limit, s.budgets['DH-001'].bonus, s.budgets['DH-001'].disputed], [54000, 18000, true]);
    assert.equal(s.attempts.find((a) => a.orderId === 'DH-001' && a.no === 1).disputed, true);
    M.advanceClock(s, '2026-12-15T13:00');
    M.startAttempt(s, SP, 'DH-001');
    failWith(s, 'DH-001');
    assert.equal(M.rescheduleOptions(s, KH, 'DH-001', { token: s.orders['DH-001'].rescheduleToken }).canDispute, false);
    rejects(s, () => book(s, 'DH-001', { shiftId: 'TOI-15', dispute: true }), 'ERR_BAD_REQUEST');
    const k = computeKpi(s);
    const sp = k.couriers.find((c) => c.courierId === 'sp-01');
    assert.deepEqual([sp.attempts, sp.failed, sp.disputed, sp.failRate], [2, 2, 1, 1]);
    assert.equal(k.retryCost.disputesCredited, 1);
  });
});

describe('AS-05: liên kết hẹn có token; đơn sai địa chỉ do CSKH xác minh', () => {
  test('khách cần token của tin nhắn mới nhất; token mới mỗi chu kỳ và hết hiệu lực sau khi đặt', () => {
    const s = fresh();
    outForDelivery(s, 'DH-001');
    failWith(s, 'DH-001');
    const t1 = s.orders['DH-001'].rescheduleToken;
    assert.match(t1, /^[0-9a-f]{24}$/);
    rejects(s, () => M.rescheduleOptions(s, KH, 'DH-001'), 'ERR_LINK_INVALID');
    rejects(s, () => M.reschedule(s, KH, 'DH-001', { shiftId: 'CHIEU-15', token: 'x'.repeat(24) }), 'ERR_LINK_INVALID');
    rejects(s, () => M.reschedule(s, KH, 'DH-001', { shiftId: 'CHIEU-15', token: t1, address: { address: 'x' } }), 'ERR_BAD_REQUEST');
    book(s, 'DH-001', { shiftId: 'CHIEU-15' });
    assert.equal(s.orders['DH-001'].rescheduleToken, null);
    M.advanceClock(s, '2026-12-15T13:00');
    M.startAttempt(s, SP, 'DH-001');
    failWith(s, 'DH-001');
    assert.notEqual(s.orders['DH-001'].rescheduleToken, t1);
    rejects(s, () => M.reschedule(s, KH, 'DH-001', { shiftId: 'TOI-15', token: t1 }), 'ERR_LINK_INVALID');
    relay(s);
    assert.ok(s.mailbox.filter((m) => m.kind === 'LINK').at(-1).link.endsWith(`token=${s.orders['DH-001'].rescheduleToken}`));
  });

  test('sai địa chỉ: chủ CSKH 48h, không gửi liên kết mà báo CSKH sẽ gọi; khách không tự đặt; CSKH sửa địa chỉ rồi đặt ca', () => {
    const s = fresh();
    outForDelivery(s, 'DH-003');
    const o = failWith(s, 'DH-003', 'RC-BAD-ADDRESS').order;
    assert.deepEqual([o.owner, o.deadline, o.addressCheck, o.rescheduleToken], ['care', '2026-12-17T08:00', 'PENDING', null]);
    relay(s); // relay chạy muộn: tin báo ca và OTP đã cũ (đơn đi tiếp) nên bị bỏ, chỉ còn tin CSKH sẽ gọi
    assert.deepEqual(kinds(s, 'DH-003'), ['CARE']);
    rejects(s, () => M.rescheduleOptions(s, KH, 'DH-003', { token: 'x' }), 'ERR_ADDRESS_UNVERIFIED');
    rejects(s, () => M.reschedule(s, CS, 'DH-003', { shiftId: 'CHIEU-15' }), 'ERR_ADDRESS_UNVERIFIED');
    const addr = { address: 'Số 12 ngõ 5 Bạch Mai', district: 'HBT', lat: o.lat + 0.0002, lng: o.lng };
    rejects(s, () => M.reschedule(s, CS, 'DH-003', { shiftId: 'CHIEU-15', address: { ...addr, district: 'hbt' } }), 'ERR_BAD_REQUEST');
    rejects(s, () => M.reschedule(s, CS, 'DH-003', { shiftId: 'CHIEU-15', address: { ...addr, lat: 48.85 } }), 'ERR_BAD_REQUEST');
    const r = M.reschedule(s, CS, 'DH-003', { shiftId: 'CHIEU-15', address: addr });
    assert.deepEqual(typesOf(r), ['ADDRESS_VERIFIED', 9]);
    assert.deepEqual([r.order.address, r.order.addressCheck, r.events[0].data.changed, r.events[1].actorRole], [addr.address, 'VERIFIED', true, 'care']);
  });

  test('sai địa chỉ quá 48h không xác minh được: hoàn qua AS-07 (#12), không qua #11', () => {
    const s = fresh();
    outForDelivery(s, 'DH-003');
    failWith(s, 'DH-003', 'RC-BAD-ADDRESS');
    const r = M.advanceClock(s, '2026-12-17T08:00');
    assert.deepEqual(r.fired.map((e) => [e.orderId, e.transition, e.data.reason]), [['DH-003', 12, 'NO_CONTACT']]);
  });

  test('CSKH chuyển hoàn sớm có lý do (#12) chỉ khi mình là chủ đơn', () => {
    const s = fresh();
    outForDelivery(s, 'DH-001');
    outForDelivery(s, 'DH-003');
    failWith(s, 'DH-001');
    failWith(s, 'DH-003', 'RC-BAD-ADDRESS');
    rejects(s, () => M.requestReturn(s, CS, 'DH-001', { reason: 'CUSTOMER_CANCELLED' }), 'ERR_STATE');
    rejects(s, () => M.requestReturn(s, CS, 'DH-003', {}), 'ERR_BAD_REQUEST');
    rejects(s, () => M.requestReturn(s, QL, 'DH-003'), 'ERR_STATE');
    const r = M.requestReturn(s, CS, 'DH-003', { reason: 'OUT_OF_AREA', note: 'Khách chuyển ra Bắc Ninh' });
    assert.deepEqual([r.order.status, r.events[0].transition, r.events[0].actorRole, r.events[0].data.decision, r.events[0].data.reason], ['RETURN_REQUESTED', 12, 'care', 'CARE_RETURN', 'OUT_OF_AREA']);
  });
});

describe('R4: mọi đơn chờ đều có chủ và hạn; quá hạn thì chuyển cấp', () => {
  test('#2 tràn ca: chủ điều phối, hạn = đầu ca kế', () => {
    const s = fresh();
    for (const id of ['DH-001', 'DH-002', 'DH-003', 'DH-004', 'DH-005']) M.assignToShift(s, DP, 'SANG-15', id);
    const o = M.assignToShift(s, DP, 'SANG-15', 'DH-006').order;
    assert.deepEqual([o.owner, o.deadline], ['dispatcher', '2026-12-15T13:00']);
  });

  test('#6 khách vắng: chủ khách, hạn +24h; sai địa chỉ: chủ CSKH ngay, hạn +48h', () => {
    const s = fresh();
    outForDelivery(s, 'DH-001');
    outForDelivery(s, 'DH-002');
    const a = failWith(s, 'DH-001').order;
    const b = failWith(s, 'DH-002', 'RC-BAD-ADDRESS').order;
    assert.deepEqual([a.owner, a.deadline], ['customer', '2026-12-16T08:00']);
    assert.deepEqual([b.owner, b.deadline], ['care', '2026-12-17T08:00']);
  });

  test('bộ hẹn giờ: 24h không phản hồi → CSKH (#11, 1 sự kiện); thêm 24h → hoàn qua AS-07 (#12)', () => {
    const s = fresh();
    outForDelivery(s, 'DH-001');
    failWith(s, 'DH-001');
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
    failWith(s, 'DH-011');
    failWith(s, 'DH-012');
    const q = { token: s.orders['DH-012'].rescheduleToken };
    assert.ok(M.rescheduleOptions(s, KH, 'DH-012', q).shifts.some((x) => x.id === 'TOI-15'));
    book(s, 'DH-011', { shiftId: 'TOI-15' });
    assert.ok(!M.rescheduleOptions(s, KH, 'DH-012', q).shifts.some((x) => x.id === 'TOI-15'), 'GET chỉ hiện ca còn chỗ');
    const r = book(s, 'DH-012', { shiftId: 'TOI-15' });
    assert.deepEqual([r.result, r.reason, r.order.status, r.order.preferredSlot, r.order.owner, r.order.deadline], ['QUEUED', 'CAPACITY_FULL', 'PENDING_REASSIGN', 'TOI', 'dispatcher', '2026-12-15T18:00']);
    // ERR_CAPACITY_FULL giữ nguyên owner, deadline, preferredSlot
    rejects(s, () => M.assignToShift(s, DP, 'TOI-15', 'DH-012'), 'ERR_CAPACITY_FULL');
    const placed = M.assignToShift(s, DP, 'TOI-16', 'DH-012');
    assert.equal(placed.events[0].data.slotMatch, true);
  });

  test('#16 rồi #1 giữ khung khách chọn: gán lệch buổi thì slotMatch = false, preferredSlot vẫn là buổi khách muốn', () => {
    const s = fresh();
    outForDelivery(s, 'DH-011');
    failWith(s, 'DH-011');
    assert.equal(book(s, 'DH-011', { preferredSlot: 'TOI' }).order.shiftId, 'TOI-15');
    M.advanceClock(s, '2026-12-15T21:00'); // shipper chưa nhận hàng → #16
    const o = s.orders['DH-011'];
    assert.deepEqual([o.status, o.preferredSlot, o.deadline], ['PENDING_REASSIGN', 'TOI', '2026-12-16T18:00']);
    const placed = M.assignToShift(s, DP, 'SANG-16', 'DH-011');
    assert.deepEqual([placed.events[0].data.slotMatch, placed.events[0].data.preferredSlot, o.preferredSlot], [false, 'TOI', 'TOI']);
    assert.equal(computeKpi(s).rescheduleSlotMatch.matched < computeKpi(s).rescheduleSlotMatch.placed, true);
  });

  test('preferredSlot: có ca trống sớm nhất thì đặt luôn; CSKH được hẹn hộ khách (sau #11)', () => {
    const s = fresh();
    outForDelivery(s, 'DH-001');
    failWith(s, 'DH-001');
    M.advanceClock(s, '2026-12-16T08:00'); // #11 chuyển CSKH
    const r = M.reschedule(s, CS, 'DH-001', { preferredSlot: 'TOI' });
    assert.deepEqual([r.result, r.order.shiftId], ['BOOKED', 'TOI-16']);
    assert.equal(r.events[0].actorRole, 'care');
  });

  test('#16 hết ca: đơn chưa nhận hàng về hàng chờ có chủ, không tính lượt giao; đơn đang đi giao sang #17 và vẫn báo kết quả được', () => {
    const s = fresh();
    for (const id of ['DH-001', 'DH-002', 'DH-003', 'DH-004', 'DH-005']) M.assignToShift(s, DP, 'SANG-15', id);
    M.advanceClock(s, '2026-12-15T08:00');
    for (const id of ['DH-001', 'DH-002']) { M.startAttempt(s, SP, id); deliver(s, id); }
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
    failWith(s, 'DH-003');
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
    M.startAttempt(s, SP2, 'DH-001'); // lần giao thứ hai, shipper khác, có trừ ngân sách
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
    const pod = M.recordPod(s, SP2, 'DH-001', { photoRef: 'anh-cua.jpg' }); // giao rồi mà quên ghi: vẫn đóng được đơn
    assert.deepEqual([pod.order.status, pod.order.owner, pod.order.deadline], ['DELIVERED', null, null]);
    assert.deepEqual(transitionsOf(s, 'DH-001'), [1, 3, 5, 6, 9, 3, 17, 4]);
    assert.equal(computeKpi(s).unreported.count, 0);
  });

  test('advanceClock giữ đúng thứ tự (thời điểm, mã đơn) và chạy tiếp hạn mới sinh ra trong cùng lần tua (#11 rồi #12)', () => {
    const s = fresh();
    for (const id of ['DH-002', 'DH-001']) { outForDelivery(s, id); failWith(s, id); }
    const r = M.advanceClock(s, '2026-12-17T12:00');
    assert.deepEqual(r.fired.map((e) => [e.orderId, e.transition]), [['DH-001', 11], ['DH-002', 11], ['DH-001', 12], ['DH-002', 12]]);
    assert.ok(r.fired.every((e, i) => i === 0 || r.fired[i - 1].at <= e.at), 'thời điểm không giảm');
    rejects(s, () => M.advanceClock(s, '2026-12-32T10:00'), 'ERR_BAD_REQUEST');
    rejects(s, () => M.advanceClock(s, '2026-12-15T10:00'), 'ERR_BAD_REQUEST');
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

describe('AS-14 đối soát hết ca (#18)', () => {
  test('hàng chưa tới khách: hủy lần giao, hoàn chi phí, attemptCount − 1, về hàng chờ của điều phối; KPI ghi cho shipper', () => {
    const s = fresh();
    outForDelivery(s, 'DH-001');
    failAndBook(s, 'DH-001', 'CHIEU-15');
    M.advanceClock(s, '2026-12-15T13:00');
    M.startAttempt(s, SP2, 'DH-001');
    M.advanceClock(s, '2026-12-15T17:00'); // #17
    rejects(s, () => M.reconcile(s, SP2, 'DH-001', { outcome: 'NOT_REACHED' }), 'ERR_ROLE');
    rejects(s, () => M.reconcile(s, DP, 'DH-001', { outcome: 'DELIVERED' }), 'ERR_BAD_REQUEST');
    const r = M.reconcile(s, DP, 'DH-001', { outcome: 'NOT_REACHED', note: 'Xe hỏng, hàng về kho' });
    const o = r.order;
    assert.deepEqual([o.status, o.owner, o.deadline, o.shiftId, o.attemptCount, s.budgets['DH-001'].spent], ['PENDING_REASSIGN', 'dispatcher', '2026-12-15T18:00', null, 1, 0 + 0 + 0]);
    assert.deepEqual([r.events.length, r.events[0].transition, r.events[0].data.refunded, r.events[0].data.courierId], [1, 18, 18000, 'sp-02']);
    assert.equal(M.currentAttempt(s, 'DH-001').result, 'CANCELLED');
    const sp2 = computeKpi(s).couriers.find((c) => c.courierId === 'sp-02');
    assert.deepEqual([sp2.attempts, sp2.cancelled, sp2.unreported], [1, 1, 1]);
    rejects(s, () => M.reconcile(s, DP, 'DH-001', { outcome: 'NOT_REACHED' }), 'ERR_STATE');
    const again = M.assignToShift(s, DP, 'TOI-15', 'DH-001');
    assert.equal(again.events[0].data.kind, 'retry');
    M.advanceClock(s, '2026-12-15T18:00');
    assert.equal(M.startAttempt(s, SP, 'DH-001').events[0].data.cost, 18000, 'lần giao lại kế tiếp vẫn tính lại vào trần');
    assert.deepEqual(transitionsOf(s, 'DH-001'), [1, 3, 5, 6, 9, 3, 17, 18, 1, 3]);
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
    rejects(s, () => M.confirmReceipt(s, QL, { kind: 'RETURN', orderId: 'DH-001', receiptNo: 'KHO-0001' }), 'ERR_ROLE');
    rejects(s, () => M.orderEvents(s, { role: null }, 'DH-001'), 'ERR_ROLE');
    rejects(s, () => M.updatePolicy(s, DP, { policy: { retryBudget: 1 } }), 'ERR_ROLE');
    rejects(s, () => M.planRoute(s, QL, 'SANG-15'), 'ERR_ROLE');
    rejects(s, () => M.createExchange(s, SP, 'DH-001'), 'ERR_ROLE');
    rejects(s, () => M.reconcile(s, CS, 'DH-001', { outcome: 'NOT_REACHED' }), 'ERR_ROLE');
    rejects(s, () => M.assignToShift(s, { role: 'system' }, 'SANG-15', 'DH-001'), 'ERR_ROLE');
  });

  test('ERR_STATE, ERR_SHIFT_UNKNOWN, mã sai khuôn dạng và lệnh sai thời điểm ca', () => {
    const s = fresh();
    rejects(s, () => M.assignToShift(s, DP, 'TOI-99', 'DH-001'), 'ERR_SHIFT_UNKNOWN');
    rejects(s, () => M.assignToShift(s, DP, 'constructor', 'DH-001'), 'ERR_SHIFT_UNKNOWN');
    rejects(s, () => M.assignToShift(s, DP, 'SANG-15', '__proto__'), 'ERR_BAD_REQUEST');
    rejects(s, () => M.assignToShift(s, DP, 'SANG-15', 'DH-999'), 'ERR_NOT_FOUND');
    rejects(s, () => M.startAttempt(s, SP, 'DH-001'), 'ERR_STATE');
    M.assignToShift(s, DP, 'SANG-15', 'DH-001');
    rejects(s, () => M.startAttempt(s, SP, 'DH-001'), 'ERR_STATE'); // 07:00, ca chưa chạy
    rejects(s, () => M.assignToShift(s, DP, 'CHIEU-15', 'DH-001'), 'ERR_STATE');
    rejects(s, () => M.rescheduleOptions(s, KH, 'DH-001'), 'ERR_STATE');
    rejects(s, () => M.approveException(s, QL, 'DH-001'), 'ERR_STATE');
    rejects(s, () => M.requestReturn(s, QL, 'DH-001'), 'ERR_STATE');
    rejects(s, () => M.reconcile(s, DP, 'DH-001', { outcome: 'NOT_REACHED' }), 'ERR_STATE');
    M.advanceClock(s, '2026-12-15T12:00');
    rejects(s, () => M.assignToShift(s, DP, 'SANG-15', 'DH-002'), 'ERR_BAD_REQUEST'); // ca đã kết thúc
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
    step(() => failWith(s, 'DH-007'), 2); // #5 + #6
    step(() => M.rescheduleOptions(s, KH, 'DH-007', { token: s.orders['DH-007'].rescheduleToken }), 0);
    step(() => M.advanceClock(s, '2026-12-16T08:00'), 1); // #11 đổi chủ cũng là một sự kiện
    step(() => M.reschedule(s, CS, 'DH-007', { shiftId: 'CHIEU-16' }), 1);
    step(() => M.planRoute(s, DP, 'CHIEU-16'), 0);
    step(() => M.orderEvents(s, QL, 'DH-007'), 0);
    step(() => relay(s), 0);
    assert.deepEqual(s.events.map((e) => e.seq), s.events.map((_, i) => i + 1), 'seq tăng liên tục');
  });
});

describe('Outbox và cổng thông báo (ADR-003, GD-11)', () => {
  test('2 tin mỗi lượt giao: báo ca khi xếp ca (#1), OTP khi nhận hàng (#3); #16 báo dời ca', () => {
    const s = fresh();
    M.assignToShift(s, DP, 'SANG-15', 'DH-002');
    relay(s);
    liveOut(s, 'DH-001');
    M.advanceClock(s, '2026-12-15T12:00'); // DH-002 chưa nhận hàng → #16
    relay(s);
    assert.deepEqual(kinds(s, 'DH-001'), ['SHIFT', 'OTP']);
    assert.deepEqual(kinds(s, 'DH-002'), ['SHIFT', 'REQUEUE']);
    assert.ok(s.mailbox.every((m) => /^\*+\d{3}$/.test(m.to)), 'số điện thoại trong tin bị che');
  });

  test('nhà cung cấp SMS lỗi: lệnh shipper vẫn thành công, tin nằm chờ; hoạt động lại thì phát theo thứ tự seq', () => {
    const s = fresh();
    outForDelivery(s, 'DH-001');
    outForDelivery(s, 'DH-002');
    relay(s);
    s.notifier.down = true;
    failWith(s, 'DH-001');
    failWith(s, 'DH-002');
    relay(s);
    assert.equal(s.mailbox.filter((m) => m.kind === 'LINK').length, 0);
    assert.ok(outboxPending(s) >= 3);
    assert.equal(s.outbox.cursors.route, s.events.length, 'con trỏ của AC-03 không bị cổng tin nhắn chặn');
    s.notifier.down = false;
    relay(s);
    const links = s.mailbox.filter((m) => m.kind === 'LINK');
    assert.deepEqual(links.map((m) => m.orderId), ['DH-001', 'DH-002']);
    assert.ok(links[0].eventSeq < links[1].eventSeq);
    assert.equal(s.outbox.cursors.notify, s.events.length);
  });

  test('tin không còn đúng trạng thái thì bỏ qua: cổng lỗi lâu, CSKH đã hẹn xong thì không gửi liên kết cũ', () => {
    const s = fresh();
    liveOut(s, 'DH-001');
    s.notifier.down = true;
    failWith(s, 'DH-001');
    M.advanceClock(s, '2026-12-16T08:00'); // #11 sang CSKH
    M.reschedule(s, CS, 'DH-001', { shiftId: 'CHIEU-16' });
    s.notifier.down = false;
    relay(s);
    assert.deepEqual(kinds(s, 'DH-001'), ['SHIFT', 'OTP', 'SHIFT']);
    assert.equal(outboxPending(s), 0);
  });

  test('giao lại cùng sự kiện (at-least-once) không sinh tin trùng: chống trùng theo seq', () => {
    const s = fresh();
    liveOut(s, 'DH-001');
    failWith(s, 'DH-001');
    relay(s);
    const ev = s.events.find((e) => e.transition === 6);
    notify(s, ev);
    notify(s, ev);
    s.outbox.cursors.notify = 0; // giả lập relay khởi động lại và phát lại từ đầu
    relay(s);
    const links = s.mailbox.filter((m) => m.kind === 'LINK');
    assert.equal(links.length, 1);
    assert.equal(links[0].eventSeq, ev.seq);
    assert.equal(s.mailbox.length, 3);
  });

  test('duyệt ngoại lệ (#13) cũng gửi liên kết hẹn mới; số điện thoại trong tin bị che', () => {
    const s = fresh();
    toDecision(s);
    relay(s);
    const before = s.mailbox.length;
    M.approveException(s, QL, 'DH-007');
    relay(s);
    assert.equal(s.mailbox.length, before + 1);
    assert.equal(s.mailbox.at(-1).kind, 'LINK');
    assert.match(s.mailbox.at(-1).to, /^\*+007$/);
  });
});

describe('KPI (AS-10)', () => {
  test('FADR, hàng chờ theo khung, tỷ lệ hẹn đúng khung', () => {
    const s = fresh();
    for (const id of ['DH-001', 'DH-002']) outForDelivery(s, id);
    deliver(s, 'DH-001');
    failWith(s, 'DH-002');
    book(s, 'DH-002', { preferredSlot: 'TOI' });
    const k = computeKpi(s);
    assert.equal(k.fadr.value, 0.5);
    assert.equal(k.rescheduleSlotMatch.value, 1);
    assert.equal(k.r1Violations, 0);
    assert.equal(k.notifications.outboxPending, s.events.length);
    const sp = k.couriers.find((c) => c.courierId === 'sp-01');
    assert.deepEqual([sp.attempts, sp.delivered, sp.failed, sp.failRate], [2, 1, 1, 0.5]);
  });

  test('FADR không tính lần giao bị hủy khi đối soát (#18)', () => {
    const s = fresh();
    outForDelivery(s, 'DH-001');
    outForDelivery(s, 'DH-002');
    deliver(s, 'DH-002');
    M.reconcile(s, DP, 'DH-001', { outcome: 'NOT_REACHED' });
    assert.deepEqual([computeKpi(s).fadr.firstAttempts, computeKpi(s).fadr.value], [1, 1]);
  });
});

describe('Đổi chính sách giữa chừng qua AS-11: không hồi tố', () => {
  test('tăng costPerAttempt sau khi đã mở quyền giao lại: lượt kế trừ đúng số đã chốt, không đơn nào vượt trần', () => {
    const s = fresh();
    outForDelivery(s, 'DH-007');
    failAndBook(s, 'DH-007', 'CHIEU-15');
    assert.equal(s.budgets['DH-007'].reservedCost, 18000);
    M.updatePolicy(s, QL, { policy: { costPerAttempt: 40000 } });
    M.advanceClock(s, '2026-12-15T13:00');
    assert.equal(M.startAttempt(s, SP, 'DH-007').events[0].data.cost, 18000);
    assert.deepEqual([s.budgets['DH-007'].spent, s.budgets['DH-007'].reservedCost, computeKpi(s).retryCost.overBudget], [18000, null, 0]);
    // chính sách mới có hiệu lực ở lần đánh giá kế (NFR-B4): còn 18.000 < 40.000 nên chờ quản lý quyết định
    assert.equal(failWith(s, 'DH-007').decision, 'DECISION');
    assert.equal(computeKpi(s).retryCost.overBudget, 0);
  });

  test('hạ retryBudget sau khi khách khiếu nại: lượt bù giữ nguyên, chỉ phần ngân sách chuẩn theo chính sách mới', () => {
    const s = fresh();
    outForDelivery(s, 'DH-007');
    failWith(s, 'DH-007');
    M.reschedule(s, KH, 'DH-007', { shiftId: 'CHIEU-15', dispute: true, token: s.orders['DH-007'].rescheduleToken });
    assert.deepEqual([s.budgets['DH-007'].limit, s.budgets['DH-007'].bonus], [54000, 18000]);
    M.updatePolicy(s, QL, { policy: { retryBudget: 18000 } });
    M.advanceClock(s, '2026-12-15T13:00');
    M.startAttempt(s, SP, 'DH-007');
    const d = failWith(s, 'DH-007');
    assert.deepEqual([d.decision, s.budgets['DH-007'].limit, s.budgets['DH-007'].spent], ['RESCHEDULE', 36000, 18000], 'trần = 18.000 chuẩn + 18.000 bù khiếu nại');
  });

  test('lượt giao lại bị hủy khi đối soát (#18) không mất số đã chốt, kể cả khi chính sách vừa đổi', () => {
    const s = fresh();
    outForDelivery(s, 'DH-001');
    failAndBook(s, 'DH-001', 'CHIEU-15');
    M.advanceClock(s, '2026-12-15T13:00');
    M.startAttempt(s, SP, 'DH-001');
    M.updatePolicy(s, QL, { policy: { costPerAttempt: 40000 } });
    M.reconcile(s, DP, 'DH-001', { outcome: 'NOT_REACHED' });
    assert.deepEqual([s.budgets['DH-001'].spent, s.budgets['DH-001'].reservedCost], [0, 18000]);
    M.assignToShift(s, DP, 'TOI-15', 'DH-001');
    M.advanceClock(s, '2026-12-15T18:00');
    assert.equal(M.startAttempt(s, SP, 'DH-001').events[0].data.cost, 18000);
    assert.equal(computeKpi(s).retryCost.overBudget, 0);
  });

  test('AS-11 không tính lại sổ của ca đã kết thúc: đổi tỷ lệ dự phòng chỉ áp cho ca Tối chưa kết thúc', () => {
    const s = fresh();
    M.advanceClock(s, '2026-12-15T22:00');
    M.updatePolicy(s, QL, { policy: { eveningRetryReserveRatio: 0.5 } });
    assert.deepEqual([s.ledgers['TOI-15'].retryReserve, s.ledgers['TOI-16'].retryReserve], [1, 2]);
  });
});

describe('Khiếu nại khi đơn đã hết lượt giao lại (#7)', () => {
  test('#7 gửi liên kết khiếu nại; khách chỉ đặt lại được khi khiếu nại, được bù một lượt và giao lại không vượt trần', () => {
    const s = fresh();
    toDecision(s);
    const o = s.orders['DH-007'];
    assert.equal(o.status, 'AWAITING_DECISION');
    assert.ok(o.rescheduleToken, '#7 cấp liên kết khiếu nại');
    relay(s);
    assert.match(s.mailbox.filter((m) => m.orderId === 'DH-007' && m.kind === 'LINK').at(-1).text, /hết số lần giao lại/);
    const token = o.rescheduleToken;
    assert.equal(M.rescheduleOptions(s, KH, 'DH-007', { token }).disputeOnly, true);
    rejects(s, () => M.reschedule(s, KH, 'DH-007', { shiftId: 'SANG-16', token }), 'ERR_STATE');
    rejects(s, () => M.reschedule(s, CS, 'DH-007', { shiftId: 'SANG-16' }), 'ERR_STATE');
    rejects(s, () => M.reschedule(s, KH, 'DH-007', { shiftId: 'SANG-16', dispute: true, token: 'sai' }), 'ERR_LINK_INVALID');
    const r = M.reschedule(s, KH, 'DH-007', { shiftId: 'SANG-16', dispute: true, token });
    assert.deepEqual(typesOf(r), ['DELIVERY_DISPUTED', 9]);
    assert.deepEqual([r.order.status, r.budget.limit, r.budget.spent, r.budget.reservedCost, r.order.rescheduleToken], ['ASSIGNED', 54000, 36000, 18000, null]);
    M.advanceClock(s, '2026-12-16T08:00');
    assert.equal(M.startAttempt(s, SP, 'DH-007').events[0].data.cost, 18000);
    assert.equal(computeKpi(s).retryCost.overBudget, 0);
  });

  test('quản lý duyệt hoặc hết hạn thì liên kết khiếu nại ở #7 hết hiệu lực', () => {
    const s = fresh();
    toDecision(s);
    const old = s.orders['DH-007'].rescheduleToken;
    M.approveException(s, QL, 'DH-007');
    assert.notEqual(s.orders['DH-007'].rescheduleToken, old);
    rejects(s, () => M.reschedule(s, KH, 'DH-007', { shiftId: 'SANG-16', token: old }), 'ERR_LINK_INVALID');
    const t = fresh();
    toDecision(t);
    M.advanceClock(t, '2026-12-15T23:00'); // quá 4h: #14
    assert.deepEqual([t.orders['DH-007'].status, t.orders['DH-007'].rescheduleToken], ['RETURN_REQUESTED', null]);
  });

  test('không có liên kết khiếu nại ở #7 khi đơn đã khiếu nại một lần hoặc do CSKH xác minh địa chỉ', () => {
    const s = fresh({ retryBudget: 0 });
    outForDelivery(s, 'DH-001');
    failWith(s, 'DH-001', 'RC-BAD-ADDRESS');
    outForDelivery(s, 'DH-002');
    failWith(s, 'DH-002', 'RC-ABSENT');
    relay(s);
    assert.deepEqual([s.orders['DH-001'].status, s.orders['DH-001'].rescheduleToken, kinds(s, 'DH-001').includes('LINK')], ['AWAITING_DECISION', null, false]);
    assert.ok(s.orders['DH-002'].rescheduleToken && kinds(s, 'DH-002').includes('LINK'));
    M.reschedule(s, KH, 'DH-002', { shiftId: 'CHIEU-15', dispute: true, token: s.orders['DH-002'].rescheduleToken });
    M.advanceClock(s, '2026-12-15T13:00');
    M.startAttempt(s, SP, 'DH-002');
    failWith(s, 'DH-002', 'RC-ABSENT');
    assert.deepEqual([s.orders['DH-002'].status, s.orders['DH-002'].rescheduleToken], ['AWAITING_DECISION', null]);
  });
});

describe('Gửi lại OTP trên lần giao đang mở (AS-02 resendOtp)', () => {
  test('đơn đổi bị khóa OTP: báo đúng cách xử lý, gửi lại mã mới (tối đa 2 lần, đúng shipper) rồi giao được', () => {
    const s = fresh();
    outForDelivery(s, 'DH-001');
    deliver(s, 'DH-001');
    const x = M.createExchange(s, DP, 'DH-001').exchangeOrder;
    M.assignToShift(s, DP, 'CHIEU-15', x.id);
    M.advanceClock(s, '2026-12-15T13:00');
    M.startAttempt(s, SP, x.id);
    relay(s);
    const first = otpOf(s, x.id);
    const wrong = first === '0000' ? '1111' : '0000';
    for (let i = 0; i < 5; i++) assert.throws(() => M.recordPod(s, SP, x.id, { otpCode: wrong, collectId: x.expectedCollectId }), (e) => e.code === 'ERR_OTP_INVALID');
    assert.throws(() => M.recordPod(s, SP, x.id, { otpCode: first, collectId: x.expectedCollectId }), (e) => /đơn đổi không dùng ảnh: xin gửi lại mã mới/.test(e.message));
    rejects(s, () => M.startAttempt(s, SP2, x.id, { resendOtp: true }), 'ERR_NOT_ATTEMPT_OWNER');
    const r = M.startAttempt(s, SP, x.id, { resendOtp: true });
    assert.deepEqual([r.events.length, r.events[0].type, r.events[0].transition, r.order.status], [1, 'OTP_RESENT', null, 'OUT_FOR_DELIVERY']);
    assert.equal(s.otpFails[s.attempts.length - 1], 0, 'mã mới: mở lại bộ đếm sai');
    relay(s);
    const otps = s.mailbox.filter((m) => m.orderId === x.id && m.kind === 'OTP');
    assert.deepEqual([otps.length, otps.at(-1).otp], [2, otpOf(s, x.id)]);
    M.startAttempt(s, SP, x.id, { resendOtp: true });
    rejects(s, () => M.startAttempt(s, SP, x.id, { resendOtp: true }), 'ERR_OTP_INVALID');
    assert.equal(deliver(s, x.id, SP, { collectId: x.expectedCollectId }).order.status, 'DELIVERED');
    rejects(s, () => M.startAttempt(s, SP, x.id, { resendOtp: true }), 'ERR_STATE');
  });
});

describe('AS-12, AS-01 và AS-05: tuyến, thứ tự phân lại, quận phục vụ', () => {
  test('AS-12 bỏ điểm dừng của đơn đã rời ca (#18 giữa ca) và tính lại quãng đường; chỗ đã đặt trong sổ giữ nguyên', () => {
    const s = fresh();
    M.assignBatch(s, DP, 'SANG-15', ['DH-001', 'DH-002', 'DH-005']);
    const before = M.planRoute(s, DP, 'SANG-15').routes.find((r) => r.district === 'DD');
    M.advanceClock(s, '2026-12-15T08:00');
    M.startAttempt(s, SP, 'DH-001');
    M.reconcile(s, DP, 'DH-001', { outcome: 'NOT_REACHED' });
    M.assignToShift(s, DP, 'SANG-15', 'DH-007');
    const plan = M.planRoute(s, DP, 'SANG-15');
    const ids = plan.routes.flatMap((r) => r.stops.map((x) => x.orderId));
    assert.deepEqual(ids.slice().sort(), ['DH-002', 'DH-005', 'DH-007']);
    const kept = plan.routes.find((r) => r.district === 'DD' && (r.wave ?? 1) === 1);
    assert.deepEqual(kept.stops.map((x) => x.seq), [1, 2]);
    assert.ok(kept.distanceKm !== before.distanceKm, 'quãng đường tính lại sau khi bỏ điểm dừng');
    assert.equal(reserved(s.ledgers['SANG-15']), 4, 'không trả chỗ của lần giao bị hủy: ca đã tốn công cho điểm đó');
  });

  test('AS-01 gán lô xét đơn theo thứ tự ưu tiên ADR-001: ca chỉ còn 1 chỗ thì đơn giao lại đến hạn được trước', () => {
    const s = fresh();
    outForDelivery(s, 'DH-007');
    failWith(s, 'DH-007');
    M.updatePolicy(s, QL, { shifts: { 'CHIEU-15': 0, 'CHIEU-16': 0 } });
    assert.equal(book(s, 'DH-007', { preferredSlot: 'CHIEU' }).result, 'QUEUED');
    M.updatePolicy(s, QL, { shifts: { 'CHIEU-16': 1 } });
    const sh = s.shifts['CHIEU-16'];
    assert.ok(M.reassignRank(s, s.orders['DH-007'], sh).join() < M.reassignRank(s, s.orders['DH-005'], sh).join());
    const r = M.assignBatch(s, DP, 'CHIEU-16', ['DH-005', 'DH-007']);
    assert.deepEqual(r.results.map((x) => [x.orderId, x.result]), [['DH-005', 'QUEUED'], ['DH-007', 'ASSIGNED']], 'kết quả vẫn theo thứ tự gửi lên');
  });

  test('CSKH sửa địa chỉ: quận phải thuộc vùng phục vụ (DD, HBT, TX)', () => {
    const s = fresh();
    outForDelivery(s, 'DH-001');
    failWith(s, 'DH-001', 'RC-BAD-ADDRESS');
    const addr = (district, lat, lng) => ({ address: 'Số 5 ngõ 10', district, lat, lng });
    rejects(s, () => M.reschedule(s, CS, 'DH-001', { address: addr('CG', 21.03, 105.79), shiftId: 'CHIEU-15' }), 'ERR_BAD_REQUEST');
    const r = M.reschedule(s, CS, 'DH-001', { address: addr('TX', 20.994, 105.809), shiftId: 'CHIEU-15' });
    assert.deepEqual([r.result, r.order.district, r.order.addressCheck], ['BOOKED', 'TX', 'VERIFIED']);
  });
});
