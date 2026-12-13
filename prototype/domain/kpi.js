// AC-07 Bảng điều hành KPI (AS-10). Chỉ đọc; số liệu tính lại từ trạng thái và nhật ký sự kiện (FR-10).
import { reserved } from './capacityLedger.js';
import { STATUSES } from './orderStateMachine.js';
import { outboxPending } from './notificationGateway.js';

const ratio = (a, b) => (b ? Math.round((a / b) * 1000) / 1000 : null);

export function computeKpi(s) {
  const orders = Object.values(s.orders);
  const budgets = Object.values(s.budgets);

  // FADR (NFR-B2): tỷ lệ lần đi giao thứ nhất thành công, trên các lần đầu đã có kết quả (lần bị hủy nội bộ #18 không tính)
  const first = s.attempts.filter((a) => a.no === 1 && a.result && a.result !== 'CANCELLED');
  const firstOk = first.filter((a) => a.result === 'DELIVERED').length;

  // Chi phí giao lại (NFR-B1): so với trần đã chốt của chính đơn (không hồi tố khi đổi chính sách); phải luôn bằng 0
  const spentTotal = budgets.reduce((t, b) => t + b.spent, 0);
  const withRetry = budgets.filter((b) => b.spent > 0);
  const overBudget = budgets.filter((b) => b.limit !== null && b.spent > b.limit).length;

  // Mức lấp đầy từng ca, tách phần dự phòng ca Tối (FR-10); R1: reserved > capacity phải bằng 0 (NFR-A1)
  const shifts = s.shiftOrder.map((id) => {
    const L = s.ledgers[id];
    return {
      shiftId: id,
      slot: L.slot,
      capacity: L.capacity,
      reservedNew: L.reservedNew,
      reservedRetry: L.reservedRetry,
      retryReserve: L.retryReserve,
      reserved: reserved(L),
      fill: ratio(reserved(L), L.capacity),
    };
  });
  const r1Violations = shifts.filter((x) => x.reserved > x.capacity).length;

  // Đơn tràn ca (R4, NFR-A3): đếm theo preferredSlot; quá hạn = deadline đã qua mà vẫn ở hàng chờ
  const pending = orders.filter((o) => o.status === 'PENDING_REASSIGN');
  const bySlot = { SANG: 0, CHIEU: 0, TOI: 0, ANY: 0 };
  for (const o of pending) bySlot[o.preferredSlot ?? 'ANY'] = (bySlot[o.preferredSlot ?? 'ANY'] ?? 0) + 1;
  const overdue = pending.filter((o) => o.deadline && o.deadline < s.now).map((o) => o.id);

  // Đơn đang giao mà hết ca chưa có kết quả (#17, R4): điều phối phải đối soát với shipper trước hạn
  const unreported = orders.filter((o) => o.status === 'OUT_FOR_DELIVERY' && o.owner === 'dispatcher');

  // Hẹn lại đúng khung (NFR-AB1): các lần đơn giao lại được xếp ca (#9, hoặc #1 với đơn giao lại)
  const placed = s.events.filter((e) => e.data && e.data.slotMatch !== undefined && (e.transition === 9 || e.transition === 1));
  const matched = placed.filter((e) => e.data.slotMatch).length;

  // Theo từng shipper (GD-26): tỷ lệ thất bại, số lần bị khách khiếu nại, số đơn hết ca chưa báo (#17), POD bằng ảnh chờ hậu kiểm
  const byCourier = {};
  const row = (id) => (byCourier[id] ??= { courierId: id, attempts: 0, delivered: 0, failed: 0, cancelled: 0, disputed: 0, unreported: 0, photoPod: 0 });
  for (const a of s.attempts) {
    const c = row(a.courierId);
    c.attempts += 1;
    if (a.result === 'DELIVERED') c.delivered += 1;
    if (a.result === 'FAILED') c.failed += 1;
    if (a.result === 'CANCELLED') c.cancelled += 1;
    if (a.disputed) c.disputed += 1;
  }
  for (const e of s.events) {
    if (e.transition === 17 && e.data.courierId) row(e.data.courierId).unreported += 1;
    if (e.transition === 4 && e.data.pod === 'PHOTO') row(e.actorId ?? 'courier').photoPod += 1;
  }
  const couriers = Object.values(byCourier)
    .map((c) => ({ ...c, failRate: ratio(c.failed, c.delivered + c.failed) }))
    .sort((a, b) => a.courierId.localeCompare(b.courierId));

  const statusCounts = Object.fromEntries(STATUSES.map((st) => [st, 0]));
  for (const o of orders) statusCounts[o.status] += 1;

  return {
    now: s.now,
    policyVersion: s.policyVersion,
    orders: orders.length,
    statusCounts,
    fadr: { value: ratio(firstOk, first.length), firstAttempts: first.length, firstDelivered: firstOk, target: 0.9 },
    retryCost: {
      total: spentTotal,
      ordersWithRetry: withRetry.length,
      avgPerRetryOrder: withRetry.length ? Math.round(spentTotal / withRetry.length) : 0,
      max: budgets.reduce((m, b) => Math.max(m, b.spent), 0),
      budget: s.policy.retryBudget,
      overBudget,
      exceptionsApproved: budgets.filter((b) => b.exceptionApprovedBy).length,
      disputesCredited: budgets.filter((b) => b.disputed).length,
    },
    couriers,
    podAudit: Object.values(s.pods).filter((p) => p.audit).length,
    shifts,
    r1Violations,
    overflow: { pending: pending.length, bySlot, overdue: overdue.length, overdueOrders: overdue },
    unreported: { count: unreported.length, overdue: unreported.filter((o) => o.deadline && o.deadline < s.now).length, orders: unreported.map((o) => o.id) },
    rescheduleSlotMatch: { value: ratio(matched, placed.length), matched, placed: placed.length, target: 0.9 },
    awaiting: {
      reschedule: statusCounts.AWAITING_RESCHEDULE,
      rescheduleWithCare: orders.filter((o) => o.status === 'AWAITING_RESCHEDULE' && o.owner === 'care').length,
      decision: statusCounts.AWAITING_DECISION,
    },
    returns: { requested: statusCounts.RETURN_REQUESTED, returned: statusCounts.RETURNED },
    collects: {
      collected: Object.values(s.collects).filter((c) => c.status === 'COLLECTED').length,
      receivedAtHub: Object.values(s.collects).filter((c) => c.status === 'RECEIVED_AT_HUB').length,
    },
    notifications: { sent: s.mailbox.length, outboxPending: outboxPending(s), providerDown: s.notifier.down },
    events: s.events.length,
  };
}
