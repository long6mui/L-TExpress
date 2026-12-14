# Giả định và mô hình ước lượng

> Mọi con số dưới đây là **giả định** của nhóm, vì đề cho phép mô phỏng (mock) dữ liệu. Chúng được chọn để đủ thực tế và đủ cụ thể để kiểm chứng.
> Giả định nào **ảnh hưởng tới quyết định kiến trúc** thì có cột "Ảnh hưởng". Khi giảng viên đổi giả định, tra cột này để biết cần xem lại phần nào.
> Nguyên tắc: không giả định nào được phép làm mất ràng buộc chính của biến thể A hoặc B. Ví dụ, nhóm **không** giả định "có thể thuê thêm shipper không giới hạn" hay "khách luôn có nhà".

## 1. Tổ chức giả định

**Long Thành Express (L&T Express)** là đơn vị giao hàng chặng cuối nội thành Hà Nội (tổ chức hư cấu).

- 1 hub phân loại tại Đống Đa, phục vụ 3 quận đông dân: Đống Đa, Hai Bà Trưng, Thanh Xuân.
- Khách hàng của L&T Express là các shop thương mại điện tử (ACT-SHOP). Đơn đến từ hệ thống bán hàng của shop (AC-EXT-01) theo lô, mỗi tối và mỗi sáng.
- Hiện trạng (PL-0): điều phối viên chia đơn bằng Excel theo khu vực; shipper báo kết quả qua nhóm Zalo; kho ghi sổ tay hàng hoàn. **Không có khái niệm sức chứa ca** và **không có giới hạn chi phí giao lại**: shipper giao lại "đến khi được", tối đa 3 lần giao lại.

## 2. Bảng giả định

| Mã | Giả định | Giá trị | Phạm vi | Ảnh hưởng |
|---|---|---|---|---|
| GD-01 | Đơn mới/ngày, ngày thường | 6.000 | A | Quy mô NFR-A2 |
| GD-02 | Đơn mới/ngày, cao điểm (sale, lễ) | 8.400 (+40%) | A | DRV-01, NFR-A2 |
| GD-03 | Ca giao | Sáng 8–12, Chiều 13–17, Tối 18–21 | A | DO-SHIFT, BP-01 |
| GD-04 | Năng lực một shipper | 30 điểm dừng/ca, 2 ca/ngày | A | CON-01 |
| GD-05 | Số shipper | 110 ngày thường, 140 cao điểm (+30 thời vụ, đã là mức tối đa tuyển được) | A | Sức chứa không co giãn vô hạn |
| GD-06 | Tỷ lệ giao thành công lần đầu (FADR), hiện trạng | 88% | B | Mô hình mục 3 |
| GD-07 | Cơ cấu lý do thất bại | Khách vắng 60%, sai địa chỉ 25%, từ chối 15% | B | RC-* |
| GD-08 | Tỷ lệ thành công của lần giao lại, hiện trạng (không hẹn trước) | 50% | B | Mô hình mục 3 |
| GD-09 | Chi phí một lần giao | 10.000đ: phần lương ca, lưu kho, điều phối L&T phân bổ cho một điểm dừng (một ca 30 điểm ≈ 300.000đ); xe và xăng do shipper tự lo; L&T chịu, không thu shop, không trả thêm shipper | B | DO-POLICY.costPerAttempt |
| GD-10 | Ngân sách giao lại | 20.000đ/đơn (= 2 lần giao lại) | B | CON-02, ADR-002 |
| GD-11 | Chi phí tin nhắn SMS/Zalo OA | 300đ/tin, 2 tin/đơn: báo ca khi xếp ca, OTP khi shipper nhận hàng | B | Trade-off ADR-002 |
| GD-12 | Thời hạn chờ khách hẹn lại | 24h, sau đó CSKH gọi thêm 24h | B | E-03.1, T-03.3 |
| GD-13 | Hạn xử lý đơn tràn ca | Trước giờ bắt đầu ca kế tiếp | A×B | R4 |
| GD-14 | Mức kỳ vọng khi có báo trước khung giờ | FADR 88% → 92% | B | OUT-01 |
| GD-15 | Mức kỳ vọng khi khách tự hẹn lại | Thành công lần giao lại 50% → 80% | B | ADR-002 |
| GD-16 | POD | OTP 4 số sinh cho từng lần giao, gửi khách khi shipper nhận hàng, kiểm khi ghi POD (sai 5 lần thì khóa); hoặc ảnh kiện tại cửa, gắn cờ hậu kiểm. Đơn đổi bắt buộc OTP. Không chụp mặt người nhận | CORE | R3, NFR-S1 |
| GD-17 | Độ dài một đợt cao điểm | Tối đa 2 ngày liên tiếp (flash sale, lễ), cách nhau ≥ 7 ngày | A | Ghi chú hấp thụ tràn ca, mục 3 |
| GD-18 | Giữ lực lượng thời vụ sau cao điểm | 30 shipper thời vụ ở lại thêm 1 ngày sau mỗi đợt | A | Ghi chú hấp thụ tràn ca; RK dồn đơn |
| GD-19 | Hạn quyết định ngoại lệ ngân sách | 4h kể từ khi đơn vào `AWAITING_DECISION`; quá hạn thì hệ thống tự yêu cầu hoàn | B | R2, R4, T-03.4 |
| GD-20 | Tỷ lệ đơn đổi | ~1% số đơn đã giao; mỗi đơn đổi chiếm 1 điểm dừng như đơn thường | CORE | Sức chứa, AS-13 |
| GD-21 | Phân bổ ca-người theo ca (mỗi shipper làm 2 ca) | Cao điểm: Sáng 110, Chiều 110, Tối 60 → sức chứa 3.300 / 3.300 / **1.800**. Ngày thường: Sáng 90, Chiều 85, Tối 45 → 2.700 / 2.550 / **1.350**. Ca Tối ít người nhận nhất | A | DO-LEDGER, AST-02 |
| GD-22 | Khung giờ khách chọn khi hẹn lại | 70% đơn hẹn lại chọn Ca Tối, vì khách vắng trong giờ hành chính | A×B | AST-02, mục 3b |
| GD-23 | Đơn mới yêu cầu giao Tối | 15% số đơn mới (shop chọn khung tối cho khách đi làm) | A | Mục 3b |
| GD-24 | Hạn hẹn lại | Trang hẹn lại chỉ hiện các ca trong 2 ngày kế tiếp (`rescheduleHorizonDays = 2`) | B | AS-05 |
| GD-25 | Mô hình chi phí và trả công (như các hãng giao hàng nội địa) | Cước shop trả gồm lần giao đầu và tối đa 2 lần giao lại; chi phí giao lại do L&T chịu, nên 20.000đ là trần chi phí nội bộ. Đơn hoàn thì shop trả phí hoàn. Lần giao thêm ngoài trần chỉ khi shop yêu cầu, quản lý duyệt và tính phí shop. Shipper hưởng lương ca + thưởng theo đơn giao thành công, không có tiền công theo lượt giao lại | B | CON-02, ADR-002, R2 |
| GD-26 | Bằng chứng giao thất bại | Vị trí lúc báo thất bại cách địa chỉ ≤ 300 m (`evidenceRadiusM`); lý do khách vắng và sai địa chỉ phải đã gọi khách qua tổng đài ẩn số. Khách được khiếu nại "có ở nhà" một lần, đơn được bù một lượt; KPI theo dõi tỷ lệ thất bại và khiếu nại theo từng shipper | B | R3, AS-04, AS-05 |

Tham số thiết kế (không phải giả định): `eveningRetryReserveRatio` mặc định = **0,25**, tức giữ 25% sức chứa ca Tối cho đơn giao lại. Giá trị này được chọn ở Chương 8 và có thể đổi qua AS-11.

GD-14 và GD-15 là **kỳ vọng thiết kế**, không phải số đo. Báo cáo phải ghi rõ điều này. Kế hoạch thí điểm ở chương Roadmap là nơi xác nhận hoặc bác bỏ hai con số này.

## 3. Mô hình ước lượng năng lực – giao lại (ngày cao điểm)

Gọi:

- *N*: số đơn mới mỗi ngày;
- *F* = *N* × (1 − FADR): số đơn thất bại ở lần đầu;
- *F_r*: phần thất bại được phép giao lại (khách vắng + sai địa chỉ = 85% của *F*);
- *q*: tỷ lệ thất bại của mỗi lần giao lại;
- *k*: số lần giao lại tối đa.

Số điểm dừng dành cho giao lại mỗi ngày (trạng thái ổn định) là:

  **R = F_r × (1 − q^k) / (1 − q)**

Nhu cầu điểm dừng mỗi ngày = *N* + *R*. Sức chứa cao điểm = 140 × 2 × 30 = **8.400 điểm dừng/ngày**.

| Chỉ số | Hiện trạng PL-0 | Đích PL-3 | Cách tính |
|---|---:|---:|---|
| FADR | 88% | 92% | GD-06, GD-14 |
| *F*: thất bại lần đầu/ngày | 1.008 | 672 | 8.400 × (1 − FADR) |
| *F_r*: được giao lại | 857 | 571 | 85% × *F* |
| *q*: thất bại mỗi lần giao lại | 50% | 20% | GD-08, GD-15 |
| *k*: số lần giao lại tối đa | 3 | 2 | thói quen hiện tại / GD-10 |
| *R*: điểm dừng giao lại/ngày | **1.500** | **685** | công thức trên |
| Nhu cầu *N* + *R* | 9.900 | 9.085 | |
| Thiếu hụt so với 8.400 | **1.500 (18%)** | **685 (8%)** | |
| Chi phí giao lại/ngày | 15,0 triệu | 6,85 triệu | *R* × 10.000đ |
| Chi phí tin nhắn/ngày | 0 | 5,04 triệu | 8.400 × 2 × 300đ |
| Tổng chi phí phát sinh/ngày | **15,0 triệu** | **11,9 triệu** | 6,85 + 5,04 = 11,89, làm tròn |
| Đơn phải hoàn/ngày | 258 | 124 | từ chối + thất bại sau lần cuối |

Số đơn phải hoàn được tính như sau. Hiện trạng: 151 đơn từ chối + 857 × 0,5³ ≈ 107, tổng 258. Đích: 101 + 571 × 0,2² ≈ 23, tổng 124.

Đơn đổi (GD-20, khoảng 80 đơn/ngày) chưa được cộng vào bảng trên vì nhỏ hơn sai số của các giả định khác. Báo cáo cần nêu rõ điều này.

Hai chỉ số dẫn xuất dùng trong bảng KPI (Chương 3 báo cáo):

- chi phí giao lại tối đa/đơn ở hiện trạng = 3 lần giao lại × 10.000đ = **30.000đ**;
- nhu cầu/sức chứa ca Tối cao điểm ở hiện trạng = 2.310 / 1.800 ≈ **128%** (mục 3b).

> **Ghi chú: phần tràn ca được hấp thụ thế nào.**
> Mức thiếu 685 điểm dừng/ngày chỉ xảy ra **trong đợt cao điểm ngắn**, tối đa 2 ngày (GD-17). Một đợt như vậy để lại tối đa 2 × 685 = **1.370 đơn tràn**.
> Ngày thường ở kiến trúc đích có:
> - *N* = 6.000, *F* = 480, *F_r* = 408;
> - *R* = 408 × 0,96 / 0,8 ≈ 490;
> - nhu cầu ≈ **6.490** điểm dừng.
>
> Phần hấp thụ phụ thuộc vào việc có giữ lại lực lượng thời vụ hay không:
> - **Không giữ thời vụ:** sức chứa 110 × 2 × 30 = 6.600, chỉ dư **110 điểm dừng/ngày**. Hấp thụ 1.370 đơn tràn mất khoảng **12–13 ngày**, lâu hơn khoảng cách giữa hai đợt cao điểm. Hàng tồn sẽ tích lũy.
> - **Giữ 30 shipper thời vụ thêm 1 ngày (GD-18):** sức chứa 8.400, dư 8.400 − 6.490 = **1.910**. Toàn bộ 1.370 đơn tràn được hấp thụ **trong 1 ngày** sau đợt cao điểm.
>
> Vì vậy GD-18 là giả định **bắt buộc** để kết luận "tràn ca là tạm thời". Nếu giảng viên bỏ GD-18 thì phải nâng R4 thành cảnh báo tồn đọng nhiều ngày trên AC-07, và đưa thêm vào danh mục rủi ro. Đơn tràn hấp thụ vào ngày sau vẫn đi qua sổ sức chứa (R1). Thứ tự ưu tiên khi phân lại sẽ được quyết định ở ADR-001.

## 3b. Điểm va chạm ca Tối (AST-02)

Tổng số điểm dừng chưa nói hết câu chuyện, vì đơn giao lại **không phân bố đều** giữa các ca. Khách đã vắng một lần trong giờ hành chính thường hẹn lại vào buổi tối (GD-22), trong khi ca Tối lại có sức chứa nhỏ nhất (GD-21).

Cách tính nhu cầu ca Tối:

- đơn mới muốn giao Tối = 15% × *N*;
- đơn giao lại muốn Tối = 70% × *R*.

Giả định: đơn mới được gán theo lô đầu ngày, **trước** khi phát sinh đơn giao lại trong ngày.

| Tình huống (một ngày) | Sức chứa Tối | Đơn mới muốn Tối | Giao lại muốn Tối | Tổng nhu cầu | Không xếp được vào Tối |
|---|---:|---:|---:|---:|---:|
| Cao điểm, hiện trạng PL-0 | 1.800 | 1.260 | 1.050 | 2.310 | **510** (không có sổ nên thực tế là quá tải ngầm) |
| Cao điểm, đích PL-3 | 1.800 | 1.260 | 480 | 1.740 | 0 (dư 60) |
| Ngày thường, đích PL-3 | 1.350 | 900 | 343 | 1.243 | 0 (dư 107) |
| **Cao điểm + sức chứa giảm 20% (S4)**, dự phòng 0 | 1.440 | 1.260 | 480 | 1.740 | **300**, toàn bộ là đơn giao lại |
| **Cao điểm + sức chứa giảm 20% (S4)**, dự phòng 0,25 (giữ 360 chỗ) | 1.440 | 1.080 được nhận, 180 phải chờ | 360 được nhận, 120 phải chờ | 1.740 | **300** = 180 đơn mới + 120 đơn giao lại |
| Dự phòng cân bằng *r** = 480 / 1.440 ≈ 0,33 | 1.440 | 960 được nhận, 300 phải chờ | 480 | 1.740 | **300**, toàn bộ là đơn mới |

**Kết luận cho Chương 8:**

1. Chỗ dự phòng **không tạo thêm chỗ**. Tổng số đơn phải chờ (300) không đổi theo tỷ lệ dự phòng. Tỷ lệ này chỉ quyết định **ai phải chờ**.
2. Chờ là cái giá khác nhau cho hai loại đơn:
   - Một đơn giao lại bị đẩy sang ca ngày gặp lại đúng vấn đề khách vắng. Tỷ lệ thất bại quay về khoảng 50% thay vì 20%, tốn thêm 10.000đ ngân sách và đẩy đơn gần tới hoàn hàng (R2).
   - Một đơn mới phải chờ chỉ bị trễ, chưa tốn ngân sách.
   - Với 300 đơn giao lại bị đẩy (dự phòng 0): khoảng 300 × (0,5 − 0,2) = **90 lần thất bại thêm/ngày** ≈ **0,9 triệu đ/ngày**, chưa kể số đơn hoàn tăng.
3. Ở điều kiện bình thường của đích, ca Tối còn dư. Vấn đề chỉ lộ ra khi sức chứa bị siết, đúng tinh thần của biến thể A. Vì vậy dự phòng là **cơ chế bảo hiểm cấu hình được** (PRI-02, NFR-B4), không phải giải pháp cho mọi ngày. Mặc định 0,25 là phương án trung gian giữa 0 và *r**. Lựa chọn cuối cùng và lý do sẽ trình bày ở Chương 8.

**Ba kết luận dẫn tới quyết định kiến trúc:**

1. **AST-01.** Ở hiện trạng, phần thiếu hụt (1.500) **đúng bằng** khối lượng giao lại. Nói cách khác, vấn đề A ở cao điểm phần lớn do vấn đề B gây ra. Vì vậy hai biến thể được giải trong một kiến trúc: ADR-001 và ADR-002 phải dùng chung sổ sức chứa (DO-LEDGER).
2. Ngay cả ở đích vẫn thiếu khoảng 685 điểm dừng/ngày. Phần mềm không tạo ra shipper, nên kiến trúc phải làm cho phần thiếu **hiển thị và có người chịu trách nhiệm** (R4, trạng thái `PENDING_REASSIGN`) thay vì âm thầm dồn vào ca tối. Đây là lý do có R4 và KPI "đơn tràn ca" trên AC-07.
3. Chi phí tin nhắn (5,0 triệu) là cái giá để giảm 8,2 triệu chi phí giao lại, tức tiết kiệm ròng 3,1 triệu/ngày. Hai tin mỗi đơn (báo ca và OTP, GD-11) là chung cho PA2 và PA3 của ADR-002; riêng liên kết hẹn của PA3 chỉ thêm khoảng 0,2 triệu/ngày. Vì vậy giá tin nhắn tăng không đổi lựa chọn giữa hai phương án; điều kiện xem xét lại ADR-002 là tỷ lệ khách dùng liên kết hẹn (dưới khoảng 40%).

## 4. Độ nhạy (dùng cho kịch bản S4 và câu hỏi đổi giả định)

| Thay đổi giả định | Hệ quả theo mô hình | Phần kiến trúc phải xem lại |
|---|---|---|
| Sức chứa giảm 20% (thiếu shipper) | Thiếu hụt ở đích tăng từ 685 lên ~2.365 | Ngưỡng cảnh báo trên AC-07; quy tắc ưu tiên khi phân lại (T-01.4); RK về dồn ca |
| Ngân sách giao lại còn 10.000đ (*k* = 1) | *R* còn 571, hoàn/ngày tăng lên ~215 | ADR-002: tỷ lệ hoàn tăng, ảnh hưởng quan hệ với shop |
| FADR không cải thiện (vẫn 88%) | *R* = 857 × 0,96 / 0,8 ≈ 1.028; thiếu hụt ~1.028 | Giả định GD-14 sai, cần thí điểm trước khi mở rộng (PL-3) |
| Khách không dùng liên kết hẹn (q vẫn 50%) | *R* = 571 × 0,75 / 0,5 ≈ 857 | Khối lượng việc của CSKH (T-03.3) tăng; xem lại ADR-002 |
| 90% khách hẹn lại chọn Tối (thay vì 70%) | Cao điểm đích: giao lại muốn Tối = 617; tổng 1.877 > 1.800, thiếu 77 ngay cả khi đủ shipper | `eveningRetryReserveRatio`; cân nhắc mở thêm khung "Tối muộn" (mục 3b) |

## 5. Dữ liệu thu nhỏ cho prototype

Prototype dùng tỷ lệ thu nhỏ để demo dễ theo dõi. **Quy tắc giống hệt, chỉ khác quy mô.**

| Dữ liệu | Giá trị demo |
|---|---|
| Ngày | 2026-12-15 và 2026-12-16 (cần ngày thứ hai để có "ca Tối kế tiếp" cho S5) |
| Ca mỗi ngày | SANG (sức chứa 5), CHIEU (5), TOI (4; với dự phòng 0,25 thì `retryReserve = 1`) |
| Tuyến | TUY-DD (Đống Đa), TUY-HBT (Hai Bà Trưng) |
| Đơn | DH-001 … DH-012, trong đó một số đơn có `preferredSlot = TOI` |
| Chính sách | costPerAttempt 10.000, retryBudget 20.000, rescheduleTimeoutH 24, decisionTimeoutH 4, rescheduleHorizonDays 2, eveningRetryReserveRatio 0,25, evidenceRadiusM 300 |
