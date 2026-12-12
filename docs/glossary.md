# Từ điển kiến trúc (Architecture Glossary)

> **Nguồn duy nhất** cho mọi tên và mã trong báo cáo, Archi, BPMN, ADR, prototype và slide.
> Cột "Tên hiển thị" là chữ xuất hiện trên sơ đồ và trong báo cáo. Cột "Mã kỹ thuật" là tên dùng trong code và API.
> Thêm phần tử mới vào đây **trước** khi dùng ở nơi khác.

## 0. Quy ước mã

| Tiền tố | Loại | Ví dụ |
|---|---|---|
| `R` | Yêu cầu xương sống, dùng để truy vết | R1 … R4 |
| `FR-` / `NFR-` | Yêu cầu chức năng / phi chức năng | FR-03, NFR-A1 |
| `ACT-` / `ROLE-` | Business Actor / Business Role | ROLE-DP |
| `BP-` | Business Process, khớp 1–1 với file BPMN | BP-01 ↔ BPMN-01 |
| `BS-` | Business Service | BS-02 |
| `AC-` | Application Component | AC-02 |
| `AS-` | Application Service, khớp 1–1 với endpoint API | AS-01 |
| `DO-` | Data Object | DO-ORDER |
| `TN-` | Technology Node / System Software | TN-03 |
| `ADR-` | Quyết định kiến trúc | ADR-001 |
| `PL-` / `WP-` / `GAP-` | Plateau / Work Package / Gap (Implementation & Migration) | PL-1, WP-03, GAP-02 |
| `RK-` | Rủi ro | RK-05 |
| `S` | Kịch bản kiểm chứng trên prototype | S1 … S5 |
| `RC-` | Mã lý do giao thất bại | RC-ABSENT |
| `GD-` | Giả định (xem `assumptions.md`) | GD-10 |
| `SH-` | Stakeholder (xem `requirements.md`) | SH-03 |
| `TC-` | Tiêu chí chấm ADR có trọng số (mục 8) | TC-1 |
| `BL-` | Phần tử hiện trạng PL-0 trên view Baseline (mục 2.4) | BL-01 |
| `EV-` / `M-` | Sự kiện BPMN / cổng gộp BPMN không tên (mục 2.5) | EV-03.2, M-01.1 |
| `SYS` | Làn "hệ thống tự động" trong BPMN, không phải Business Role (mục 2.5) | SYS |

Phân loại phạm vi trong mọi bảng:

- **[A]** năng lực ca (biến thể VI-A);
- **[B]** giao thất bại và chi phí (biến thể VI-B);
- **[A×B]** chỗ hai ràng buộc gặp nhau;
- **[CORE]** lõi chung của chủ đề VI, gồm phân tuyến, POD, hoàn và đổi hàng.

Ký hiệu **CORE** được dùng thay cho "C" để không nhầm với biến thể VI-C (offline). VI-C nằm ngoài phạm vi của nhóm.

## 1. Motivation

| Mã | Loại ArchiMate | Tên hiển thị | Phạm vi |
|---|---|---|---|
| DRV-01 | Driver | Đơn tăng 40% ở 3 quận đông dân vào cao điểm | A |
| DRV-02 | Driver | Chi phí giao lại chiếm phần lớn chi phí vượt kế hoạch | B |
| DRV-03 | Driver | Không giải thích được vì sao một đơn chưa giao | CORE |
| AST-01 | Assessment | Thiếu hụt điểm dừng ở cao điểm xấp xỉ bằng khối lượng giao lại | A×B |
| AST-02 | Assessment | Khách vắng giờ hành chính nên khi hẹn lại dồn vào Ca Tối, ca có sức chứa nhỏ nhất | A×B |
| GOAL-01 | Goal | Không giao vượt năng lực ca | A |
| GOAL-02 | Goal | Giữ chi phí giao lại trong ngân sách | B |
| GOAL-03 | Goal | Mỗi đơn có trạng thái, người chịu trách nhiệm và bằng chứng | CORE |
| OUT-01 | Outcome | Tỷ lệ giao thành công lần đầu (FADR) đạt ≥ 90% | B |
| OUT-02 | Outcome | 0 ca bị gán vượt sức chứa | A |
| PRI-01 | Principle | Ràng buộc được kiểm tại một điểm duy nhất, không ở từng màn hình | CORE |
| PRI-02 | Principle | Chính sách vận hành là cấu hình, không phải code | B |
| CON-01 | Constraint | Sức chứa ca = số shipper trong ca × 30 điểm dừng | A |
| CON-02 | Constraint | Ngân sách giao lại ≤ 36.000đ/đơn | B |
| R1 | Requirement | Không vượt sức chứa ca | A |
| R2 | Requirement | Giao lại chỉ khi còn ngân sách | B |
| R3 | Requirement | Kết thúc đơn phải có bằng chứng | CORE |
| R4 | Requirement | Đơn tồn đọng có chủ và hạn xử lý | A×B |

Phát biểu đầy đủ của R1–R4 và các NFR nằm ở `requirements.md`; bảng trên chỉ giữ tên ngắn dùng trên sơ đồ. Stakeholder SH-01..08 trên view Motivation lấy tên từ cột "Stakeholder" của `requirements.md`.

Quan hệ trên view Motivation:

- Stakeholder *association* Driver;
- Driver *association* Assessment;
- Assessment và DRV-03 *influence* Goal;
- Outcome *realize* Goal;
- Requirement *realize* Outcome (R1 → OUT-02, R2 → OUT-01) hoặc Goal (R3, R4 → GOAL-03);
- Principle và Constraint *influence* Requirement.

## 2. Business layer

### 2.1 Actor và Role

| Mã | Loại | Tên hiển thị | Mã kỹ thuật (prototype) | Ghi chú |
|---|---|---|---|---|
| ACT-SHOP | Business Actor | Người gửi (shop) | – | Bên ngoài; tạo đơn và yêu cầu đổi hàng |
| ACT-KH | Business Actor | Khách nhận | `customer` | Bên ngoài |
| ACT-LT | Business Actor | Đơn vị giao hàng L&T Express | – | Tổ chức giả định |
| ROLE-DP | Business Role | Điều phối viên | `dispatcher` | Chủ của đơn tràn ca (R4) |
| ROLE-SP | Business Role | Shipper | `courier` | |
| ROLE-KHO | Business Role | Thủ kho hub | `hub` | |
| ROLE-CSKH | Business Role | Chăm sóc khách hàng | `care` | Xử lý khách không phản hồi tin hẹn |
| ROLE-QL | Business Role | Quản lý vận hành | `manager` | Quyết định ngoại lệ ngân sách, đổi chính sách |

### 2.2 Process (khớp 1–1 với BPMN)

| Mã | Tên hiển thị | File BPMN | Phạm vi |
|---|---|---|---|
| BP-01 | Lập kế hoạch ca và phân tuyến | `BPMN-01-lap-ke-hoach-ca.bpmn` | A |
| BP-02 | Giao hàng và ghi POD | `BPMN-02-giao-hang-pod.bpmn` | CORE |
| BP-03 | Xử lý giao thất bại | `BPMN-03-xu-ly-giao-that-bai.bpmn` | B, A×B |

Các task và gateway có tên cố định. Tên này dùng y hệt trong BPMN, báo cáo và bảng truy vết.

| Mã | Thuộc | Loại BPMN | Tên | AS |
|---|---|---|---|---|
| T-01.1 | BP-01 | User task | Nhận danh sách đơn đầu ca | – |
| T-01.6 | BP-01 | User task | Tạo đơn đổi theo yêu cầu shop | AS-13 |
| T-01.2 | BP-01 | Service task | Đặt chỗ sức chứa ca | AS-01 |
| G-01.1 | BP-01 | Exclusive gateway | Ca còn sức chứa? | – |
| T-01.3 | BP-01 | Service task | Đưa đơn vào hàng chờ phân lại | AS-01 |
| T-01.4 | BP-01 | User task | Phân lại đơn tràn ca | AS-01 |
| T-01.5 | BP-01 | Service task | Phân cụm và sắp xếp điểm dừng theo ca | AS-12 |
| T-02.1 | BP-02 | User task | Nhận hàng và bắt đầu lần giao | AS-02 |
| T-02.6 | BP-02 | User task | Đi tới địa chỉ khách và giao hàng | – |
| G-02.1 | BP-02 | Exclusive gateway | Giao được không? | – |
| G-02.2 | BP-02 | Exclusive gateway | Là đơn đổi? | – |
| T-02.4 | BP-02 | User task | Thu hồi kiện cũ và quét mã kiện thu hồi | AS-03 |
| T-02.2 | BP-02 | User task | Ghi POD | AS-03 |
| G-02.3 | BP-02 | Exclusive gateway | Có kiện thu hồi? | – |
| T-02.3 | BP-02 | User task | Ghi giao thất bại kèm lý do | AS-04 |
| T-02.5 | BP-02 | User task | Nhập kho kiện thu hồi | AS-08 |
| T-03.1 | BP-03 | Business rule task | Đánh giá chính sách giao lại | (tự động sau AS-04) |
| G-03.3 | BP-03 | Exclusive gateway | Khách từ chối nhận? | – |
| G-03.1 | BP-03 | Exclusive gateway | Còn ngân sách giao lại? | – |
| T-03.2 | BP-03 | Send task | Gửi liên kết hẹn lại cho khách | (AC-06) |
| E-03.1 | BP-03 | Event-based gateway + timer 24h | Chờ khách hẹn lại | AS-05 |
| T-03.3 | BP-03 | User task | CSKH gọi khách không phản hồi | AS-05 |
| G-03.4 | BP-03 | Exclusive gateway | Liên hệ được khách? | – |
| T-03.4 | BP-03 | User task | Duyệt ngoại lệ ngân sách | AS-06 |
| G-03.2 | BP-03 | Exclusive gateway | Duyệt ngoại lệ? | – |
| T-03.5 | BP-03 | User task | Yêu cầu hoàn hàng | AS-07 |
| T-03.6 | BP-03 | User task | Xác nhận nhận hàng hoàn | AS-08 |

### 2.3 Business Service

| Mã | Tên hiển thị |
|---|---|
| BS-01 | Giao hàng theo ca |
| BS-02 | Hẹn lại lịch giao |
| BS-03 | Hoàn và đổi hàng |
| BS-04 | Tra cứu trạng thái đơn |

### 2.4 Phần tử hiện trạng (PL-0, chỉ dùng trên view Baseline)

| Mã | Loại ArchiMate | Tên hiển thị | Ghi chú |
|---|---|---|---|
| BL-01 | Business Process | Chia đơn theo khu vực bằng Excel | Không có sức chứa ca (DRV-01) |
| BL-02 | Business Process | Giao và báo kết quả qua Zalo | Giao lại "đến khi được", tối đa 3 lần (DRV-02) |
| BL-03 | Business Process | Ghi sổ tay hàng hoàn | Không truy vết được (DRV-03) |
| BL-04 | Application Component | Bảng tính Excel chia đơn | Bị thay ở PL-2 |
| BL-05 | Application Component | Nhóm Zalo shipper | Bị thay ở PL-1 |
| BL-06 | Representation | Sổ tay hàng hoàn | Bị thay bởi DO-RECEIPT |

### 2.5 Phần tử bổ trợ của BPMN

Mỗi file BPMN có một pool chính cho L&T Express và một pool thu gọn cho bên ngoài. Làn (lane) theo Business Role; riêng các bước do phần mềm tự làm nằm ở làn `SYS`.

| File | Pool chính | Pool thu gọn | Làn |
|---|---|---|---|
| BPMN-01 | BP-01 (ACT-LT) | ACT-SHOP | ROLE-DP, SYS (AC-02, AC-03) |
| BPMN-02 | BP-02 (ACT-LT) | ACT-KH | ROLE-SP, ROLE-KHO |
| BPMN-03 | BP-03 (ACT-LT) | ACT-KH | SYS (AC-05, AC-06), ROLE-CSKH, ROLE-QL, ROLE-KHO |

| Mã | Thuộc | Loại BPMN | Tên |
|---|---|---|---|
| SYS | – | Lane | Hệ thống tự động |
| EV-01.1 | BP-01 | Message start event | Nhận lô đơn từ shop |
| EV-01.2 | BP-01 | Message start event | Shop yêu cầu đổi hàng |
| EV-01.3 | BP-01 | Message start event | Đơn phải chờ phân lại (từ BP-02, BP-03) |
| EV-01.4 | BP-01 | End event | Ca đã chốt danh sách điểm dừng |
| M-01.1 | BP-01 | Exclusive gateway (gộp) | – |
| M-01.2 | BP-01 | Exclusive gateway (gộp) | – |
| EV-02.1 | BP-02 | Start event | Ca bắt đầu, đơn đã gán ca |
| EV-02.2 | BP-02 | End event | Đơn đã giao |
| EV-02.3 | BP-02 | End event | Chuyển xử lý thất bại (BP-03) |
| EV-02.4 | BP-02 | End event | Đơn đổi đã giao, kiện thu hồi đã nhập kho |
| EV-02.5 | BP-02 | Timer boundary event (trên T-02.1) | Hết ca, chưa nhận hàng |
| EV-02.6 | BP-02 | End event | Đơn về hàng chờ phân lại (BP-01) |
| EV-02.7 | BP-02 | Timer boundary event không ngắt (trên T-02.6) | Hết ca, chưa báo kết quả |
| EV-02.8 | BP-02 | End event | Điều phối đối soát kết quả với shipper |
| M-02.1 | BP-02 | Exclusive gateway (gộp) | – |
| EV-03.1 | BP-03 | Start event | Đơn giao thất bại (từ BP-02) |
| EV-03.2 | BP-03 | Message intermediate catch event | Khách chọn ca |
| EV-03.3 | BP-03 | Timer intermediate catch event | Quá 24h không phản hồi |
| EV-03.4 | BP-03 | Timer boundary event (trên T-03.4) | Quá hạn 4h |
| EV-03.5 | BP-03 | End event | Đã đặt ca hoặc vào hàng chờ (BP-01) |
| EV-03.6 | BP-03 | End event | Đã hẹn lại qua CSKH (BP-01) |
| EV-03.7 | BP-03 | End event | Đã hoàn về kho |
| M-03.1 | BP-03 | Exclusive gateway (gộp) | – |
| M-03.2 | BP-03 | Exclusive gateway (gộp) | – |

Quy ước định tuyến: **mọi điểm rẽ nhánh có điều kiện đều đi qua exclusive gateway**; không task nào có hơn một luồng ra (`tools/check-models.mjs` chặn trường hợp này).

- T-02.6 là quãng shipper đang đi giao (đơn `OUT_FOR_DELIVERY`). Hết ca mà chưa có kết quả thì timer biên **không ngắt** EV-02.7 báo điều phối (#17 mục 5.1, EV-02.8); T-02.6 vẫn tiếp tục, shipper vẫn ghi POD hoặc thất bại như thường.
- Sau T-02.2 (Ghi POD), G-02.3 tách đơn có kiện thu hồi (đơn `EXCHANGE`) sang T-02.5. Cả hai end event EV-02.2 và EV-02.4 đều là trạng thái đã giao; EV-02.4 còn xác nhận kiện cũ đã về kho.
- Sau T-03.1, G-03.3 tách lý do `RC-REFUSED` (#8 mục 5.1) đi thẳng tới M-03.2 rồi T-03.5; ở bước này AS-07 do hệ thống gọi. Các lý do khác sang G-03.1 xét ngân sách.
- Sau T-03.3, G-03.4 tách khách liên hệ được (tới EV-03.6) và không liên hệ được (tới M-03.2).

## 3. Application layer

### 3.1 Application Component

| Mã | Tên hiển thị | Module prototype | Phạm vi |
|---|---|---|---|
| AC-01 | Quản lý đơn (Order Hub) | `domain/orderStateMachine.js` | CORE |
| AC-02 | Lập kế hoạch ca (Shift Planner) | `domain/capacityLedger.js` | A |
| AC-03 | Tối ưu tuyến (Route Optimizer) | `domain/routePlanner.js`: phân cụm theo quận, sắp xếp láng giềng gần nhất trên tọa độ giả lập | A |
| AC-04 | Ứng dụng shipper (Courier App) | `public/` tab Shipper | CORE |
| AC-05 | Bộ chính sách giao lại (Retry Policy Engine) | `domain/retryPolicy.js` + `config/policy.json` | B |
| AC-06 | Cổng thông báo khách (Notification Gateway) | `domain/notificationGateway.js`: relay outbox theo `seq`, mock ghi vào hộp thư giả lập | B |
| AC-07 | Bảng điều hành KPI (Ops Dashboard) | `domain/kpi.js` + `public/` tab Quản lý | A, B |
| AC-EXT-01 | Hệ thống bán hàng của shop | dữ liệu seed | ngoài phạm vi |
| AC-EXT-02 | Nhà cung cấp SMS / Zalo OA | mock | ngoài phạm vi |

### 3.2 Application Service ↔ API (khớp 1–1)

| Mã | Tên hiển thị | Endpoint | Vai trò được gọi | Component |
|---|---|---|---|---|
| AS-01 | Gán đơn vào ca | `POST /api/shifts/:shiftId/assignments` | dispatcher | AC-02 |
| AS-02 | Bắt đầu lần giao | `POST /api/orders/:orderId/attempts` | courier | AC-01 |
| AS-03 | Ghi POD | `POST /api/orders/:orderId/pod` | courier | AC-01 |
| AS-04 | Ghi giao thất bại | `POST /api/orders/:orderId/failures` | courier | AC-01, AC-05 |
| AS-05 | Hẹn lại lịch giao | `GET` (xem ca còn chỗ) và `POST` (đặt ca) `/api/orders/:orderId/reschedule` | customer, care | AC-05, AC-02 |
| AS-06 | Duyệt ngoại lệ ngân sách | `POST /api/orders/:orderId/budget-exceptions` | manager | AC-05 |
| AS-07 | Yêu cầu hoàn hàng | `POST /api/orders/:orderId/return` | manager, system | AC-01 |
| AS-08 | Xác nhận nhập kho (hàng hoàn hoặc kiện thu hồi) | `POST /api/receipts` | hub | AC-01 |
| AS-09 | Tra cứu nhật ký đơn | `GET /api/orders/:orderId/events` | mọi vai trò | AC-01 |
| AS-10 | Báo cáo KPI | `GET /api/kpi` | manager | AC-07 |
| AS-11 | Cấu hình chính sách vận hành | `POST /api/admin/policy` | manager | AC-05, AC-02 |
| AS-12 | Phân cụm và sắp xếp điểm dừng theo ca | `POST /api/shifts/:shiftId/route-plan` | dispatcher | AC-03 |
| AS-13 | Tạo đơn đổi | `POST /api/orders/:orderId/exchanges` | dispatcher | AC-01 |

Ghi chú về ba dịch vụ đặc biệt:

- **AS-01** nhận `{ orderId }` (một đơn) hoặc `{ orderIds: [...] }` (gán lô). Gán lô chỉ là nhiều lệnh AS-01 độc lập trong một request: mỗi đơn là một giao dịch riêng, đơn bị từ chối không làm hỏng đơn khác; kết quả trả về theo từng đơn.
- **AS-08** nhận thân `{ kind: "RETURN", orderId }` hoặc `{ kind: "COLLECT", collectId }`. Cả hai đều cần `receiptNo`.
- **AS-11** nhận `{ policy: { … }, shifts: { "<shiftId>": courierCount } }`. Sức chứa ca = `courierCount × 30` điểm dừng (GD-04). Không được hạ sức chứa xuống dưới số chỗ đã đặt (R1); khi đổi tỷ lệ dự phòng thì `retryReserve` của mọi ca Tối được tính lại.
- **AS-05** là một tài nguyên với hai động từ, vẫn giữ quy tắc 1 AS ↔ 1 endpoint:
  - `GET` trả **chỉ các ca còn chỗ cho đơn giao lại** trong hạn hẹn (`rescheduleHorizonDays`), tính theo DO-LEDGER (xem quy tắc chỗ dự phòng ở mục 3.4);
  - `POST` nhận `{ shiftId }` hoặc `{ preferredSlot }`. Kết quả là `BOOKED` (sang `ASSIGNED`) hoặc `QUEUED` (sang `PENDING_REASSIGN`), xem #9 và #10 ở mục 5.1.
- **AS-12** chỉ sắp xếp các đơn đã `ASSIGNED` vào ca. Nó **không đổi trạng thái đơn** và không chạm sổ sức chứa, nên không thể làm vi phạm R1. Kết quả ghi vào DO-ROUTE.
- **AS-13** tạo một đơn mới loại `EXCHANGE`. Đơn đổi đi qua BP-01 như mọi đơn, nghĩa là **cũng tiêu thụ sức chứa ca** (điểm A×B).

Prototype có thêm bảy **endpoint công cụ demo**, không phải Application Service và không có trên mô hình: `GET /api/state` (xem toàn bộ trạng thái), `GET /api/mailbox` (hộp thư giả lập), `POST /api/demo/reset` (về `data/seed.json`), `POST /api/demo/clock` (tua đồng hồ giả lập; bộ hẹn giờ #11, #12, #14, #16 chạy theo thứ tự hạn), `POST /api/demo/notifier` (giả lập nhà cung cấp tin nhắn lỗi, ADR-003), `GET /api/stream` (luồng Server-Sent Events: sau mỗi lệnh POST thành công phát số phiên bản dữ liệu để laptop và điện thoại cùng tải lại; kèm số thiết bị đang mở; thêm `?since=<số phiên bản>` thì trả JSON các thay đổi sau phiên bản đó, để màn hình hỏi định kỳ khi proxy hay đường hầm giữ luồng lại) và `GET /api/demo/hosts` (địa chỉ mạng LAN và địa chỉ công khai, lấy từ `PUBLIC_URL` hoặc `RENDER_EXTERNAL_URL` của Render, để sinh mã QR cho điện thoại). Luồng đồng bộ chỉ báo "có thay đổi", dữ liệu vẫn đọc qua `GET /api/state`, nên không thêm đường ghi nào ngoài 13 AS. Vai trò gửi qua header `X-Role` (`dispatcher`, `courier`, `customer`, `care`, `manager`, `hub`), người thao tác qua `X-Actor`.

### 3.3 Data Object

| Mã | Tên hiển thị | Tên kỹ thuật | Thuộc tính chính |
|---|---|---|---|
| DO-ORDER | Đơn giao | `Order` | id, **orderType** (`DELIVERY` \| `EXCHANGE`), parentOrderId, exchangeOrderId, status, shiftId, **preferredSlot** (`SANG` \| `CHIEU` \| `TOI` \| `ANY`), owner, deadline, attemptCount, retrySpent, lastReasonCode |
| DO-SHIFT | Ca giao | `Shift` | id, date, slot (SANG/CHIEU/TOI), courierCount |
| DO-LEDGER | Sổ sức chứa ca | `CapacityLedger` | shiftId, capacity, reservedNew, reservedRetry, retryReserve |
| DO-ROUTE | Tuyến | `Route` | id, district, shiftId, stops[] (orderId, seq) |
| DO-ATTEMPT | Lần giao | `DeliveryAttempt` | orderId, no, courierId, shiftId, cost, result, reasonCode |
| DO-POD | Bằng chứng giao (POD) | `ProofOfDelivery` | orderId, otpCode, photoRef, collectId (chỉ có ở đơn đổi), at |
| DO-COLLECT | Kiện thu hồi | `CollectedParcel` | id, exchangeOrderId, originalOrderId, status (`COLLECTED` \| `RECEIVED_AT_HUB`), receiptNo |
| DO-BUDGET | Ngân sách giao lại | `RetryBudget` | orderId, limit, spent, exceptionApprovedBy |
| DO-POLICY | Chính sách giao lại | `RetryPolicy` | costPerAttempt, retryBudget, rescheduleTimeoutH, decisionTimeoutH, rescheduleHorizonDays, **eveningRetryReserveRatio**, rules[] |
| DO-EVENT | Sự kiện đơn | `OrderEvent` | seq, orderId, type, fromStatus, toStatus, actorRole, at, data |
| DO-RECEIPT | Biên nhận kho | `HubReceipt` | receiptNo, kind (`RETURN` \| `COLLECT`), refId, hubClerk, at |

**Cơ chế đổi hàng 1–1:**

1. Shop yêu cầu đổi một đơn `DELIVERY` đã `DELIVERED`. Điều phối gọi AS-13.
2. Hệ thống sinh đơn `EXCHANGE` mới (trạng thái `CREATED`) và ghi liên kết hai chiều qua `parentOrderId` / `exchangeOrderId`. Mỗi đơn gốc chỉ có tối đa một đơn đổi.
3. Khi giao đơn đổi, shipper phải thu kiện cũ (T-02.4). POD của đơn đổi **bắt buộc có `collectId`**. Ghi POD thành công thì sinh một DO-COLLECT ở trạng thái `COLLECTED`.
4. Thủ kho nhập kiện thu hồi qua AS-08 `kind: COLLECT`. DO-COLLECT chuyển `RECEIVED_AT_HUB`.
5. Đơn đổi bị giao thất bại thì đi qua BP-03 giống mọi đơn: dùng ngân sách giao lại của chính nó, và nếu phải hoàn thì cả hàng mới về kho, kiện cũ vẫn ở chỗ khách.

### 3.4 Quy tắc sổ sức chứa và chỗ dự phòng ca Tối (A×B)

Định nghĩa:

- **Đơn giao lại** là đơn có `attemptCount ≥ 1`. **Đơn mới** là đơn có `attemptCount = 0`, gồm cả đơn đổi chưa giao lần nào.
- `reserved = reservedNew + reservedRetry`.
- Với ca `TOI`: `retryReserve = floor(capacity × eveningRetryReserveRatio)`. Với ca `SANG` và `CHIEU`: `retryReserve = 0`.

| Loại đơn | Được đặt chỗ khi |
|---|---|
| Đơn mới | `reserved < capacity` **và** `reservedNew < capacity − retryReserve` |
| Đơn giao lại | `reserved < capacity` (được dùng cả phần dự phòng) |

Hai hệ quả:

- **R1 vẫn tuyệt đối:** `reserved` không bao giờ vượt `capacity`, với mọi giá trị của tỷ lệ dự phòng.
- **Tỷ lệ dự phòng chỉ chia lại chỗ trong ca Tối** giữa đơn mới và đơn giao lại, không tạo thêm chỗ. Đặt tỷ lệ cao thì đơn giao lại hẹn được Tối, nhưng đổi lại nhiều đơn mới muốn giao Tối bị đẩy sang hàng chờ. Điểm cân bằng được phân tích ở Chương 9 và kiểm chứng ở S4.

Ca Tối có sức chứa nhỏ nhất vì chỉ dài 3 giờ và ít shipper nhận ca (GD-21). Đây lại là ca mà khách vắng giờ hành chính muốn hẹn lại nhất (GD-22). Đó là điểm va chạm A×B cụ thể nhất của hệ thống.

## 4. Technology layer

| Mã | Loại | Tên hiển thị | Trong prototype |
|---|---|---|---|
| TN-01 | Node | Cụm máy chủ ứng dụng (container) | 1 tiến trình `node server.js` |
| TN-02 | System Software | CSDL quan hệ (PostgreSQL) | bộ nhớ trong + `data/seed.json` |
| TN-03 | System Software | Hàng đợi sự kiện (message broker) | mảng outbox trong bộ nhớ |
| TN-04 | Device | Điện thoại Android của shipper | trình duyệt, tab Shipper |
| TN-05 | Node (bên ngoài) | Dịch vụ SMS / Zalo OA | hộp thư giả lập |

## 5. Trạng thái đơn (`DO-ORDER.status`)

| Mã kỹ thuật | Tên hiển thị | Chủ (owner) mặc định | Phạm vi |
|---|---|---|---|
| `CREATED` | Mới tạo | dispatcher | CORE |
| `PENDING_REASSIGN` | Chờ phân lại (tràn ca hoặc hết ca chưa giao) | dispatcher, hạn = đầu ca kế | A |
| `ASSIGNED` | Đã gán ca | courier của ca | A |
| `OUT_FOR_DELIVERY` | Đang giao | courier → dispatcher khi hết ca chưa có kết quả (#17) | CORE |
| `DELIVERED` | Đã giao | – (kết thúc) | CORE |
| `FAILED` | Giao thất bại (trạng thái trung gian, hệ thống đánh giá ngay) | system | B |
| `AWAITING_RESCHEDULE` | Chờ khách hẹn lại | customer → care sau 24h | B |
| `AWAITING_DECISION` | Chờ quyết định ngoại lệ ngân sách | manager, hạn 4h | B |
| `RETURN_REQUESTED` | Chờ hoàn về kho | hub | CORE |
| `RETURNED` | Đã hoàn về kho | – (kết thúc) | CORE |

### 5.1 Bảng chuyển trạng thái (lệnh thành công)

| # | Từ | Lệnh | Vai trò | Điều kiện (guard) | Sang | R |
|---|---|---|---|---|---|---|
| 1 | CREATED, PENDING_REASSIGN | AS-01 | dispatcher | Ca còn chỗ cho loại đơn này (mục 3.4) → tăng `reservedNew` hoặc `reservedRetry` | ASSIGNED; xóa preferredSlot | R1 |
| 2 | CREATED | AS-01 | dispatcher | Ca hết chỗ cho loại đơn này | PENDING_REASSIGN; owner = dispatcher; deadline = đầu ca kế | R1, R4 |
| 3 | ASSIGNED | AS-02 | courier | Ca của đơn đang chạy | OUT_FOR_DELIVERY; `attemptCount + 1`; từ lần thứ 2 trở đi thì `retrySpent += costPerAttempt` | R2 |
| 4 | OUT_FOR_DELIVERY | AS-03 | courier | Có POD; nếu `EXCHANGE` thì POD phải có `collectId` | DELIVERED; với `EXCHANGE` sinh DO-COLLECT `COLLECTED` | R3 |
| 5 | OUT_FOR_DELIVERY | AS-04 | courier | Có mã `RC-*` | FAILED, rồi hệ thống chạy ngay T-03.1 (#6–#8) | R2 |
| 6 | FAILED | T-03.1 (tự động) | system | Lý do cho phép giao lại **và** `limit − spent ≥ costPerAttempt` | AWAITING_RESCHEDULE; gửi liên kết hẹn (T-03.2) | R2 |
| 7 | FAILED | T-03.1 (tự động) | system | Lý do cho phép giao lại **và** ngân sách không đủ | AWAITING_DECISION; owner = manager; deadline = +4h | R2, R4 |
| 8 | FAILED | AS-07 (tự động) | system | Lý do `RC-REFUSED` | RETURN_REQUESTED | R2 |
| 9 | AWAITING_RESCHEDULE | AS-05 `POST { shiftId }` | customer, care | Ca được chọn vẫn còn chỗ cho đơn giao lại lúc ghi (mục 3.4) → `reservedRetry + 1` | ASSIGNED; kết quả `BOOKED` | R1, R2 |
| 10 | AWAITING_RESCHEDULE | AS-05 `POST { shiftId }` hoặc `POST { preferredSlot }` | customer, care | (a) ca vừa bị lấp đầy do tranh chấp đúng lúc bấm, **hoặc** (b) không còn ca nào thuộc khung khách muốn trong hạn hẹn, khách chọn "ưu tiên khung này, L&T Express xếp khi có chỗ" (`preferredSlot` có thể là `ANY`) | PENDING_REASSIGN; ghi `preferredSlot`; owner = dispatcher; deadline = đầu ca gần nhất thuộc `preferredSlot`; kết quả `QUEUED` với lý do `CAPACITY_FULL` | R1, R4 |
| 11 | AWAITING_RESCHEDULE | timer 24h | system | Khách không phản hồi | (giữ trạng thái) owner = care; deadline = +24h (T-03.3) | R4 |
| 12 | AWAITING_RESCHEDULE | AS-07 (timer 48h) | system | CSKH cũng không liên hệ được | RETURN_REQUESTED | R4 |
| 13 | AWAITING_DECISION | AS-06 | manager | Đơn chưa dùng ngoại lệ → `limit += costPerAttempt`, ghi người duyệt | AWAITING_RESCHEDULE; gửi liên kết hẹn | R2, R4 |
| 14 | AWAITING_DECISION | AS-07 | manager; hoặc system khi quá hạn 4h | Không duyệt | RETURN_REQUESTED | R2, R4 |
| 15 | RETURN_REQUESTED | AS-08 `kind: RETURN` | hub | Có `receiptNo` | RETURNED | R3 |
| 16 | ASSIGNED | timer hết ca (EV-02.5) | system | Ca của đơn đã kết thúc mà shipper chưa nhận hàng (chưa có AS-02) | PENDING_REASSIGN; `preferredSlot` = khung của ca vừa hết; owner = dispatcher; deadline = đầu ca gần nhất cùng khung; `attemptCount`, `retrySpent` giữ nguyên | R1, R4 |
| 17 | OUT_FOR_DELIVERY | timer hết ca (EV-02.7) | system | Ca của đơn đã kết thúc mà shipper chưa ghi POD hay thất bại (owner vẫn là courier) | (giữ trạng thái) owner = dispatcher; deadline = đầu ca kế; `attemptCount`, `retrySpent`, sổ ca giữ nguyên | R4 |

Các quy tắc đi kèm bảng:

- `RETURN_REQUESTED` **chỉ** được tạo qua AS-07 (#8, #12, #14). AS-06 không còn tác động lên `RETURN_REQUESTED`, nên không xảy ra xung đột giữa quyết định của Quản lý và biên nhận của Thủ kho.
- Mỗi chuyển trạng thái ghi **đúng một** DO-EVENT. Thay đổi owner ở #11 và #17 cũng ghi một sự kiện. Riêng AS-04 sinh hai sự kiện (ghi thất bại, quyết định chính sách) vì gồm hai chuyển trạng thái.
- Trường `type` của DO-EVENT trong prototype: #1 `SHIFT_ASSIGNED`, #2 `SHIFT_OVERFLOW_QUEUED`, #3 `ATTEMPT_STARTED`, #4 `POD_RECORDED`, #5 `DELIVERY_FAILED`, #6 `RESCHEDULE_LINK_REQUESTED`, #7 `BUDGET_DECISION_REQUIRED`, #8/#12/#14 `RETURN_REQUESTED` (phân biệt bằng trường `transition`), #9 `RESCHEDULE_BOOKED`, #10 `RESCHEDULE_QUEUED`, #11 `OWNER_ESCALATED`, #13 `BUDGET_EXCEPTION_APPROVED`, #15 `RETURN_RECEIVED`, #16 `SHIFT_ENDED_REQUEUED`, #17 `SHIFT_ENDED_UNREPORTED`. Hai sự kiện không đổi trạng thái (`transition = null`): `EXCHANGE_CREATED` (AS-13, ghi trên đơn gốc) và `COLLECT_RECEIVED` (AS-08 `kind: COLLECT`, ghi trên đơn đổi).
- #16 không phải lần giao thất bại: không có lượt giao nên không trừ ngân sách giao lại, đơn mới vẫn là đơn mới. Chỗ đã đặt ở ca vừa hết giữ nguyên trong sổ (ca đã đóng, không ai đặt được nữa); đơn đặt chỗ mới qua AS-01 như mọi đơn ở hàng chờ. Đơn đã nhận hàng (`OUT_FOR_DELIVERY`) khi hết ca không bị #16 chạm tới mà đi #17: đơn vẫn đang giao, nhưng người chịu trách nhiệm chuyển sang điều phối với hạn là đầu ca kế, để đối soát với shipper (hàng còn trên xe, đã giao mà quên ghi, hay đã thất bại). Timer #17 chỉ chạy một lần. Shipper vẫn ghi POD hoặc thất bại sau giờ ca; quá hạn mà vẫn chưa có kết quả thì KPI báo đỏ, giống đơn tràn ca quá hạn.
- "Đầu ca kế" ở #2 và "đầu ca gần nhất thuộc `preferredSlot`" ở #10, #16 tính theo lịch ca (GD-03), không phụ thuộc ca đã được khai báo trong dữ liệu hay chưa.
- Ngoài bảng này còn có các lệnh không đổi trạng thái đơn:
  - AS-12 sắp xếp điểm dừng, ghi vào DO-ROUTE;
  - AS-13 tạo đơn đổi, sinh đơn mới ở `CREATED`; đơn gốc giữ `DELIVERED` và ghi một sự kiện liên kết;
  - AS-08 `kind: COLLECT`: DO-COLLECT `COLLECTED → RECEIVED_AT_HUB`.

### 5.2 Quy tắc từ chối (lệnh không thành công: không đổi dữ liệu, 0 sự kiện)

| Trường hợp | Mã lỗi | Trạng thái giữ nguyên |
|---|---|---|
| Vai trò không được gọi lệnh | `ERR_ROLE` | mọi trạng thái |
| Trạng thái không cho phép lệnh | `ERR_STATE` | mọi trạng thái |
| Điều phối gán đơn đang `PENDING_REASSIGN` vào ca đã hết chỗ cho loại đơn đó | `ERR_CAPACITY_FULL` | PENDING_REASSIGN; owner, deadline, preferredSlot không đổi |
| Ca không tồn tại | `ERR_SHIFT_UNKNOWN` | – |
| POD trống | `ERR_POD_REQUIRED` | OUT_FOR_DELIVERY |
| POD của đơn đổi thiếu `collectId` | `ERR_COLLECT_REQUIRED` | OUT_FOR_DELIVERY |
| Đơn đã dùng hết lượt ngoại lệ | `ERR_EXCEPTION_USED` | AWAITING_DECISION |
| Đơn gốc đã có đơn đổi, hoặc không phải `DELIVERY` đã `DELIVERED` | `ERR_EXCHANGE_EXISTS` / `ERR_STATE` | DELIVERED |
| Thiếu số biên nhận kho | `ERR_RECEIPT_REQUIRED` | RETURN_REQUESTED / COLLECTED |

Ngoài 9 mã nghiệp vụ trên, tầng API có **hai mã kỹ thuật** (lỗi giao tiếp, không phải quy tắc nghiệp vụ, không có trong BPMN), cũng theo quy tắc không đổi dữ liệu và 0 sự kiện:

| Trường hợp | Mã lỗi | HTTP |
|---|---|---|
| Đơn, kiện thu hồi hoặc endpoint không tồn tại | `ERR_NOT_FOUND` | 404 |
| Thân request không phải JSON object, thiếu hoặc sai tham số (mã `RC-*` lạ, `preferredSlot` lạ, chính sách sai kiểu, ca đã kết thúc hoặc ngoài hạn hẹn, trùng số biên nhận) | `ERR_BAD_REQUEST` | 400 |

Mã HTTP của 9 mã nghiệp vụ: `ERR_ROLE` 403; `ERR_SHIFT_UNKNOWN` 404; `ERR_STATE`, `ERR_CAPACITY_FULL`, `ERR_EXCEPTION_USED`, `ERR_EXCHANGE_EXISTS` 409; `ERR_POD_REQUIRED`, `ERR_COLLECT_REQUIRED`, `ERR_RECEIPT_REQUIRED` 422.

Nguyên tắc chung: **ca đầy không bao giờ làm đơn "rơi" khỏi hệ thống.** Tùy vị trí của đơn mà hệ quả khác nhau:

| Đơn đang ở | Gặp ca đầy thì |
|---|---|
| `CREATED` (AS-01) | Chuyển `PENDING_REASSIGN` (#2) |
| `AWAITING_RESCHEDULE` (AS-05) | Chuyển `PENDING_REASSIGN` kèm `preferredSlot` (#10), trả `QUEUED / CAPACITY_FULL` |
| `PENDING_REASSIGN` (AS-01) | **Đã ở hàng chờ**, nên lệnh bị từ chối `ERR_CAPACITY_FULL` và đơn ở nguyên chỗ, không rơi vào `ERR_STATE` |

Hết ca cũng không làm đơn rơi: đơn còn `ASSIGNED` khi ca đóng tự về hàng chờ (#16).

`ERR_*` luôn có nghĩa "không đổi dữ liệu". Vì vậy ở #10 kết quả trả về là `QUEUED` với lý do `CAPACITY_FULL`, không phải `ERR_CAPACITY_FULL`: lệnh của khách *thành công* theo nghĩa đơn đã được xếp hàng có chủ.

Khi phân lại, điều phối xem `preferredSlot` để ưu tiên. Gán khác khung khách muốn vẫn được phép (khi khách để `ANY`, hoặc khi buộc phải làm), nhưng nhật ký ghi lại lựa chọn đó. Lý do: giao ngoài khung khách có nhà làm tăng khả năng thất bại lần nữa và tốn ngân sách (R2).

## 6. Mã lý do thất bại

| Mã | Tên hiển thị | Chính sách mặc định |
|---|---|---|
| `RC-ABSENT` | Khách vắng nhà | Giao lại nếu còn ngân sách |
| `RC-BAD-ADDRESS` | Sai hoặc thiếu địa chỉ | Giao lại nếu còn ngân sách; CSKH xác minh trước |
| `RC-REFUSED` | Khách từ chối nhận | Hoàn ngay, không dùng ngân sách |

## 7. Quyết định, kịch bản, lộ trình, rủi ro

| Mã | Tên | Phạm vi |
|---|---|---|
| ADR-001 | Bảo đảm không vượt sức chứa ca | A |
| ADR-002 | Chính sách giao lại có ngân sách | B |
| ADR-003 | Kiểu tích hợp giữa Điều phối, Tối ưu tuyến và Thông báo khách | A×B |
| ADR-004 | Lưu trạng thái đơn kèm nhật ký sự kiện | CORE |
| S1 | Giao thành công có POD; sau đó tạo đơn đổi, giao đơn đổi có thu hồi và nhập kho kiện cũ | CORE |
| S2 | Ca đầy: đơn mới vào hàng chờ phân lại; gán lại vào ca đầy bị `ERR_CAPACITY_FULL`; gán vào ca còn chỗ thành công | A |
| S3 | Khách vắng ở lần đi giao 1, 2 và 3 (lần đầu + 2 lần giao lại). Sau lần thứ 3, `retrySpent = 36.000đ`, cạn ngân sách → `AWAITING_DECISION` → quản lý không duyệt → hoàn kho có biên nhận | B, A×B |
| S4 | Thử thay đổi giả định: giảm sức chứa 20%, hạ ngân sách còn 18.000đ, hoặc đổi `eveningRetryReserveRatio` (0 so với 0,25), rồi chạy lại S2, S3, S5 và so sánh KPI | A, B, A×B |
| S5 | Va chạm ca Tối: khách vắng giờ hành chính → mở trang hẹn lại chỉ thấy ca còn chỗ → chọn Tối nhưng chỗ vừa hết (tranh chấp) → `QUEUED`, đơn vào `PENDING_REASSIGN` với `preferredSlot = TOI` → điều phối gán vào ca Tối kế tiếp nhờ phần dự phòng | A×B |
| PL-0 | Baseline: điều phối bằng Excel và Zalo | – |
| PL-1 | Transition 1: mã đơn thống nhất, nhật ký sự kiện, POD | CORE |
| PL-2 | Transition 2: sổ sức chứa và phân tuyến theo ca | A |
| PL-3 | Target: chính sách giao lại có ngân sách, hẹn lại với khách, đổi hàng có thu hồi | B |
| RK-01 | Số shipper khai báo cho ca sai lệch với thực tế (vắng, nghỉ đột xuất) | A |
| RK-02 | Đơn hẹn lại dồn vào ca Tối vượt phần dự phòng | A×B |
| RK-03 | Ngân sách giao lại quá chặt làm tăng hoàn hàng và mất shop | B |
| RK-04 | Khách không mở liên kết hẹn lại trong SMS | B |
| RK-05 | Nhà cung cấp SMS / Zalo OA nghẽn hoặc lỗi kéo dài | B |
| RK-06 | Điều phối viên và shipper phản kháng khi bỏ Excel và nhóm Zalo | CORE |
| RK-07 | Lộ số điện thoại hoặc ảnh trong POD | CORE |
| RK-08 | Tranh chấp khóa dòng DO-LEDGER khi gán lô đầu ca | A |

### 7.1 Gap và Work Package (view Implementation & Migration)

| Mã | Tên | Nối |
|---|---|---|
| GAP-01 | Chưa có mã đơn thống nhất và nhật ký sự kiện | PL-0 → PL-1 |
| GAP-02 | Chưa có bằng chứng giao hàng số | PL-0 → PL-1 |
| GAP-03 | Chưa có sổ sức chứa ca | PL-1 → PL-2 |
| GAP-04 | Chưa phân tuyến theo ca | PL-1 → PL-2 |
| GAP-05 | Chưa có giao lại theo ngân sách và hẹn lại với khách | PL-2 → PL-3 |
| GAP-06 | Chưa có đổi hàng có thu hồi và bảng KPI | PL-2 → PL-3 |
| WP-01 | Triển khai Quản lý đơn, nhật ký sự kiện và POD | PL-1 |
| WP-02 | Triển khai sổ sức chứa ca và phân tuyến theo ca | PL-2 |
| WP-03 | Triển khai chính sách giao lại và hẹn lại với khách | PL-3 |
| WP-04 | Triển khai đổi hàng có thu hồi và bảng KPI | PL-3 |

Mỗi plateau *aggregate* các thành phần ứng dụng mà nó đưa vào:

| Plateau | Thành phần |
|---|---|
| PL-0 | BL-04, BL-05 |
| PL-1 | AC-01, AC-04 |
| PL-2 | AC-02, AC-03 |
| PL-3 | AC-05, AC-06, AC-07 |

Quan hệ trên view:

- Gap và Work Package nối với plateau bằng *association*;
- các plateau nối nhau bằng *triggering*;
- các work package nối nhau bằng *triggering*.

## 8. Tiêu chí chấm ADR (khóa ở Chương 4 báo cáo)

**Bước 0: điều kiện loại (gate).** Phương án vi phạm ràng buộc cứng của ADR thì bị loại trước khi chấm điểm. Ràng buộc cứng của từng ADR:

| ADR | Ràng buộc cứng |
|---|---|
| ADR-001 | R1 / NFR-A1. Cả 3 phương án ứng viên đều phải đạt 0 vượt sức chứa |
| ADR-002 | R2 / NFR-B1 |
| ADR-003 | NFR-B3 |
| ADR-004 | NFR-T1 |

**Thang điểm:** 1–5 cho mỗi tiêu chí. Điểm tổng = Σ trọng số × điểm.

| Mã | Tiêu chí | Trọng số |
|---|---|---:|
| TC-1 | Mức đáp ứng yêu cầu xương sống R1–R4 và NFR liên quan, vượt trên mức tối thiểu của gate | 30% |
| TC-2 | Khả năng thay đổi chính sách và chịu biến động tải mà không sửa code (NFR-B4) | 20% |
| TC-3 | Độ phức tạp triển khai và vận hành đối với một đơn vị 3 quận, đội IT nhỏ | 20% |
| TC-4 | Hiệu năng và khả năng mở rộng ở cao điểm (NFR-A2) | 15% |
| TC-5 | Khả năng truy vết và kiểm chứng (NFR-T1, kiểm thử được trên prototype) | 15% |

**Quy tắc phân xử:**
- Hai phương án chênh nhau dưới 0,3 điểm thì coi là hòa và quyết theo TC-1, rồi đến TC-3.
- Mỗi ADR báo cáo thêm **độ nhạy**: phương án thắng có còn thắng khi bất kỳ trọng số nào thay đổi ±10 điểm phần trăm hay không.
