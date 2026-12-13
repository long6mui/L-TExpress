// Thời gian dạng chuỗi 'YYYY-MM-DDTHH:mm' (giờ Hà Nội, không múi giờ): so sánh chuỗi = so sánh thời điểm.

/** Khung ca (GD-03): Sáng 8–12, Chiều 13–17, Tối 18–21. */
export const SLOTS = {
  SANG: { start: 8, end: 12, label: 'Sáng' },
  CHIEU: { start: 13, end: 17, label: 'Chiều' },
  TOI: { start: 18, end: 21, label: 'Tối' },
};
export const SLOT_KEYS = Object.keys(SLOTS);
const HOUR = 3600e3;
const DAY = 24 * HOUR;

export function parseTime(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(s ?? '');
  if (!m) throw new Error(`Thời điểm không hợp lệ: ${s}`);
  return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
}
/** Đúng khuôn dạng và là ngày giờ có thật (không nhận 2026-02-30T25:00). */
export const isTime = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s) && fmtTime(parseTime(s)) === s;
export const fmtTime = (ms) => new Date(ms).toISOString().slice(0, 16);
export const addHours = (iso, h) => fmtTime(parseTime(iso) + h * HOUR);
export const dateOf = (iso) => iso.slice(0, 10);
export const daysBetween = (dateA, dateB) => Math.round((parseTime(`${dateB}T00:00`) - parseTime(`${dateA}T00:00`)) / DAY);

export function shiftWindow(date, slot) {
  const s = SLOTS[slot];
  if (!s) throw new Error(`Khung ca không hợp lệ: ${slot}`);
  const pad = (h) => String(h).padStart(2, '0');
  return { start: `${date}T${pad(s.start)}:00`, end: `${date}T${pad(s.end)}:00` };
}
