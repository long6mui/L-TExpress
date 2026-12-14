# Kịch bản bảo vệ và câu hỏi phản biện

Tài liệu dùng nội bộ để tập trước buổi bảo vệ. Số bảng, số mục và số trang theo bản `report/Nhom_19.pdf` hiện tại; slide theo `slides/Slide-bao-ve.pptx` (32 slide, 6 phần). **Lời nói nguyên văn của từng slide nằm trong phần Notes của file slide**; mục này chỉ giữ thứ tự, thời lượng và câu chốt để tập. **Bản nói đầy đủ** (chỉ tay vào đâu, giải thích thuật ngữ, câu nối, cách trả lời khi đổi giả định) nằm ở `docs/kich-ban-noi.md`.

## 1. Kịch bản trình bày

Thời lượng ước tính từ số âm tiết trong Notes, nói khoảng 160 âm tiết/phút (`node slides/build-slides.mjs` in lại con số này mỗi lần dựng). Bản đầy đủ khoảng **12,5 phút** (Long 6:32, Thành 6:09). Nhịp **K** là nói kỹ theo Notes, **L** là lướt.

| # | Phần | Người | Nhịp | Thời lượng | Câu chốt (bản 7 phút chỉ nói câu này ở slide không in đậm) |
|---|---|---|---|---|---|
| 1 | Mở đầu | Long | L | 0:19 | Giao thất bại làm mất chỗ của ca, nên hai bài toán phải giải chung. |
| 2 | Mở đầu | Long | L | 0:11 | Sáu phần, mỗi phần ứng với một mục barem. |
| 3 | ① Đặt vấn đề | Long | K | 0:26 | Ba chỗ đau: không biết ca đầy, giao lại không trần, đơn chờ không ai lo. |
| 4 | ① | Long | K | 0:24 | A là sức chứa ca, B là trần 20.000đ cho giao lại. |
| **5** | ① | Long | K | 0:31 | Phần thiếu chỗ của A chính là 1.500 lượt giao lại của B. |
| **6** | ① | Long | K | 0:25 | Va chạm dồn vào ca Tối: 128% sức chứa. |
| 7 | ① | Long | K | 0:25 | Bốn điều: không quá sức, trong hạn mức tiền, có bằng chứng, đơn chờ có người lo. |
| 8 | ② Giải pháp | Thành | K | 0:22 | Mọi đơn đi qua một cửa giữ chỗ, không có đường vòng. |
| **9** | ② | Thành | K | 0:27 | Sổ ca như sổ đặt bàn: có chỗ giữ riêng cho khách hẹn lại. |
| **10** | ② | Thành | K | 0:24 | Đơn mới thứ tư phải chờ, khách hẹn lại vào được chỗ giữ, ca không vượt. |
| **11** | ② | Thành | K | 0:37 | Mỗi đơn có hai vé giao lại, L&T chịu; hết vé chỉ khi shop yêu cầu, quản lý mới quyết trong 4 giờ. |
| **12** | ② | Thành | K | 0:24 | Khách 07 vắng ba lần: chi đúng trần, SMS lỗi không mất tin. |
| **13** | ② | Thành | K | 0:41 | Đơn chờ nào cũng có người giữ và hạn; ba đồng hồ tự chạy, kể cả đơn đang giao lúc hết ca. |
| 14 | ② | Thành | K | 0:26 | Ba thuật toán cùng chạy trên một đơn của Khách 11. |
| 15 | ③ Kiến trúc | Long | K | 0:23 | Sáu khoảng cách xếp theo phụ thuộc, thành lộ trình. |
| 16 | ③ | Long | K | 0:21 | Bốn tầng, mỗi tầng trả lời một câu hỏi; mô hình kiểm tự động. |
| 17 | ③ | Long | L | 0:14 | (bản 7 phút bỏ qua) Mũi tên quay về xếp ca là vòng A×B. |
| 18 | ③ | Long | K | 0:22 | Ba bảng dữ liệu giữ ba yêu cầu: sổ ca, ngân sách, đơn. |
| 19 | ③ | Long | L | 0:17 | (bản 7 phút bỏ qua) Một ứng dụng chia module vì lệnh giữ chỗ cần một giao dịch. |
| 20 | ③ | Long | K | 0:21 | Ô khoanh đỏ là cửa giữ chỗ; đơn thất bại quay lại đúng cửa này. |
| 21 | ③ | Long | K | 0:25 | Năm số trên quy trình ngoại lệ khớp lưu đồ thuật toán 2. |
| 22 | ④ Vì sao | Thành | K | 0:20 | Trọng số chốt trước khi chấm, điểm do script tính. |
| **23** | ④ | Thành | K | 0:26 | Chọn giữ chỗ trong CSDL, 4,50 điểm; cái giá là nghẽn đầu ca, vẫn trong 5 phút. |
| 24 | ④ | Thành | K | 0:26 | Quyết định 2 thắng sát nút nên phải thí điểm trước. |
| **25** | ⑤ Kiểm chứng | Thành | K | 0:19 | Yêu cầu nào cũng đi được tới một phép thử tự động. |
| 26 | ⑤ | Thành | K | 0:23 | Quét QR là mở được prototype; mỗi vai trò một màn hình. |
| **27** | ⑤ | Thành | K | 0:24 | 103/103, 131 bước, 1,3 giây, 0 lần vượt; demo cũng là test. |
| **28** | ⑤ | Thành | K | 0:30 | Giữ chỗ không tạo thêm chỗ, chỉ chọn ai phải chờ; mọi ngưỡng là tham số. |
| **29** | ⑥ Lộ trình | Long | K | 0:24 | Bốn bước, bước nào cũng có lợi ngay; bước 3 thí điểm trước. |
| 30 | ⑥ | Long | K | 0:26 | Hai rủi ro xác suất cao nhất đã có cách đỡ trong kiến trúc. |
| 31 | ⑥ | Long | K | 0:26 | Làm được, hạn chế, hướng phát triển: mỗi cột ba ý. |
| 32 | ⑥ | Long | L | 0:12 | Cảm ơn, mời hội đồng hỏi. |

**Bản 7 phút** (khi thầy giới hạn theo đề, 5–7 phút): nói đủ Notes ở 12 slide in đậm (khoảng 5,5 phút), các slide còn lại chỉ nói câu chốt (5–6 giây mỗi slide), bấm qua slide 17 và 19. Tổng khoảng 7 phút. Người chuyển lượt nói câu "em xin mời bạn…" ở slide 7, 14, 21, 28.

**Demo dự phòng (nếu hội đồng muốn xem):** `cd prototype && node server.js`, mở <http://localhost:3000>, bấm "Kịch bản mẫu" → S5 để thấy DH-012 vào TOI-16 nhờ chỗ giữ riêng (slide 10); rồi S3 để thấy đơn hết ngân sách sang `AWAITING_DECISION` với hạn 22:00 (slide 12). Ảnh chụp sẵn ở `report/figures/demo-*.png` nếu máy chiếu không chạy được. Bản cloud: https://lt-express.onrender.com, mở trước 2 phút để server thức dậy (mã QR ở slide 26 và 32).

### 1.1. Demo chéo laptop ↔ điện thoại (45 giây)

Chuẩn bị trước giờ bảo vệ: laptop bắt hotspot của điện thoại Thành (hoặc mạng nhóm đã thử), chạy `node server.js`, bấm "Đặt lại dữ liệu". Bấm "📱 Kết nối ĐT", quét mã App Shipper bằng điện thoại thứ nhất; giữ hộp thoại mở để quét mã khách bằng điện thoại thứ hai (hoặc cùng máy, đổi vai trò bằng nút ⇄). Badge "● N trực tuyến" phải bằng số điện thoại đã mở.

| Giây | Ai làm | Thao tác | Hội đồng thấy |
|---|---|---|---|
| 0–10 | Long, laptop | Tab Điều phối: tích "Chọn tất cả", xếp vào Ca Sáng 15/12 | Điện thoại Shipper rung, banner "Có đơn mới trong lộ trình", bộ lọc Tuyến Đống Đa / Hai Bà Trưng có số đơn |
| 10–18 | Long, laptop | "Sang ca kế tiếp" (08:00) | Điện thoại: banner "Ca giao đã bắt đầu", nút "Nhận hàng & bắt đầu giao" mở khóa |
| 18–30 | Thành, điện thoại | Nhận hàng một đơn, báo "Giao không thành công · Khách vắng nhà" | Laptop: toast "Từ điện thoại (Shipper)", badge tab Khách nhận tăng; điện thoại khách nhận tin nhắn mới |
| 30–45 | Thành, điện thoại khách | Mở tin nhắn, chọn một ca còn chỗ | Laptop: đơn nháy sang "Đã xếp ca"; ngăn "Đã xử lý & Hàng cầm về kho" trên app Shipper ghi lượt vừa rồi |

Câu chốt: các màn hình chỉ nhận tín hiệu "có thay đổi" qua `GET /api/stream`, rồi đọc lại bằng `GET /api/state`; mọi lệnh ghi vẫn đi qua 14 dịch vụ, nên sổ sức chứa và ngân sách giao lại không có đường vòng. Nếu mạng trường chặn kết nối giữa các máy: dùng `npx cloudflared tunnel` hoặc bản deploy cloud (README, mục Demo trên điện thoại); không được thì quay về demo một màn hình ở trên.

### 1.2. Số trên slide lấy từ đâu

**Nguồn của mọi con số.**
- Không có số nào là số đo của doanh nghiệp thật. L&T Express là tổ chức giả định, và đề cho phép mô phỏng dữ liệu.
- Số liệu đi theo ba tầng:
  1. Giả định đầu vào GD-01…GD-26, ở `docs/assumptions.md` mục 2 và Bảng 2.1 của báo cáo.
  2. Mô hình năng lực – giao lại tính ra số dẫn xuất (1.500, 128%, 300…), ở `docs/assumptions.md` mục 3, 3b, 4 và Bảng 2.2, 2.3, 8.1.
  3. Số chấm và số đo do công cụ sinh: điểm ADR (`tools/score-adr.mjs`), số test (`node --test`), thời gian gán lô (`bench/nfr-a2.json`).
- Slide không ghi dòng nguồn, để người nghe không vướng mã. Khi thầy hỏi một số trên slide, tra theo ba tầng ở trên; mã của báo cáo (GD-xx, R1, ADR-001…) chỉ dùng khi trả lời.
- Khi thầy hỏi "số này ở đâu ra", trả lời theo mẫu: **"giả định GD-xx, tính theo công thức ở Bảng 2.2"**. Không trả lời là "số thực tế".

**Đọc màu.** Xanh dương là biến thể A, cam là B, xám là phần chung của hai biến thể, đỏ là chỗ A gặp B. Ô cam ở slide 13 là trạng thái đơn đang chờ. Ô xanh nhạt "Nói đơn giản" giải thích thuật ngữ ngay tại chỗ (slide 4, 9, 11, 15, 16, 20).

**Slide 3–4, bối cảnh và đề bài.** 6.000 đơn/ngày thường (GD-01), 110 shipper ngày thường và 140 cao điểm (GD-05), ca Sáng 8–12, Chiều 13–17, Tối 18–21 (GD-03), 12% thất bại lần đầu (GD-06), 10.000đ một lần đi giao (GD-09), trần 20.000đ (GD-10, CON-02). "Giao lại tới 3 lần" là hiện trạng (`assumptions.md` mục 1, GD-08).

**Slide 5, số 1.500 (AST-01).**
- 8.400 đơn cao điểm = 6.000 × 1,4 (GD-02). Sức chứa = 140 × 2 ca × 30 điểm dừng (GD-04) = 8.400 chỗ.
- Thất bại lần đầu 8.400 × 12% = 1.008; khách vắng và sai địa chỉ (85%, GD-07) được giao lại: 857 đơn.
- Mỗi lần giao lại thất bại 50%, tối đa 3 lần: 857 × (1 + 0,5 + 0,25) ≈ 1.500.
- Sức chứa vừa bằng số đơn mới, nên toàn bộ 1.500 là phần thiếu. Câu chốt: **phần thiếu của A chính là khối lượng giao lại của B.**

**Slide 6, số 128% (AST-02).** Ca Tối có 60 shipper × 30 = 1.800 chỗ (GD-21). Nhu cầu = 15% đơn mới muốn Tối (GD-23) + 70% đơn hẹn lại chọn Tối (GD-22) = 1.260 + 1.050 = 2.310; 2.310 / 1.800 ≈ 128%, vượt 510 (Bảng 2.3).

**Slide 7, bốn yêu cầu.** R1–R4 ở `docs/requirements.md`, Bảng 2.5; tám nhóm người SH-01..08 ở Bảng 2.4. Dòng chữ nhỏ mỗi thẻ là kịch bản kiểm (Bảng 7.4).

**Slide 9–10, thuật toán 1.** Giả mã chép logic của `prototype/domain/capacityLedger.js`: đầy thì chờ; đơn mới chỉ được dùng tới `sức chứa − chỗ giữ`; chỗ giữ = phần nguyên của sức chứa × tỷ lệ, chỉ ở ca Tối (tỷ lệ mặc định 0,25). Ca Tối demo có 4 chỗ nên giữ 1. Năm bước ở slide 10 là kịch bản S5; dòng "nếu không giữ chỗ" là S4c (Bảng 7.2).

**Slide 11–12, thuật toán 2.** Logic của `prototype/domain/retryPolicy.js` và bước T-03.1. Lần đi giao đầu không tính vào ngân sách; mỗi lần giao lại trừ 10.000đ, nên trần 20.000đ = 2 lần giao lại. Slide 12 là kịch bản S3: chi phí 0 → 10.000 → 20.000đ, lần 3 sang chờ quản lý hạn 22:00 (18:00 + 4 giờ, GD-19), quản lý từ chối thì hoàn; SMS tắt ở lần 2 thì tin nằm trong outbox và được phát lại không trùng (ADR-003).

**Slide 13, thuật toán 3.** Rút gọn 10 trạng thái, 18 chuyển ở Bảng 5.1 thành 9 ô bằng lời thường. Ba đồng hồ: 24 giờ chờ khách rồi CSKH (GD-12), thêm 24 giờ không liên lạc được thì hoàn, 4 giờ chờ quản lý (GD-19), và hết ca: chưa nhận hàng thì về chờ xếp lại (chuyển #16), đang giao mà chưa báo kết quả thì Điều phối nhận đơn, hạn đầu ca kế, để gọi shipper đối soát (chuyển #17). Nếu bị hỏi vì sao #17 không tự đánh thất bại: kiện có thể đã giao mà shipper quên ghi; tự đánh thất bại sẽ trừ ngân sách và gửi tin hẹn lại sai. Điều phối đối soát xong (AS-14): hàng chưa tới khách và đã về kho thì chuyển #18, hủy lượt, hoàn chi phí, đơn về Chờ xếp ca, khách không mất lượt vì lỗi của L&T. Nếu bị hỏi tên trạng thái gốc: Chờ xếp ca = `PENDING_REASSIGN`, Chờ khách hẹn = `AWAITING_RESCHEDULE`, Chờ quản lý = `AWAITING_DECISION`, Chờ hoàn = `RETURN_REQUESTED`.

**Slide 14, theo chân Khách 11.** Ghép bước xếp ca, thất bại và khách đặt ca Tối của S5 với bước giao có OTP của S1. Ảnh điện thoại là trang hẹn của Khách 12 trong cùng kịch bản (Hình 7.2).

**Slide 15–21, kiến trúc.** Sáu khoảng cách là Bảng 9.1. Tháp 4 tầng tóm tắt các view V1–V5 (Hình 4.1–4.5); "26.940 phép kiểm, 0 lỗi" là kết quả `tools/check-models.mjs`. Ô khoanh đỏ ở slide 20 là T-01.2; năm số ở slide 21 là T-03.1, T-03.2, EV-03.3, T-03.4, T-03.6.

**Slide 22–24, quyết định.**
- Năm tiêu chí và trọng số TC-1..TC-5 = 30/20/20/15/15% ở Bảng 3.4, khóa ở Chương 3 **trước** khi chấm. Điểm từng ô nằm trong `tools/score-adr.mjs`, script sinh Bảng 6.1. Độ nhạy: đổi từng trọng số ±10 điểm phần trăm (Bảng 6.3).
- ADR-001: PA1 3,35, PA2 4,50, PA3 3,40. Phép tính PA2: 5×0,3 + 4×0,2 + 5×0,2 + 3×0,15 + 5×0,15 = 4,50. Ước tính đầu ca 8.400 lệnh × ~5 ms ≈ 42 giây, trong ngưỡng 5 phút; xem lại khi gán lô quá 3 phút hoặc khoảng 30.000 đơn/ngày.
- ADR-002 3,95, hơn PA2 "ngân sách, điều phối xếp lần giao lại" 3,70 đúng 0,25 < 0,3, quyết theo TC-1. ADR-003 4,25, hơn polling 3,65 là 0,60. ADR-004 4,45, hơn event sourcing 3,90 là 0,55.

**Slide 25, truy vết.** Bản rút gọn của Bảng 7.4; bản đủ (có stakeholder, FR, NFR) ở `docs/traceability.md`.

**Slide 27, bốn số kiểm thử.** 103/103 là kết quả `node --test`. 131 bước, 8 kịch bản là S1–S6 trong `public/scenarios.js`, cùng file mà nút "Kịch bản mẫu" chạy. 1,3 giây (1.329 ms) do `test/bench.test.js` đo ở quy mô 8.400 đơn, ghi ở `bench/nfr-a2.json` (Bảng 7.3); phải nói đây là **cận dưới**, vì prototype giữ dữ liệu trong bộ nhớ. Số đo dao động theo tải của máy (từng đo được 439 ms), nhưng luôn cách ngưỡng 5 phút hơn 200 lần. 0 lần vượt là điều mọi test đều kiểm (2.000 dãy lệnh ngẫu nhiên giữ `reserved ≤ capacity`).

**Slide 28, đổi giả định.** Biểu đồ là Bảng 8.1 (`assumptions.md` mục 3b): cao điểm, ca Tối mất 20% người còn 1.440 chỗ; nhu cầu 1.260 đơn mới + 480 đơn hẹn lại (70% của 685 lượt giao lại ở kiến trúc đích) = 1.740, nên **luôn có 300 đơn phải chờ**. Giữ chỗ 0: 300 đơn hẹn lại chờ; 0,25 (giữ 360 chỗ): 180 đơn mới + 120 đơn hẹn lại; 0,33 = 480 / 1.440: 300 đơn mới. Đơn hẹn lại bị đẩy sang ca ngày thì thất bại khoảng 50% thay vì 20%: 300 × 0,3 = 90 lần thất bại thêm ≈ 0,9 triệu đ/ngày. Chọn 0,25 vì tỷ lệ khách chọn Tối (GD-22) chưa đo; đổi được qua AS-11 sau thí điểm. Bảng năm dòng bên phải là `assumptions.md` mục 4.

**Slide 29–31.** Bốn bước và điều kiện nghiệm thu là Bảng 9.2; ngưỡng 40% khách dùng link lấy từ điều kiện xem lại của ADR-002. Tám rủi ro và mức xác suất/tác động là Bảng 9.3. Kết luận, hạn chế, hướng phát triển là Chương 10.

### 1.3. Khi thầy đổi một giả định

Mở slide 28, chỉ vào bảng bên phải rồi trả lời theo khung: **giả định nào đổi → con số nào trong mô hình đổi (`assumptions.md` mục 4) → hệ thống phản ứng thế nào → có phải sửa code không**. Câu trả lời mặc định cho câu cuối là "không": số shipper, ngân sách, tỷ lệ giữ chỗ, các hạn 24 giờ và 4 giờ đều là tham số đổi qua AS-11 (NFR-B4). Nếu có máy, chứng minh ngay bằng kịch bản S4a (bớt shipper), S4b (ngân sách 10.000đ) hoặc S4c (bỏ chỗ giữ) trong "Kịch bản mẫu". Nếu giả định bị đổi không có trong bảng, tính lại theo công thức ở `assumptions.md` mục 3 trước khi trả lời con số.

## 2. Mười chín câu phản biện

### Về tương tác A×B

**Q1. Vì sao không làm A và B thành hai hệ thống riêng?**
Vì chúng tranh cùng một tài nguyên. Phần thiếu 1.500 điểm dừng ngày cao điểm bằng đúng khối lượng giao lại (Bảng 2.2, AST-01). Lần giao lại do khách hẹn phải đặt chỗ qua cùng cửa của ADR-001; nếu tách, đơn hẹn lại sẽ vượt sổ hoặc bị đẩy sang lô sau. Mục 6.5 chỉ rõ: chọn PA1 của ADR-001 thì PA3 của ADR-002 mất ý nghĩa.

**Q2. Tỷ lệ dự phòng ca Tối 0,25 lấy ở đâu? Sao không dùng r* ≈ 0,33?**
Bảng 8.1: ở cao điểm có sức chứa Tối giảm 20%, luôn có 300 đơn phải chờ, dù tỷ lệ là bao nhiêu. Tỷ lệ chỉ chọn ai chờ. r* đẩy toàn bộ 300 đơn mới sang ca khác, và nó dựa trên GD-15 chưa đo. 0,25 bảo đảm ngày thường không đơn giao lại nào bị đẩy, giới hạn chỗ có thể bỏ trống ở 360. Đây là tham số chỉnh qua AS-11 (NFR-B4), sẽ đặt lại sau thí điểm.

**Q3. Nếu 90% khách hẹn lại chọn Tối thay vì 70% thì sao?**
Mục 2.5 đã tính: ngày cao điểm thiếu thêm khoảng 77 chỗ ở ca Tối. Các đơn đó vào hàng chờ có `preferredSlot` = TOI và có chủ (R4); KPI ca Tối là dấu hiệu sớm của RK-02 (Bảng 9.3).

### Về quyết định kiến trúc

**Q4. ADR-002 chỉ hơn 0,25 điểm. Có phải nhóm chỉnh trọng số để ra kết quả mong muốn?**
Không. Tiêu chí, trọng số và quy tắc hòa (chênh dưới 0,3 thì quyết theo TC-1) được khóa ở Chương 3 trước khi chấm, và điểm sinh từ `tools/score-adr.mjs`. Bảng 6.3 cho thấy ADR-002 nằm trong vùng hòa ở 6/10 trường hợp đổi trọng số. Nhóm nói thẳng đây là quyết định yếu nhất, nên roadmap đặt thí điểm ADR-002 trước khi mở rộng (Mục 9.2), kèm điều kiện quay về PA2: dưới khoảng 40% khách dùng liên kết hẹn.

**Q5. Khác biệt TC-1 giữa PA2 và PA3 của ADR-002 có thật không?**
Có, Bảng 6.2: cùng ngân sách 2 lần, PA3 trả lại 172 điểm dừng/ngày cho sổ sức chứa, tiết kiệm 1,7 triệu đ và giảm 120 đơn hoàn. Hai phương án chỉ khác ở chỗ ai chọn thời điểm giao lại.

**Q6. Sao giới hạn bằng ngân sách mà không giới hạn số lần giao?**
Đề VI-B cho trần chi phí 20.000đ/đơn (CON-02), không cho trần số lần. Ngân sách tự điều chỉnh khi chi phí một lần giao đổi (GD-09) và cho phép ngoại lệ có kiểm soát (S4b: ngoại lệ chỉ duyệt được một lần, `ERR_EXCEPTION_USED`). PA1 "tối đa 2 lần" của ADR-002 được chấm và thua 0,90 điểm (Bảng 6.1).

**Q7. Khóa dòng DO-LEDGER đầu ca có thành nút cổ chai không?**
Có thể, nên nó là RK-08. Ước tính 8.400 lệnh × 5 ms ≈ 42 giây, trong ngưỡng 5 phút của NFR-A2 (Mục 6.1). Điều kiện xem xét lại: gán lô vượt 3 phút hoặc quy mô vượt khoảng 30.000 đơn/ngày, khi đó chia sổ theo cụm quận.

**Q8. Bench 1,3 giây có chứng minh NFR-A2 không?**
Chỉ là cận dưới. Prototype giữ dữ liệu trong bộ nhớ, chưa gồm khóa dòng PostgreSQL và mạng (Mục 7.3). Điều nó chứng minh là thuật toán gán lô và sắp tuyến không phải phần tốn thời gian, và 0 lần `reserved > capacity` ở quy mô thật 8.400 đơn. Đo ở quy mô thật còn tìm ra một nút thắt mà demo 12 đơn không thấy: bộ hẹn giờ cũ quét lại mọi đơn sau mỗi lần chạy (O(n²)), hết ca 3.300 đơn mất 20,8 giây; đã đổi sang hàng đợi ưu tiên, còn 85 ms (Mục 7.3).

**Q9. Vì sao không dùng microservice?**
TC-3 (độ phức tạp vận hành): đơn vị 3 quận với đội IT nhỏ. Mục 4.5: một ứng dụng chia module, ranh giới module trùng AC-01..07 nên tách được về sau. Phép đặt chỗ nguyên tử của ADR-001 cũng cần trạng thái đơn và dòng sổ ở cùng một giao dịch.

**Q10. Vì sao T-03.1 đồng bộ còn T-03.2 bất đồng bộ?**
T-03.1 quyết định trạng thái kế tiếp của đơn (chờ hẹn lại hay chờ quyết định), nên shipper cần kết quả ngay và nó phải cùng giao dịch với việc trừ ngân sách. T-03.2 gửi SMS qua nhà cung cấp có thể lỗi; ADR-003 chọn outbox để lỗi nhà cung cấp không chặn shipper và tin không mất (S3: tin chờ outbox, phát lại không trùng).

**Q11. Sao không dùng event sourcing cho trọn vẹn?**
ADR-004 PA3 đáp ứng ngang về yêu cầu (TC-1 = 5) nhưng cần bản chiếu, ảnh chụp trạng thái và quản lý phiên bản sự kiện (TC-3 = 2), và khó ghép với câu cập nhật có điều kiện của ADR-001. PA2 thắng 0,55 điểm. Điều kiện xem xét lại: có yêu cầu kiểm toán dựng lại trạng thái quá khứ.

### Về giả định, phạm vi và kiểm chứng

**Q12. Các con số 92% FADR và 80% thành công khi khách tự hẹn lấy từ đâu?**
Là kỳ vọng thiết kế GD-14 và GD-15, không phải số đo (`docs/assumptions.md` mục 2). Báo cáo ghi rõ điều này. Nếu FADR vẫn 88% thì thiếu hụt còn khoảng 1.028 điểm dừng; vì vậy WP-03 thí điểm Đống Đa 4 tuần để đo trước khi mở rộng.

**Q13. Nếu bỏ giả định GD-18 (giữ shipper thời vụ thêm một ngày) thì sao?**
Đơn tràn sau đợt cao điểm cần 12–13 ngày để hấp thụ, dài hơn khoảng cách giữa hai đợt (GD-17). "Tràn ca là tạm thời" không còn đúng: R4 phải nâng thành cảnh báo tồn đọng nhiều ngày và RK-01 tăng mức tác động. Đây là điều kiện thứ 2 ở Mục 8.3.

**Q14. Làm sao biết slide, báo cáo, mô hình và code không lệch nhau?**
Một nguồn mã duy nhất là `docs/glossary.md`. `tools/check-models.mjs` kiểm mô hình ArchiMate và BPMN (26.940 phép kiểm, 0 lỗi). `tools/check-consistency.mjs` quét báo cáo, slide, docs và prototype tìm mã lạ. Kịch bản S1–S6 ở `public/scenarios.js` được cả giao diện và `test/api.test.js` dùng. Bảng 7.4 truy vết R1–R4 tới BPMN, ADR, API và test.

**Q15. POD có ảnh và số điện thoại, xử lý dữ liệu cá nhân thế nào?**
GD-16: POD là OTP 4 số hoặc ảnh kiện tại cửa (gắn cờ hậu kiểm), không chụp mặt người nhận. NFR-S1: app shipper chỉ hiện số điện thoại của đơn chính shipper đó đang cầm hàng đang chạy; OTP và token liên kết hẹn chỉ khách thấy; nhật ký chỉ lưu phương thức POD, không lưu mã. Giới hạn của bản mock: `/api/state` mới che số, OTP, token chứ chưa tách dữ liệu theo vai trò (Mục 10.2). Rủi ro lộ dữ liệu là RK-07 (Bảng 9.3), giảm nhẹ thêm bằng phân quyền theo vai trò; dấu hiệu sớm là truy cập ảnh POD bất thường.

**Q16. Demo chỉ có 12 đơn, dữ liệu lớn thì hệ thống còn chạy tốt không?**
Demo 12 đơn để thầy **thấy luồng**; quy mô được kiểm riêng bằng benchmark. Có thể chạy ngay trước hội đồng: `cd prototype` rồi `node --test test/bench.test.js` (khoảng 5 giây). Lệnh này sinh 8.400 đơn của ngày cao điểm, gán qua HTTP theo lô 500 đơn, sắp tuyến, tua qua hết ca, rồi ghi `bench/nfr-a2.json`. Số đo: gán và sắp tuyến khoảng 1,3 giây; lệnh gán lẻ p95 dưới 4 ms (20 lệnh song song dưới 50 ms); hết ca 3.300 đơn 85 ms; 0 lần vượt sức chứa. Ba ý cần nói thêm. (1) Đây là cận dưới vì dữ liệu trong bộ nhớ; trên PostgreSQL ước khoảng 42 giây cho 8.400 lệnh, vẫn dưới 5 phút, và bước 2 của lộ trình nghiệm thu đúng phép đo này trên CSDL thật. (2) Đo ở quy mô thật đã tìm ra và sửa nút thắt bộ hẹn giờ O(n²) (20,8 giây → 85 ms). (3) Khi vượt ngưỡng xem lại của ADR-001 (gán lô quá 3 phút, hơn 3 hub, hoặc khoảng 30.000 đơn/ngày): chia sổ ca theo quận, đánh index cột hạn xử lý để bộ hẹn giờ chỉ đọc đơn tới hạn, cắt tuyến mỗi quận thành nhiều tuyến 30 điểm cho từng shipper (hiện mỗi quận là một tuyến), phân trang danh sách trên giao diện. Phần không đổi khi lớn lên là luật: mỗi lần đặt chỗ vẫn là một câu lệnh có điều kiện trên một dòng sổ ca.

### Về chi phí và chống gian lận

**Q17. Ngân sách 20.000đ ai trả: shop, khách hay L&T?**
GD-25, làm như các hãng giao nhận lớn trong nước: cước shop trả đã gồm lần giao đầu và tối đa 2 lần giao lại. 10.000đ/lần là chi phí của chính L&T (lương ca, kho, điều phối phân bổ cho một điểm dừng; xe và xăng shipper tự lo), nên 20.000đ là **trần chi phí nội bộ**, không thu thêm của khách hay shop. Đơn phải hoàn thì shop trả phí hoàn. Lần giao thứ ba (ngoại lệ, T-03.4) chỉ có khi shop yêu cầu và quản lý duyệt, phí lần đó tính cho shop. Vì vậy ngân sách là cách L&T tự giới hạn chi phí của mình, không phải phí phạt khách (Bảng 2.1 dòng GD-25 và đoạn "Ai trả chi phí giao lại" ngay sau Bảng 2.2, Mục 2.3).

**Q18. Shipper cố tình treo đơn hoặc báo thất bại để được trả thêm thì sao?**
Không có tiền để kiếm: shipper nhận lương ca và thưởng theo đơn giao **thành công**, giao lại không có tiền công riêng (GD-25). Rủi ro thật là báo thất bại "cho xong". Mỗi lần như vậy đốt 10.000đ ngân sách (B) và chiếm một điểm dừng ở ca sau (A), nên chống gian lận cũng thuộc vòng A×B. Ba lớp chặn (Mục 8.3): (1) AS-04 chỉ nhận từ đúng shipper của lần giao (`ERR_NOT_ATTEMPT_OWNER`), cần vị trí cách địa chỉ ≤ 300 m, và với khách vắng hay sai địa chỉ phải có cuộc gọi qua tổng đài ẩn số; thiếu là `ERR_EVIDENCE_REQUIRED` (GD-26). (2) Khách được khiếu nại "tôi có ở nhà" một lần; đơn được bù một lượt vào ngân sách. (3) KPI theo từng shipper: số thất bại, số bị khiếu nại, số đơn hết ca chưa báo, số POD bằng ảnh. Treo đơn tới hết ca thì #17 giao đơn cho điều phối đối soát; hàng chưa tới khách thì #18 hủy lượt và hoàn chi phí. Demo: kịch bản S6.

**Q19. OTP có thật không? Shipper tự điền được không?**
Khi shipper nhận hàng (#3, T-02.1), hệ thống sinh OTP 4 số, chỉ lưu dạng băm trên lần giao, và AC-06 nhắn riêng cho khách. Đây là tin thứ hai của đơn; tin thứ nhất báo khung ca. API che mã với mọi vai trò khác khách. Shipper hỏi khách đọc mã rồi nhập; sai 5 lần thì khóa mã của lần giao đó (`ERR_OTP_INVALID`). Đơn đổi bắt buộc OTP. Đơn thường có thể ghi bằng ảnh kiện tại cửa, nhưng bị gắn cờ hậu kiểm và tính vào KPI của shipper. Nhật ký chỉ lưu phương thức POD, không lưu mã (ADR-004). Demo: S1, nhập sai OTP bị chặn hai lần.

## 3. Câu dễ bị hỏi thêm, trả lời một dòng

- *TOGAF dùng ở đâu?* Mục 1.4, Bảng 1.1: các pha TOGAF ADM được dùng và chương tương ứng; Gap Analysis ở Bảng 9.1.
- *Vì sao 30 điểm dừng/shipper?* CON-01: sức chứa ca = số shipper × 30 điểm dừng; số shipper mỗi ca đổi được qua AS-11 mà không sửa code (S4a).
- *Prototype khác sản phẩm thế nào?* Dữ liệu trong bộ nhớ, broker là một mảng, SMS giả lập; ranh giới AC và hợp đồng REST giữ đúng thiết kế (Bảng 7.1).
- *VI-C (shipper ngoại tuyến) thì sao?* Ngoài phạm vi; là điều kiện thứ 4 ở Mục 8.4 và hướng phát triển ở Chương 10.
