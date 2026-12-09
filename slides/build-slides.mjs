#!/usr/bin/env node
// Sinh slides/Slide-bao-ve.pptx (12 slide 16:9) bằng pptxgenjs.
// Chuẩn bị một lần: cd slides && npm install         (pptxgenjs chỉ cài trong slides/, prototype vẫn không có thư viện ngoài)
// Ảnh sơ đồ:  slides/assets/*.png dựng từ report/figures/gen/*.tex (xem slides/README.md); ảnh demo từ tools/shoot-demo.mjs.
// Chạy:       node slides/build-slides.mjs
// Mọi số liệu lấy từ báo cáo (Bảng 3.2, 3.3, 7.1, 8.3, 9.1, 10.3) và docs/; mọi mã khớp docs/glossary.md.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const require = createRequire(path.join(HERE, 'package.json'));
const PptxGenJS = require('pptxgenjs');
// applyTheme của skill pptx (ghi màu thương hiệu vào theme); không có thì bỏ qua, màu trên slide vẫn là mã hex cố định
let applyTheme = null;
try { ({ applyTheme } = require(process.env.PPTX_SKILL_THEME || path.join(HERE, 'apply_theme.js'))); } catch { /* tùy chọn */ }

const P = (...p) => path.join(ROOT, ...p);
const IMG = {
  hust: P('report/figures/logo-hust.png'),
  lt: P('report/figures/logo-lt-express.png'),
  ltWhite: P('prototype/public/logo-lt-white.png'),
  v1: P('slides/assets/archi-v1.png'),
  v4: P('slides/assets/archi-v4.png'),
  bpmn01: P('slides/assets/bpmn-01.png'),
  bpmn03: P('slides/assets/bpmn-03.png'),
  dieuphoi: P('report/figures/demo-dieuphoi.png'),
  khach: P('report/figures/demo-khach.png'),
  quanly: P('report/figures/demo-quanly.png'),
};
for (const [k, f] of Object.entries(IMG)) if (!fs.existsSync(f)) throw new Error(`Thiếu ảnh ${k}: ${f}`);

// Kích thước điểm ảnh của PNG (đọc IHDR)
const pngSize = (f) => { const b = fs.readFileSync(f); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }; };

// Bảng màu theo nhận diện L&T Express và giao diện prototype
const NAVY = '13213A', RED = 'DC1E28', RED_D = 'B8141D', RED_L = 'FFF1F2';
const ORANGE = 'EA580C', ORANGE_L = 'FFF1E6', BLUE = '2563EB', BLUE_L = 'EFF6FF';
const INK = '1F2937', MUTED = '64748B', LINE = 'E2E8F0', TINT = 'F8FAFC', WHITE = 'FFFFFF', GREEN = '15803D', GREEN_L = 'F0FDF4';
const THEME = { name: 'LT Express', headFontFace: 'Arial', bodyFontFace: 'Calibri',
  colors: { dk1: INK, lt1: WHITE, dk2: NAVY, lt2: TINT, accent1: RED, accent2: ORANGE, accent3: BLUE, accent4: GREEN, accent5: '475569', accent6: MUTED, hlink: BLUE, folHlink: RED_D } };
const SCOPE = { A: [BLUE, BLUE_L], B: [ORANGE, ORANGE_L], CORE: ['475569', 'F1F5F9'], 'A×B': [RED, RED_L] };

const pres = new PptxGenJS();
pres.layout = 'LAYOUT_WIDE'; // 13,333 × 7,5 inch
pres.author = 'Nhóm 19 – IT4350';
pres.title = 'Bảo vệ BTL IT4350 – Chủ đề VI Last-mile, biến thể A + B';
pres.theme = { headFontFace: 'Arial', bodyFontFace: 'Calibri' };

const W = 13.333, M = 0.6;

pres.defineSlideMaster({
  title: 'NOI_DUNG',
  background: { color: WHITE },
  objects: [
    { image: { path: IMG.lt, x: W - M - 1.2, y: 6.93, w: 1.2, h: 1.2 * 184 / 740 } },
    { text: { text: 'IT4350 · Nhóm 19 · Kiến trúc điều phối giao hàng chặng cuối', options: { x: 1.15, y: 6.93, w: 7, h: 0.3, fontSize: 10, color: MUTED, margin: 0 } } },
    { placeholder: { options: { name: 'title', type: 'title', x: M, y: 0.32, w: W - 2 * M, h: 0.85, fontSize: 32, bold: true, color: NAVY, fontFace: 'Arial', valign: 'middle', margin: 0 }, text: '' } },
  ],
  slideNumber: { x: M, y: 6.93, w: 0.5, h: 0.3, fontSize: 10, color: MUTED, margin: 0 },
});
pres.defineSlideMaster({ title: 'NEN_TOI', background: { color: NAVY }, objects: [] });

const sec = (title) => pres.addSection({ title });
let curSection = '';
function slide(title, { dark = false } = {}) {
  const s = pres.addSlide({ masterName: dark ? 'NEN_TOI' : 'NOI_DUNG', sectionTitle: curSection });
  if (!dark) s.addText(title, { placeholder: 'title' });
  return s;
}
const T = (s, text, o) => s.addText(text, { isTextBox: true, margin: 0, fontFace: 'Calibri', color: INK, fontSize: 15, valign: 'top', ...o });
const box = (s, o) => s.addShape(pres.shapes.ROUNDED_RECTANGLE, { rectRadius: 0.08, line: { color: LINE, width: 0.75 }, fill: { color: WHITE }, ...o });
const chip = (s, text, x, y, [fg, bg], w = 0.9) => {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h: 0.32, rectRadius: 0.16, fill: { color: bg }, line: { color: fg, width: 0.75 } });
  T(s, text, { x, y, w, h: 0.32, fontSize: 11, bold: true, color: fg, align: 'center', valign: 'middle' });
};
const dot = (s, n, x, y, color = RED) => {
  s.addShape(pres.shapes.OVAL, { x, y, w: 0.46, h: 0.46, fill: { color }, line: { color } });
  T(s, String(n), { x, y, w: 0.46, h: 0.46, fontSize: 14, bold: true, color: WHITE, align: 'center', valign: 'middle', fontFace: 'Arial' });
};
// Ảnh vừa khung (giữ tỉ lệ), căn giữa trong khung
function fit(s, file, x, y, w, h, o = {}) {
  const { w: pw, h: ph } = pngSize(file);
  const k = Math.min(w / pw, h / ph);
  const iw = pw * k, ih = ph * k;
  s.addImage({ path: file, x: x + (w - iw) / 2, y: y + (h - ih) / 2, w: iw, h: ih, ...o });
  return { x: x + (w - iw) / 2, y: y + (h - ih) / 2, w: iw, h: ih };
}
// Cắt một vùng (đơn vị điểm ảnh của file) và hiển thị với chiều rộng dispW
function cropImg(s, file, [cx, cy, cw, ch], x, y, dispW, o = {}) {
  const { w: pw, h: ph } = pngSize(file);
  const k = dispW / cw;
  s.addImage({ path: file, x, y, w: pw * k, h: ph * k, sizing: { type: 'crop', x: cx * k, y: cy * k, w: cw * k, h: ch * k }, ...o });
  return { x, y, w: dispW, h: ch * k };
}
const frame = (s, r) => s.addShape(pres.shapes.RECTANGLE, { x: r.x, y: r.y, w: r.w, h: r.h, fill: { type: 'none' }, line: { color: LINE, width: 1 } });

// ================================================================ 1. Bìa
curSection = 'Mở đầu'; sec(curSection);
{
  const s = slide('', { dark: true });
  fit(s, IMG.hust, M, 0.55, 0.8, 1.2);
  T(s, 'ĐẠI HỌC BÁCH KHOA HÀ NỘI\nTrường Công nghệ Thông tin và Truyền thông', { x: 1.6, y: 0.7, w: 7, h: 0.9, fontSize: 14, color: 'CBD5E1', fontFace: 'Arial' });
  fit(s, IMG.ltWhite, W - M - 2.6, 0.75, 2.6, 0.8);
  T(s, 'IT4350 · Kiến trúc các hệ thống thông tin và ứng dụng · Chủ đề VI Last-mile · Biến thể A + B', { x: M, y: 2.35, w: W - 2 * M, h: 0.4, fontSize: 15, color: 'FCA5A5', bold: true });
  T(s, 'Kiến trúc điều phối giao hàng chặng cuối có giới hạn năng lực ca và ngân sách giao lại', { x: M, y: 2.85, w: 11.2, h: 1.6, fontSize: 36, bold: true, color: WHITE, fontFace: 'Arial', valign: 'top' });
  T(s, 'Tổ chức giả định: L&T Express, một hub phục vụ Đống Đa, Hai Bà Trưng, Thanh Xuân', { x: M, y: 4.6, w: 11, h: 0.4, fontSize: 16, color: 'CBD5E1' });
  T(s, [
    { text: 'Nhóm 19', options: { bold: true, color: WHITE, breakLine: true } },
    { text: 'Nguyễn Quốc Bảo Long · 20230045', options: { breakLine: true } },
    { text: 'Trần Nguyên Thành · 20235224' },
  ], { x: M, y: 5.45, w: 6, h: 1.2, fontSize: 15, color: 'CBD5E1', paraSpaceAfter: 2 });
  T(s, [
    { text: 'Giảng viên: Nguyễn Bình Minh', options: { breakLine: true } },
    { text: 'Mã lớp: 172907 · 12/2026' },
  ], { x: 7.2, y: 5.73, w: W - M - 7.2, h: 0.9, fontSize: 15, color: 'CBD5E1', align: 'right' });
  s.addNotes('Long: chào hội đồng, giới thiệu nhóm 19 và đề tài. Một câu chốt: nhóm làm đồng thời VI-A (năng lực ca) và VI-B (giao thất bại), và luận điểm chính là hai biến thể này là một vòng.');
}

// ================================================================ 2. Bối cảnh
curSection = 'Bài toán'; sec(curSection);
{
  const s = slide('Hai biến thể, một vòng: phần thiếu chính là giao lại');
  const card = (y, scope, head, lines) => {
    box(s, { x: M, y, w: 6.3, h: 2.35, fill: { color: SCOPE[scope][1] }, line: { color: SCOPE[scope][1] } });
    chip(s, scope === 'A' ? 'VI-A' : 'VI-B', M + 0.3, y + 0.28, SCOPE[scope]);
    T(s, head, { x: M + 1.35, y: y + 0.24, w: 4.8, h: 0.4, fontSize: 18, bold: true, color: NAVY, fontFace: 'Arial' });
    T(s, lines.map((t, i) => ({ text: t, options: { bullet: true, breakLine: i < lines.length - 1 } })), { x: M + 0.3, y: y + 0.82, w: 5.75, h: 1.4, fontSize: 15, paraSpaceAfter: 4 });
  };
  card(1.45, 'A', 'Năng lực ca', ['Cao điểm 8.400 đơn/ngày, tăng 40%', '140 shipper × 2 ca × 30 điểm dừng = 8.400 chỗ', 'Chưa có sổ: không ai biết ca nào đã đầy']);
  card(4.0, 'B', 'Giao thất bại và chi phí', ['FADR 88%: 1.008 đơn thất bại lần đầu mỗi ngày', '18.000đ mỗi lần đi giao, trần 36.000đ/đơn', 'Giao lại tới 3 lần, 50% vẫn thất bại']);
  const stat = (y, num, color, label) => {
    T(s, num, { x: 7.4, y, w: 5.3, h: 1.0, fontSize: 60, bold: true, color, fontFace: 'Arial' });
    T(s, label, { x: 7.4, y: y + 1.05, w: 5.3, h: 0.9, fontSize: 16, color: INK });
  };
  stat(1.45, '1.500', RED, 'điểm dừng thiếu mỗi ngày cao điểm, đúng bằng khối lượng giao lại (AST-01)');
  stat(4.0, '128%', ORANGE, 'nhu cầu / sức chứa ca Tối ngày cao điểm hiện nay: 70% khách hẹn lại chọn Tối (AST-02)');
  s.addNotes('Long: A thiếu chỗ, B tốn tiền giao lại. Mô hình Bảng 3.2: phần thiếu 1.500 bằng đúng khối lượng giao lại, nên giảm thất bại ở B là trả chỗ cho A. Điểm va chạm cụ thể là ca Tối (Bảng 3.3).');
}

// ================================================================ 3. R1–R4
{
  const s = slide('Bốn yêu cầu xương sống, mỗi cái có phép thử');
  const R = [
    ['R1', 'A', 'Không vượt sức chứa ca', 'Kể cả khi gán đồng thời, với đơn mới, đơn giao lại và đơn đổi', 'NFR-A1, NFR-A2 · Kiểm: S2, S4a, S4c, S5'],
    ['R2', 'B', 'Giao lại chỉ khi còn ngân sách', 'Hết ngân sách thì quản lý quyết định trong 4 giờ, không duyệt thì hoàn', 'NFR-B1, NFR-B4 · Kiểm: S3, S4b'],
    ['R3', 'CORE', 'Kết thúc đơn phải có bằng chứng', 'Giao xong cần POD, đơn đổi cần mã kiện thu hồi, hoàn kho cần biên nhận', 'NFR-T1, NFR-S1 · Kiểm: S1'],
    ['R4', 'A×B', 'Đơn tồn đọng có chủ và hạn', 'Đơn tràn ca, chờ hẹn lại, chờ quyết định: luôn có người giữ và hạn chuyển cấp', 'NFR-A3, NFR-AB1 · Kiểm: S2, S3, S5'],
  ];
  R.forEach(([id, scope, head, body, foot], i) => {
    const x = M + (i % 2) * 6.17, y = 1.45 + Math.floor(i / 2) * 2.7, w = 5.95, h = 2.45;
    box(s, { x, y, w, h, fill: { color: TINT } });
    T(s, id, { x: x + 0.3, y: y + 0.25, w: 0.8, h: 0.55, fontSize: 30, bold: true, color: SCOPE[scope][0], fontFace: 'Arial' });
    chip(s, scope, x + w - 1.2, y + 0.3, SCOPE[scope]);
    T(s, head, { x: x + 1.15, y: y + 0.3, w: 3.4, h: 0.5, fontSize: 18, bold: true, color: NAVY, fontFace: 'Arial', valign: 'middle' });
    T(s, body, { x: x + 0.3, y: y + 0.95, w: w - 0.6, h: 0.85, fontSize: 15 });
    T(s, foot, { x: x + 0.3, y: y + 1.9, w: w - 0.6, h: 0.35, fontSize: 12, color: MUTED });
  });
  s.addNotes('Long: mỗi biến thể có một yêu cầu riêng (R1 cho A, R2 cho B), R3 là lõi, R4 sinh ra từ tương tác A×B. Mỗi yêu cầu có NFR đo được và kịch bản kiểm trên prototype; truy vết đầy đủ ở Bảng 8.4.');
}

// ================================================================ 4. V1
curSection = 'Kiến trúc'; sec(curSection);
{
  const s = slide('Motivation (V1): vì sao có R1–R4');
  frame(s, fit(s, IMG.v1, M, 1.35, 5.6, 5.4));
  const items = [
    ['8 stakeholder, 3 driver', 'Đơn tăng 40% (DRV-01), chi phí giao lại vượt kế hoạch (DRV-02), không giải thích được vì sao một đơn chưa giao (DRV-03)'],
    ['2 assessment nối A với B', 'AST-01: thiếu hụt bằng khối lượng giao lại. AST-02: hẹn lại dồn vào ca Tối'],
    ['2 nguyên tắc định hình kiến trúc', 'PRI-01 kiểm ràng buộc tại một điểm (ADR-001, ADR-004). PRI-02 chính sách là cấu hình, không phải code (ADR-002)'],
  ];
  items.forEach(([h, b], i) => {
    const y = 1.5 + i * 1.75;
    dot(s, i + 1, 6.7, y);
    T(s, h, { x: 7.35, y: y + 0.02, w: 5.4, h: 0.45, fontSize: 18, bold: true, color: NAVY, fontFace: 'Arial' });
    T(s, b, { x: 7.35, y: y + 0.5, w: 5.4, h: 1.1, fontSize: 15 });
  });
  s.addNotes('Long: đọc V1 từ trên xuống. Hai assessment là chỗ A gặp B. Hai nguyên tắc PRI-01, PRI-02 là lý do mọi ràng buộc nằm ở một chỗ và mọi ngưỡng là tham số.');
}

// ================================================================ 5. PL-0 → V4
{
  const s = slide('Từ Excel và Zalo (PL-0) tới kiến trúc ứng dụng đích (V4)');
  box(s, { x: M, y: 1.45, w: 6.0, h: 1.95, fill: { color: TINT } });
  T(s, 'Hiện trạng PL-0', { x: M + 0.3, y: 1.6, w: 5.4, h: 0.4, fontSize: 18, bold: true, color: MUTED, fontFace: 'Arial' });
  T(s, ['Chia đơn bằng bảng tính Excel (BL-04)', 'POD là ảnh gửi nhóm Zalo (BL-05)', 'Không biết ai đang giữ đơn chờ, không đo được FADR theo ca'].map((t, i, a) => ({ text: t, options: { bullet: true, breakLine: i < a.length - 1 } })),
    { x: M + 0.3, y: 2.05, w: 5.5, h: 1.25, fontSize: 15, paraSpaceAfter: 3 });
  s.addShape(pres.shapes.DOWN_ARROW, { x: M + 2.75, y: 3.5, w: 0.5, h: 0.4, fill: { color: RED }, line: { color: RED } });
  box(s, { x: M, y: 4.0, w: 6.0, h: 2.7, fill: { color: RED_L }, line: { color: RED_L } });
  T(s, 'Đích PL-3: 7 thành phần, 13 dịch vụ', { x: M + 0.3, y: 4.15, w: 5.4, h: 0.4, fontSize: 18, bold: true, color: RED_D, fontFace: 'Arial' });
  T(s, [
    { text: 'DO-LEDGER', options: { bold: true } }, { text: ' sổ sức chứa ca: chỗ đơn mới, chỗ giao lại, chỗ dự phòng', options: { breakLine: true } },
    { text: 'DO-BUDGET', options: { bold: true } }, { text: ' ngân sách giao lại theo đơn, không đếm số lần', options: { breakLine: true } },
    { text: 'DO-ORDER', options: { bold: true } }, { text: ' owner, deadline, preferredSlot cho mọi đơn chờ' },
  ], { x: M + 0.3, y: 4.65, w: 5.5, h: 1.9, fontSize: 15, paraSpaceAfter: 6 });
  frame(s, fit(s, IMG.v4, 7.0, 1.35, W - M - 7.0, 5.4));
  s.addNotes('Long: ba đối tượng dữ liệu mang ràng buộc kiến trúc (Bảng 5.2). V4: AC-02 giữ sổ, AC-05 giữ ngân sách, AC-01 giữ trạng thái và nhật ký; 13 Application Service khớp 1–1 với REST của prototype.');
}

// ================================================================ 6. BPMN-01
{
  const s = slide('BPMN-01: mọi đơn đi qua một phép đặt chỗ');
  frame(s, fit(s, IMG.bpmn01, M, 1.35, 8.3, 5.4));
  const notes = [
    ['T-01.2 Đặt chỗ sức chứa ca', 'Điểm kiểm duy nhất cho R1; đơn đổi (T-01.6) cũng đi qua đây'],
    ['G-01.1 hết chỗ → T-01.3', 'Đơn tràn vào hàng chờ có chủ là điều phối, hạn là đầu ca kế (R4)'],
    ['EV-01.3 từ BPMN-02, 03', 'Đơn hết ca chưa nhận hàng hay hẹn lại chưa có chỗ đều quay về cùng sổ, kèm khung giờ (A×B)'],
  ];
  notes.forEach(([h, b], i) => {
    const y = 1.45 + i * 1.8;
    T(s, h, { x: 9.2, y, w: 3.55, h: 0.75, fontSize: 16, bold: true, color: NAVY, fontFace: 'Arial' });
    T(s, b, { x: 9.2, y: y + 0.75, w: 3.55, h: 0.95, fontSize: 14 });
  });
  s.addNotes('Thành: chỉ vào T-01.2. Đơn mới, đơn đổi, đơn hẹn lại đều phải giữ chỗ ở đây, không có đường vòng. Hết chỗ không phải lỗi mà là chuyển sang hàng chờ có chủ và hạn.');
}

// ================================================================ 7. BPMN-03
{
  const s = slide('BPMN-03: giao lại theo ngân sách, không theo số lần');
  frame(s, fit(s, IMG.bpmn03, M, 1.35, 7.2, 5.4));
  const notes = [
    ['T-03.1 đồng bộ', 'Đánh giá ngân sách ngay khi shipper ghi thất bại: còn thì gửi liên kết, hết thì chờ quản lý (G-03.1)'],
    ['T-03.2 bất đồng bộ', 'SMS qua outbox (ADR-003): nhà cung cấp lỗi không chặn shipper, phát lại không trùng'],
    ['Hai bộ hẹn giờ', 'Quá 24h không phản hồi → CSKH gọi (T-03.3). Quá 4h chờ quyết định → hoàn (T-03.5, T-03.6)'],
  ];
  notes.forEach(([h, b], i) => {
    const y = 1.45 + i * 1.8;
    dot(s, i + 1, 8.1, y, ORANGE);
    T(s, h, { x: 8.75, y: y + 0.02, w: 4.0, h: 0.45, fontSize: 17, bold: true, color: NAVY, fontFace: 'Arial' });
    T(s, b, { x: 8.75, y: y + 0.5, w: 4.0, h: 1.2, fontSize: 14 });
  });
  s.addNotes('Thành: quyết định chính sách là đồng bộ vì nó quyết định trạng thái kế tiếp; gửi tin là bất đồng bộ vì nhà cung cấp có thể lỗi. Hai bộ hẹn giờ là cách R4 được bảo đảm trong quy trình.');
}

// ================================================================ 8. ADR-001
curSection = 'Quyết định'; sec(curSection);
{
  const s = slide('ADR-001: sổ đặt chỗ nguyên tử tại CSDL');
  s.addChart(pres.charts.BAR, [{ name: 'Điểm', labels: ['PA1 Cắt lô trước ca', 'PA2 Sổ đặt chỗ nguyên tử', 'PA3 Bộ đếm phân tán'], values: [335, 450, 340] }], {
    x: M, y: 1.4, w: 6.2, h: 3.6, barDir: 'bar', chartColors: ['94A3B8', RED, '94A3B8'], showValue: true, dataLabelPosition: 'outEnd',
    dataLabelFormatCode: '0","00', dataLabelFontSize: 14, dataLabelColor: INK, dataLabelFontFace: 'Calibri',
    valAxisMinVal: 0, valAxisMaxVal: 500, valAxisHidden: true, valGridLine: { style: 'none' }, catGridLine: { style: 'none' },
    catAxisLabelFontSize: 14, catAxisLabelColor: INK, catAxisLabelFontFace: 'Calibri', catAxisOrientation: 'maxMin',
    showLegend: false, showTitle: true, title: 'Điểm có trọng số (TC-1..5, thang 5)', titleFontSize: 14, titleColor: MUTED, titleFontFace: 'Calibri',
  });
  T(s, 'Cả ba phương án đều qua gate R1; chúng khác nhau ở cách xử lý đơn giao lại phát sinh trong ngày.', { x: M, y: 5.3, w: 6.2, h: 0.9, fontSize: 14, color: MUTED });
  const items = [
    ['Quyết định', 'Một câu cập nhật có điều kiện trên dòng DO-LEDGER của ca, cùng giao dịch với đổi trạng thái đơn. Hơn PA3 1,10 điểm.'],
    ['Đánh đổi', 'Tối ưu tuyến chỉ còn cục bộ trong ca; dòng sổ đầu ca là điểm tranh chấp (RK-08).'],
    ['Xem xét lại khi', 'Gán lô vượt 3 phút hoặc quy mô vượt khoảng 30.000 đơn/ngày: chia sổ theo cụm quận.'],
  ];
  items.forEach(([h, b], i) => {
    const y = 1.45 + i * 1.75;
    box(s, { x: 7.2, y, w: W - M - 7.2, h: 1.55, fill: { color: i === 0 ? RED_L : TINT }, line: { color: i === 0 ? RED_L : TINT } });
    T(s, h, { x: 7.45, y: y + 0.15, w: 5, h: 0.4, fontSize: 16, bold: true, color: i === 0 ? RED_D : NAVY, fontFace: 'Arial' });
    T(s, b, { x: 7.45, y: y + 0.55, w: W - M - 7.7, h: 0.95, fontSize: 14 });
  });
  s.addNotes('Thành: tiêu chí và trọng số khóa ở Chương 4 trước khi chấm. PA1 không xử lý được đơn hẹn lại trong ngày; PA3 nhanh nhất nhưng sổ và trạng thái đơn nằm hai nơi. Khóa dòng PostgreSQL: ước tính 8.400 lệnh × 5 ms ≈ 42 giây, trong ngưỡng 5 phút.');
}

// ================================================================ 9. ADR-002/003/004
{
  const s = slide('ADR-002, 003, 004: ngân sách, outbox, nhật ký sự kiện');
  const A = [
    ['ADR-002', 'B', 'Ngân sách + khách tự hẹn ca', '3,95', 'hơn PA2 0,25: trong vùng hòa, quyết theo TC-1 (5 so với 3)', 'Dưới khoảng 40% khách dùng liên kết hẹn → chuyển PA2'],
    ['ADR-003', 'A×B', 'Sự kiện qua outbox', '4,25', 'hơn PA3 0,60: SMS lỗi không chặn shipper, tin không mất', 'Đội IT không vận hành nổi broker → quét bảng outbox'],
    ['ADR-004', 'CORE', 'Trạng thái + nhật ký cùng giao dịch', '4,45', 'hơn event sourcing 0,55: ghép được với đặt chỗ nguyên tử', 'Cần dựng lại trạng thái quá khứ cho kiểm toán'],
  ];
  A.forEach(([id, scope, dec, score, why, rev], i) => {
    const x = M + i * 4.1, w = 3.85, y = 1.45, h = 5.25;
    box(s, { x, y, w, h, fill: { color: TINT } });
    T(s, id, { x: x + 0.3, y: y + 0.25, w: 2, h: 0.4, fontSize: 18, bold: true, color: NAVY, fontFace: 'Arial' });
    chip(s, scope, x + w - 1.2, y + 0.28, SCOPE[scope]);
    T(s, dec, { x: x + 0.3, y: y + 0.8, w: w - 0.6, h: 0.75, fontSize: 17, bold: true, color: SCOPE[scope][0] });
    T(s, score, { x: x + 0.3, y: y + 1.6, w: 2, h: 0.8, fontSize: 40, bold: true, color: INK, fontFace: 'Arial' });
    T(s, why, { x: x + 0.3, y: y + 2.45, w: w - 0.6, h: 1.1, fontSize: 14 });
    T(s, 'Xem xét lại khi', { x: x + 0.3, y: y + 3.65, w: w - 0.6, h: 0.35, fontSize: 13, bold: true, color: MUTED });
    T(s, rev, { x: x + 0.3, y: y + 4.0, w: w - 0.6, h: 1.0, fontSize: 14 });
  });
  s.addNotes('Thành: ADR-002 là quyết định yếu nhất và nhóm nói thẳng: thắng trong vùng hòa, nhờ quy tắc phân xử theo TC-1. Vì vậy roadmap có thí điểm để đo GD-14, GD-15 trước khi mở rộng. ADR-003 và ADR-004 dùng chung DO-EVENT làm outbox.');
}

// ================================================================ 10. Kiểm chứng
curSection = 'Kiểm chứng'; sec(curSection);
{
  const s = slide('Kiểm chứng: kịch bản demo cũng là test tự động');
  const stats = [['64/64', 'phép thử đạt, 14 nhóm'], ['100', 'bước trong 7 kịch bản S1–S5'], ['439 ms', 'gán lô 8.400 đơn + sắp tuyến (ngưỡng 5 phút)'], ['0', 'lần vượt sức chứa ca']];
  stats.forEach(([n, l], i) => {
    const x = M + i * 3.07;
    T(s, n, { x, y: 1.35, w: 2.9, h: 0.8, fontSize: 36, bold: true, color: i === 3 ? GREEN : RED, fontFace: 'Arial' });
    T(s, l, { x, y: 2.15, w: 2.85, h: 0.65, fontSize: 14, color: INK });
  });
  const r1 = cropImg(s, IMG.dieuphoi, [20, 375, 1420, 625], M, 3.05, 6.0);
  frame(s, r1);
  T(s, 'Điều phối: ca Sáng kín chỗ, ca Tối giữ 1 chỗ cho khách hẹn lại (S2, S5)', { x: M, y: r1.y + r1.h + 0.08, w: 6.0, h: 0.5, fontSize: 12, color: MUTED });
  const r2 = cropImg(s, IMG.quanly, [30, 375, 1860, 620], 6.85, 3.05, W - M - 6.85);
  frame(s, r2);
  T(s, 'Quản lý: đơn hết ngân sách chờ quyết định có hạn 22:00 (S3)', { x: 6.85, y: r2.y + r2.h + 0.08, w: W - M - 6.85, h: 0.5, fontSize: 12, color: MUTED });
  T(s, 'NFR-A2 đo trong bộ nhớ là cận dưới: chưa gồm khóa dòng PostgreSQL và mạng.', { x: 6.85, y: 5.75, w: W - M - 6.85, h: 0.6, fontSize: 14, color: INK, italic: true });
  s.addNotes('Thành: mở prototype, chạy S5 bằng nút Kịch bản mẫu (va chạm ca Tối), rồi S3 (hết ngân sách). Cùng file scenarios.js được test API dùng. Nói rõ 439 ms là cận dưới, không phải hiệu năng sản phẩm.\n\nDemo chéo 45 giây (nếu có điện thoại, mở trước bằng nút Kết nối ĐT): (1) laptop Điều phối xếp lô đơn vào ca Sáng, điện thoại Shipper rung và hiện banner có đơn mới; (2) laptop bấm Sang ca kế tiếp, điện thoại hiện Ca giao đã bắt đầu; (3) trên điện thoại báo một đơn Khách vắng nhà, laptop hiện toast Từ điện thoại và badge Khách nhận tăng; (4) quét mã QR khách, chọn ca trên điện thoại, đơn trên laptop nháy sang Đã xếp ca. Câu chốt: mọi màn hình chỉ nghe tín hiệu có thay đổi, dữ liệu vẫn đi qua đúng 13 dịch vụ, nên sổ sức chứa không có đường vòng.');
}

// ================================================================ 11. Thảo luận A×B
curSection = 'Thảo luận và kết luận'; sec(curSection);
{
  const s = slide('Dự phòng ca Tối không tạo chỗ, chỉ chọn ai chờ');
  s.addChart(pres.charts.BAR, [
    { name: 'Đơn mới phải chờ', labels: ['Dự phòng 0', 'Dự phòng 0,25', 'r* ≈ 0,33'], values: [0, 180, 300] },
    { name: 'Đơn giao lại phải chờ', labels: ['Dự phòng 0', 'Dự phòng 0,25', 'r* ≈ 0,33'], values: [300, 120, 0] },
  ], {
    x: M, y: 1.4, w: 6.6, h: 4.6, barDir: 'col', barGrouping: 'stacked', chartColors: [BLUE, ORANGE],
    showValue: true, dataLabelPosition: 'ctr', dataLabelFormatCode: '0;;;', dataLabelColor: WHITE, dataLabelFontSize: 14, dataLabelFontBold: true, dataLabelFontFace: 'Calibri',
    valAxisHidden: true, valGridLine: { style: 'none' }, catGridLine: { style: 'none' }, valAxisMaxVal: 320,
    catAxisLabelFontSize: 14, catAxisLabelColor: INK, catAxisLabelFontFace: 'Calibri',
    showLegend: true, legendPos: 'b', legendFontSize: 14, legendFontFace: 'Calibri', legendColor: INK,
    showTitle: true, title: 'Cao điểm, sức chứa Tối giảm 20%: luôn 300 đơn phải chờ', titleFontSize: 14, titleColor: MUTED, titleFontFace: 'Calibri',
  });
  const items = [
    ['Cái giá chờ không đối xứng', 'Đơn giao lại bị đẩy sang ca ngày gặp lại khách vắng: 300 đơn ≈ 90 lần thất bại thêm, khoảng 1,6 triệu đ/ngày (S4c)'],
    ['Chọn 0,25, có thời hạn', 'Ngày thường không đơn giao lại nào bị đẩy; giới hạn 360 chỗ có thể bỏ trống; chỉnh qua AS-11 sau thí điểm (S5)'],
    ['Kiến trúc sai khi', 'Dưới 40% khách tự hẹn · không giữ được thời vụ (GD-18) · trên 30.000 đơn/ngày · shipper mất mạng dài (VI-C)'],
  ];
  items.forEach(([h, b], i) => {
    const y = 1.45 + i * 1.75;
    dot(s, i + 1, 7.55, y, i === 2 ? NAVY : RED);
    T(s, h, { x: 8.2, y: y + 0.02, w: 4.55, h: 0.45, fontSize: 17, bold: true, color: NAVY, fontFace: 'Arial' });
    T(s, b, { x: 8.2, y: y + 0.5, w: 4.55, h: 1.15, fontSize: 14 });
  });
  s.addNotes('Long: đây là câu hỏi A×B khó nhất. Tổng 300 đơn chờ không đổi theo tỷ lệ dự phòng; tỷ lệ chỉ chọn ai chờ. Chọn 0,25 vì r* dựa trên giả định chưa đo; tham số đổi được không cần sửa code (NFR-B4).');
}

// ================================================================ 12. Roadmap, rủi ro, kết luận
{
  const s = slide('Lộ trình, rủi ro và kết luận');
  const steps = [
    ['PL-1', 'WP-01', 'Mã đơn, nhật ký, POD số', 'GAP-01, 02'],
    ['PL-2', 'WP-02', 'Sổ sức chứa, phân tuyến theo ca', 'GAP-03, 04'],
    ['PL-3', 'WP-03', 'Thí điểm Đống Đa 4 tuần, rồi 3 quận', 'GAP-05'],
    ['PL-3', 'WP-04', 'Đổi hàng có thu hồi, KPI', 'GAP-06'],
  ];
  steps.forEach(([pl, wp, what, gap], i) => {
    const x = M + i * 3.07, w = 2.85;
    box(s, { x, y: 1.4, w, h: 1.75, fill: { color: i === 2 ? RED_L : TINT }, line: { color: i === 2 ? RED_L : TINT } });
    T(s, `${pl} · ${wp}`, { x: x + 0.2, y: 1.52, w: w - 0.4, h: 0.4, fontSize: 16, bold: true, color: i === 2 ? RED_D : NAVY, fontFace: 'Arial' });
    T(s, what, { x: x + 0.2, y: 1.95, w: w - 0.4, h: 0.75, fontSize: 14 });
    T(s, gap, { x: x + 0.2, y: 2.72, w: w - 0.4, h: 0.3, fontSize: 12, color: MUTED });
    if (i < 3) s.addShape(pres.shapes.RIGHT_ARROW, { x: x + w + 0.01, y: 2.12, w: 0.2, h: 0.3, fill: { color: MUTED }, line: { color: MUTED } });
  });
  T(s, 'Rủi ro xác suất cao (8 rủi ro RK-01..08 ở Bảng 10.3)', { x: M, y: 3.5, w: 6, h: 0.4, fontSize: 17, bold: true, color: NAVY, fontFace: 'Arial' });
  const rk = [['RK-02', 'A×B', 'Hẹn lại dồn ca Tối vượt dự phòng: nằm trong kiến trúc, đã có tham số, S4c, S5 và KPI'], ['RK-06', 'CORE', 'Phản kháng khi bỏ Excel và Zalo: xử lý bằng thứ tự lộ trình, PL-1 mang lợi ích ngay']];
  rk.forEach(([id, scope, t], i) => {
    const y = 4.05 + i * 1.3;
    chip(s, id, M, y + 0.05, SCOPE[scope], 1.0);
    T(s, t, { x: M + 1.2, y, w: 4.85, h: 1.15, fontSize: 14 });
  });
  box(s, { x: 7.1, y: 3.5, w: W - M - 7.1, h: 3.2, fill: { color: NAVY }, line: { color: NAVY } });
  T(s, 'Kết luận', { x: 7.4, y: 3.7, w: 5, h: 0.4, fontSize: 18, bold: true, color: WHITE, fontFace: 'Arial' });
  T(s, ['A và B là một vòng: cắt ở một điểm, đơn giao lại đi qua cùng sổ sức chứa', 'Bốn ADR có tiêu chí khóa trước, độ nhạy và điều kiện xem xét lại', 'Một bộ mã từ ArchiMate, BPMN tới API và test: 64/64 đạt'].map((t, i, a) => ({ text: t, options: { bullet: true, breakLine: i < a.length - 1 } })),
    { x: 7.4, y: 4.2, w: W - M - 7.7, h: 2.35, fontSize: 15, color: WHITE, paraSpaceAfter: 8 });
  s.addNotes('Long: mỗi bước lộ trình tự mang lại giá trị; WP-03 thí điểm một quận để đo GD-14, GD-15 trước khi mở rộng. Kết bằng ba đóng góp, rồi mời hội đồng đặt câu hỏi.');
}

const out = path.join(HERE, 'Slide-bao-ve.pptx');
await pres.writeFile({ fileName: out });
if (applyTheme) await applyTheme(out, THEME);
console.log(`slides/Slide-bao-ve.pptx: ${pres.slides.length} slide`);
