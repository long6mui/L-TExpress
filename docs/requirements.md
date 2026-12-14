# Stakeholder, mối quan tâm và yêu cầu

> Đi theo chuỗi **Stakeholder → Concern → Yêu cầu → Tiêu chí chấp nhận**. Mỗi yêu cầu truy ngược được về ít nhất một concern; mỗi concern dẫn tới ít nhất một yêu cầu.
> Tên và mã lấy từ `glossary.md`. Số liệu lấy từ `assumptions.md`.

## 1. Stakeholder và mối quan tâm

| Mã | Stakeholder | Vai trò liên quan | Mối quan tâm (concern) | Dẫn tới |
|---|---|---|---|---|
| SH-01 | Khách nhận | ACT-KH | Nhận đúng khung giờ mình có nhà, thường là buổi tối với người đi làm; chỉ thấy khung giờ thật sự còn chỗ; không bị gọi nhiều lần; số điện thoại và ảnh không bị lộ | FR-07, NFR-B2, NFR-AB1, NFR-S1 |
| SH-02 | Người gửi (shop) | ACT-SHOP | Tỷ lệ giao thành công cao; hàng hoàn về nhanh và có biên nhận; đơn từ hệ thống bán hàng được nhận đủ, không trùng; đổi hàng cho khách mà lấy lại được hàng cũ; biết vì sao đơn chưa giao | FR-01, FR-08, FR-09, FR-12, FR-14, R3 |
| SH-03 | Điều phối viên | ROLE-DP | Biết ca nào đã đầy trước khi gán; đơn tràn ca giao cho ai, hạn khi nào; tuyến trong ca được sắp sẵn | FR-02, FR-03, FR-13, R1, R4 |
| SH-04 | Shipper | ROLE-SP | Không bị giao quá sức một ca; thứ tự điểm dừng hợp lý; thao tác ghi kết quả nhanh; có bằng chứng bảo vệ mình khi khiếu nại | FR-04, FR-05, FR-06, FR-13, R1, R3 |
| SH-05 | Thủ kho hub | ROLE-KHO | Biết trước hàng hoàn và kiện thu hồi nào sắp về; biên nhận rõ ràng | FR-09 |
| SH-06 | Chăm sóc khách hàng | ROLE-CSKH | Danh sách khách không phản hồi tin hẹn, kèm lịch sử các lần giao | FR-07, R4 |
| SH-07 | Quản lý vận hành | ROLE-QL | Chi phí giao lại trong ngân sách; FADR; mức thiếu hụt sức chứa để quyết định thuê thêm; đổi chính sách không cần sửa code | FR-10, FR-11, FR-12, R2, NFR-B1 |
| SH-08 | Ban giám đốc L&T Express | ACT-LT | Tổng chi phí phát sinh/ngày; uy tín với shop | OUT-01, OUT-02 |

## 2. Yêu cầu xương sống (dùng cho ma trận truy vết)

| Mã | Phát biểu | Phạm vi | Concern | Tiêu chí chấp nhận (kiểm được trên prototype) |
|---|---|---|---|---|
| **R1** | Số đơn đã gán vào một ca **không bao giờ vượt** sức chứa của ca đó. Điều này đúng kể cả khi hai điều phối viên gán cùng lúc, và áp dụng cho cả đơn giao lại lẫn đơn đổi, với mọi tỷ lệ dự phòng ca Tối | A | SH-03, SH-04 | Ca SANG sức chứa 5: gán đơn mới thứ 6 thì đơn chuyển `PENDING_REASSIGN`, `reserved` vẫn bằng 5. Gán lại đơn đó vào SANG trả `ERR_CAPACITY_FULL` và đơn vẫn ở hàng chờ. Gán vào CHIEU còn chỗ thì thành công (S2). Ca TOI sức chứa 4, dự phòng 1: đơn mới thứ 4 không vào được TOI, nhưng đơn giao lại vẫn vào được (S5) |
| **R2** | Một đơn chỉ được lên lịch giao lại khi ngân sách giao lại còn đủ cho thêm một lần. Nếu không đủ, đơn chờ quản lý quyết định ngoại lệ trong 4h; không duyệt hoặc quá hạn thì yêu cầu hoàn | B | SH-07, SH-02 | Ngân sách 36.000đ, mỗi lần 18.000đ. Thất bại ở lần đi giao thứ 3 (lần giao lại thứ 2) thì `retrySpent = 36.000`, đơn chuyển `AWAITING_DECISION`. Quản lý không duyệt thì đơn chuyển `RETURN_REQUESTED` (S3) |
| **R3** | Đơn chỉ thành `DELIVERED` khi có POD kiểm được: OTP khớp mã đã gửi khách cho đúng lần giao, hoặc ảnh kiện tại cửa (gắn cờ hậu kiểm); đơn đổi bắt buộc OTP và mã tem thu hồi đúng. Báo thất bại phải có bằng chứng vị trí và cuộc gọi. Đơn chỉ thành `RETURNED`, và kiện thu hồi chỉ thành `RECEIVED_AT_HUB`, khi có biên nhận kho | CORE | SH-02, SH-04 | AS-03 thiếu POD trả `ERR_POD_REQUIRED`, OTP sai trả `ERR_OTP_INVALID`; đơn đổi thiếu `collectId` trả `ERR_COLLECT_REQUIRED`; báo thất bại xa địa chỉ trả `ERR_EVIDENCE_REQUIRED`. Trong mọi trường hợp, trạng thái và nhật ký không đổi (S1, S6) |
| **R4** | Mọi đơn tràn ca, chờ hẹn lại hoặc chờ quyết định ngoại lệ đều có **một người chịu trách nhiệm** và **một hạn xử lý**; quá hạn thì chuyển cấp tiếp theo | A×B | SH-03, SH-06, SH-07 | `PENDING_REASSIGN` có owner = dispatcher, deadline = đầu ca kế (hoặc đầu ca gần nhất thuộc `preferredSlot`). Khách hẹn Tối mà Tối vừa hết chỗ thì đơn vào `PENDING_REASSIGN` với `preferredSlot = TOI`, kết quả `QUEUED`, không bị từ chối. `AWAITING_RESCHEDULE` quá 24h chuyển owner = care. `AWAITING_DECISION` có owner = manager, quá 4h thì tự yêu cầu hoàn (S2, S3, S5). Đơn đang giao mà hết ca chưa có kết quả chuyển owner = dispatcher, deadline = đầu ca kế (#17); đối soát thấy hàng chưa tới khách thì về hàng chờ, không mất lượt (#18, S6). Đơn sai địa chỉ có owner = care ngay từ đầu, hạn 48h |

R1–R4 là nơi hai biến thể gặp nhau. Một lần giao lại (R2) và một đơn đổi đều phải đi qua cùng phép đặt chỗ sức chứa (R1). Khi ca đầy, các đơn này cũng tràn ca và có người chịu trách nhiệm (R4). Va chạm cụ thể nhất là ở ca Tối (AST-02): khách vắng giờ hành chính hẹn lại vào ca nhỏ nhất. Hệ thống xử lý bằng chỗ dự phòng có thể cấu hình (glossary mục 3.4).

## 3. Yêu cầu chức năng

| Mã | Yêu cầu | Vai trò | AS | BP | R |
|---|---|---|---|---|---|
| FR-01 | Nhận lô đơn từ hệ thống bán hàng của shop | system | – (seed) | BP-01 | – |
| FR-02 | Lập kế hoạch ca: khai báo số shipper từng ca, tính sức chứa | manager | AS-11 | BP-01 | R1 |
| FR-03 | Gán đơn vào ca có đặt chỗ sức chứa; đơn không còn chỗ vào hàng chờ phân lại | dispatcher | AS-01 | BP-01 | R1, R4 |
| FR-04 | Shipper nhận hàng và bắt đầu lần giao | courier | AS-02 | BP-02 | R2 |
| FR-05 | Ghi POD (OTP hoặc ảnh kiện) khi giao thành công; với đơn đổi, quét mã kiện thu hồi | courier | AS-03 | BP-02 | R3 |
| FR-06 | Ghi giao thất bại kèm mã lý do `RC-*` và bằng chứng: vị trí gần địa chỉ, đã gọi khách (GD-26) | courier | AS-04 | BP-02 | R2, R3 |
| FR-07 | Gửi liên kết cho khách tự chọn ca giao lại. Trang chỉ hiện các ca còn chỗ cho đơn giao lại trong 2 ngày tới; nếu khung khách muốn đã hết thì cho chọn "ưu tiên khung này" để vào hàng chờ. Khách được báo "tôi có ở nhà" để khiếu nại lần giao. CSKH xử lý khách không phản hồi và đơn sai địa chỉ (sửa địa chỉ rồi đặt ca hộ) | customer, care | AS-05 | BP-03 | R1, R2, R4 |
| FR-08 | Tự đánh giá chính sách giao lại sau mỗi lần thất bại: hẹn lại, chờ quyết định ngoại lệ, hay hoàn | system | AS-04 | BP-03 | R2 |
| FR-09 | Yêu cầu hoàn hàng (quản lý, CSKH kèm lý do, hoặc tự động khi quá hạn); thủ kho xác nhận nhập kho hàng hoàn hoặc kiện thu hồi kèm biên nhận | manager, care, hub | AS-07, AS-08 | BP-02, BP-03 | R3 |
| FR-10 | Báo cáo KPI: FADR, chi phí giao lại, tỷ lệ lấp đầy từng ca (tách phần dự phòng Tối), số đơn tràn ca theo `preferredSlot`, tỷ lệ hẹn lại đúng khung, số đơn hoàn | manager | AS-10 | – | R1, R2, R4 |
| FR-11 | Quyết định ngoại lệ ngân sách cho đơn đang chờ quyết định: duyệt (tối đa 1 lần/đơn, ghi người duyệt) hoặc yêu cầu hoàn | manager | AS-06, AS-07 | BP-03 | R2, R4 |
| FR-12 | Tra cứu nhật ký đầy đủ của một đơn: ai, làm gì, lúc nào, trạng thái trước/sau | mọi vai trò | AS-09 | – | R3, R4 |
| FR-13 | Phân cụm theo khu vực và sắp xếp thứ tự điểm dừng cho các đơn đã gán vào một ca, không vượt số đơn đã đặt chỗ | dispatcher | AS-12 | BP-01 | R1 |
| FR-14 | Tạo đơn đổi 1–1 cho một đơn đã giao theo yêu cầu shop; liên kết hai chiều; kiện cũ được thu hồi khi giao đơn đổi | dispatcher | AS-13 | BP-01, BP-02 | R3 |
| FR-15 | Đối soát đơn hết ca chưa có kết quả: hàng chưa tới khách thì hủy lần giao, hoàn chi phí lần đó và đưa đơn về hàng chờ | dispatcher, manager | AS-14 | BP-02 | R2, R4 |

## 4. Yêu cầu phi chức năng (có số)

| Mã | Thuộc tính | Phát biểu đo được | Phạm vi | Cách kiểm |
|---|---|---|---|---|
| NFR-A1 | Toàn vẹn | 0 trường hợp `reserved > capacity` ở bất kỳ ca nào, kể cả khi gán đồng thời | A | Test gán song song vào ca còn 1 chỗ: đúng 1 lệnh thành công |
| NFR-A2 | Hiệu năng | Gán lô 8.400 đơn vào ca trong ≤ 5 phút; một lệnh gán đơn lẻ ≤ 300 ms (p95) | A | Đo trên prototype với dữ liệu sinh 8.400 đơn (ước lượng, ghi rõ giới hạn) |
| NFR-A3 | Trách nhiệm | Đơn tràn ca có owner ngay khi tràn; 100% đơn tràn được xử lý trước đầu ca kế tiếp | A×B | KPI "đơn tràn quá hạn" = 0 trong demo S2 |
| NFR-B1 | Chi phí | Chi phí giao lại của mỗi đơn ≤ 36.000đ, trừ đơn có ngoại lệ được duyệt hoặc được bù lượt do khiếu nại; trần chốt lúc đánh giá nên đổi chính sách không làm đơn cũ thành vi phạm | B | Test S3: `retrySpent` không vượt ngưỡng; S6 |
| NFR-B2 | Hiệu quả | FADR ≥ 90% (kỳ vọng 92% theo GD-14) | B | KPI trên AC-07; xác nhận khi thí điểm |
| NFR-B3 | Kịp thời | Liên kết hẹn lại gửi cho khách ≤ 5 phút sau khi ghi thất bại | B | Thời điểm sự kiện gửi tin − thời điểm thất bại trong nhật ký |
| NFR-B4 | Khả năng thay đổi | Đổi ngân sách, chi phí/lần, thời hạn chờ hẹn, tỷ lệ dự phòng ca Tối mà **không sửa code**, có hiệu lực cho lần đánh giá hoặc đặt chỗ kế tiếp | B | S4: gọi AS-11 đổi ngân sách hoặc tỷ lệ dự phòng rồi chạy lại S3, S5 |
| NFR-AB1 | Đúng khung hẹn | Ngày thường: ≥ 90% đơn hẹn lại được xếp đúng khung khách chọn. Cao điểm: phần không xếp được phải vào hàng chờ có `preferredSlot`; 0 đơn bị xếp sai khung mà không có ghi nhận | A×B | KPI "hẹn lại đúng khung" trên AC-07; S5 |
| NFR-T1 | Truy vết | 100% chuyển trạng thái (kể cả đổi owner) sinh đúng 1 sự kiện; lệnh bị từ chối sinh 0 sự kiện | CORE | Test so sánh số sự kiện trước/sau |
| NFR-AV | Sẵn sàng | App shipper hoạt động 99,5% thời gian trong ca (≈ 1,2 phút gián đoạn/ca 4 giờ) | CORE | Ngoài phạm vi prototype; nêu trong Technology view và rủi ro |
| NFR-S1 | Riêng tư | POD không chứa ảnh mặt người nhận và không lưu mã OTP; app shipper chỉ hiện số điện thoại khách cho đơn chính shipper đó đang cầm hàng (lần giao đang mở, kể cả sau giờ ca khi chờ đối soát #17) | CORE | Kiểm tra dữ liệu POD và giao diện shipper |

## 5. Ràng buộc và ngoài phạm vi

**Ràng buộc:** CON-01 (sức chứa ca), CON-02 (ngân sách giao lại), cùng với các điều sau: đơn vị không thể tăng shipper quá 140 người (GD-05); kênh liên hệ khách chỉ qua SMS/Zalo OA (mock).

**Ngoài phạm vi** (mô phỏng hoặc không làm):

- thanh toán/COD;
- tối ưu tuyến toàn cục (VRP có cửa sổ thời gian): AC-03 qua AS-12 chỉ dùng heuristic phân cụm theo quận và láng giềng gần nhất;
- định vị GPS thời gian thực;
- định danh và xác thực người dùng thật (prototype dùng tham số vai trò);
- shipper mất mạng (đây là biến thể VI-C, không thuộc phạm vi nhóm).
