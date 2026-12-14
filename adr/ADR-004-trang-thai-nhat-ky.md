# ADR-004: Lưu trạng thái đơn kèm nhật ký sự kiện

- **Trạng thái:** Đã chấp nhận
- **Ngày:** 2026-12-09
- **Người quyết định:** Nhóm 19
- **Phạm vi:** CORE (nền cho A và B)
- **Truy vết:** DRV-03, GOAL-03, PRI-01 · R3, R4 · NFR-T1, NFR-S1 · AC-01, AS-09, DO-ORDER, DO-EVENT · BP-01..03 (mọi task đổi trạng thái) · S1–S6

## Bối cảnh và vấn đề

Ở hiện trạng, không ai trả lời được câu hỏi "vì sao đơn này chưa giao" (DRV-03). Thông tin rải trong Excel, nhóm Zalo và trí nhớ của shipper. Kiến trúc đích có 10 trạng thái, 18 chuyển trạng thái, và 14 trường hợp lệnh bị từ chối (glossary mục 5). Mỗi chuyển trạng thái có thể đổi người chịu trách nhiệm và hạn xử lý (R4).

Câu hỏi cần trả lời: **lưu trạng thái đơn và lịch sử của nó theo cách nào** để vừa kiểm được điều kiện trước khi đổi trạng thái (R1, R2, R3), vừa giải thích được mọi thay đổi?

## Yếu tố quyết định

- **Gate:** NFR-T1, tức 100% chuyển trạng thái, kể cả đổi người chịu trách nhiệm, sinh đúng 1 sự kiện; lệnh bị từ chối sinh 0 sự kiện. Cả ba phương án dưới đây đều qua gate.
- Phép đặt chỗ của ADR-001 cần đọc và ghi trạng thái hiện tại một cách nguyên tử.
- ADR-003 cần một outbox đáng tin cậy.
- Đội IT nhỏ (TC-3). Prototype phải kiểm được bằng test đếm sự kiện.

## Các phương án đã xét

1. **PA1. CRUD, bảng audit ghi bằng trigger CSDL.** Bảng `orders` lưu trạng thái hiện tại. Một trigger ghi mỗi lần cập nhật thành một dòng audit (giá trị cũ, giá trị mới). Vai trò người gọi được truyền qua biến phiên của CSDL. Qua gate vì trigger chạy trong cùng giao dịch, còn lệnh bị từ chối không chạm bảng.
2. **PA2. Trạng thái hiện tại + nhật ký sự kiện ghi cùng giao dịch.** Ứng dụng kiểm vai trò, trạng thái và điều kiện (guard) tại một điểm (bảng chuyển trạng thái). Sau đó, trong một giao dịch, nó cập nhật DO-ORDER và chèn đúng một DO-EVENT gồm `seq, type, fromStatus, toStatus, actorRole, at, data`. Nếu lệnh bị từ chối thì ném lỗi `ERR_*` trước khi ghi.
3. **PA3. Event sourcing thuần, trạng thái dựng lại từ sự kiện.** Chỉ lưu dãy sự kiện. Trạng thái hiện tại là một bản chiếu (projection) dựng lại từ sự kiện. Lệnh được kiểm trên trạng thái dựng lại, và ghi sự kiện có kiểm phiên bản để chống ghi đè.

## Chấm điểm

<!-- scores:start -->
| Phương án | TC-1 (30%) | TC-2 (20%) | TC-3 (20%) | TC-4 (15%) | TC-5 (15%) | Tổng |
|---|---:|---:|---:|---:|---:|---:|
| PA1. CRUD, bảng audit ghi bằng trigger CSDL | 3 | 3 | 5 | 4 | 3 | 3,55 |
| PA2. Trạng thái hiện tại + nhật ký sự kiện ghi cùng giao dịch | 5 | 4 | 4 | 4 | 5 | **4,45** |
| PA3. Event sourcing thuần, trạng thái dựng lại từ sự kiện | 5 | 4 | 2 | 3 | 5 | 3,90 |

**PA2** thắng, hơn phương án thứ hai 0,55 điểm (≥ 0,3, không hòa).

**Độ nhạy (±10 điểm phần trăm cho từng trọng số, các trọng số khác co giãn theo tỷ lệ):** PA2 vẫn được chọn trong 10/10 trường hợp. Trường hợp sát nhất: TC-3 −10, PA2 dẫn 0,37 điểm.
<!-- scores:end -->

Lý do của từng điểm:

| TC | PA1 | PA2 | PA3 |
|---|---|---|---|
| TC-1 | 3: ghi được *cái gì* đổi nhưng không ghi được *lệnh nghiệp vụ nào* gây ra (ví dụ không phân biệt #6 với #13); kiểm điều kiện vẫn nằm rải trong code | 5: mỗi sự kiện mang tên lệnh, vai trò và lý do; bảng chuyển trạng thái là điểm kiểm duy nhất (PRI-01) | 5: như PA2 |
| TC-2 | 3: thêm trạng thái phải sửa cả code lẫn trigger | 4: thêm một dòng vào bảng chuyển trạng thái | 4: như PA2, nhưng phải giữ tương thích phiên bản của sự kiện cũ |
| TC-3 | 5: kiểu quen thuộc nhất | 4: thêm một bảng và một quy ước ghi | 2: cần bản chiếu, dựng lại, ảnh chụp trạng thái (snapshot), quản lý phiên bản sự kiện; khó đặt chỗ nguyên tử trên bản chiếu (ADR-001) |
| TC-4 | 4: một lần ghi | 4: hai lần ghi trong một giao dịch | 3: đọc phải dựng lại hoặc chờ bản chiếu cập nhật |
| TC-5 | 3: trigger khó kiểm trên prototype; dòng audit thiếu ngữ cảnh | 5: test đếm sự kiện trước/sau ngay trên `domain/` | 5: như PA2 |

## Quyết định

Chọn **PA2: Trạng thái hiện tại + nhật ký sự kiện ghi cùng giao dịch**. Quy tắc:

1. Mọi lệnh đổi trạng thái đi qua một hàm duy nhất. Hàm này kiểm vai trò, trạng thái nguồn và điều kiện, rồi ghi trạng thái và sự kiện cùng lúc. Lệnh bị từ chối ném `ERR_*` và không ghi gì (glossary mục 5.2).
2. DO-EVENT chỉ được thêm, không được sửa hay xóa. `seq` tăng đơn điệu và là khóa để ADR-003 xử lý trùng.
3. Đổi người chịu trách nhiệm (#11, #17) cũng là một sự kiện. AS-04 sinh hai sự kiện vì gồm hai chuyển trạng thái (`OUT_FOR_DELIVERY → FAILED → …`). Việc ghi nhận không đổi trạng thái (khiếu nại, xác minh địa chỉ, cấp lại OTP, tạo đơn đổi, nhận kiện thu hồi) là sự kiện riêng với `transition = null`.
4. Dữ liệu cá nhân trong `data` của sự kiện chỉ lưu tham chiếu: phương thức POD (OTP hoặc ảnh) và mã ảnh. Không lưu mã OTP, số điện thoại hay ảnh (NFR-S1).

### Hệ quả

- **Tốt:** AS-09 trả lời được "ai, làm gì, lúc nào, trước/sau", giải quyết DRV-03. Nhật ký cũng là outbox của ADR-003.
- **Tốt:** Trạng thái hiện tại vẫn là một dòng, nên phép đặt chỗ nguyên tử của ADR-001 ghép được vào cùng giao dịch.
- **Đánh đổi:** Có hai nguồn dữ liệu (trạng thái và nhật ký) có thể lệch nhau nếu ai đó sửa thẳng CSDL. Giảm nhẹ: chỉ cấp quyền ghi cho ứng dụng; một job đối soát hằng đêm so trạng thái cuối của nhật ký với DO-ORDER.
- **Đánh đổi:** Không "tua lại" được trạng thái tại một thời điểm bất kỳ như PA3. Nhóm chấp nhận, vì hiện không có yêu cầu nào cần.
- **Đánh đổi:** Nhật ký tăng khoảng 8.400 × 5 ≈ 42.000 dòng/ngày cao điểm. Cần chính sách lưu trữ, ví dụ chuyển sang kho lạnh sau 12 tháng.

### Cách xác nhận

- Test trong `domain/`: với mỗi lệnh thành công, mỗi chuyển trạng thái sinh đúng 1 sự kiện (AS-04 sinh 2; khách khiếu nại rồi đặt ca sinh `DELIVERY_DISPUTED` và #9). Với mỗi lệnh bị từ chối, số sự kiện và trạng thái không đổi.
- S1: nhật ký của đơn gốc và đơn đổi liên kết hai chiều với nhau qua hai trường `parentOrderId` và `exchangeOrderId`.
- S6: lệnh ghi hộ shipper khác (`ERR_NOT_ATTEMPT_OWNER`) hay thiếu bằng chứng sinh 0 sự kiện; đối soát hết ca (#18) sinh đúng 1 sự kiện, ghi người đối soát và lần giao bị hủy.

## Điều kiện xem xét lại

- Có yêu cầu kiểm toán hoặc pháp lý cần dựng lại trạng thái tại thời điểm bất kỳ: chuyển sang PA3 cho riêng DO-ORDER.
- Job đối soát phát hiện lệch giữa trạng thái và nhật ký lặp lại: siết quyền, hoặc chuyển sang PA3.

## Liên kết

- Là nền cho ADR-001 (đặt chỗ cùng giao dịch) và ADR-003 (outbox).
- `docs/glossary.md` mục 5 (trạng thái, chuyển trạng thái, từ chối), mục 3.3 (DO-EVENT).
