// Kịch bản kiểm chứng S1–S6 (glossary mục 7) viết dưới dạng DỮ LIỆU: mỗi bước là một lời gọi HTTP kèm kết quả mong đợi.
// Cùng một file được giao diện web (nút "Chạy từng bước" / "Chạy hết") và test API (test/api.test.js) dùng,
// nên điều trình diễn trên màn hình chính là điều đã được kiểm tự động.
//
// Một số giá trị chỉ có lúc chạy: mã OTP và token liên kết hẹn nằm trong tin nhắn khách nhận (bước "đọc tin nhắn"
// lưu lại vào `vars`), giờ gọi khách là giờ hệ thống lúc đó. Bước nào cần thì có hàm `fill(vars)` bổ sung thân request
// hoặc `query(vars)` bổ sung tham số đường dẫn; `body` tĩnh dùng để mô tả bước trên giao diện.

const D15 = '2026-12-15';
const D16 = '2026-12-16';
const D17 = '2026-12-17';
export const SEED_TIME = `${D15}T07:00`;

/** Tọa độ địa chỉ của các đơn dùng trong kịch bản (lấy từ data/seed.json), để shipper gửi vị trí khi báo thất bại (GD-26). */
const AT = {
  'DH-001': [21.0160, 105.8140], 'DH-002': [21.0125, 105.8200], 'DH-003': [21.0050, 105.8500],
  'DH-007': [21.0190, 105.8350], 'DH-011': [21.0140, 105.8290], 'DH-012': [21.0070, 105.8470],
};
const HUB = [21.0122, 105.8240];
const near = (id) => ({ lat: AT[id][0] + 0.0004, lng: AT[id][1] }); // cách địa chỉ khoảng 45 m

/** Giá trị chỉ biết lúc chạy, dùng chung cho các bước của một lượt chạy kịch bản. */
export const newVars = () => ({ now: SEED_TIME, otp: {}, token: {} });

/** Đọc hộp tin của khách: giữ OTP và token liên kết hẹn mới nhất của từng đơn. */
function saveSms(b, v) {
  for (const m of b.mailbox ?? []) {
    if (m.kind === 'OTP') v.otp[m.orderId] = m.otp;
    if (m.kind === 'LINK') v.token[m.orderId] = new URL(m.link, 'http://x').searchParams.get('token');
  }
}
const wrongOtp = (code) => (code === '0000' ? '1111' : '0000');

// ---------------------------------------------------------------- bước dựng sẵn

const step = (o) => o;
const demo = { role: 'manager', actor: 'ql-01' };
const reset = () => step({ ...demo, say: 'Đặt lại dữ liệu demo về seed (07:00 ngày 15/12)', method: 'POST', path: '/api/demo/reset' });
const clock = (to, say) => step({ ...demo, say: say ?? `Tua đồng hồ tới ${to.replace('T', ' ')}`, method: 'POST', path: '/api/demo/clock', body: { to }, expect: { check: (b) => b.now === to || `đồng hồ ${b.now}` } });
const assign = (shiftId, orderId, expect, say) => step({ as: 'AS-01', role: 'dispatcher', actor: 'dp-01', tab: 'dieuphoi', say: say ?? `Điều phối gán ${orderId} vào ${shiftId}`, method: 'POST', path: `/api/shifts/${shiftId}/assignments`, body: { orderId }, expect });
const assignMany = (shiftId, orderIds, expect, say) => step({ as: 'AS-01', role: 'dispatcher', actor: 'dp-01', tab: 'dieuphoi', say: say ?? `Điều phối gán lô ${orderIds.join(', ')} vào ${shiftId}`, method: 'POST', path: `/api/shifts/${shiftId}/assignments`, body: { orderIds }, expect });
const routePlan = (shiftId, expect) => step({ as: 'AS-12', role: 'dispatcher', actor: 'dp-01', tab: 'dieuphoi', say: `Điều phối sắp tuyến ca ${shiftId}`, method: 'POST', path: `/api/shifts/${shiftId}/route-plan`, expect });
const attempt = (id, expect, actor = 'sp-01') => step({ as: 'AS-02', role: 'courier', actor, tab: 'shipper', say: `Shipper ${actor} nhận hàng, bắt đầu giao ${id} (hệ thống gửi OTP cho khách)`, method: 'POST', path: `/api/orders/${id}/attempts`, expect: { status: 'OUT_FOR_DELIVERY', ...expect } });
/** `otp`: 'right' = mã khách đọc từ tin nhắn, 'wrong' = mã sai, undefined = không nhập OTP. */
const pod = (id, { otp, ...body }, expect, say) => step({
  as: 'AS-03', role: 'courier', actor: 'sp-01', tab: 'shipper', say: say ?? `Shipper ghi POD cho ${id}`, method: 'POST', path: `/api/orders/${id}/pod`, body, otp,
  ...(otp ? { fill: (v) => ({ otpCode: otp === 'right' ? v.otp[id] : wrongOtp(v.otp[id]) }) } : {}), expect,
});
/** `evidence`: 'ok' = vị trí gần địa chỉ + đã gọi khách; 'none' = không gửi vị trí; 'far' = vị trí ở hub; 'nocall' = gần nhưng chưa gọi. */
const failure = (id, reasonCode, expect, { evidence = 'ok', actor = 'sp-01', say } = {}) => step({
  as: 'AS-04', role: 'courier', actor, tab: 'shipper', say: say ?? `Shipper ghi giao thất bại ${id}: ${reasonCode}`, method: 'POST', path: `/api/orders/${id}/failures`, evidence,
  body: { reasonCode, ...(evidence === 'none' ? {} : { evidence: evidence === 'far' ? { lat: HUB[0], lng: HUB[1] } : near(id) }) },
  ...(evidence === 'ok' ? { fill: (v) => ({ evidence: { ...near(id), calledAt: v.now } }) } : {}), expect,
});
const options = (id, expect) => step({ as: 'AS-05', role: 'customer', actor: 'khach', tab: 'khach', say: `Khách mở liên kết hẹn lại của ${id}: chỉ thấy ca còn chỗ`, method: 'GET', path: `/api/orders/${id}/reschedule`, query: (v) => (v.token[id] ? { token: v.token[id] } : {}), expect });
const book = (id, body, expect, say) => step({ as: 'AS-05', role: 'customer', actor: 'khach', tab: 'khach', say: say ?? `Khách ${id} chọn ${body.shiftId ?? `khung ${body.preferredSlot}`}`, method: 'POST', path: `/api/orders/${id}/reschedule`, body, fill: (v) => (v.token[id] ? { token: v.token[id] } : {}), expect });
const careBook = (id, body, expect, say) => step({ as: 'AS-05', role: 'care', actor: 'cskh-01', tab: 'cskh', say, method: 'POST', path: `/api/orders/${id}/reschedule`, body, expect });
const approve = (id, expect) => step({ as: 'AS-06', role: 'manager', actor: 'ql-01', tab: 'quanly', say: `Quản lý duyệt ngoại lệ ngân sách cho ${id}`, method: 'POST', path: `/api/orders/${id}/budget-exceptions`, expect });
const reject = (id, expect) => step({ as: 'AS-07', role: 'manager', actor: 'ql-01', tab: 'quanly', say: `Quản lý không duyệt, yêu cầu hoàn ${id}`, method: 'POST', path: `/api/orders/${id}/return`, body: { note: 'Đã giao 3 lần, khách không có nhà' }, expect: { status: 'RETURN_REQUESTED', ...expect } });
const receipt = (body, expect, say) => step({ as: 'AS-08', role: 'hub', actor: 'kho-01', tab: 'kho', say, method: 'POST', path: '/api/receipts', body, expect });
const history = (id, expect) => step({ as: 'AS-09', role: 'care', actor: 'cskh-01', tab: 'cskh', say: `Tra nhật ký đơn ${id}`, method: 'GET', path: `/api/orders/${id}/events`, expect });
const exchange = (id, expect, say) => step({ as: 'AS-13', role: 'dispatcher', actor: 'dp-01', tab: 'dieuphoi', say: say ?? `Shop yêu cầu đổi hàng: điều phối tạo đơn đổi cho ${id}`, method: 'POST', path: `/api/orders/${id}/exchanges`, expect });
const policy = (body, say, expect) => step({ as: 'AS-11', role: 'manager', actor: 'ql-01', tab: 'quanly', say, method: 'POST', path: '/api/admin/policy', body, expect });
const kpi = (say, check) => step({ as: 'AS-10', role: 'manager', actor: 'ql-01', tab: 'quanly', say, method: 'GET', path: '/api/kpi', expect: { check } });
const reconcile = (id, expect, say) => step({ as: 'AS-14', role: 'dispatcher', actor: 'dp-01', tab: 'dieuphoi', say, method: 'POST', path: `/api/orders/${id}/reconcile`, body: { outcome: 'NOT_REACHED', note: 'Xe hỏng giữa ca, hàng đã mang về kho' }, expect });
const notifier = (down) => step({ ...demo, say: down ? 'Giả lập nhà cung cấp SMS lỗi (ADR-003)' : 'Nhà cung cấp SMS hoạt động lại: outbox phát tiếp', method: 'POST', path: '/api/demo/notifier', body: { down } });
/** Khách đọc hộp tin: OTP và liên kết hẹn mới nhất được giữ lại cho các bước sau. */
const sms = (say, check) => step({ role: 'customer', actor: 'khach', tab: 'khach', say, method: 'GET', path: '/api/mailbox', save: saveSms, expect: { check } });

const shiftOf = (b, id) => b.shifts.find((x) => x.shiftId === id);
const courierOf = (b, id) => b.couriers.find((x) => x.courierId === id) ?? {};
const msgCount = (b, id, kind = 'LINK') => b.mailbox.filter((m) => m.orderId === id && m.kind === kind).length;
const all = (...checks) => (b) => { for (const c of checks) { const r = c(b); if (r !== true) return r; } return true; };
const eq = (label, get, want) => (b) => { const v = get(b); return v === want || `${label} = ${JSON.stringify(v)}, mong đợi ${JSON.stringify(want)}`; };
const hasOtp = (id) => (b) => b.mailbox.some((m) => m.orderId === id && m.kind === 'OTP') || `khách ${id} chưa nhận OTP`;

// ---------------------------------------------------------------- S5 (dùng lại cho S4c với tỷ lệ dự phòng 0)

function eveningClash(ratio) {
  const withReserve = ratio > 0;
  return [
    reset(),
    ...(withReserve ? [] : [policy({ policy: { eveningRetryReserveRatio: 0 } }, 'Quản lý đặt tỷ lệ dự phòng ca Tối = 0 (AS-11)', { check: eq('retryReserve TOI-15', (b) => b.ledgers.find((l) => l.shiftId === 'TOI-15').retryReserve, 0) })]),
    assignMany('TOI-15', ['DH-008', 'DH-009', 'DH-010'], { check: eq('số đơn ASSIGNED', (b) => b.summary.ASSIGNED, 3) }, 'Ba đơn mới muốn giao Tối (DH-008..010) vào TOI-15'),
    assignMany('SANG-15', ['DH-011', 'DH-012'], { check: eq('số đơn ASSIGNED', (b) => b.summary.ASSIGNED, 2) }),
    clock(`${D15}T08:00`, 'Tua tới 08:00: ca Sáng bắt đầu'),
    attempt('DH-011'),
    attempt('DH-012'),
    failure('DH-011', 'RC-ABSENT', { status: 'AWAITING_RESCHEDULE' }),
    failure('DH-012', 'RC-ABSENT', { status: 'AWAITING_RESCHEDULE' }),
    sms('Hai khách nhận tin có liên kết hẹn lại', (b) => (msgCount(b, 'DH-011') === 1 && msgCount(b, 'DH-012') === 1) || 'mỗi khách phải có 1 liên kết'),
    options('DH-012', { check: (b) => b.shifts.some((x) => x.id === 'TOI-15' && x.free === 1) || 'TOI-15 phải còn đúng 1 chỗ cho đơn giao lại' }),
    book('DH-011', { shiftId: 'TOI-15' }, { result: 'BOOKED', status: 'ASSIGNED' }, withReserve
      ? 'DH-011 đặt ca Tối nay: dùng chỗ dự phòng → BOOKED'
      : 'DH-011 đặt ca Tối nay: chỗ thứ 4 còn trống → BOOKED'),
    book('DH-012', { shiftId: 'TOI-15' }, {
      result: 'QUEUED', status: 'PENDING_REASSIGN',
      check: all(eq('preferredSlot', (b) => b.order.preferredSlot, 'TOI'), eq('owner', (b) => b.order.owner, 'dispatcher'), eq('deadline', (b) => b.order.deadline, `${D15}T18:00`), eq('reason', (b) => b.reason, 'CAPACITY_FULL')),
    }, 'DH-012 cũng bấm TOI-15 (trang mở từ trước) nhưng chỗ vừa hết → QUEUED, không bị từ chối'),
    assignMany('TOI-16', ['DH-001', 'DH-002', 'DH-003'], { check: eq('số đơn ASSIGNED', (b) => b.summary.ASSIGNED, 3) }, 'Đơn mới DH-001..003 lấp ca Tối mai (TOI-16)'),
    assign('TOI-16', 'DH-004', withReserve ? { result: 'QUEUED', status: 'PENDING_REASSIGN' } : { result: 'ASSIGNED', status: 'ASSIGNED' }, withReserve
      ? 'Đơn mới DH-004 vào TOI-16: không được dùng chỗ dự phòng → hàng chờ'
      : 'Đơn mới DH-004 vào TOI-16: không có dự phòng nên lấy chỗ cuối'),
    withReserve
      ? assign('TOI-16', 'DH-012', { result: 'ASSIGNED', status: 'ASSIGNED', check: (b) => b.events[0].data.slotMatch === true || 'phải đúng khung TOI' }, 'Điều phối xếp DH-012 vào TOI-16 nhờ chỗ dự phòng: đúng khung khách chọn')
      : assign('TOI-16', 'DH-012', { error: 'ERR_CAPACITY_FULL' }, 'Điều phối thử xếp DH-012 vào TOI-16: hết chỗ → ERR_CAPACITY_FULL, đơn ở nguyên hàng chờ'),
    ...(withReserve ? [] : [assign('CHIEU-16', 'DH-012', { result: 'ASSIGNED', check: (b) => b.events[0].data.slotMatch === false || 'phải ghi lệch khung' }, 'Buộc xếp DH-012 vào CHIEU-16: lệch khung khách muốn, nhật ký ghi slotMatch = false')]),
    kpi('KPI: lấp đầy ca Tối, hàng chờ theo khung, tỷ lệ hẹn đúng khung', withReserve
      ? all(eq('TOI-16 reservedNew', (b) => shiftOf(b, 'TOI-16').reservedNew, 3), eq('TOI-16 reservedRetry', (b) => shiftOf(b, 'TOI-16').reservedRetry, 1), eq('hàng chờ khung TOI', (b) => b.overflow.bySlot.TOI, 0), eq('đơn mới tràn (ANY)', (b) => b.overflow.bySlot.ANY, 1), eq('hẹn đúng khung', (b) => b.rescheduleSlotMatch.value, 1), eq('R1', (b) => b.r1Violations, 0))
      : all(eq('TOI-16 reservedNew', (b) => shiftOf(b, 'TOI-16').reservedNew, 4), eq('TOI-16 reservedRetry', (b) => shiftOf(b, 'TOI-16').reservedRetry, 0), eq('đơn mới tràn (ANY)', (b) => b.overflow.bySlot.ANY, 0), eq('hẹn đúng khung', (b) => b.rescheduleSlotMatch.value, 0.5), eq('R1', (b) => b.r1Violations, 0))),
  ];
}

// ---------------------------------------------------------------- danh sách kịch bản

export const SCENARIOS = [
  {
    id: 'S1', scope: 'CORE', reqs: ['R3', 'NFR-T1'],
    title: 'Giao thành công có POD, đổi hàng có thu hồi',
    goal: 'POD phải kiểm được: OTP khớp mã đã gửi khách. Đơn đổi DH-013 bắt buộc OTP và đúng mã tem thu hồi; kiện cũ chỉ về kho khi có biên nhận.',
    steps: [
      reset(),
      assign('SANG-15', 'DH-001', { result: 'ASSIGNED', status: 'ASSIGNED' }),
      routePlan('SANG-15', { check: (b) => b.routes.length === 1 && b.routes[0].id === 'TUY-DD-SANG-15' || 'phải có tuyến TUY-DD-SANG-15' }),
      clock(`${D15}T08:00`, 'Tua tới 08:00: ca Sáng bắt đầu'),
      attempt('DH-001'),
      sms('Khách nhận tin báo ca giao và mã OTP khi shipper nhận hàng', all(hasOtp('DH-001'), (b) => msgCount(b, 'DH-001', 'SHIFT') === 1 || 'thiếu tin báo ca')),
      pod('DH-001', {}, { error: 'ERR_POD_REQUIRED' }, 'Shipper bấm "Đã giao" mà chưa có OTP/ảnh → ERR_POD_REQUIRED'),
      pod('DH-001', { otp: 'wrong' }, { error: 'ERR_OTP_INVALID' }, 'Shipper nhập mã OTP sai → ERR_OTP_INVALID, đơn không đổi'),
      pod('DH-001', { otp: 'right' }, { status: 'DELIVERED', check: eq('phương thức POD', (b) => b.pod.method, 'OTP') }, 'Shipper nhập OTP khách đọc từ tin nhắn → DELIVERED'),
      exchange('DH-001', { check: all(eq('mã đơn đổi', (b) => b.exchangeOrder.id, 'DH-013'), eq('loại', (b) => b.exchangeOrder.orderType, 'EXCHANGE'), eq('liên kết', (b) => b.order.exchangeOrderId, 'DH-013'), eq('tem thu hồi', (b) => b.exchangeOrder.expectedCollectId, 'KTH-DH-001')) }),
      exchange('DH-001', { error: 'ERR_EXCHANGE_EXISTS' }, 'Tạo đơn đổi lần hai cho DH-001 → ERR_EXCHANGE_EXISTS'),
      assign('CHIEU-15', 'DH-013', { result: 'ASSIGNED' }, 'Đơn đổi DH-013 cũng đặt chỗ sức chứa: gán vào CHIEU-15'),
      clock(`${D15}T13:00`, 'Tua tới 13:00: ca Chiều bắt đầu'),
      attempt('DH-013'),
      sms('Khách nhận OTP của đơn đổi', hasOtp('DH-013')),
      pod('DH-013', { otp: 'right' }, { error: 'ERR_COLLECT_REQUIRED' }, 'POD đơn đổi thiếu mã kiện thu hồi → ERR_COLLECT_REQUIRED'),
      pod('DH-013', { photoRef: 'anh-cua-DH-013.jpg', collectId: 'KTH-DH-001' }, { error: 'ERR_OTP_INVALID' }, 'Đơn đổi xác nhận bằng ảnh thay vì OTP → ERR_OTP_INVALID'),
      pod('DH-013', { otp: 'right', collectId: 'KTH-DH-001' }, { status: 'DELIVERED', check: eq('kiện thu hồi', (b) => b.collect.status, 'COLLECTED') }, 'Shipper quét tem KTH-DH-001 trên kiện cũ, nhập OTP → DO-COLLECT COLLECTED'),
      receipt({ kind: 'COLLECT', collectId: 'KTH-DH-001' }, { error: 'ERR_RECEIPT_REQUIRED' }, 'Thủ kho nhập kiện KTH-DH-001 không có số biên nhận → ERR_RECEIPT_REQUIRED'),
      receipt({ kind: 'COLLECT', collectId: 'KTH-DH-001', receiptNo: 'KHO-0001' }, { check: eq('kiện thu hồi', (b) => b.collect.status, 'RECEIVED_AT_HUB') }, 'Thủ kho nhập kiện KTH-DH-001 với biên nhận KHO-0001'),
      history('DH-001', { check: eq('chuỗi sự kiện', (b) => b.events.map((e) => e.transition ?? e.type).join(','), '1,3,4,EXCHANGE_CREATED,COLLECT_RECEIVED') }),
    ],
  },
  {
    id: 'S2', scope: 'A', reqs: ['R1', 'R4', 'NFR-A1', 'NFR-A3'],
    title: 'Ca đầy: tràn ca có chủ, không gán vượt',
    goal: 'SANG-15 sức chứa 5. Đơn thứ 6 vào hàng chờ có owner và hạn; gán lại vào ca đầy bị từ chối; gán vào ca còn chỗ thành công.',
    steps: [
      reset(),
      assignMany('SANG-15', ['DH-001', 'DH-002', 'DH-003', 'DH-004', 'DH-005'], { check: eq('số đơn ASSIGNED', (b) => b.summary.ASSIGNED, 5) }),
      assign('SANG-15', 'DH-006', {
        result: 'QUEUED', status: 'PENDING_REASSIGN',
        check: all(eq('owner', (b) => b.order.owner, 'dispatcher'), eq('deadline', (b) => b.order.deadline, `${D15}T13:00`)),
      }, 'Đơn thứ 6 (DH-006) vào SANG-15 đã đầy → PENDING_REASSIGN, hạn 13:00'),
      assign('SANG-15', 'DH-006', { error: 'ERR_CAPACITY_FULL' }, 'Gán lại DH-006 vào SANG-15 → ERR_CAPACITY_FULL, đơn ở nguyên hàng chờ'),
      assign('CHIEU-15', 'DH-006', { result: 'ASSIGNED', status: 'ASSIGNED' }, 'Gán DH-006 vào CHIEU-15 còn chỗ → ASSIGNED'),
      kpi('KPI: SANG-15 lấp đầy 100%, 0 vi phạm R1, 0 đơn tràn quá hạn', all(eq('SANG-15 lấp đầy', (b) => shiftOf(b, 'SANG-15').fill, 1), eq('R1', (b) => b.r1Violations, 0), eq('tràn quá hạn', (b) => b.overflow.overdue, 0))),
    ],
  },
  {
    id: 'S3', scope: 'B, A×B', reqs: ['R2', 'R4', 'NFR-B1', 'NFR-B3'],
    title: 'Khách vắng 3 lần: cạn ngân sách, chờ quyết định, hoàn kho',
    goal: 'Mỗi lần giao lại L&T tự chịu 10.000đ (GD-25). Sau lần đi giao thứ 3, retrySpent = 20.000đ → AWAITING_DECISION → quản lý không duyệt → hoàn kho có biên nhận, phí hoàn tính shop. Kèm kiểm outbox khi SMS lỗi (ADR-003).',
    steps: [
      reset(),
      assign('SANG-15', 'DH-007', { result: 'ASSIGNED' }),
      clock(`${D15}T08:00`, 'Tua tới 08:00'),
      attempt('DH-007', { check: eq('chi phí lần 1', (b) => b.events[0].data.cost, 0) }),
      failure('DH-007', 'RC-ABSENT', { status: 'AWAITING_RESCHEDULE', decision: 'RESCHEDULE', check: all(eq('owner', (b) => b.order.owner, 'customer'), eq('deadline', (b) => b.order.deadline, `${D16}T08:00`)) }),
      sms('Khách nhận SMS có liên kết hẹn lại ngay sau khi ghi thất bại (NFR-B3)', (b) => b.mailbox.some((m) => m.orderId === 'DH-007' && m.kind === 'LINK' && m.sentAt === `${D15}T08:00`) || 'chưa có liên kết cho DH-007'),
      options('DH-007', { check: (b) => b.shifts.some((x) => x.id === 'CHIEU-15') || 'phải thấy CHIEU-15' }),
      book('DH-007', { shiftId: 'CHIEU-15' }, { result: 'BOOKED', status: 'ASSIGNED' }),
      book('DH-007', { shiftId: 'TOI-15' }, { error: 'ERR_STATE' }, 'Bấm lại liên kết cũ sau khi đã đặt ca → ERR_STATE (đơn không còn chờ hẹn)'),
      clock(`${D15}T13:00`, 'Tua tới 13:00'),
      attempt('DH-007', { check: eq('retrySpent', (b) => b.order.retrySpent, 10000) }),
      notifier(true),
      failure('DH-007', 'RC-ABSENT', { status: 'AWAITING_RESCHEDULE', check: (b) => b.outboxPending > 0 || 'sự kiện phải nằm chờ trong outbox' }),
      sms('Lệnh của shipper vẫn thành công; tin hẹn lần 2 nằm chờ trong outbox', (b) => (msgCount(b, 'DH-007') === 1 && b.outboxPending > 0) || `số liên kết ${msgCount(b, 'DH-007')}, outbox ${b.outboxPending}`),
      notifier(false),
      sms('Outbox phát lại: khách nhận tin hẹn lần 2, không trùng', (b) => (msgCount(b, 'DH-007') === 2 && b.outboxPending === 0) || `số liên kết ${msgCount(b, 'DH-007')}`),
      book('DH-007', { shiftId: 'TOI-15' }, { result: 'BOOKED' }),
      clock(`${D15}T18:00`, 'Tua tới 18:00'),
      attempt('DH-007', { check: eq('retrySpent', (b) => b.order.retrySpent, 20000) }),
      failure('DH-007', 'RC-ABSENT', { status: 'AWAITING_DECISION', decision: 'DECISION', check: all(eq('owner', (b) => b.order.owner, 'manager'), eq('deadline', (b) => b.order.deadline, `${D15}T22:00`)) }),
      reject('DH-007'),
      receipt({ kind: 'RETURN', orderId: 'DH-007' }, { error: 'ERR_RECEIPT_REQUIRED' }, 'Thủ kho xác nhận hàng hoàn không có biên nhận → ERR_RECEIPT_REQUIRED'),
      receipt({ kind: 'RETURN', orderId: 'DH-007', receiptNo: 'KHO-0002' }, { status: 'RETURNED' }, 'Thủ kho nhận hàng hoàn DH-007, biên nhận KHO-0002 → RETURNED'),
      kpi('KPI: chi phí giao lại không vượt ngân sách (NFR-B1), 1 đơn hoàn', all(eq('vượt ngân sách', (b) => b.retryCost.overBudget, 0), eq('chi phí tối đa', (b) => b.retryCost.max, 20000), eq('đã hoàn', (b) => b.returns.returned, 1))),
      history('DH-007', { check: eq('chuỗi chuyển trạng thái', (b) => b.events.map((e) => e.transition).join(','), '1,3,5,6,9,3,5,6,9,3,5,7,14,15') }),
    ],
  },
  {
    id: 'S4a', scope: 'A', reqs: ['R1', 'NFR-B4'], group: 'S4',
    title: 'Thay đổi giả định: giảm sức chứa ca Sáng 20%',
    goal: 'Quản lý giảm số shipper ca SANG-15 từ 5 xuống 4 qua AS-11 (không sửa code). Chạy lại S2: chỉ 4 đơn vào ca, đơn thứ 5 đã tràn.',
    steps: [
      reset(),
      policy({ shifts: { 'SANG-15': 4 } }, 'Quản lý đổi số shipper SANG-15: 5 → 4 (AS-11)', { check: eq('capacity SANG-15', (b) => b.ledgers.find((l) => l.shiftId === 'SANG-15').capacity, 4) }),
      assignMany('SANG-15', ['DH-001', 'DH-002', 'DH-003', 'DH-004', 'DH-005'], { check: all(eq('ASSIGNED', (b) => b.summary.ASSIGNED, 4), eq('QUEUED', (b) => b.summary.QUEUED, 1)) }),
      kpi('KPI: SANG-15 4/4, 1 đơn tràn, 0 vi phạm R1', all(eq('reserved', (b) => shiftOf(b, 'SANG-15').reserved, 4), eq('đơn tràn', (b) => b.overflow.pending, 1), eq('R1', (b) => b.r1Violations, 0))),
    ],
  },
  {
    id: 'S4b', scope: 'B', reqs: ['R2', 'NFR-B4'], group: 'S4',
    title: 'Thay đổi giả định: hạ ngân sách giao lại còn 10.000đ',
    goal: 'Cạn ngân sách sớm hơn S3 một lần; ngoại lệ (shop yêu cầu giao thêm, phí tính shop) được duyệt đúng một lần (ERR_EXCEPTION_USED ở lần hai).',
    steps: [
      reset(),
      policy({ policy: { retryBudget: 10000 } }, 'Quản lý hạ ngân sách giao lại 20.000đ → 10.000đ (AS-11)', { check: eq('retryBudget', (b) => b.policy.retryBudget, 10000) }),
      assign('SANG-15', 'DH-007', { result: 'ASSIGNED' }),
      clock(`${D15}T08:00`, 'Tua tới 08:00'),
      attempt('DH-007'),
      failure('DH-007', 'RC-ABSENT', { status: 'AWAITING_RESCHEDULE' }),
      sms('Khách nhận liên kết hẹn lại', (b) => msgCount(b, 'DH-007') === 1 || 'thiếu liên kết'),
      book('DH-007', { shiftId: 'CHIEU-15' }, { result: 'BOOKED' }),
      clock(`${D15}T13:00`, 'Tua tới 13:00'),
      attempt('DH-007'),
      failure('DH-007', 'RC-ABSENT', { status: 'AWAITING_DECISION', check: eq('retrySpent', (b) => b.order.retrySpent, 10000) }),
      approve('DH-007', { status: 'AWAITING_RESCHEDULE', check: eq('limit', (b) => b.budget.limit, 20000) }),
      // lần 2 là liên kết khiếu nại gửi lúc hết lượt (#7); duyệt ngoại lệ (#13) gửi liên kết hẹn mới, liên kết cũ hết hiệu lực
      sms('Khách nhận liên kết hẹn mới sau khi quản lý duyệt', (b) => msgCount(b, 'DH-007') === 3 || 'thiếu liên kết sau khi duyệt'),
      book('DH-007', { shiftId: 'TOI-15' }, { result: 'BOOKED' }),
      clock(`${D15}T18:00`, 'Tua tới 18:00'),
      attempt('DH-007'),
      failure('DH-007', 'RC-ABSENT', { status: 'AWAITING_DECISION', check: eq('retrySpent', (b) => b.order.retrySpent, 20000) }),
      approve('DH-007', { error: 'ERR_EXCEPTION_USED' }),
      kpi('KPI: 0 đơn vượt ngân sách ngoài ngoại lệ, 1 ngoại lệ đã duyệt', all(eq('vượt ngân sách', (b) => b.retryCost.overBudget, 0), eq('ngoại lệ', (b) => b.retryCost.exceptionsApproved, 1))),
    ],
  },
  {
    id: 'S4c', scope: 'A×B', reqs: ['R1', 'R4', 'NFR-AB1', 'NFR-B4'], group: 'S4',
    title: 'Thay đổi giả định: tỷ lệ dự phòng ca Tối = 0',
    goal: 'Chạy lại S5 với eveningRetryReserveRatio = 0: đơn mới DH-004 lấy chỗ cuối TOI-16, đơn hẹn lại DH-012 bị đẩy lệch khung. Dự phòng không tạo thêm chỗ, chỉ chọn ai phải chờ.',
    steps: eveningClash(0),
  },
  {
    id: 'S5', scope: 'A×B', reqs: ['R1', 'R4', 'NFR-AB1'],
    title: 'Va chạm ca Tối: hẹn lại khi Tối vừa hết chỗ',
    goal: 'TOI sức chứa 4, dự phòng 1. Khách vắng giờ hành chính hẹn Tối; chỗ vừa hết → QUEUED với preferredSlot = TOI; điều phối xếp vào TOI-16 nhờ chỗ dự phòng.',
    steps: eveningClash(0.25),
  },
  {
    id: 'S6', scope: 'B, A×B', reqs: ['R2', 'R3', 'R4', 'NFR-B1'],
    title: 'Chống gian lận và đối soát hết ca',
    goal: 'Báo thất bại thiếu bằng chứng bị chặn (GD-26); khách khiếu nại "có ở nhà" được bù một lượt; đơn hết ca chưa báo kết quả được điều phối đối soát, hàng về kho không mất lượt (#18); đơn sai địa chỉ do CSKH xác minh rồi đặt ca hộ.',
    steps: [
      reset(),
      assignMany('SANG-15', ['DH-001', 'DH-002', 'DH-003'], { check: eq('số đơn ASSIGNED', (b) => b.summary.ASSIGNED, 3) }),
      clock(`${D15}T08:00`, 'Tua tới 08:00: ca Sáng bắt đầu'),
      attempt('DH-001'),
      attempt('DH-002', {}, 'sp-02'),
      attempt('DH-003'),
      failure('DH-001', 'RC-ABSENT', { error: 'ERR_EVIDENCE_REQUIRED' }, { evidence: 'none', say: 'sp-01 báo DH-001 "khách vắng" mà không gửi vị trí → ERR_EVIDENCE_REQUIRED' }),
      failure('DH-001', 'RC-ABSENT', { error: 'ERR_EVIDENCE_REQUIRED' }, { evidence: 'far', say: 'sp-01 báo thất bại khi đang ở hub, cách địa chỉ hơn 1 km → ERR_EVIDENCE_REQUIRED' }),
      failure('DH-001', 'RC-ABSENT', { error: 'ERR_EVIDENCE_REQUIRED' }, { evidence: 'nocall', say: 'sp-01 đứng trước nhà nhưng chưa gọi khách qua tổng đài → ERR_EVIDENCE_REQUIRED' }),
      failure('DH-001', 'RC-ABSENT', { error: 'ERR_NOT_ATTEMPT_OWNER' }, { actor: 'sp-02', say: 'sp-02 ghi thất bại hộ đơn của sp-01 → ERR_NOT_ATTEMPT_OWNER' }),
      failure('DH-001', 'RC-ABSENT', { status: 'AWAITING_RESCHEDULE' }, { say: 'sp-01 gọi khách không nghe, báo "khách vắng" kèm vị trí trước cửa → chờ khách hẹn lại' }),
      sms('Khách DH-001 nhận liên kết hẹn lại', (b) => msgCount(b, 'DH-001') === 1 || 'thiếu liên kết'),
      book('DH-001', { shiftId: 'CHIEU-15', dispute: true }, {
        result: 'BOOKED', status: 'ASSIGNED',
        check: all(eq('trần chi phí', (b) => b.budget.limit, 30000), eq('đã khiếu nại', (b) => b.budget.disputed, true), eq('sự kiện', (b) => b.events.map((e) => e.type).join(','), 'DELIVERY_DISPUTED,RESCHEDULE_BOOKED')),
      }, 'Khách báo "tôi có ở nhà, shipper không đến" rồi chọn CHIEU-15 → lần giao bị gắn cờ, đơn được bù một lượt'),
      book('DH-001', { shiftId: 'TOI-15' }, { error: 'ERR_STATE' }, 'Bấm lại liên kết đã dùng → ERR_STATE'),
      failure('DH-003', 'RC-BAD-ADDRESS', {
        status: 'AWAITING_RESCHEDULE',
        check: all(eq('owner', (b) => b.order.owner, 'care'), eq('hạn 48h', (b) => b.order.deadline, `${D17}T08:00`), eq('địa chỉ', (b) => b.order.addressCheck, 'PENDING')),
      }, { say: 'sp-01 báo DH-003 sai địa chỉ (đã gọi khách, vị trí đúng điểm trên bản đồ) → CSKH là chủ ngay, hạn 48h' }),
      sms('DH-003 không có liên kết tự đặt; khách nhận tin CSKH sẽ gọi xác minh', all((b) => msgCount(b, 'DH-003') === 0 || 'không được gửi liên kết', (b) => msgCount(b, 'DH-003', 'CARE') === 1 || 'thiếu tin CSKH')),
      book('DH-003', { shiftId: 'CHIEU-15' }, { error: 'ERR_ADDRESS_UNVERIFIED' }, 'Khách DH-003 tự đặt ca khi địa chỉ chưa xác minh → ERR_ADDRESS_UNVERIFIED'),
      careBook('DH-003', { shiftId: 'SANG-16', address: { address: 'Số 5 ngõ 8 phố Bạch Mai, Hai Bà Trưng', district: 'HBT', lat: 21.0052, lng: 105.8503 } }, {
        result: 'BOOKED', status: 'ASSIGNED', check: all(eq('địa chỉ', (b) => b.order.addressCheck, 'VERIFIED'), eq('sự kiện', (b) => b.events.map((e) => e.type).join(','), 'ADDRESS_VERIFIED,RESCHEDULE_BOOKED')),
      }, 'CSKH gọi khách, sửa địa chỉ và tọa độ, đặt ca SANG-16 hộ khách'),
      clock(`${D15}T12:00`, 'Tua tới 12:00: ca Sáng hết, sp-02 chưa báo kết quả DH-002 (#17)'),
      reconcile('DH-002', {
        status: 'PENDING_REASSIGN',
        check: all(eq('attemptCount', (b) => b.order.attemptCount, 0), eq('retrySpent', (b) => b.order.retrySpent, 0), eq('owner', (b) => b.order.owner, 'dispatcher'), eq('deadline', (b) => b.order.deadline, `${D15}T13:00`)),
      }, 'Điều phối đối soát với sp-02: xe hỏng, hàng chưa tới khách và đã về kho → về hàng chờ, khách không mất lượt (#18)'),
      kpi('KPI theo shipper: sp-01 bị khiếu nại 1 lần, sp-02 có 1 đơn hết ca chưa báo; 0 đơn vượt trần', all(
        eq('sp-01 khiếu nại', (b) => courierOf(b, 'sp-01').disputed, 1), eq('sp-02 chưa báo', (b) => courierOf(b, 'sp-02').unreported, 1),
        eq('sp-02 lần hủy', (b) => courierOf(b, 'sp-02').cancelled, 1), eq('vượt ngân sách', (b) => b.retryCost.overBudget, 0), eq('bù khiếu nại', (b) => b.retryCost.disputesCredited, 1),
      )),
      history('DH-002', { check: eq('chuỗi chuyển trạng thái', (b) => b.events.map((e) => e.transition).join(','), '1,3,17,18') }),
    ],
  },
];

// ---------------------------------------------------------------- bộ chạy dùng chung (trình duyệt và Node ≥ 18)

/** So khớp phản hồi với mong đợi của bước; trả danh sách sai lệch (rỗng = đạt). */
export function verify(stepDef, http, body) {
  const exp = stepDef.expect ?? {};
  const problems = [];
  if (exp.error) {
    if (body?.error?.code !== exp.error) problems.push(`mong đợi ${exp.error}, nhận ${body?.error?.code ?? `HTTP ${http}`}`);
  } else if (http !== 200) {
    problems.push(`HTTP ${http}: ${body?.error?.code ?? ''} ${body?.error?.message ?? ''}`.trim());
  }
  if (exp.status && body?.order?.status !== exp.status) problems.push(`trạng thái ${body?.order?.status}, mong đợi ${exp.status}`);
  if (exp.result && body?.result !== exp.result) problems.push(`kết quả ${body?.result}, mong đợi ${exp.result}`);
  if (exp.decision && body?.decision !== exp.decision) problems.push(`quyết định ${body?.decision}, mong đợi ${exp.decision}`);
  if (exp.check && problems.length === 0) {
    let r;
    try { r = exp.check(body); } catch (e) { r = `lỗi khi kiểm: ${e.message}`; }
    if (r !== true) problems.push(r || 'kiểm tra không đạt');
  }
  return problems;
}

export async function runStep(stepDef, { base = '', fetchImpl = globalThis.fetch, vars = newVars() } = {}) {
  const headers = { 'content-type': 'application/json' };
  if (stepDef.role) headers['x-role'] = stepDef.role;
  if (stepDef.actor) headers['x-actor'] = stepDef.actor;
  const sent = { ...(stepDef.body ?? {}), ...(stepDef.fill ? stepDef.fill(vars) : {}) };
  const q = stepDef.query ? new URLSearchParams(stepDef.query(vars)).toString() : '';
  const res = await fetchImpl(base + stepDef.path + (q ? `?${q}` : ''), { method: stepDef.method, headers, body: stepDef.method === 'GET' ? undefined : JSON.stringify(sent) });
  const body = await res.json();
  if (typeof body?.now === 'string') vars.now = body.now;
  if (res.status === 200) stepDef.save?.(body, vars);
  return { http: res.status, body, sent, problems: verify(stepDef, res.status, body) };
}

export async function runScenario(sc, opts = {}, onStep = () => {}) {
  const vars = opts.vars ?? newVars();
  const out = [];
  for (let i = 0; i < sc.steps.length; i++) {
    const r = await runStep(sc.steps[i], { ...opts, vars });
    out.push(r);
    onStep(i, r);
  }
  return out;
}

export const DATES = { D15, D16 };
