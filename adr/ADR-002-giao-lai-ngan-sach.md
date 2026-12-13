# ADR-002: Chính sách giao lại có ngân sách

- **Trạng thái:** Đã chấp nhận
- **Ngày:** 2026-12-09
- **Người quyết định:** Nhóm 19, Quản lý vận hành (SH-07) và CSKH (SH-06) tham vấn
- **Phạm vi:** Biến thể B, có hệ quả A×B
- **Truy vết:** DRV-02, AST-01, AST-02, GOAL-02, OUT-01, PRI-02, CON-02 · R2, R4 · NFR-B1, NFR-B2, NFR-B4, NFR-AB1 · AC-05, AC-06, AS-04, AS-05, AS-06, AS-07, AS-11, DO-POLICY, DO-BUDGET · BP-03 (T-03.1, G-03.3, G-03.1, T-03.2, E-03.1, T-03.3, G-03.4, G-03.5, T-03.4, T-03.7) · S3, S4, S5, S6

## Bối cảnh và vấn đề

Ở hiện trạng, 12% đơn thất bại ở lần đầu (GD-06), trong đó 60% do khách vắng (GD-07). Shipper quay lại theo thói quen, trung bình tới 3 lần, mà không báo trước. Vì vậy mỗi lần giao lại chỉ thành công 50% (GD-08), và chi phí giao lại tối đa lên tới 54.000đ/đơn. Ngày cao điểm tốn 27,0 triệu cho 1.500 điểm dừng giao lại. Số điểm dừng này lại đúng bằng phần thiếu hụt sức chứa (AST-01): vấn đề B đang gây ra phần lớn vấn đề A.

Câu hỏi cần trả lời: **khi một lần giao thất bại, hệ thống quyết định giao lại hay hoàn bằng quy tắc nào, ai chọn thời điểm giao lại, và quy tắc đó được thay đổi ra sao?**

## Yếu tố quyết định

- **Gate:** R2 / NFR-B1, tức chi phí giao lại của mỗi đơn ≤ 36.000đ, trừ ngoại lệ có người duyệt. Cả ba phương án dưới đây đều qua gate với `costPerAttempt = 18.000đ`.
- **Ai trả (GD-25):** cước shop trả đã gồm lần giao đầu và tối đa 2 lần giao lại, nên 18.000đ/lần là chi phí L&T tự chịu và 36.000đ là trần chi phí nội bộ. Đơn hoàn thì shop trả phí hoàn; lần giao thứ ba chỉ khi shop yêu cầu, phí tính cho shop. Shipper không được trả công theo lượt giao lại, và báo thất bại phải có bằng chứng (GD-26).
- Giảm tỷ lệ thất bại của lần giao lại mới làm giảm cả chi phí (B) lẫn điểm dừng bị chiếm (A).
- Khách vắng giờ hành chính muốn được giao buổi tối (AST-02, GD-22), nhưng ca Tối nhỏ nhất (GD-21).
- Quản lý muốn đổi ngân sách và thời hạn mà không sửa code (PRI-02, NFR-B4).
- Đơn chờ phải có người chịu trách nhiệm và hạn xử lý (R4).

## Các phương án đã xét

1. **PA1. Giới hạn cố định 2 lần giao lại.** Sau mỗi lần thất bại vì vắng hoặc sai địa chỉ, nếu `attemptCount ≤ 2` thì điều phối gán lại vào ca kế tiếp còn chỗ; nếu không thì hoàn. Qua gate vì 2 × 18.000 = 36.000đ.
2. **PA2. Ngân sách chi phí theo đơn, điều phối xếp lần giao lại.** Mỗi đơn có DO-BUDGET. Hệ thống trừ `costPerAttempt` mỗi lần giao lại và chỉ cho giao lại khi `limit − spent ≥ costPerAttempt`. Điều phối chọn ca giao lại và thông báo cho khách qua SMS.
3. **PA3. Ngân sách + khách tự hẹn ca + bảng quyết định cấu hình được.** Dùng ngân sách như PA2. Ngoài ra:
   - hệ thống gửi liên kết để khách tự chọn ca, trang chỉ hiện ca còn chỗ cho đơn giao lại (AS-05, đi qua DO-LEDGER của ADR-001);
   - quy tắc theo lý do thất bại (`RC-*`) nằm trong DO-POLICY.rules;
   - khách không phản hồi 24h thì chuyển CSKH; cạn ngân sách thì chờ Quản lý quyết định ngoại lệ trong 4h.

## Chấm điểm

<!-- scores:start -->
| Phương án | TC-1 (30%) | TC-2 (20%) | TC-3 (20%) | TC-4 (15%) | TC-5 (15%) | Tổng |
|---|---:|---:|---:|---:|---:|---:|
| PA1. Giới hạn cố định 2 lần giao lại | 2 | 2 | 5 | 4 | 3 | 3,05 |
| PA2. Ngân sách chi phí theo đơn, điều phối xếp lần giao lại | 3 | 4 | 4 | 4 | 4 | 3,70 |
| PA3. Ngân sách + khách tự hẹn ca + bảng quyết định cấu hình được | 5 | 5 | 2 | 3 | 4 | **3,95** |

Chênh lệch giữa hai phương án đầu là 0,25 < 0,3 nên **coi là hòa**; theo quy tắc phân xử, quyết theo TC-1 rồi TC-3: **PA3** thắng.

**Độ nhạy (±10 điểm phần trăm cho từng trọng số, các trọng số khác co giãn theo tỷ lệ):** PA3 vẫn được chọn trong 10/10 trường hợp. Trường hợp sát nhất: TC-3 +10, PA3 kém 0,03 điểm (vào vùng hòa, vẫn thắng nhờ TC-1).
<!-- scores:end -->

Lý do của từng điểm:

| TC | PA1 | PA2 | PA3 |
|---|---|---|---|
| TC-1 | 2: đạt R2 nhưng chỉ nhờ chi phí/lần cố định; không có hạn chờ và người chịu trách nhiệm (R4); lần giao lại vẫn thành công 50% | 3: đạt R2 đúng nghĩa ngân sách và có ngoại lệ có người duyệt; nhưng điều phối không biết khách có nhà khi nào, nên *q* vẫn khoảng 50% | 5: đạt R2 và R4 (hạn 24h/4h, người chịu trách nhiệm); khách chọn ca nên *q* kỳ vọng 20% (GD-15); trang hẹn chỉ hiện ca còn chỗ (NFR-AB1) |
| TC-2 | 2: số lần nằm trong code; đổi chi phí/lần thì R2 có thể bị vi phạm mà không ai biết | 4: ngân sách và chi phí/lần là cấu hình | 5: ngân sách, thời hạn, tỷ lệ dự phòng và quy tắc theo lý do đều là cấu hình (AS-11) |
| TC-3 | 5: một bộ đếm | 4: thêm DO-BUDGET và một luồng duyệt ngoại lệ | 2: thêm trang hẹn của khách, cổng tin nhắn, hai bộ hẹn giờ, luồng CSKH |
| TC-4 | 4: không thêm tải | 4: như PA1, cộng một phép tính ngân sách | 3: cao điểm phát sinh hàng trăm tin nhắn và lượt đặt chỗ của khách cùng lúc trên sổ sức chứa |
| TC-5 | 3: chỉ biết số lần | 4: mỗi lần trừ ngân sách là một sự kiện | 4: như PA2, nhưng tin nhắn đi qua bên thứ ba (AC-EXT-02) nên chỉ biết là đã gửi, không chắc khách đã nhận |

### Vì sao không chọn PA2 dù hai phương án hòa

Tổng điểm chênh 0,25, dưới ngưỡng 0,3, nên theo quy tắc ở Chương 4, TC-1 quyết định (5 so với 3). Mô hình ở `assumptions.md` mục 3–4 cho thấy khác biệt ở TC-1 có giá trị thật. Hai phương án cùng ngân sách 2 lần giao lại và cùng thông báo trước khung giờ (FADR 92%). Chúng chỉ khác nhau ở việc ai chọn thời điểm giao lại:

| Chỉ số/ngày cao điểm | PA2 (*q* = 50%) | PA3 (*q* = 20%) | Chênh |
|---|---:|---:|---:|
| Điểm dừng giao lại *R* | 857 | 685 | 172 điểm dừng trả lại cho sổ sức chứa |
| Chi phí giao lại | 15,4 triệu | 12,3 triệu | 3,1 triệu |
| Đơn phải hoàn | 101 + 571 × 0,25 ≈ 244 | 124 | 120 đơn |

PA2 chỉ hơn ở độ phức tạp (TC-3). Lợi thế đó không bù được 172 điểm dừng mỗi ngày ở đúng thời điểm sức chứa thiếu nhất. Kiểm tra độ nhạy cho kết quả tương tự: khi trọng số TC-3 tăng thêm 10 điểm phần trăm, PA2 vượt PA3 0,03 điểm nhưng vẫn trong vùng hòa, nên kết luận không đổi. Muốn PA2 thắng ra khỏi vùng hòa thì trọng số TC-3 phải lên khoảng 40%, gấp đôi mức đã khóa, tức coi độ phức tạp nặng hơn mức đáp ứng yêu cầu. Nhóm không chấp nhận cách nhìn đó.

## Quyết định

Chọn **PA3: Ngân sách + khách tự hẹn ca + bảng quyết định cấu hình được**. Quy tắc mặc định trong DO-POLICY:

| Lý do | Hành động | Dùng ngân sách |
|---|---|---|
| `RC-ABSENT` | Gửi liên kết hẹn lại nếu `limit − spent ≥ costPerAttempt`; nếu không thì chờ quyết định ngoại lệ | Có |
| `RC-BAD-ADDRESS` | Như `RC-ABSENT`, nhưng CSKH xác minh địa chỉ trước | Có |
| `RC-REFUSED` | Yêu cầu hoàn ngay (G-03.3) | Không |

Tham số mặc định: `costPerAttempt` 18.000đ, `retryBudget` 36.000đ, `rescheduleTimeoutH` 24, `decisionTimeoutH` 4, `rescheduleHorizonDays` 2. Mỗi đơn được duyệt ngoại lệ tối đa một lần (+18.000đ), và quyết định ghi tên người duyệt.

### Hệ quả

- **Tốt:** Lần giao lại được đặt chỗ qua AS-05 trên cùng DO-LEDGER với đơn mới. Vì vậy B không thể "lén" chiếm sức chứa của A (R1 vẫn tuyệt đối). Khung khách chọn được giữ lại trong `preferredSlot` khi ca đầy (AST-02).
- **Tốt:** Tiết kiệm ròng ước tính 9,6 triệu/ngày cao điểm so với hiện trạng. Chi phí giao lại giảm 14,7 triệu, chi phí tin nhắn tăng 5,0 triệu.
- **Đánh đổi:** Thêm phụ thuộc vào nhà cung cấp tin nhắn (AC-EXT-02) và vào việc khách có bấm liên kết hay không. Kỳ vọng *q* = 20% (GD-15) là giả định thiết kế, chưa được đo.
- **Đánh đổi:** CSKH có thêm việc gọi khách không phản hồi (T-03.3). Quản lý có thêm hàng chờ quyết định ngoại lệ với hạn 4h.
- **Đánh đổi:** Ngân sách chặt hơn làm số đơn hoàn tăng khi khách khó liên lạc. Với ngân sách 18.000đ, số đơn hoàn lên khoảng 215/ngày (`assumptions.md` mục 4). Đây là đầu vào cho danh mục rủi ro.

### Cách xác nhận

- S3: thất bại ở lần đi giao thứ 1, 2 và 3. Sau lần thứ 3, `retrySpent = 36.000`, đơn sang `AWAITING_DECISION`; Quản lý không duyệt thì sang `RETURN_REQUESTED`, sau đó nhập kho có biên nhận.
- S4: gọi AS-11 hạ ngân sách còn 18.000đ, chạy lại S3 và thấy đơn chờ quyết định sau lần thất bại thứ 2. Không sửa code (NFR-B4).
- S5: khách hẹn ca Tối đã hết chỗ thì kết quả là `QUEUED`, không bị từ chối.
- S6: báo thất bại thiếu vị trí hoặc chưa gọi khách bị `ERR_EVIDENCE_REQUIRED`; khách khiếu nại thì ngân sách được bù một lượt; đơn sai địa chỉ không nhận liên kết, CSKH sửa địa chỉ rồi đặt ca hộ.

## Điều kiện xem xét lại

- Giá tin nhắn *không* phải điều kiện xem xét lại: tin báo ca và tin OTP (2 tin/đơn) là chung cho PA2 và PA3; riêng PA3 chỉ thêm tin liên kết hẹn, khoảng 0,2 triệu/ngày. Nếu giá tin tăng mạnh, câu hỏi là có nên báo trước cho mọi đơn hay không, không phải chọn PA2 hay PA3.
- Tỷ lệ lần giao bị khách khiếu nại "tôi có ở nhà" vượt 5% ở một shipper hay một quận: báo thất bại giả đang đốt ngân sách và chiếm sức chứa; siết bằng chứng (GD-26) trước khi đổi ngân sách.
- Thí điểm cho thấy dưới khoảng 40% khách dùng liên kết hẹn, khiến *q* gần như không giảm: PA3 mất lợi thế ở TC-1 và PA2 thắng nhờ đơn giản hơn.
- Số đơn hoàn/ngày vượt 124 trong 2 tuần liên tiếp: xem lại ngân sách hoặc quy tắc `RC-BAD-ADDRESS`.

## Liên kết

- ADR-001: lần giao lại đặt chỗ qua DO-LEDGER, dùng phần dự phòng ca Tối. ADR-003: thông báo khách đi qua sự kiện bất đồng bộ để đạt NFR-B3. ADR-004: mỗi lần trừ ngân sách và mỗi quyết định ngoại lệ là một sự kiện.
- `docs/glossary.md` mục 3.3 (DO-POLICY, DO-BUDGET), mục 5.1 (#5–#14), mục 6 (`RC-*`).
- `docs/assumptions.md` mục 3, 3b và 4.
