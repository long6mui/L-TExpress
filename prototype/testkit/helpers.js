// Dụng cụ dùng chung cho test (đặt ngoài test/ để `node --test` không chạy nó như một file test): dữ liệu seed, vai trò, đi nhanh một đơn tới trạng thái cần thử.
import fs from 'node:fs';
import * as M from '../domain/orderStateMachine.js';

const read = (rel) => JSON.parse(fs.readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8'));
export const SEED = read('data/seed.json');
export const POLICY = read('config/policy.json');

export const DP = { role: 'dispatcher', actor: 'dp-01' };
export const DP2 = { role: 'dispatcher', actor: 'dp-02' };
export const SP = { role: 'courier', actor: 'sp-01' };
export const KH = { role: 'customer', actor: 'khach' };
export const CS = { role: 'care', actor: 'cskh-01' };
export const QL = { role: 'manager', actor: 'ql-01' };
export const KHO = { role: 'hub', actor: 'kho-01' };

export function fresh(policyPatch = {}) {
  return M.createState(SEED, { ...POLICY, ...policyPatch });
}

/** Ảnh chụp toàn bộ trạng thái để so sánh "không đổi gì" khi lệnh bị từ chối. */
export const snapshot = (s) => JSON.stringify(s);

/** Gán vào ca Sáng, tua tới 08:00 và bắt đầu giao: đơn ở OUT_FOR_DELIVERY. */
export function outForDelivery(s, id, shiftId = 'SANG-15') {
  M.assignToShift(s, DP, shiftId, id);
  const start = s.shifts[shiftId].start;
  if (s.now < start) M.advanceClock(s, start);
  M.startAttempt(s, SP, id);
  return s.orders[id];
}

/** Một lần đi giao thất bại vì khách vắng, rồi khách đặt ca `nextShift`. */
export function failAndBook(s, id, nextShift) {
  M.recordFailure(s, SP, id, { reasonCode: 'RC-ABSENT' });
  if (nextShift) M.reschedule(s, KH, id, { shiftId: nextShift });
}

/** Đưa đơn tới AWAITING_DECISION bằng 3 lần đi giao thất bại (S3). */
export function toDecision(s, id = 'DH-007') {
  outForDelivery(s, id);
  failAndBook(s, id, 'CHIEU-15');
  M.advanceClock(s, '2026-12-15T13:00');
  M.startAttempt(s, SP, id);
  failAndBook(s, id, 'TOI-15');
  M.advanceClock(s, '2026-12-15T18:00');
  M.startAttempt(s, SP, id);
  M.recordFailure(s, SP, id, { reasonCode: 'RC-ABSENT' });
  return s.orders[id];
}
