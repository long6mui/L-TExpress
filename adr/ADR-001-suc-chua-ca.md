# ADR-001: Bảo đảm không vượt sức chứa ca

- **Trạng thái:** Đã chấp nhận
- **Ngày:** 2026-12-09
- **Người quyết định:** Nhóm 19 (kiến trúc sư giải pháp), Quản lý vận hành (SH-07) tham vấn
- **Phạm vi:** Biến thể A, có hệ quả A×B
- **Truy vết:** DRV-01, AST-01, AST-02, GOAL-01, OUT-02, PRI-01, CON-01 · R1, R4 · NFR-A1, NFR-A2, NFR-A3, NFR-AB1 · AC-02, AS-01, AS-05, DO-LEDGER · BP-01 (T-01.2, G-01.1, T-01.4) · S2, S5

## Bối cảnh và vấn đề

Ngày cao điểm có 8.400 đơn mới (GD-02), và sức chứa tối đa là 140 shipper × 2 ca × 30 điểm dừng = 8.400 điểm dừng (CON-01, GD-05). Ở hiện trạng PL-0, hệ thống còn phải xếp thêm 1.500 điểm dừng giao lại mỗi ngày (AST-01, `assumptions.md` mục 3). Điều phối bằng Excel không biết ca nào đã đầy, nên ca Tối bị nhồi tới 128% sức chứa mà không ai thấy (mục 3b).

Sức chứa ca có thể bị chiếm từ bốn nguồn: lô đơn mới đầu ngày (AS-01), đơn giao lại do khách tự hẹn (AS-05), đơn đổi (AS-13 → AS-01) và đơn tràn được điều phối phân lại (AS-01 từ `PENDING_REASSIGN`). Câu hỏi cần trả lời: **đặt phép kiểm sức chứa ở đâu và bằng cơ chế nào** để cả bốn nguồn, kể cả khi chạy đồng thời, không bao giờ làm `reserved > capacity`?

## Yếu tố quyết định

- **Gate:** R1 / NFR-A1, tức 0 vi phạm sức chứa kể cả khi gán đồng thời. Cả ba phương án dưới đây đều qua gate.
- Đơn giao lại phát sinh **trong ngày** và được khách tự đặt chỗ, nên kế hoạch không thể chốt một lần lúc sáng (R2, NFR-B3).
- Chỗ dự phòng ca Tối cho đơn giao lại phải đổi được bằng cấu hình (PRI-02, NFR-B4, glossary mục 3.4).
- Đội IT nhỏ, chỉ vận hành một CSDL quan hệ (TN-02).
- Lô 8.400 đơn phải gán xong trong ≤ 5 phút; một lệnh gán đơn lẻ ≤ 300 ms p95 (NFR-A2).

## Các phương án đã xét

Cả ba phương án đều thỏa R1, nên không phương án nào là bù nhìn. Chúng khác nhau ở độ linh hoạt, độ phức tạp và hiệu năng.

1. **PA1. Khóa sổ, cắt lô trước ca rồi tối ưu tuyến tĩnh.** Đóng nhận đơn cho một ca tại thời điểm cắt (ví dụ T−60 phút). Bộ tối ưu chạy trên cả lô, chọn đúng `capacity` đơn và chốt danh sách. Đơn đến sau thời điểm cắt, kể cả đơn giao lại khách vừa hẹn, chuyển sang lô của ca kế tiếp. R1 được bảo đảm vì mỗi ca chỉ có một tiến trình ghi.
2. **PA2. Sổ đặt chỗ nguyên tử tại CSDL (Capacity Ledger).** Mỗi ca có một dòng DO-LEDGER. Mọi đường đặt chỗ (AS-01, AS-05) đi qua một lệnh cập nhật có điều kiện trong cùng giao dịch với việc đổi trạng thái đơn: `UPDATE ledger SET reservedRetry = reservedRetry + 1 WHERE shiftId = ? AND reservedNew + reservedRetry < capacity` (với đơn mới thì thêm điều kiện `reservedNew < capacity − retryReserve`). Nếu 0 dòng bị ảnh hưởng thì ca đã đầy, và đơn rẽ sang `PENDING_REASSIGN`. Tối ưu tuyến (AS-12) chỉ sắp xếp các đơn đã đặt chỗ.
3. **PA3. Bộ đếm đặt chỗ phân tán trên bộ nhớ đệm có ngưỡng.** Mỗi ca là một khóa trong bộ nhớ đệm (kiểu Redis). Một script nguyên tử kiểm ngưỡng rồi tăng bộ đếm. CSDL được đồng bộ ngược bất đồng bộ. R1 được bảo đảm nhờ script nguyên tử phía máy chủ đệm, với điều kiện bật lưu bền (AOF) và có thủ tục dựng lại bộ đếm từ CSDL khi khởi động lại.

## Chấm điểm

<!-- scores:start -->
| Phương án | TC-1 (30%) | TC-2 (20%) | TC-3 (20%) | TC-4 (15%) | TC-5 (15%) | Tổng |
|---|---:|---:|---:|---:|---:|---:|
| PA1. Khóa sổ, cắt lô trước ca rồi tối ưu tuyến tĩnh | 3 | 3 | 4 | 4 | 3 | 3,35 |
| PA2. Sổ đặt chỗ nguyên tử tại CSDL (Capacity Ledger) | 5 | 4 | 5 | 3 | 5 | **4,50** |
| PA3. Bộ đếm đặt chỗ phân tán trên bộ nhớ đệm có ngưỡng | 4 | 3 | 2 | 5 | 3 | 3,40 |

**PA2** thắng, hơn phương án thứ hai 1,10 điểm (≥ 0,3, không hòa).

**Độ nhạy (±10 điểm phần trăm cho từng trọng số, các trọng số khác co giãn theo tỷ lệ):** PA2 vẫn được chọn trong 10/10 trường hợp. Trường hợp sát nhất: TC-4 +10, PA2 dẫn 0,74 điểm.
<!-- scores:end -->

Lý do của từng điểm:

| TC | PA1 | PA2 | PA3 |
|---|---|---|---|
| TC-1 | 3: đạt R1, nhưng đơn giao lại hẹn sau giờ cắt luôn bị đẩy sang ca sau, nên NFR-AB1 (≥ 90% đúng khung) khó đạt; R4 có owner nhưng hàng chờ dài | 5: đạt R1 cho cả bốn nguồn đặt chỗ; tách `reservedNew`/`reservedRetry` thực hiện được chỗ dự phòng ca Tối (AST-02); đơn tràn có owner ngay (R4) | 4: đạt R1 và linh hoạt như PA2, nhưng sổ và trạng thái đơn nằm ở hai nơi, nên có cửa sổ lệch giữa "đã đặt chỗ" và "đơn đã ASSIGNED" |
| TC-2 | 3: đổi giờ cắt bằng cấu hình được, nhưng không phản ứng được với tải phát sinh trong ngày | 4: sức chứa và tỷ lệ dự phòng là dữ liệu (AS-11), có hiệu lực từ lệnh đặt chỗ kế tiếp | 3: đổi ngưỡng phải cập nhật cả bộ đệm lẫn CSDL |
| TC-3 | 4: chỉ cần lịch chạy lô và một bộ tối ưu | 5: một bảng, một câu lệnh có điều kiện, dùng CSDL sẵn có | 2: thêm một hạ tầng phải vận hành, lưu bền và đối soát |
| TC-4 | 4: xử lý lô nhanh, không tranh chấp | 3: dòng sổ của một ca bị tranh chấp lúc đầu ca; ước tính 8.400 lệnh tuần tự × ~5 ms ≈ 42 giây, vẫn trong ngưỡng 5 phút | 5: thông lượng cao nhất |
| TC-5 | 3: biết đơn nào vào lô, nhưng khó giải thích vì sao một đơn bị đẩy sang ca sau | 5: đặt chỗ và sự kiện ghi cùng giao dịch (ADR-004), kiểm được bằng test gán song song | 3: phải đối soát bộ đệm với CSDL mới truy vết được |

## Quyết định

Chọn **PA2: Sổ đặt chỗ nguyên tử tại CSDL**, kèm ba quy tắc bổ sung:

1. **Một cửa duy nhất (PRI-01).** AS-01 và AS-05 `POST` là hai đường ghi duy nhất vào DO-LEDGER. AS-12 chỉ đọc danh sách đã đặt chỗ. Màn hình điều phối không tự kiểm sức chứa.
2. **Chỗ dự phòng ca Tối.** Áp dụng đúng quy tắc ở glossary mục 3.4. `eveningRetryReserveRatio` mặc định là 0,25 và đổi được qua AS-11.
3. **Thứ tự ưu tiên khi phân lại đơn tràn (T-01.4)**, theo thứ tự:
   1. đơn quá hạn hoặc gần hạn trước (R4);
   2. đơn giao lại trước đơn mới, vì đơn giao lại đã tốn ngân sách (R2);
   3. đơn có `preferredSlot` trùng khung ca đang phân, trước đơn `ANY`;
   4. còn lại theo thời điểm vào hàng chờ.

   Gán khác khung `preferredSlot` vẫn được phép, nhưng nhật ký ghi lý do (NFR-AB1).

### Hệ quả

- **Tốt:** Đơn giao lại, đơn đổi và đơn tràn đều đặt chỗ qua cùng một phép kiểm. Đây là nơi A và B gặp nhau trong mã nguồn (AST-01).
- **Tốt:** Ca đầy không bao giờ làm mất đơn. Đơn ở `CREATED` hoặc `AWAITING_RESCHEDULE` gặp ca đầy thì sang `PENDING_REASSIGN`; đơn đã ở hàng chờ thì nhận `ERR_CAPACITY_FULL` và giữ nguyên chỗ (glossary mục 5.2).
- **Đánh đổi:** Tối ưu tuyến chỉ còn tính cục bộ trong từng ca, vì AS-12 chạy sau khi đặt chỗ. Kết quả kém hơn PA1 ở quãng đường. Đây là cái giá chấp nhận để đổi lấy linh hoạt trong ngày.
- **Đánh đổi:** Dòng sổ của ca đầu ngày là điểm tranh chấp. Giảm nhẹ bằng cách gán lô theo từng ca và theo cụm quận, để mỗi giao dịch chỉ khóa một dòng.
- **Rủi ro mang sang danh mục rủi ro:** khai báo sai số shipper làm sức chứa sai. Sổ chỉ đúng khi đầu vào đúng.

### Cách xác nhận

- Test gán song song vào ca còn 1 chỗ: đúng 1 lệnh thành công, `reserved` không vượt `capacity` (NFR-A1).
- Kịch bản S2 (đơn mới tràn, `ERR_CAPACITY_FULL`, gán sang CHIEU) và S5 (đơn giao lại dùng phần dự phòng ca Tối).
- Đo thời gian gán lô 8.400 đơn sinh ngẫu nhiên trên prototype. Đây là ước lượng; giới hạn của phép đo ghi ở Chương 8.

## Điều kiện xem xét lại

- Thời gian gán lô vượt 3 phút, tức 60% ngưỡng NFR-A2: cân nhắc chia sổ theo cụm quận hoặc chuyển sang PA3.
- Quy mô tăng quá 3 hub hoặc khoảng 30.000 đơn/ngày: tranh chấp dòng sổ đáng kể, cân nhắc PA3.
- Bài toán chuyển sang tối ưu tuyến toàn cục có cửa sổ thời gian (đang ngoài phạm vi): cân nhắc kết hợp PA1 cho đơn mới đầu ngày và PA2 cho đơn phát sinh trong ngày.

## Liên kết

- ADR-002 dùng chung DO-LEDGER khi khách hẹn lại (AS-05). ADR-004 ghi sự kiện đặt chỗ cùng giao dịch.
- `docs/glossary.md` mục 3.4 (quy tắc sổ), mục 5.1 (#1, #2, #9, #10), mục 5.2 (`ERR_CAPACITY_FULL`).
- `docs/assumptions.md` mục 3 và 3b.
