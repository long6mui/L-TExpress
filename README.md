# L&T Express: kiến trúc giao hàng chặng cuối (Last-mile Logistics)

**Bài tập lớn học phần IT4350 Kiến trúc các hệ thống thông tin và ứng dụng** · Đại học Bách khoa Hà Nội, 2026

| | |
|---|---|
| Mã lớp | 172907 |
| Giảng viên hướng dẫn | Nguyễn Bình Minh |
| Nhóm | 19 |
| Đề tài | Chủ đề VI Last-mile Logistics, biến thể A + B |

| STT | Họ và tên | MSSV |
|---|---|---|
| 1 | Nguyễn Quốc Bảo Long | 20230045 |
| 2 | Trần Nguyên Thành | 20235224 |

## Bài toán

L&T Express là doanh nghiệp giả định, giao hàng chặng cuối ở ba quận nội thành. Nhóm thiết kế một kiến trúc chung giải quyết đồng thời hai ràng buộc:

- **VI-A:** số đơn tăng ở khu đông dân, năng lực giao giới hạn theo ca.
- **VI-B:** khách vắng, nhiều lần giao lại, chi phí vận hành bị giới hạn.

Trục lập luận chính là **tương tác A×B**: mỗi lần giao lại tiêu thụ một chỗ trong ca vốn đã thiếu, nên không thể giải quyết A mà bỏ qua B, hay ngược lại. Bài làm đi theo TOGAF ADM, mô hình bằng ArchiMate 3.2 và BPMN 2.0, ghi bốn quyết định kiến trúc (ADR), và kiểm chứng bằng một prototype chạy được.

## Demo trực tuyến

**https://lt-express.onrender.com**: mở trên laptop để điều khiển mô phỏng, rồi quét mã QR trong nút "📱 Kết nối ĐT" bằng điện thoại (4G/5G hay Wi-Fi đều được). Trên điện thoại có thể "Thêm vào màn hình chính" để dùng như một ứng dụng.

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/long6mui/L-TExpress)

Bản demo chạy trên gói miễn phí của Render. Dịch vụ ngủ sau khoảng 15 phút không có ai truy cập, nên lần mở đầu tiên mất 30–60 giây; hãy mở link 1–2 phút trước khi trình bày. Dữ liệu nằm trong bộ nhớ, khởi động lại là quay về dữ liệu mẫu.

![Màn hình Điều phối của prototype](report/figures/demo-dieuphoi.png)

## Sản phẩm nộp

| Sản phẩm | File | Ghi chú |
|---|---|---|
| Báo cáo | [`report/Nhom_19.pdf`](report/Nhom_19.pdf) | 33 trang phần chính (1–33, tài liệu tham khảo trang 34), viết bằng tên gọi thay cho mã; phụ lục A (bảng tra mã và giả định), B (hướng dẫn demo), C (hình truy vết); nguồn LaTeX trong `report/` |
| Slide bảo vệ | [`slides/Slide-bao-ve.pptx`](slides/Slide-bao-ve.pptx) | 32 slide 16:9, 6 phần theo barem, bài nói trong Notes; ảnh xem nhanh trong `slides/png/` |
| Mô hình ArchiMate | [`models/lastmile.archimate`](models/lastmile.archimate) | Mở bằng Archi: 7 view Motivation, Business, Application, Technology, lộ trình, truy vết xuyên tầng |
| Quy trình BPMN | [`models/bpmn/`](models/bpmn) | 3 quy trình, mở bằng Camunda Modeler |
| Quyết định kiến trúc | [`adr/`](adr) | ADR-001..004 theo mẫu MADR, mỗi ADR có 3 phương án và bảng điểm |
| Prototype | [`prototype/`](prototype) | Mock REST API Node.js thuần, giao diện theo 6 vai trò, 103 phép thử |
| Hồ sơ phân tích | [`docs/`](docs) | Từ điển kiến trúc, giả định, yêu cầu, ma trận truy vết, kịch bản bảo vệ |

![Slide mở đầu](slides/png/slide-01.png)

## Thứ tự đọc

| Thư mục / file | Vai trò |
|---|---|
| `docs/glossary.md` | **Từ điển kiến trúc.** Nguồn duy nhất cho mọi tên và mã. Đọc file này trước. |
| `docs/assumptions.md` | Tổ chức giả định, số liệu và mô hình ước lượng năng lực–giao lại |
| `docs/requirements.md` | Stakeholder → concern → FR/NFR, xương sống R1–R4 |
| `docs/traceability.md` | Ma trận truy vết R1–R4 xuyên mô hình |
| `docs/defense-QA.md` | Kịch bản bảo vệ chia hai người (bài nói 32 slide), 19 câu phản biện kèm dẫn chứng |
| `models/` | `lastmile.archimate` (Archi), `bpmn/*.bpmn` (Camunda Modeler) |
| `adr/` | ADR-001..004 theo mẫu MADR |
| `prototype/` | Mock REST API (Node.js thuần) + giao diện web theo vai trò + test `node --test` |
| `report/` | Báo cáo LaTeX (LuaLaTeX): phần chính 33 trang, phụ lục A–C đánh số A-1… |
| `slides/` | `Slide-bao-ve.pptx`, sinh từ `build-slides.mjs` (pptxgenjs) |
| `tools/` | `gen-models.mjs` sinh Archi + BPMN từ glossary; `check-models.mjs` kiểm XML, quan hệ ArchiMate, DI, rẽ nhánh và độ phủ mã; `gen-figures.mjs` vẽ hình vector cho báo cáo từ mô hình; `score-adr.mjs` chấm điểm và độ nhạy ADR, sinh hai bảng ở Chương 6 (tên tiêu chí và tên phương án rút gọn); `gen-appendix.mjs` sinh Phụ lục A, B từ docs và README; `shoot-demo.mjs` chụp 3 ảnh demo Chương 7; `check-consistency.mjs` soát mã trên mọi hiện vật |

## Chạy prototype và test

Node.js ≥ 18, không cần `npm install` (không có thư viện ngoài).

```
cd prototype
node server.js               # mở http://localhost:3000 (đổi cổng: PORT=3001), nghe trên mọi card mạng
node --test                  # 103 test: domain, API trên cổng ngẫu nhiên, benchmark NFR-A2, đồng bộ nhiều thiết bị, mã QR
```

- Giao diện mở vào tab Điều phối, có 6 tab vai trò: Điều phối, Shipper, Khách nhận, CSKH, Thủ kho, Quản lý. Mỗi tab có badge đếm việc cần xử lý. Sau thao tác làm đơn chuyển sang vai trò khác, toast có nút chuyển nhanh tới màn hình đó.
- Nút "▶ Kịch bản mẫu" mở ngăn kéo bên phải để chạy S1–S6 từng bước hoặc tự động. Mỗi bước là một lời gọi API thật kèm kết quả mong đợi, lấy từ `public/scenarios.js`, cùng file mà `test/api.test.js` dùng. Màn hình bên trái tự chuyển sang tab của bước đó và làm nổi bật đơn hoặc ca vừa đổi.
- Mặc định giao diện chỉ dùng tiếng Việt nghiệp vụ. Công tắc "Chi tiết kỹ thuật" hiện thêm mã AS-xx, mã chuyển trạng thái #1..#18, endpoint và JSON phản hồi; dùng khi bảo vệ.
- Đồng hồ giả lập bắt đầu 07:00 ngày 15/12/2026. Nút "+1 giờ" và "Sang ca kế tiếp" tua đồng hồ; bộ hẹn giờ R4 (#11, #12, #14) và hết ca (#16: đơn chưa nhận hàng về hàng chờ phân lại; #17: đơn đang giao chuyển cho điều phối đối soát) chạy khi đến hạn. App Shipper có nút "Bắt đầu ca ngay" khi ca đang chọn chưa tới giờ. Công tắc "Cổng SMS" giả lập nhà cung cấp tin nhắn mất kết nối để xem outbox (ADR-003). "Đặt lại dữ liệu" quay về `data/seed.json`.
- Dữ liệu demo thu nhỏ: 1 điểm dừng/shipper nên ca Sáng/Chiều chứa 5 đơn, ca Tối 4 đơn (1 chỗ dự phòng). Benchmark dùng quy mô thật: 8.400 đơn, 30 điểm dừng/shipper; kết quả ghi ở `prototype/bench/nfr-a2.json`.

| Thư mục | Nội dung |
|---|---|
| `domain/` | `orderStateMachine.js` (AC-01, 18 chuyển trạng thái), `capacityLedger.js` (AC-02, ADR-001), `retryPolicy.js` (AC-05, ADR-002), `routePlanner.js` (AC-03), `notificationGateway.js` (AC-06, outbox ADR-003), `kpi.js` (AC-07), `errors.js`, `time.js` |
| `config/policy.json`, `data/seed.json` | DO-POLICY mặc định; 6 ca, 12 đơn DH-001..DH-012 |
| `server.js` | `node:http`, một endpoint cho mỗi AS-01..AS-14, cộng 7 endpoint công cụ demo (gồm luồng đồng bộ `/api/stream` và `/api/demo/hosts`) |
| `public/` | Giao diện vận hành theo vai trò (gửi header `X-Role`), ngăn kéo kịch bản và `scenarios.js`; `qr.js` (sinh mã QR offline), `manifest.json` và icon cho giao diện điện thoại |
| `test/`, `testkit/` | `domain.test.js`, `api.test.js`, `bench.test.js`, `realtime.test.js`; dụng cụ test dùng chung |

### Demo trên điện thoại (laptop ↔ điện thoại)

Laptop chạy server và mở giao diện đầy đủ; điện thoại mở giao diện gọn, khóa vào một vai trò. Mọi màn hình nghe luồng `GET /api/stream` (Server-Sent Events): sau mỗi lệnh thành công, các màn hình khác tự tải lại trong khoảng một giây, ô đang gõ dở không bị mất. Nếu luồng mở mà 5 giây không có dữ liệu (proxy hay đường hầm giữ lại luồng SSE), màn hình tự chuyển sang hỏi `GET /api/stream?since=…` mỗi 1,5 giây.

1. Cách gọn nhất là dùng bản trên cloud (mục Triển khai lên cloud bên dưới): laptop và điện thoại chỉ cần có Internet. Chạy trên máy thì laptop và điện thoại vào cùng một mạng Wi-Fi, hoặc laptop bắt hotspot của điện thoại; chạy `node server.js`, dòng "Điện thoại cùng mạng" in ra địa chỉ LAN. Windows hỏi tường lửa lần đầu: cho phép ở mạng Private.
2. Trên laptop bấm "📱 Kết nối ĐT" ở thanh tab: hộp thoại hiện số điện thoại đang trực tuyến và hai mã QR (app Shipper, trang hẹn của khách; có thể ghim một đơn đang chờ hẹn). Mã QR sinh ngay trong trình duyệt bằng `public/qr.js`, không cần Internet.
3. Quét bằng camera điện thoại. Có thể mở tay: `<địa chỉ>/?mode=mobile&role=courier` (hoặc `customer`, `hub`, `care`). Mở `/` trên màn hình hẹp hơn 768px sẽ hiện cổng chọn vai trò. Nút "👤 Vai trò" trên laptop mở cùng giao diện đó trong tab mới.
4. Giao diện điện thoại ẩn đồng hồ, cổng SMS, nút đặt lại và 6 tab: chỉ laptop điều khiển mô phỏng. App Shipper có bộ lọc tuyến (Cả ca, từng quận), ngăn "Cần giao" và ngăn "Đã xử lý & Hàng cầm về kho"; khi có đơn mới, lộ trình mới hoặc ca bắt đầu thì hiện banner và rung nhẹ.
5. Chọn vai trò không cần đăng nhập: xác thực thật nằm ngoài phạm vi prototype.

Khi mạng chặn kết nối giữa các máy mà không dùng cloud, mở đường hầm tạm thời từ laptop:

```
npx cloudflared tunnel --url http://localhost:3000
# chép địa chỉ https://....trycloudflare.com vừa in ra, chạy lại server (bash):
PUBLIC_URL=https://....trycloudflare.com node server.js
# PowerShell: $env:PUBLIC_URL="https://....trycloudflare.com"; node server.js
```

Thêm vào màn hình chính dạng ứng dụng (PWA) cần https (cloud hoặc đường hầm); qua http trong mạng LAN chỉ tạo được lối tắt.

## Triển khai lên cloud (Render)

Repository có sẵn `Dockerfile` (image `node:22-alpine`, chạy `node prototype/server.js`) và `render.yaml` (dịch vụ web `lt-express`, gói free, region Singapore).

1. Đăng nhập [render.com](https://render.com) bằng tài khoản GitHub.
2. Bấm nút **Deploy to Render** ở đầu trang, hoặc chọn **New → Blueprint** rồi chọn repository này.
3. Bấm **Apply**. Render dựng image và cấp địa chỉ `https://lt-express.onrender.com` (nếu tên đã có người dùng, Render thêm hậu tố).
4. Mở địa chỉ đó. Không cần đặt biến môi trường: server đọc `RENDER_EXTERNAL_URL` do Render cấp để in mã QR đúng địa chỉ công khai. Sau khi push code mới lên `main`, vào trang dịch vụ trên Render bấm **Manual Deploy → Deploy latest commit** (muốn tự deploy theo từng push thì nối tài khoản GitHub với Render trong phần Settings của dịch vụ).

Chạy thử image trên máy: `docker build -t lt-express . && docker run -p 3000:3000 lt-express`.

## Sinh lại và kiểm tra mô hình

Không sửa tay `models/*.archimate` hay `models/bpmn/*.bpmn`: đổi glossary hoặc đặc tả trong `tools/gen-models.mjs`, rồi chạy (Node ≥ 18, không cần cài gói):

```
node tools/gen-models.mjs
node tools/check-models.mjs
```

`check-models.mjs` thoát mã 1 nếu còn lỗi. Sau đó mở bằng Archi (*Validate Model*) và Camunda Modeler để xem.

## Sinh lại hình, điểm ADR và biên dịch báo cáo

```
node tools/gen-figures.mjs   # models/ -> report/figures/gen/archi-v1..v7.tex, bpmn-01..03.tex
node tools/score-adr.mjs     # điểm trong adr/*.md -> bảng điểm và bảng độ nhạy ở Chương 6
node tools/gen-appendix.mjs  # docs/ + README -> report/figures/gen/app-a,b.tex (Phụ lục A, B)
node tools/shoot-demo.mjs    # chỉ khi giao diện đổi: chụp report/figures/demo-*.png bằng Edge headless
cd report
lualatex main.tex            # chạy 2 lần để cập nhật mục lục và tham chiếu
copy main.pdf Nhom_19.pdf      # bản nộp mang tên nhóm; main.pdf chỉ là file trung gian
```

Hình trong báo cáo mặc định là bản vector vẽ từ chính file mô hình. Muốn thay bằng ảnh xuất từ Archi hoặc Camunda thì đặt file cùng tên vào `report/figures/export/<tên>.pdf` hoặc `models/export/<tên>.png` (ví dụ `bpmn-03.png`); macro `\modelfig` tự chọn ảnh đó.

Điểm của các phương án ADR chỉ sửa ở mảng `ADRS` trong `tools/score-adr.mjs`; lý do chấm sửa ở file `.md`. Không sửa tay đoạn giữa `<!-- scores:start -->` và `<!-- scores:end -->`.

## Slide bảo vệ

Cần Node ≥ 18 và PowerPoint (chỉ để xuất ảnh kiểm tra). `pptxgenjs` chỉ cài trong `slides/`; prototype vẫn không có thư viện ngoài.

```
cd slides
npm install                  # một lần, cài pptxgenjs
node build-slides.mjs        # -> Slide-bao-ve.pptx
powershell -ExecutionPolicy Bypass -File export-png.ps1   # -> slides/png/slide-01..32.png
```

Ảnh sơ đồ `slides/assets/{archi-v3,archi-v4,archi-v5,bpmn-01,bpmn-03}.png` dựng từ cùng file TikZ của báo cáo. Chạy từ `report/`, với `f` là tên sơ đồ:

```
lualatex -output-directory=../slides/assets -jobname=$f "\def\fig{$f}\input{../slides/diagram.tex}"
pdftoppm -png -r 150 -singlefile ../slides/assets/$f.pdf ../slides/assets/$f
```

Số liệu trên slide lấy từ báo cáo (Bảng 2.2, 2.3, 6.1, 7.3, 8.1, 9.3). Đổi số ở báo cáo thì sửa `build-slides.mjs` và dựng lại.

## Chuỗi kiểm định trước khi nộp

```
node tools/gen-models.mjs && node tools/check-models.mjs
node tools/score-adr.mjs && node tools/gen-figures.mjs && node tools/gen-appendix.mjs
cd prototype && node --test && cd ..
cd report && lualatex main.tex && lualatex main.tex && cd ..
node tools/check-consistency.mjs
```

`check-consistency.mjs` báo lỗi khi gặp mã không có trong glossary, mã glossary không hiện vật nào dùng, trang xoay ngang trong báo cáo, hoặc thuật ngữ và tên tổ chức cũ đã bỏ (danh sách ở đầu file).

## Quy tắc nhất quán

1. Một tên hoặc mã mới phải được thêm vào `docs/glossary.md` **trước** khi xuất hiện ở bất kỳ file nào khác.
2. Đổi tên ở glossary nghĩa là phải đổi ở mọi nơi: báo cáo, Archi, BPMN, ADR, prototype, slide.
3. Mỗi ràng buộc biến thể phải xuất hiện ở đủ 5 nơi: NFR → BPMN → ADR → test/demo → rủi ro.

## Ghi chú

L&T Express, số liệu vận hành và các nhân vật trong hồ sơ đều là giả định phục vụ bài tập; giả định được liệt kê ở `docs/assumptions.md` (GD-01..GD-26).
