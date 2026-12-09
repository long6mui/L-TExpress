// Kịch bản kiểm chứng S1–S5 (glossary mục 7) viết dưới dạng DỮ LIỆU: mỗi bước là một lời gọi HTTP kèm kết quả mong đợi.
// Cùng một file được giao diện web (nút "Chạy từng bước" / "Chạy hết") và test API (test/api.test.js) dùng,
// nên điều trình diễn trên màn hình chính là điều đã được kiểm tự động.

const D15 = '2026-12-15';
const D16 = '2026-12-16';
export const SEED_TIME = `${D15}T07:00`;

// ---------------------------------------------------------------- bước dựng sẵn

const step = (o) => o;
const reset = () => step({ say: 'Đặt lại dữ liệu demo về seed (07:00 ngày 15/12)', method: 'POST', path: '/api/demo/reset' });
const clock = (to, say) => step({ say: say ?? `Tua đồng hồ tới ${to.replace('T', ' ')}`, method: 'POST', path: '/api/demo/clock', body: { to }, expect: { check: (b) => b.now === to || `đồng hồ ${b.now}` } });
const assign = (shiftId, orderId, expect, say) => step({ as: 'AS-01', role: 'dispatcher', actor: 'dp-01', tab: 'dieuphoi', say: say ?? `Điều phối gán ${orderId} vào ${shiftId}`, method: 'POST', path: `/api/shifts/${shiftId}/assignments`, body: { orderId }, expect });
const assignMany = (shiftId, orderIds, expect, say) => step({ as: 'AS-01', role: 'dispatcher', actor: 'dp-01', tab: 'dieuphoi', say: say ?? `Điều phối gán lô ${orderIds.join(', ')} vào ${shiftId}`, method: 'POST', path: `/api/shifts/${shiftId}/assignments`, body: { orderIds }, expect });
const routePlan = (shiftId, expect) => step({ as: 'AS-12', role: 'dispatcher', actor: 'dp-01', tab: 'dieuphoi', say: `Điều phối sắp tuyến ca ${shiftId}`, method: 'POST', path: `/api/shifts/${shiftId}/route-plan`, expect });
const attempt = (id, expect) => step({ as: 'AS-02', role: 'courier', actor: 'sp-01', tab: 'shipper', say: `Shipper nhận hàng, bắt đầu giao ${id}`, method: 'POST', path: `/api/orders/${id}/attempts`, body: { courierId: 'sp-01' }, expect: { status: 'OUT_FOR_DELIVERY', ...expect } });
const pod = (id, body, expect, say) => step({ as: 'AS-03', role: 'courier', actor: 'sp-01', tab: 'shipper', say: say ?? `Shipper ghi POD cho ${id}`, method: 'POST', path: `/api/orders/${id}/pod`, body, expect });
const failure = (id, reasonCode, expect) => step({ as: 'AS-04', role: 'courier', actor: 'sp-01', tab: 'shipper', say: `Shipper ghi giao thất bại ${id}: ${reasonCode}`, method: 'POST', path: `/api/orders/${id}/failures`, body: { reasonCode }, expect });
const options = (id, expect) => step({ as: 'AS-05', role: 'customer', actor: 'khach', tab: 'khach', say: `Khách mở liên kết hẹn lại của ${id}: chỉ thấy ca còn chỗ`, method: 'GET', path: `/api/orders/${id}/reschedule`, expect });
const book = (id, body, expect, say) => step({ as: 'AS-05', role: 'customer', actor: 'khach', tab: 'khach', say: say ?? `Khách ${id} chọn ${body.shiftId ?? `khung ${body.preferredSlot}`}`, method: 'POST', path: `/api/orders/${id}/reschedule`, body, expect });
const approve = (id, expect) => step({ as: 'AS-06', role: 'manager', actor: 'ql-01', tab: 'quanly', say: `Quản lý duyệt ngoại lệ ngân sách cho ${id}`, method: 'POST', path: `/api/orders/${id}/budget-exceptions`, expect });
const reject = (id, expect) => step({ as: 'AS-07', role: 'manager', actor: 'ql-01', tab: 'quanly', say: `Quản lý không duyệt, yêu cầu hoàn ${id}`, method: 'POST', path: `/api/orders/${id}/return`, body: { note: 'Đã giao 3 lần, khách không có nhà' }, expect: { status: 'RETURN_REQUESTED', ...expect } });
const receipt = (body, expect, say) => step({ as: 'AS-08', role: 'hub', actor: 'kho-01', tab: 'kho', say, method: 'POST', path: '/api/receipts', body, expect });
const history = (id, expect) => step({ as: 'AS-09', role: 'care', actor: 'cskh-01', tab: 'cskh', say: `Tra nhật ký đơn ${id}`, method: 'GET', path: `/api/orders/${id}/events`, expect });
const exchange = (id, expect, say) => step({ as: 'AS-13', role: 'dispatcher', actor: 'dp-01', tab: 'dieuphoi', say: say ?? `Shop yêu cầu đổi hàng: điều phối tạo đơn đổi cho ${id}`, method: 'POST', path: `/api/orders/${id}/exchanges`, expect });
const policy = (body, say, expect) => step({ as: 'AS-11', role: 'manager', actor: 'ql-01', tab: 'quanly', say, method: 'POST', path: '/api/admin/policy', body, expect });
const kpi = (say, check) => step({ as: 'AS-10', role: 'manager', actor: 'ql-01', tab: 'quanly', say, method: 'GET', path: '/api/kpi', expect: { check } });
const notifier = (down) => step({ say: down ? 'Giả lập nhà cung cấp SMS lỗi (ADR-003)' : 'Nhà cung cấp SMS hoạt động lại: outbox phát tiếp', method: 'POST', path: '/api/demo/notifier', body: { down } });
const mailbox = (say, check) => step({ tab: 'khach', say, method: 'GET', path: '/api/mailbox', expect: { check } });

const shiftOf = (b, id) => b.shifts.find((x) => x.shiftId === id);
const msgCount = (b, id) => b.mailbox.filter((m) => m.orderId === id).length;
const all = (...checks) => (b) => { for (const c of checks) { const r = c(b); if (r !== true) return r; } return true; };
const eq = (label, get, want) => (b) => { const v = get(b); return v === want || `${label} = ${JSON.stringify(v)}, mong đợi ${JSON.stringify(want)}`; };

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
    goal: 'POD bắt buộc; đơn đổi DH-013 phải có mã kiện thu hồi; kiện cũ chỉ về kho khi có biên nhận.',
    steps: [
      reset(),
      assign('SANG-15', 'DH-001', { result: 'ASSIGNED', status: 'ASSIGNED' }),
      routePlan('SANG-15', { check: (b) => b.routes.length === 1 && b.routes[0].id === 'TUY-DD-SANG-15' || 'phải có tuyến TUY-DD-SANG-15' }),
      clock(`${D15}T08:00`, 'Tua tới 08:00: ca Sáng bắt đầu'),
      attempt('DH-001'),
      pod('DH-001', {}, { error: 'ERR_POD_REQUIRED' }, 'Shipper bấm "Đã giao" mà chưa có OTP/ảnh → ERR_POD_REQUIRED'),
      pod('DH-001', { otpCode: '4821' }, { status: 'DELIVERED' }, 'Shipper nhập OTP 4821 của khách → DELIVERED'),
      exchange('DH-001', { check: all(eq('mã đơn đổi', (b) => b.exchangeOrder.id, 'DH-013'), eq('loại', (b) => b.exchangeOrder.orderType, 'EXCHANGE'), eq('liên kết', (b) => b.order.exchangeOrderId, 'DH-013')) }),
      exchange('DH-001', { error: 'ERR_EXCHANGE_EXISTS' }, 'Tạo đơn đổi lần hai cho DH-001 → ERR_EXCHANGE_EXISTS'),
      assign('CHIEU-15', 'DH-013', { result: 'ASSIGNED' }, 'Đơn đổi DH-013 cũng đặt chỗ sức chứa: gán vào CHIEU-15'),
      clock(`${D15}T13:00`, 'Tua tới 13:00: ca Chiều bắt đầu'),
      attempt('DH-013'),
      pod('DH-013', { otpCode: '5930' }, { error: 'ERR_COLLECT_REQUIRED' }, 'POD đơn đổi thiếu mã kiện thu hồi → ERR_COLLECT_REQUIRED'),
      pod('DH-013', { otpCode: '5930', collectId: 'KTH-001' }, { status: 'DELIVERED', check: eq('kiện thu hồi', (b) => b.collect.status, 'COLLECTED') }, 'Shipper quét kiện cũ KTH-001 rồi ghi POD → DO-COLLECT COLLECTED'),
      receipt({ kind: 'COLLECT', collectId: 'KTH-001' }, { error: 'ERR_RECEIPT_REQUIRED' }, 'Thủ kho nhập kiện KTH-001 không có số biên nhận → ERR_RECEIPT_REQUIRED'),
      receipt({ kind: 'COLLECT', collectId: 'KTH-001', receiptNo: 'KHO-0001' }, { check: eq('kiện thu hồi', (b) => b.collect.status, 'RECEIVED_AT_HUB') }, 'Thủ kho nhập kiện KTH-001 với biên nhận KHO-0001'),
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
    goal: 'Mỗi lần giao lại trừ 18.000đ. Sau lần đi giao thứ 3, retrySpent = 36.000đ → AWAITING_DECISION → quản lý không duyệt → hoàn kho có biên nhận. Kèm kiểm outbox khi SMS lỗi (ADR-003).',
    steps: [
      reset(),
      assign('SANG-15', 'DH-007', { result: 'ASSIGNED' }),
      clock(`${D15}T08:00`, 'Tua tới 08:00'),
      attempt('DH-007', { check: eq('chi phí lần 1', (b) => b.events[0].data.cost, 0) }),
      failure('DH-007', 'RC-ABSENT', { status: 'AWAITING_RESCHEDULE', decision: 'RESCHEDULE', check: all(eq('owner', (b) => b.order.owner, 'customer'), eq('deadline', (b) => b.order.deadline, `${D16}T08:00`)) }),
      mailbox('Khách nhận SMS có liên kết hẹn lại ngay sau khi ghi thất bại (NFR-B3)', (b) => b.mailbox.some((m) => m.orderId === 'DH-007' && m.sentAt === `${D15}T08:00`) || 'chưa có tin cho DH-007'),
      options('DH-007', { check: (b) => b.shifts.some((x) => x.id === 'CHIEU-15') || 'phải thấy CHIEU-15' }),
      book('DH-007', { shiftId: 'CHIEU-15' }, { result: 'BOOKED', status: 'ASSIGNED' }),
      clock(`${D15}T13:00`, 'Tua tới 13:00'),
      attempt('DH-007', { check: eq('retrySpent', (b) => b.order.retrySpent, 18000) }),
      notifier(true),
      failure('DH-007', 'RC-ABSENT', { status: 'AWAITING_RESCHEDULE', check: (b) => b.outboxPending > 0 || 'sự kiện phải nằm chờ trong outbox' }),
      mailbox('Lệnh của shipper vẫn thành công; tin hẹn lần 2 nằm chờ trong outbox', (b) => (msgCount(b, 'DH-007') === 1 && b.outboxPending > 0) || `số tin ${msgCount(b, 'DH-007')}, outbox ${b.outboxPending}`),
      notifier(false),
      mailbox('Outbox phát lại: khách nhận tin hẹn lần 2, không trùng', (b) => (msgCount(b, 'DH-007') === 2 && b.outboxPending === 0) || `số tin ${msgCount(b, 'DH-007')}`),
      book('DH-007', { shiftId: 'TOI-15' }, { result: 'BOOKED' }),
      clock(`${D15}T18:00`, 'Tua tới 18:00'),
      attempt('DH-007', { check: eq('retrySpent', (b) => b.order.retrySpent, 36000) }),
      failure('DH-007', 'RC-ABSENT', { status: 'AWAITING_DECISION', decision: 'DECISION', check: all(eq('owner', (b) => b.order.owner, 'manager'), eq('deadline', (b) => b.order.deadline, `${D15}T22:00`)) }),
      reject('DH-007'),
      receipt({ kind: 'RETURN', orderId: 'DH-007' }, { error: 'ERR_RECEIPT_REQUIRED' }, 'Thủ kho xác nhận hàng hoàn không có biên nhận → ERR_RECEIPT_REQUIRED'),
      receipt({ kind: 'RETURN', orderId: 'DH-007', receiptNo: 'KHO-0002' }, { status: 'RETURNED' }, 'Thủ kho nhận hàng hoàn DH-007, biên nhận KHO-0002 → RETURNED'),
      kpi('KPI: chi phí giao lại không vượt ngân sách (NFR-B1), 1 đơn hoàn', all(eq('vượt ngân sách', (b) => b.retryCost.overBudget, 0), eq('chi phí tối đa', (b) => b.retryCost.max, 36000), eq('đã hoàn', (b) => b.returns.returned, 1))),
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
    title: 'Thay đổi giả định: hạ ngân sách giao lại còn 18.000đ',
    goal: 'Cạn ngân sách sớm hơn S3 một lần; ngoại lệ được duyệt đúng một lần (ERR_EXCEPTION_USED ở lần hai).',
    steps: [
      reset(),
      policy({ policy: { retryBudget: 18000 } }, 'Quản lý hạ ngân sách giao lại 36.000đ → 18.000đ (AS-11)', { check: eq('retryBudget', (b) => b.policy.retryBudget, 18000) }),
      assign('SANG-15', 'DH-007', { result: 'ASSIGNED' }),
      clock(`${D15}T08:00`, 'Tua tới 08:00'),
      attempt('DH-007'),
      failure('DH-007', 'RC-ABSENT', { status: 'AWAITING_RESCHEDULE' }),
      book('DH-007', { shiftId: 'CHIEU-15' }, { result: 'BOOKED' }),
      clock(`${D15}T13:00`, 'Tua tới 13:00'),
      attempt('DH-007'),
      failure('DH-007', 'RC-ABSENT', { status: 'AWAITING_DECISION', check: eq('retrySpent', (b) => b.order.retrySpent, 18000) }),
      approve('DH-007', { status: 'AWAITING_RESCHEDULE', check: eq('limit', (b) => b.budget.limit, 36000) }),
      book('DH-007', { shiftId: 'TOI-15' }, { result: 'BOOKED' }),
      clock(`${D15}T18:00`, 'Tua tới 18:00'),
      attempt('DH-007'),
      failure('DH-007', 'RC-ABSENT', { status: 'AWAITING_DECISION', check: eq('retrySpent', (b) => b.order.retrySpent, 36000) }),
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

export async function runStep(stepDef, { base = '', fetchImpl = globalThis.fetch } = {}) {
  const headers = { 'content-type': 'application/json' };
  if (stepDef.role) headers['x-role'] = stepDef.role;
  if (stepDef.actor) headers['x-actor'] = stepDef.actor;
  const res = await fetchImpl(base + stepDef.path, { method: stepDef.method, headers, body: stepDef.method === 'GET' ? undefined : JSON.stringify(stepDef.body ?? {}) });
  const body = await res.json();
  return { http: res.status, body, problems: verify(stepDef, res.status, body) };
}

export async function runScenario(sc, opts = {}, onStep = () => {}) {
  const out = [];
  for (let i = 0; i < sc.steps.length; i++) {
    const r = await runStep(sc.steps[i], opts);
    out.push(r);
    onStep(i, r);
  }
  return out;
}

export const DATES = { D15, D16 };
