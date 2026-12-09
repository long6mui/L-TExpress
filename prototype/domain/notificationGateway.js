// AC-06 Cổng thông báo khách (mock) và bộ chuyển tiếp outbox (ADR-003).
// Outbox chính là DO-EVENT đã ghi cùng giao dịch với trạng thái (ADR-004): relay đọc các sự kiện chưa phát
// theo thứ tự seq và giao cho bên nhận. Giao "ít nhất một lần", nên bên nhận xử lý trùng theo seq.
// Nhà cung cấp tin nhắn (AC-EXT-02) lỗi thì relay dừng ở sự kiện đó và thử lại ở lần chạy sau;
// lệnh của shipper (AS-04) vẫn thành công vì đã ghi xong trước khi relay chạy.

/** Hai chuyển trạng thái đưa đơn vào AWAITING_RESCHEDULE và cần gửi liên kết hẹn: #6 (sau thất bại), #13 (duyệt ngoại lệ). */
export const LINK_TRANSITIONS = new Set([6, 13]);

export const maskPhone = (p) => (p ? `${'*'.repeat(Math.max(0, p.length - 3))}${p.slice(-3)}` : p);

/** Bên nhận: trả false nếu chưa xử lý được (nhà cung cấp lỗi) để relay thử lại sau. */
export function consume(s, ev) {
  if (ev.toStatus === 'AWAITING_RESCHEDULE' && LINK_TRANSITIONS.has(ev.transition)) {
    if (s.notifier.down) return false;
    if (s.notifier.processed[ev.seq]) return true; // đã gửi cho sự kiện này: bỏ qua bản trùng
    const o = s.orders[ev.orderId];
    s.mailbox.push({
      id: `MSG-${String(s.mailbox.length + 1).padStart(3, '0')}`,
      orderId: o.id,
      eventSeq: ev.seq,
      channel: 'SMS',
      to: maskPhone(o.phone),
      text: `L&T Express: đơn ${o.id} chưa giao được. Mời chọn ca giao lại trong ${s.policy.rescheduleHorizonDays} ngày tới qua liên kết.`,
      link: `/?tab=khach&order=${o.id}`,
      sentAt: s.now,
    });
    s.notifier.processed[ev.seq] = true;
  }
  // AC-03: có đơn mới vào ca thì đánh dấu tuyến của ca cần sắp lại (gom theo ca, không chặn lệnh gán)
  if (ev.toStatus === 'ASSIGNED' && ev.data?.shiftId) s.routeStale[ev.data.shiftId] = true;
  return true;
}

/** Phát các sự kiện chưa phát theo thứ tự; trả số sự kiện đã phát. */
export function relay(s) {
  let n = 0;
  while (s.outbox.cursor < s.events.length) {
    if (!consume(s, s.events[s.outbox.cursor])) break;
    s.outbox.cursor += 1;
    n += 1;
  }
  return n;
}
