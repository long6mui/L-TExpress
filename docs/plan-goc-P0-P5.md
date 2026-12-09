# Plan gốc P0 → P5 (bản lưu)

> Bản chép lại plan ban đầu, khôi phục từ lịch sử hội thoại ngày 2026-12-09. File plan gốc trong `~/.claude/plans/`
> đã bị ghi đè bằng plan P5. Đây là tài liệu lịch sử: nhiều chỗ đã cũ. Nguồn chuẩn hiện tại là các file khác trong `docs/`.
>
> **Những gì đã thay đổi so với bản này:**
> - Tên tổ chức "LMX" đổi thành **L&T Express (Long Thành Express)**, mã ACT-LT.
> - Báo cáo biên dịch bằng `lualatex main.tex` (yêu cầu 0 lỗi, 0 cảnh báo), không dùng XeLaTeX.
> - Quỹ trang đã chốt: Chương 1–7 khoảng 26 trang; Chương 8–11 khoảng 8–8,5 trang (Ch.8 ~3,5; Ch.9 ~1,5;
>   Ch.10 ~2,5; Ch.11 ~0,8); tổng ≤ 35. Phụ lục đánh số trang riêng (A-1, B-1…).
> - Các pha phát sinh: P0.5 và P0.5b (vá nền, va chạm ca Tối A×B), P2.1, P4.1 (thiết kế lại giao diện prototype),
>   P4.2 (toàn bộ hình về khổ dọc A4, gắn logo L&T Express).
> - Công cụ kiểm tra mô hình là `tools/check-models.mjs`. `tools/check-consistency.mjs` chưa có, để làm ở P5.

---

## Context

- Bộ `BTL-VI-Last-mile-Logistics/` do Codex làm bị đánh giá là kém và không phù hợp. Kế hoạch này **làm lại từ đầu**. Thư mục cũ giữ nguyên làm lưu trữ, không xóa.
- Phạm vi mới gồm **cả biến thể A và B trong một hệ thống chung**:
  - **VI-A:** số đơn tăng ở khu đông dân, năng lực giao giới hạn theo ca.
  - **VI-B:** khách vắng, nhiều lần giao lại, chi phí vận hành bị giới hạn.
- Hai ràng buộc này **tác động lẫn nhau**: đơn giao lại chiếm chỗ trong ca vốn đã giới hạn. Phân tích tương tác A×B là trục lập luận chính.
- Các lựa chọn đã chốt: báo cáo **LaTeX (Overleaf, XeLaTeX)**; prototype **mock REST API bằng Node.js + giao diện web**; sơ đồ **Archi (.archimate)** và **Camunda Modeler (.bpmn)**.
- Cấu trúc báo cáo đi theo thứ tự chương chung của các báo cáo mẫu điểm cao môn Hệ gợi ý:

| Báo cáo mẫu | Thứ tự chương |
|---|---|
| Nhóm 14 (10đ) | Giới thiệu → Cơ sở lý thuyết → Thiết lập dữ liệu → **Giao thức đánh giá & độ đo** → Thực nghiệm → Mô hình 1 (cơ sở) → Mô hình 2 (nâng cấp) → Huấn luyện → Kết quả → **Thảo luận so sánh, chi phí** → Kết luận |
| Nhóm 15 (9,5đ) | Bìa HUST + Tóm tắt → Giới thiệu → Dữ liệu & EDA → Phương pháp → Thang đo → Kết quả → Kết luận (đóng góp, hạn chế, hướng phát triển) |
| Nhóm 3 (9,5đ) | Lời cảm ơn → Giới thiệu + dữ liệu → Phương pháp → Độ đo → Thực nghiệm → Kết luận → TLTK |

  **Khung chung:** Giới thiệu → Nền tảng → Phân tích bối cảnh/dữ liệu → *Tiêu chí đánh giá được định nghĩa trước phương án* → Phương án (cơ sở → nâng cấp) → Kiểm chứng/kết quả → Thảo luận trade-off → Kết luận.
  Hai bài học từ Nhóm 14 được áp dụng: định nghĩa tiêu chí trước rồi mới đưa phương án; viết theo mạch "phương án cơ sở → nút thắt → phương án nâng cấp → trade-off".

---

## 1. Nền nghiệp vụ (giả định, ghi rõ trong báo cáo)

Tổ chức **hư cấu**: "LMX – đơn vị giao hàng chặng cuối nội thành Hà Nội", có 1 hub và 3 quận đông dân (Đống Đa, Hai Bà Trưng, Thanh Xuân).

| Giả định | Giá trị | Dùng cho |
|---|---|---|
| Đơn/ngày thường → cao điểm | 6.000 → 8.400 (+40%) | A |
| Ca giao | Sáng 8–12, Chiều 13–17, Tối 18–21 | A |
| Sức chứa ca | số shipper trong ca × 30 điểm dừng | A |
| Tỷ lệ thất bại lần đầu | 12%, trong đó 60% do khách vắng | B |
| Chi phí một lần giao | ~18.000đ; ngân sách giao lại tối đa 36.000đ/đơn (≈2 lần) | B |
| Kênh liên hệ khách | SMS/Zalo OA giả lập (mock) | B |

**Từ điển kiến trúc (single source of truth):** lưu ở `docs/glossary.md`. Mọi tên actor, process, service, component, data object, trạng thái, mã R/NFR/ADR trong mọi file phải lấy từ đây.

**Yêu cầu:**
- **FR-01..FR-10:** nhận đơn; lập kế hoạch ca; phân tuyến; nhận và giao hàng; POD; ghi thất bại; hẹn lại với khách; quyết định giao lại hoặc hoàn; nhận hoàn tại kho; báo cáo KPI.
- **NFR có số:**
  - NFR-A1: 0 vi phạm sức chứa ca.
  - NFR-A2: phân tuyến lô 8.400 đơn trong ≤5 phút.
  - NFR-B1: chi phí giao lại/đơn ≤ ngưỡng ngân sách.
  - NFR-B2: tỷ lệ giao thành công lần đầu ≥90%.
  - NFR-T1: mọi chuyển trạng thái đều có sự kiện truy vết.
  - NFR-AV: app shipper sẵn sàng 99,5% trong ca.
- **Xương sống truy vết (≥3, làm 4):**
  - R1: không vượt sức chứa ca (A).
  - R2: giao lại chỉ khi còn ngân sách (B).
  - R3: giao thành công phải có POD; đơn đổi phải có mã kiện thu hồi; hoàn/thu hồi phải có biên nhận kho.
  - R4: đơn tràn ca, chờ hẹn lại hoặc chờ quyết định ngoại lệ có người chịu trách nhiệm và hạn xử lý (A×B).

> **P0.5 (2026-12-09).** Phần định nghĩa chi tiết đã chuyển sang `BTL-VI-AB-Last-mile/docs/`, đây là nguồn chuẩn. Những thay đổi so với nội dung ở trên:
> - ký hiệu `[C]` đổi thành `[CORE]`;
> - thêm AS-12 (phân cụm và sắp điểm dừng, AC-03) và AS-13 (tạo đơn đổi);
> - thêm `orderType` `DELIVERY`/`EXCHANGE` và DO-COLLECT (kiện thu hồi); BS-03 đổi tên thành "Hoàn và đổi hàng";
> - thêm trạng thái `AWAITING_DECISION`; `RETURN_REQUESTED` chỉ tạo qua AS-07;
> - thêm `ERR_CAPACITY_FULL`;
> - endpoint nhập kho đổi thành `POST /api/receipts`;
> - S3 sửa thành thất bại ở lần đi giao thứ 3 mới cạn ngân sách;
> - thêm GD-17..20 (độ dài cao điểm, giữ thời vụ 1 ngày, hạn quyết định 4h, tỷ lệ đơn đổi).
>
> **P0.5b: va chạm ca Tối A×B.** Khách vắng giờ hành chính hẹn lại dồn vào ca Tối, ca có sức chứa nhỏ nhất.
> - thêm AST-02, GD-21..24, NFR-AB1;
> - DO-ORDER có `preferredSlot`; DO-LEDGER tách `reservedNew`/`reservedRetry`; DO-POLICY có `eveningRetryReserveRatio` (mặc định 0,25);
> - AS-05 có `GET` (chỉ ca còn chỗ) và `POST`; ca đầy khi hẹn lại chuyển `PENDING_REASSIGN` với kết quả `QUEUED`, không trả lỗi;
> - thêm kịch bản S5;
> - `assumptions.md` mục 3b định lượng điểm cân bằng: dự phòng không tạo thêm chỗ mà chỉ chọn ai phải chờ. Đây là đầu vào của Chương 9.

## 2. Nội dung kiến trúc

**ArchiMate trong Archi**, file `models/lastmile.archimate`, gồm 6 view:
1. Motivation: stakeholders, drivers A/B, goals, outcomes, principles, requirements, constraints.
2. Baseline Business: điều phối bằng Excel và Zalo.
3. Target Business: quy trình, vai trò, dịch vụ nghiệp vụ.
4. Application Cooperation + Data Objects: Order, Shift, CapacityLedger, DeliveryAttempt, POD, RetryBudget, OrderEvent.
5. Technology / Layered.
6. **Implementation & Migration:** Plateau Baseline → Transition 1 → Transition 2 → Target, kèm Gap và Work Package.

**BPMN trong Camunda**, thư mục `models/bpmn/`:
- BPMN-01 Lập kế hoạch ca & phân tuyến. Gateway "Ca còn sức chứa?" → tràn sang ca sau hoặc vào hàng chờ phân lại (A).
- BPMN-02 Giao hàng & POD. Luồng E2E chính, kèm nhánh "Là đơn đổi?" → thu hồi kiện cũ → nhập kho kiện thu hồi.
- BPMN-03 Xử lý giao thất bại. Gồm: đánh giá chính sách → gateway "Còn ngân sách?":
  - còn ngân sách: gửi liên kết hẹn lại cho khách → giao lại (quay lại BPMN-01, tiêu thụ sức chứa);
  - hết ngân sách: quản lý duyệt ngoại lệ (gateway "Duyệt ngoại lệ?") → nếu không duyệt thì yêu cầu hoàn → kho xác nhận (B, A×B).

**ADR:** viết theo mẫu MADR trong `adr/`. Mỗi ADR có ≥3 phương án **đều khả thi và đều thỏa ràng buộc cứng**, không có phương án bù nhìn. Tiêu chí **có trọng số**; nêu trade-off và điều kiện xem xét lại.
- ADR-001 (A), bảo đảm không vượt sức chứa ca. Cả 3 phương án đều đạt "0 vượt sức chứa" (R1); chúng khác nhau ở độ linh hoạt, độ trễ, độ phức tạp vận hành và hành vi khi tranh chấp:
  1. **Khóa sổ, cắt lô trước ca:** đóng nhận đơn tại thời điểm cắt, chạy tối ưu tuyến tĩnh cho cả lô rồi chốt danh sách ca. Tối ưu tuyến tốt nhất; kém linh hoạt với đơn giao lại hoặc đơn đổi phát sinh sau thời điểm cắt.
  2. **Sổ đặt chỗ sức chứa nguyên tử tại CSDL (Capacity Ledger) — chọn.** Mỗi lần gán là một cập nhật có điều kiện `reserved < capacity` trong một giao dịch. Linh hoạt theo thời gian thực, giao lại đi qua cùng một cửa (A×B). Đổi lại, CSDL thành điểm tranh chấp lúc đầu ca, và tối ưu tuyến chỉ còn mang tính cục bộ (AS-12).
  3. **Bộ đếm đặt chỗ phân tán trên in-memory cache (Redis, `INCR`/Lua có ngưỡng):** thông lượng cao nhất. Đổi lại phải lo đồng bộ ngược về CSDL, xử lý mất dữ liệu khi cache khởi động lại, và vận hành thêm một hạ tầng.
- ADR-002 (B), chính sách giao lại:
  - giới hạn số lần cố định;
  - ngân sách chi phí/đơn;
  - **khách tự hẹn khung giờ + ngân sách, chính sách đặt ở bảng quyết định cấu hình được**.
- ADR-003 (cắt ngang), tích hợp giữa Điều phối, Tối ưu tuyến và Thông báo khách: REST đồng bộ hay sự kiện bất đồng bộ (outbox + queue).
- ADR-004 (tùy chọn), lưu trạng thái: CRUD hay trạng thái + nhật ký sự kiện.

**Roadmap (TOGAF E/F):**
- T1: chuẩn hóa mã, nhật ký sự kiện, POD.
- T2: sổ sức chứa + phân tuyến theo ca (A).
- Target: chính sách giao lại có ngân sách + hẹn lại với khách (B).

Mỗi plateau ghi rõ gap được đóng và điều kiện để qua mốc.

**Rủi ro:** 8 rủi ro, mỗi rủi ro có xác suất/tác động, dấu hiệu phát hiện, đối sách và thành phần chịu trách nhiệm. Ví dụ: khai báo sức chứa sai; dồn đơn vào ca tối; ngưỡng ngân sách quá chặt làm tăng hoàn hàng; khách không phản hồi tin hẹn; lỗi tích hợp SMS; chống đối khi chuyển từ Excel; lộ dữ liệu cá nhân trong POD; quá tải dịch vụ phân tuyến lúc đầu ca.

## 3. Cấu trúc báo cáo LaTeX (~32 trang chính, tối đa 35)

| Chương | Trang | Nội dung | Tương ứng mẫu | Barem |
|---|---:|---|---|---|
| Bìa HUST, Tóm tắt, Mục lục, DM hình/bảng, Phân công | – | Theo mẫu Nhóm 15 | N15 | – |
| 1. Giới thiệu | 1,5 | Bối cảnh, bài toán, biến thể A+B, mục tiêu, phạm vi, đóng góp, cấu trúc báo cáo | N14/N15 ch1 | 10 |
| 2. Cơ sở lý thuyết & phương pháp luận | 2 | TOGAF ADM (pha dùng), ArchiMate 3.2, BPMN 2.0, ADR, khái niệm last-mile (POD, FADR, VRP, sức chứa ca) | N14 ch2 | 30 |
| 3. Bối cảnh tổ chức & phân tích yêu cầu | 4,5 | Giả định số liệu, stakeholder→concern, baseline và điểm đau, FR/NFR, ràng buộc A/B. Mỗi phát hiện dẫn tới một quyết định | N15 EDA | 10 |
| 4. Tiêu chí đánh giá kiến trúc | 1,5 | Quality-attribute scenarios, KPI, trọng số tiêu chí ADR, phép thử chấp nhận | N14 ch4 "Độ đo" | 20/15 |
| 5. Kiến trúc hiện trạng & đích | 5,5 | Vision, Baseline, Target 4 lớp, đối tượng dữ liệu, Gap analysis | N14 ch6–7 | 30 |
| 6. Quy trình nghiệp vụ BPMN | 3,5 | BPMN-01/02/03, bảng trạng thái | – | 30 |
| 7. Quyết định kiến trúc | 5 | ADR-001..003 (004), mỗi ADR theo mạch cơ sở → nút thắt → chọn → trade-off | N14 ch7, ch10 | 20 |
| 8. Kiểm chứng & prototype | 4,5 | Kiến trúc prototype, 4 kịch bản, ma trận truy vết R1–R4, thử nghiệm thay đổi giả định, kết quả test | N14 ch9 | 15 |
| 9. Thảo luận: tương tác A×B & giới hạn | 1,5 | Giao lại tiêu thụ sức chứa, điểm cân bằng, khi nào kiến trúc sai | N14 ch10 | 20 |
| 10. Roadmap chuyển đổi & quản trị rủi ro | 3 | Plateau view, work package, 8 rủi ro | – | 10 |
| 11. Kết luận & hướng phát triển | 1 | Đóng góp, hạn chế, hướng phát triển | N15 ch6 | – |
| TLTK + Phụ lục | ngoài | A Từ điển kiến trúc; B FR/NFR đầy đủ; C ADR đầy đủ; D đặc tả API; E hướng dẫn chạy demo | – | – |

## 4. Prototype (`prototype/`, Node.js ≥18, không phụ thuộc thư viện)

- `server.js` dùng `node:http`, phục vụ `public/` và `/api/*`.
- `domain/` chứa logic thuần:
  - `orderStateMachine.js`: trạng thái + nhật ký sự kiện;
  - `capacityLedger.js`: ADR-001;
  - `retryPolicy.js`: ADR-002, đọc `config/policy.json`;
  - `routePlanner.js`: AS-12, heuristic phân cụm theo quận + láng giềng gần nhất.
- `data/seed.json`: dữ liệu mẫu 3 ca, 2 tuyến, khoảng 12 đơn.
- API đặt tên theo Application Service trong ArchiMate:
  - `POST /api/shifts/:id/assignments`
  - `POST /api/orders/:id/attempts`
  - `POST /api/orders/:id/pod`
  - `POST /api/orders/:id/failures`
  - `POST /api/orders/:id/reschedule`
  - `POST /api/orders/:id/return`
  - `POST /api/receipts` (nhập kho hàng hoàn hoặc kiện thu hồi)
  - `POST /api/orders/:id/budget-exceptions`
  - `POST /api/shifts/:id/route-plan`
  - `POST /api/orders/:id/exchanges`
  - `GET /api/orders/:id/events`
  - `GET /api/kpi`
  - `POST /api/admin/policy` (dùng cho thử nghiệm thay đổi)
- UI có tab theo vai trò: Điều phối, Shipper, Khách (trang hẹn lại giả lập), Kho, Quản lý KPI.
- **Các kịch bản:**
  - S1: E2E giao thành công có POD → tạo đơn đổi → giao đơn đổi có thu hồi → nhập kho kiện cũ.
  - S2 (A): ca đầy → đơn vào hàng chờ có người chịu trách nhiệm → gán lại vào ca đầy bị ERR_CAPACITY_FULL → gán vào ca còn chỗ.
  - S3 (B): khách vắng ở lần đi giao 1, 2, 3 → cạn ngân sách 36.000đ → chờ quyết định → quản lý không duyệt → hoàn kho.
  - S4: thử nghiệm thay đổi giả định: giảm sức chứa 20%, hạ ngưỡng ngân sách, hoặc đổi tỷ lệ dự phòng ca Tối 0 ↔ 0,25, rồi quan sát KPI.
  - S5 (A×B): khách hẹn Tối → Tối vừa hết chỗ → `QUEUED`, `preferredSlot = TOI` → điều phối gán vào ca Tối hôm sau nhờ phần dự phòng.
- Test bằng `node --test`: unit test cho `domain/` và API test (khởi động server ở cổng ngẫu nhiên), mỗi kịch bản S1–S5 có ít nhất 1 test.

## 5. Cấu trúc thư mục mới

```
BTL-VI-AB-Last-mile/
  docs/      glossary.md, assumptions.md, requirements.md, traceability.md, defense-QA.md
  models/    lastmile.archimate, bpmn/BPMN-0{1,2,3}-*.bpmn, export/*.png
  adr/       ADR-001..004-*.md
  prototype/ server.js, domain/, config/, data/, public/, test/
  report/    main.tex, chapters/01..11-*.tex, figures/, refs.bib
  slides/    Slide-bao-ve.pptx (11–12 slide)
  tools/     gen-models.mjs (sinh .archimate/.bpmn theo lưới), check-consistency.mjs (soát mã glossary trên mọi hiện vật)
```

Sau khi xong: cập nhật `CLAUDE.md`, thay `KE_HOACH_BTL_KIEN_TRUC_HTTT.md` bằng bản tham chiếu tới plan mới.

## 6. Trình tự thực hiện (mỗi pha có điểm dừng để duyệt)

| Pha | Việc | Mốc đề | Bạn cần làm |
|---|---|---|---|
| P0 Nền | glossary, assumptions, requirements, traceability khung | M1 | Duyệt giả định và số liệu |
| P0.5 Vá nền | CORE, AS-12/13, đổi hàng, bảng trạng thái, S3, ghi chú hấp thụ tràn ca, ADR-001 | M1 | Duyệt thay đổi |
| P1 Vision | **Ngân sách trang:** chương 1–4 ≤ 10 trang (1,5 + 2 + 4,5 + 1,5 + dự phòng). Sau P1 đếm trang PDF; nếu vượt thì cắt trước khi viết chương 5. **Chỉ** khung LaTeX (`main.tex`, preamble, bìa, mục lục, 11 file chương rỗng có tiêu đề) và nội dung chương 1–4. Hình Motivation để chỗ trống `\fbox{...}`, chưa tạo view lẻ | M1 | Biên dịch thử |
| P2 Mô hình | Toàn bộ 6 view trong `lastmile.archimate` và 3 file `.bpmn`, sinh bằng script `tools/gen-models.mjs`. Script đọc danh sách phần tử từ glossary, đặt tọa độ theo **lưới cố định** để không có hình đè nhau, và sinh cả BPMN DI | M2 | Mở bằng Archi/Camunda, chạy *Validate*, xuất PNG vào `models/export/` |
| P3 Quyết định | ADR-001..004 + chương 5–7 | M2 | Duyệt lựa chọn ADR |
| P4 Prototype | domain → API → UI → test → chụp S1–S4 | M3 | Xem demo |
| P5 Hoàn thiện | chương 8–11, phụ lục, slide 11–12 trang, ngân hàng câu hỏi bảo vệ, kiểm toán chéo | M3 | Điền tên, MSSV, GVHD; tập trình bày 5–7 phút |

**Phân công 3 SV (gợi ý; thực tế nhóm 19 chỉ có 2 thành viên, cần hỏi giảng viên):**
- TV1: chương 1–5, Archi, roadmap.
- TV2: chương 6–7, BPMN, ADR.
- TV3: chương 8–9, prototype, slide, tổng biên tập.

Soát chéo theo vòng: TV1 soát TV2, TV2 soát TV3, TV3 soát TV1.

**Dàn slide (12 trang):**
1. Bìa + vấn đề.
2. Bối cảnh + A+B.
3. Stakeholder → yêu cầu.
4. Motivation/Vision.
5. Baseline → Target.
6. BPMN-01 (A).
7. BPMN-03 (B).
8. ADR-001.
9. ADR-002/003.
10. Demo + truy vết.
11. Roadmap + rủi ro.
12. A×B + kết luận.

## 7. Kiểm chứng

- `node --test` trong `prototype/` qua hết. Gọi thử API bằng `curl` cho S1–S3. Chạy UI trong trình duyệt, đi hết S1–S4 và chụp ảnh đưa vào `report/figures/`.
- `node tools/check-consistency.mjs`: không còn mã nào trong glossary bị thiếu hoặc lệch tên giữa tex, bpmn, archimate và prototype.
- Archi *Validate Model* không báo lỗi. Mỗi file `.bpmn` mở được trong Camunda Modeler.
- LaTeX biên dịch được, log không có `undefined references`, không có `??`. Phần chính trong khoảng 25–35 trang.
- Slide có 10–12 trang, số liệu khớp báo cáo. Đối chiếu checklist 5 nơi cho mỗi biến thể A và B: NFR, BPMN, ADR, test/demo, rủi ro.
