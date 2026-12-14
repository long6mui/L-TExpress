// AC-01 Quản lý đơn (Order Hub): trạng thái đơn + nhật ký sự kiện (ADR-004), một cửa kiểm lệnh.
// Bảng trạng thái và chuyển trạng thái lấy đúng glossary mục 5 và 5.1; quy tắc từ chối theo mục 5.2.
//
// Quy tắc giao dịch của mọi lệnh: KIỂM hết (vai trò, tồn tại, trạng thái, dữ liệu, sức chứa) rồi mới GHI.
// Phần ghi không ném lỗi, nên lệnh hoặc thành công trọn vẹn (đổi trạng thái + đúng 1 sự kiện mỗi chuyển),
// hoặc bị từ chối mà không đổi gì và sinh 0 sự kiện (NFR-T1). Đây là bản thu nhỏ của "một giao dịch CSDL".
// Ngoại lệ duy nhất: bộ đếm OTP nhập sai (bảo mật, không phải dữ liệu đơn) tăng cả khi lệnh AS-03 bị từ chối.
import crypto from 'node:crypto';
import { fail } from './errors.js';
import { createLedger, hasRoom, tryReserve, kindOf, freeFor, applyCapacity, reserved } from './capacityLedger.js';
import { evaluate, limitOf, ruleFor, validatePolicyPatch } from './retryPolicy.js';
import { planRoutes, distanceKm, routeKm } from './routePlanner.js';
import { SLOT_KEYS, isTime, addHours, dateOf, daysBetween, shiftWindow } from './time.js';

/** 10 trạng thái (glossary mục 5). */
export const STATUSES = [
  'CREATED', 'PENDING_REASSIGN', 'ASSIGNED', 'OUT_FOR_DELIVERY', 'DELIVERED',
  'FAILED', 'AWAITING_RESCHEDULE', 'AWAITING_DECISION', 'RETURN_REQUESTED', 'RETURNED',
];
export const TERMINAL = new Set(['DELIVERED', 'RETURNED']);

/** 18 chuyển trạng thái (glossary mục 5.1). `by` là lệnh hoặc bước BPMN gây ra chuyển. */
export const TRANSITIONS = {
  1: { from: ['CREATED', 'PENDING_REASSIGN'], to: 'ASSIGNED', by: 'AS-01', type: 'SHIFT_ASSIGNED' },
  2: { from: ['CREATED'], to: 'PENDING_REASSIGN', by: 'AS-01', type: 'SHIFT_OVERFLOW_QUEUED' },
  3: { from: ['ASSIGNED'], to: 'OUT_FOR_DELIVERY', by: 'AS-02', type: 'ATTEMPT_STARTED' },
  4: { from: ['OUT_FOR_DELIVERY'], to: 'DELIVERED', by: 'AS-03', type: 'POD_RECORDED' },
  5: { from: ['OUT_FOR_DELIVERY'], to: 'FAILED', by: 'AS-04', type: 'DELIVERY_FAILED' },
  6: { from: ['FAILED'], to: 'AWAITING_RESCHEDULE', by: 'T-03.1', type: 'RESCHEDULE_LINK_REQUESTED' },
  7: { from: ['FAILED'], to: 'AWAITING_DECISION', by: 'T-03.1', type: 'BUDGET_DECISION_REQUIRED' },
  8: { from: ['FAILED'], to: 'RETURN_REQUESTED', by: 'AS-07', type: 'RETURN_REQUESTED' },
  // #9, #10 đi từ AWAITING_DECISION chỉ khi khách khiếu nại lần giao vừa thất bại (dispute: true)
  9: { from: ['AWAITING_RESCHEDULE', 'AWAITING_DECISION'], to: 'ASSIGNED', by: 'AS-05', type: 'RESCHEDULE_BOOKED' },
  10: { from: ['AWAITING_RESCHEDULE', 'AWAITING_DECISION'], to: 'PENDING_REASSIGN', by: 'AS-05', type: 'RESCHEDULE_QUEUED' },
  11: { from: ['AWAITING_RESCHEDULE'], to: 'AWAITING_RESCHEDULE', by: 'timer', type: 'OWNER_ESCALATED' },
  12: { from: ['AWAITING_RESCHEDULE'], to: 'RETURN_REQUESTED', by: 'AS-07', type: 'RETURN_REQUESTED' },
  13: { from: ['AWAITING_DECISION'], to: 'AWAITING_RESCHEDULE', by: 'AS-06', type: 'BUDGET_EXCEPTION_APPROVED' },
  14: { from: ['AWAITING_DECISION'], to: 'RETURN_REQUESTED', by: 'AS-07', type: 'RETURN_REQUESTED' },
  15: { from: ['RETURN_REQUESTED'], to: 'RETURNED', by: 'AS-08', type: 'RETURN_RECEIVED' },
  16: { from: ['ASSIGNED'], to: 'PENDING_REASSIGN', by: 'timer', type: 'SHIFT_ENDED_REQUEUED' },
  17: { from: ['OUT_FOR_DELIVERY'], to: 'OUT_FOR_DELIVERY', by: 'timer', type: 'SHIFT_ENDED_UNREPORTED' },
  18: { from: ['OUT_FOR_DELIVERY'], to: 'PENDING_REASSIGN', by: 'AS-14', type: 'ATTEMPT_CANCELLED_INTERNAL' },
};

/** Vai trò người dùng (header X-Role) và vai trò được gọi từng Application Service (glossary mục 3.2). */
export const ROLES = ['dispatcher', 'courier', 'customer', 'care', 'manager', 'hub'];
export const AS_ROLES = {
  'AS-01': ['dispatcher'],
  'AS-02': ['courier'],
  'AS-03': ['courier'],
  'AS-04': ['courier'],
  'AS-05': ['customer', 'care'],
  'AS-06': ['manager'],
  'AS-07': ['manager', 'care'],
  'AS-08': ['hub'],
  'AS-09': [...ROLES],
  'AS-10': ['manager'],
  'AS-11': ['manager'],
  'AS-12': ['dispatcher'],
  'AS-13': ['dispatcher'],
  'AS-14': ['dispatcher', 'manager'],
};
/** Tác nhân nội bộ của bộ quy tắc (T-03.1) và bộ hẹn giờ; không gọi được từ ngoài (server từ chối X-Role: system). */
export const SYSTEM = Object.freeze({ role: 'system', actor: 'system' });

/** Khuôn dạng mã (glossary mục 3.3). Mã sai khuôn dạng bị từ chối trước khi chạm sổ ca hay trạng thái. */
export const ID_FORMAT = { order: /^DH-\d{3,8}$/, collect: /^KTH-[A-Z0-9-]{3,20}$/, receipt: /^KHO-\d{4,8}$/ };
/** Lý do CSKH được chuyển hoàn sớm một đơn mình là chủ (#12). "Gọi không được" thì chờ đủ hạn để hệ thống tự hoàn. */
export const CARE_RETURN_REASONS = ['CUSTOMER_CANCELLED', 'OUT_OF_AREA'];
const OTP_MAX_FAILS = 5; // GD-16
const OTP_MAX_RESENDS = 2; // số lần cấp lại OTP tối đa cho một lần giao (AS-02 resendOtp)
const MAX_BATCH = 1000; // số đơn tối đa mỗi lệnh gán lô
const MAX_COURIERS = 140; // GD-05

// ---------------------------------------------------------------- khởi tạo

export function createState(seed, basePolicy) {
  const policy = structuredClone(basePolicy);
  delete policy._note;
  policy.evidenceRadiusM ??= 300;
  const s = {
    now: seed.now,
    policy,
    policyVersion: 1,
    policyLog: [],
    stopsPerCourier: seed.stopsPerCourier ?? 30,
    hub: seed.hub,
    routeIds: seed.routeIds ?? {},
    districts: seed.districts ?? {}, // quận phục vụ và tọa độ tâm quận (assumptions.md mục 1)
    shifts: {},
    shiftOrder: [],
    ledgers: {},
    orders: {},
    budgets: {},
    attempts: [],
    pods: {},
    collects: {},
    receipts: {},
    routes: {},
    routeStale: {},
    events: [],
    eventIndex: {},
    // Outbox (ADR-003): mỗi bên nhận một con trỏ, nên cổng tin nhắn lỗi không chặn việc đánh dấu tuyến cần sắp lại
    outbox: { cursors: { notify: 0, route: 0 } },
    notifier: { down: false, processed: {} },
    mailbox: [],
    otpQueue: {}, // mã OTP chờ gửi khách, theo seq sự kiện #3; gửi xong thì xóa (không nằm trong DO-EVENT)
    otpFails: {}, // số lần nhập OTP sai theo chỉ số lần giao trong attempts
    otpSalt: crypto.randomBytes(16).toString('hex'),
    nextOrderNo: 1,
  };
  for (const sh of seed.shifts) {
    const w = shiftWindow(sh.date, sh.slot);
    s.shifts[sh.id] = { id: sh.id, date: sh.date, slot: sh.slot, courierCount: sh.courierCount, start: w.start, end: w.end };
    s.ledgers[sh.id] = createLedger(sh, sh.courierCount * s.stopsPerCourier, policy.eveningRetryReserveRatio);
  }
  s.shiftOrder = Object.values(s.shifts).sort((a, b) => a.start.localeCompare(b.start) || a.id.localeCompare(b.id)).map((x) => x.id);
  for (const o of seed.orders) addOrder(s, o);
  return s;
}

function addOrder(s, o, extra = {}) {
  const order = {
    id: o.id,
    orderType: 'DELIVERY',
    parentOrderId: null,
    exchangeOrderId: null,
    expectedCollectId: null,
    status: 'CREATED',
    shiftId: null,
    preferredSlot: o.preferredSlot ?? 'ANY',
    owner: 'dispatcher',
    deadline: null,
    attemptCount: 0,
    retrySpent: 0,
    lastReasonCode: null,
    addressCheck: null,
    rescheduleToken: null,
    shop: o.shop,
    customer: o.customer,
    phone: o.phone,
    district: o.district,
    address: o.address,
    lat: o.lat,
    lng: o.lng,
    ...extra,
  };
  s.orders[order.id] = order;
  // reservedCost: chi phí một lượt giao lại chốt lúc mở quyền giao lại (#6, #13, khiếu nại); AS-02 trừ đúng số này
  s.budgets[order.id] = { orderId: order.id, limit: null, spent: 0, bonus: 0, reservedCost: null, exceptionApprovedBy: null, disputed: false };
  s.eventIndex[order.id] = [];
  const n = Number(/^DH-(\d+)$/.exec(order.id)?.[1] ?? 0);
  if (n >= s.nextOrderNo) s.nextOrderNo = n + 1;
  return order;
}

// ---------------------------------------------------------------- tiện ích nội bộ

function requireRole(ctx, as) {
  if (!AS_ROLES[as].includes(ctx?.role)) fail('ERR_ROLE', `Vai trò "${ctx?.role ?? '(trống)'}" không được gọi ${as} (cho phép: ${AS_ROLES[as].join(', ')})`);
}
function getOrder(s, id) {
  if (typeof id !== 'string' || !ID_FORMAT.order.test(id)) fail('ERR_BAD_REQUEST', `Mã đơn sai khuôn dạng (cần DH- và 3–8 chữ số): ${String(id).slice(0, 40)}`);
  return Object.hasOwn(s.orders, id) ? s.orders[id] : fail('ERR_NOT_FOUND', `Không có đơn ${id}`);
}
function getShift(s, id) {
  return typeof id === 'string' && Object.hasOwn(s.shifts, id) ? s.shifts[id] : fail('ERR_SHIFT_UNKNOWN', `Không có ca ${String(id).slice(0, 40)}`);
}
function requireStatus(o, allowed, as) {
  if (!allowed.includes(o.status)) fail('ERR_STATE', `${as} không áp dụng cho đơn ${o.id} ở trạng thái ${o.status} (cần ${allowed.join(' hoặc ')})`);
}
const text = (v) => (typeof v === 'string' ? v.trim() : '');
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const newToken = () => crypto.randomBytes(12).toString('hex');
const newOtp = () => String(crypto.randomInt(0, 10000)).padStart(4, '0');
const hashOtp = (s, orderId, idx, code) => crypto.createHash('sha256').update(`${s.otpSalt}|${orderId}|${idx}|${code}`).digest('hex');
/** Mã shipper là người thao tác (X-Actor), không lấy từ thân request. */
const courierOf = (ctx) => ctx.actor || 'courier';

function emit(s, orderId, { transition = null, type, from, to, ctx, data = {} }, alsoIndex = []) {
  const ev = {
    seq: s.events.length + 1,
    orderId,
    type,
    fromStatus: from,
    toStatus: to,
    actorRole: ctx.role,
    actorId: ctx.actor ?? null,
    at: s.now,
    transition,
    data,
  };
  s.events.push(ev);
  for (const id of [orderId, ...alsoIndex]) (s.eventIndex[id] ??= []).push(ev.seq);
  return ev;
}

/** Áp một chuyển trạng thái của bảng 5.1: đổi trạng thái + đúng 1 sự kiện. */
function move(s, o, n, ctx, patch, data) {
  const t = TRANSITIONS[n];
  if (!t.from.includes(o.status)) throw new Error(`Lỗi lập trình: #${n} không đi từ ${o.status}`);
  const from = o.status;
  Object.assign(o, patch, { status: t.to });
  return emit(s, o.id, { transition: n, type: t.type, from, to: t.to, ctx, data });
}

function currentAttemptIndex(s, orderId) {
  for (let i = s.attempts.length - 1; i >= 0; i--) if (s.attempts[i].orderId === orderId) return i;
  return -1;
}
export const currentAttempt = (s, orderId) => s.attempts[currentAttemptIndex(s, orderId)] ?? null;

/** Chỉ người bắt đầu lần giao được ghi kết quả của lần đó (chống ghi hộ, chống nhận đơn rồi treo). */
function requireAttemptOwner(att, ctx) {
  if (!att || att.courierId !== courierOf(ctx)) fail('ERR_NOT_ATTEMPT_OWNER', `Lần giao này do ${att?.courierId ?? '(không rõ)'} nhận, ${courierOf(ctx)} không ghi kết quả thay được`);
}

/** Đầu ca gần nhất thuộc khung `slot` (ANY = khung bất kỳ) sau thời điểm `after`; tính theo lịch, không phụ thuộc dữ liệu ca. */
export function nextSlotStart(slot, after) {
  const keys = slot === 'ANY' ? SLOT_KEYS : [slot];
  let d = dateOf(after);
  for (let i = 0; i < 8; i++) {
    const starts = keys.map((k) => shiftWindow(d, k).start).filter((t) => t > after).sort();
    if (starts.length) return starts[0];
    d = addHours(`${d}T00:00`, 24).slice(0, 10);
  }
  throw new Error('Không tìm được ca kế tiếp');
}

/** Các ca khách được hẹn: chưa bắt đầu và nằm trong hạn hẹn rescheduleHorizonDays. */
function isBookable(s, shift) {
  const d = daysBetween(dateOf(s.now), shift.date);
  return shift.start > s.now && d >= 0 && d <= s.policy.rescheduleHorizonDays;
}

/**
 * Chủ và hạn của đơn chờ hẹn lại (#6, #13). Khách: hạn rescheduleTimeoutH, có token cho liên kết.
 * CSKH ngay từ đầu (sai địa chỉ): hạn gấp đôi (cùng tổng 48h như đơn khách vắng), địa chỉ chờ xác minh, không có liên kết.
 */
function awaitingPatch(s, owner) {
  const care = owner === 'care';
  return {
    owner,
    deadline: addHours(s.now, s.policy.rescheduleTimeoutH * (care ? 2 : 1)),
    addressCheck: care ? 'PENDING' : null,
    rescheduleToken: care ? null : newToken(),
  };
}

// ---------------------------------------------------------------- AS-01 Gán đơn vào ca

export function assignToShift(s, ctx, shiftId, orderId) {
  requireRole(ctx, 'AS-01');
  const shift = getShift(s, shiftId);
  const o = getOrder(s, orderId);
  requireStatus(o, ['CREATED', 'PENDING_REASSIGN'], 'AS-01');
  if (s.now >= shift.end) fail('ERR_BAD_REQUEST', `Ca ${shift.id} đã kết thúc lúc ${shift.end}`);
  const L = s.ledgers[shift.id];
  const kind = kindOf(o);
  // Đơn đã ở hàng chờ mà ca hết chỗ: từ chối, giữ nguyên owner/deadline/preferredSlot (glossary 5.2)
  if (o.status === 'PENDING_REASSIGN' && !hasRoom(L, kind)) fail('ERR_CAPACITY_FULL', `Ca ${shift.id} hết chỗ cho đơn ${kind === 'new' ? 'mới' : 'giao lại'}; đơn ${o.id} ở nguyên hàng chờ`);
  if (!tryReserve(L, kind)) {
    // #2 tràn ca: cập nhật có điều kiện không thành công → hàng chờ có chủ và hạn = đầu ca kế theo lịch, GD-13 (R1, R4)
    const ev = move(s, o, 2, ctx, { owner: 'dispatcher', deadline: nextSlotStart('ANY', shift.start), shiftId: null }, { shiftId: shift.id, kind, reason: 'CAPACITY_FULL' });
    return { result: 'QUEUED', reason: 'CAPACITY_FULL', order: o, events: [ev] };
  }
  const pref = o.preferredSlot ?? 'ANY';
  const data = { shiftId: shift.id, kind, preferredSlot: pref };
  if (kind === 'retry') data.slotMatch = pref === 'ANY' || pref === shift.slot; // NFR-AB1: gán khác khung khách muốn được ghi lại
  // preferredSlot giữ nguyên: nếu ca này hết mà shipper chưa nhận hàng (#16), đơn vẫn nhớ khung khách đã chọn
  const ev = move(s, o, 1, ctx, { shiftId: shift.id, owner: 'courier', deadline: null }, data);
  return { result: 'ASSIGNED', order: o, events: [ev] };
}

/** Thời điểm đơn vào trạng thái hiện tại (sự kiện gần nhất của đơn). */
const enteredAt = (s, id) => {
  const seqs = s.eventIndex[id] ?? [];
  return seqs.length ? s.events[seqs[seqs.length - 1] - 1].at : '';
};

/**
 * Thứ tự ưu tiên khi phân lại vào ca `shift` (ADR-001, T-01.4), so theo từng bậc:
 * (1) đơn quá hạn hoặc đến hạn trước khi ca bắt đầu (R4); (2) đơn giao lại trước đơn mới (R2);
 * (3) `preferredSlot` trùng khung ca, rồi `ANY`, rồi khác khung; (4) vào hàng chờ trước, rồi mã đơn.
 */
export function reassignRank(s, o, shift) {
  const pref = o.preferredSlot ?? 'ANY';
  return [o.deadline && o.deadline <= shift.start ? 0 : 1, kindOf(o) === 'retry' ? 0 : 1,
    pref === shift.slot ? 0 : pref === 'ANY' ? 1 : 2, enteredAt(s, o.id), o.id];
}
const byRank = (a, b) => {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1;
  return 0;
};

/**
 * Gán lô: mỗi đơn là một lệnh AS-01 độc lập (một giao dịch); đơn lỗi không làm hỏng đơn khác. Mã trùng chỉ xét một lần.
 * Đơn được xét theo thứ tự ưu tiên của ADR-001, nên khi ca chỉ còn ít chỗ thì đơn ưu tiên cao được chỗ trước.
 * Kết quả vẫn trả theo thứ tự mã gửi lên.
 */
export function assignBatch(s, ctx, shiftId, orderIds) {
  requireRole(ctx, 'AS-01');
  const shift = getShift(s, shiftId);
  if (!Array.isArray(orderIds) || !orderIds.length) fail('ERR_BAD_REQUEST', 'orderIds phải là mảng khác rỗng');
  if (orderIds.length > MAX_BATCH) fail('ERR_BAD_REQUEST', `Tối đa ${MAX_BATCH} đơn mỗi lô (nhận ${orderIds.length})`);
  const unique = [...new Set(orderIds)];
  const known = (id) => typeof id === 'string' && Object.hasOwn(s.orders, id);
  const order = unique.filter(known).sort((a, b) => byRank(reassignRank(s, s.orders[a], shift), reassignRank(s, s.orders[b], shift)));
  const out = new Map();
  const summary = { ASSIGNED: 0, QUEUED: 0, rejected: 0 };
  for (const id of [...order, ...unique.filter((id) => !known(id))]) {
    try {
      const r = assignToShift(s, ctx, shiftId, id);
      summary[r.result] += 1;
      out.set(id, { orderId: id, result: r.result, status: r.order.status });
    } catch (e) {
      if (!e.code) throw e;
      summary.rejected += 1;
      out.set(id, { orderId: id, error: { code: e.code, message: e.message } });
    }
  }
  return { shiftId, summary, duplicatesIgnored: orderIds.length - unique.length, results: unique.map((id) => out.get(id)) };
}

// ---------------------------------------------------------------- AS-02, AS-03, AS-04 (shipper)

export function startAttempt(s, ctx, orderId, body = {}) {
  requireRole(ctx, 'AS-02');
  const o = getOrder(s, orderId);
  if (body?.resendOtp === true) return resendOtp(s, ctx, o);
  requireStatus(o, ['ASSIGNED'], 'AS-02');
  const sh = s.shifts[o.shiftId];
  if (!(s.now >= sh.start && s.now < sh.end)) fail('ERR_STATE', `Ca ${sh.id} không đang chạy (${sh.start} – ${sh.end}, bây giờ ${s.now})`);
  const no = o.attemptCount + 1;
  // Lần đầu nằm trong giá cước; từ lần 2 L&T tự chịu chi phí và trừ vào trần chi phí giao lại (GD-25).
  // Shipper không được trả thêm theo lượt, nên báo thất bại để có thêm lượt không đem lại tiền.
  // Chi phí lượt giao lại là số đã chốt lúc mở quyền giao lại: tăng costPerAttempt qua AS-11 giữa chừng
  // không đẩy đơn vượt trần đã chốt (không hồi tố).
  const b = s.budgets[o.id];
  const cost = no >= 2 ? (b.reservedCost ?? s.policy.costPerAttempt) : 0;
  const courierId = courierOf(ctx);
  b.spent += cost;
  b.reservedCost = null;
  const otp = newOtp(); // GD-16: OTP riêng cho lần giao này
  const idx = s.attempts.length;
  s.attempts.push({ orderId: o.id, no, courierId, shiftId: sh.id, cost, result: null, reasonCode: null, otpHash: hashOtp(s, o.id, idx, otp), evidence: null, disputed: false, at: s.now });
  const ev = move(s, o, 3, ctx, { attemptCount: no, retrySpent: b.spent, owner: 'courier' }, { no, cost, shiftId: sh.id, courierId });
  s.otpQueue[ev.seq] = otp; // AC-06 gửi khách qua outbox
  return { order: o, events: [ev] };
}

/**
 * AS-02 `{ resendOtp: true }`: khách không nhận được mã, hoặc OTP đã khóa sau 5 lần sai (đơn đổi không dùng ảnh được).
 * Chỉ shipper của lần giao đang mở được xin; mã cũ hết hiệu lực, bộ đếm sai mở lại, tối đa OTP_MAX_RESENDS lần.
 * Không đổi trạng thái đơn: ghi sự kiện OTP_RESENT để AC-06 gửi mã mới qua outbox.
 */
function resendOtp(s, ctx, o) {
  requireStatus(o, ['OUT_FOR_DELIVERY'], 'AS-02 (gửi lại OTP)');
  const ai = currentAttemptIndex(s, o.id);
  const att = s.attempts[ai];
  requireAttemptOwner(att, ctx);
  const sent = att.otpResends ?? 0;
  if (sent >= OTP_MAX_RESENDS) fail('ERR_OTP_INVALID', `Lần giao này đã cấp lại OTP ${OTP_MAX_RESENDS} lần; khách vẫn không nhận được mã thì báo thất bại`);
  const otp = newOtp();
  att.otpHash = hashOtp(s, o.id, ai, otp);
  att.otpResends = sent + 1;
  s.otpFails[ai] = 0;
  const ev = emit(s, o.id, { type: 'OTP_RESENT', from: o.status, to: o.status, ctx, data: { no: att.no, resend: att.otpResends } });
  s.otpQueue[ev.seq] = otp;
  return { order: o, events: [ev] };
}

export function recordPod(s, ctx, orderId, body = {}) {
  requireRole(ctx, 'AS-03');
  const o = getOrder(s, orderId);
  requireStatus(o, ['OUT_FOR_DELIVERY'], 'AS-03');
  const ai = currentAttemptIndex(s, o.id);
  const att = s.attempts[ai];
  requireAttemptOwner(att, ctx);
  const otpCode = text(body.otpCode);
  const photoRef = text(body.photoRef);
  const collectId = text(body.collectId);
  if (!otpCode && !photoRef) fail('ERR_POD_REQUIRED', `Đơn ${o.id}: cần OTP hoặc ảnh kiện tại cửa (GD-16)`);
  if (photoRef && !/^[A-Za-z0-9._-]{1,80}$/.test(photoRef)) fail('ERR_BAD_REQUEST', 'Mã ảnh sai khuôn dạng');
  if (o.orderType === 'EXCHANGE') {
    if (!collectId) fail('ERR_COLLECT_REQUIRED', `Đơn đổi ${o.id}: POD phải có mã kiện thu hồi (collectId)`);
    if (!otpCode) fail('ERR_OTP_INVALID', `Đơn đổi ${o.id}: phải xác nhận bằng OTP của khách, không dùng ảnh`);
    if (collectId !== o.expectedCollectId) fail('ERR_BAD_REQUEST', `Mã kiện ${collectId} không khớp tem thu hồi ${o.expectedCollectId}`);
    if (Object.hasOwn(s.collects, collectId)) fail('ERR_BAD_REQUEST', `Mã kiện thu hồi ${collectId} đã được dùng`);
  } else if (collectId) {
    fail('ERR_BAD_REQUEST', 'collectId chỉ dùng cho đơn đổi');
  }
  if (otpCode) {
    const fails = s.otpFails[ai] ?? 0;
    if (fails >= OTP_MAX_FAILS) {
      fail('ERR_OTP_INVALID', `OTP của lần giao này đã khóa sau ${OTP_MAX_FAILS} lần nhập sai; ${o.orderType === 'EXCHANGE'
        ? 'đơn đổi không dùng ảnh: xin gửi lại mã mới hoặc báo thất bại' : 'xin gửi lại mã mới, dùng ảnh tại cửa hoặc báo thất bại'}`);
    }
    if (!/^\d{4}$/.test(otpCode) || hashOtp(s, o.id, ai, otpCode) !== att.otpHash) {
      s.otpFails[ai] = fails + 1; // bộ đếm bảo mật: tăng cả khi lệnh bị từ chối, không sinh sự kiện
      fail('ERR_OTP_INVALID', `OTP không khớp mã đã gửi khách (còn ${OTP_MAX_FAILS - fails - 1} lần thử)`);
    }
  }

  const method = otpCode ? 'OTP' : 'PHOTO';
  s.pods[o.id] = { orderId: o.id, method, photoRef: photoRef || null, audit: method === 'PHOTO', collectId: collectId || null, at: s.now };
  att.result = 'DELIVERED';
  if (collectId) {
    s.collects[collectId] = { id: collectId, exchangeOrderId: o.id, originalOrderId: o.parentOrderId, status: 'COLLECTED', courierId: att.courierId, receiptNo: null, collectedAt: s.now };
  }
  const data = { no: att.no, pod: method, ...(method === 'PHOTO' ? { audit: true } : {}), ...(collectId ? { collectId } : {}) };
  const ev = move(s, o, 4, ctx, { owner: null, deadline: null }, data);
  return { order: o, pod: s.pods[o.id], collect: collectId ? s.collects[collectId] : null, events: [ev] };
}

/** GD-26: vị trí lúc báo thất bại phải gần địa chỉ; lý do có callRequired phải đã gọi khách trong lần giao. */
function checkEvidence(s, o, att, rule, raw) {
  const e = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  if (!isNum(e.lat) || !isNum(e.lng)) fail('ERR_EVIDENCE_REQUIRED', `Đơn ${o.id}: cần vị trí lúc báo thất bại (GD-26)`);
  const distanceM = Math.round(distanceKm({ lat: e.lat, lng: e.lng }, o) * 1000);
  if (distanceM > s.policy.evidenceRadiusM) fail('ERR_EVIDENCE_REQUIRED', `Đơn ${o.id}: vị trí cách địa chỉ ${distanceM} m, quá ${s.policy.evidenceRadiusM} m (GD-26)`);
  let calledAt = null;
  if (rule.callRequired) {
    calledAt = text(e.calledAt);
    if (!isTime(calledAt) || calledAt < att.at || calledAt > s.now) fail('ERR_EVIDENCE_REQUIRED', `Đơn ${o.id}: lý do "${rule.label}" cần đã gọi khách qua tổng đài ẩn số trong lần giao này (GD-26)`);
  }
  return { lat: e.lat, lng: e.lng, distanceM, calledAt };
}

export function recordFailure(s, ctx, orderId, body = {}) {
  requireRole(ctx, 'AS-04');
  const o = getOrder(s, orderId);
  requireStatus(o, ['OUT_FOR_DELIVERY'], 'AS-04');
  const att = currentAttempt(s, o.id);
  requireAttemptOwner(att, ctx);
  const reasonCode = text(body.reasonCode);
  const rule = ruleFor(s.policy, reasonCode);
  if (!rule) fail('ERR_BAD_REQUEST', `Thiếu hoặc sai mã lý do (${s.policy.rules.map((r) => r.reasonCode).join(', ')})`);
  const evidence = checkEvidence(s, o, att, rule, body.evidence);
  const budget = s.budgets[o.id];
  const d = evaluate({ policy: s.policy, budget, reasonCode }); // T-03.1, đọc chính sách tại thời điểm đánh giá (NFR-B4)

  att.result = 'FAILED';
  att.reasonCode = reasonCode;
  att.evidence = evidence;
  const e5 = move(s, o, 5, ctx, { owner: 'system', deadline: null, shiftId: null, lastReasonCode: reasonCode },
    { no: att.no, reasonCode, shiftId: att.shiftId, distanceM: evidence.distanceM, called: Boolean(evidence.calledAt) });
  let e2;
  if (d.transition === 6) {
    budget.limit = d.limit; // chốt trần và chi phí lượt kế tại lúc đánh giá: đổi chính sách về sau không hồi tố
    budget.reservedCost = s.policy.costPerAttempt;
    e2 = move(s, o, 6, SYSTEM, awaitingPatch(s, d.owner), { reasonCode, owner: d.owner, limit: d.limit, spent: budget.spent, left: d.left });
  } else if (d.transition === 7) {
    budget.limit = d.limit;
    // Hết ngân sách: khách chưa khiếu nại lần nào vẫn nhận liên kết để báo "tôi có ở nhà" (GD-26); đơn CSKH xác minh địa chỉ thì không
    const link = !budget.disputed && d.rule.owner !== 'care';
    e2 = move(s, o, 7, SYSTEM, { owner: 'manager', deadline: addHours(s.now, s.policy.decisionTimeoutH), rescheduleToken: link ? newToken() : null },
      { reasonCode, limit: d.limit, spent: budget.spent, left: d.left, disputeLink: link });
  } else {
    e2 = toReturnRequested(s, o, 8, SYSTEM, { reasonCode });
  }
  return { decision: d.decision, order: o, events: [e5, e2] };
}

/** Mọi đường tới RETURN_REQUESTED đều qua AS-07 (#8, #12, #14). Phí hoàn do shop trả (GD-25). */
function toReturnRequested(s, o, n, ctx, data) {
  return move(s, o, n, ctx, { owner: 'hub', deadline: null, rescheduleToken: null }, { via: 'AS-07', ...data });
}

// ---------------------------------------------------------------- AS-05 Hẹn lại lịch giao (khách, CSKH)

function requireToken(o, token) {
  if (!o.rescheduleToken || typeof token !== 'string' || token !== o.rescheduleToken) fail('ERR_LINK_INVALID', `Liên kết hẹn của đơn ${o.id} không hợp lệ hoặc đã dùng; mở liên kết trong tin nhắn mới nhất`);
}

/** Khách chỉ đặt qua liên kết có token, và không đặt được khi địa chỉ còn chờ CSKH xác minh. */
function requireCustomerLink(o, token) {
  if (o.addressCheck === 'PENDING') fail('ERR_ADDRESS_UNVERIFIED', `Đơn ${o.id} chờ CSKH xác minh địa chỉ; khách không tự đặt ca được`);
  requireToken(o, token);
}

function checkAddress(s, a) {
  if (!a || typeof a !== 'object' || Array.isArray(a)) fail('ERR_BAD_REQUEST', 'address phải là object { address, district, lat, lng }');
  const address = text(a.address);
  const district = text(a.district);
  if (!address || address.length > 200) fail('ERR_BAD_REQUEST', 'Địa chỉ trống hoặc quá dài');
  if (!/^[A-Z]{2,5}$/.test(district)) fail('ERR_BAD_REQUEST', `Mã quận không hợp lệ: ${district}`);
  if (!Object.hasOwn(s.districts, district)) {
    fail('ERR_BAD_REQUEST', `Quận ${district} ngoài vùng phục vụ (${Object.keys(s.districts).join(', ')}); địa chỉ ngoài vùng thì CSKH chuyển hoàn với lý do OUT_OF_AREA`);
  }
  if (!isNum(a.lat) || !isNum(a.lng) || a.lat < 8 || a.lat > 24 || a.lng < 102 || a.lng > 110) fail('ERR_BAD_REQUEST', 'Tọa độ ngoài lãnh thổ phục vụ');
  return { address, district, lat: a.lat, lng: a.lng };
}

const lastFailedAttempt = (s, orderId) => {
  for (let i = s.attempts.length - 1; i >= 0; i--) if (s.attempts[i].orderId === orderId && s.attempts[i].result === 'FAILED') return s.attempts[i];
  return null;
};

/** Đơn hết ngân sách (#7) chỉ khách khiếu nại mới đặt lại được; CSKH không đặt hộ đơn đang chờ quản lý duyệt. */
const as05States = (ctx) => (ctx.role === 'customer' ? ['AWAITING_RESCHEDULE', 'AWAITING_DECISION'] : ['AWAITING_RESCHEDULE']);

export function rescheduleOptions(s, ctx, orderId, query = {}) {
  requireRole(ctx, 'AS-05');
  const o = getOrder(s, orderId);
  requireStatus(o, as05States(ctx), 'AS-05');
  if (ctx.role === 'customer') requireCustomerLink(o, query.token);
  const kind = kindOf(o);
  const shifts = s.shiftOrder
    .map((id) => s.shifts[id])
    .filter((sh) => isBookable(s, sh) && hasRoom(s.ledgers[sh.id], kind))
    .map((sh) => ({ id: sh.id, date: sh.date, slot: sh.slot, start: sh.start, end: sh.end, free: freeFor(s.ledgers[sh.id], kind) }));
  const slots = SLOT_KEYS.map((slot) => ({ slot, available: shifts.some((x) => x.slot === slot) }));
  const canDispute = !s.budgets[o.id].disputed && Boolean(lastFailedAttempt(s, o.id));
  const disputeOnly = o.status === 'AWAITING_DECISION';
  return { orderId: o.id, status: o.status, owner: o.owner, deadline: o.deadline, addressCheck: o.addressCheck, canDispute, disputeOnly, horizonDays: s.policy.rescheduleHorizonDays, shifts, slots };
}

export function reschedule(s, ctx, orderId, body = {}) {
  requireRole(ctx, 'AS-05');
  const o = getOrder(s, orderId);
  requireStatus(o, as05States(ctx), 'AS-05');
  const b = s.budgets[o.id];
  let address = null;
  let disputed = null;
  if (ctx.role === 'customer') {
    requireCustomerLink(o, body.token);
    if (body.address !== undefined) fail('ERR_BAD_REQUEST', 'Khách không sửa địa chỉ qua liên kết; hãy gọi CSKH');
    if (body.dispute === true) {
      // "Tôi có ở nhà, shipper không đến": gắn cờ lần giao vừa thất bại, bù một lượt vào trần, tối đa một lần mỗi đơn (GD-26)
      if (b.disputed) fail('ERR_BAD_REQUEST', `Đơn ${o.id} đã khiếu nại một lần`);
      disputed = lastFailedAttempt(s, o.id) ?? fail('ERR_BAD_REQUEST', `Đơn ${o.id} chưa có lần giao thất bại để khiếu nại`);
    } else if (o.status === 'AWAITING_DECISION') {
      fail('ERR_STATE', `Đơn ${o.id} đã hết lượt giao lại và chờ quản lý quyết định; khách chỉ đặt lại được khi khiếu nại lần giao vừa rồi`);
    }
  } else {
    if (body.dispute !== undefined) fail('ERR_BAD_REQUEST', 'Chỉ khách khiếu nại lần giao qua liên kết');
    if (body.address !== undefined) address = checkAddress(s, body.address);
    if (o.addressCheck === 'PENDING' && !address) fail('ERR_ADDRESS_UNVERIFIED', `Đơn ${o.id}: cần xác minh địa chỉ (address) trước khi đặt ca`);
  }
  const kind = kindOf(o);
  let target = null;
  let slot;
  if (body.shiftId !== undefined) {
    target = getShift(s, body.shiftId);
    if (!isBookable(s, target)) fail('ERR_BAD_REQUEST', `Ca ${target.id} đã bắt đầu hoặc ngoài hạn hẹn ${s.policy.rescheduleHorizonDays} ngày`);
    slot = target.slot;
  } else if (body.preferredSlot !== undefined) {
    slot = body.preferredSlot;
    if (![...SLOT_KEYS, 'ANY'].includes(slot)) fail('ERR_BAD_REQUEST', `preferredSlot phải là ${SLOT_KEYS.join('/')}/ANY`);
    target = s.shiftOrder.map((id) => s.shifts[id]).find((sh) => isBookable(s, sh) && (slot === 'ANY' || sh.slot === slot) && hasRoom(s.ledgers[sh.id], kind)) ?? null;
  } else {
    fail('ERR_BAD_REQUEST', 'Cần shiftId hoặc preferredSlot');
  }
  const via = body.shiftId !== undefined ? 'shift' : 'slot';

  const events = [];
  if (address) {
    const changed = address.address !== o.address || address.district !== o.district || address.lat !== o.lat || address.lng !== o.lng;
    Object.assign(o, address, { addressCheck: 'VERIFIED' });
    events.push(emit(s, o.id, { type: 'ADDRESS_VERIFIED', from: o.status, to: o.status, ctx, data: { changed, district: address.district } }));
  }
  if (disputed) {
    const credit = s.policy.costPerAttempt;
    disputed.disputed = true;
    b.disputed = true;
    b.bonus += credit;
    b.limit = Math.max(b.limit ?? s.policy.retryBudget, b.spent) + credit;
    b.reservedCost ??= credit; // ở #7 chưa có lượt nào được mở: lượt bù chính là lượt giao lại kế tiếp
    events.push(emit(s, o.id, { type: 'DELIVERY_DISPUTED', from: o.status, to: o.status, ctx, data: { no: disputed.no, courierId: disputed.courierId, reasonCode: disputed.reasonCode, credit } }));
  }
  if (target && tryReserve(s.ledgers[target.id], kind)) {
    // #9 BOOKED: cập nhật có điều kiện thành công lúc ghi
    events.push(move(s, o, 9, ctx, { shiftId: target.id, preferredSlot: slot, owner: 'courier', deadline: null, rescheduleToken: null },
      { result: 'BOOKED', shiftId: target.id, kind, via, preferredSlot: slot, slotMatch: true }));
    return { result: 'BOOKED', order: o, budget: budgetView(s, o.id), events };
  }
  // #10 QUEUED: ca vừa bị lấp (tranh chấp) hoặc khung khách muốn không còn ca trống. Không phải lỗi: đơn vào hàng chờ có chủ.
  const deadline = nextSlotStart(slot, s.now);
  events.push(move(s, o, 10, ctx, { shiftId: null, preferredSlot: slot, owner: 'dispatcher', deadline, rescheduleToken: null },
    { result: 'QUEUED', reason: 'CAPACITY_FULL', via, requestedShiftId: body.shiftId ?? null, preferredSlot: slot }));
  return { result: 'QUEUED', reason: 'CAPACITY_FULL', order: o, budget: budgetView(s, o.id), events };
}

// ---------------------------------------------------------------- AS-06, AS-07 (quản lý, CSKH)

/** Ngoại lệ: shop yêu cầu giao thêm một lần ngoài trần, quản lý duyệt, phí tính cho shop (GD-25). Tối đa một lần mỗi đơn. */
export function approveException(s, ctx, orderId) {
  requireRole(ctx, 'AS-06');
  const o = getOrder(s, orderId);
  requireStatus(o, ['AWAITING_DECISION'], 'AS-06');
  const b = s.budgets[o.id];
  if (b.exceptionApprovedBy) fail('ERR_EXCEPTION_USED', `Đơn ${o.id} đã dùng lượt ngoại lệ (duyệt bởi ${b.exceptionApprovedBy})`);
  const cost = s.policy.costPerAttempt;
  b.exceptionApprovedBy = ctx.actor || ctx.role;
  b.bonus += cost;
  b.limit = Math.max(b.limit ?? s.policy.retryBudget, b.spent) + cost;
  b.reservedCost = cost;
  const owner = ruleFor(s.policy, o.lastReasonCode)?.owner ?? 'customer';
  const ev = move(s, o, 13, ctx, awaitingPatch(s, owner), { approvedBy: b.exceptionApprovedBy, limit: b.limit, spent: b.spent, chargedTo: 'shop', owner });
  return { order: o, budget: budgetView(s, o.id), events: [ev] };
}

export function requestReturn(s, ctx, orderId, body = {}) {
  requireRole(ctx, 'AS-07');
  const o = getOrder(s, orderId);
  const note = text(body.note).slice(0, 300);
  if (ctx.role === 'care') {
    // #12 sớm: CSKH là chủ đơn và xác nhận khách hủy hoặc địa chỉ ngoài vùng; người quyết định là CSKH, không phải system
    requireStatus(o, ['AWAITING_RESCHEDULE'], 'AS-07 (CSKH)');
    if (o.owner !== 'care') fail('ERR_STATE', `Đơn ${o.id} đang do ${o.owner} phụ trách; CSKH chỉ chuyển hoàn đơn mình là chủ`);
    const reason = text(body.reason);
    if (!CARE_RETURN_REASONS.includes(reason)) fail('ERR_BAD_REQUEST', `Lý do hoàn phải là ${CARE_RETURN_REASONS.join(' hoặc ')}`);
    const ev = toReturnRequested(s, o, 12, ctx, { decision: 'CARE_RETURN', reason, ...(note ? { note } : {}) });
    return { order: o, events: [ev] };
  }
  requireStatus(o, ['AWAITING_DECISION'], 'AS-07');
  const ev = toReturnRequested(s, o, 14, ctx, { decision: 'REJECTED', ...(note ? { note } : {}) });
  return { order: o, events: [ev] };
}

// ---------------------------------------------------------------- AS-08 Xác nhận nhập kho

function checkReceipt(s, raw, label) {
  const receiptNo = text(raw);
  if (!receiptNo) fail('ERR_RECEIPT_REQUIRED', `${label}: cần số biên nhận kho`);
  if (!ID_FORMAT.receipt.test(receiptNo)) fail('ERR_BAD_REQUEST', `Số biên nhận sai khuôn dạng (cần KHO- và 4–8 chữ số): ${receiptNo.slice(0, 40)}`);
  if (Object.hasOwn(s.receipts, receiptNo)) fail('ERR_BAD_REQUEST', `Biên nhận ${receiptNo} đã tồn tại`);
  return receiptNo;
}

export function confirmReceipt(s, ctx, body = {}) {
  requireRole(ctx, 'AS-08');
  if (body.kind === 'RETURN') {
    const o = getOrder(s, body.orderId);
    requireStatus(o, ['RETURN_REQUESTED'], 'AS-08 RETURN');
    const receiptNo = checkReceipt(s, body.receiptNo, `Đơn ${o.id}`);
    s.receipts[receiptNo] = { receiptNo, kind: 'RETURN', refId: o.id, hubClerk: ctx.actor || ctx.role, at: s.now };
    const ev = move(s, o, 15, ctx, { owner: null, deadline: null }, { receiptNo });
    return { order: o, receipt: s.receipts[receiptNo], events: [ev] };
  }
  if (body.kind === 'COLLECT') {
    const id = text(body.collectId);
    if (!ID_FORMAT.collect.test(id)) fail('ERR_BAD_REQUEST', `Mã kiện thu hồi sai khuôn dạng: ${id.slice(0, 40)}`);
    const c = Object.hasOwn(s.collects, id) ? s.collects[id] : fail('ERR_NOT_FOUND', `Không có kiện thu hồi ${id}`);
    if (c.status !== 'COLLECTED') fail('ERR_STATE', `Kiện ${c.id} đang ở ${c.status}`);
    const receiptNo = checkReceipt(s, body.receiptNo, `Kiện ${c.id}`);
    s.receipts[receiptNo] = { receiptNo, kind: 'COLLECT', refId: c.id, hubClerk: ctx.actor || ctx.role, at: s.now };
    c.status = 'RECEIVED_AT_HUB';
    c.receiptNo = receiptNo;
    // Không đổi trạng thái đơn: ghi một sự kiện truy vết (đơn đổi giữ DELIVERED)
    const o = s.orders[c.exchangeOrderId];
    const ev = emit(s, o.id, { type: 'COLLECT_RECEIVED', from: o.status, to: o.status, ctx, data: { collectId: c.id, receiptNo, originalOrderId: c.originalOrderId } }, c.originalOrderId ? [c.originalOrderId] : []);
    return { collect: c, receipt: s.receipts[receiptNo], events: [ev] };
  }
  fail('ERR_BAD_REQUEST', 'kind phải là RETURN hoặc COLLECT');
}

// ---------------------------------------------------------------- AS-09, AS-12, AS-13, AS-11, AS-14

export function orderEvents(s, ctx, orderId) {
  requireRole(ctx, 'AS-09');
  const o = getOrder(s, orderId);
  return { orderId: o.id, events: (s.eventIndex[o.id] ?? []).map((seq) => s.events[seq - 1]) };
}

/**
 * AS-12 sắp tuyến theo đợt. Khi chưa đơn nào của kế hoạch cũ xuất phát, sắp lại toàn bộ (đợt 1).
 * Khi đã có đơn xuất phát, giữ nguyên các đợt cũ và chỉ xếp đơn mới gán thành đợt bổ sung.
 */
export function planRoute(s, ctx, shiftId) {
  requireRole(ctx, 'AS-12');
  const shift = getShift(s, shiftId);
  if (s.now >= shift.end) fail('ERR_BAD_REQUEST', `Ca ${shift.id} đã kết thúc, không sắp tuyến lại`);
  const prev = s.routes[shift.id];
  const departed = Boolean(prev?.routes.some((r) => r.stops.some((x) => s.orders[x.orderId]?.status !== 'ASSIGNED')));
  // Điểm dừng còn thuộc ca: đơn vẫn xếp ở ca này, hoặc đã có kết quả giao (không bị hủy) trong ca này.
  // Đơn đã rời ca (lần giao bị hủy ở #18) bỏ khỏi tuyến cũ; quãng đường của tuyến tính lại.
  const stays = (id) => s.orders[id]?.shiftId === shift.id
    || s.attempts.some((a) => a.orderId === id && a.shiftId === shift.id && a.result !== 'CANCELLED');
  const kept = departed ? prev.routes.map((r) => {
    const stops = r.stops.filter((x) => stays(x.orderId));
    return stops.length === r.stops.length ? r
      : { ...r, stops: stops.map((x, i) => ({ ...x, seq: i + 1 })), distanceKm: routeKm(s.hub, stops.map((x) => s.orders[x.orderId])) };
  }).filter((r) => r.stops.length) : [];
  const inPlan = new Set(kept.flatMap((r) => r.stops.map((x) => x.orderId)));
  const orders = Object.values(s.orders).filter((o) => o.shiftId === shift.id && o.status === 'ASSIGNED' && !inPlan.has(o.id));
  const wave = departed ? Math.max(...kept.map((r) => r.wave ?? 1)) + 1 : 1;
  const fresh = orders.length || !departed
    ? planRoutes({ shiftId: shift.id, orders, hub: s.hub, routeIds: s.routeIds }).map((r) => ({ ...r, id: wave > 1 ? `${r.id}.${wave}` : r.id, wave }))
    : [];
  const routes = [...kept, ...fresh];
  s.routes[shift.id] = { plannedAt: s.now, wave: fresh.length ? wave : wave - 1, added: orders.length, stops: routes.reduce((n, r) => n + r.stops.length, 0), routes };
  s.routeStale[shift.id] = false;
  return s.routes[shift.id];
}

export function createExchange(s, ctx, orderId) {
  requireRole(ctx, 'AS-13');
  const o = getOrder(s, orderId);
  const prev = o.exchangeOrderId ? s.orders[o.exchangeOrderId] : null;
  // Tối đa một đơn đổi đang mở; đơn đổi trước đã hoàn kho thì shop được yêu cầu đổi lại
  if (prev && prev.status !== 'RETURNED') fail('ERR_EXCHANGE_EXISTS', `Đơn ${o.id} đã có đơn đổi ${o.exchangeOrderId} (${prev.status})`);
  if (o.orderType !== 'DELIVERY' || o.status !== 'DELIVERED') fail('ERR_STATE', `Chỉ đổi được đơn DELIVERY đã DELIVERED (đơn ${o.id}: ${o.orderType}, ${o.status})`);
  const id = `DH-${String(s.nextOrderNo).padStart(3, '0')}`;
  const x = addOrder(s, o, { id, orderType: 'EXCHANGE', parentOrderId: o.id, preferredSlot: 'ANY', expectedCollectId: `KTH-${o.id}` });
  o.exchangeOrderId = id;
  const ev = emit(s, o.id, { type: 'EXCHANGE_CREATED', from: o.status, to: o.status, ctx, data: { exchangeOrderId: id, expectedCollectId: x.expectedCollectId, ...(prev ? { previousExchangeId: prev.id } : {}) } }, [id]);
  return { order: o, exchangeOrder: x, events: [ev] };
}

/** AS-11: đổi DO-POLICY và số shipper từng ca. Không cho hạ sức chứa dưới số chỗ đã đặt (R1), không sửa ca đã kết thúc. */
export function updatePolicy(s, ctx, body = {}) {
  requireRole(ctx, 'AS-11');
  const patch = body.policy !== undefined ? validatePolicyPatch(body.policy) : {};
  const couriers = body.shifts ?? {};
  if (couriers === null || typeof couriers !== 'object' || Array.isArray(couriers)) fail('ERR_BAD_REQUEST', 'shifts phải là object { shiftId: courierCount }');
  for (const [id, n] of Object.entries(couriers)) {
    const sh = getShift(s, id);
    if (!Number.isInteger(n) || n < 0 || n > MAX_COURIERS) fail('ERR_BAD_REQUEST', `courierCount của ${id} phải là số nguyên 0–${MAX_COURIERS} (GD-05)`);
    if (s.now >= sh.end) fail('ERR_BAD_REQUEST', `Ca ${id} đã kết thúc, không sửa số shipper`);
  }
  const policy = { ...s.policy, ...patch };
  // Ca đã kết thúc giữ nguyên sổ (lịch sử, KPI): chỉ ca chưa kết thúc nhận sức chứa và tỷ lệ dự phòng mới
  const plan = s.shiftOrder.filter((id) => s.now < s.shifts[id].end)
    .map((id) => ({ id, capacity: (couriers[id] ?? s.shifts[id].courierCount) * s.stopsPerCourier }));
  for (const p of plan) {
    const L = s.ledgers[p.id];
    if (p.capacity < reserved(L)) fail('ERR_BAD_REQUEST', `Ca ${p.id} đã đặt ${reserved(L)} chỗ, không hạ sức chứa xuống ${p.capacity} được (R1)`);
  }
  s.policy = policy;
  for (const [id, n] of Object.entries(couriers)) s.shifts[id].courierCount = n;
  for (const p of plan) applyCapacity(s.ledgers[p.id], p.capacity, policy.eveningRetryReserveRatio);
  s.policyVersion += 1;
  s.policyLog.push({ version: s.policyVersion, at: s.now, by: ctx.actor || ctx.role, policy: patch, shifts: couriers });
  return { policyVersion: s.policyVersion, policy: s.policy, ledgers: s.shiftOrder.map((id) => s.ledgers[id]) };
}

/**
 * AS-14 đối soát đơn đang giao: hàng chưa tới khách vì lý do nội bộ (hết giờ, xe hỏng) và đã về kho.
 * Lần giao bị hủy, không tính là lần giao của khách: hoàn chi phí lần đó, attemptCount − 1, đơn về hàng chờ (#18).
 * Hàng đã tới khách thì không dùng AS-14: shipper ghi POD hoặc thất bại (có bằng chứng) như thường.
 */
export function reconcile(s, ctx, orderId, body = {}) {
  requireRole(ctx, 'AS-14');
  const o = getOrder(s, orderId);
  requireStatus(o, ['OUT_FOR_DELIVERY'], 'AS-14');
  if (body.outcome !== 'NOT_REACHED') fail('ERR_BAD_REQUEST', 'outcome phải là NOT_REACHED (hàng chưa tới khách, đã về kho); hàng đã tới khách thì shipper ghi POD hoặc thất bại');
  const note = text(body.note).slice(0, 300);
  const att = currentAttempt(s, o.id);
  const b = s.budgets[o.id];

  att.result = 'CANCELLED';
  b.spent -= att.cost;
  if (att.cost > 0) b.reservedCost = att.cost; // lượt giao lại bị hủy không mất: lần xếp lại sau trừ đúng số đã chốt
  const ev = move(s, o, 18, ctx, { attemptCount: o.attemptCount - 1, retrySpent: b.spent, owner: 'dispatcher', deadline: nextSlotStart('ANY', s.now), shiftId: null },
    { no: att.no, courierId: att.courierId, shiftId: att.shiftId, refunded: att.cost, outcome: 'NOT_REACHED', ...(note ? { note } : {}) });
  return { order: o, events: [ev] };
}

// ---------------------------------------------------------------- Đồng hồ giả lập và bộ hẹn giờ (#11, #12, #14, #16, #17)

/** Thời điểm bộ hẹn giờ của đơn sẽ chạy: hạn xử lý (#11, #12, #14) hoặc giờ hết ca (#16 chưa nhận hàng, #17 đang giao chưa có kết quả). */
function dueAt(s, o) {
  if (o.status === 'AWAITING_RESCHEDULE' || o.status === 'AWAITING_DECISION') return o.deadline;
  if (o.status === 'ASSIGNED') return s.shifts[o.shiftId].end;
  // #17 chạy một lần: sau khi chuyển cho điều phối thì owner không còn là courier
  if (o.status === 'OUT_FOR_DELIVERY' && o.owner === 'courier') return s.shifts[o.shiftId].end;
  return null;
}

function fireTimer(s, o) {
  if (o.status === 'ASSIGNED') {
    // #16 hết ca mà shipper chưa nhận hàng: không phải lần giao, nên attemptCount và ngân sách giữ nguyên.
    // Đơn về hàng chờ của điều phối, giữ khung khách đã chọn; chỗ đã đặt ở ca vừa đóng giữ nguyên trong sổ.
    const sh = s.shifts[o.shiftId];
    const pref = o.preferredSlot && o.preferredSlot !== 'ANY' ? o.preferredSlot : sh.slot;
    return move(s, o, 16, SYSTEM, { owner: 'dispatcher', deadline: nextSlotStart(pref, sh.end), shiftId: null, preferredSlot: pref },
      { shiftId: sh.id, kind: kindOf(o), reason: 'SHIFT_ENDED' });
  }
  if (o.status === 'OUT_FOR_DELIVERY') {
    // #17 hết ca mà đơn đang giao chưa có POD hay thất bại: giữ trạng thái, điều phối nhận trách nhiệm đối soát với shipper.
    // Shipper vẫn ghi kết quả (AS-03, AS-04); hàng chưa tới khách thì điều phối đối soát qua AS-14 (#18).
    const sh = s.shifts[o.shiftId];
    const att = currentAttempt(s, o.id);
    return move(s, o, 17, SYSTEM, { owner: 'dispatcher', deadline: nextSlotStart('ANY', sh.end) },
      { shiftId: sh.id, no: att?.no ?? o.attemptCount, courierId: att?.courierId ?? null, reason: 'SHIFT_ENDED' });
  }
  if (o.status === 'AWAITING_DECISION') return toReturnRequested(s, o, 14, SYSTEM, { decision: 'TIMEOUT', timeoutH: s.policy.decisionTimeoutH });
  if (o.owner === 'customer') return move(s, o, 11, SYSTEM, { owner: 'care', deadline: addHours(s.now, s.policy.rescheduleTimeoutH) }, { from: 'customer', to: 'care' });
  return toReturnRequested(s, o, 12, SYSTEM, { reason: 'NO_CONTACT' });
}

/** Hàng đợi ưu tiên nhỏ (min-heap) theo (thời điểm, mã đơn): lấy đồng hồ đến hạn sớm nhất trong O(log n). */
function timerQueue() {
  const h = [];
  const less = (a, b) => a.t < b.t || (a.t === b.t && a.id < b.id);
  const swap = (i, j) => { [h[i], h[j]] = [h[j], h[i]]; };
  return {
    get size() { return h.length; },
    push(x) {
      h.push(x);
      for (let i = h.length - 1; i > 0;) { const p = (i - 1) >> 1; if (!less(h[i], h[p])) break; swap(i, p); i = p; }
    },
    pop() {
      const top = h[0];
      const last = h.pop();
      if (h.length) {
        h[0] = last;
        for (let i = 0; ;) {
          const l = 2 * i + 1, r = l + 1;
          let m = i;
          if (l < h.length && less(h[l], h[m])) m = l;
          if (r < h.length && less(h[r], h[m])) m = r;
          if (m === i) break;
          swap(i, m); i = m;
        }
      }
      return top;
    },
  };
}

/**
 * Tua đồng hồ tới `to`, chạy lần lượt mọi hạn xử lý đến hạn theo thứ tự (thời điểm, mã đơn).
 * Mỗi lần chạy chỉ đổi chính đơn đó, nên chỉ cần tính lại hạn của đơn vừa chạy (ví dụ #11 sinh hạn +24h)
 * và đưa lại vào hàng đợi: tổng chi phí O(n log n) thay vì quét toàn bộ đơn sau mỗi lần chạy.
 */
export function advanceClock(s, to) {
  if (!isTime(to)) fail('ERR_BAD_REQUEST', 'Thời điểm phải có dạng YYYY-MM-DDTHH:mm và là ngày giờ có thật');
  if (to < s.now) fail('ERR_BAD_REQUEST', `Không lùi đồng hồ (${s.now} → ${to})`);
  const q = timerQueue();
  for (const o of Object.values(s.orders)) {
    const t = dueAt(s, o);
    if (t && t <= to) q.push({ t, id: o.id });
  }
  const fired = [];
  while (q.size) {
    const { t, id } = q.pop();
    const o = s.orders[id];
    if (dueAt(s, o) !== t) continue; // mục cũ: hạn của đơn đã đổi
    if (t > s.now) s.now = t;
    fired.push(fireTimer(s, o));
    const next = dueAt(s, o);
    if (next && next <= to) q.push({ t: next, id });
  }
  s.now = to;
  return { now: s.now, fired };
}

// ---------------------------------------------------------------- Góc nhìn dữ liệu

export function budgetView(s, orderId) {
  const b = s.budgets[orderId];
  return { ...b, limit: limitOf(b, s.policy) };
}

export const shiftView = (s, id) => ({ ...s.shifts[id], ledger: { ...s.ledgers[id], reserved: reserved(s.ledgers[id]) } });
