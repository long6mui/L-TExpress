# Ma trận truy vết R1–R4

> Đề yêu cầu tối thiểu 3 yêu cầu truy vết xuyên các mô hình; nhóm làm 4.
> Mỗi ô ghi **mã trong glossary**. Ô ☐ là phần đã lên kế hoạch nhưng hiện vật chưa tồn tại; đổi thành ☑ khi hiện vật đã có và đã kiểm.
> Đọc theo hai chiều: từ trái sang phải (mục tiêu → bằng chứng), và từ phải sang trái (test fail → mục tiêu nào bị ảnh hưởng).

## 1. Chiều xuôi: mục tiêu → bằng chứng

| | R1 · Không vượt sức chứa ca | R2 · Giao lại trong ngân sách | R3 · Kết thúc phải có bằng chứng | R4 · Đơn tồn đọng có chủ và hạn |
|---|---|---|---|---|
| Phạm vi | A | B | CORE | A×B |
| Driver / Goal | DRV-01 → GOAL-01 ☑ | DRV-02 → GOAL-02 ☑ | DRV-03 → GOAL-03 ☑ | AST-01, AST-02 → GOAL-01, GOAL-03 ☑ |
| Stakeholder | SH-03, SH-04 ☑ | SH-07, SH-02 ☑ | SH-02, SH-04, SH-05 ☑ | SH-03, SH-06, SH-07 ☑ |
| FR | FR-03, FR-07, FR-13 ☑ | FR-07, FR-08, FR-11 ☑ | FR-05, FR-09, FR-14 ☑ | FR-03, FR-07, FR-10, FR-11, FR-15 ☑ |
| NFR | NFR-A1, NFR-A2 ☑ | NFR-B1, NFR-B4 ☑ | NFR-T1, NFR-S1 ☑ | NFR-A3, NFR-AB1 ☑ |
| Business process / task | BP-01: T-01.2, G-01.1, T-01.5 ☑ | BP-02: T-02.1, T-02.3; BP-03: T-03.1, G-03.3, G-03.1, G-03.5, T-03.4, EV-03.9, G-03.2, T-03.5 ☑ | BP-01: T-01.6; BP-02: T-02.2, T-02.4, G-02.3, T-02.5; BP-03: T-03.6 ☑ | BP-01: T-01.3, T-01.4; BP-02: EV-02.5, EV-02.7, T-02.7, G-02.4, EV-02.9; BP-03: E-03.1, M-03.3, T-03.3, EV-03.8, G-03.4, T-03.7, T-03.4, T-03.5 ☑ |
| Business service | BS-01 ☑ | BS-02 ☑ | BS-03 ☑ | BS-01, BS-02 ☑ |
| Application service | AS-01, AS-12 ☑ | AS-02, AS-04, AS-05, AS-06, AS-07, AS-11, AS-14 ☑ | AS-03, AS-08, AS-09, AS-13 ☑ | AS-01, AS-05, AS-07, AS-10, AS-14 ☑ |
| Application component | AC-02, AC-03 ☑ | AC-05 ☑ | AC-01 ☑ | AC-02, AC-07 ☑ |
| Data object | DO-LEDGER (reservedNew, reservedRetry, retryReserve), DO-ROUTE ☑ | DO-BUDGET, DO-POLICY ☑ | DO-POD, DO-COLLECT, DO-RECEIPT, DO-EVENT ☑ | DO-ORDER (owner, deadline, preferredSlot), DO-POLICY (eveningRetryReserveRatio) ☑ |
| Trạng thái liên quan | ASSIGNED, PENDING_REASSIGN ☑ | AWAITING_RESCHEDULE, AWAITING_DECISION, RETURN_REQUESTED ☑ | DELIVERED, RETURNED ☑ | PENDING_REASSIGN, AWAITING_RESCHEDULE, AWAITING_DECISION, OUT_FOR_DELIVERY sau hết ca (#17), đối soát về hàng chờ (#18) ☑ |
| ADR | ADR-001 ☑ | ADR-002 ☑ | ADR-004 ☑ | ADR-001, ADR-002, ADR-003 ☑ |
| Endpoint | `POST /api/shifts/:shiftId/assignments`, `…/route-plan`, `GET /api/orders/:orderId/reschedule` ☑ | `POST /api/orders/:orderId/failures`, `…/reschedule`, `…/budget-exceptions`, `…/return`, `POST /api/admin/policy` ☑ | `POST /api/orders/:orderId/pod`, `…/exchanges`, `POST /api/receipts`, `GET …/events` ☑ | `GET /api/kpi` (đơn tràn theo khung, quá hạn, chờ quyết định, hẹn đúng khung, KPI theo shipper), `POST /api/orders/:orderId/reconcile` ☑ |
| Module code | `domain/capacityLedger.js` (`tryReserve`), `domain/routePlanner.js` ☑ | `domain/retryPolicy.js` (`evaluate`), `config/policy.json`, `domain/notificationGateway.js`; bằng chứng thất bại (GD-26) và khiếu nại trong `orderStateMachine.js` ☑ | `domain/orderStateMachine.js` (`recordPod` kiểm OTP, `confirmReceipt`, `createExchange`) ☑ | `domain/orderStateMachine.js` (owner, deadline, `advanceClock`, `reconcile`), `domain/kpi.js` ☑ |
| Kịch bản / test | S2, S4a, S4c, S5; `domain.test.js` mục R1 (gán đồng thời, 2.000 dãy ngẫu nhiên); `api.test.js` gán song song qua HTTP; `bench.test.js` NFR-A2 ☑ | S3, S4b, S6; `domain.test.js` mục R2 (ngân sách, ngoại lệ, NFR-B4, bằng chứng, khiếu nại); outbox ADR-003 ☑ | S1, S6; `domain.test.js` mục R3 (OTP) và NFR-T1; `api.test.js` NFR-S1 (che số, OTP, token) ☑ | S2, S3, S5, S6; `domain.test.js` mục R4 (bộ hẹn giờ #11, #12, #14, hết ca #16, #17; QUEUED #10; đối soát #18) ☑ |
| Rủi ro | RK-01, RK-02, RK-08 ☑ | RK-03, RK-04, RK-05 ☑ | RK-06, RK-07 ☑ | RK-02, RK-04 ☑ |
| Màn hình demo | Tab Điều phối: thanh sức chứa ca (mới / giao lại / dự phòng), tuyến đã sắp ☑ | Tab Shipper (bằng chứng thất bại), Khách hẹn lại (khiếu nại), Quản lý (duyệt ngoại lệ, chính sách) ☑ | Tab Shipper (POD, mã kiện thu hồi), Thủ kho ☑ | Tab Điều phối (hàng chờ, thẻ đối soát #17), CSKH (sửa địa chỉ, đặt ca hộ), Quản lý (KPI theo shipper) ☑ |

## 2. Chiều ngược: phép thử phản biện

Dùng khi tập bảo vệ. Mỗi câu hỏi phải trả lời được bằng cách chỉ vào đúng các ô ở bảng trên.

| Câu hỏi | Lần ngược từ | Câu trả lời phải chỉ ra |
|---|---|---|
| "Test S2 fail thì mục tiêu nào bị ảnh hưởng?" | S2 | R1, R4 → GOAL-01 → SH-03, SH-04 |
| "Vì sao cần DO-BUDGET riêng mà không dùng `attemptCount`?" | DO-BUDGET | R2 → ADR-002: chi phí mỗi lần có thể khác nhau; NFR-B4 đổi chi phí không cần sửa code |
| "Bỏ ADR-001 thì yêu cầu nào không còn được bảo đảm?" | ADR-001 | R1, R4 → NFR-A1 |
| "Giao lại có đi qua sổ sức chứa không?" | AS-05 | R2 → chuyển trạng thái #9 → đặt chỗ như #1 → R1. Đây là điểm A×B |
| "Đơn đổi có chiếm sức chứa không?" | AS-13 | Đơn `EXCHANGE` bắt đầu ở `CREATED` → BP-01 → AS-01 → R1 |
| "AS-12 sắp xếp lại tuyến có thể làm vượt ca không?" | AS-12 | Không: AS-12 chỉ đọc các đơn đã `ASSIGNED`, không chạm DO-LEDGER |
| "Quản lý đang cân nhắc thì kho có nhận hoàn được không?" | AS-08 | Không: đơn ở `AWAITING_DECISION`; `RETURN_REQUESTED` chỉ được tạo qua AS-07 |
| "Khách hẹn Tối mà Tối vừa hết chỗ thì sao?" | AS-05 | Chuyển trạng thái #10 → `PENDING_REASSIGN` với `preferredSlot = TOI`, có owner và deadline → R4; không vi phạm R1 |
| "Tăng dự phòng ca Tối có tạo thêm chỗ không?" | DO-POLICY | Không: tổng số đơn phải chờ không đổi, chỉ đổi ai phải chờ (assumptions mục 3b) → Chương 8 |

## 3. Nhật ký cập nhật

| Ngày | Pha | Thay đổi |
|---|---|---|
| 2026-12-09 | P0 | Tạo khung: điền stakeholder và NFR từ `requirements.md`; các cột mô hình, ADR, code để ☐ |
| 2026-12-09 | P0.5 | Thêm hàng FR, Business service, Trạng thái. Bổ sung AS-07, AS-12, AS-13, DO-COLLECT, `AWAITING_DECISION`; endpoint nhập kho đổi thành `POST /api/receipts`; thêm 3 câu phản biện |
| 2026-12-09 | P0.5b | Va chạm ca Tối: AST-02, NFR-AB1, `preferredSlot`, chỗ dự phòng ca Tối, S5; AS-05 có GET/POST; ca đầy khi hẹn lại chuyển `QUEUED` thay vì từ chối |
| 2026-12-09 | P1 | Khung LaTeX `report/` và Chương 1–4 (10 trang). Thêm TC-1..5 vào glossary mục 8; thêm 2 chỉ số dẫn xuất KPI (54.000đ, 128%) vào `assumptions.md` mục 3. R1–R4 nằm ở Bảng 3.5, kịch bản S1–S5 ở Bảng 4.2 của báo cáo |
| 2026-12-09 | P2 | Sinh `models/lastmile.archimate` (99 phần tử, 153 quan hệ, 6 view V1–V6) và 3 file `models/bpmn/BPMN-0{1,2,3}-*.bpmn` bằng `tools/gen-models.mjs`; `tools/check-models.mjs` kiểm 0 lỗi. Glossary thêm BL-01..06 (mục 2.4), pool/làn, SYS, EV-*, M-* (mục 2.5), GAP-01..06, WP-01..04 (mục 7.1). Tóm tắt báo cáo viết lại bằng ngôn ngữ đời thường |
| 2026-12-09 | P2.1 | Mọi rẽ nhánh qua exclusive gateway: thêm G-02.3 (sau T-02.2), G-03.3 (sau T-03.1), G-03.4 (sau T-03.3); EV-02.4 đổi tên; `check-models.mjs` cấm task có hơn 1 luồng ra. V4, V5 xoay thành cột dọc để vừa trang A4. Đổi tên tổ chức thành Long Thành Express (L&T Express), mã ACT-LT |
| 2026-12-09 | P3 | `adr/ADR-001..004` theo MADR, điểm và độ nhạy ±10 điểm phần trăm tính bằng `tools/score-adr.mjs`; báo cáo Chương 5–7 và Phụ lục C; hình vẽ vector từ mô hình bằng `tools/gen-figures.mjs`. Các hàng Driver/Goal đến ADR ở mục 1 chuyển ☑ |
| 2026-12-09 | P4 | `prototype/`: domain (13 AS, 10 trạng thái, 15 chuyển, 9 mã lỗi + 2 mã kỹ thuật), `server.js`, giao diện 7 tab, kịch bản S1, S2, S3, S4a–c, S5 dạng dữ liệu dùng chung cho UI và test; `node --test` 47/47. Hàng Endpoint, Module, Kịch bản/test, Màn hình chuyển ☑. Glossary ghi thêm `ERR_NOT_FOUND`, `ERR_BAD_REQUEST`, thân AS-01 (lô) và AS-11, tên loại sự kiện, endpoint demo. Báo cáo: dời mục Phân tích khoảng cách sang Chương 10 cạnh view V6; Chương 1–7 còn 26 trang |
| 2026-12-09 | P5 | Báo cáo Chương 8–11 và Phụ lục A–E; RK-01..08 thêm vào glossary mục 7 (Bảng rủi ro ở Chương 10), hàng Rủi ro chuyển ☑. Ảnh demo bằng `tools/shoot-demo.mjs`; slide bảo vệ, `docs/defense-QA.md`, kiểm toán nhất quán `tools/check-consistency.mjs` |
| 2026-12-11 | P6 | Rà đơn treo: đơn `OUT_FOR_DELIVERY` lúc hết ca không có chủ xử lý → thêm #17 (owner = dispatcher, hạn = đầu ca kế), T-02.6, EV-02.7 (timer biên không ngắt), EV-02.8; KPI `unreported`; `advanceClock` đổi sang hàng đợi ưu tiên (hết ca 3.300 đơn từ khoảng 7 giây còn dưới 0,1 giây), thêm bước này vào `bench.test.js`; 66 phép thử |
| 2026-12-13 | P7 | Rà nghiệp vụ theo bản phản biện ngoài: GD-25 (ai trả chi phí giao lại: L&T chịu trong trần 36.000đ, shop trả phí hoàn, shipper không có tiền công theo lượt), GD-26 (bằng chứng báo thất bại). Thêm AS-14 và #18 (đối soát hết ca), OTP do hệ thống sinh và chỉ khách thấy, khiếu nại "tôi có ở nhà", đơn sai địa chỉ do CSKH xác minh (G-03.5, M-03.3, T-03.7), T-02.7/G-02.4 ở BPMN-02; mã lỗi `ERR_EVIDENCE_REQUIRED`, `ERR_OTP_INVALID`, `ERR_NOT_ATTEMPT_OWNER`, `ERR_ADDRESS_UNVERIFIED`, `ERR_LINK_INVALID`; FR-15; kịch bản S6. Vá bảo mật rẻ ở `server.js` (chặn vai trò system, demo chỉ quản lý cùng nguồn, header bảo mật, `/healthz`). `node --test` 90/90 |
| 2026-12-14 | P8 | Vá gói P0/P1 theo bản rà soát ngoài. Chi phí lượt giao lại chốt lúc mở quyền (`reservedCost`, DO-BUDGET) nên đổi chính sách qua AS-11 không làm đơn nào vượt trần; AS-11 không tính lại sổ ca đã kết thúc. #7 gửi liên kết khiếu nại: khách đặt được từ `AWAITING_DECISION` chỉ khi khiếu nại (#9, #10; EV-03.9 → EV-03.10). AS-02 `resendOtp` (tối đa 2 lần, sự kiện `OTP_RESENT`). #18 báo khách; AS-12 bỏ điểm dừng của đơn đã rời ca; AS-01 gán lô theo thứ tự ưu tiên ADR-001; CSKH chỉ sửa địa chỉ trong ba quận phục vụ; shipper cầm hàng vẫn thấy số khách sau #17 (NFR-S1). Mô hình: R4 → GOAL-01, AS-12 đọc DO-ORDER/DO-SHIFT, EV-02.9 terminate, EV-03.8 timer biên trên T-03.3, G-03.4 đổi tên, view V7 truy vết xuyên tầng. `node --test` 103/103 |
| 2026-12-15 | P9 | Hạ GD-09 từ 18.000đ xuống 10.000đ/lần giao (lương ca, kho, điều phối phân bổ cho một điểm dừng; xe và xăng shipper tự lo), trần GD-10/CON-02 còn 20.000đ (vẫn 2 lần giao lại). Cơ chế, điểm ADR và số lượt không đổi; chỉ đổi tiền: Bảng 3.2 còn 15,0 → 11,9 triệu/ngày, tiết kiệm ròng 3,1 triệu; ADR-002 PA2/PA3 8,6/6,9 triệu. `policy.json`, kịch bản S3/S4b/S6 và test cập nhật theo |
| 2026-12-15 | P10 | Viết lại báo cáo cho dễ đọc: phần chính gọi bằng tên thay cho mã (chỉ giữ R1–R4, S1–S6, ADR-001..004), gộp chương Giới thiệu và Cơ sở lý thuyết (còn 10 chương), có bảng chữ viết tắt ở phần đầu. Phần chính 33 trang (tài liệu tham khảo trang 34), cả file 54 trang thay cho 92. Bỏ phụ lục toàn văn ADR, đặc tả API và toàn văn yêu cầu (đã có trong `adr/`, `docs/`); phụ lục còn A (bảng tra mã: tên, mã, giả định), B (hướng dẫn demo), C (hình truy vết V7). `gen-figures.mjs` bỏ mã trên nhãn hình; `score-adr.mjs` dùng tên tiêu chí và tên phương án rút gọn. Slide: bỏ chân trang "Tra cứu", bảng truy vết, lộ trình, rủi ro dùng tên và số thứ tự; số bảng, hình, mục trong slide và tài liệu dời theo đánh số mới |
