# ADR-003: Kiểu tích hợp giữa Điều phối, Tối ưu tuyến và Thông báo khách

- **Trạng thái:** Đã chấp nhận
- **Ngày:** 2026-12-09
- **Người quyết định:** Nhóm 19
- **Phạm vi:** Cắt ngang A×B
- **Truy vết:** PRI-01 · R2, R4 · NFR-B3, NFR-A2, NFR-AV, NFR-T1 · AC-01, AC-02, AC-03, AC-05, AC-06, AC-07, AC-EXT-02, TN-03 · BP-01 (T-01.3), BP-03 (T-03.2, M-03.1) · S3, S5

## Bối cảnh và vấn đề

Một lệnh nghiệp vụ thường kéo theo việc ở thành phần khác:

- ghi giao thất bại (AS-04, AC-01) thì AC-05 đánh giá chính sách rồi AC-06 gửi liên kết hẹn cho khách qua nhà cung cấp tin nhắn bên ngoài (AC-EXT-02);
- gán đơn vào ca (AS-01, AC-02) thì AC-03 phải sắp lại điểm dừng của ca;
- mọi chuyển trạng thái đều phải cập nhật số liệu trên AC-07.

Câu hỏi cần trả lời: **các tác động dây chuyền này được truyền đồng bộ hay bất đồng bộ?** Đồng thời, một sự cố ở bên thứ ba (nhà cung cấp tin nhắn) có được phép làm hỏng thao tác của shipper hay không?

Phạm vi quyết định chỉ gồm **tác động phụ giữa các thành phần**. Bản thân lệnh của người dùng (AS-01..AS-13) luôn là REST đồng bộ, vì người gọi cần biết kết quả ngay: `BOOKED` hay `QUEUED`, hoặc `ERR_CAPACITY_FULL`. Phép đặt chỗ trên DO-LEDGER vẫn đồng bộ và nguyên tử theo ADR-001.

## Yếu tố quyết định

- **Gate:** NFR-B3, tức liên kết hẹn lại đến khách ≤ 5 phút sau khi ghi thất bại. Cả ba phương án dưới đây đều qua gate khi nhà cung cấp tin nhắn hoạt động bình thường.
- Shipper phải ghi được kết quả kể cả khi nhà cung cấp tin nhắn chậm hoặc lỗi (NFR-AV, SH-04).
- Không được mất tin: một đơn thất bại mà khách không nhận được liên kết sẽ treo ở `AWAITING_RESCHEDULE` tới khi hết hạn 24h, tốn một ngày sức chứa và có nguy cơ phải hoàn.
- Lúc đầu ca, hàng nghìn lệnh gán diễn ra trong vài phút (NFR-A2). Sắp tuyến không được làm chậm lệnh gán.

## Các phương án đã xét

1. **PA1. Gọi REST đồng bộ, có timeout và thử lại.** Bộ xử lý AS-04 gọi thẳng AC-05 rồi AC-06 trong cùng request, timeout 2 giây, thử lại 3 lần. AS-01 gọi AC-03 sắp lại tuyến sau mỗi lần gán.
2. **PA2. Sự kiện bất đồng bộ qua outbox và hàng đợi.** Lệnh ghi trạng thái và sự kiện vào CSDL trong một giao dịch (ADR-004). Một tiến trình chuyển tiếp (relay) đọc các sự kiện chưa phát và đẩy lên hàng đợi (TN-03). AC-06, AC-03 và AC-07 đăng ký nhận loại sự kiện mình cần, và xử lý trùng an toàn (idempotent) theo `seq`.
3. **PA3. Quét CSDL định kỳ (polling) mỗi phút.** Mỗi thành phần nhận định kỳ đọc bảng DO-EVENT từ `seq` cuối cùng mình đã xử lý. Không cần hạ tầng hàng đợi.

## Chấm điểm

<!-- scores:start -->
| Phương án | TC-1 (30%) | TC-2 (20%) | TC-3 (20%) | TC-4 (15%) | TC-5 (15%) | Tổng |
|---|---:|---:|---:|---:|---:|---:|
| PA1. Gọi REST đồng bộ, có timeout và thử lại | 3 | 3 | 5 | 2 | 3 | 3,25 |
| PA2. Sự kiện bất đồng bộ qua outbox và hàng đợi | 5 | 5 | 2 | 5 | 4 | **4,25** |
| PA3. Quét CSDL định kỳ (polling) mỗi phút | 4 | 3 | 4 | 3 | 4 | 3,65 |

**PA2** thắng, hơn phương án thứ hai 0,60 điểm (≥ 0,3, không hòa).

**Độ nhạy (±10 điểm phần trăm cho từng trọng số, các trọng số khác co giãn theo tỷ lệ):** PA2 vẫn được chọn trong 10/10 trường hợp. Trường hợp sát nhất: TC-3 +10, PA2 dẫn 0,27 điểm (vào vùng hòa, vẫn thắng nhờ TC-1).
<!-- scores:end -->

Lý do của từng điểm:

| TC | PA1 | PA2 | PA3 |
|---|---|---|---|
| TC-1 | 3: đạt NFR-B3 khi mọi thứ chạy tốt; nhà cung cấp tin nhắn lỗi thì hoặc shipper không ghi được thất bại, hoặc ghi được mà mất tin | 5: tin chỉ được phát sau khi giao dịch thành công và không bao giờ mất; độ trễ tính bằng giây; nhà cung cấp lỗi không chặn shipper | 4: không mất tin; độ trễ ≤ 1 phút, vẫn trong ngưỡng |
| TC-2 | 3: thêm một thành phần nhận thì phải sửa bên gọi | 5: thêm bên nhận chỉ cần đăng ký thêm loại sự kiện; hàng đợi giảm sốc tải đầu ca | 3: thêm bên nhận dễ, nhưng tải đọc CSDL tăng theo số bên nhận |
| TC-3 | 5: kiểu quen thuộc nhất | 2: thêm broker, relay, xử lý trùng và hàng thư chết | 4: chỉ cần một bộ lập lịch |
| TC-4 | 2: sắp tuyến sau mỗi lần gán làm lệnh gán chậm; lô 8.400 đơn có nguy cơ vượt 5 phút | 5: lệnh gán không chờ ai; sắp tuyến gom theo ca | 3: quét mỗi phút tạo tải đều nhưng có trễ |
| TC-5 | 3: lời gọi lỗi chỉ nằm trong log ứng dụng | 4: mỗi tin gắn `seq` của sự kiện gốc; tin gửi bên thứ ba vẫn chỉ biết là đã gửi | 4: như PA2 |

## Quyết định

Chọn **PA2: Sự kiện bất đồng bộ qua outbox và hàng đợi**, với phạm vi như sau:

| Đồng bộ (REST) | Bất đồng bộ (sự kiện) |
|---|---|
| Mọi lệnh AS-01..AS-13 từ người dùng | Gửi liên kết hẹn lại và nhắc hẹn (AC-06, T-03.2) |
| Đặt chỗ DO-LEDGER (ADR-001) | Sắp lại điểm dừng sau khi gán (AC-03) |
| Đánh giá chính sách ngay sau AS-04 (AC-05, cùng giao dịch, trạng thái #6–#8) | Cập nhật số liệu KPI (AC-07) |
| | Hẹn giờ 24h, 48h, 4h (E-03.1, EV-03.4) do bộ lập lịch phát sự kiện |

Đánh giá chính sách (T-03.1) được đặt ở phía đồng bộ, vì kết quả của nó quyết định trạng thái kế tiếp của đơn. Đưa bước này sang bất đồng bộ sẽ tạo ra khoảng thời gian đơn ở `FAILED` mà không ai chịu trách nhiệm, vi phạm R4.

### Hệ quả

- **Tốt:** Shipper ghi thất bại xong ngay, không phụ thuộc nhà cung cấp tin nhắn. Tin không bị mất, vì bảng outbox chính là DO-EVENT đã ghi cùng giao dịch.
- **Tốt:** Đầu ca, lệnh gán và sắp tuyến được tách khỏi nhau, nên lô 8.400 đơn chỉ bị giới hạn bởi tốc độ sổ sức chứa.
- **Đánh đổi:** Sự kiện được giao *ít nhất một lần*, nên bên nhận phải xử lý trùng theo `seq`. Ví dụ, không được gửi hai tin hẹn cho cùng một lần thất bại.
- **Đánh đổi:** AC-07 nhất quán sau vài giây, không phải tức thời. Số liệu KPI ghi rõ thời điểm cập nhật.
- **Đánh đổi:** Đội IT phải vận hành thêm broker (TN-03). Prototype thay broker bằng mảng outbox trong bộ nhớ, nên chưa kiểm được hành vi khi broker lỗi.

### Cách xác nhận

- Trong nhật ký S3, thời điểm sự kiện gửi tin trừ thời điểm sự kiện thất bại phải ≤ 5 phút (NFR-B3).
- Test: khi giả lập nhà cung cấp tin nhắn lỗi, AS-04 vẫn thành công; tin nằm lại outbox và được phát khi nhà cung cấp hoạt động lại.
- Test: phát lại cùng một sự kiện hai lần thì hộp thư giả lập chỉ có một tin.

## Điều kiện xem xét lại

- Đội IT không đủ người vận hành broker: chuyển sang PA3. Chi phí chuyển thấp, vì PA3 đọc chính bảng outbox của PA2.
- Cần thông báo tức thời theo thời gian thực cho khách, ví dụ bản đồ vị trí shipper (hiện ngoài phạm vi): xem lại kênh đẩy.
- Nhà cung cấp tin nhắn có API theo lô với giá rẻ hơn: gom tin theo phút ngay trên bên nhận, không đổi kiến trúc.

## Liên kết

- ADR-004 là điều kiện cần: outbox chỉ đáng tin khi sự kiện được ghi cùng giao dịch với trạng thái. ADR-001 giữ đặt chỗ ở phía đồng bộ. ADR-002 dùng sự kiện để gửi liên kết hẹn.
- `docs/glossary.md` mục 3.1, mục 4 (TN-03), mục 5.1 (#5–#8, #11, #12, #14).
