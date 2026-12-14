// Giao diện vận hành L&T Express. Chỉ là lớp trình bày: mọi thay đổi đi qua REST API của server.js,
// gửi kèm vai trò của màn hình đang mở (header X-Role), nên quy tắc phân quyền vẫn được kiểm ở server.
// Mặc định giao diện chỉ dùng ngôn ngữ nghiệp vụ; công tắc "Chi tiết kỹ thuật" hiện thêm mã dịch vụ, endpoint và JSON.
import { SCENARIOS, runStep, newVars } from './scenarios.js';
import { qrSvg } from './qr.js';

// ================================================================ từ điển hiển thị

const TABS = [
  { id: 'dieuphoi', label: 'Điều phối', ic: '🗂️', role: 'dispatcher' },
  { id: 'shipper', label: 'Shipper', ic: '🛵', role: 'courier' },
  { id: 'khach', label: 'Khách nhận', ic: '📱', role: 'customer' },
  { id: 'cskh', label: 'CSKH', ic: '🎧', role: 'care' },
  { id: 'kho', label: 'Thủ kho', ic: '📦', role: 'hub' },
  { id: 'quanly', label: 'Quản lý', ic: '📊', role: 'manager' },
];
const ACTORS = { dispatcher: 'dp-01', courier: 'sp-01', customer: 'khach', care: 'cskh-01', manager: 'ql-01', hub: 'kho-01' };
// Giao diện điện thoại: mỗi máy khóa vào một vai trò (mở bằng mã QR, ?mode=mobile, hoặc màn hình hẹp)
const MOBILE = {
  courier: { tab: 'shipper', label: 'Shipper', ic: '🛵', desc: 'Nhận lộ trình, báo giao thành công hoặc không thành công' },
  customer: { tab: 'khach', label: 'Khách nhận', ic: '📱', desc: 'Nhận tin nhắn và tự chọn lịch giao lại' },
  hub: { tab: 'kho', label: 'Thủ kho', ic: '📦', desc: 'Nhập kho hàng hoàn và kiện thu hồi' },
  care: { tab: 'cskh', label: 'CSKH', ic: '🎧', desc: 'Gọi khách chưa phản hồi, hẹn lịch hộ' },
};
// Mã của màn hình này, gửi kèm mỗi lệnh để luồng đồng bộ không bắt chính nó tải lại
const CLIENT = String(globalThis.crypto?.randomUUID?.() ?? `${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`).slice(0, 18);
const SLOT_NAME = { SANG: 'Sáng', CHIEU: 'Chiều', TOI: 'Tối' };
const SLOT_PREF = { SANG: 'Buổi sáng', CHIEU: 'Buổi chiều', TOI: 'Buổi tối', ANY: 'Linh hoạt' };
const STATUS = {
  CREATED: ['Mới tạo', ''],
  PENDING_REASSIGN: ['Chờ xếp lại ca', 'orange'],
  ASSIGNED: ['Đã xếp ca', 'blue'],
  OUT_FOR_DELIVERY: ['Đang đi giao', 'purple'],
  DELIVERED: ['Giao thành công', 'green'],
  FAILED: ['Giao không thành công', 'red'],
  AWAITING_RESCHEDULE: ['Chờ khách hẹn lại', 'yellow'],
  AWAITING_DECISION: ['Chờ duyệt thêm lượt', 'red'],
  RETURN_REQUESTED: ['Chờ hoàn kho', 'navy'],
  RETURNED: ['Đã hoàn kho', ''],
};
const COLLECT_STATUS = { COLLECTED: ['Đã thu hồi · chờ nhập kho', 'yellow'], RECEIVED_AT_HUB: ['Đã nhập kho', 'green'] };
const DISTRICT = { DD: 'Đống Đa', HBT: 'Hai Bà Trưng', TX: 'Thanh Xuân' };
const REASON = { 'RC-ABSENT': 'Khách vắng nhà', 'RC-BAD-ADDRESS': 'Sai / thiếu địa chỉ', 'RC-REFUSED': 'Khách từ chối nhận' };
const REASON_HINT = {
  'RC-ABSENT': 'Gọi không nghe máy, không có người nhận',
  'RC-BAD-ADDRESS': 'Không tìm thấy địa chỉ, cần CSKH xác minh',
  'RC-REFUSED': 'Khách không nhận hàng, hoàn về shop',
};
const CARE_RETURN = { CUSTOMER_CANCELLED: 'Khách báo hủy, không nhận nữa', OUT_OF_AREA: 'Địa chỉ ngoài vùng phục vụ' };
const SMS_KIND = { SHIFT: 'Báo ca giao', OTP: 'Mã nhận hàng', LINK: 'Mời chọn lịch giao lại', CARE: 'CSKH sẽ gọi', REQUEUE: 'Dời ca' };
const OWNER = { dispatcher: 'Điều phối', courier: 'Shipper', customer: 'Khách', care: 'CSKH', manager: 'Quản lý', hub: 'Thủ kho', system: 'Hệ thống' };
const RECEIPT_KIND = { RETURN: 'Hàng hoàn', COLLECT: 'Kiện thu hồi (đổi hàng)' };
const POLICY_FIELDS = [
  ['costPerAttempt', 'Chi phí mỗi lượt giao lại', 'L&T tự chịu từ lượt thứ 2; không thu shop, không trả thêm shipper', 'đ', 1000],
  ['retryBudget', 'Trần chi phí giao lại mỗi đơn', 'Cước shop trả gồm 2 lần giao lại; hết trần thì cần Quản lý duyệt', 'đ', 1000],
  ['rescheduleTimeoutH', 'Thời gian chờ khách chọn lịch', 'Quá hạn thì chuyển CSKH gọi hỗ trợ', 'giờ', 1],
  ['decisionTimeoutH', 'Thời hạn Quản lý duyệt thêm lượt', 'Quá hạn thì tự động chuyển hoàn', 'giờ', 1],
  ['rescheduleHorizonDays', 'Khách được hẹn trước tối đa', 'Tính từ ngày hiện tại', 'ngày', 1],
  ['eveningRetryReserveRatio', 'Giữ chỗ Ca Tối cho khách hẹn lại', 'Tỷ lệ trên tổng số chỗ của Ca Tối', '%', 5],
  ['evidenceRadiusM', 'Bán kính xác nhận vị trí', 'Shipper phải ở gần địa chỉ khi báo giao không thành công', 'm', 50],
];
const POLICY_LABEL = Object.fromEntries(POLICY_FIELDS.map(([k, l]) => [k, l]));
/** Kết quả một lần giao: thành công, hủy chuyến do sự cố nội bộ (#18, không tính lượt) hoặc thất bại kèm lý do. */
const resultPill = (a) => (a.result === 'DELIVERED' ? '<span class="pill green">Giao thành công</span>'
  : a.result === 'CANCELLED' ? '<span class="pill orange">Hủy chuyến · về kho</span>'
    : `<span class="pill red">${esc(REASON[a.reasonCode] ?? a.reasonCode)}</span>`);
const ERR_MSG = {
  ERR_ROLE: 'Vai trò hiện tại không có quyền thực hiện thao tác này.',
  ERR_CAPACITY_FULL: 'Ca đã kín chỗ. Đơn vẫn nằm trong danh sách chờ xếp ca, hãy chọn ca khác.',
  ERR_SHIFT_UNKNOWN: 'Không tìm thấy ca giao.',
  ERR_POD_REQUIRED: 'Cần mã OTP của khách hoặc ảnh kiện hàng tại cửa để xác nhận giao thành công.',
  ERR_COLLECT_REQUIRED: 'Đơn đổi hàng: cần quét mã kiện hàng cũ thu hồi trước khi xác nhận giao.',
  ERR_EXCEPTION_USED: 'Đơn này đã được duyệt giao thêm 1 lần, không thể duyệt tiếp. Hãy chuyển hoàn về shop.',
  ERR_EXCHANGE_EXISTS: 'Đơn này đã có đơn đổi hàng.',
  ERR_RECEIPT_REQUIRED: 'Cần nhập mã phiếu nhập kho.',
  ERR_EVIDENCE_REQUIRED: 'Cần vị trí trước cửa nhà khách, và với lý do khách vắng hoặc sai địa chỉ thì phải gọi khách trước khi báo không giao được.',
  ERR_OTP_INVALID: 'Không xác nhận được bằng mã OTP: mã sai, đã khóa sau 5 lần sai, hoặc đơn đổi hàng chưa nhập OTP.',
  ERR_NOT_ATTEMPT_OWNER: 'Lượt giao này do shipper khác nhận, bạn không ghi kết quả thay được.',
  ERR_ADDRESS_UNVERIFIED: 'Địa chỉ đơn này đang chờ CSKH xác minh, chưa đặt ca được.',
  ERR_LINK_INVALID: 'Liên kết hẹn không hợp lệ hoặc đã dùng. Hãy mở liên kết trong tin nhắn mới nhất.',
  ERR_NOT_FOUND: 'Không tìm thấy dữ liệu yêu cầu.',
  ERR_BAD_REQUEST: 'Thông tin chưa hợp lệ.',
};
const ERR_SHORT = {
  ERR_ROLE: 'sai vai trò', ERR_STATE: 'đơn không ở bước phù hợp', ERR_CAPACITY_FULL: 'ca đã kín chỗ', ERR_SHIFT_UNKNOWN: 'không có ca này',
  ERR_POD_REQUIRED: 'chưa có OTP hoặc ảnh xác nhận', ERR_COLLECT_REQUIRED: 'chưa quét kiện cũ thu hồi', ERR_EXCEPTION_USED: 'đã hết lượt duyệt thêm',
  ERR_EXCHANGE_EXISTS: 'đơn đã có đơn đổi', ERR_RECEIPT_REQUIRED: 'thiếu mã phiếu nhập kho', ERR_NOT_FOUND: 'không tìm thấy', ERR_BAD_REQUEST: 'thông tin chưa hợp lệ',
  ERR_EVIDENCE_REQUIRED: 'thiếu bằng chứng vị trí hoặc cuộc gọi', ERR_OTP_INVALID: 'OTP sai hoặc không dùng OTP', ERR_NOT_ATTEMPT_OWNER: 'không phải shipper của lượt giao',
  ERR_ADDRESS_UNVERIFIED: 'địa chỉ chưa được CSKH xác minh', ERR_LINK_INVALID: 'liên kết hẹn không hợp lệ',
};
// Chỉ hiện khi bật "Chi tiết kỹ thuật": số chuyển trạng thái → dịch vụ ứng dụng
const TRANSITION_AS = { 1: 'AS-01', 2: 'AS-01', 3: 'AS-02', 4: 'AS-03', 5: 'AS-04', 6: 'T-03.1', 7: 'T-03.1', 8: 'AS-07', 9: 'AS-05', 10: 'AS-05', 11: 'hẹn giờ', 12: 'AS-07', 13: 'AS-06', 14: 'AS-07', 15: 'AS-08', 16: 'hẹn giờ hết ca', 17: 'hẹn giờ hết ca', 18: 'AS-14', EXCHANGE_CREATED: 'AS-13', COLLECT_RECEIVED: 'AS-08', ADDRESS_VERIFIED: 'AS-05', DELIVERY_DISPUTED: 'AS-05' };
const SC_TEXT = {
  S1: ['Giao thành công và đổi hàng 1–1', 'Khách nhận tin báo ca, rồi nhận mã OTP khi shipper nhận hàng. Shipper nhập sai mã thì bị chặn, nhập đúng mã khách đọc mới xác nhận được giao. Shop yêu cầu đổi hàng: đơn đổi bắt buộc dùng OTP và quét đúng tem trên kiện cũ; kiện cũ chỉ về kho khi có phiếu nhập kho.'],
  S2: ['Ca giao kín chỗ', 'Ca Sáng 15/12 chỉ có 5 chỗ. Đơn thứ 6 không bị nhét vượt tải mà vào danh sách chờ xếp lại, có người phụ trách và hạn xử lý. Điều phối xếp nó sang Ca Chiều còn chỗ.'],
  S3: ['Khách vắng 3 lần, hoàn về kho', 'Mỗi lượt giao lại L&T tự chịu 10.000đ (cước shop trả đã gồm 2 lần giao lại, shipper không được trả thêm), trần 20.000đ mỗi đơn. Khách vắng cả 3 lần (giữa chừng cổng SMS mất kết nối, tin nhắn được gửi bù). Hết ngân sách thì chờ Quản lý quyết định; Quản lý từ chối, Thủ kho nhập hàng hoàn.'],
  S4a: ['Bớt 1 shipper Ca Sáng', 'Quản lý giảm số shipper Ca Sáng 15/12 từ 5 xuống 4 ngay trên màn hình định mức, không sửa phần mềm. Chỉ 4 đơn vào được ca, đơn thứ 5 chờ xếp lại.'],
  S4b: ['Hạ ngân sách giao lại còn 10.000đ', 'Đơn hết ngân sách sớm hơn một lượt. Shop yêu cầu giao thêm, Quản lý được duyệt đúng một lần (phí tính shop); lần thứ hai hệ thống từ chối.'],
  S4c: ['Bỏ giữ chỗ Ca Tối cho khách hẹn lại', 'Chạy lại tình huống Ca Tối với mức giữ chỗ 0%: đơn mới lấy hết chỗ, khách hẹn lại buổi tối bị đẩy sang buổi chiều. Giữ chỗ không tạo thêm chỗ, chỉ quyết định ai phải chờ.'],
  S5: ['Khách hẹn buổi tối khi Ca Tối vừa kín', 'Ca Tối có 4 chỗ, giữ riêng 1 chỗ cho khách hẹn lại. Hai khách vắng buổi sáng cùng hẹn tối nay: người sau thấy ca vừa kín nên được ghi nhận mong muốn "Buổi tối", và điều phối xếp vào Ca Tối hôm sau nhờ chỗ giữ riêng.'],
  S6: ['Chống gian lận và đối soát hết ca', 'Shipper báo "khách vắng" mà không ở gần nhà khách hoặc chưa gọi khách thì bị chặn; shipper khác không ghi hộ được. Khách báo "tôi có ở nhà" thì đơn được bù một lượt và shipper bị ghi nhận. Đơn hết ca chưa báo kết quả, hàng chưa tới khách thì Điều phối đối soát: về kho, khách không mất lượt. Đơn sai địa chỉ do CSKH xác minh rồi hẹn hộ.'],
};

// ================================================================ trạng thái giao diện

const ui = {
  tab: 'dieuphoi', st: null, kpi: null, tech: localStorage.getItem('lt-tech') === '1',
  drawer: false, scId: 'S1', run: {}, busy: false, stopReq: false, fast: false,
  filter: 'all', picked: new Set(), shipperShift: null, shipperAuto: true, pod: {}, panel: {},
  custOrder: null, custOptions: null, custResult: null, custError: null, custToken: {}, connTokens: {}, custDispute: false, careOptions: {}, inputs: {}, focus: null, modal: null, tlAsc: false,
  // nhiều thiết bị: chế độ điện thoại, vai trò đã khóa, luồng đồng bộ, hộp thoại kết nối
  mode: 'desk', mrole: null, live: false, online: null, remote: [], deferRender: false,
  routeFilter: 'all', courierPane: 'todo', hosts: null, connBase: null, connOrder: '',
};

// ================================================================ tiện ích

const $ = (sel) => document.querySelector(sel);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hm = (t) => (t ? t.slice(11, 16) : '');
const dm = (t) => (t ? `${t.slice(8, 10)}/${t.slice(5, 7)}` : '');
const when = (t) => (t ? `${hm(t)} · ${dm(t)}` : '—');
const mins = (t) => Date.parse(`${t}:00Z`) / 60000;
const WEEKDAY = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
const weekday = (date) => WEEKDAY[new Date(`${date}T00:00:00Z`).getUTCDay()];
const money = (n) => `${Number(n || 0).toLocaleString('vi-VN')}đ`;
const pct = (v) => (v === null || v === undefined ? '—' : `${Math.round(v * 1000) / 10}%`);
const tech = (html) => (ui.tech ? html : '');
const chip = (t, dim = false) => `<span class="tech ${dim ? 'dim' : ''}">${esc(t)}</span>`;
const role = () => (ui.mode === 'mobile' && ui.mrole) || TABS.find((t) => t.id === ui.tab)?.role || 'customer';
const tabLabel = (id) => TABS.find((t) => t.id === id)?.label ?? id;
const orders = () => ui.st.orders;
const order = (id) => ui.st.orders.find((o) => o.id === id);
const shiftById = (id) => ui.st.shifts.find((s) => s.id === id);
const keep = (id, dflt) => (id in ui.inputs ? ui.inputs[id] : dflt);
const statusPill = (s) => `<span class="pill ${STATUS[s]?.[1] ?? ''}">${esc(STATUS[s]?.[0] ?? s)}</span>${tech(` ${chip(s, true)}`)}`;
const oidBtn = (id) => `<button class="oid" data-act="order" data-id="${esc(id)}" title="Xem chi tiết & hành trình đơn">${esc(id)}</button>`;
const street = (addr) => String(addr ?? '').split(',')[0];
const kindOf = (o) => (o.attemptCount >= 1 ? 'retry' : 'new');
/** Token liên kết hẹn của đơn: lấy từ liên kết khách đã mở, hoặc tin LINK mới nhất trong hộp tin. */
const realToken = (m) => { const t = m.link ? new URL(m.link, location.origin).searchParams.get('token') : null; return t && !t.includes('•') ? t : null; }; // vai trò khác khách chỉ thấy token đã che
const linkToken = (id) => ui.custToken[id] ?? (ui.st?.mailbox ?? []).filter((m) => m.orderId === id && m.kind === 'LINK').map(realToken).filter(Boolean).pop() ?? null;
const ruleOf = (rc) => ui.st.policy.rules.find((r) => r.reasonCode === rc);
const freeFor = (L, kind) => Math.max(0, kind === 'retry' ? L.capacity - L.reserved : Math.min(L.capacity - L.reserved, L.capacity - L.retryReserve - L.reservedNew));

function dayLabel(date) {
  const diff = Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${ui.st.now.slice(0, 10)}T00:00:00Z`)) / 86400000);
  const rel = { 0: 'Hôm nay', 1: 'Ngày mai', [-1]: 'Hôm qua' }[diff];
  return rel ? `${rel} · ${dm(`${date}T`)}` : `${weekday(date)} · ${dm(`${date}T`)}`;
}
/** "Ca Sáng 15/12" (ngắn) hoặc "Ca Sáng · 15/12 (08:00–12:00)" (đầy đủ). Nhận mã ca hoặc đối tượng ca. */
function shiftName(x, full = false) {
  const sh = typeof x === 'string' ? shiftById(x) : x;
  if (!sh) {
    const m = String(x ?? '').match(/^(SANG|CHIEU|TOI)-(\d\d)$/);
    return m ? `Ca ${SLOT_NAME[m[1]]} ${m[2]}/12` : '—';
  }
  return full ? `Ca ${SLOT_NAME[sh.slot]} · ${dm(sh.start)} (${hm(sh.start)}–${hm(sh.end)})` : `Ca ${SLOT_NAME[sh.slot]} ${dm(sh.start)}`;
}
function dueInfo(t) {
  const d = mins(t) - mins(ui.st.now);
  const a = Math.abs(d);
  const s = a >= 60 ? `${Math.floor(a / 60)} giờ${a % 60 ? ` ${a % 60} phút` : ''}` : `${a} phút`;
  if (d < 0) return { cls: 'overdue', txt: `quá hạn ${s}` };
  return { cls: d <= 120 ? 'soon' : '', txt: d === 0 ? 'đến hạn' : `còn ${s}` };
}
function dueCell(t) {
  if (!t) return '<span class="muted">—</span>';
  const d = dueInfo(t);
  return `<div class="nowrap">${when(t)}</div><div class="small ${d.cls || 'muted'}">${d.txt}</div>`;
}
const isOverdue = (o) => o.deadline && o.deadline < ui.st.now;
const runningShift = () => ui.st.shifts.find((s) => s.start <= ui.st.now && ui.st.now < s.end);
const nextShift = () => ui.st.shifts.filter((s) => s.start > ui.st.now).sort((a, b) => a.start.localeCompare(b.start))[0];
const bookableShifts = () => ui.st.shifts.filter((s) => s.end > ui.st.now);

/** Đổi thông báo kỹ thuật của server sang lời nghiệp vụ (chỉ dùng cho lỗi chưa có câu dịch sẵn). */
function humanize(t) {
  return String(t ?? '')
    .replace(/\s*\((?:AS|NFR|GD|ADR|AC|DO|T|R)[-\d][^)]*\)/g, '')
    .replace(/\bAS-\d+\b\s*/g, '')
    .replace(/\b(\d{4})-(\d\d)-(\d\d)T(\d\d:\d\d)\b/g, '$4 $3/$2')
    .replace(/\b(SANG|CHIEU|TOI)-\d\d\b/g, (id) => shiftName(id))
    .replace(/\bRC-[A-Z-]+[A-Z]\b/g, (c) => REASON[c] ?? c)
    .replace(/\b[a-z]+[A-Z]\w*\b/g, (w) => POLICY_LABEL[w] ?? w)
    .replace(/\b[A-Z][A-Z_]{4,}\b/g, (w) => STATUS[w]?.[0] ?? w);
}

// ================================================================ gọi API + thông báo

async function api(method, path, body, asRole = role()) {
  const headers = { 'content-type': 'application/json', 'x-role': asRole, 'x-actor': ACTORS[asRole] ?? asRole, 'x-client': CLIENT };
  const res = await fetch(path, { method, headers, body: method === 'GET' ? undefined : JSON.stringify(body ?? {}) });
  return { http: res.status, body: await res.json() };
}

function toast({ kind = 'info', title, text = '', actions = [], techText = '' }) {
  const el = document.createElement('div');
  if (ui.mode === 'mobile') actions = actions.filter((a) => a.tab === ui.tab); // điện thoại khóa một vai trò: không nhảy sang màn hình khác
  el.className = `toast ${kind}`;
  el.innerHTML = `<div class="ti">${{ ok: '✓', err: '✕', warn: '!', info: 'ℹ' }[kind]}</div>
    <div class="tb"><div class="tt">${esc(title)}</div>${text ? `<div class="tx">${text}</div>` : ''}${ui.tech && techText ? `<div class="tx">${techText}</div>` : ''}${actions.length ? '<div class="ta"></div>' : ''}</div>
    <button class="tc" aria-label="Đóng">✕</button>`;
  for (const a of actions) {
    const b = document.createElement('button');
    b.textContent = a.label ?? `Mở màn hình ${tabLabel(a.tab)} →`;
    b.onclick = () => { el.remove(); jump(a); };
    el.querySelector('.ta').append(b);
  }
  el.querySelector('.tc').onclick = () => el.remove();
  $('#toasts').append(el);
  while ($('#toasts').children.length > 4) $('#toasts').firstElementChild.remove();
  setTimeout(() => el.remove(), actions.length ? 11000 : kind === 'err' ? 7000 : 4500);
}

function errorToast(r) {
  const e = r.body.error ?? { code: `HTTP ${r.http}`, message: '' };
  let title = ERR_MSG[e.code] ?? 'Không thực hiện được thao tác.';
  let text = '';
  if (e.code === 'ERR_STATE') {
    const m = e.message.match(/trạng thái ([A-Z_]+)/);
    title = /không đang chạy/.test(e.message) ? 'Ca giao của đơn chưa tới giờ chạy hoặc đã kết thúc.'
      : m ? `Đơn đang ở bước "${STATUS[m[1]]?.[0] ?? m[1]}", không thực hiện được thao tác này.` : 'Đơn không ở bước phù hợp cho thao tác này.';
  } else if (['ERR_BAD_REQUEST', 'ERR_NOT_FOUND', 'ERR_OTP_INVALID', 'ERR_EVIDENCE_REQUIRED'].includes(e.code)) {
    text = esc(humanize(e.message));
  }
  toast({ kind: 'err', title, text, techText: `${chip(`${e.code} · HTTP ${r.http}`)} ${esc(e.message)}` });
}

/** Việc tiếp theo của đơn nằm ở màn hình nào: dùng cho nút chuyển nhanh trên toast. */
function followUp(o, extra = {}) {
  if (!o) return [];
  const f = { orders: [o.id] };
  if (o.status === 'AWAITING_RESCHEDULE') return o.owner === 'care' ? [{ tab: 'cskh', focus: f }] : [{ tab: 'khach', cust: o.id, focus: f }];
  if (o.status === 'AWAITING_DECISION') return [{ tab: 'quanly', focus: f }];
  if (o.status === 'RETURN_REQUESTED') return [{ tab: 'kho', focus: f }];
  if (o.status === 'PENDING_REASSIGN') return [{ tab: 'dieuphoi', focus: f }];
  if (o.status === 'ASSIGNED' && !extra.noShipper) return [{ tab: 'shipper', shift: o.shiftId, focus: f }];
  return [];
}

async function jump(a) {
  ui.tab = a.tab;
  if (a.shift) { ui.shipperShift = a.shift; ui.shipperAuto = false; }
  if (a.cust) await openCustomer(a.cust);
  ui.focus = a.focus ?? null;
  syncUrl();
  await refresh();
}

/** Gọi một lệnh; thành công thì `done(body)` trả về nội dung toast, lỗi thì báo bằng lời nghiệp vụ. */
async function act(method, path, body, asRole, done) {
  const r = await api(method, path, body, asRole);
  if (r.body.ok) {
    const t = done?.(r.body);
    if (t) {
      if (t.focus) ui.focus = t.focus;
      toast({ techText: `${chip(`${method} ${path}`)} ${chip(`HTTP ${r.http}`, true)}`, ...t });
    }
  } else {
    errorToast(r);
  }
  await refresh();
  return r;
}

// ================================================================ tải và vẽ

async function refresh() {
  ui.st = (await api('GET', '/api/state', null, role())).body;
  if (ui.tab === 'quanly') ui.kpi = (await api('GET', '/api/kpi', null, 'manager')).body;
  render();
}

function render() {
  ui.deferRender = false;
  const mobile = ui.mode === 'mobile';
  document.body.classList.toggle('drawer-open', ui.drawer && !mobile);
  document.body.classList.toggle('mobile-role', mobile);
  renderTop();
  renderTabs();
  renderMobileBar();
  $('#main').innerHTML = mobile ? (ui.mrole ? MOBILE_VIEWS[ui.mrole]() : viewRoleGate()) : VIEWS[ui.tab]();
  renderDrawer();
  if (ui.modal) renderModal();
  layoutVars();
  applyFocus();
}

function renderTop() {
  const now = ui.st.now;
  $('#clockTime').textContent = hm(now);
  $('#clockDate').textContent = `${weekday(now.slice(0, 10))}, ${dm(now)}/${now.slice(0, 4)}`;
  const run = runningShift();
  const nx = nextShift();
  $('#clockShift').innerHTML = run
    ? `Đang trong <b>Ca ${SLOT_NAME[run.slot]}</b><br>kết thúc lúc ${hm(run.end)}`
    : nx ? `Ngoài giờ giao<br><b>Ca ${SLOT_NAME[nx.slot]}</b> bắt đầu ${hm(nx.start)}${nx.date !== now.slice(0, 10) ? ` ${dm(nx.start)}` : ''}` : 'Đã hết các ca trong kế hoạch';
  const btn = $('#btnNextShift');
  btn.disabled = !nx;
  btn.title = nx ? `Tua tới ${when(nx.start)}: ${shiftName(nx)} bắt đầu` : 'Không còn ca nào phía sau';
  const sw = $('#smsSwitch');
  sw.classList.toggle('down', ui.st.notifier.down);
  sw.setAttribute('aria-checked', String(!ui.st.notifier.down));
  $('#smsState').textContent = ui.st.notifier.down ? 'Đang mất kết nối' : 'Bình thường';
  $('#btnDrawer').textContent = ui.drawer ? '✕ Đóng kịch bản' : '▶ Kịch bản mẫu';
  $('#techToggle').checked = ui.tech;
}

/** Số điện thoại đang mở giao diện, hiện trên nút "Kết nối ĐT" của laptop. */
function renderLive() {
  const c = ui.online;
  const el = $('#liveCount');
  if (!el) return;
  if (!stream && !ui.poll) { el.className = 'live-count'; el.textContent = ''; return; } // chưa mở luồng đồng bộ (ảnh chụp tự động)
  el.className = `live-count ${ui.live ? (c?.mobile ? 'on' : '') : 'off'}`;
  el.textContent = ui.live ? `● ${c?.mobile ?? 0} trực tuyến` : '○ mất đồng bộ';
}

function courierShift() {
  if (!ui.shipperAuto && shiftById(ui.shipperShift)) return shiftById(ui.shipperShift);
  const active = (s) => orders().some((o) => o.shiftId === s.id && ['ASSIGNED', 'OUT_FOR_DELIVERY'].includes(o.status));
  return runningShift() ?? ui.st.shifts.find((s) => s.end > ui.st.now && active(s)) ?? nextShift() ?? ui.st.shifts[ui.st.shifts.length - 1];
}

function badges() {
  const O = orders();
  const n = (f) => O.filter(f).length;
  const sh = courierShift();
  const waiting = O.filter((o) => o.status === 'CREATED' || o.status === 'PENDING_REASSIGN');
  const requeue = waiting.filter((o) => o.status === 'PENDING_REASSIGN');
  const care = O.filter((o) => o.status === 'AWAITING_RESCHEDULE' && o.owner === 'care');
  return {
    dieuphoi: [waiting.length, requeue.some(isOverdue) ? 'alarm' : requeue.length ? 'hot' : ''],
    shipper: [n((o) => o.shiftId === sh?.id && ['ASSIGNED', 'OUT_FOR_DELIVERY'].includes(o.status)), sh && runningShift()?.id === sh.id ? 'hot' : ''],
    khach: [n((o) => o.status === 'AWAITING_RESCHEDULE' && o.owner === 'customer'), 'hot'],
    cskh: [care.length, care.some(isOverdue) ? 'alarm' : 'hot'],
    kho: [n((o) => o.status === 'RETURN_REQUESTED') + ui.st.collects.filter((c) => c.status === 'COLLECTED').length, 'hot'],
    quanly: [n((o) => o.status === 'AWAITING_DECISION'), 'alarm'],
  };
}

function renderTabs() {
  const b = badges();
  $('#tabs').innerHTML = TABS.map((t) => {
    const [n, lv] = b[t.id];
    return `<button class="tab ${t.id === ui.tab ? 'active' : ''}" data-act="tab" data-tab="${t.id}"><span class="ic">${t.ic}</span>${t.label}${n ? `<span class="badge ${lv}" title="${n} việc cần xử lý">${n}</span>` : ''}${tech(` ${chip(t.role, true)}`)}</button>`;
  }).join('') + `<div class="tabs-tools">
      <button class="btn ghost sm" data-act="connect" title="Mở app Shipper / trang hẹn của khách trên điện thoại thật bằng mã QR">📱 Kết nối ĐT <span class="live-count" id="liveCount"></span></button>
      <button class="btn ghost sm" data-act="roles" title="Mở giao diện điện thoại của một vai trò trong tab mới">👤 Vai trò</button></div>`;
  renderLive();
}

function layoutVars() {
  const top = $('.topbar').offsetHeight;
  document.documentElement.style.setProperty('--top-h', `${top}px`);
  $('#drawer').style.top = `${top + $('#tabs').offsetHeight}px`;
}

function applyFocus() {
  const f = ui.focus;
  ui.focus = null;
  if (!f) return;
  const sel = [...(f.orders ?? []).map((id) => `[data-oid="${esc(CSS.escape(id))}"]`), ...(f.shifts ?? []).map((id) => `[data-sid="${esc(CSS.escape(id))}"]`), ...(f.collects ?? []).map((id) => `[data-cid="${esc(CSS.escape(id))}"]`), ...(f.sel ?? [])];
  if (!sel.length) return;
  const els = [...$('#main').querySelectorAll(sel.join(','))];
  for (const el of els) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }
  if (!f.quiet) els[0]?.scrollIntoView({ block: 'center', behavior: 'smooth' }); // cập nhật từ thiết bị khác: chỉ nháy, không cuộn trang
}

const syncUrl = () => {
  const tk = ui.custOrder ? linkToken(ui.custOrder) : null;
  const order = ui.tab === 'khach' && ui.custOrder ? `&order=${encodeURIComponent(ui.custOrder)}${tk ? `&token=${encodeURIComponent(tk)}` : ''}` : '';
  history.replaceState(null, '', ui.mode === 'mobile' ? `?mode=mobile${ui.mrole ? `&role=${ui.mrole}` : ''}${order}` : `?tab=${ui.tab}${order}`);
};

// ================================================================ thẻ ca giao (dùng chung)

const legend = `<div class="legend"><span><i style="background:var(--new)"></i>Đơn mới</span><span><i style="background:var(--retry)"></i>Đơn giao lại</span><span><i style="background:repeating-linear-gradient(135deg,#fff 0 3px,rgba(234,88,12,.55) 3px 5px)"></i>Chỗ giữ riêng cho khách hẹn lại</span></div>`;

function shiftCard(sh, { routes = false } = {}) {
  const L = sh.ledger;
  const w = (x) => (L.capacity ? (x / L.capacity) * 100 : 0);
  const running = sh.start <= ui.st.now && ui.st.now < sh.end;
  const ended = ui.st.now >= sh.end;
  const free = Math.max(0, L.capacity - L.reserved);
  const assigned = orders().filter((o) => o.shiftId === sh.id && o.status === 'ASSIGNED').length;
  const plan = ui.st.routes[sh.id];
  const stale = ui.st.routeStale[sh.id] && plan;
  // Kết quả của điểm dừng trong chính ca này: ✓ đã giao, ✕ không thành công; chưa có kết quả thì để trống
  const stopMark = (id) => {
    const a = ui.st.attempts.filter((x) => x.orderId === id && x.shiftId === sh.id && x.result && x.result !== 'CANCELLED').pop();
    return a ? (a.result === 'DELIVERED' ? ' <span class="pill green">✓</span>' : ' <span class="pill red">✕</span>') : '';
  };
  const doneOf = (r) => r.stops.filter((x) => stopMark(x.orderId)).length;
  const routeHtml = routes && plan ? (plan.routes.length ? plan.routes.map((r) => `<div class="route"><div class="route-h"><span>Tuyến ${esc(DISTRICT[r.district] ?? r.district)}${(r.wave ?? 1) > 1 ? ` <span class="pill yellow">Đợt bổ sung ${r.wave}</span>` : ''}${tech(` ${chip(r.id, true)}`)}</span><span>${String(r.distanceKm).replace('.', ',')} km · đã xong ${doneOf(r)}/${r.stops.length} điểm</span></div>
      <ol>${r.stops.map((x) => { const o = order(x.orderId); return `<li>${esc(street(o?.address))} <span class="muted">· ${esc(o?.customer)}</span>${stopMark(x.orderId)}${tech(` ${chip(x.orderId, true)}`)}</li>`; }).join('')}</ol></div>`).join('')
    : '<div class="route muted">Chưa có đơn nào trong lộ trình.</div>') : '';
  return `<div class="shift ${running ? 'running' : ''} ${ended ? 'ended' : ''}" data-sid="${esc(sh.id)}">
    <div class="shift-top"><div><div class="shift-name">Ca ${SLOT_NAME[sh.slot]}${tech(` ${chip(sh.id, true)}`)}</div><div class="shift-time">${hm(sh.start)}–${hm(sh.end)} · ${sh.courierCount} shipper</div></div>
      ${running ? '<span class="pill green">● Đang chạy</span>' : ended ? '<span class="pill">Đã kết thúc</span>' : '<span class="pill blue">Sắp tới</span>'}</div>
    <div class="bar" title="Đơn mới ${L.reservedNew} · Đơn giao lại ${L.reservedRetry}">
      <span class="seg new" style="width:${w(L.reservedNew)}%"></span><span class="seg retry" style="width:${w(L.reservedRetry)}%"></span>
      ${L.retryReserve ? `<span class="reserve" style="width:${w(L.retryReserve)}%"></span>` : ''}</div>
    <div class="shift-nums"><span>Đã xếp <b>${L.reserved}</b>/${L.capacity} chỗ</span>${free ? `<span>Còn trống <b>${free}</b></span>` : '<span class="full">Kín chỗ</span>'}</div>
    <div class="small muted">${L.reservedNew} đơn mới · ${L.reservedRetry} đơn giao lại</div>
    ${L.retryReserve ? `<div class="shift-note">Giữ riêng ${L.retryReserve} chỗ cho khách hẹn lại${tech(` ${chip(`retryReserve=${L.retryReserve}`)}`)}</div>` : ''}
    ${routes && !ended && (assigned || plan) ? `<div class="shift-foot"><button class="btn ghost sm" data-act="routePlan" data-id="${esc(sh.id)}" ${assigned ? '' : 'disabled'}>🧭 Tối ưu lộ trình</button>${stale ? '<span class="pill yellow">Có đơn mới, nên tối ưu lại</span>' : ''}${tech(chip('AS-12'))}</div>` : ''}
    ${routeHtml}
  </div>`;
}

function shiftBoard(opts) {
  const days = [...new Set(ui.st.shifts.map((s) => s.date))];
  return days.map((d) => `<div class="day-h"><b>${dayLabel(d)}</b><span class="muted small">${weekday(d)}</span></div>
    <div class="grid g3">${ui.st.shifts.filter((s) => s.date === d).map((s) => shiftCard(s, opts)).join('')}</div>`).join('');
}

// ================================================================ Điều phối

function viewDispatcher() {
  // Thứ tự ưu tiên ADR-001 (T-01.4): đến hạn trước ca kế (R4), đơn giao lại trước đơn mới (R2), hạn sớm, rồi mã đơn.
  // Bậc "đúng khung ca" chỉ xét được khi đã chọn ca: AS-01 gán lô tự xếp đủ bốn bậc theo ca được gán.
  const nextStart = ui.st.shifts.map((s) => s.start).filter((t) => t > ui.st.now).sort()[0] ?? '9999';
  const rank = (o) => [o.deadline && o.deadline <= nextStart ? 0 : 1, o.attemptCount >= 1 ? 0 : 1, o.deadline ?? '9999', o.id];
  const all = orders().filter((o) => o.status === 'CREATED' || o.status === 'PENDING_REASSIGN')
    .sort((a, b) => { const x = rank(a), y = rank(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1; return 0; });
  for (const id of [...ui.picked]) if (!all.some((o) => o.id === id)) ui.picked.delete(id);
  const F = {
    all: ['Tất cả', () => true],
    requeue: ['Chờ xếp lại', (o) => o.status === 'PENDING_REASSIGN'],
    new: ['Đơn mới', (o) => o.status === 'CREATED' && o.orderType !== 'EXCHANGE'],
    exchange: ['Đơn đổi', (o) => o.orderType === 'EXCHANGE'],
  };
  const list = all.filter(F[ui.filter][1]);
  const allPicked = list.length > 0 && list.every((o) => ui.picked.has(o.id));
  const opts = (o) => {
    const kind = o ? kindOf(o) : 'new';
    const auto = o ? suggestShift(o) : bookableShifts().find((s) => freeFor(s.ledger, 'new'))?.id;
    const kept = keep(o ? `sel-${o.id}` : 'batchShift', null);
    const pick = bookableShifts().some((s) => s.id === kept) ? kept : auto;
    return bookableShifts().map((s) => { const f = freeFor(s.ledger, kind); return `<option value="${s.id}" ${s.id === pick ? 'selected' : ''}>${shiftName(s)} · ${f ? `còn ${f} chỗ` : 'kín chỗ'}</option>`; }).join('');
  };
  const rows = list.map((o) => `<tr data-oid="${esc(o.id)}" class="${o.status === 'PENDING_REASSIGN' ? 'hl-row' : ''}">
      <td><input type="checkbox" data-pick="${esc(o.id)}" ${ui.picked.has(o.id) ? 'checked' : ''} aria-label="Chọn ${esc(o.id)}"></td>
      <td>${oidBtn(o.id)}${o.status === 'PENDING_REASSIGN' ? '<div><span class="pill orange">Chờ xếp lại</span></div>' : ''}</td>
      <td class="cust"><b>${esc(o.customer)}</b><span>${esc(o.address)}</span></td>
      <td>${esc(DISTRICT[o.district] ?? o.district)}</td>
      <td>${o.orderType === 'EXCHANGE' ? `<span class="tag ex">Đơn đổi hàng</span><div class="small muted">đổi cho ${esc(o.parentOrderId)}</div>` : o.attemptCount ? `<span class="tag re">Giao lại</span><div class="small muted">đã đi giao ${o.attemptCount} lần</div>` : '<span class="tag nw">Đơn mới</span>'}</td>
      <td>${o.preferredSlot && o.preferredSlot !== 'ANY' ? `<span class="want">${SLOT_PREF[o.preferredSlot]}</span>` : '<span class="muted">Linh hoạt</span>'}</td>
      <td>${dueCell(o.deadline)}</td>
      <td><div class="row"><select id="sel-${esc(o.id)}" data-keep="1" aria-label="Chọn ca cho ${esc(o.id)}">${opts(o)}</select><button class="btn sm primary" data-act="assign" data-id="${esc(o.id)}">Xếp ca</button></div></td></tr>`).join('');
  const nPick = ui.picked.size;
  // Đơn đang giao mà ca đã hết, shipper chưa báo kết quả (#17): Điều phối gọi shipper để chốt
  const unreported = orders().filter((o) => o.status === 'OUT_FOR_DELIVERY' && o.owner === 'dispatcher');
  const lastAttempt = (id) => ui.st.attempts.filter((a) => a.orderId === id).at(-1);
  const unreportedCard = unreported.length ? `<div class="card section">
      <div class="card-h"><h3>Hết ca nhưng chưa báo kết quả <span class="badge hot">${unreported.length}</span></h3><span class="muted small">Gọi shipper đối soát: hàng đã tới khách thì shipper tự ghi OTP/ảnh hoặc báo không thành công (có vị trí, đã gọi khách); hàng chưa tới khách và đã mang về kho thì bấm "Hàng về kho"</span>${tech(chip('#17 · #18 · AS-14 · R4'))}</div>
      <div class="tbl-wrap"><table><thead><tr><th>Mã đơn</th><th>Khách hàng</th><th>Ca</th><th>Shipper</th><th>Lần giao</th><th>Hạn đối soát</th><th>Đối soát</th></tr></thead><tbody>${unreported.map((o) => {
        const a = lastAttempt(o.id);
        return `<tr data-oid="${esc(o.id)}" class="hl-row"><td>${oidBtn(o.id)}</td><td class="cust"><b>${esc(o.customer)}</b><span>${esc(o.address)}</span></td><td class="nowrap">${shiftName(o.shiftId)}</td><td>${esc(a?.courierId ?? '—')}</td><td>${o.attemptCount}</td><td>${dueCell(o.deadline)}</td><td><button class="btn sm warn" data-act="reconcile" data-id="${esc(o.id)}" title="Hàng chưa tới khách, đã về kho: hủy lượt giao, khách không mất lượt">↩ Hàng về kho</button></td></tr>`;
      }).join('')}</tbody></table></div></div>` : '';
  return `<div class="page-h"><div><h2>Điều phối giao hàng</h2><div class="sub">${all.length ? `${all.length} đơn đang chờ xếp ca` : 'Tất cả đơn đã được xếp ca'} · ${ui.st.shifts.filter((s) => s.end > ui.st.now).length} ca còn mở</div></div>${legend}</div>
    ${shiftBoard({ routes: true })}
    ${unreportedCard}
    <div class="card section">
      <div class="card-h"><h3>Đơn chờ xếp ca <span class="badge ${all.some((o) => o.status === 'PENDING_REASSIGN') ? 'hot' : ''}">${all.length}</span></h3>
        <div class="filters">${Object.entries(F).map(([k, [l, f]]) => `<button class="fchip ${ui.filter === k ? 'on' : ''}" data-act="filter" data-f="${k}">${l}<span class="n">${all.filter(f).length}</span></button>`).join('')}</div></div>
      ${all.length ? `<div class="batchbar ${nPick ? '' : 'idle'}">${nPick ? `Đã chọn ${nPick} đơn. Xếp tất cả vào` : 'Tích chọn nhiều đơn để xếp ca hàng loạt vào'} <select id="batchShift" data-keep="1" aria-label="Ca xếp hàng loạt">${opts()}</select><button class="btn sm primary" data-act="assignBatch" ${nPick ? '' : 'disabled'}>Xếp ca hàng loạt</button>${tech(chip('AS-01 · orderIds[]'))}</div>` : ''}
      ${list.length ? `<div class="tbl-wrap"><table><thead><tr><th><input type="checkbox" data-pick-all="1" ${allPicked ? 'checked' : ''} title="Chọn tất cả" aria-label="Chọn tất cả"></th><th>Mã đơn</th><th>Khách hàng</th><th>Khu vực</th><th>Loại đơn</th><th>Khung giờ mong muốn</th><th>Hạn xử lý</th><th>Xếp vào ca</th></tr></thead><tbody>${rows}</tbody></table></div>`
        : `<div class="empty">${all.length ? 'Không có đơn nào trong nhóm này.' : 'Không còn đơn chờ xếp ca. 🎉'}</div>`}
    </div>
    <div class="card section"><div class="card-h"><h3>Danh sách đơn hàng</h3><span class="muted small">Bấm mã đơn để xem hành trình</span></div>${ordersTable()}</div>`;
}

function suggestShift(o) {
  const open = bookableShifts();
  const kind = kindOf(o);
  const pref = o.preferredSlot && o.preferredSlot !== 'ANY' ? open.find((s) => s.slot === o.preferredSlot && freeFor(s.ledger, kind)) : null;
  return (pref ?? open.find((s) => freeFor(s.ledger, kind)) ?? open[0])?.id;
}

function ordersTable() {
  const rows = orders().map((o) => {
    let action = '';
    const prevEx = o.exchangeOrderId ? order(o.exchangeOrderId) : null;
    if (o.orderType === 'DELIVERY' && o.status === 'DELIVERED' && (!prevEx || prevEx.status === 'RETURNED')) action = `<button class="btn sm ghost" data-act="exchange" data-id="${esc(o.id)}">↺ Tạo đơn đổi hàng 1–1</button>${tech(` ${chip('AS-13')}`)}`;
    if (prevEx) action = `<span class="small muted">${prevEx.status === 'RETURNED' ? 'Đơn đổi trước đã hoàn' : 'Đã có đơn đổi'}</span> ${oidBtn(o.exchangeOrderId)}${action ? ` ${action}` : ''}`;
    return `<tr data-oid="${esc(o.id)}"><td>${oidBtn(o.id)}${o.orderType === 'EXCHANGE' ? ` <span class="tag ex">Đổi cho ${esc(o.parentOrderId)}</span>` : ''}</td>
      <td class="cust"><b>${esc(o.customer)}</b><span>${esc(o.shop)}</span></td><td>${esc(DISTRICT[o.district] ?? o.district)}</td><td>${statusPill(o.status)}</td>
      <td class="nowrap">${o.shiftId ? shiftName(o.shiftId) : '<span class="muted">—</span>'}</td><td>${o.owner ? OWNER[o.owner] : '<span class="muted">—</span>'}</td>
      <td class="num">${o.retrySpent ? money(o.retrySpent) : '<span class="muted">0đ</span>'}</td><td>${action}</td></tr>`;
  }).join('');
  return `<div class="tbl-wrap"><table><thead><tr><th>Mã đơn</th><th>Khách hàng / Shop</th><th>Khu vực</th><th>Trạng thái</th><th>Ca giao</th><th>Đang phụ trách</th><th class="num">Chi phí giao lại</th><th>Thao tác</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

// ================================================================ Shipper

function viewCourier() {
  const sh = courierShift();
  const now = ui.st.now;
  const isRunning = sh.start <= now && now < sh.end;
  const ended = now >= sh.end;
  const seq = {}; // thứ tự điểm dừng nối liền qua các tuyến của ca
  let k = 0;
  for (const r of ui.st.routes[sh.id]?.routes ?? []) for (const x of r.stops) seq[x.orderId] = ++k;
  const active = orders().filter((o) => o.shiftId === sh.id && ['ASSIGNED', 'OUT_FOR_DELIVERY'].includes(o.status))
    .sort((a, b) => (seq[a.id] ?? 1e9) - (seq[b.id] ?? 1e9) || a.id.localeCompare(b.id));
  const done = ui.st.attempts.filter((a) => a.shiftId === sh.id && a.result);
  const requeued = shiftRequeues(sh.id);
  const pills = ui.st.shifts.map((s) => {
    const c = orders().filter((o) => o.shiftId === s.id && ['ASSIGNED', 'OUT_FOR_DELIVERY'].includes(o.status)).length;
    return `<button class="spill ${s.id === sh.id ? 'on' : ''} ${s.end <= now ? 'past' : ''}" data-act="pickShift" data-id="${esc(s.id)}">${SLOT_NAME[s.slot]} ${dm(s.start)}${c ? `<span class="c">${c}</span>` : ''}</button>`;
  }).join('');
  const banner = ended
    ? `<div class="banner done"><span class="ico">🏁</span><div class="txt"><b>${shiftName(sh)} đã kết thúc</b>Đơn chưa kịp nhận hàng đã tự về danh sách chờ xếp lại của Điều phối. Chọn ca khác ở thanh phía trên.</div></div>`
    : isRunning
      ? `<div class="banner run"><span class="ico">🟢</span><div class="txt"><b>Đang trong ${shiftName(sh)}</b>Kết thúc lúc ${hm(sh.end)} · còn ${dueInfo(sh.end).txt.replace('còn ', '')}</div></div>`
      : `<div class="banner wait"><span class="ico">⏰</span><div class="txt"><b>${shiftName(sh)} bắt đầu lúc ${hm(sh.start)}</b>${dm(sh.start) !== dm(now) ? `Ngày ${dm(sh.start)} · ` : ''}Chưa tới giờ nhận hàng.</div><button class="btn primary" data-act="startShift" data-id="${esc(sh.id)}">▶ Bắt đầu ca ngay (tua tới ${hm(sh.start)})</button></div>`;
  return `<div class="page-h"><div><h2>Ứng dụng Shipper</h2><div class="sub">Shipper ${ACTORS.courier} · ${active.length} đơn cần giao trong ca đang chọn</div></div></div>
    <div class="shipper-wrap">
      <div class="app-frame">
        <div class="app-head"><div class="t">🛵 Chuyến giao của tôi</div><div class="s">${shiftName(sh, true)}</div></div>
        <div class="shift-pills">${pills}</div>
        <div class="app-body">${banner}${active.map((o) => taskCard(o, seq[o.id], isRunning)).join('') || '<div class="empty">Không có đơn cần giao trong ca này.</div>'}</div>
      </div>
      <div class="stack">
        ${shiftCard(sh, { routes: true })}
        <div class="card"><h3>Đã xử lý trong ca (${done.length + requeued.length})</h3>${done.length + requeued.length ? `<div class="tbl-wrap"><table><thead><tr><th>Mã đơn</th><th>Lượt</th><th>Kết quả</th><th>SĐT khách</th><th class="num">Phí giao lại</th></tr></thead><tbody>${done.map((a) => {
          const o = order(a.orderId);
          return `<tr data-oid="${esc(a.orderId)}"><td>${oidBtn(a.orderId)}</td><td>Lần ${a.no}</td><td>${resultPill(a)}</td><td><code>${esc(o.phone)}</code></td><td class="num">${a.cost ? money(a.cost) : '—'}</td></tr>`;
        }).join('')}${requeued.map((r) => {
          const o = order(r.orderId);
          return `<tr data-oid="${esc(r.orderId)}"><td>${oidBtn(r.orderId)}</td><td>—</td><td>${REQUEUE_PILL}<div class="small muted">${requeueNow(o)}</div></td><td><code>${esc(o?.phone)}</code></td><td class="num">—</td></tr>`;
        }).join('')}</tbody></table></div><div class="hint">Số điện thoại khách chỉ hiện với đơn bạn đang giao trong ca; đơn đã xong được che để bảo vệ thông tin khách.${requeued.length ? ' Đơn "Không kịp giao" không tính lượt giao và không trừ ngân sách.' : ''}</div>` : '<div class="empty">Chưa có lượt giao nào kết thúc.</div>'}</div>
      </div>
    </div>`;
}

/** Nút xin cấp lại OTP cho lần giao đang mở (AS-02 resendOtp), tối đa 2 lần. */
function otpResendBtn(o) {
  const att = ui.st.attempts.filter((a) => a.orderId === o.id).pop();
  const left = 2 - (att?.otpResends ?? 0);
  return `<button class="btn sm ghost" style="margin-top:6px" data-act="otpResend" data-id="${esc(o.id)}" ${left > 0 ? '' : 'disabled'}>🔄 Gửi lại mã OTP cho khách${left > 0 ? ` (còn ${left} lần)` : ' (đã hết lượt)'}</button>`;
}

function taskCard(o, seq, isRunning) {
  const p = (ui.pod[o.id] ??= { method: 'otp', otp: '', photo: null, collect: null, reason: null, loc: null, calledAt: null });
  if (o.orderType === 'EXCHANGE') p.method = 'otp'; // đơn đổi bắt buộc OTP
  const panel = ui.panel[o.id];
  const nth = o.attemptCount + (o.status === 'ASSIGNED' ? 1 : 0);
  const head = `<div class="task-h">${seq ? `<span class="stop" title="Thứ tự trên lộ trình">${seq}</span>` : ''}<span class="task-name">${esc(o.customer)}</span><span class="spacer"></span>${statusPill(o.status)}</div>
    <div class="task-addr">📍 ${esc(o.address)}</div>
    <div class="task-meta"><span class="tel">📞 ${esc(o.phone)}</span><span>Mã đơn ${oidBtn(o.id)}</span><span>${esc(o.shop)}</span>${o.orderType === 'EXCHANGE' ? '<span class="tag ex">Đơn đổi hàng</span>' : ''}${nth > 1 ? `<span class="tag re">Giao lại lần ${nth}</span>` : ''}</div>`;
  if (o.status === 'ASSIGNED') {
    return `<div class="task" data-oid="${esc(o.id)}">${head}<div class="task-actions one"><button class="btn lg primary" data-act="attempt" data-id="${esc(o.id)}" ${isRunning ? '' : 'disabled'}>📦 Nhận hàng & bắt đầu giao</button></div>
      ${isRunning ? '' : `<div class="hint">${ui.st.now >= shiftById(o.shiftId)?.end ? 'Ca đã kết thúc: đơn sẽ về danh sách chờ xếp lại.' : ui.mode === 'mobile' ? 'Ca chưa bắt đầu: nút sẽ mở khi tới giờ nhận hàng.' : 'Ca chưa bắt đầu, bấm "Bắt đầu ca ngay" ở trên.'}</div>`}${tech(`<div class="hint">${chip('AS-02 · POST /api/orders/:id/attempts')}</div>`)}</div>`;
  }
  let body = `<div class="task-actions"><button class="btn lg ${panel === 'ok' ? 'ok' : 'outline-ok'}" data-act="panel" data-id="${esc(o.id)}" data-p="ok">✓ Giao thành công</button><button class="btn lg ${panel === 'fail' ? 'danger' : 'outline-err'}" data-act="panel" data-id="${esc(o.id)}" data-p="fail">✕ Giao không thành công</button></div>`;
  if (panel === 'ok') {
    const parentKey = o.expectedCollectId ?? '';
    body += `<div class="panel okp"><div class="panel-t">Xác nhận đã giao hàng</div>
      ${o.orderType === 'EXCHANGE' ? '<div class="hint">Đơn đổi hàng bắt buộc xác nhận bằng mã OTP của khách.</div>' : `<div class="seg-ctl"><button class="${p.method === 'otp' ? 'on' : ''}" data-act="podMethod" data-id="${esc(o.id)}" data-m="otp">🔢 Mã OTP của khách</button><button class="${p.method === 'photo' ? 'on' : ''}" data-act="podMethod" data-id="${esc(o.id)}" data-m="photo">📷 Ảnh tại cửa</button></div>`}
      ${p.method === 'otp'
        ? `<div class="otp-row"><input class="input" id="otp-${esc(o.id)}" data-otp="${esc(o.id)}" inputmode="numeric" maxlength="4" placeholder="····" value="${esc(p.otp)}" aria-label="Mã OTP"></div><div class="hint">Khách đọc mã OTP 4 số trong tin nhắn L&amp;T gửi lúc bạn nhận hàng. Nhập sai 5 lần thì mã bị khóa; khách không nhận được tin hoặc mã đã khóa thì gửi lại mã mới.</div>${otpResendBtn(o)}`
        : p.photo
          ? `<div class="photo"><div class="thumb">📦</div><div class="meta"><b>Đã chụp ảnh kiện hàng tại cửa</b><div class="muted">${esc(p.photo)}</div></div><button class="btn sm ghost" data-act="photoClear" data-id="${esc(o.id)}">Gỡ ảnh</button></div>`
          : `<button class="btn block ghost" data-act="photoTake" data-id="${esc(o.id)}">📷 Chụp ảnh kiện hàng tại cửa</button><div class="hint">Chỉ chụp kiện hàng và cửa nhà, không chụp mặt người nhận. Giao bằng ảnh sẽ được hậu kiểm.</div>`}
      ${o.orderType === 'EXCHANGE' ? `<div class="collect-box"><b>⚠ Đơn đổi hàng: nhớ thu hồi kiện hàng cũ</b><div class="small">Nhận lại kiện cũ của đơn ${esc(o.parentOrderId)} từ khách và quét mã trước khi xác nhận.</div>
        <div class="row">${p.collect ? `<span class="pill purple">✓ Đã quét ${esc(p.collect)}</span><button class="btn sm ghost" data-act="collectClear" data-id="${esc(o.id)}">Bỏ quét</button>` : `<button class="btn sm" style="background:#6b3fc9" data-act="collectScan" data-id="${esc(o.id)}" data-code="${esc(parentKey)}">📦 Quét mã kiện hàng cũ thu hồi</button><span class="small">Có thể bỏ qua để thử trường hợp quên thu hồi.</span>`}</div></div>` : ''}
      <button class="btn block ok" style="margin-top:10px" data-act="podSubmit" data-id="${esc(o.id)}">Xác nhận giao thành công</button>${tech(`<div class="hint">${chip('AS-03 · POST /api/orders/:id/pod')}</div>`)}</div>`;
  } else if (panel === 'fail') {
    body += `<div class="panel errp"><div class="panel-t">Lý do giao không thành công</div>
      <div class="reasons">${ui.st.policy.rules.map((r) => `<button class="reason ${p.reason === r.reasonCode ? 'on' : ''}" data-act="failReason" data-id="${esc(o.id)}" data-rc="${esc(r.reasonCode)}">${esc(r.label)}<span class="d">${esc(REASON_HINT[r.reasonCode] ?? '')}${r.callRequired ? ' · cần gọi khách trước' : ''}</span>${tech(` ${chip(r.reasonCode, true)}`)}</button>`).join('')}</div>
      <div class="evidence"><div class="panel-t" style="margin-top:8px">Bằng chứng tại chỗ</div>
        <div class="row"><button class="btn sm ${p.loc ? 'ok' : 'ghost'}" data-act="failLocate" data-id="${esc(o.id)}">📍 ${p.loc ? 'Đã gửi vị trí' : 'Gửi vị trí hiện tại'}</button><button class="btn sm ${p.calledAt ? 'ok' : 'ghost'}" data-act="failCall" data-id="${esc(o.id)}">📞 ${p.calledAt ? `Đã gọi khách lúc ${hm(p.calledAt)}` : 'Gọi khách qua tổng đài'}</button></div>
        <div class="hint">Bản demo: vị trí lấy theo điểm ngay trước địa chỉ khách; cuộc gọi đi qua tổng đài ẩn số nên hệ thống có nhật ký. Báo thất bại khi không ở gần nhà khách hoặc chưa gọi sẽ bị chặn. Shipper không được trả thêm tiền cho lượt giao lại.</div></div>
      <button class="btn block danger" data-act="failSubmit" data-id="${esc(o.id)}" ${p.reason ? '' : 'disabled'}>Xác nhận giao không thành công</button>${tech(`<div class="hint">${chip('AS-04 · POST /api/orders/:id/failures')}</div>`)}</div>`;
  }
  return `<div class="task out" data-oid="${esc(o.id)}">${head}${body}</div>`;
}

// ================================================================ Khách nhận

function smsItem(m) {
  const o = order(m.orderId);
  const link = m.kind === 'LINK';
  const tag = link ? 'button' : 'div';
  const token = link ? realToken(m) ?? '' : '';
  return `<${tag} class="sms ${ui.custOrder === m.orderId && link ? 'on' : ''}" ${link ? `data-act="custOpen" data-id="${esc(m.orderId)}" data-token="${esc(token)}"` : ''} data-oid="${esc(m.orderId)}"><span class="av"><img src="logo-lt-mark.png" alt="L&amp;T"></span><span class="body">
      <span class="top"><b>L&amp;T Express · ${esc(SMS_KIND[m.kind] ?? 'Tin nhắn')}</b><span>${when(m.sentAt)}</span></span>
      <span class="small muted">tới ${esc(m.to)} · ${esc(o?.customer)}</span>
      <div class="txt">${esc(m.text)}</div>${m.kind === 'OTP' ? `<div class="otp-big">${esc(m.otp)}</div>` : ''}${link ? '<span class="lnk">Bấm để chọn lịch giao lại ›</span>' : ''}${tech(` ${chip(`${m.id} · ${m.kind} · sự kiện #${m.eventSeq}`, true)}`)}</span></${tag}>`;
}

function viewCustomer() {
  const msgs = ui.st.mailbox.slice().reverse();
  const waiting = orders().filter((o) => o.status === 'AWAITING_RESCHEDULE' && o.owner === 'customer');
  const smsHtml = msgs.map(smsItem).join('');
  return `<div class="page-h"><div><h2>Khách nhận hàng</h2><div class="sub">Tin nhắn hẹn giao lại gửi tới khách và trang hẹn khách mở trên điện thoại</div></div></div>
    <div class="cust-wrap">
      <div class="stack">
        <div class="card" id="smsList"><div class="card-h"><h3>💬 Tin nhắn đến điện thoại khách (${msgs.length})</h3></div>
          ${smsHtml || '<div class="empty">Chưa có tin nhắn nào. Khách nhận tin báo ca khi đơn được xếp ca, mã OTP khi shipper nhận hàng, liên kết hẹn lại khi giao không thành công.</div>'}
          ${ui.st.outbox.pending && ui.st.notifier.down ? `<div class="note">⚠ Cổng SMS đang mất kết nối: tin nhắn mới được giữ lại và sẽ tự gửi khi cổng hoạt động lại.${tech(` ${chip(`outbox chờ ${ui.st.outbox.pending}`)}`)}</div>` : ''}</div>
        <div class="card"><h3>Đơn đang chờ khách chọn lịch (${waiting.length})</h3>${waiting.length ? `<div class="tbl-wrap"><table><thead><tr><th>Mã đơn</th><th>Khách</th><th>Hạn chọn lịch</th><th></th></tr></thead><tbody>${waiting.map((o) => `<tr data-oid="${esc(o.id)}"><td>${oidBtn(o.id)}</td><td class="cust"><b>${esc(o.customer)}</b><span>${esc(o.phone)}</span></td><td>${dueCell(o.deadline)}</td><td><button class="btn sm ghost" data-act="custOpen" data-id="${esc(o.id)}">Mở trang hẹn</button></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">Không có đơn nào đang chờ khách.</div>'}</div>
      </div>
      <div class="phone" data-phone="1"><div class="phone-screen"><div class="phone-bar"><span>${hm(ui.st.now)}</span><span>📶 🔋</span></div>
        <div class="phone-url">🔒 lt-express.vn/hen-giao${ui.custOrder ? `/${esc(ui.custOrder)}` : ''}</div><div class="phone-app">${phoneScreen()}</div></div></div>
    </div>`;
}

function phoneScreen() {
  const o = ui.custOrder ? order(ui.custOrder) : null;
  if (!o) return '<div class="lp-empty">📩<br><br>Chọn một tin nhắn bên trái để mở trang hẹn giao hàng của khách.</div>';
  const head = (title, sub) => `<div class="lp-head"><img src="logo-lt-white.png" alt="L&amp;T Express" class="lp-logo"><h4>${title}</h4><p>${sub}</p></div>`;
  const r = ui.custResult;
  if (r) {
    if (r.result === 'BOOKED') {
      const sh = shiftById(r.order.shiftId);
      return `${head(`Xin chào ${esc(o.customer)}!`, `Đơn hàng ${esc(o.id)} từ ${esc(o.shop)}`)}<div class="lp-done"><div class="big">✅</div><h4>Đã hẹn giao thành công!</h4>
        <p>Shipper sẽ giao đơn vào <b>${SLOT_PREF[sh.slot]}, ${weekday(sh.date)} ${dm(sh.start)}</b> (${hm(sh.start)}–${hm(sh.end)}).</p><p class="small muted">Vui lòng để ý điện thoại. Mã OTP nhận hàng sẽ được gửi khi shipper tới nơi.</p>
        <button class="btn ghost" data-act="custClose">Đóng</button></div>`;
    }
    return `${head(`Xin chào ${esc(o.customer)}!`, `Đơn hàng ${esc(o.id)} từ ${esc(o.shop)}`)}<div class="lp-done"><div class="big">⏳</div><h4>Khung giờ này vừa kín chỗ</h4>
      <p>Chúng tôi đã ghi nhận bạn muốn nhận hàng vào <b>${SLOT_PREF[r.order.preferredSlot]}</b> và sẽ xếp lịch sớm nhất, nhắn tin xác nhận trước <b>${when(r.order.deadline)}</b>.</p>
      <p class="small muted">Bạn không cần thao tác thêm.</p>${tech(`<p>${chip(`${r.result} · ${r.reason}`)}</p>`)}<button class="btn ghost" data-act="custClose">Đóng</button></div>`;
  }
  if (o.status !== 'AWAITING_RESCHEDULE' && !(o.status === 'AWAITING_DECISION' && ui.custOptions?.disputeOnly)) {
    return `${head('Liên kết đã hết hiệu lực', `Đơn hàng ${esc(o.id)}`)}<div class="lp-done"><div class="big">ℹ️</div><p>Đơn hàng hiện ở trạng thái <b>${STATUS[o.status][0]}</b>${o.shiftId ? ` (${shiftName(o.shiftId)})` : ''}.</p><p class="small muted">Nếu cần hỗ trợ, vui lòng gọi tổng đài L&amp;T Express.</p><button class="btn ghost" data-act="custClose">Đóng</button></div>`;
  }
  const opt = ui.custOptions;
  if (!opt && ui.custError === 'ERR_ADDRESS_UNVERIFIED') return `${head(`Xin chào ${esc(o.customer)}!`, `Đơn hàng ${esc(o.id)} từ ${esc(o.shop)}`)}<div class="lp-done"><div class="big">📞</div><h4>CSKH sẽ gọi bạn</h4><p>Đơn chưa giao được vì địa chỉ chưa rõ. Nhân viên CSKH L&amp;T sẽ gọi để xác minh địa chỉ và hẹn ca giao giúp bạn.</p><button class="btn ghost" data-act="custClose">Đóng</button></div>`;
  if (!opt && ui.custError === 'ERR_LINK_INVALID') return `${head('Liên kết đã hết hiệu lực', `Đơn hàng ${esc(o.id)}`)}<div class="lp-done"><div class="big">🔒</div><p>Liên kết này không hợp lệ hoặc đã dùng. Hãy mở liên kết trong tin nhắn mới nhất của L&amp;T Express.</p><button class="btn ghost" data-act="custClose">Đóng</button></div>`;
  if (!opt) return `${head('Không tải được trang', '')}<div class="lp-done"><button class="btn ghost" data-act="custReload">Thử lại</button></div>`;
  const lastFail = ui.st.attempts.filter((a) => a.orderId === o.id && a.result === 'FAILED').pop();
  const why = { 'RC-ABSENT': 'không có người nhận', 'RC-BAD-ADDRESS': 'chưa xác định được địa chỉ', 'RC-REFUSED': 'đơn bị từ chối nhận' }[o.lastReasonCode] ?? 'không liên lạc được';
  const days = [...new Set(opt.shifts.map((s) => s.date))];
  const slotsHtml = days.map((d) => `<div class="lp-day">${dayLabel(d)}</div>${opt.shifts.filter((s) => s.date === d).map((s) => `<button class="slot" data-act="custBook" data-shift="${esc(s.id)}"><span><b>${SLOT_PREF[s.slot]}</b><span class="t">${hm(s.start)} – ${hm(s.end)}</span></span><span class="free ${s.free <= 1 ? 'low' : ''}">${s.free <= 1 ? 'Chỉ còn 1 chỗ' : `Còn ${s.free} chỗ`}</span></button>`).join('')}`).join('');
  return `${head(`Xin chào ${esc(o.customer)}! 👋`, `Đơn hàng của bạn chưa giao được${lastFail ? ` lúc ${hm(lastFail.at)} ${dm(lastFail.at)}` : ''} vì ${why}.`)}
    <div class="lp-card"><div class="r"><span>Mã đơn</span><b>${esc(o.id)}</b></div><div class="r"><span>Người gửi</span><span>${esc(o.shop)}</span></div><div class="r"><span>Giao tới</span><span>${esc(o.address)}</span></div></div>
    ${opt.disputeOnly ? `<div class="lp-dispute"><span><b>Đơn đã hết số lần giao lại.</b> L&amp;T đang hỏi ý kiến shop giao thêm hay hoàn hàng. Nếu bạn có ở nhà mà shipper không đến hoặc không gọi, hãy chọn thời gian nhận hàng bên dưới: lượt vừa rồi được ghi khiếu nại và bạn được giao lại, không tốn lượt.</span></div>`
    : opt.canDispute && o.lastReasonCode === 'RC-ABSENT' ? `<label class="lp-dispute"><input type="checkbox" data-dispute="1" ${ui.custDispute ? 'checked' : ''}> <span><b>Tôi có ở nhà nhưng shipper không đến hoặc không gọi.</b><br><span class="small muted">L&amp;T sẽ kiểm tra lượt giao này; bạn không bị tính lượt.</span></span></label>` : ''}
    <div class="lp-sec"><h5>Chọn thời gian nhận hàng</h5>${slotsHtml || `<div class="empty">Các ca trong ${opt.horizonDays} ngày tới đã kín chỗ.</div>`}
      <h5 style="margin-top:14px">Bận vào các khung trên?</h5><p class="small muted" style="margin:0 0 8px">Chọn buổi bạn thường có nhà, chúng tôi sẽ xếp lịch sớm nhất và nhắn tin xác nhận.</p>
      <div class="pref">${['SANG', 'CHIEU', 'TOI', 'ANY'].map((k) => `<button data-act="custSlot" data-slot="${k}">${SLOT_PREF[k]}${k !== 'ANY' && !opt.slots.find((x) => x.slot === k)?.available ? '<span class="x">đang kín, xếp khi có chỗ</span>' : ''}</button>`).join('')}</div>
      <p class="small muted" style="margin-top:14px">Vui lòng chọn trước ${when(o.deadline)}. Thông tin cập nhật lúc ${hm(opt.loadedAt)}, <button class="link" data-act="custReload">làm mới</button>.</p>
      ${tech(`<p>${chip('AS-05 · GET/POST /api/orders/:id/reschedule')}</p>`)}</div>`;
}

async function openCustomer(id, token) {
  if (token) ui.custToken[id] = token; else delete ui.custToken[id]; // không có token đi kèm: dùng liên kết trong tin mới nhất
  ui.custOrder = id;
  ui.custResult = null;
  ui.custDispute = false;
  const tk = linkToken(id);
  const r = await api('GET', `/api/orders/${encodeURIComponent(id)}/reschedule${tk ? `?token=${encodeURIComponent(tk)}` : ''}`, null, 'customer');
  ui.custOptions = r.body.ok ? { ...r.body, loadedAt: r.body.now } : null;
  ui.custError = r.body.ok ? null : r.body.error?.code ?? null;
}

// ================================================================ CSKH

function viewCare() {
  const list = orders().filter((o) => o.status === 'AWAITING_RESCHEDULE')
    .sort((a, b) => (a.owner === b.owner ? (a.deadline ?? '').localeCompare(b.deadline ?? '') : a.owner === 'care' ? -1 : 1));
  const why = (o) => (o.owner !== 'care' ? '<span class="muted">Đang chờ khách tự chọn lịch qua tin nhắn</span>'
    : o.addressCheck === 'PENDING' ? '<b>Sai / thiếu địa chỉ</b><div class="small muted">Gọi khách xác minh, sửa địa chỉ rồi hẹn hộ (khách không tự đặt được)</div>'
      : '<b>Khách chưa phản hồi tin nhắn</b><div class="small muted">Quá hạn tự chọn lịch, cần gọi hỗ trợ</div>');
  const rows = list.map((o) => {
    const opt = ui.careOptions[o.id];
    const id = esc(o.id);
    const addrForm = o.addressCheck === 'PENDING' ? `<div class="addr-form"><input class="input" id="addr-${id}" data-keep="1" value="${esc(keep(`addr-${o.id}`, o.address))}" aria-label="Địa chỉ đã xác minh">
        <select id="dist-${id}" data-keep="1" aria-label="Quận">${Object.entries(DISTRICT).map(([k, l]) => `<option value="${k}" ${keep(`dist-${o.id}`, o.district) === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
        <span class="small muted">Tọa độ ghim lại theo địa chỉ khách xác nhận</span></div>` : '';
    const ret = o.owner === 'care' ? `<div class="row" style="margin-top:6px"><select id="ret-${id}" data-keep="1" aria-label="Lý do hoàn">${Object.entries(CARE_RETURN).map(([k, l]) => `<option value="${k}" ${keep(`ret-${o.id}`, '') === k ? 'selected' : ''}>${l}</option>`).join('')}</select><button class="btn sm danger" data-act="careReturn" data-id="${esc(id)}">Chuyển hoàn về shop</button>${tech(chip('AS-07 · #12'))}</div>` : '';
    const action = opt
      ? `${addrForm}<div class="row">${opt.shifts.map((s) => `<button class="btn sm" data-act="careBook" data-id="${esc(id)}" data-shift="${esc(s.id)}">${shiftName(s)} · còn ${s.free}</button>`).join('') || '<span class="small muted">Các ca đã kín</span>'}<button class="btn sm ghost" data-act="careSlot" data-id="${esc(id)}" data-slot="TOI">Ưu tiên buổi tối</button><button class="link small" data-act="careCancel" data-id="${esc(id)}">Huỷ</button></div>${ret}`
      : `<button class="btn sm ${o.owner === 'care' ? 'primary' : 'ghost'}" data-act="careLoad" data-id="${esc(id)}">📞 Gọi & hẹn lịch hộ</button>`;
    return `<tr data-oid="${esc(o.id)}" class="${o.owner === 'care' ? 'hl-row' : ''}"><td>${oidBtn(o.id)}</td><td class="cust"><b>${esc(o.customer)}</b><span class="nowrap">📞 ${esc(o.phone)}</span></td><td>${why(o)}</td>
      <td>${o.owner === 'care' ? '<span class="pill orange">CSKH</span>' : '<span class="pill">Khách tự chọn</span>'}</td><td>${dueCell(o.deadline)}</td>
      <td class="num">${o.attemptCount} lần</td><td class="num">${money(o.budget.spent)}<div class="small muted">/ ${money(o.budget.limit)}</div></td><td>${action}</td></tr>`;
  }).join('');
  const queued = orders().filter((o) => o.status === 'PENDING_REASSIGN');
  return `<div class="page-h"><div><h2>Chăm sóc khách hàng</h2><div class="sub">${list.filter((o) => o.owner === 'care').length} đơn cần CSKH liên hệ · ${list.filter((o) => o.owner !== 'care').length} đơn khách đang tự chọn lịch</div></div></div>
    <div class="card"><div class="card-h"><h3>Danh sách cần liên hệ khách</h3>${tech(chip('AS-05 · role care'))}</div>${list.length ? `<div class="tbl-wrap"><table><thead><tr><th>Mã đơn</th><th>Khách hàng</th><th>Cần xử lý vì</th><th>Phụ trách</th><th>Hạn xử lý</th><th class="num">Đã giao</th><th class="num">Ngân sách giao lại</th><th>Hành động</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<div class="empty">Không có đơn nào cần liên hệ.</div>'}</div>
    <div class="card section"><div class="card-h"><h3>Đơn đang chờ xếp lại ca</h3><span class="small muted">Để trả lời khi khách gọi hỏi</span></div>${queued.length ? `<div class="tbl-wrap"><table><thead><tr><th>Mã đơn</th><th>Khách hàng</th><th>Khung giờ mong muốn</th><th>Hạn điều phối xếp ca</th></tr></thead><tbody>${queued.map((o) => `<tr data-oid="${esc(o.id)}"><td>${oidBtn(o.id)}</td><td class="cust"><b>${esc(o.customer)}</b><span class="nowrap">📞 ${esc(o.phone)}</span></td><td>${SLOT_PREF[o.preferredSlot] ?? 'Linh hoạt'}</td><td>${dueCell(o.deadline)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">Không có.</div>'}</div>`;
}

// ================================================================ Thủ kho

function viewHub() {
  const ret = orders().filter((o) => o.status === 'RETURN_REQUESTED');
  const cols = ui.st.collects.filter((c) => c.status === 'COLLECTED');
  const used = new Set(ui.st.receipts.map((r) => r.receiptNo));
  let n = ui.st.receipts.length;
  const nextNo = () => { let no; do { n += 1; no = `KHO-${String(n).padStart(4, '0')}`; } while (used.has(no)); return no; };
  const rcpt = (key) => { const sug = nextNo(); return `<input class="input w130" id="rcpt-${esc(key)}" data-keep="1" value="${esc(keep(`rcpt-${key}`, sug))}" placeholder="KHO-0001" aria-label="Mã phiếu nhập kho">`; };
  const retWhy = (o) => (o.lastReasonCode === 'RC-REFUSED' ? 'Khách từ chối nhận' : o.attemptCount >= 1 ? `${REASON[o.lastReasonCode] ?? 'Giao không thành công'} · ${o.attemptCount} lần giao` : '—');
  return `<div class="page-h"><div><h2>Thủ kho</h2><div class="sub">${esc(ui.st.hub?.name ?? 'Hub L&T Express')} · ${ret.length + cols.length} kiện chờ nhập kho</div></div></div>
    <div class="card"><div class="card-h"><h3>↩ Hàng hoàn chờ nhập kho (${ret.length})</h3>${tech(chip('AS-08 · kind RETURN'))}</div>${ret.length ? `<div class="tbl-wrap"><table><thead><tr><th>Mã đơn</th><th>Shop</th><th>Lý do hoàn</th><th>Khách</th><th>Mã phiếu nhập kho</th><th></th></tr></thead><tbody>${ret.map((o) => `<tr data-oid="${esc(o.id)}"><td>${oidBtn(o.id)}</td><td>${esc(o.shop)}</td><td>${esc(retWhy(o))}</td><td class="cust"><b>${esc(o.customer)}</b><span>${esc(DISTRICT[o.district] ?? '')}</span></td><td>${rcpt(o.id)}</td><td><button class="btn sm primary" data-act="receiptReturn" data-id="${esc(o.id)}">✓ Xác nhận nhập kho</button></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">Không có hàng hoàn đang chờ.</div>'}</div>
    <div class="card section"><div class="card-h"><h3>🔁 Kiện hàng cũ thu hồi từ đơn đổi (${cols.length})</h3>${tech(chip('AS-08 · kind COLLECT'))}</div>${cols.length ? `<div class="tbl-wrap"><table><thead><tr><th>Mã kiện</th><th>Kiện cũ của đơn</th><th>Thu hồi qua đơn đổi</th><th>Thu hồi lúc</th><th>Mã phiếu nhập kho</th><th></th></tr></thead><tbody>${cols.map((c) => `<tr data-cid="${esc(c.id)}" data-oid="${esc(c.exchangeOrderId)}"><td><b>${esc(c.id)}</b><div class="small muted">shipper ${esc(c.courierId ?? '—')}</div></td><td>${oidBtn(c.originalOrderId)}</td><td>${oidBtn(c.exchangeOrderId)}</td><td>${when(c.collectedAt)}</td><td>${rcpt(c.id)}</td><td><button class="btn sm primary" data-act="receiptCollect" data-id="${esc(c.id)}">✓ Nhập kho</button></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">Không có kiện thu hồi đang chờ.</div>'}</div>
    <div class="card section"><h3>Phiếu nhập kho đã lập</h3>${ui.st.receipts.length ? `<div class="tbl-wrap"><table><thead><tr><th>Mã phiếu</th><th>Loại</th><th>Hàng</th><th>Thủ kho</th><th>Lúc</th></tr></thead><tbody>${ui.st.receipts.map((r) => `<tr><td><b>${esc(r.receiptNo)}</b></td><td>${RECEIPT_KIND[r.kind]}</td><td>${r.kind === 'RETURN' ? oidBtn(r.refId) : esc(r.refId)}</td><td>${esc(r.hubClerk)}</td><td>${when(r.at)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">Chưa có phiếu nào.</div>'}</div>`;
}

// ================================================================ Quản lý

function tile(k, v, d, cls = '', code = '') { return `<div class="tile ${cls}"><div class="k">${k}${tech(` ${chip(code, true)}`)}</div><div class="v">${v}</div><div class="d">${d}</div></div>`; }

function viewManager() {
  const k = ui.kpi;
  const p = ui.st.policy;
  const decisions = orders().filter((o) => o.status === 'AWAITING_DECISION');
  const urgent = decisions.length ? `<div class="card urgent" id="decisions"><div class="card-h"><h3>🚨 Cần phê duyệt ngay (${decisions.length})</h3><span class="small muted">Đơn đã dùng hết ngân sách giao lại</span></div>
    ${decisions.map((o) => {
      const used = o.budget.limit ? Math.min(100, (o.budget.spent / o.budget.limit) * 100) : 100;
      const d = dueInfo(o.deadline);
      return `<div class="decision" data-oid="${esc(o.id)}"><div class="row">${oidBtn(o.id)}<b>${esc(o.customer)}</b><span class="muted">· ${esc(o.shop)} · ${esc(o.address)}</span></div>
        <div class="facts"><div class="fact"><div class="k">Đã giao</div><div class="v">${o.attemptCount} lần không thành công</div></div>
          <div class="fact"><div class="k">Lý do lần cuối</div><div class="v">${esc(REASON[o.lastReasonCode] ?? '—')}</div></div>
          <div class="fact"><div class="k">Chi phí giao lại đã dùng</div><div class="v">${money(o.budget.spent)} / ${money(o.budget.limit)}</div><div class="budget"><span class="${used >= 100 ? 'full' : ''}" style="width:${used}%"></span></div></div>
          <div class="fact"><div class="k">Hạn quyết định</div><div class="v ${d.cls}">${when(o.deadline)}</div><div class="small muted">${d.txt} · quá hạn sẽ tự chuyển hoàn</div></div></div>
        ${o.budget.exceptionApprovedBy ? '<div class="note">Đơn này đã được duyệt giao thêm 1 lần trước đó. Hệ thống sẽ không cho duyệt tiếp.</div>' : ''}
        <div class="row" style="margin-top:10px"><button class="btn warn" data-act="approve" data-id="${esc(o.id)}" title="Chỉ khi shop yêu cầu giao thêm; phí lượt này tính cho shop">Shop yêu cầu giao thêm 1 lượt (+${money(p.costPerAttempt)}, tính shop)</button><button class="btn danger" data-act="reject" data-id="${esc(o.id)}">Từ chối · Chuyển hoàn về shop</button>${tech(`${chip('AS-06')} ${chip('AS-07')}`)}</div></div>`;
    }).join('')}</div>` : '';
  const kpi = k?.ok ? `<div class="tiles" id="kpiTiles">
      ${tile('Tỷ lệ giao thành công lần đầu', pct(k.fadr.value), k.fadr.value === null ? 'Chưa có lượt giao đầu nào kết thúc' : `${k.fadr.firstDelivered}/${k.fadr.firstAttempts} đơn giao được ngay lần đầu · mục tiêu ≥ 90%`, k.fadr.value === null ? '' : k.fadr.value >= 0.9 ? 'good' : 'bad', 'NFR-B2 · FADR')}
      ${tile('Kiểm soát tải trọng ca', k.r1Violations ? `${k.r1Violations} ca vượt tải` : 'An toàn', k.r1Violations ? 'Có ca nhận quá số chỗ' : 'Không ca nào nhận quá số chỗ của ca', k.r1Violations ? 'bad' : 'good', 'R1 · NFR-A1')}
      ${tile('Đơn tồn chờ xếp lại', k.overflow.pending, `Sáng ${k.overflow.bySlot.SANG} · Chiều ${k.overflow.bySlot.CHIEU} · Tối ${k.overflow.bySlot.TOI} · Linh hoạt ${k.overflow.bySlot.ANY}${k.overflow.overdue ? ` · <b class="overdue">${k.overflow.overdue} quá hạn</b>` : ''}${k.unreported.count ? ` · <b class="${k.unreported.overdue ? 'overdue' : ''}">${k.unreported.count} đơn hết ca chưa báo kết quả${k.unreported.overdue ? `, ${k.unreported.overdue} quá hạn` : ''}</b>` : ''}`, k.overflow.overdue || k.unreported.overdue ? 'bad' : k.overflow.pending || k.unreported.count ? 'mid' : 'good', 'R4 · NFR-A3')}
      ${tile('Đáp ứng đúng khung giờ hẹn', pct(k.rescheduleSlotMatch.value), k.rescheduleSlotMatch.value === null ? 'Chưa có đơn hẹn lại nào được xếp ca' : `${k.rescheduleSlotMatch.matched}/${k.rescheduleSlotMatch.placed} lần xếp đúng buổi khách chọn · mục tiêu ≥ 90%`, k.rescheduleSlotMatch.value === null ? '' : k.rescheduleSlotMatch.value >= 0.9 ? 'good' : 'bad', 'NFR-AB1')}
      ${tile('Chi phí giao lại phát sinh', money(k.retryCost.total), `${k.retryCost.ordersWithRetry} đơn · cao nhất ${money(k.retryCost.max)}/đơn${k.retryCost.overBudget ? ` · <b class="overdue">${k.retryCost.overBudget} vượt định mức</b>` : ' · không đơn nào vượt định mức'}${k.retryCost.exceptionsApproved ? ` · ${k.retryCost.exceptionsApproved} lần duyệt thêm` : ''}`, k.retryCost.overBudget ? 'bad' : 'good', 'NFR-B1')}
      ${tile('Đơn hoàn kho', k.returns.returned, `${k.returns.requested} đơn đang chờ nhập kho hoàn · ${k.awaiting.reschedule} đơn chờ khách hẹn lại`, '', 'AS-10')}
    </div>
    <div class="card section" id="courierKpi"><div class="card-h"><h3>Theo dõi shipper</h3><span class="small muted">Shipper hưởng lương ca + thưởng theo đơn giao thành công; lượt giao lại không có tiền công. Tỷ lệ thất bại cao, bị khách khiếu nại hoặc hay để đơn hết ca chưa báo là dấu hiệu cần kiểm tra.${k.podAudit ? ` · ${k.podAudit} đơn giao bằng ảnh chờ hậu kiểm` : ''}</span>${tech(chip('GD-25 · GD-26'))}</div>
      ${k.couriers.length ? `<div class="tbl-wrap"><table><thead><tr><th>Shipper</th><th class="num">Lượt giao</th><th class="num">Thành công</th><th class="num">Không thành công</th><th class="num">Tỷ lệ thất bại</th><th class="num">Bị khiếu nại</th><th class="num">Hết ca chưa báo</th><th class="num">Lượt hủy (về kho)</th><th class="num">Giao bằng ảnh</th></tr></thead><tbody>${k.couriers.map((c) => `<tr><td><b>${esc(c.courierId)}</b></td><td class="num">${c.attempts}</td><td class="num">${c.delivered}</td><td class="num">${c.failed}</td><td class="num">${pct(c.failRate)}</td><td class="num ${c.disputed ? 'overdue' : ''}">${c.disputed}</td><td class="num ${c.unreported ? 'overdue' : ''}">${c.unreported}</td><td class="num">${c.cancelled}</td><td class="num">${c.photoPod}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">Chưa có lượt giao nào.</div>'}</div>` : '<div class="empty">Không tải được chỉ số.</div>';
  const polLog = ui.st.policyLog.slice().reverse().map((l) => {
    const items = [
      ...Object.entries(l.policy).map(([key, v]) => `${POLICY_LABEL[key] ?? key}: <b>${key === 'eveningRetryReserveRatio' ? `${Math.round(v * 100)}%` : key === 'costPerAttempt' || key === 'retryBudget' ? money(v) : `${v} ${POLICY_FIELDS.find((f) => f[0] === key)?.[3] ?? ''}`}</b>`),
      ...Object.entries(l.shifts).map(([id, n]) => `Số shipper ${shiftName(id)}: <b>${n} người</b>`),
    ];
    return `<div class="log-item"><div><b>Lần ${l.version - 1}</b> <span class="muted small">· ${when(l.at)} · ${esc(l.by)}</span></div><ul>${items.map((x) => `<li>${x}</li>`).join('')}</ul>${tech(`<pre>${esc(JSON.stringify({ policy: l.policy, shifts: l.shifts }, null, 1))}</pre>`)}</div>`;
  }).join('');
  return `<div class="page-h"><div><h2>Quản lý vận hành</h2><div class="sub">Chỉ số cập nhật lúc ${when(ui.st.now)}</div></div></div>
    ${urgent}
    ${kpi}
    <div class="card section"><div class="card-h"><h3>Tải trọng các ca</h3>${legend}</div>${shiftBoard()}</div>
    <div class="grid g2 section">
      <div class="card" id="policyCard"><div class="card-h"><h3>⚙ Cấu hình định mức vận hành</h3>${tech(chip(`AS-11 · v${ui.st.policyVersion}`))}</div>
        <div class="form-grid">${POLICY_FIELDS.map(([key, label, hint, unit, step]) => {
          const v = key === 'eveningRetryReserveRatio' ? Math.round(p[key] * 100) : p[key];
          return `<label for="pol-${key}">${label}<span class="h">${hint}</span>${tech(chip(key, true))}</label><div class="inp-unit"><input class="input" type="number" min="0" ${unit === '%' ? 'max="100"' : ''} step="${step}" id="pol-${key}" data-keep="1" value="${esc(keep(`pol-${key}`, v))}"><span>${unit}</span></div>`;
        }).join('')}</div>
        <h3 style="margin-top:16px">Số shipper mỗi ca</h3>
        <div class="form-grid">${ui.st.shifts.map((s) => `<label for="cc-${s.id}">${shiftName(s, true)}<span class="h">Đang có ${s.ledger.reserved} đơn · mỗi shipper ${ui.st.stopsPerCourier} điểm giao</span></label><div class="inp-unit"><input class="input" type="number" min="0" step="1" id="cc-${s.id}" data-keep="1" value="${esc(keep(`cc-${s.id}`, s.courierCount))}"><span>người</span></div>`).join('')}</div>
        <div class="row" style="margin-top:14px"><button class="btn primary" data-act="savePolicy">Lưu định mức</button><button class="btn ghost" data-act="discardPolicy">Huỷ thay đổi</button><span class="small muted">Áp dụng ngay cho các lượt xếp ca và đánh giá giao lại tiếp theo.</span></div></div>
      <div class="card"><h3>Lịch sử thay đổi định mức</h3>${polLog || '<div class="empty">Chưa thay đổi lần nào, đang dùng định mức mặc định.</div>'}</div>
    </div>`;
}

const VIEWS = { dieuphoi: viewDispatcher, shipper: viewCourier, khach: viewCustomer, cskh: viewCare, kho: viewHub, quanly: viewManager };

// ================================================================ Điện thoại: cổng chọn vai trò và màn hình theo vai trò

function viewRoleGate() {
  return `<div class="gate"><img src="logo-lt-mark.png" alt="" class="gate-logo"><h2>Bạn dùng điện thoại này với vai trò nào?</h2>
    <p class="muted">Màn hình khóa vào vai trò đã chọn và tự cập nhật khi laptop điều phối thay đổi dữ liệu.</p>
    <div class="gate-grid">${Object.entries(MOBILE).map(([r, m]) => `<button class="gate-btn" data-act="pickRole" data-role="${r}"><span class="ic">${m.ic}</span><b>${m.label}</b><span class="small muted">${m.desc}</span></button>`).join('')}</div>
    <p class="small muted">Bản demo không đăng nhập: chọn vai trò chỉ để thử nghiệp vụ, xác thực thật nằm ngoài phạm vi prototype.</p>
    <button class="link small" data-act="toDesk">Mở giao diện máy tính đầy đủ</button></div>`;
}

function renderMobileBar() {
  const bar = $('#mbar');
  bar.hidden = ui.mode !== 'mobile' || !ui.st;
  if (bar.hidden) return;
  const m = MOBILE[ui.mrole];
  const run = runningShift();
  bar.innerHTML = `<img src="logo-lt-white.png" alt="L&amp;T Express" class="mbar-logo">
    <div class="mbar-role">${m ? `${m.ic} ${m.label}` : 'Chọn vai trò'}</div>
    <div class="mbar-clock"><b>${hm(ui.st.now)}</b><span>${dm(ui.st.now)}${run ? ` · Ca ${SLOT_NAME[run.slot]}` : ''}</span></div>
    <span class="mbar-live ${ui.live ? 'on' : ''}" title="${ui.live ? 'Đang đồng bộ trực tiếp' : 'Mất kết nối, đang thử lại'}"></span>
    ${m ? '<button class="mbar-btn" data-act="pickRole" data-role="" title="Đổi vai trò" aria-label="Đổi vai trò">⇄</button>' : ''}`;
}

// Đơn hết ca mà shipper chưa giao (#16): nhãn cam riêng, khác nhãn hoàn kho (navy) và giao thất bại (đỏ)
const REQUEUE_PILL = '<span class="pill orange">Không kịp giao · trả kho</span>';
const shiftRequeues = (shiftId) => (ui.st.shiftEndRequeues ?? []).filter((r) => r.shiftId === shiftId);
const requeueNow = (o) => (o?.shiftId ? `đã xếp lại vào ${shiftName(o.shiftId)}` : o?.status === 'PENDING_REASSIGN' ? 'chờ Điều phối xếp lại' : (STATUS[o?.status]?.[0] ?? '').toLowerCase());

/** App Shipper trên điện thoại: lọc theo tuyến, hai ngăn "Cần giao" và "Đã xử lý & Hàng cầm về kho". */
function viewCourierMobile() {
  const sh = courierShift();
  const now = ui.st.now;
  const isRunning = sh.start <= now && now < sh.end;
  const ended = now >= sh.end;
  const seq = {};
  let k = 0;
  for (const r of ui.st.routes[sh.id]?.routes ?? []) for (const x of r.stops) seq[x.orderId] = ++k;
  const live = (o) => o.shiftId === sh.id && ['ASSIGNED', 'OUT_FOR_DELIVERY'].includes(o.status);
  const attempts = ui.st.attempts.filter((a) => a.shiftId === sh.id);
  const requeuedAll = shiftRequeues(sh.id);
  const touched = orders().filter((o) => live(o) || attempts.some((a) => a.orderId === o.id) || requeuedAll.some((r) => r.orderId === o.id));
  const districts = [...new Set(touched.map((o) => o.district))].sort();
  if (ui.routeFilter !== 'all' && !districts.includes(ui.routeFilter)) ui.routeFilter = 'all';
  const inRoute = (o) => ui.routeFilter === 'all' || o?.district === ui.routeFilter;
  const active = orders().filter((o) => live(o) && inRoute(o)).sort((a, b) => (seq[a.id] ?? 1e9) - (seq[b.id] ?? 1e9) || a.id.localeCompare(b.id));
  const done = attempts.filter((a) => a.result && inRoute(order(a.orderId))).reverse();
  // Hàng cầm về kho cuối ca: đơn vừa giao không thành công (chưa đi giao lại) và kiện cũ thu hồi từ đơn đổi
  const carryOrders = [...new Set(done.filter((a) => a.result === 'FAILED').map((a) => a.orderId))].map(order)
    .filter((o) => o && !['OUT_FOR_DELIVERY', 'DELIVERED', 'RETURNED'].includes(o.status));
  const carryCollects = ui.st.collects.filter((c) => c.status === 'COLLECTED' && attempts.some((a) => a.orderId === c.exchangeOrderId && a.result === 'DELIVERED') && inRoute(order(c.exchangeOrderId)));
  const requeued = requeuedAll.filter((r) => inRoute(order(r.orderId)));
  const nCarry = carryOrders.length + carryCollects.length + requeued.length;
  const pills = ui.st.shifts.map((s) => {
    const c = orders().filter((o) => o.shiftId === s.id && ['ASSIGNED', 'OUT_FOR_DELIVERY'].includes(o.status)).length;
    return `<button class="spill ${s.id === sh.id ? 'on' : ''} ${s.end <= now ? 'past' : ''}" data-act="pickShift" data-id="${esc(s.id)}">${SLOT_NAME[s.slot]} ${dm(s.start)}${c ? `<span class="c">${c}</span>` : ''}</button>`;
  }).join('');
  const nIn = (d) => orders().filter((o) => live(o) && (d === 'all' || o.district === d)).length;
  const chips = [['all', 'Cả ca'], ...districts.map((d) => [d, `Tuyến ${DISTRICT[d] ?? d}`])]
    .map(([d, l]) => `<button class="fchip ${ui.routeFilter === d ? 'on' : ''}" data-act="routeFilter" data-f="${d}">${l}<span class="n">${nIn(d)}</span></button>`).join('');
  const banner = ended
    ? `<div class="banner done"><span class="ico">🏁</span><div class="txt"><b>${shiftName(sh)} đã kết thúc</b>${active.some((o) => o.status === 'OUT_FOR_DELIVERY') ? `Còn ${active.filter((o) => o.status === 'OUT_FOR_DELIVERY').length} đơn chưa báo kết quả, Điều phối sẽ gọi đối soát: ghi kết quả ngay bên dưới. ` : ''}Nộp hàng cầm về cho Thủ kho.</div></div>`
    : isRunning
      ? `<div class="banner run"><span class="ico">🟢</span><div class="txt"><b>Đang trong ${shiftName(sh)}</b>Kết thúc lúc ${hm(sh.end)}</div></div>`
      : `<div class="banner wait"><span class="ico">⏰</span><div class="txt"><b>${shiftName(sh)} bắt đầu lúc ${hm(sh.start)}</b>${dm(sh.start) !== dm(now) ? `Ngày ${dm(sh.start)} · ` : ''}Chờ Điều phối bắt đầu ca. Màn hình tự cập nhật.</div></div>`;
  const pane = ui.courierPane === 'done' ? 'done' : 'todo';
  const doneHtml = `${done.map((a) => {
    const o = order(a.orderId);
    return `<div class="mrow" data-oid="${esc(a.orderId)}"><div class="row"><span class="task-name">${esc(o?.customer)}</span><span class="spacer"></span>${resultPill(a)}</div>
      <div class="small muted">${oidBtn(a.orderId)} · lần ${a.no}${a.at ? ` · ${hm(a.at)}` : ''} · ${esc(street(o?.address))}</div></div>`;
  }).join('') || '<div class="empty">Chưa có lượt giao nào kết thúc trong ca.</div>'}
    <h4 class="mh">🏠 Hàng cầm về kho (${nCarry})</h4>
    ${carryOrders.map((o) => `<div class="mrow" data-oid="${esc(o.id)}"><div class="row"><span class="task-name">${esc(o.customer)}</span><span class="spacer"></span>${statusPill(o.status)}</div><div class="small muted">${oidBtn(o.id)} · ${esc(o.shop)}</div></div>`).join('')}
    ${requeued.map((r) => { const o = order(r.orderId); return `<div class="mrow" data-oid="${esc(r.orderId)}"><div class="row"><span class="task-name">${esc(o?.customer)}</span><span class="spacer"></span>${REQUEUE_PILL}</div><div class="small muted">${oidBtn(r.orderId)} · hết ca ${hm(r.at)} · ${requeueNow(o)}</div></div>`; }).join('')}
    ${carryCollects.map((c) => `<div class="mrow" data-cid="${esc(c.id)}"><div class="row"><b>Kiện cũ ${esc(c.id)}</b><span class="spacer"></span><span class="pill purple">Đã thu hồi</span></div><div class="small muted">từ đơn đổi ${oidBtn(c.exchangeOrderId)} · thay cho ${esc(c.originalOrderId)}</div></div>`).join('')}
    ${nCarry ? `<div class="hint">Cuối ca nộp lại cho Thủ kho; hàng chờ hoàn được nhập kho kèm phiếu${requeued.length ? ', đơn không kịp giao để lại kho chờ Điều phối xếp ca mới (không tính lượt giao)' : ''}.</div>` : '<div class="empty">Không có hàng phải cầm về.</div>'}`;
  return `<div class="app-frame mobile">
      <div class="app-head"><div class="t">🛵 Chuyến giao của tôi</div><div class="s">${shiftName(sh, true)} · Shipper ${ACTORS.courier}</div></div>
      <div class="shift-pills">${pills}</div>
      <div class="route-chips">${chips}</div>
      <div class="mtabs"><button class="${pane === 'todo' ? 'on' : ''}" data-act="courierPane" data-p="todo">📦 Cần giao (${active.length})</button><button class="${pane === 'done' ? 'on' : ''}" data-act="courierPane" data-p="done">📋 Đã xử lý &amp; Hàng cầm về kho (${done.length + requeued.length})</button></div>
      <div class="app-body">${pane === 'todo' ? `${banner}${active.map((o) => taskCard(o, seq[o.id], isRunning)).join('') || '<div class="empty">Không có đơn cần giao trong tuyến này.</div>'}` : doneHtml}</div>
    </div>`;
}

/** Điện thoại của khách: hộp tin nhắn, bấm tin nhắn để mở trang hẹn (toàn màn hình). */
function viewCustomerMobile() {
  if (ui.custOrder) return `<div class="mcust">${phoneScreen()}</div>`;
  const msgs = ui.st.mailbox.slice().reverse();
  return `<div class="card minbox"><div class="card-h"><h3>💬 Tin nhắn (${msgs.length})</h3></div>
    ${msgs.map(smsItem).join('') || '<div class="empty">Chưa có tin nhắn. Tin báo ca, mã OTP và liên kết hẹn lại sẽ hiện ở đây.</div>'}
    ${ui.st.outbox.pending && ui.st.notifier.down ? '<div class="note">⚠ Nhà mạng đang chậm: tin nhắn sẽ tới khi cổng SMS hoạt động lại.</div>' : ''}
    <div class="hint">Bản demo: điện thoại này nhận tin nhắn của mọi khách trong dữ liệu mẫu.</div></div>`;
}

const MOBILE_VIEWS = { courier: viewCourierMobile, customer: viewCustomerMobile, hub: viewHub, care: viewCare };

function setMobileRole(r) {
  ui.mrole = MOBILE[r] ? r : null;
  if (ui.mrole) ui.tab = MOBILE[ui.mrole].tab;
  ui.custOrder = null; ui.custResult = null; ui.custOptions = null;
  syncUrl();
  connectStream();
  render();
  window.scrollTo({ top: 0 });
}

// ================================================================ Laptop: kết nối điện thoại bằng mã QR

async function openConnect() {
  ui.modal = { kind: 'connect' };
  $('#modalBody').innerHTML = '<div class="od-body">Đang lấy địa chỉ mạng của máy chủ…</div>';
  $('#modal').hidden = false;
  const r = await api('GET', '/api/demo/hosts');
  ui.hosts = r.body.ok ? r.body : { hosts: [], publicUrl: null };
  const mb = await api('GET', '/api/mailbox', null, 'customer'); // mã QR "mở thẳng trang hẹn" cần token trong tin LINK mới nhất
  for (const m of mb.body.mailbox ?? []) if (m.kind === 'LINK' && realToken(m)) ui.connTokens[m.orderId] = realToken(m);
  if (r.body.connected) ui.online = r.body.connected;
  if (ui.modal?.kind === 'connect') renderConnect();
}

/** Địa chỉ điện thoại dùng được: URL công khai → địa chỉ đang mở (nếu không phải localhost) → IP mạng LAN. */
function connectBases() {
  const local = /^(localhost|127\.|\[::1\]$)/.test(location.hostname);
  const list = [];
  if (ui.hosts?.publicUrl) list.push({ url: ui.hosts.publicUrl, label: 'Địa chỉ công khai (cloud / tunnel)' });
  if (!local) list.push({ url: location.origin, label: 'Địa chỉ đang mở' });
  for (const h of ui.hosts?.hosts ?? []) list.push({ url: h.url, label: `${h.name}${h.virtual ? ' · mạng ảo' : ''}` });
  const seen = new Set();
  const out = list.filter((b) => !seen.has(b.url) && seen.add(b.url));
  return out.length ? out : [{ url: location.origin, label: 'Chỉ máy này' }];
}

function renderConnect() {
  const bases = connectBases();
  const base = (bases.find((b) => b.url === ui.connBase) ?? bases[0]).url;
  const waiting = orders().filter((o) => o.status === 'AWAITING_RESCHEDULE' && o.owner === 'customer');
  if (ui.connOrder && !waiting.some((o) => o.id === ui.connOrder)) ui.connOrder = '';
  const link = (r, extra = '') => `${base}/?mode=mobile&role=${r}${extra}`;
  const card = (title, sub, url) => `<div class="qr-card"><div class="qr-t">${title}</div><div class="qr-box">${qrSvg(url, { px: 200 })}</div>
    <a class="qr-url" href="${esc(url)}" target="_blank" rel="noopener">${esc(url)}</a><div class="small muted">${sub}</div></div>`;
  const c = ui.online ?? { mobile: 0, byRole: {} };
  const roles = Object.entries(c.byRole ?? {}).filter(([r]) => MOBILE[r]).map(([r, n]) => `${MOBILE[r].ic} ${MOBILE[r].label}: ${n}`).join(' · ');
  const localOnly = /\/\/(localhost|127\.)/.test(base);
  const pick = `<select id="connOrder" aria-label="Ghim một đơn vào trang hẹn"><option value="">Mở hộp tin nhắn của khách</option>${waiting.map((o) => `<option value="${esc(o.id)}" ${o.id === ui.connOrder ? 'selected' : ''}>Mở thẳng trang hẹn ${o.id} · ${esc(o.customer)}</option>`).join('')}</select>`;
  $('#modalBody').innerHTML = `<div class="od-head"><div class="id">📱 Kết nối điện thoại</div>
      <div class="row"><span class="live-count ${c.mobile ? 'on' : ''}">● ${c.mobile ?? 0} điện thoại trực tuyến</span><span class="muted small">${roles}</span></div></div>
    <div class="od-body">
      <div class="row conn-host"><span class="small muted">Địa chỉ cho điện thoại</span>${bases.length > 1 ? `<select id="connBase">${bases.map((b) => `<option value="${esc(b.url)}" ${b.url === base ? 'selected' : ''}>${esc(b.url)} · ${esc(b.label)}</option>`).join('')}</select>` : `<code>${esc(base)}</code>`}</div>
      ${localOnly ? '<div class="note">⚠ Địa chỉ localhost chỉ mở được trên chính laptop. Nối laptop vào Wi-Fi hoặc hotspot của điện thoại rồi mở lại hộp thoại này.</div>' : ''}
      <div class="qr-grid">${card('🛵 App Shipper', 'Quét bằng camera điện thoại để mở app của shipper sp-01.', link('courier'))}
        ${card('📱 Trang hẹn của khách', pick, link('customer', ui.connOrder ? `&order=${encodeURIComponent(ui.connOrder)}${ui.connTokens[ui.connOrder] ? `&token=${encodeURIComponent(ui.connTokens[ui.connOrder])}` : ''}` : ''))}</div>
      <div class="small muted" style="margin-top:10px">Vai trò khác: ${['hub', 'care'].map((r) => `<a href="${esc(link(r))}" target="_blank" rel="noopener">${MOBILE[r].ic} ${MOBILE[r].label}</a>`).join(' · ')}</div>
      <details style="margin-top:10px"><summary>Điện thoại không mở được?</summary><ul class="small">
        <li>Điện thoại và laptop phải cùng một mạng Wi-Fi, hoặc laptop bắt hotspot của điện thoại.</li>
        <li>Windows: lần đầu chạy server, cho phép Node.js qua tường lửa ở mạng Private.</li>
        <li>Mạng trường chặn kết nối giữa các máy: chạy <code>npx cloudflared tunnel --url http://localhost:3000</code>, đặt biến <code>PUBLIC_URL</code> bằng địa chỉ https nhận được rồi khởi động lại server.</li>
        <li>Thêm vào màn hình chính dạng ứng dụng cần https (cloud hoặc tunnel); qua http trong mạng LAN chỉ tạo được lối tắt.</li></ul></details>
    </div>`;
}

function renderRoles() {
  $('#modalBody').innerHTML = `<div class="od-head"><div class="id">👤 Giao diện điện thoại theo vai trò</div><div class="muted small">Mở trong tab mới, khóa vào một vai trò. Thu hẹp cửa sổ hoặc bật chế độ thiết bị di động (F12) để xem như trên điện thoại.</div></div>
    <div class="od-body"><div class="gate-grid">${Object.entries(MOBILE).map(([r, m]) => `<a class="gate-btn" href="?mode=mobile&role=${r}" target="_blank" rel="noopener"><span class="ic">${m.ic}</span><b>${m.label}</b><span class="small muted">${m.desc}</span></a>`).join('')}</div></div>`;
}

// ================================================================ Đồng bộ thời gian thực (SSE)

let stream = null;
let pullTimer = null;
let bannerTimer = null;

let pollTimer = null;
let silentTimer = null;
let pollRev = null;
const streamQuery = () => {
  const kind = ui.mode === 'mobile' ? 'mobile' : 'desk';
  const r = ui.mode === 'mobile' ? (ui.mrole ?? 'gate') : 'desk';
  return `client=${encodeURIComponent(CLIENT)}&kind=${kind}&role=${r}`;
};

function connectStream() {
  if (ui.poll) { clearTimeout(pollTimer); return poll(); }
  if (!('EventSource' in window)) return startPolling();
  stream?.close();
  stream = new EventSource(`/api/stream?${streamQuery()}`);
  // Server luôn gửi một sự kiện ngay khi mở luồng; im lặng 5 giây nghĩa là proxy đang giữ luồng → hỏi định kỳ
  clearTimeout(silentTimer);
  silentTimer = setTimeout(startPolling, 5000);
  stream.onopen = () => {
    const missed = ui.lost;
    ui.live = true; ui.lost = false;
    renderLive(); renderMobileBar();
    if (missed) pull([]); // mất kết nối một lúc: tải lại toàn bộ để không lỡ thay đổi
  };
  stream.onerror = () => { ui.live = false; ui.lost = true; renderLive(); renderMobileBar(); };
  stream.onmessage = (m) => { clearTimeout(silentTimer); onStream(JSON.parse(m.data)); };
}

function startPolling() {
  stream?.close();
  ui.poll = true;
  poll();
}

/** Hỏi định kỳ 1,5 giây/lần: nhận các thay đổi sau rev đã biết, xử lý y như sự kiện SSE. */
async function poll() {
  clearTimeout(pollTimer);
  try {
    const r = await fetch(`/api/stream?since=${pollRev ?? 0}&${streamQuery()}`, { cache: 'no-store' });
    const b = await r.json();
    const missed = ui.lost;
    ui.live = true; ui.lost = false;
    const evs = pollRev === null ? [] : b.events; // lần hỏi đầu chỉ lấy mốc rev
    pollRev = b.rev;
    if (sameBuild(b.build) === false) return;
    if (missed || JSON.stringify(b.connected) !== JSON.stringify(ui.online)) onStream({ type: 'presence', connected: b.connected });
    for (const ev of evs) onStream(ev);
    renderLive();
    if (missed) pull([]);
    renderMobileBar();
  } catch {
    ui.live = false; ui.lost = true; renderLive(); renderMobileBar();
  }
  pollTimer = setTimeout(poll, 1500);
}

/** Server chạy bản giao diện mới (vừa deploy hoặc khởi động lại) thì tải lại trang để không dùng code cũ. */
function sameBuild(build) {
  if (!build) return true;
  if (ui.build && build !== ui.build) { location.reload(); return false; }
  ui.build = build;
  return true;
}

function onStream(ev) {
  if (sameBuild(ev.build) === false) return;
  ui.online = ev.connected;
  renderLive();
  const selOpen = document.activeElement?.tagName === 'SELECT' && $('#modalBody').contains(document.activeElement);
  if (ui.modal?.kind === 'connect' && !$('#modal').hidden && !selOpen) renderConnect();
  if (ev.type !== 'change' || ev.client === CLIENT || ui.busy) return; // lệnh của chính màn hình này đã tự tải lại
  ui.remote.push(ev);
  clearTimeout(pullTimer);
  pullTimer = setTimeout(() => pull(ui.remote.splice(0)), 80);
}

const editing = () => {
  const a = document.activeElement;
  return !!a && $('#main').contains(a) && (a.tagName === 'SELECT' || a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && !['checkbox', 'radio', 'button'].includes(a.type)));
};

/** Tải lại sau thay đổi từ thiết bị khác; đang gõ dở thì hoãn vẽ lại tới khi rời ô nhập. */
async function pull(evs) {
  const prev = ui.st;
  const r = await api('GET', '/api/state', null, role());
  if (!r.body?.orders) return;
  ui.st = r.body;
  if (ui.tab === 'quanly' && ui.mode !== 'mobile') ui.kpi = (await api('GET', '/api/kpi', null, 'manager')).body;
  if (ui.tab === 'khach' && ui.custOrder && !ui.custResult) await openCustomer(ui.custOrder);
  const old = new Map((prev?.orders ?? []).map((o) => [o.id, o]));
  const changed = ui.st.orders.filter((o) => { const p = old.get(o.id); return !p || p.status !== o.status || p.shiftId !== o.shiftId; });
  if (changed.length) ui.focus = { orders: changed.map((o) => o.id), quiet: true };
  if (editing()) ui.deferRender = true; else render();
  if (prev && evs.length) announce(evs, prev, changed);
}

function announce(evs, prev, changed) {
  if (ui.mode !== 'mobile') {
    const phone = evs.filter((e) => e.from === 'mobile');
    if (!phone.length) return;
    const who = [...new Set(phone.map((e) => OWNER[e.actorRole] ?? e.actorRole))].join(', ');
    toast({ kind: 'info', title: `📱 Từ điện thoại (${who})`, text: changed.slice(0, 4).map((o) => `<div>• <b>${esc(o.id)}</b> → ${esc(STATUS[o.status]?.[0] ?? o.status)}</div>`).join('') });
    return;
  }
  const count = (st, f) => st.orders.filter(f).length;
  if (ui.mrole === 'courier') {
    const sh = courierShift();
    const mine = (o) => o.shiftId === sh.id && ['ASSIGNED', 'OUT_FOR_DELIVERY'].includes(o.status);
    const added = count(ui.st, mine) - count(prev, mine);
    const started = sh.start <= ui.st.now && ui.st.now < sh.end && !(sh.start <= prev.now && prev.now < sh.end);
    if (started) mbanner('🟢 Ca giao đã bắt đầu', `${shiftName(sh)}: ${count(ui.st, mine)} đơn cần giao. Nhận hàng và lên đường!`, 'run');
    else if (added > 0) mbanner('📦 Có đơn mới trong lộ trình', `${added} đơn vừa được xếp vào ${shiftName(sh)}.`);
    else if (evs.some((e) => e.path.endsWith('/route-plan'))) mbanner('🧭 Lộ trình mới', `Điều phối vừa sắp lại thứ tự điểm giao ${shiftName(sh)}.`);
  } else if (ui.mrole === 'customer' && ui.st.mailbox.length > prev.mailbox.length) {
    const m = ui.st.mailbox[ui.st.mailbox.length - 1];
    mbanner('💬 Tin nhắn mới từ L&T Express', m.kind === 'OTP' ? `Mã nhận hàng đơn ${m.orderId}: ${m.otp}` : m.kind === 'LINK' ? 'Bấm vào tin nhắn để chọn lịch giao lại.' : m.text);
  } else if (ui.mrole === 'hub') {
    const n = (st) => count(st, (o) => o.status === 'RETURN_REQUESTED') + st.collects.filter((c) => c.status === 'COLLECTED').length;
    if (n(ui.st) > n(prev)) mbanner('📦 Có kiện mới chờ nhập kho', `${n(ui.st)} kiện đang chờ.`);
  } else if (ui.mrole === 'care') {
    const f = (o) => o.status === 'AWAITING_RESCHEDULE' && o.owner === 'care';
    if (count(ui.st, f) > count(prev, f)) mbanner('🎧 Có khách cần gọi hỗ trợ', `${count(ui.st, f)} đơn cần CSKH liên hệ.`);
  }
}

/** Banner nổi trên điện thoại, kèm rung nhẹ (trình duyệt hỗ trợ). */
function mbanner(title, text = '', tone = '') {
  const el = $('#mbanner');
  el.className = `mbanner ${tone}`;
  el.innerHTML = `<b>${esc(title)}</b>${text ? `<span>${esc(text)}</span>` : ''}`;
  el.hidden = false;
  el.onclick = () => { el.hidden = true; };
  try { navigator.vibrate?.([120, 60, 120]); } catch { /* trình duyệt không cho rung */ }
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => { el.hidden = true; }, 6000);
}

// ================================================================ Popup chi tiết & hành trình đơn

function eventText(e, viewId) {
  const d = e.data ?? {};
  switch (e.transition ?? e.type) {
    case 1: return [`Xếp vào ${shiftName(d.shiftId, true)}${d.kind === 'retry' ? ' (giao lại)' : ''}${d.slotMatch === false ? `, lệch buổi khách muốn (${SLOT_PREF[d.preferredSlot]})` : d.slotMatch ? ', đúng buổi khách hẹn' : ''}`, 'info'];
    case 2: return [`${shiftName(d.shiftId)} đã kín chỗ, đơn vào danh sách chờ xếp lại ca`, 'warn'];
    case 3: return [`Shipper nhận hàng, bắt đầu đi giao lần ${d.no}${d.cost ? ` · tính ${money(d.cost)} vào ngân sách giao lại` : ''}`, 'info'];
    case 4: return [`Giao thành công · xác nhận bằng ${d.pod === 'OTP' ? 'mã OTP khách đọc' : 'ảnh kiện hàng tại cửa (chờ hậu kiểm)'}${d.collectId ? ` · đã thu hồi kiện cũ ${d.collectId}` : ''}`, 'ok'];
    case 5: return [`Giao không thành công lần ${d.no}: ${REASON[d.reasonCode] ?? d.reasonCode}${d.distanceM !== undefined ? ` · vị trí cách địa chỉ ${d.distanceM} m${d.called ? ', đã gọi khách' : ''}` : ''}`, 'err'];
    case 6: return [d.owner === 'care' ? 'Sai địa chỉ: CSKH phụ trách ngay, gọi xác minh và hẹn hộ (khách không tự đặt được)' : `Gửi tin nhắn mời khách chọn lịch giao lại (ngân sách còn ${money(d.left)})`, 'info'];
    case 7: return [`Đã dùng hết ngân sách giao lại (${money(d.spent)} / ${money(d.limit)}), chờ Quản lý quyết định`, 'warn'];
    case 8: return ['Khách từ chối nhận, yêu cầu hoàn hàng về shop', 'err'];
    case 9: return [`${e.actorRole === 'care' ? 'CSKH hẹn hộ khách' : 'Khách tự hẹn'} giao lại vào ${shiftName(d.shiftId, true)}`, 'ok'];
    case 10: return [`Ca khách chọn vừa kín, ghi nhận mong muốn "${SLOT_PREF[d.preferredSlot]}" và chờ điều phối xếp lại`, 'warn'];
    case 11: return ['Khách chưa chọn lịch đúng hạn, chuyển CSKH gọi hỗ trợ', 'warn'];
    case 12: return [d.decision === 'CARE_RETURN' ? `CSKH chuyển hoàn về shop: ${CARE_RETURN[d.reason] ?? d.reason}${d.note ? ` ("${d.note}")` : ''}` : 'Quá hạn mà CSKH vẫn không liên hệ được khách, tự động yêu cầu hoàn về shop', 'err'];
    case 13: return ['Shop yêu cầu giao thêm, Quản lý duyệt 1 lượt (phí lượt này tính shop)', 'ok'];
    case 14: return [d.decision === 'TIMEOUT' ? `Quá hạn duyệt ${d.timeoutH} giờ, tự động chuyển hoàn về shop` : `Quản lý từ chối giao thêm, chuyển hoàn về shop${d.note ? ` ("${d.note}")` : ''}`, 'err'];
    case 15: return [`Hàng hoàn đã nhập kho · phiếu ${d.receiptNo}`, 'ok'];
    case 16: return [`${shiftName(d.shiftId)} đã kết thúc mà shipper chưa nhận hàng, đơn về danh sách chờ xếp lại ca (ưu tiên buổi ${(SLOT_NAME[shiftById(d.shiftId)?.slot] ?? '').toLowerCase()}, không tính là lượt giao)`, 'warn'];
    case 17: return [`${shiftName(d.shiftId)} đã kết thúc mà shipper${d.courierId ? ` ${d.courierId}` : ''} chưa báo kết quả lần giao ${d.no}, chuyển Điều phối đối soát (đơn vẫn đang giao, không tính thêm lượt)`, 'warn'];
    case 18: return [`Điều phối đối soát với shipper${d.courierId ? ` ${d.courierId}` : ''}: hàng chưa tới khách, đã về kho${d.note ? ` ("${d.note}")` : ''}. Hủy lượt giao ${d.no}${d.refunded ? `, hoàn ${money(d.refunded)} vào ngân sách` : ''}; đơn về danh sách chờ xếp lại, khách không mất lượt`, 'warn'];
    case 'ADDRESS_VERIFIED': return [`CSKH gọi khách xác minh ${d.changed ? 'và sửa ' : ''}địa chỉ giao`, 'ok'];
    case 'DELIVERY_DISPUTED': return [`Khách báo có ở nhà nhưng shipper không đến (lượt ${d.no}${d.courierId ? ` của ${d.courierId}` : ''}); đơn được bù 1 lượt giao, lượt giao bị gắn cờ kiểm tra`, 'warn'];
    case 'EXCHANGE_CREATED': return [e.orderId === viewId ? `Shop yêu cầu đổi hàng, tạo đơn đổi ${d.exchangeOrderId}${d.expectedCollectId ? ` · tem thu hồi ${d.expectedCollectId}` : ''}` : `Đơn đổi hàng được tạo từ đơn ${e.orderId}`, 'info'];
    case 'COLLECT_RECEIVED': return [`Kiện hàng cũ ${d.collectId} đã nhập kho · phiếu ${d.receiptNo}`, 'ok'];
    default: return [e.type, 'info'];
  }
}
const actorText = (e) => (e.actorRole === 'system' ? 'Hệ thống tự động' : e.actorRole === 'customer' ? 'Khách hàng' : `${OWNER[e.actorRole] ?? e.actorRole}${e.actorId ? ` · ${e.actorId}` : ''}`);

async function showOrder(id) {
  const r = await api('GET', `/api/orders/${id}/events`, null, role());
  if (!r.body.ok) return errorToast(r);
  ui.modal = { id, events: r.body.events };
  renderModal();
  $('#modal').hidden = false;
}

function renderModal() {
  if (ui.modal.kind === 'connect') return renderConnect();
  if (ui.modal.kind === 'roles') return renderRoles();
  const { id, events } = ui.modal;
  const o = order(id);
  if (!o) return;
  const b = o.budget;
  const used = b.limit ? Math.min(100, (b.spent / b.limit) * 100) : 0;
  const list = ui.tlAsc ? events : events.slice().reverse();
  const latestSeq = events[events.length - 1]?.seq;
  const info = [
    ['Khách hàng', `${esc(o.customer)} · ${esc(o.phone)}`], ['Địa chỉ', esc(o.address)], ['Khu vực', esc(DISTRICT[o.district] ?? o.district)], ['Shop', esc(o.shop)],
    ['Ca giao hiện tại', o.shiftId ? shiftName(o.shiftId, true) : '—'], ['Đang phụ trách', o.owner ? OWNER[o.owner] : '—'],
    ['Hạn xử lý', o.deadline ? `${when(o.deadline)} <span class="small ${dueInfo(o.deadline).cls}">(${dueInfo(o.deadline).txt})</span>` : '—'],
    ['Khung giờ mong muốn', SLOT_PREF[o.preferredSlot] ?? 'Linh hoạt'],
  ];
  $('#modalBody').innerHTML = `<div class="od-head"><div class="id">Đơn ${esc(o.id)}</div>
      <div class="row">${statusPill(o.status)}${o.orderType === 'EXCHANGE' ? `<span class="pill purple">Đơn đổi hàng · cho ${esc(o.parentOrderId)}</span>` : ''}${o.exchangeOrderId ? `<span class="pill purple">Đã có đơn đổi ${esc(o.exchangeOrderId)}</span>` : ''}<span class="muted small">Đã đi giao ${o.attemptCount} lần</span></div></div>
    <div class="od-body">
      <div class="od-info">${info.map(([k, v]) => `<div><div class="k">${k}</div><div class="v">${v}</div></div>`).join('')}</div>
      <div class="od-budget"><div class="row"><b>Ngân sách giao lại</b><span class="spacer"></span><span>${money(b.spent)} / ${money(b.limit)}</span></div><div class="budget"><span class="${used >= 100 ? 'full' : ''}" style="width:${used}%"></span></div>
        <div class="small muted">Lượt giao đầu và 2 lượt giao lại nằm trong cước shop trả; mỗi lượt giao lại L&amp;T tự chịu ${money(ui.st.policy.costPerAttempt)}, shipper không được trả thêm.${b.exceptionApprovedBy ? ' Shop đã yêu cầu giao thêm 1 lượt (Quản lý duyệt, phí tính shop).' : ''}${b.disputed ? ' Khách đã khiếu nại một lượt giao, đơn được bù 1 lượt.' : ''}</div></div>
      <div class="row" style="margin-bottom:10px"><h3 style="margin:0">Hành trình đơn hàng</h3><span class="spacer"></span><button class="btn sm ghost" data-act="tlOrder">${ui.tlAsc ? 'Cũ nhất trước ↑' : 'Mới nhất trước ↓'}</button>${tech(chip(`GET /api/orders/${id}/events`))}</div>
      ${list.length ? `<ol class="timeline">${list.map((e) => {
        const [txt, tone] = eventText(e, id);
        return `<li class="tl ${tone} ${e.seq === latestSeq ? 'latest' : ''}"><span class="dot"></span><div class="when">${when(e.at)}</div><div class="what">${esc(txt)}</div>
          <div class="who">${esc(actorText(e))}${e.fromStatus !== e.toStatus ? ` · chuyển sang <b>${STATUS[e.toStatus]?.[0] ?? e.toStatus}</b>` : ''}</div>
          ${tech(`<div class="row" style="margin-top:4px">${chip(`seq ${e.seq}`, true)}${e.transition ? chip(`#${e.transition}`) : ''}${chip(e.type, true)}${chip(TRANSITION_AS[e.transition ?? e.type] ?? '', true)}${e.orderId !== id ? chip(`đơn ${e.orderId}`, true) : ''}</div><details><summary>Dữ liệu sự kiện (JSON)</summary><pre>${esc(JSON.stringify(e, null, 1))}</pre></details>`)}</li>`;
      }).join('')}</ol>` : '<div class="empty">Đơn chưa có hoạt động nào.</div>'}
    </div>`;
}

// ================================================================ Ngăn kéo "Kịch bản mẫu"

function describeStep(s) {
  const b = s.body ?? {};
  const p = s.path;
  let m;
  if (p === '/api/demo/reset') return 'Đặt lại dữ liệu về 07:00 sáng 15/12';
  if (p === '/api/demo/clock') { const sh = ui.st?.shifts.find((x) => x.start === b.to); return `Tua đồng hồ tới ${when(b.to)}${sh ? `, ${shiftName(sh)} bắt đầu` : ''}`; }
  if (p === '/api/demo/notifier') return b.down ? 'Giả lập cổng SMS mất kết nối' : 'Cổng SMS hoạt động lại, tin nhắn bị kẹt được gửi bù';
  if (p === '/api/mailbox') return 'Khách xem tin nhắn: báo ca, mã OTP, liên kết hẹn';
  if (p === '/api/kpi') return 'Quản lý xem bảng chỉ số vận hành';
  if (p === '/api/admin/policy') {
    const parts = [];
    if (b.policy?.retryBudget !== undefined) parts.push(`hạ ngân sách giao lại còn ${money(b.policy.retryBudget)}`);
    if (b.policy?.eveningRetryReserveRatio !== undefined) parts.push(`đặt mức giữ chỗ Ca Tối cho khách hẹn lại = ${Math.round(b.policy.eveningRetryReserveRatio * 100)}%`);
    for (const [id, n] of Object.entries(b.shifts ?? {})) parts.push(`đổi số shipper ${shiftName(id)} còn ${n} người`);
    return `Quản lý ${parts.join(', ')}`;
  }
  if (p === '/api/receipts') {
    const what = b.kind === 'RETURN' ? `hàng hoàn ${b.orderId}` : `kiện hàng cũ ${b.collectId}`;
    return b.receiptNo ? `Thủ kho nhập ${what} · phiếu ${b.receiptNo}` : `Thủ kho nhập ${what} nhưng bỏ trống mã phiếu nhập kho`;
  }
  if ((m = p.match(/^\/api\/shifts\/([^/]+)\/assignments$/))) return b.orderIds ? `Điều phối xếp ${b.orderIds.length} đơn (${b.orderIds.join(', ')}) vào ${shiftName(m[1])}` : `Điều phối xếp ${b.orderId} vào ${shiftName(m[1])}`;
  if ((m = p.match(/^\/api\/shifts\/([^/]+)\/route-plan$/))) return `Điều phối tối ưu lộ trình ${shiftName(m[1])}`;
  m = p.match(/^\/api\/orders\/([^/]+)\/([\w-]+)$/);
  const id = m?.[1];
  switch (m?.[2]) {
    case 'attempts': return `Shipper ${s.actor} nhận hàng, bắt đầu đi giao ${id} (khách nhận mã OTP)`;
    case 'pod': {
      const col = b.collectId ? ` và quét tem kiện cũ ${b.collectId}` : s.expect?.error === 'ERR_COLLECT_REQUIRED' ? ' nhưng chưa quét kiện cũ thu hồi' : '';
      if (s.otp === 'wrong') return `Shipper nhập sai mã OTP cho ${id}`;
      if (s.otp === 'right') return `Shipper nhập mã OTP khách đọc từ tin nhắn, xác nhận giao ${id}${col}`;
      if (b.photoRef) return `Shipper xác nhận giao ${id} bằng ảnh tại cửa${col}`;
      return `Shipper bấm "Giao thành công" ${id} khi chưa có OTP hay ảnh`;
    }
    case 'failures': {
      const ev = { none: ' nhưng không gửi vị trí', far: ' khi đang đứng ở hub, cách xa nhà khách', nocall: ' khi chưa gọi khách' }[s.evidence] ?? ' kèm vị trí trước cửa, đã gọi khách';
      return `Shipper ${s.actor} báo giao ${id} không thành công: ${REASON[b.reasonCode] ?? b.reasonCode}${ev}`;
    }
    case 'reschedule':
      if (s.method === 'GET') return `Khách bấm liên kết trong tin nhắn, mở trang hẹn giao ${id}`;
      if (s.role === 'care') return `CSKH gọi khách${b.address ? ', sửa địa chỉ' : ''} và hẹn hộ ${id} vào ${b.shiftId ? shiftName(b.shiftId) : `buổi ${SLOT_PREF[b.preferredSlot]}`}`;
      return `${b.dispute ? 'Khách báo "có ở nhà, shipper không đến" và ' : 'Khách '}chọn giao lại ${id} vào ${b.shiftId ? shiftName(b.shiftId) : `buổi ${SLOT_PREF[b.preferredSlot]}`}`;
    case 'reconcile': return `Điều phối đối soát ${id} với shipper: hàng chưa tới khách, đã mang về kho`;
    case 'budget-exceptions': return `Shop yêu cầu giao thêm, Quản lý duyệt 1 lượt cho ${id} (phí tính shop)`;
    case 'return': return s.role === 'care' ? `CSKH chuyển hoàn ${id} về shop: ${CARE_RETURN[b.reason] ?? b.reason ?? 'không ghi lý do'}` : `Quản lý từ chối giao thêm, chuyển hoàn ${id} về shop`;
    case 'events': return `CSKH tra cứu hành trình đơn ${id}`;
    case 'exchanges': return `Shop yêu cầu đổi hàng: điều phối tạo đơn đổi cho ${id}`;
    default: return humanize(s.say);
  }
}

function expectText(s) {
  const e = s.expect ?? {};
  if (e.error) return `Mong đợi: hệ thống từ chối vì ${ERR_SHORT[e.error] ?? e.error}`;
  if (e.result === 'QUEUED') return 'Mong đợi: ca kín, đơn vào danh sách chờ xếp lại (không bị từ chối)';
  if (e.status) return `Mong đợi: ${STATUS[e.status][0]}`;
  return '';
}

function resultText(s, r) {
  const b = r.body;
  if (r.problems.length) return ['bad', `✗ Khác mong đợi: ${humanize(r.problems.join('; '))}`];
  if (s.expect?.error) return ['blocked', `🛡 Hệ thống đã chặn đúng: ${ERR_MSG[b.error.code] ?? ERR_SHORT[b.error.code]}`];
  if (b.summary) return ['', `✓ Đã xếp ${b.summary.ASSIGNED} đơn${b.summary.QUEUED ? `, ${b.summary.QUEUED} đơn vào danh sách chờ xếp lại` : ''}${b.summary.rejected ? `, ${b.summary.rejected} đơn không xếp được` : ''}`];
  if (b.exchangeOrder) return ['', `✓ Đã tạo đơn đổi hàng ${b.exchangeOrder.id}`];
  if (b.order) {
    const ev = (b.events ?? []).map((e) => e.type);
    const extra = [
      ev.includes('ADDRESS_VERIFIED') ? 'địa chỉ đã xác minh' : '',
      ev.includes('DELIVERY_DISPUTED') && b.budget ? `khách khiếu nại, trần chi phí nâng lên ${money(b.budget.limit)}` : '',
      ev.includes('ATTEMPT_CANCELLED_INTERNAL') ? `hủy lượt giao, còn ${b.order.attemptCount} lượt đã tính` : '',
      b.pod ? `xác nhận bằng ${b.pod.method === 'OTP' ? 'OTP' : 'ảnh (hậu kiểm)'}` : '',
    ].filter(Boolean).join(' · ');
    return ['', `✓ ${b.order.id}: ${STATUS[b.order.status][0]}${b.result === 'QUEUED' ? ' (ca vừa kín, vào danh sách chờ)' : ''}${b.collect ? ` · kiện ${b.collect.id} ${COLLECT_STATUS[b.collect.status][0].toLowerCase()}` : ''}${extra ? ` · ${extra}` : ''}`];
  }
  if (b.collect) return ['', `✓ Kiện ${b.collect.id}: ${COLLECT_STATUS[b.collect.status][0]} · phiếu ${b.receipt.receiptNo}`];
  if (b.events && b.orderId) return ['', `✓ Hành trình gồm ${b.events.length} mốc`];
  if (b.slots) return ['', `✓ Khách thấy ${b.shifts.length} ca còn chỗ: ${b.shifts.map((x) => `${shiftName(x.id)} (còn ${x.free})`).join(', ') || 'không có'}${b.canDispute ? ' · có nút khiếu nại "tôi có ở nhà"' : ''}`];
  if (b.fadr) return ['', `✓ Ca vượt tải: ${b.r1Violations} · đơn chờ xếp lại: ${b.overflow.pending} · đúng khung hẹn: ${pct(b.rescheduleSlotMatch.value)} · chi phí giao lại: ${money(b.retryCost.total)}${b.couriers?.some((c) => c.disputed || c.unreported || c.cancelled) ? ` · shipper cần kiểm tra: ${b.couriers.filter((c) => c.disputed || c.unreported || c.cancelled).map((c) => c.courierId).join(', ')}` : ''}`];
  if (b.routes) return ['', `✓ ${b.routes.length} tuyến, ${b.routes.reduce((n, x) => n + x.stops.length, 0)} điểm giao`];
  if (b.mailbox) {
    const by = Object.entries(b.mailbox.reduce((a, m) => ({ ...a, [m.kind]: (a[m.kind] ?? 0) + 1 }), {})).map(([k, n]) => `${n} ${(SMS_KIND[k] ?? k).toLowerCase()}`).join(', ');
    return ['', `✓ Khách đã nhận ${b.mailbox.length} tin nhắn${by ? ` (${by})` : ''}${b.outboxPending ? ' · còn tin đang chờ gửi' : ''}`];
  }
  if (b.notifier) return ['', `✓ Cổng SMS: ${b.notifier.down ? 'đang mất kết nối' : 'bình thường'}`];
  if (b.policyVersion && b.ledgers) return ['', '✓ Định mức mới đã có hiệu lực'];
  if (b.fired) return ['', `✓ Giờ hệ thống: ${when(b.now)}${b.fired.length ? ` · ${b.fired.length} việc tới hạn được xử lý tự động` : ''}`];
  return ['', '✓ Xong'];
}

function scState(sc) {
  const r = ui.run[sc.id];
  if (!r?.results.length) return '';
  if (r.results.some((x) => x.problems.length)) return 'fail';
  return r.results.length === sc.steps.length ? 'pass' : '';
}

function renderDrawer() {
  const dr = $('#drawer');
  dr.hidden = !ui.drawer;
  if (!ui.drawer) return;
  const sc = SCENARIOS.find((x) => x.id === ui.scId);
  const [title, goal] = SC_TEXT[sc.id] ?? [sc.title, sc.goal];
  const run = ui.run[sc.id] ?? { results: [] };
  const done = run.results.length;
  const finished = done >= sc.steps.length;
  const steps = sc.steps.map((s, i) => {
    const r = run.results[i];
    const cls = r ? (r.problems.length ? 'fail' : 'ok') : i === done ? 'next' : '';
    const [rc, rt] = r ? resultText(s, r) : [];
    const ex = expectText(s);
    return `<li class="step ${cls}" id="step-${i}"><span class="n">${r ? (r.problems.length ? '✕' : '✓') : i + 1}</span><div>
      <div class="say">${esc(describeStep(s))}</div>
      <div class="who">${s.tab && s.role ? `${tabLabel(s.tab)}` : 'Mô phỏng'}${ex && !r ? ` · <span class="exp">${esc(ex)}</span>` : ''}</div>
      ${r ? `<div class="res ${rc}">${esc(rt)}</div>` : ''}
      ${tech(`<div class="meta">${s.as ? chip(s.as) : chip('demo', true)}${s.role ? chip(`X-Role: ${s.role}`, true) : ''}${chip(`${s.method} ${s.path}`, true)}${s.expect?.error ? chip(`mong đợi ${s.expect.error}`) : ''}</div><div class="small muted">${esc(s.say)}</div>${r ? `<details><summary>Phản hồi JSON · HTTP ${r.http}</summary><pre>${esc(JSON.stringify(r.body, null, 2).slice(0, 4000))}</pre></details>` : ''}`)}
    </div></li>`;
  }).join('');
  const prevScroll = dr.querySelector('.dr-steps')?.scrollTop ?? 0;
  dr.innerHTML = `<div class="dr-h"><div class="row"><h3>▶ Kịch bản mẫu</h3><button class="btn ghost sm" data-act="toggleDrawer">Đóng ✕</button></div>
      <div class="sc-tabs">${SCENARIOS.map((x) => `<button class="sc-tab ${x.id === sc.id ? 'on' : ''} ${scState(x)}" data-act="pickSc" data-id="${esc(x.id)}" title="${esc(SC_TEXT[x.id]?.[0] ?? x.title)}" ${ui.busy ? 'disabled' : ''}>${x.id}</button>`).join('')}</div></div>
    <div class="dr-intro"><b>${esc(title)}</b><p>${esc(goal)}</p>${tech(`<div class="meta row" style="margin-top:6px">${sc.reqs.map((x) => chip(x)).join('')}${chip(`phạm vi ${sc.scope}`, true)}</div><div class="small muted" style="margin-top:4px">${esc(sc.title)}: ${esc(sc.goal)}</div>`)}</div>
    <div class="dr-ctl">
      <button class="btn primary sm" data-act="nextStep" ${ui.busy || finished ? 'disabled' : ''}>Bước tiếp ▸</button>
      ${ui.busy ? '<button class="btn danger sm" data-act="stopRun">■ Dừng</button>' : `<button class="btn ok sm" data-act="runAll" ${finished ? 'disabled' : ''}>⏵ Chạy tự động</button>`}
      <button class="btn ghost sm" data-act="restartSc" ${ui.busy ? 'disabled' : ''}>↺ Làm lại</button>
      <span class="spacer"></span><span class="small muted">${done}/${sc.steps.length} bước</span></div>
    <div class="progress"><span style="width:${(done / sc.steps.length) * 100}%"></span></div>
    <ol class="dr-steps">${steps}</ol>
    <div class="dr-foot">${finished && !run.results.some((x) => x.problems.length) ? '<b style="color:var(--ok)">✓ Kịch bản chạy đúng như mong đợi.</b> ' : ''}Mỗi bước là một thao tác thật trên hệ thống; màn hình bên trái tự chuyển tới vai trò liên quan.
      <div style="margin-top:6px"><button class="link" data-act="runEvery" ${ui.busy ? 'disabled' : ''}>Kiểm tra nhanh cả ${SCENARIOS.length} kịch bản</button></div></div>`;
  const list = dr.querySelector('.dr-steps');
  list.scrollTop = prevScroll;
  dr.querySelector('.step.next, .step.fail')?.scrollIntoView({ block: 'nearest' });
}

/** Sau mỗi bước: chuyển màn hình bên trái sang đúng vai trò và làm nổi bật đơn/ca vừa thay đổi. */
async function showStep(s, r) {
  const b = r.body ?? {};
  const p = s.path;
  const oid = p.match(/^\/api\/orders\/([^/]+)\//)?.[1];
  const sid = p.match(/^\/api\/shifts\/([^/]+)\//)?.[1];
  if (p === '/api/demo/reset') resetLocal();
  if (p === '/api/demo/clock') { const c = $('#simClock'); c.classList.remove('tick'); void c.offsetWidth; c.classList.add('tick'); }
  const tab = s.tab;
  if (tab) ui.tab = tab;
  const focus = { orders: [oid, s.body?.orderId, ...(s.body?.orderIds ?? []), b.exchangeOrder?.id].filter(Boolean), shifts: sid ? [sid] : [], collects: s.body?.collectId ? [s.body.collectId] : [], sel: [] };
  if (tab === 'shipper') {
    const sh = b.order?.shiftId ?? b.events?.[0]?.data?.shiftId;
    if (sh) { ui.shipperShift = sh; ui.shipperAuto = false; }
  }
  if (tab === 'khach' && oid) {
    ui.custOrder = oid;
    if (s.method === 'GET') { ui.custOptions = b.ok ? { ...b, loadedAt: b.now } : null; ui.custError = b.ok ? null : b.error?.code; ui.custResult = null; }
    else if (b.ok) ui.custResult = b;
  }
  if (p === '/api/mailbox') focus.sel.push('#smsList');
  if (p === '/api/kpi') focus.sel.push('#kpiTiles');
  if (p === '/api/admin/policy') { focus.sel.push('#policyCard'); for (const k of Object.keys(ui.inputs)) if (k.startsWith('pol-') || k.startsWith('cc-')) delete ui.inputs[k]; }
  if (tab === 'shipper' && b.order) ui.panel[b.order.id] = undefined;
  ui.focus = focus;
  syncUrl();
  await refresh();
  if (p.endsWith('/events') && oid && !ui.fast) await showOrder(oid);
}

async function runNext(sc) {
  const run = (ui.run[sc.id] ??= { results: [], vars: newVars() });
  run.vars ??= newVars();
  const i = run.results.length;
  if (i >= sc.steps.length) return null;
  $('#modal').hidden = true;
  ui.modal = null;
  const r = await runStep(sc.steps[i], { vars: run.vars });
  Object.assign(ui.custToken, run.vars.token);
  run.results.push(r);
  await showStep(sc.steps[i], r);
  return r;
}

async function runToEnd(sc, delay) {
  for (;;) {
    if (ui.stopReq) return false;
    const r = await runNext(sc);
    if (!r || r.problems.length) return !r;
    if (delay) await new Promise((res) => setTimeout(res, delay));
  }
}

function resetLocal() {
  ui.picked.clear(); ui.pod = {}; ui.panel = {}; ui.careOptions = {}; ui.inputs = {};
  ui.custOrder = null; ui.custOptions = null; ui.custResult = null; ui.custError = null; ui.custToken = {}; ui.custDispute = false; ui.shipperAuto = true; ui.filter = 'all';
}

// ================================================================ hành động

const val = (id) => document.getElementById(id)?.value?.trim() ?? '';
const kindTone = (st) => (['AWAITING_DECISION', 'RETURN_REQUESTED', 'PENDING_REASSIGN'].includes(st) ? 'warn' : 'ok');

function clockToast(b, extra = '') {
  const sh = ui.st.shifts.find((s) => s.start === b.now);
  const lines = (b.fired ?? []).map((e) => {
    const [txt] = eventText(e, e.orderId);
    return `<div>• <b>${esc(e.orderId)}</b>: ${esc(txt)}</div>`;
  });
  const actions = [];
  for (const e of b.fired ?? []) {
    const tab = e.toStatus === 'RETURN_REQUESTED' ? 'kho' : e.transition === 16 || e.transition === 17 ? 'dieuphoi' : 'cskh';
    if (!actions.some((a) => a.tab === tab)) actions.push({ tab, focus: { orders: b.fired.map((x) => x.orderId) } });
  }
  return { kind: lines.length ? 'warn' : 'info', title: `Giờ hệ thống: ${when(b.now)}${sh ? ` · ${shiftName(sh)} bắt đầu` : ''}${extra}`, text: lines.length ? `Việc tới hạn được xử lý tự động:${lines.join('')}` : '', actions };
}

const ACTIONS = {
  tab: async (b) => { ui.tab = b.dataset.tab; syncUrl(); await refresh(); window.scrollTo({ top: 0 }); },
  order: (b) => showOrder(b.dataset.id),
  closeModal: () => { $('#modal').hidden = true; ui.modal = null; },
  tlOrder: () => { ui.tlAsc = !ui.tlAsc; renderModal(); },
  toggleDrawer: () => { ui.drawer = !ui.drawer; render(); },

  // Nhiều thiết bị
  connect: () => openConnect(),
  roles: () => { ui.modal = { kind: 'roles' }; renderRoles(); $('#modal').hidden = false; },
  pickRole: (b) => setMobileRole(b.dataset.role || null),
  toDesk: () => { location.href = '?mode=desk&tab=dieuphoi'; },
  routeFilter: (b) => { ui.routeFilter = b.dataset.f; render(); },
  courierPane: (b) => { ui.courierPane = b.dataset.p; render(); window.scrollTo({ top: 0 }); },

  reset: async () => { resetLocal(); ui.run = {}; await act('POST', '/api/demo/reset', {}, 'manager', () => ({ kind: 'ok', title: 'Đã đặt lại dữ liệu về 07:00 sáng 15/12' })); },
  clockAdd: (b) => act('POST', '/api/demo/clock', { advanceH: Number(b.dataset.h) }, 'manager', (r) => clockToast(r)),
  clockNextShift: () => {
    const nx = nextShift();
    return nx ? act('POST', '/api/demo/clock', { to: nx.start }, 'manager', (r) => clockToast(r)) : null;
  },
  startShift: (b) => { const sh = shiftById(b.dataset.id); return act('POST', '/api/demo/clock', { to: sh.start }, 'manager', (r) => clockToast(r)); },
  toggleNotifier: async () => {
    const before = ui.st.mailbox.length;
    const down = !ui.st.notifier.down;
    await act('POST', '/api/demo/notifier', { down }, 'manager', () => null);
    const sent = ui.st.mailbox.length - before;
    toast(down ? { kind: 'warn', title: 'Cổng SMS đang mất kết nối', text: 'Thao tác vẫn chạy bình thường; tin nhắn cho khách được giữ lại và tự gửi khi cổng hoạt động lại.' }
      : { kind: 'ok', title: 'Cổng SMS hoạt động lại', text: sent ? `Đã gửi bù ${sent} tin nhắn cho khách.` : 'Không có tin nhắn nào bị kẹt.', actions: sent ? [{ tab: 'khach', focus: { sel: ['#smsList'] } }] : [] });
  },

  // Điều phối
  filter: (b) => { ui.filter = b.dataset.f; render(); },
  assign: (b) => {
    const id = b.dataset.id;
    const shiftId = val(`sel-${id}`);
    return act('POST', `/api/shifts/${shiftId}/assignments`, { orderId: id }, 'dispatcher', (r) => (r.result === 'QUEUED'
      ? { kind: 'warn', title: `${shiftName(shiftId)} đã kín chỗ`, text: `${esc(id)} được chuyển vào danh sách chờ xếp lại, hạn xử lý ${when(r.order.deadline)}.`, focus: { orders: [id] } }
      : { kind: 'ok', title: `Đã xếp ${id} vào ${shiftName(shiftId)}`, focus: { shifts: [shiftId] }, actions: [{ tab: 'shipper', shift: shiftId, focus: { orders: [id] }, label: 'Xem trên app Shipper →' }] }));
  },
  assignBatch: () => {
    const ids = [...ui.picked];
    const shiftId = val('batchShift');
    return act('POST', `/api/shifts/${shiftId}/assignments`, { orderIds: ids }, 'dispatcher', (r) => {
      ui.picked.clear();
      const s = r.summary;
      const rej = r.results.filter((x) => x.error).map((x) => `${x.orderId}: ${ERR_SHORT[x.error.code] ?? humanize(x.error.message)}`);
      return { kind: s.QUEUED || s.rejected ? 'warn' : 'ok', title: `Đã xếp ${s.ASSIGNED}/${ids.length} đơn vào ${shiftName(shiftId)}`, text: [s.QUEUED ? `${s.QUEUED} đơn chuyển vào danh sách chờ xếp lại vì ca kín chỗ.` : '', rej.length ? `Không xếp được: ${esc(rej.join('; '))}` : ''].filter(Boolean).join('<br>'), focus: { shifts: [shiftId], orders: ids } };
    });
  },
  routePlan: (b) => act('POST', `/api/shifts/${b.dataset.id}/route-plan`, {}, 'dispatcher', (r) => ({ kind: 'ok', title: `Đã tối ưu lộ trình ${shiftName(b.dataset.id)}`, text: `${r.routes.length} tuyến · ${r.stops} điểm giao · ${r.routes.map((x) => `${DISTRICT[x.district] ?? x.district} ${String(x.distanceKm).replace('.', ',')} km`).join(', ')}`, focus: { shifts: [b.dataset.id] } })),
  exchange: (b) => act('POST', `/api/orders/${b.dataset.id}/exchanges`, {}, 'dispatcher', (r) => { ui.filter = 'all'; return { kind: 'ok', title: `Đã tạo đơn đổi hàng ${r.exchangeOrder.id}`, text: `Đổi cho đơn ${esc(b.dataset.id)}. In tem thu hồi ${esc(r.exchangeOrder.expectedCollectId)} kèm phiếu xuất; shipper dán tem lên kiện cũ và quét khi giao.`, focus: { orders: [r.exchangeOrder.id] } }; }),
  reconcile: (b) => act('POST', `/api/orders/${b.dataset.id}/reconcile`, { outcome: 'NOT_REACHED', note: 'Đối soát hết ca: hàng chưa tới khách, đã về kho' }, 'dispatcher', (r) => ({ kind: 'warn', title: `${r.order.id} đã về danh sách chờ xếp lại`, text: `Lượt giao bị hủy, khách không mất lượt${r.events[0].data.refunded ? `; hoàn ${money(r.events[0].data.refunded)} vào ngân sách giao lại` : ''}. Xếp đơn vào ca mới trước ${when(r.order.deadline)}.`, focus: { orders: [r.order.id] } })),

  // Shipper
  pickShift: (b) => { ui.shipperShift = b.dataset.id; ui.shipperAuto = false; render(); },
  attempt: (b) => act('POST', `/api/orders/${b.dataset.id}/attempts`, {}, 'courier', (r) => ({ kind: 'ok', title: `Đã nhận hàng, bắt đầu giao ${r.order.id}`, text: `Khách vừa nhận mã OTP qua tin nhắn.${r.order.attemptCount > 1 ? ` Lượt giao lại thứ ${r.order.attemptCount - 1}: L&T tính ${money(r.events[0].data.cost)} vào ngân sách giao lại.` : ''}`, focus: { orders: [r.order.id] } })),
  otpResend: (b) => {
    const id = b.dataset.id;
    if (ui.pod[id]) ui.pod[id].otp = '';
    return act('POST', `/api/orders/${id}/attempts`, { resendOtp: true }, 'courier', () => ({ kind: 'ok', title: `Đã gửi mã OTP mới cho khách đơn ${id}`, text: 'Mã gửi trước đó hết hiệu lực. Nhờ khách đọc mã trong tin nhắn mới nhất.' }));
  },
  panel: (b) => { ui.panel[b.dataset.id] = ui.panel[b.dataset.id] === b.dataset.p ? undefined : b.dataset.p; render(); },
  podMethod: (b) => { ui.pod[b.dataset.id].method = b.dataset.m; render(); },
  photoTake: (b) => { ui.pod[b.dataset.id].photo = `anh-cua-${b.dataset.id}-${hm(ui.st.now).replace(':', '')}.jpg`; render(); },
  photoClear: (b) => { ui.pod[b.dataset.id].photo = null; render(); },
  collectScan: (b) => { ui.pod[b.dataset.id].collect = b.dataset.code; render(); },
  collectClear: (b) => { ui.pod[b.dataset.id].collect = null; render(); },
  failReason: (b) => { ui.pod[b.dataset.id].reason = b.dataset.rc; render(); },
  failLocate: (b) => { const o = order(b.dataset.id); ui.pod[b.dataset.id].loc = { lat: Math.round((o.lat + 0.0003) * 1e6) / 1e6, lng: o.lng }; render(); },
  failCall: (b) => { ui.pod[b.dataset.id].calledAt = ui.st.now; render(); },
  podSubmit: (b) => {
    const id = b.dataset.id;
    const p = ui.pod[id];
    const o = order(id);
    const body = { otpCode: p.method === 'otp' || o.orderType === 'EXCHANGE' ? p.otp.trim() : '', photoRef: p.method === 'photo' && o.orderType !== 'EXCHANGE' ? (p.photo ?? '') : '' };
    if (o.orderType === 'EXCHANGE' && p.collect) body.collectId = p.collect;
    return act('POST', `/api/orders/${id}/pod`, body, 'courier', (r) => {
      delete ui.pod[id]; delete ui.panel[id];
      return r.collect
        ? { kind: 'ok', title: `Giao thành công ${id} ✓`, text: `Đã thu hồi kiện cũ ${esc(r.collect.id)}, chờ Thủ kho nhập kho.`, actions: [{ tab: 'kho', focus: { collects: [r.collect.id] } }] }
        : { kind: 'ok', title: `Giao thành công ${id} ✓`, text: r.pod.method === 'OTP' ? 'Xác nhận bằng mã OTP của khách.' : 'Xác nhận bằng ảnh kiện hàng tại cửa; đơn được đưa vào danh sách hậu kiểm.' };
    });
  },
  failSubmit: (b) => {
    const id = b.dataset.id;
    const p = ui.pod[id];
    const rc = p.reason;
    const evidence = p.loc ? { ...p.loc, ...(p.calledAt ? { calledAt: p.calledAt } : {}) } : undefined;
    return act('POST', `/api/orders/${id}/failures`, { reasonCode: rc, evidence }, 'courier', (r) => {
      delete ui.pod[id]; delete ui.panel[id];
      const o = r.order;
      const smsHeld = r.outboxPending > 0;
      const text = o.status === 'AWAITING_DECISION' ? `Đơn đã dùng hết ngân sách giao lại (${money(o.retrySpent)}). Cần Quản lý quyết định giao thêm hay chuyển hoàn.`
        : o.status === 'RETURN_REQUESTED' ? 'Đơn chuyển hoàn về kho, Thủ kho sẽ nhận lại hàng.'
          : o.owner === 'care' ? 'Đã chuyển CSKH gọi xác minh địa chỉ và hẹn lại với khách.'
            : smsHeld ? 'Cổng SMS đang mất kết nối: tin nhắn hẹn lại được giữ và sẽ tự gửi khi cổng hoạt động lại.' : 'Hệ thống đã nhắn tin mời khách chọn lịch giao lại.';
      return { kind: kindTone(o.status), title: `Đã ghi nhận giao không thành công ${id} (${ruleOf(rc)?.label ?? REASON[rc] ?? rc})`, text, actions: followUp(o) };
    });
  },

  // Khách nhận
  custOpen: async (b) => { await openCustomer(b.dataset.id, b.dataset.token || null); ui.tab = 'khach'; syncUrl(); await refresh(); },
  custReload: async () => { await openCustomer(ui.custOrder); render(); },
  custClose: () => { ui.custOrder = null; ui.custResult = null; ui.custOptions = null; syncUrl(); render(); },
  custBook: (b) => custSubmit({ shiftId: b.dataset.shift }),
  custSlot: (b) => custSubmit({ preferredSlot: b.dataset.slot }),

  // CSKH
  careLoad: async (b) => { const r = await api('GET', `/api/orders/${b.dataset.id}/reschedule`, null, 'care'); if (r.body.ok) ui.careOptions[b.dataset.id] = r.body; else errorToast(r); render(); },
  careReturn: (b) => {
    const id = b.dataset.id;
    const reason = val(`ret-${id}`);
    return act('POST', `/api/orders/${id}/return`, { reason, note: CARE_RETURN[reason] }, 'care', (r) => { delete ui.careOptions[id]; return { kind: 'warn', title: `CSKH đã chuyển hoàn ${r.order.id} về shop`, text: `Lý do: ${esc(CARE_RETURN[reason] ?? reason)}. Phí hoàn tính cho shop; Thủ kho sẽ nhận lại hàng.`, actions: followUp(r.order) }; });
  },
  careCancel: (b) => { delete ui.careOptions[b.dataset.id]; render(); },
  careBook: (b) => careSubmit(b.dataset.id, { shiftId: b.dataset.shift }),
  careSlot: (b) => careSubmit(b.dataset.id, { preferredSlot: b.dataset.slot }),

  // Thủ kho
  receiptReturn: (b) => act('POST', '/api/receipts', { kind: 'RETURN', orderId: b.dataset.id, receiptNo: val(`rcpt-${b.dataset.id}`) }, 'hub', (r) => { delete ui.inputs[`rcpt-${b.dataset.id}`]; return { kind: 'ok', title: `Đã nhập kho hàng hoàn ${r.order.id}`, text: `Phiếu nhập kho ${esc(r.receipt.receiptNo)}.` }; }),
  receiptCollect: (b) => act('POST', '/api/receipts', { kind: 'COLLECT', collectId: b.dataset.id, receiptNo: val(`rcpt-${b.dataset.id}`) }, 'hub', (r) => { delete ui.inputs[`rcpt-${b.dataset.id}`]; return { kind: 'ok', title: `Đã nhập kho kiện hàng cũ ${r.collect.id}`, text: `Phiếu nhập kho ${esc(r.receipt.receiptNo)}.` }; }),

  // Quản lý
  approve: (b) => act('POST', `/api/orders/${b.dataset.id}/budget-exceptions`, {}, 'manager', (r) => ({ kind: 'ok', title: `Đã duyệt giao thêm 1 lượt cho ${r.order.id} (phí tính shop)`, text: r.order.owner === 'care' ? 'CSKH sẽ liên hệ khách để hẹn lại.' : 'Khách sẽ nhận tin nhắn mời chọn lịch giao lại.', actions: followUp(r.order) })),
  reject: (b) => act('POST', `/api/orders/${b.dataset.id}/return`, { note: 'Quản lý không duyệt giao thêm' }, 'manager', (r) => ({ kind: 'warn', title: `Đã chuyển hoàn ${r.order.id} về shop`, text: 'Thủ kho sẽ nhận lại hàng và lập phiếu nhập kho.', actions: followUp(r.order) })),
  discardPolicy: () => { for (const k of Object.keys(ui.inputs)) if (k.startsWith('pol-') || k.startsWith('cc-')) delete ui.inputs[k]; render(); },
  savePolicy: () => {
    const policy = {};
    const empty = [];
    const num = (id, label) => { const t = val(id); if (t === '' || !Number.isFinite(Number(t))) { empty.push(label); return NaN; } return Number(t); };
    for (const [k, label] of POLICY_FIELDS) {
      const raw = num(`pol-${k}`, label);
      const v = k === 'eveningRetryReserveRatio' ? Math.round(raw) / 100 : raw;
      if (!Number.isNaN(v) && v !== ui.st.policy[k]) policy[k] = v;
    }
    const shifts = {};
    for (const s of ui.st.shifts) { const v = num(`cc-${s.id}`, `Số shipper ${shiftName(s.id)}`); if (!Number.isNaN(v) && v !== s.courierCount) shifts[s.id] = v; }
    if (empty.length) return toast({ kind: 'err', title: 'Có ô để trống hoặc không phải số', text: `Nhập số hợp lệ cho: ${esc(empty.join(', '))}. Chưa lưu gì.` });
    if (!Object.keys(policy).length && !Object.keys(shifts).length) return toast({ kind: 'info', title: 'Không có thay đổi nào để lưu.' });
    return act('POST', '/api/admin/policy', { policy, shifts }, 'manager', () => {
      for (const k of Object.keys(ui.inputs)) if (k.startsWith('pol-') || k.startsWith('cc-')) delete ui.inputs[k];
      return { kind: 'ok', title: 'Đã lưu định mức mới', text: 'Áp dụng ngay cho các lượt xếp ca và đánh giá giao lại tiếp theo.', focus: { sel: ['#policyCard'] } };
    });
  },

  // Ngăn kéo kịch bản
  pickSc: (b) => { ui.scId = b.dataset.id; render(); },
  nextStep: async () => { ui.busy = true; render(); try { await runNext(SCENARIOS.find((x) => x.id === ui.scId)); } finally { ui.busy = false; render(); } },
  runAll: async () => { ui.busy = true; ui.stopReq = false; render(); try { await runToEnd(SCENARIOS.find((x) => x.id === ui.scId), 1100); } finally { ui.busy = false; ui.stopReq = false; render(); } },
  stopRun: () => { ui.stopReq = true; },
  restartSc: () => { ui.run[ui.scId] = { results: [], vars: newVars() }; render(); },
  runEvery: async () => {
    ui.busy = true; ui.fast = true; ui.stopReq = false;
    try {
      for (const sc of SCENARIOS) { ui.scId = sc.id; ui.run[sc.id] = { results: [], vars: newVars() }; await runToEnd(sc, 0); if (ui.stopReq) break; }
      const bad = SCENARIOS.filter((sc) => ui.run[sc.id]?.results.some((r) => r.problems.length));
      toast(bad.length ? { kind: 'err', title: `Có kịch bản chạy khác mong đợi: ${bad.map((x) => x.id).join(', ')}` } : { kind: 'ok', title: `Cả ${SCENARIOS.length} kịch bản chạy đúng như mong đợi` });
    } finally { ui.busy = false; ui.fast = false; render(); }
  },
};

async function custSubmit(body) {
  const id = ui.custOrder;
  const tk = linkToken(id);
  const dispute = ui.custDispute || ui.custOptions?.disputeOnly; // đơn đã hết lượt: đặt lại chính là khiếu nại
  const r = await api('POST', `/api/orders/${id}/reschedule`, { ...body, ...(tk ? { token: tk } : {}), ...(dispute ? { dispute: true } : {}) }, 'customer');
  if (r.body.ok) {
    ui.custResult = r.body;
    const o = r.body.order;
    if (ui.mode !== 'mobile') toast(r.body.result === 'BOOKED' // trên điện thoại khách, màn xác nhận đã đủ, không cần lời nhắn cho nhân viên
      ? { kind: 'ok', title: `Khách đã hẹn giao lại ${id} vào ${shiftName(o.shiftId)}`, actions: [{ tab: 'shipper', shift: o.shiftId, focus: { orders: [id] }, label: 'Xem trên app Shipper →' }] }
      : { kind: 'warn', title: `Ca vừa kín: ${id} vào danh sách chờ xếp lại`, text: `Khách muốn nhận ${SLOT_PREF[o.preferredSlot].toLowerCase()}; điều phối cần xếp trước ${when(o.deadline)}.`, actions: followUp(o) });
  } else {
    errorToast(r);
  }
  await refresh();
}

async function careSubmit(id, body) {
  const o = order(id);
  if (o?.addressCheck === 'PENDING') {
    const address = val(`addr-${id}`);
    const district = val(`dist-${id}`);
    const moved = address !== o.address || district !== o.district;
    // Bản demo không có dịch vụ bản đồ: đổi quận thì lấy tâm quận mới, chỉ sửa số nhà thì dịch nhẹ tọa độ cũ
    const c = district !== o.district ? ui.st.districts?.[district] : null;
    const at = c ? { lat: c.lat, lng: c.lng } : { lat: Math.round((o.lat + (moved ? 0.0002 : 0)) * 1e6) / 1e6, lng: o.lng };
    body = { ...body, address: { address, district, ...at } };
  }
  delete ui.careOptions[id];
  return act('POST', `/api/orders/${id}/reschedule`, body, 'care', (r) => (r.result === 'BOOKED'
    ? { kind: 'ok', title: `Đã hẹn hộ khách: ${id} giao vào ${shiftName(r.order.shiftId)}` }
    : { kind: 'warn', title: `Ca vừa kín: ${id} vào danh sách chờ xếp lại`, text: `Ưu tiên ${SLOT_PREF[r.order.preferredSlot].toLowerCase()}, hạn ${when(r.order.deadline)}.`, actions: followUp(r.order) }));
}

// ================================================================ sự kiện DOM

document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled || b.tagName === 'INPUT' || b.tagName === 'SELECT') return;
  try { await ACTIONS[b.dataset.act]?.(b); } catch (err) { console.error(err); toast({ kind: 'err', title: 'Có lỗi khi xử lý thao tác', text: esc(err.message) }); }
});
document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.dataset.pick) { if (t.checked) ui.picked.add(t.dataset.pick); else ui.picked.delete(t.dataset.pick); render(); }
  else if (t.dataset.dispute) { ui.custDispute = t.checked; }
  else if (t.dataset.pickAll) {
    for (const el of document.querySelectorAll('[data-pick]')) { if (t.checked) ui.picked.add(el.dataset.pick); else ui.picked.delete(el.dataset.pick); }
    render();
  } else if (t.id === 'techToggle') { ui.tech = t.checked; localStorage.setItem('lt-tech', ui.tech ? '1' : '0'); render(); }
  else if (t.id === 'connBase') { ui.connBase = t.value; t.blur(); renderConnect(); }
  else if (t.id === 'connOrder') { ui.connOrder = t.value; t.blur(); renderConnect(); }
  else if (t.dataset.keep) ui.inputs[t.id] = t.value;
});
// Thay đổi từ thiết bị khác tới lúc đang gõ: vẽ lại sau khi rời ô nhập (chờ một nhịp để không nuốt cú bấm nút)
document.addEventListener('focusout', () => setTimeout(() => { if (ui.deferRender && !editing()) render(); }, 350));
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.dataset.otp) ui.pod[t.dataset.otp].otp = t.value;
  else if (t.dataset.keep) ui.inputs[t.id] = t.value;
});
$('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal') { $('#modal').hidden = true; ui.modal = null; } });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#modal').hidden) { $('#modal').hidden = true; ui.modal = null; } });
window.addEventListener('resize', layoutVars);

// ================================================================ khởi động
// ?tab=khach&order=DH-007&token=… mở thẳng trang hẹn (liên kết trong tin nhắn); ?tab=kichban mở ngăn kéo kịch bản.
// ?mode=mobile&role=courier|customer|hub|care mở giao diện điện thoại (mã QR); màn hình hẹp không tham số cũng vào chế độ này.

const q = new URLSearchParams(location.search);
const narrow = matchMedia('(max-width: 767px)').matches;
if (q.get('mode') === 'mobile' || (!q.get('mode') && narrow && (!q.get('tab') || q.get('order')))) ui.mode = 'mobile';
if (ui.mode === 'mobile') {
  const r = q.get('role') ?? (q.get('order') ? 'customer' : null);
  if (MOBILE[r]) { ui.mrole = r; ui.tab = MOBILE[r].tab; }
} else {
  if (TABS.some((t) => t.id === q.get('tab'))) ui.tab = q.get('tab');
  if (q.get('tab') === 'kichban') ui.drawer = true;
}
if (q.get('order') && (ui.mode !== 'mobile' || ui.mrole === 'customer')) { ui.tab = 'khach'; await openCustomer(q.get('order'), q.get('token')); }
await refresh();
if (ui.mode === 'mobile') syncUrl();
if (q.get('live') !== '0') connectStream(); // ?live=0: ảnh chụp tự động (tools/shoot-demo.mjs) không cần đồng bộ
