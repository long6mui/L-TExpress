// Dụng cụ dùng chung cho test (đặt ngoài test/ để `node --test` không chạy nó như một file test): dữ liệu seed, vai trò, đi nhanh một đơn tới trạng thái cần thử.
import fs from 'node:fs';
import * as M from '../domain/orderStateMachine.js';

const read = (rel) => JSON.parse(fs.readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8'));
export const SEED = read('data/seed.json');
export const POLICY = read('config/policy.json');

export const DP = { role: 'dispatcher', actor: 'dp-01' };
export const DP2 = { role: 'dispatcher', actor: 'dp-02' };
export const SP = { role: 'courier', actor: 'sp-01' };
export const SP2 = { role: 'courier', actor: 'sp-02' };
export const KH = { role: 'customer', actor: 'khach' };
export const CS = { role: 'care', actor: 'cskh-01' };
export const QL = { role: 'manager', actor: 'ql-01' };
export const KHO = { role: 'hub', actor: 'kho-01' };

export function fresh(policyPatch = {}) {
  return M.createState(SEED, { ...POLICY, ...policyPatch });
}

/** Ảnh chụp toàn bộ trạng thái để so sánh "không đổi gì" khi lệnh bị từ chối. */
export const snapshot = (s) => JSON.stringify(s);

/** Mã OTP khách nhận cho lần giao đang mở (mã mới nhất, kể cả mã cấp lại): còn trong outbox hoặc đã nằm trong hộp tin của khách. */
export function otpOf(s, id) {
  const ev = s.events.filter((e) => e.orderId === id && (e.transition === 3 || e.type === 'OTP_RESENT')).at(-1);
  if (!ev) return null;
  return s.otpQueue[ev.seq] ?? s.mailbox.find((m) => m.eventSeq === ev.seq)?.otp ?? null;
}

/** Bằng chứng GD-26: vị trí cách địa chỉ khoảng 45 m và cuộc gọi lúc này (trong lần giao). */
export const evidence = (s, id, { call = true } = {}) => ({ lat: s.orders[id].lat + 0.0004, lng: s.orders[id].lng, ...(call ? { calledAt: s.now } : {}) });

/** Gán vào ca (mặc định Sáng 15/12), tua tới đầu ca và shipper `ctx` nhận hàng: đơn ở OUT_FOR_DELIVERY. */
export function outForDelivery(s, id, shiftId = 'SANG-15', ctx = SP) {
  M.assignToShift(s, DP, shiftId, id);
  const start = s.shifts[shiftId].start;
  if (s.now < start) M.advanceClock(s, start);
  M.startAttempt(s, ctx, id);
  return s.orders[id];
}

/** Giao thành công bằng OTP khách đọc. */
export const deliver = (s, id, ctx = SP, extra = {}) => M.recordPod(s, ctx, id, { otpCode: otpOf(s, id), ...extra });

/** Báo thất bại kèm bằng chứng hợp lệ. */
export const failWith = (s, id, reasonCode = 'RC-ABSENT', ctx = SP) => M.recordFailure(s, ctx, id, { reasonCode, evidence: evidence(s, id) });

/** Khách đặt lại qua liên kết (kèm token trong tin nhắn). */
export const book = (s, id, body) => M.reschedule(s, KH, id, { ...body, token: s.orders[id].rescheduleToken });

/** Một lần đi giao thất bại vì khách vắng, rồi khách đặt ca `nextShift`. */
export function failAndBook(s, id, nextShift) {
  failWith(s, id, 'RC-ABSENT');
  if (nextShift) book(s, id, { shiftId: nextShift });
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
  failWith(s, id, 'RC-ABSENT');
  return s.orders[id];
}
