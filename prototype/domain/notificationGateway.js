// AC-06 Cổng thông báo khách (mock) và bộ chuyển tiếp outbox (ADR-003).
// Outbox chính là DO-EVENT đã ghi cùng giao dịch với trạng thái (ADR-004): relay đọc các sự kiện chưa phát
// theo thứ tự seq và giao cho từng bên nhận. Mỗi bên nhận có con trỏ riêng, nên cổng tin nhắn lỗi không chặn AC-03.
// Giao "ít nhất một lần", nên bên nhận xử lý trùng theo seq. Nhà cung cấp tin nhắn (AC-EXT-02) lỗi thì relay
// dừng ở sự kiện đó và thử lại ở lần chạy sau; lệnh của shipper (AS-04) vẫn thành công vì đã ghi xong trước khi relay chạy.
import { SLOTS } from './time.js';

/** Hai chuyển trạng thái đưa đơn vào AWAITING_RESCHEDULE: #6 (sau thất bại), #13 (duyệt ngoại lệ). */
export const LINK_TRANSITIONS = new Set([6, 13]);

export const maskPhone = (p) => (p ? `${'*'.repeat(Math.max(0, p.length - 3))}${p.slice(-3)}` : p);

const ddmm = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const hh = (iso) => String(Number(iso.slice(11, 13)));

/** Sự kiện `ev` có phải sự kiện mới nhất thuộc nhóm `set` của đơn không (tin cũ thì bỏ qua). `set` chứa số chuyển hoặc type. */
function isLatest(s, ev, set) {
  const seqs = s.eventIndex[ev.orderId] ?? [];
  for (let i = seqs.length - 1; i >= 0; i--) {
    const e = s.events[seqs[i] - 1];
    if (e.orderId === ev.orderId && (set.has(e.transition) || set.has(e.type))) return e.seq === ev.seq;
  }
  return false;
}

/** Hai nguồn mã OTP: #3 (bắt đầu lần giao) và OTP_RESENT (AS-02 cấp lại). Chỉ mã mới nhất còn hiệu lực. */
const OTP_SOURCES = new Set([3, 'OTP_RESENT']);
const linkOf = (o) => `/?tab=khach&order=${o.id}&token=${o.rescheduleToken}`;

/**
 * Tin gửi khách cho một sự kiện (GD-11): #1, #9 báo ca giao; #3 và OTP_RESENT gửi OTP; #16, #18 báo dời ca;
 * #6, #13 gửi liên kết hẹn (chủ là khách) hoặc báo CSKH sẽ gọi xác minh (chủ là CSKH); #7 báo hết lượt kèm liên kết
 * khiếu nại nếu đơn còn quyền khiếu nại. Trả null nếu sự kiện không cần tin,
 * `{ stale: true }` nếu tin không còn đúng với trạng thái hiện tại của đơn (ví dụ cổng tin nhắn lỗi lâu, đơn đã đi tiếp).
 */
function messageFor(s, ev) {
  const o = s.orders[ev.orderId];
  const stale = { stale: true };
  if (ev.type === 'OTP_RESENT') {
    const otp = s.otpQueue[ev.seq];
    if (!otp || o.status !== 'OUT_FOR_DELIVERY' || !isLatest(s, ev, OTP_SOURCES)) return stale;
    return { kind: 'OTP', otp, text: `L&T Express: mã nhận hàng MỚI cho đơn ${o.id}: ${otp}. Mã gửi trước đó không còn dùng được.` };
  }
  switch (ev.transition) {
    case 1:
    case 9: {
      if (o.status !== 'ASSIGNED' || o.shiftId !== ev.data.shiftId) return stale;
      const sh = s.shifts[ev.data.shiftId];
      return { kind: 'SHIFT', text: `L&T Express: đơn ${o.id} sẽ được giao ca ${SLOTS[sh.slot].label.toLowerCase()} ${ddmm(sh.start)} (${hh(sh.start)}h–${hh(sh.end)}h). Khi shipper nhận hàng, bạn sẽ nhận mã OTP để xác nhận.` };
    }
    case 3: {
      const otp = s.otpQueue[ev.seq];
      if (!otp || o.status !== 'OUT_FOR_DELIVERY' || !isLatest(s, ev, OTP_SOURCES)) return stale;
      return { kind: 'OTP', otp, text: `L&T Express: shipper đang giao đơn ${o.id}. Mã nhận hàng: ${otp}. Chỉ đọc mã cho shipper khi đã cầm đúng kiện hàng.` };
    }
    case 16:
      if (o.status !== 'PENDING_REASSIGN') return stale;
      return { kind: 'REQUEUE', text: `L&T Express: đơn ${o.id} chưa kịp giao trong ca vừa qua, sẽ được xếp lại vào ca ${SLOTS[o.preferredSlot]?.label.toLowerCase() ?? ''} gần nhất. Bạn không mất lượt giao.` };
    case 18:
      if (o.status !== 'PENDING_REASSIGN') return stale;
      return { kind: 'REQUEUE', text: `L&T Express: chuyến giao đơn ${o.id} bị hoãn vì sự cố vận hành của L&T, mã OTP trước đó hết hiệu lực. Đơn sẽ được xếp lại ca gần nhất, bạn không mất lượt giao.` };
    case 7:
      if (o.status !== 'AWAITING_DECISION' || !o.rescheduleToken) return ev.data?.disputeLink ? stale : null;
      return { kind: 'LINK', text: `L&T Express: đơn ${o.id} chưa giao được và đã hết số lần giao lại; L&T đang hỏi ý kiến shop. Nếu bạn có ở nhà mà shipper không đến, hãy báo qua liên kết để được giao lại.`, link: linkOf(o) };
    case 6:
    case 13:
      if (o.status !== 'AWAITING_RESCHEDULE' || !isLatest(s, ev, LINK_TRANSITIONS)) return stale;
      if (o.owner === 'customer' && o.rescheduleToken) {
        return { kind: 'LINK', text: `L&T Express: đơn ${o.id} chưa giao được. Mời chọn ca giao lại trong ${s.policy.rescheduleHorizonDays} ngày tới qua liên kết. Nếu bạn có ở nhà mà shipper không đến, hãy báo ngay trên trang này.`, link: linkOf(o) };
      }
      if (o.addressCheck === 'PENDING') {
        return { kind: 'CARE', text: `L&T Express: đơn ${o.id} chưa giao được vì địa chỉ chưa rõ. CSKH L&T sẽ gọi bạn để xác minh địa chỉ và hẹn ca giao.` };
      }
      return stale;
    default:
      return null;
  }
}

/** Bên nhận AC-06: trả false nếu chưa xử lý được (nhà cung cấp lỗi) để relay thử lại sau. */
export function notify(s, ev) {
  if (s.notifier.processed[ev.seq]) return true; // đã xử lý sự kiện này: bỏ qua bản trùng
  const m = messageFor(s, ev);
  if (!m) return true;
  if (!m.stale) {
    if (s.notifier.down) return false;
    const o = s.orders[ev.orderId];
    s.mailbox.push({
      id: `MSG-${String(s.mailbox.length + 1).padStart(3, '0')}`,
      orderId: o.id,
      eventSeq: ev.seq,
      kind: m.kind,
      channel: 'SMS',
      to: maskPhone(o.phone),
      text: m.text,
      ...(m.link ? { link: m.link } : {}),
      ...(m.otp ? { otp: m.otp } : {}),
      sentAt: s.now,
    });
  }
  s.notifier.processed[ev.seq] = true;
  delete s.otpQueue[ev.seq];
  return true;
}

/** Bên nhận AC-03: có đơn mới vào ca thì đánh dấu tuyến của ca cần sắp lại (gom theo ca, không chặn lệnh gán). */
function markRoute(s, ev) {
  if (ev.toStatus === 'ASSIGNED' && ev.data?.shiftId) s.routeStale[ev.data.shiftId] = true;
}

/** Phát các sự kiện chưa phát theo thứ tự cho từng bên nhận; trả số sự kiện AC-06 đã xử lý. */
export function relay(s) {
  const c = s.outbox.cursors;
  while (c.route < s.events.length) markRoute(s, s.events[c.route++]);
  let n = 0;
  while (c.notify < s.events.length) {
    if (!notify(s, s.events[c.notify])) break;
    c.notify += 1;
    n += 1;
  }
  return n;
}

/** Số sự kiện AC-06 chưa xử lý (hiển thị "outbox chờ"). */
export const outboxPending = (s) => s.events.length - s.outbox.cursors.notify;
