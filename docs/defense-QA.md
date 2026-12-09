# Kịch bản bảo vệ và câu hỏi phản biện

Tài liệu dùng nội bộ để tập trước buổi bảo vệ. Số bảng, số mục và số trang theo bản `report/main.pdf` hiện tại; slide theo `slides/Slide-bao-ve.pptx`. Ghi chú thuyết trình chi tiết cho từng slide nằm trong phần Notes của file slide.

## 1. Kịch bản 6 phút

| Slide | Người nói | Thời lượng | Ý chính phải nói | Dẫn chứng |
|---|---|---|---|---|
| 1. Bìa | Long | 0:15 | Nhóm 19, chủ đề VI, làm đồng thời VI-A và VI-B. Luận điểm: hai biến thể là một vòng. | |
| 2. Bối cảnh A/B | Long | 0:40 | A thiếu chỗ, B tốn tiền giao lại. Ngày cao điểm thiếu 1.500 điểm dừng, đúng bằng khối lượng giao lại. Ca Tối quá tải 128%. | Bảng 3.2, Bảng 3.3 |
| 3. R1–R4 | Long | 0:30 | R1 cho A, R2 cho B, R3 lõi, R4 sinh ra từ A×B. Mỗi yêu cầu có NFR đo được và kịch bản kiểm. | Bảng 3.5, Bảng 8.4 |
| 4. V1 Motivation | Long | 0:30 | AST-01, AST-02 là chỗ A gặp B. PRI-01 và PRI-02 quyết định hình dạng kiến trúc. | Hình 5.1, Bảng 5.1 |
| 5. PL-0 → V4 | Long | 0:35 | Từ Excel và Zalo sang 7 thành phần, 13 dịch vụ. Ba đối tượng dữ liệu mang ràng buộc: DO-LEDGER, DO-BUDGET, DO-ORDER. | Hình 5.2, 5.5, Bảng 5.2 |
| 6. BPMN-01 | Thành | 0:30 | Mọi đơn (mới, đổi, hẹn lại) đi qua T-01.2. Hết chỗ là sang hàng chờ có chủ và hạn, không phải lỗi. | Hình 6.1 |
| 7. BPMN-03 | Thành | 0:30 | T-03.1 đồng bộ, T-03.2 bất đồng bộ. Hai bộ hẹn giờ 24h và 4h bảo đảm R4. | Hình 6.3, Bảng 6.1 |
| 8. ADR-001 | Thành | 0:35 | Tiêu chí khóa trước khi chấm. PA2 thắng 1,10 điểm. Đánh đổi: tối ưu tuyến cục bộ, tranh chấp dòng sổ. | Bảng 4.4, 7.1 |
| 9. ADR-002/003/004 | Thành | 0:35 | ADR-002 là quyết định yếu nhất, thắng trong vùng hòa nhờ TC-1, nên phải thí điểm. ADR-003 và ADR-004 dùng chung DO-EVENT làm outbox. | Bảng 7.2, 7.3 |
| 10. Kiểm chứng | Thành | 0:40 | 64/64 test, 7 kịch bản 100 bước dùng chung với nút "Kịch bản mẫu". 439 ms là cận dưới. Nếu có máy: demo S5 trực tiếp, hoặc demo chéo laptop ↔ điện thoại (mục 1.1). | Bảng 8.2, 8.3, Hình 8.1–8.3 |
| 11. Thảo luận A×B | Long | 0:40 | Dự phòng không tạo chỗ, chỉ chọn ai chờ. Chọn 0,25 vì r* dựa trên giả định chưa đo. Bốn điều kiện làm kiến trúc sai. | Bảng 9.1, Mục 9.3 |
| 12. Lộ trình, rủi ro, kết luận | Long | 0:40 | PL-1 → PL-3, thí điểm Đống Đa 4 tuần. RK-02 và RK-06. Ba đóng góp. Mời hội đồng hỏi. | Bảng 10.2, 10.3, Chương 11 |

Tổng khoảng 6 phút. Nếu bị giới hạn 5 phút: bỏ slide 4 (nói một câu ở slide 3) và rút slide 7 còn 15 giây.

**Demo dự phòng (nếu hội đồng muốn xem):** `cd prototype && node server.js`, mở <http://localhost:3000>, bấm "Kịch bản mẫu" → S5 để thấy DH-012 vào TOI-16 nhờ chỗ giữ riêng; rồi S3 để thấy đơn hết ngân sách sang `AWAITING_DECISION` với hạn 22:00. Ảnh chụp sẵn ở `report/figures/demo-*.png` nếu máy chiếu không chạy được.

### 1.1. Demo chéo laptop ↔ điện thoại (45 giây)

Chuẩn bị trước giờ bảo vệ: laptop bắt hotspot của điện thoại Thành (hoặc mạng nhóm đã thử), chạy `node server.js`, bấm "Đặt lại dữ liệu". Bấm "📱 Kết nối ĐT", quét mã App Shipper bằng điện thoại thứ nhất; giữ hộp thoại mở để quét mã khách bằng điện thoại thứ hai (hoặc cùng máy, đổi vai trò bằng nút ⇄). Badge "● N trực tuyến" phải bằng số điện thoại đã mở.

| Giây | Ai làm | Thao tác | Hội đồng thấy |
|---|---|---|---|
| 0–10 | Long, laptop | Tab Điều phối: tích "Chọn tất cả", xếp vào Ca Sáng 15/12 | Điện thoại Shipper rung, banner "Có đơn mới trong lộ trình", bộ lọc Tuyến Đống Đa / Hai Bà Trưng có số đơn |
| 10–18 | Long, laptop | "Sang ca kế tiếp" (08:00) | Điện thoại: banner "Ca giao đã bắt đầu", nút "Nhận hàng & bắt đầu giao" mở khóa |
| 18–30 | Thành, điện thoại | Nhận hàng một đơn, báo "Giao không thành công · Khách vắng nhà" | Laptop: toast "Từ điện thoại (Shipper)", badge tab Khách nhận tăng; điện thoại khách nhận tin nhắn mới |
| 30–45 | Thành, điện thoại khách | Mở tin nhắn, chọn một ca còn chỗ | Laptop: đơn nháy sang "Đã xếp ca"; ngăn "Đã xử lý & Hàng cầm về kho" trên app Shipper ghi lượt vừa rồi |

Câu chốt: các màn hình chỉ nhận tín hiệu "có thay đổi" qua `GET /api/stream`, rồi đọc lại bằng `GET /api/state`; mọi lệnh ghi vẫn đi qua 13 dịch vụ, nên sổ sức chứa và ngân sách giao lại không có đường vòng. Nếu mạng trường chặn kết nối giữa các máy: dùng `npx cloudflared tunnel` hoặc bản deploy cloud (README, mục Demo trên điện thoại); không được thì quay về demo một màn hình ở trên.

## 2. Mười lăm câu phản biện

### Về tương tác A×B

**Q1. Vì sao không làm A và B thành hai hệ thống riêng?**
Vì chúng tranh cùng một tài nguyên. Phần thiếu 1.500 điểm dừng ngày cao điểm bằng đúng khối lượng giao lại (Bảng 3.2, AST-01). Lần giao lại do khách hẹn phải đặt chỗ qua cùng cửa của ADR-001; nếu tách, đơn hẹn lại sẽ vượt sổ hoặc bị đẩy sang lô sau. Mục 7.5 chỉ rõ: chọn PA1 của ADR-001 thì PA3 của ADR-002 mất ý nghĩa.

**Q2. Tỷ lệ dự phòng ca Tối 0,25 lấy ở đâu? Sao không dùng r* ≈ 0,33?**
Bảng 9.1: ở cao điểm có sức chứa Tối giảm 20%, luôn có 300 đơn phải chờ, dù tỷ lệ là bao nhiêu. Tỷ lệ chỉ chọn ai chờ. r* đẩy toàn bộ 300 đơn mới sang ca khác, và nó dựa trên GD-15 chưa đo. 0,25 bảo đảm ngày thường không đơn giao lại nào bị đẩy, giới hạn chỗ có thể bỏ trống ở 360. Đây là tham số chỉnh qua AS-11 (NFR-B4), sẽ đặt lại sau thí điểm.

**Q3. Nếu 90% khách hẹn lại chọn Tối thay vì 70% thì sao?**
Mục 3.5 đã tính: ngày cao điểm thiếu thêm khoảng 77 chỗ ở ca Tối. Các đơn đó vào hàng chờ có `preferredSlot` = TOI và có chủ (R4); KPI ca Tối là dấu hiệu sớm của RK-02 (Bảng 10.3).

### Về quyết định kiến trúc

**Q4. ADR-002 chỉ hơn 0,25 điểm. Có phải nhóm chỉnh trọng số để ra kết quả mong muốn?**
Không. Tiêu chí, trọng số và quy tắc hòa (chênh dưới 0,3 thì quyết theo TC-1) được khóa ở Chương 4 trước khi chấm, và điểm sinh từ `tools/score-adr.mjs`. Bảng 7.3 cho thấy ADR-002 nằm trong vùng hòa ở 6/10 trường hợp đổi trọng số. Nhóm nói thẳng đây là quyết định yếu nhất, nên roadmap đặt thí điểm ADR-002 trước khi mở rộng (Mục 10.2), kèm điều kiện quay về PA2: dưới khoảng 40% khách dùng liên kết hẹn.

**Q5. Khác biệt TC-1 giữa PA2 và PA3 của ADR-002 có thật không?**
Có, Bảng 7.2: cùng ngân sách 2 lần, PA3 trả lại 172 điểm dừng/ngày cho sổ sức chứa, tiết kiệm 3,1 triệu đ và giảm 120 đơn hoàn. Hai phương án chỉ khác ở chỗ ai chọn thời điểm giao lại.

**Q6. Sao giới hạn bằng ngân sách mà không giới hạn số lần giao?**
Đề VI-B cho trần chi phí 36.000đ/đơn (CON-02), không cho trần số lần. Ngân sách tự điều chỉnh khi chi phí một lần giao đổi (GD-09) và cho phép ngoại lệ có kiểm soát (S4b: ngoại lệ chỉ duyệt được một lần, `ERR_EXCEPTION_USED`). PA1 "tối đa 2 lần" của ADR-002 được chấm và thua 0,90 điểm (Bảng 7.1).

**Q7. Khóa dòng DO-LEDGER đầu ca có thành nút cổ chai không?**
Có thể, nên nó là RK-08. Ước tính 8.400 lệnh × 5 ms ≈ 42 giây, trong ngưỡng 5 phút của NFR-A2 (Mục 7.1). Điều kiện xem xét lại: gán lô vượt 3 phút hoặc quy mô vượt khoảng 30.000 đơn/ngày, khi đó chia sổ theo cụm quận.

**Q8. Bench 439 ms có chứng minh NFR-A2 không?**
Chỉ là cận dưới. Prototype giữ dữ liệu trong bộ nhớ, chưa gồm khóa dòng PostgreSQL và mạng (Mục 8.3). Điều nó chứng minh là thuật toán gán lô và sắp tuyến không phải phần tốn thời gian, và 0 lần `reserved > capacity` ở quy mô thật 8.400 đơn.

**Q9. Vì sao không dùng microservice?**
TC-3 (độ phức tạp vận hành): đơn vị 3 quận với đội IT nhỏ. Mục 5.5: một ứng dụng chia module, ranh giới module trùng AC-01..07 nên tách được về sau. Phép đặt chỗ nguyên tử của ADR-001 cũng cần trạng thái đơn và dòng sổ ở cùng một giao dịch.

**Q10. Vì sao T-03.1 đồng bộ còn T-03.2 bất đồng bộ?**
T-03.1 quyết định trạng thái kế tiếp của đơn (chờ hẹn lại hay chờ quyết định), nên shipper cần kết quả ngay và nó phải cùng giao dịch với việc trừ ngân sách. T-03.2 gửi SMS qua nhà cung cấp có thể lỗi; ADR-003 chọn outbox để lỗi nhà cung cấp không chặn shipper và tin không mất (S3: tin chờ outbox, phát lại không trùng).

**Q11. Sao không dùng event sourcing cho trọn vẹn?**
ADR-004 PA3 đáp ứng ngang về yêu cầu (TC-1 = 5) nhưng cần bản chiếu, ảnh chụp trạng thái và quản lý phiên bản sự kiện (TC-3 = 2), và khó ghép với câu cập nhật có điều kiện của ADR-001. PA2 thắng 0,55 điểm. Điều kiện xem xét lại: có yêu cầu kiểm toán dựng lại trạng thái quá khứ.

### Về giả định, phạm vi và kiểm chứng

**Q12. Các con số 92% FADR và 80% thành công khi khách tự hẹn lấy từ đâu?**
Là kỳ vọng thiết kế GD-14 và GD-15, không phải số đo (`docs/assumptions.md` mục 2). Báo cáo ghi rõ điều này. Nếu FADR vẫn 88% thì thiếu hụt còn khoảng 1.028 điểm dừng; vì vậy WP-03 thí điểm Đống Đa 4 tuần để đo trước khi mở rộng.

**Q13. Nếu bỏ giả định GD-18 (giữ shipper thời vụ thêm một ngày) thì sao?**
Đơn tràn sau đợt cao điểm cần 12–13 ngày để hấp thụ, dài hơn khoảng cách giữa hai đợt (GD-17). "Tràn ca là tạm thời" không còn đúng: R4 phải nâng thành cảnh báo tồn đọng nhiều ngày và RK-01 tăng mức tác động. Đây là điều kiện thứ 2 ở Mục 9.3.

**Q14. Làm sao biết slide, báo cáo, mô hình và code không lệch nhau?**
Một nguồn mã duy nhất là `docs/glossary.md`. `tools/check-models.mjs` kiểm mô hình ArchiMate và BPMN (19.928 phép kiểm, 0 lỗi). `tools/check-consistency.mjs` quét báo cáo, slide, docs và prototype tìm mã lạ. Kịch bản S1–S5 ở `public/scenarios.js` được cả giao diện và `test/api.test.js` dùng. Bảng 8.4 truy vết R1–R4 tới BPMN, ADR, API và test.

**Q15. POD có ảnh và số điện thoại, xử lý dữ liệu cá nhân thế nào?**
GD-16: POD là OTP 4 số hoặc ảnh kiện tại cửa, không chụp mặt người nhận. NFR-S1: số điện thoại khách bị che trên app shipper sau khi đơn kết thúc. Rủi ro lộ dữ liệu là RK-07 (Bảng 10.3), giảm nhẹ thêm bằng phân quyền theo vai trò; dấu hiệu sớm là truy cập ảnh POD bất thường.

## 3. Câu dễ bị hỏi thêm, trả lời một dòng

- *TOGAF dùng ở đâu?* Chương 2, Bảng 2.1: các pha TOGAF ADM được dùng và chương tương ứng; Gap Analysis ở Bảng 10.1.
- *Vì sao 30 điểm dừng/shipper?* CON-01: sức chứa ca = số shipper × 30 điểm dừng; số shipper mỗi ca đổi được qua AS-11 mà không sửa code (S4a).
- *Prototype khác sản phẩm thế nào?* Dữ liệu trong bộ nhớ, broker là một mảng, SMS giả lập; ranh giới AC và hợp đồng REST giữ đúng thiết kế (Bảng 8.1).
- *VI-C (shipper ngoại tuyến) thì sao?* Ngoài phạm vi; là điều kiện thứ 4 ở Mục 9.3 và hướng phát triển ở Chương 11.
