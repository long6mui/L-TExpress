#!/usr/bin/env node
// Sinh slides/Slide-bao-ve.pptx (32 slide 16:9, 6 phần) bằng pptxgenjs.
// Chuẩn bị một lần: cd slides && npm install         (pptxgenjs chỉ cài trong slides/, prototype vẫn không có thư viện ngoài)
// Ảnh sơ đồ:  slides/assets/*.png dựng từ report/figures/gen/*.tex (lệnh ở README); ảnh demo từ tools/shoot-demo.mjs.
// Chạy:       node slides/build-slides.mjs
// Quy tắc: tiêu đề là câu nói thường; mã chỉ nằm ở dòng nguồn/tra cứu chữ nhỏ; mọi số liệu chép từ báo cáo
// (Bảng 3.2, 3.3, 4.4, 7.1, 7.3, 8.2, 8.3, 8.4, 9.1, 10.1, 10.2, 10.3) và docs/assumptions.md; mọi mã khớp docs/glossary.md.
// Bài nói nguyên văn nằm trong notes của từng slide; bảng thời lượng ở docs/defense-QA.md.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const require = createRequire(path.join(HERE, 'package.json'));
const PptxGenJS = require('pptxgenjs');
// applyTheme của skill pptx (ghi màu thương hiệu vào theme); không có thì bỏ qua, màu trên slide vẫn là mã hex cố định
let applyTheme = null;
try { ({ applyTheme } = require(process.env.PPTX_SKILL_THEME || path.join(HERE, 'apply_theme.js'))); } catch { /* tùy chọn */ }

const P = (...p) => path.join(ROOT, ...p);
const { qrMatrix } = await import(pathToFileURL(P('prototype/public/qr.js')).href);
const DEMO_URL = 'https://lt-express.onrender.com';

const IMG = {
  hust: P('report/figures/logo-hust.png'),
  lt: P('report/figures/logo-lt-express.png'),
  ltWhite: P('prototype/public/logo-lt-white.png'),
  v3: P('slides/assets/archi-v3.png'),
  v4: P('slides/assets/archi-v4.png'),
  v5: P('slides/assets/archi-v5.png'),
  bpmn01: P('slides/assets/bpmn-01.png'),
  bpmn03: P('slides/assets/bpmn-03.png'),
  dieuphoi: P('report/figures/demo-dieuphoi.png'),
  khach: P('report/figures/demo-khach.png'),
  quanly: P('report/figures/demo-quanly.png'),
};
for (const [k, f] of Object.entries(IMG)) if (!fs.existsSync(f)) throw new Error(`Thiếu ảnh ${k}: ${f}`);

// Kích thước điểm ảnh của PNG (đọc IHDR)
const pngSize = (f) => { const b = fs.readFileSync(f); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }; };

// Mã QR ra PNG xám 8 bit (dùng bộ sinh QR của prototype, nén bằng zlib có sẵn của Node)
function crc32(buf) {
  let crc = 0xffffffff;
  for (const b of buf) {
    let c = (crc ^ b) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function pngChunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function qrPng(text, scale = 12) {
  const q = qrMatrix(text, 'M');
  const px = (q.size + 8) * scale;
  const raw = Buffer.alloc((px + 1) * px);
  for (let y = 0; y < px; y++) {
    for (let x = 0; x < px; x++) {
      const mx = Math.floor(x / scale) - 4, my = Math.floor(y / scale) - 4;
      const dark = mx >= 0 && my >= 0 && mx < q.size && my < q.size && q.modules[my][mx];
      raw[y * (px + 1) + 1 + x] = dark ? 0 : 255;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(px, 0); ihdr.writeUInt32BE(px, 4); ihdr[8] = 8;
  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), pngChunk('IHDR', ihdr), pngChunk('IDAT', zlib.deflateSync(raw)), pngChunk('IEND', Buffer.alloc(0))]);
  return 'image/png;base64,' + png.toString('base64');
}
const QR = qrPng(DEMO_URL);

// Bảng màu theo nhận diện L&T Express và giao diện prototype
const NAVY = '13213A', RED = 'DC1E28', RED_D = 'B8141D', RED_L = 'FFF1F2';
const ORANGE = 'EA580C', ORANGE_L = 'FFF1E6', BLUE = '2563EB', BLUE_L = 'EFF6FF';
const INK = '1F2937', MUTED = '64748B', LINE = 'E2E8F0', TINT = 'F8FAFC', WHITE = 'FFFFFF', GREEN = '15803D', GREEN_L = 'F0FDF4';
const SLATE = '475569', SLATE_L = 'F1F5F9';
const THEME = { name: 'LT Express', headFontFace: 'Arial', bodyFontFace: 'Calibri',
  colors: { dk1: INK, lt1: WHITE, dk2: NAVY, lt2: TINT, accent1: RED, accent2: ORANGE, accent3: BLUE, accent4: GREEN, accent5: SLATE, accent6: MUTED, hlink: BLUE, folHlink: RED_D } };
const SCOPE = { A: [BLUE, BLUE_L], B: [ORANGE, ORANGE_L], CORE: [SLATE, SLATE_L], 'A×B': [RED, RED_L] };
// Màu bốn tầng ArchiMate (nhạt), khớp màu sơ đồ trong báo cáo
const LAYER = { mot: 'E4E1FF', bus: 'FFFBD1', app: 'D9FBFB', tech: 'E3F2DA' };

const pres = new PptxGenJS();
pres.layout = 'LAYOUT_WIDE'; // 13,333 × 7,5 inch
pres.author = 'Nhóm 19 – IT4350';
pres.title = 'Bảo vệ BTL IT4350 – Chủ đề VI Last-mile, biến thể A + B';
pres.theme = { headFontFace: 'Arial', bodyFontFace: 'Calibri' };

const W = 13.333, M = 0.6, CW = W - 2 * M;

pres.defineSlideMaster({
  title: 'NOI_DUNG',
  background: { color: WHITE },
  objects: [
    { image: { path: IMG.lt, x: W - M - 1.2, y: 6.93, w: 1.2, h: 1.2 * 184 / 740 } },
    { text: { text: 'IT4350 · Nhóm 19 · Kiến trúc điều phối giao hàng chặng cuối', options: { x: 1.15, y: 6.93, w: 7, h: 0.3, fontSize: 10, color: MUTED, margin: 0 } } },
    { placeholder: { options: { name: 'title', type: 'title', x: M, y: 0.48, w: CW, h: 0.78, fontSize: 28, bold: true, color: NAVY, fontFace: 'Arial', valign: 'middle', margin: 0 }, text: '' } },
  ],
  slideNumber: { x: M, y: 6.93, w: 0.5, h: 0.3, fontSize: 10, color: MUTED, margin: 0 },
});
pres.defineSlideMaster({ title: 'NEN_TOI', background: { color: NAVY }, objects: [] });

// Sáu phần của bài; thanh vị trí ở đầu mỗi slide nội dung tô đỏ phần đang nói
const PARTS = ['Đặt vấn đề', 'Giải pháp & thuật toán', 'Kiến trúc', 'Vì sao chọn cách này', 'Kiểm chứng', 'Lộ trình & kết luận'];
const SECTION_OF = ['Mở đầu', ...PARTS];

const T = (s, text, o) => s.addText(text, { isTextBox: true, margin: 0, fontFace: 'Calibri', color: INK, fontSize: 15, valign: 'top', ...o });
const box = (s, o) => s.addShape(pres.shapes.ROUNDED_RECTANGLE, { rectRadius: 0.08, line: { color: LINE, width: 0.75 }, fill: { color: WHITE }, ...o });
const chip = (s, text, x, y, [fg, bg], w = 0.9, h = 0.32, size = 11) => {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: h / 2, fill: { color: bg }, line: { color: fg, width: 0.75 } });
  T(s, text, { x, y, w, h, fontSize: size, bold: true, color: fg, align: 'center', valign: 'middle' });
};
const dot = (s, n, x, y, color = RED, d = 0.46) => {
  s.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color }, line: { color: WHITE, width: 1 } });
  T(s, String(n), { x, y, w: d, h: d, fontSize: d > 0.4 ? 14 : 12, bold: true, color: WHITE, align: 'center', valign: 'middle', fontFace: 'Arial' });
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
const frame = (s, r, color = LINE) => s.addShape(pres.shapes.RECTANGLE, { x: r.x, y: r.y, w: r.w, h: r.h, fill: { type: 'none' }, line: { color, width: 1 } });
// Điểm trên ảnh theo tỉ lệ (0..1) của khung ảnh r
const at = (r, fx, fy) => [r.x + fx * r.w, r.y + fy * r.h];
// Dòng nguồn / tra cứu: chữ nhỏ, ngay trên chân trang; mã của báo cáo chỉ nằm ở đây
const foot = (s, text) => T(s, text, { x: M, y: 6.5, w: CW, h: 0.3, fontSize: 10.5, color: MUTED, italic: true, valign: 'bottom' });
// Ô "Nói đơn giản": giải thích một thuật ngữ ngay tại chỗ
const plain = (s, term, text, x, y, w, h = 0.6) => {
  box(s, { x, y, w, h, fill: { color: BLUE_L }, line: { color: BLUE_L } });
  T(s, [{ text: `Nói đơn giản · ${term}: `, options: { bold: true, color: BLUE } }, { text }], { x: x + 0.2, y, w: w - 0.4, h, fontSize: 14, valign: 'middle' });
};
// Ô của lưu đồ hoặc sơ đồ trạng thái; sub là dòng chữ nhỏ thứ hai
function node(s, text, x, y, w, h, { fill = WHITE, line = 'CBD5E1', color = INK, size = 14, bold = true, diamond = false, sub } = {}) {
  s.addShape(diamond ? pres.shapes.DIAMOND : pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, fill: { color: fill }, line: { color: line, width: 1 }, ...(diamond ? {} : { rectRadius: 0.08 }) });
  const runs = sub ? [{ text, options: { bold, breakLine: true } }, { text: sub, options: { bold: false, fontSize: 11, color: MUTED } }] : [{ text, options: { bold } }];
  T(s, runs, { x: x + (diamond ? w * 0.18 : 0.08), y, w: w - (diamond ? w * 0.36 : 0.16), h, fontSize: size, color, align: 'center', valign: 'middle' });
}
// Mũi tên thẳng (ngang hoặc dọc) từ (x1,y1) tới (x2,y2)
function arrow(s, x1, y1, x2, y2, { color = '94A3B8', head = true, dash = false, width = 1.5 } = {}) {
  s.addShape(pres.shapes.LINE, {
    x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1), flipH: x2 < x1, flipV: y2 < y1,
    line: { color, width, ...(head ? { endArrowType: 'triangle' } : {}), ...(dash ? { dashType: 'dash' } : {}) },
  });
}
// Nhãn nhỏ trên nhánh lưu đồ
const lab = (s, text, x, y, w, o = {}) => T(s, text, { x, y, w, h: 0.28, fontSize: 12, color: MUTED, bold: true, ...o });

const NOTES = [];
let slideNo = 0;
function slide(title, part, { dark = false } = {}) {
  const sec = SECTION_OF[part];
  if (slide.lastSec !== sec) { pres.addSection({ title: sec }); slide.lastSec = sec; }
  const s = pres.addSlide({ masterName: dark ? 'NEN_TOI' : 'NOI_DUNG', sectionTitle: sec });
  slideNo += 1;
  if (!dark) s.addText(title, { placeholder: 'title' });
  if (part > 0 && !dark) {
    const pw = (CW - 5 * 0.08) / 6;
    PARTS.forEach((p, i) => {
      const on = i === part - 1;
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: M + i * (pw + 0.08), y: 0.14, w: pw, h: 0.26, rectRadius: 0.13, fill: { color: on ? RED : SLATE_L }, line: { color: on ? RED : SLATE_L } });
      T(s, `${i + 1} · ${p}`, { x: M + i * (pw + 0.08), y: 0.14, w: pw, h: 0.26, fontSize: 10, bold: on, color: on ? WHITE : MUTED, align: 'center', valign: 'middle' });
    });
  }
  return s;
}
// Ghi chú thuyết trình: người nói + lời nói nguyên văn; đồng thời giữ lại để in bảng kiểm thời lượng
function say(s, who, pace, lines) {
  const text = lines.join(' ');
  s.addNotes(`${who} · ${pace === 'K' ? 'nói kỹ' : 'lướt'}\n\n${text}`);
  NOTES.push({ n: slideNo, who, pace, words: text.split(/\s+/).length });
}

// ================================================================ 1. Bìa
{
  const s = slide('', 0, { dark: true });
  fit(s, IMG.hust, M, 0.55, 0.8, 1.2);
  T(s, 'ĐẠI HỌC BÁCH KHOA HÀ NỘI\nTrường Công nghệ Thông tin và Truyền thông', { x: 1.6, y: 0.7, w: 7, h: 0.9, fontSize: 14, color: 'CBD5E1', fontFace: 'Arial' });
  fit(s, IMG.ltWhite, W - M - 2.6, 0.75, 2.6, 0.8);
  T(s, 'IT4350 · Kiến trúc các hệ thống thông tin và ứng dụng · Chủ đề VI Last-mile · Biến thể A + B', { x: M, y: 2.2, w: CW, h: 0.4, fontSize: 15, color: 'FCA5A5', bold: true });
  T(s, 'Kiến trúc điều phối giao hàng chặng cuối có giới hạn năng lực ca và ngân sách giao lại', { x: M, y: 2.7, w: 11.2, h: 1.6, fontSize: 36, bold: true, color: WHITE, fontFace: 'Arial' });
  T(s, 'Một câu: giao thất bại ăn mất chỗ của ca, nên hai bài toán phải giải cùng nhau.', { x: M, y: 4.45, w: 11.5, h: 0.4, fontSize: 17, color: WHITE, italic: true });
  T(s, 'Tổ chức giả định: L&T Express, một kho ở Đống Đa giao cho Đống Đa, Hai Bà Trưng, Thanh Xuân', { x: M, y: 4.9, w: 11.5, h: 0.4, fontSize: 15, color: 'CBD5E1' });
  T(s, [
    { text: 'Nhóm 19', options: { bold: true, color: WHITE, breakLine: true } },
    { text: 'Nguyễn Quốc Bảo Long · 20230045', options: { breakLine: true } },
    { text: 'Trần Nguyên Thành · 20235224' },
  ], { x: M, y: 5.55, w: 6, h: 1.2, fontSize: 15, color: 'CBD5E1', paraSpaceAfter: 2 });
  T(s, [
    { text: 'Giảng viên: Nguyễn Bình Minh', options: { breakLine: true } },
    { text: 'Mã lớp: 172907 · 12/2026' },
  ], { x: 7.2, y: 5.83, w: W - M - 7.2, h: 0.9, fontSize: 15, color: 'CBD5E1', align: 'right' });
  say(s, 'Long', 'L', [
    "Em chào thầy và các bạn, nhóm 19 gồm em là Long và bạn Thành. Đề tài là giao hàng chặng cuối, làm cùng lúc biến thể A và B. Cả bài chứng minh một câu: giao thất bại ăn mất chỗ của ca, nên hai bài toán phải giải chung.",
  ]);
}

// ================================================================ 2. Mục lục
{
  const s = slide('Nội dung trình bày', 0);
  const items = [
    ['Đặt vấn đề', 'Công ty đang làm thế nào, đề bài giao gì, vì sao hai bài toán là một', 'Bối cảnh, yêu cầu · 10 điểm', 'Slide 3–7'],
    ['Giải pháp & thuật toán', 'Ba thuật toán cốt lõi và chạy thử từng bước trên ví dụ cụ thể', 'Mô hình, nhất quán · 30 điểm', 'Slide 8–14'],
    ['Kiến trúc', 'Hiện trạng → đích (TOGAF), 4 tầng ArchiMate, 2 quy trình BPMN', 'Mô hình, nhất quán · 30 điểm', 'Slide 15–21'],
    ['Vì sao chọn cách này', 'Cách chấm phương án và 4 quyết định kiến trúc', 'Quyết định, đánh đổi · 20 điểm', 'Slide 22–24'],
    ['Kiểm chứng', 'Truy vết yêu cầu, prototype chạy thật, kết quả test, đổi giả định', 'Kiểm chứng, prototype · 15 điểm', 'Slide 25–28'],
    ['Lộ trình & kết luận', 'Triển khai 4 bước, 8 rủi ro, hướng phát triển', 'Lộ trình, rủi ro · 10 điểm', 'Slide 29–32'],
  ];
  items.forEach(([h, b, rub, sl], i) => {
    const x = M + (i % 3) * 4.1, y = 1.5 + Math.floor(i / 3) * 2.5, w = 3.85, h2 = 2.3;
    box(s, { x, y, w, h: h2, fill: { color: TINT } });
    T(s, String(i + 1), { x: x + 0.25, y: y + 0.18, w: 0.7, h: 0.7, fontSize: 36, bold: true, color: RED, fontFace: 'Arial' });
    T(s, h, { x: x + 0.95, y: y + 0.28, w: w - 1.1, h: 0.5, fontSize: 18, bold: true, color: NAVY, fontFace: 'Arial', valign: 'middle' });
    T(s, b, { x: x + 0.25, y: y + 0.95, w: w - 0.5, h: 0.75, fontSize: 14 });
    T(s, `${sl} · ${rub}`, { x: x + 0.25, y: y + 1.8, w: w - 0.5, h: 0.3, fontSize: 11, color: MUTED, bold: true });
  });
  foot(s, 'Cột điểm theo barem của đề (85 điểm nhóm). Mỗi slide có dòng chữ nhỏ ghi nguồn số liệu và chỗ tra trong báo cáo.');
  say(s, 'Long', 'L', [
    "Bài gồm sáu phần, mỗi phần ứng với một mục trong barem. Em trình bày phần một, ba và sáu; bạn Thành trình bày phần hai, bốn và năm.",
  ]);
}

// ================================================================ ① 3. Hiện trạng
{
  const s = slide('Hôm nay L&T Express giao hàng bằng Excel và Zalo', 1);
  const steps = ['Shop gửi lô đơn mỗi sáng và tối', 'Điều phối chia đơn bằng bảng tính Excel', 'Shipper đi giao theo danh sách', 'Báo kết quả, gửi ảnh qua nhóm Zalo'];
  steps.forEach((t, i) => {
    const x = M + i * 3.11;
    node(s, t, x, 1.45, 2.8, 0.95, { fill: SLATE_L, line: SLATE_L, size: 15 });
    dot(s, i + 1, x - 0.12, 1.3, NAVY, 0.4);
    if (i < 3) arrow(s, x + 2.82, 1.92, x + 3.09, 1.92);
  });
  T(s, 'Tổ chức giả định: một kho ở Đống Đa, giao 3 quận đông dân; ngày thường 6.000 đơn, 110 shipper.', { x: M, y: 2.6, w: CW, h: 0.4, fontSize: 15, color: MUTED, italic: true });
  const pains = [
    ['Không biết ca nào đã đầy', 'Chia đơn theo khu vực, không có khái niệm sức chứa của ca. Ca quá tải thì đơn dồn sang hôm sau mà không ai thấy.'],
    ['Giao lại "đến khi được"', 'Shipper giao lại tới 3 lần, không ai đặt giới hạn tiền. Chi phí giao lại vượt kế hoạch.'],
    ['Không trả lời được "đơn tôi đâu?"', 'Kết quả nằm trong tin nhắn Zalo. Đơn đang chờ không có ai chịu trách nhiệm.'],
  ];
  pains.forEach(([h, b], i) => {
    const x = M + i * 4.1, y = 3.2;
    box(s, { x, y, w: 3.85, h: 3.1, fill: { color: RED_L }, line: { color: RED_L } });
    T(s, `Chỗ đau ${i + 1}`, { x: x + 0.3, y: y + 0.2, w: 3.3, h: 0.3, fontSize: 12, bold: true, color: RED_D });
    T(s, h, { x: x + 0.3, y: y + 0.55, w: 3.3, h: 0.8, fontSize: 19, bold: true, color: NAVY, fontFace: 'Arial' });
    T(s, b, { x: x + 0.3, y: y + 1.45, w: 3.3, h: 1.5, fontSize: 15 });
  });
  foot(s, 'Nguồn: docs/assumptions.md mục 1, GD-01, GD-05. Tra cứu: hiện trạng PL-0 (Hình 5.2), động lực DRV-01..03.');
  say(s, 'Long', 'K', [
    "L&T Express là công ty giả định, một kho ở Đống Đa, khoảng sáu nghìn đơn mỗi ngày. Hàng trên là cách giao hiện nay: chia đơn bằng Excel, báo kết quả qua Zalo. Hàng dưới là ba chỗ đau: không biết ca nào đã đầy, giao lại không có trần tiền, và đơn đang chờ không ai chịu trách nhiệm. Đây là ba thứ kiến trúc phải sửa.",
  ]);
}

// ================================================================ ① 4. Đề bài
{
  const s = slide('Đề bài giao hai bài toán cùng lúc', 1);
  const card = (x, scope, tag, head, lines, q) => {
    box(s, { x, y: 1.45, w: 5.96, h: 3.95, fill: { color: SCOPE[scope][1] }, line: { color: SCOPE[scope][1] } });
    chip(s, tag, x + 0.3, 1.7, SCOPE[scope], 1.3);
    T(s, head, { x: x + 1.8, y: 1.66, w: 3.9, h: 0.42, fontSize: 21, bold: true, color: NAVY, fontFace: 'Arial', valign: 'middle' });
    T(s, lines.map((t, i) => ({ text: t, options: { bullet: true, breakLine: i < lines.length - 1 } })), { x: x + 0.3, y: 2.35, w: 5.36, h: 1.75, fontSize: 16, paraSpaceAfter: 6 });
    T(s, q, { x: x + 0.3, y: 4.2, w: 5.36, h: 1.0, fontSize: 16, bold: true, color: SCOPE[scope][0] });
  };
  card(M, 'A', 'Biến thể A', 'Ca giao có giới hạn', [
    'Mỗi shipper giao được 30 điểm dừng một ca, làm 2 ca một ngày.',
    'Ngày cao điểm đơn tăng 40%: 8.400 đơn, mà tối đa chỉ có 140 shipper.',
  ], 'Câu hỏi: xếp đơn thế nào để không ca nào nhận quá sức?');
  card(M + 6.17, 'B', 'Biến thể B', 'Giao thất bại tốn tiền', [
    '12% đơn giao lần đầu không thành: khách vắng, sai địa chỉ, từ chối nhận.',
    'Mỗi lần đi giao tốn 18.000đ; giao lại tối đa 36.000đ một đơn.',
  ], 'Câu hỏi: giao lại thế nào để không vượt trần mà vẫn giao được nhiều nhất?');
  plain(s, 'điểm dừng và ca', 'một lần shipper ghé một địa chỉ là một điểm dừng. Ca Sáng 8–12 giờ, Chiều 13–17 giờ, Tối 18–21 giờ.', M, 5.6, CW, 0.65);
  foot(s, 'Nguồn: giả định GD-02…GD-06, GD-09, GD-10 (Bảng 3.1). Tra cứu: ràng buộc CON-01 (sức chứa ca), CON-02 (trần 36.000đ).');
  say(s, 'Long', 'K', [
    "Đề giao hai bài toán. Bài A: mỗi shipper chỉ giao được ba mươi điểm dừng một ca, ngày cao điểm đơn tăng bốn mươi phần trăm. Bài B: mười hai phần trăm đơn giao lần đầu thất bại, mỗi lần đi giao tốn mười tám nghìn, trần giao lại ba mươi sáu nghìn một đơn. Ô xanh giải thích điểm dừng và ba ca.",
  ]);
}

// ================================================================ ① 5. Hai bài toán là một
{
  const s = slide('Hai bài toán thực ra là một: phần thiếu chỗ chính là giao lại', 1);
  const steps = [
    ['8.400', 'đơn mới mỗi ngày cao điểm'],
    ['1.008', 'giao lần đầu thất bại (12%)'],
    ['857', 'được giao lại: khách vắng, sai địa chỉ (85%)'],
    ['1.500', 'lượt giao lại mỗi ngày: mỗi lần lại hỏng 50%, tới 3 lần'],
  ];
  steps.forEach(([n, l], i) => {
    const x = M + i * 3.11, last = i === 3;
    box(s, { x, y: 1.45, w: 2.8, h: 1.65, fill: { color: last ? RED_L : TINT }, line: { color: last ? RED : LINE, width: last ? 1.5 : 0.75 } });
    T(s, n, { x: x + 0.2, y: 1.55, w: 2.4, h: 0.65, fontSize: 32, bold: true, color: last ? RED : NAVY, fontFace: 'Arial' });
    T(s, l, { x: x + 0.2, y: 2.22, w: 2.45, h: 0.8, fontSize: 14 });
    if (i < 3) arrow(s, x + 2.82, 2.27, x + 3.09, 2.27, { color: MUTED });
  });
  // Thanh so sánh sức chứa và nhu cầu (tỉ lệ 1 inch = 1.000 điểm dừng)
  const X0 = 2.85, K = 9.85 / 9900;
  T(s, 'Sức chứa', { x: M, y: 3.5, w: 2.1, h: 0.5, fontSize: 15, bold: true, valign: 'middle' });
  s.addShape(pres.shapes.RECTANGLE, { x: X0, y: 3.5, w: 8400 * K, h: 0.5, fill: { color: SLATE }, line: { color: SLATE } });
  T(s, '140 shipper × 2 ca × 30 = 8.400 chỗ', { x: X0 + 0.15, y: 3.5, w: 6, h: 0.5, fontSize: 14, bold: true, color: WHITE, valign: 'middle' });
  T(s, 'Nhu cầu', { x: M, y: 4.2, w: 2.1, h: 0.5, fontSize: 15, bold: true, valign: 'middle' });
  s.addShape(pres.shapes.RECTANGLE, { x: X0, y: 4.2, w: 8400 * K, h: 0.5, fill: { color: BLUE }, line: { color: BLUE } });
  T(s, 'Đơn mới 8.400', { x: X0 + 0.15, y: 4.2, w: 4, h: 0.5, fontSize: 14, bold: true, color: WHITE, valign: 'middle' });
  s.addShape(pres.shapes.RECTANGLE, { x: X0 + 8400 * K, y: 4.2, w: 1500 * K, h: 0.5, fill: { color: RED }, line: { color: RED } });
  T(s, 'Giao lại 1.500', { x: X0 + 8400 * K, y: 4.2, w: 1500 * K, h: 0.5, fontSize: 13, bold: true, color: WHITE, align: 'center', valign: 'middle' });
  T(s, '↑ vượt sức chứa đúng 1.500', { x: X0 + 8400 * K - 1.0, y: 4.75, w: 2.5, h: 0.3, fontSize: 12, bold: true, color: RED, align: 'right' });
  box(s, { x: M, y: 5.2, w: CW, h: 1.1, fill: { color: NAVY }, line: { color: NAVY } });
  T(s, [
    { text: 'Ngày cao điểm, sức chứa vừa đủ cho đơn mới, nên toàn bộ 1.500 lượt giao lại là phần thiếu. ', options: { color: WHITE } },
    { text: 'Giảm giao thất bại (B) chính là trả lại chỗ cho ca (A).', options: { color: 'FCA5A5', bold: true } },
  ], { x: M + 0.3, y: 5.2, w: CW - 0.6, h: 1.1, fontSize: 18, valign: 'middle' });
  foot(s, 'Nguồn: mô hình ở Bảng 3.2 (docs/assumptions.md mục 3): 1.500 ≈ 857 × (1 + 0,5 + 0,25). Số liệu mô phỏng, không phải số đo. Tra cứu: AST-01.');
  say(s, 'Long', 'K', [
    "Đây là phát hiện chính của nhóm. Đi theo bốn ô: tám nghìn bốn trăm đơn, một nghìn không trăm linh tám đơn thất bại lần đầu, tám trăm năm mươi bảy đơn được giao lại, cộng các lần giao lại thành khoảng một nghìn năm trăm lượt mỗi ngày. Hai thanh bên dưới cho thấy sức chứa vừa đủ cho đơn mới, nên toàn bộ phần giao lại là phần thiếu. Giảm giao thất bại chính là trả chỗ cho ca.",
  ]);
}

// ================================================================ ① 6. Ca Tối
{
  const s = slide('Điểm nóng nằm ở ca Tối', 1);
  T(s, '128%', { x: M, y: 1.45, w: 3.6, h: 1.1, fontSize: 64, bold: true, color: ORANGE, fontFace: 'Arial' });
  T(s, 'nhu cầu so với sức chứa của ca Tối, ngày cao điểm, cách làm hiện nay', { x: M, y: 2.6, w: 3.4, h: 0.9, fontSize: 15 });
  const X0 = 4.6, K = 8.0 / 2310;
  s.addShape(pres.shapes.RECTANGLE, { x: X0, y: 1.75, w: 1260 * K, h: 0.8, fill: { color: BLUE }, line: { color: BLUE } });
  T(s, 'Đơn mới muốn Tối: 1.260', { x: X0, y: 1.75, w: 1260 * K, h: 0.8, fontSize: 14, bold: true, color: WHITE, align: 'center', valign: 'middle' });
  s.addShape(pres.shapes.RECTANGLE, { x: X0 + 1260 * K, y: 1.75, w: 1050 * K, h: 0.8, fill: { color: ORANGE }, line: { color: ORANGE } });
  T(s, 'Khách hẹn lại muốn Tối: 1.050', { x: X0 + 1260 * K + 0.15, y: 1.75, w: 1050 * K - 0.3, h: 0.8, fontSize: 14, bold: true, color: WHITE, align: 'center', valign: 'middle' });
  const xc = X0 + 1800 * K;
  arrow(s, xc, 1.45, xc, 1.75, { color: RED, head: false, dash: true, width: 2.25 });
  arrow(s, xc, 2.55, xc, 2.88, { color: RED, head: false, dash: true, width: 2.25 });
  T(s, 'Sức chứa ca Tối 1.800', { x: xc - 2.2, y: 2.9, w: 2.2, h: 0.3, fontSize: 13, bold: true, color: RED, align: 'right' });
  T(s, 'vượt 510', { x: xc + 0.1, y: 2.9, w: 1.5, h: 0.3, fontSize: 13, bold: true, color: RED });
  T(s, 'Vì sao ca Tối?', { x: 4.6, y: 3.45, w: 8, h: 0.4, fontSize: 18, bold: true, color: NAVY, fontFace: 'Arial' });
  const why = [
    'Ca Tối ít người nhận nhất: 60 shipper, so với 110 ở ca Sáng và ca Chiều.',
    'Khách đã vắng nhà ban ngày thì hẹn lại buổi tối: 70% đơn hẹn lại chọn Tối.',
    '15% đơn mới vốn đã xin giao buổi tối, cho người đi làm.',
  ];
  why.forEach((t, i) => {
    const y = 4.0 + i * 0.78;
    dot(s, i + 1, 4.6, y, ORANGE, 0.42);
    T(s, t, { x: 5.2, y: y + 0.02, w: 7.5, h: 0.6, fontSize: 16 });
  });
  T(s, 'Va chạm A×B không xảy ra đều cả ngày: nó dồn vào một ca.', { x: M, y: 4.0, w: 3.6, h: 1.5, fontSize: 16, bold: true, color: RED_D });
  foot(s, 'Nguồn: Bảng 3.3 (docs/assumptions.md mục 3b), giả định GD-21, GD-22, GD-23. 2.310 / 1.800 ≈ 128%. Tra cứu: AST-02.');
  say(s, 'Long', 'K', [
    "Giao lại không chia đều cho các ca. Ca Tối ngày cao điểm có một nghìn tám trăm chỗ, nhưng nhu cầu là hai nghìn ba trăm mười, tức một trăm hai mươi tám phần trăm. Lý do ở bên phải: ca Tối ít shipper nhất, và khách đã vắng ban ngày thì hẹn lại buổi tối. Thuật toán một sẽ xử lý đúng điểm này.",
  ]);
}

// ================================================================ ① 7. Bốn yêu cầu
{
  const s = slide('Hệ thống phải bảo đảm 4 điều', 1);
  T(s, '8 nhóm người liên quan:', { x: M, y: 1.4, w: 2.15, h: 0.32, fontSize: 13, bold: true, color: MUTED, valign: 'middle' });
  ['Khách nhận', 'Shop', 'Điều phối', 'Shipper', 'Thủ kho', 'CSKH', 'Quản lý', 'Ban giám đốc'].forEach((t, i) => chip(s, t, 2.75 + i * 1.25, 1.4, [SLATE, SLATE_L], 1.18, 0.32, 11));
  const R = [
    ['A', 'Không nhận quá sức', 'Số đơn xếp vào một ca không bao giờ vượt sức chứa, kể cả khi nhiều người cùng xếp một lúc.', 'R1 · kiểm bằng kịch bản S2, S4a, S4c, S5'],
    ['B', 'Giao lại trong hạn mức tiền', 'Tối đa 2 lần giao lại, L&T chịu chi phí. Hết ngân sách thì quản lý quyết trong 4 giờ, không quyết thì hoàn hàng.', 'R2 · kiểm bằng kịch bản S3, S4b, S6'],
    ['CORE', 'Giao xong phải có bằng chứng', 'Giao xong cần mã OTP khách đọc hoặc ảnh kiện tại cửa; hoàn về kho cần biên nhận của thủ kho.', 'R3 · kiểm bằng kịch bản S1, S6'],
    ['A×B', 'Đơn chờ luôn có người lo', 'Đơn tràn ca, chờ khách hẹn, chờ quản lý: lúc nào cũng có người giữ và có hạn xử lý.', 'R4 · kiểm bằng kịch bản S2, S3, S5, S6'],
  ];
  R.forEach(([scope, head, body, ft], i) => {
    const x = M + (i % 2) * 6.17, y = 2.0 + Math.floor(i / 2) * 2.2, w = 5.95, h = 2.0;
    box(s, { x, y, w, h, fill: { color: SCOPE[scope][1] }, line: { color: SCOPE[scope][1] } });
    dot(s, i + 1, x + 0.25, y + 0.25, SCOPE[scope][0]);
    T(s, head, { x: x + 0.9, y: y + 0.25, w: 4.0, h: 0.46, fontSize: 18, bold: true, color: NAVY, fontFace: 'Arial', valign: 'middle' });
    chip(s, scope, x + w - 0.95, y + 0.32, SCOPE[scope], 0.75, 0.3, 10);
    T(s, body, { x: x + 0.3, y: y + 0.85, w: w - 0.6, h: 0.75, fontSize: 15 });
    T(s, ft, { x: x + 0.3, y: y + 1.62, w: w - 0.6, h: 0.3, fontSize: 11, color: MUTED });
  });
  foot(s, 'Nguồn: docs/requirements.md (SH-01..08, R1–R4), Bảng 3.4 và 3.5. Mỗi yêu cầu có chỉ tiêu đo được ở Bảng 4.1.');
  say(s, 'Long', 'K', [
    "Từ đó nhóm rút ra bốn điều hệ thống phải bảo đảm. Một, không ca nào nhận quá sức. Hai, chỉ giao lại khi còn ngân sách. Ba, giao xong phải có bằng chứng. Bốn, đơn nào đang chờ cũng có người giữ và có hạn. Dòng chữ nhỏ là kịch bản dùng để kiểm từng điều. Em xin mời bạn Thành trình bày giải pháp.",
  ]);
}

// ================================================================ ② 8. Ý tưởng chính
{
  const s = slide('Ý tưởng chính: mọi đơn đi qua một cửa giữ chỗ', 2);
  const cx = 4.45, cw = 4.43;
  box(s, { x: cx, y: 1.45, w: cw, h: 4.25, fill: { color: NAVY }, line: { color: NAVY } });
  T(s, 'Hệ thống điều phối L&T Express', { x: cx + 0.25, y: 1.55, w: cw - 0.5, h: 0.45, fontSize: 16, bold: true, color: WHITE, align: 'center', valign: 'middle' });
  [['1', 'Sổ ca: giữ chỗ cho từng ca'], ['2', 'Luật ngân sách: giao lại hay hoàn'], ['3', 'Đồng hồ hạn: không đơn nào bị quên']].forEach(([n, t], i) => {
    const y = 2.15 + i * 1.12;
    box(s, { x: cx + 0.3, y, w: cw - 0.6, h: 0.9, fill: { color: i === 0 ? RED : '1E2F4F' }, line: { color: i === 0 ? RED : '1E2F4F' } });
    T(s, [{ text: `Thuật toán ${n}`, options: { fontSize: 11, color: 'CBD5E1', breakLine: true } }, { text: t, options: { bold: true } }], { x: cx + 0.5, y, w: cw - 1.0, h: 0.9, fontSize: 16, color: WHITE, valign: 'middle' });
  });
  const roles = [
    ['Điều phối', 'xếp đơn vào ca, lo hàng chờ'], ['Shipper', 'nhận hàng, giao, ghi kết quả và bằng chứng'], ['Khách nhận', 'bấm link, tự chọn ca giao lại'],
    ['CSKH', 'gọi khách không phản hồi sau 24 giờ'], ['Quản lý', 'duyệt ngoại lệ, chỉnh tham số, xem KPI'], ['Thủ kho', 'nhận hàng hoàn, ký biên nhận'],
  ];
  roles.forEach(([h, b], i) => {
    const left = i < 3, x = left ? M : 9.33, y = 1.5 + (i % 3) * 1.42, w = 3.4;
    box(s, { x, y, w, h: 1.15, fill: { color: TINT } });
    T(s, [{ text: h, options: { bold: true, fontSize: 17, color: NAVY, breakLine: true } }, { text: b, options: { fontSize: 14 } }], { x: x + 0.25, y, w: w - 0.5, h: 1.15, valign: 'middle' });
    if (left) arrow(s, x + w, y + 0.58, cx, y + 0.58, { head: true });
    else arrow(s, x, y + 0.58, cx + cw, y + 0.58, { head: true });
  });
  box(s, { x: M, y: 5.88, w: CW, h: 0.5, fill: { color: RED_L }, line: { color: RED_L } });
  T(s, 'Không có đường vòng: đơn mới, đơn giao lại, đơn đổi hàng đều phải giữ chỗ qua cùng một cửa.', { x: M + 0.3, y: 5.88, w: CW - 0.6, h: 0.5, fontSize: 16, bold: true, color: RED_D, valign: 'middle' });
  foot(s, 'Tra cứu: nguyên tắc PRI-01 (kiểm ràng buộc tại một điểm), 7 thành phần AC-01..07 ở Hình 5.5.');
  say(s, 'Thành', 'K', [
    "Ý tưởng chính chỉ một câu: mọi đơn đi qua một cửa giữ chỗ. Hai bên là sáu vai trò dùng chung hệ thống, ở giữa là ba thuật toán: sổ ca, luật ngân sách và đồng hồ hạn. Dòng đỏ là điểm mấu chốt: đơn giao lại cũng phải xin chỗ như đơn mới, không có đường vòng.",
  ]);
}

// ================================================================ ② 9. Thuật toán 1
{
  const s = slide('Thuật toán 1 · Sổ ca: mỗi ca chỉ nhận đủ số đơn giao kịp', 2);
  T(s, 'Ví dụ: ca Tối trong bản demo có 4 chỗ, giữ 25% = 1 chỗ cho khách hẹn lại', { x: M, y: 1.4, w: 5.9, h: 0.55, fontSize: 14, bold: true, color: NAVY });
  for (let i = 0; i < 4; i++) {
    const held = i === 3;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: M + i * 1.45, y: 2.0, w: 1.3, h: 0.85, rectRadius: 0.06, fill: { color: held ? ORANGE_L : BLUE_L }, line: { color: held ? ORANGE : BLUE, width: 1.25, ...(held ? { dashType: 'dash' } : {}) } });
    T(s, held ? 'giữ cho\nhẹn lại' : `chỗ ${i + 1}\nđơn mới`, { x: M + i * 1.45, y: 2.0, w: 1.3, h: 0.85, fontSize: 13, bold: true, color: held ? ORANGE : BLUE, align: 'center', valign: 'middle' });
  }
  box(s, { x: M, y: 3.1, w: 5.9, h: 1.95, fill: { color: '0F172A' }, line: { color: '0F172A' } });
  T(s, [
    { text: 'giữ_chỗ(ca, loại_đơn):', options: { color: 'FCA5A5', breakLine: true } },
    { text: '  nếu đã_đặt ≥ sức_chứa', options: { breakLine: true } },
    { text: '      → vào hàng chờ', options: { color: '93C5FD', breakLine: true } },
    { text: '  nếu đơn mới và đã_đặt_mới ≥ sức_chứa − giữ', options: { breakLine: true } },
    { text: '      → vào hàng chờ', options: { color: '93C5FD', breakLine: true } },
    { text: '  còn lại: đã_đặt + 1 → xếp vào ca', options: { color: '86EFAC' } },
  ], { x: M + 0.25, y: 3.18, w: 5.5, h: 1.8, fontSize: 13, color: 'E2E8F0', fontFace: 'Courier New', valign: 'middle' });
  plain(s, 'giống đặt bàn nhà hàng', 'có bàn giữ riêng cho khách hẹn lại, khách mới không được ngồi bàn giữ.', M, 5.25, 5.9, 0.95);
  // Lưu đồ bên phải
  const c = 9.0;
  node(s, 'Đơn cần xếp vào một ca', c - 1.5, 1.45, 3.0, 0.55, { fill: SLATE_L, line: SLATE_L });
  arrow(s, c, 2.0, c, 2.2);
  node(s, 'Ca còn chỗ trống?', c - 1.6, 2.2, 3.2, 1.0, { diamond: true, fill: WHITE, size: 14 });
  arrow(s, c, 3.2, c, 3.5); lab(s, 'Còn', c + 0.1, 3.2, 0.8);
  node(s, 'Đơn mới mà chỉ còn chỗ giữ?', c - 1.6, 3.5, 3.2, 1.0, { diamond: true, fill: WHITE, size: 13 });
  arrow(s, c, 4.5, c, 4.85); lab(s, 'Không', c + 0.1, 4.52, 0.9);
  node(s, 'Xếp vào ca, cộng 1 chỗ đã đặt', c - 1.5, 4.85, 3.0, 0.7, { fill: GREEN_L, line: GREEN, color: GREEN });
  const qx = 11.05;
  node(s, 'Vào hàng chờ: Điều phối giữ, hạn tới đầu ca kế', qx, 2.2, 1.68, 2.3, { fill: ORANGE_L, line: ORANGE, color: ORANGE, size: 14 });
  arrow(s, c + 1.6, 2.7, qx, 2.7); lab(s, 'Hết', c + 1.68, 2.74, 0.6);
  arrow(s, c + 1.6, 4.0, qx, 4.0); lab(s, 'Đúng', c + 1.62, 4.04, 0.6, { fontSize: 11 });
  T(s, 'Kiểm và cộng trong cùng một lệnh của CSDL, nên hai người bấm cùng lúc cũng không vượt.', { x: 7.3, y: 5.7, w: 5.43, h: 0.65, fontSize: 14, italic: true, color: INK });
  foot(s, 'Nguồn: prototype/domain/capacityLedger.js (hàm tryReserve), tham số giữ chỗ ca Tối 0,25. Tra cứu: R1, ADR-001, AS-01, DO-LEDGER.');
  say(s, 'Thành', 'K', [
    "Thuật toán một là sổ ca, giống sổ đặt bàn nhà hàng. Ca Tối trong demo có bốn chỗ, một chỗ giữ riêng cho khách hẹn lại. Lưu đồ chỉ có hai câu hỏi: ca còn chỗ không, và nếu là đơn mới thì chỗ còn lại có phải chỗ giữ không. Kiểm và cộng nằm trong cùng một lệnh cơ sở dữ liệu, nên hai người bấm cùng lúc cũng không vượt.",
  ]);
}

// ================================================================ ② 10. Thuật toán 1 chạy thử
{
  const s = slide('Thuật toán 1 chạy thử: ca Tối 16/12 có 4 chỗ', 2);
  const legend = [['đơn mới', BLUE, BLUE], ['khách hẹn lại', ORANGE, ORANGE], ['chỗ trống', WHITE, 'CBD5E1'], ['chỗ giữ, đang trống', ORANGE_L, ORANGE]];
  legend.forEach(([t, f, l], i) => {
    const x = [6.4, 7.6, 9.1, 10.4][i];
    s.addShape(pres.shapes.RECTANGLE, { x, y: 1.42, w: 0.22, h: 0.22, fill: { color: f }, line: { color: l, width: 1, ...(i === 3 ? { dashType: 'dash' } : {}) } });
    T(s, t, { x: x + 0.28, y: 1.38, w: 2.0, h: 0.3, fontSize: 11, color: MUTED });
  });
  const rows = [
    ['Đơn mới Khách 01 xin chỗ → còn chỗ cho đơn mới → xếp vào', 'NEEH', '1/4'],
    ['Đơn mới Khách 02 → xếp vào', 'NNEH', '2/4'],
    ['Đơn mới Khách 03 → xếp vào', 'NNNH', '3/4 · phần đơn mới đã đầy'],
    ['Đơn mới Khách 04 → vào hàng chờ, dù ca còn 1 chỗ: chỗ đó giữ cho khách hẹn lại', 'NNNH', 'Khách 04 chờ'],
    ['Khách 12 (vắng nhà sáng 15/12, hẹn lại buổi tối) → vào chỗ giữ', 'NNNR', '4/4 · đầy, không vượt'],
  ];
  rows.forEach(([t, st, res], i) => {
    const y = 1.8 + i * 0.8;
    dot(s, i + 1, M, y + 0.12, i === 3 ? ORANGE : i === 4 ? GREEN : NAVY, 0.44);
    T(s, t, { x: 1.2, y, w: 5.7, h: 0.7, fontSize: 15, valign: 'middle', bold: i >= 3 });
    [...st].forEach((k, j) => {
      const fill = { N: BLUE, R: ORANGE, E: WHITE, H: ORANGE_L }[k];
      const line = { N: BLUE, R: ORANGE, E: 'CBD5E1', H: ORANGE }[k];
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 7.0 + j * 0.62, y: y + 0.1, w: 0.52, h: 0.52, rectRadius: 0.05, fill: { color: fill }, line: { color: line, width: 1, ...(k === 'H' ? { dashType: 'dash' } : {}) } });
    });
    T(s, res, { x: 9.6, y, w: 3.13, h: 0.7, fontSize: 14, bold: true, color: i === 3 ? ORANGE : i === 4 ? GREEN : INK, valign: 'middle' });
  });
  box(s, { x: M, y: 5.85, w: CW, h: 0.55, fill: { color: TINT } });
  T(s, 'Nếu không giữ chỗ (tỷ lệ 0): Khách 04 lấy chỗ cuối, Khách 12 bị dời sang ca Chiều, đúng giờ khách lại vắng nhà.', { x: M + 0.3, y: 5.85, w: CW - 0.6, h: 0.55, fontSize: 15, valign: 'middle' });
  foot(s, 'Nguồn: kịch bản S5 (và S4c cho tỷ lệ 0) trong prototype/public/scenarios.js; chạy được bằng nút "Kịch bản mẫu". Kết quả ở Bảng 8.2.');
  say(s, 'Thành', 'K', [
    "Đây là năm bước của kịch bản S5. Ba đơn mới lần lượt vào. Đơn mới thứ tư vào hàng chờ, dù ca còn một ô, vì ô đó là chỗ giữ. Khách 12 hẹn lại buổi tối thì vào được chỗ giữ, ca đầy bốn trên bốn. Nếu không giữ chỗ, Khách 12 bị đẩy sang ca chiều, đúng giờ khách lại vắng.",
  ]);
}

// ================================================================ ② 11. Thuật toán 2
{
  const s = slide('Thuật toán 2 · Giao thất bại: xét số tiền còn lại', 2);
  box(s, { x: M, y: 1.45, w: 5.3, h: 2.3, fill: { color: '0F172A' }, line: { color: '0F172A' } });
  T(s, [
    { text: 'khi giao_thất_bại(đơn, lý_do, bằng_chứng):', options: { color: 'FCA5A5', breakLine: true } },
    { text: '  nếu thiếu vị trí ≤ 300 m, cuộc gọi → từ chối', options: { color: 'CBD5E1', breakLine: true } },
    { text: '  nếu lý_do = khách từ chối nhận', options: { breakLine: true } },
    { text: '      → hoàn hàng', options: { color: '93C5FD', breakLine: true } },
    { text: '  còn_lại = 36.000 − đã_tiêu', options: { breakLine: true } },
    { text: '  nếu còn_lại ≥ 18.000', options: { breakLine: true } },
    { text: '      → gửi link hẹn lại', options: { color: '86EFAC', breakLine: true } },
    { text: '  ngược lại → chờ quản lý (4 giờ)', options: { color: 'FDBA74' } },
  ], { x: M + 0.25, y: 1.52, w: 4.9, h: 2.16, fontSize: 12, color: 'E2E8F0', fontFace: 'Courier New', valign: 'middle' });
  T(s, 'Lần giao đầu không tính; mỗi lần giao lại trừ 18.000đ. Đây là chi phí L&T tự chịu: cước shop đã gồm 2 lần giao lại.', { x: M, y: 3.85, w: 5.3, h: 0.75, fontSize: 14 });
  plain(s, 'vé giao lại', 'mỗi đơn có 2 "vé"; shipper không có tiền công theo lượt giao lại. Hết vé: chỉ khi shop yêu cầu và chịu phí, quản lý mới duyệt thêm; không thì hoàn, shop trả phí hoàn.', M, 4.7, 5.3, 1.1);
  // Lưu đồ
  const c = 7.85, rx = 10.25, rw = 2.48;
  node(s, 'Shipper báo không thành: lý do + vị trí, cuộc gọi', c - 1.65, 1.4, 3.3, 0.62, { fill: SLATE_L, line: SLATE_L, size: 13 });
  arrow(s, c, 2.02, c, 2.2);
  node(s, 'Khách từ chối nhận?', c - 1.7, 2.2, 3.4, 0.95, { diamond: true, size: 14 });
  node(s, 'Hoàn hàng về kho, có biên nhận', rx, 2.25, rw, 0.85, { fill: SLATE_L, line: SLATE, size: 14 });
  arrow(s, c + 1.7, 2.68, rx, 2.68); lab(s, 'Có', c + 1.75, 2.36, 0.5);
  arrow(s, c, 3.15, c, 3.5); lab(s, 'Không (vắng, sai địa chỉ)', c + 0.1, 3.17, 2.6);
  node(s, 'Còn đủ tiền cho 1 lần nữa?', c - 1.7, 3.5, 3.4, 0.95, { diamond: true, size: 13 });
  node(s, 'Gửi link: khách tự chọn ca → sổ ca (sai địa chỉ: CSKH đặt hộ)', rx, 3.55, rw, 0.85, { fill: GREEN_L, line: GREEN, color: GREEN, size: 12 });
  arrow(s, c + 1.7, 3.98, rx, 3.98); lab(s, 'Còn', c + 1.75, 3.66, 0.6);
  arrow(s, c, 4.45, c, 4.8); lab(s, 'Hết', c + 0.1, 4.47, 0.6);
  node(s, 'Shop yêu cầu thêm: quản lý duyệt 1 lần, hạn 4 giờ', c - 1.65, 4.8, 3.3, 0.8, { fill: ORANGE_L, line: ORANGE, color: ORANGE, size: 13 });
  node(s, 'Duyệt → gửi link (phí shop). Không duyệt, quá 4 giờ → hoàn', rx, 4.75, rw, 0.9, { fill: WHITE, size: 12 });
  arrow(s, c + 1.65, 5.2, rx, 5.2);
  T(s, 'Quyết định chạy ngay lúc shipper bấm; tin nhắn gửi sau, nên mạng SMS chậm cũng không bắt shipper chờ.', { x: 6.2, y: 5.8, w: 6.53, h: 0.6, fontSize: 14, italic: true });
  foot(s, 'Nguồn: prototype/domain/retryPolicy.js, giả định GD-09, GD-10, GD-19, GD-25, GD-26. Tra cứu: R2, ADR-002, bước T-03.1 và G-03.5 của BPMN-03, DO-BUDGET.');
  say(s, 'Thành', 'K', [
    "Thuật toán hai trả lời: giao thất bại thì làm gì. Mỗi đơn có hai vé giao lại, cước shop đã gồm nên công ty chịu; shipper không được trả thêm, và báo thất bại phải kèm vị trí, cuộc gọi. Khách từ chối thì hoàn luôn. Khách vắng hay sai địa chỉ thì xét còn tiền không: còn thì gửi link cho khách tự chọn ca, lựa chọn đó lại qua sổ ca; hết thì chỉ khi shop yêu cầu, quản lý mới duyệt trong bốn giờ. Nhóm tính theo tiền vì đề cho trần bằng tiền.",
  ]);
}

// ================================================================ ② 12. Thuật toán 2 chạy thử
{
  const s = slide('Thuật toán 2 chạy thử: Khách 07 vắng nhà 3 lần trong một ngày', 2);
  const cards = [
    ['08:00 · ca Sáng', 'Lần 1: khách vắng', 'Lần đầu chưa trừ tiền', 36000, 'Còn đủ → gửi link. Khách chọn ca Chiều.', GREEN],
    ['13:00 · ca Chiều', 'Lần 2: vắng', 'Trừ 18.000đ', 18000, 'Còn đủ → gửi link. Khách chọn ca Tối.', GREEN],
    ['18:00 · ca Tối', 'Lần 3: vắng', 'Trừ 18.000đ', 0, 'Hết tiền → chờ Quản lý, hạn 22:00.', ORANGE],
    ['Trước 22:00', 'Quản lý không duyệt', '', null, 'Hoàn hàng về kho, thủ kho ký biên nhận.', SLATE],
  ];
  cards.forEach(([time, head, cost, left, out, color], i) => {
    const x = M + i * 3.1, w = 2.85, y = 1.45;
    box(s, { x, y, w, h: 3.55, fill: { color: TINT } });
    T(s, time, { x: x + 0.2, y: y + 0.15, w: w - 0.4, h: 0.35, fontSize: 13, bold: true, color: MUTED });
    T(s, head, { x: x + 0.2, y: y + 0.5, w: w - 0.4, h: 0.45, fontSize: 18, bold: true, color: NAVY, fontFace: 'Arial' });
    if (cost) T(s, cost, { x: x + 0.2, y: y + 0.98, w: w - 0.4, h: 0.32, fontSize: 14, color: MUTED });
    if (left !== null) {
      s.addShape(pres.shapes.RECTANGLE, { x: x + 0.2, y: y + 1.45, w: w - 0.4, h: 0.28, fill: { color: 'E2E8F0' }, line: { color: 'E2E8F0' } });
      if (left > 0) s.addShape(pres.shapes.RECTANGLE, { x: x + 0.2, y: y + 1.45, w: (w - 0.4) * left / 36000, h: 0.28, fill: { color: ORANGE }, line: { color: ORANGE } });
      T(s, `Còn ${left.toLocaleString('vi-VN')}đ / 36.000đ`, { x: x + 0.2, y: y + 1.78, w: w - 0.4, h: 0.32, fontSize: 13, bold: true, color: left ? INK : RED });
    }
    box(s, { x: x + 0.2, y: y + 2.3, w: w - 0.4, h: 1.05, fill: { color: WHITE }, line: { color } });
    T(s, out, { x: x + 0.3, y: y + 2.3, w: w - 0.6, h: 1.05, fontSize: 14, bold: true, color, valign: 'middle' });
    if (i < 3) arrow(s, x + w + 0.02, y + 1.6, x + 3.08, y + 1.6, { color: MUTED });
  });
  box(s, { x: M, y: 5.2, w: CW, h: 1.1, fill: { color: RED_L }, line: { color: RED_L } });
  T(s, [
    { text: 'Tổng tiền giao lại 36.000đ: đúng trần, không vượt. ', options: { bold: true, color: RED_D } },
    { text: 'Ở lần 2, cổng SMS giả lập bị tắt: lệnh của shipper vẫn chạy, tin nhắn nằm chờ trong hộp gửi và được gửi bù khi có mạng lại, không gửi trùng.' },
  ], { x: M + 0.3, y: 5.2, w: CW - 0.6, h: 1.1, fontSize: 15, valign: 'middle' });
  foot(s, 'Nguồn: kịch bản S3 trong prototype/public/scenarios.js (Bảng 8.2). Tra cứu: R2, R4, ADR-003 (hộp gửi outbox).');
  say(s, 'Thành', 'K', [
    "Kịch bản S3: Khách 07 vắng cả ba lần. Thanh cam là tiền còn lại. Lần một chưa trừ, lần hai còn mười tám nghìn, lần ba hết tiền nên chuyển quản lý, hạn mười giờ tối, rồi hoàn về kho. Tổng chi đúng bằng trần. Ở lần hai, nhóm tắt cổng SMS: shipper vẫn bấm được, tin nhắn được gửi bù sau, không trùng.",
  ]);
}

// ================================================================ ② 13. Thuật toán 3
{
  const s = slide('Thuật toán 3 · Không đơn nào bị bỏ quên', 2);
  const bw = 1.75, bh = 0.66, xs = [0.6, 2.65, 4.7, 6.75];
  const WAIT = { fill: ORANGE_L, line: ORANGE, size: 13 };
  node(s, 'Chờ xếp ca', xs[0], 1.95, bw, bh, { ...WAIT, sub: 'Điều phối · tới đầu ca kế' });
  node(s, 'Đã xếp ca', xs[1], 1.95, bw, bh, { size: 13, sub: 'Shipper · tới hết ca' });
  node(s, 'Đang giao', xs[2], 1.95, bw, bh, { size: 13, sub: 'Shipper · tới hết ca' });
  node(s, 'Đã giao', xs[3], 1.95, bw, bh, { fill: GREEN_L, line: GREEN, color: GREEN, size: 14, sub: 'có OTP hoặc ảnh' });
  for (let i = 0; i < 3; i++) arrow(s, xs[i] + bw, 2.28, xs[i + 1], 2.28);
  // hết ca, shipper chưa nhận hàng: trả về chờ xếp ca
  arrow(s, xs[1] + 0.87, 1.95, xs[1] + 0.87, 1.65, { head: false, color: RED });
  arrow(s, xs[1] + 0.87, 1.65, xs[0] + 0.87, 1.65, { head: false, color: RED });
  arrow(s, xs[0] + 0.87, 1.65, xs[0] + 0.87, 1.95, { color: RED });
  lab(s, 'hết ca, chưa nhận hàng', xs[0] + 0.95, 1.36, 2.6, { color: RED, fontSize: 11 });
  node(s, 'Giao thất bại', xs[2], 3.05, bw, 0.6, { fill: RED_L, line: RED, color: RED_D, size: 14 });
  arrow(s, xs[2] + 0.87, 2.61, xs[2] + 0.87, 3.05);
  node(s, 'Chờ khách hẹn', xs[1], 4.25, bw, bh, { ...WAIT, sub: 'Khách 24 giờ → CSKH' });
  node(s, 'Chờ quản lý', xs[2], 4.25, bw, bh, { ...WAIT, sub: 'Quản lý · 4 giờ' });
  node(s, 'Chờ hoàn', xs[3], 4.25, bw, bh, { ...WAIT, sub: 'Thủ kho' });
  node(s, 'Đã hoàn kho', xs[3], 5.6, bw, 0.6, { fill: SLATE_L, line: SLATE, color: SLATE, size: 14 });
  // từ Giao thất bại
  arrow(s, xs[2], 3.35, 3.85, 3.35, { head: false }); arrow(s, 3.85, 3.35, 3.85, 4.25); lab(s, 'còn tiền', 3.9, 3.07, 0.8, { fontSize: 11 });
  arrow(s, xs[2] + 0.87, 3.65, xs[2] + 0.87, 4.25); lab(s, 'hết tiền', xs[2] + 0.95, 3.8, 0.9, { fontSize: 11 });
  arrow(s, xs[2] + bw, 3.35, 7.62, 3.35, { head: false }); arrow(s, 7.62, 3.35, 7.62, 4.25); lab(s, 'từ chối nhận', 6.5, 3.07, 1.3, { fontSize: 11 });
  // từ Chờ khách hẹn
  arrow(s, 3.15, 4.25, 3.15, 2.61); lab(s, 'khách chọn ca', 1.95, 3.6, 1.15, { fontSize: 11, align: 'right' });
  arrow(s, xs[1], 4.58, 1.47, 4.58, { head: false }); arrow(s, 1.47, 4.58, 1.47, 2.61); lab(s, 'ca đầy', 0.6, 3.9, 0.8, { fontSize: 11, align: 'right' });
  // từ Chờ quản lý
  arrow(s, xs[2], 4.58, xs[1] + bw, 4.58);
  arrow(s, xs[2] + bw, 4.58, xs[3], 4.58);
  lab(s, '← duyệt · không duyệt, quá hạn →', 4.25, 4.97, 2.65, { fontSize: 11, align: 'center' });
  arrow(s, xs[3] + 0.87, 4.91, xs[3] + 0.87, 5.6); lab(s, 'biên nhận', xs[3] + 0.95, 5.15, 1.0, { fontSize: 11 });
  // Ba đồng hồ
  const rx = 8.95;
  T(s, 'Ba đồng hồ chạy trong hệ thống', { x: rx, y: 1.4, w: 3.78, h: 0.4, fontSize: 17, bold: true, color: NAVY, fontFace: 'Arial' });
  const clocks = [
    ['24 giờ', 'khách chưa chọn ca → chuyển CSKH gọi; thêm 24 giờ không liên lạc được → hoàn hàng'],
    ['4 giờ', 'quản lý chưa quyết → tự chuyển hoàn hàng'],
    ['Hết ca', 'chưa nhận hàng → về chờ xếp lại, không trừ tiền; đang giao chưa báo → Điều phối đối soát, hàng về kho thì hủy lượt, hoàn tiền'],
  ];
  clocks.forEach(([h, b], i) => {
    const y = 1.95 + i * 1.22;
    const bh2 = i === 2 ? 1.55 : 1.08;
    box(s, { x: rx, y, w: 3.78, h: bh2, fill: { color: ORANGE_L }, line: { color: ORANGE_L } });
    T(s, [{ text: h, options: { bold: true, color: ORANGE, fontSize: 17, breakLine: true } }, { text: b }], { x: rx + 0.2, y, w: 3.4, h: bh2, fontSize: 13, valign: 'middle' });
  });
  T(s, 'Ô cam = đơn đang chờ: luôn ghi ai giữ và hạn tới khi nào.', { x: rx, y: 6.0, w: 3.78, h: 0.45, fontSize: 13, italic: true });
  foot(s, 'Nguồn: 18 chuyển trạng thái ở Bảng 6.1 (rút gọn tên trạng thái), giả định GD-12, GD-13, GD-19. Tra cứu: R4, DO-ORDER (owner, deadline).');
  say(s, 'Thành', 'K', [
    "Thuật toán ba bảo đảm không đơn nào bị quên. Hàng trên là đường giao thuận lợi; giao thất bại thì rẽ xuống theo luật ngân sách. Các ô cam là chỗ đơn đang chờ, ô nào cũng ghi ai giữ và hạn bao lâu. Bên phải là ba đồng hồ tự chạy: hai mươi bốn giờ cho khách, bốn giờ cho quản lý, và hết ca: đơn chưa nhận hàng quay về chờ xếp lại, còn đơn đang giao mà shipper chưa báo kết quả thì chuyển cho điều phối gọi đối soát, có hạn là đầu ca sau; hàng về kho thì hủy lượt, hoàn tiền.",
  ]);
}

// ================================================================ ② 14. Theo chân một đơn
{
  const s = slide('Theo chân một đơn: Khách 11 từ sáng tới tối', 2);
  const rows = [
    ['07:00', 'Điều phối xếp đơn Khách 11 vào ca Sáng 15/12', 'Thuật toán 1: còn chỗ → xếp', BLUE],
    ['08:00', 'Shipper tới nơi, khách vắng nhà, ghi lý do trên app', 'Thuật toán 2: còn tiền → gửi link', ORANGE],
    ['08:00', 'Khách nhận tin nhắn, bấm link, chọn Buổi tối', 'Thuật toán 1: dùng chỗ giữ của ca Tối', BLUE],
    ['18:00', 'Shipper giao lần 2, trừ 18.000đ tiền giao lại', 'Thuật toán 2: còn 18.000đ', ORANGE],
    ['Tối', 'Khách đọc mã OTP, đơn kết thúc có bằng chứng', 'Yêu cầu 3: có bằng chứng', GREEN],
  ];
  arrow(s, 1.35, 1.6, 1.35, 5.55, { head: false, color: 'CBD5E1', width: 2 });
  rows.forEach(([t, what, alg, color], i) => {
    const y = 1.45 + i * 0.86;
    T(s, t, { x: M, y, w: 0.65, h: 0.7, fontSize: 13, bold: true, color: MUTED, valign: 'middle' });
    s.addShape(pres.shapes.OVAL, { x: 1.24, y: y + 0.24, w: 0.22, h: 0.22, fill: { color }, line: { color: WHITE, width: 1 } });
    T(s, what, { x: 1.65, y, w: 4.2, h: 0.7, fontSize: 15, valign: 'middle' });
    chip(s, alg, 5.95, y + 0.17, [color, WHITE], 2.75, 0.38, 12);
  });
  box(s, { x: M, y: 5.85, w: 8.1, h: 0.55, fill: { color: ORANGE_L }, line: { color: ORANGE_L } });
  T(s, 'Thuật toán 3: lúc chờ khách chọn ca, đơn có người giữ và hạn 24 giờ.', { x: M + 0.25, y: 5.85, w: 7.7, h: 0.55, fontSize: 15, bold: true, color: ORANGE, valign: 'middle' });
  const r = cropImg(s, IMG.khach, [1300, 380, 575, 850], 9.2, 1.4, 3.3);
  frame(s, r);
  T(s, 'Trang hẹn trên điện thoại (ảnh prototype, cùng kịch bản, màn hình của Khách 12)', { x: 9.2, y: r.y + r.h + 0.05, w: 3.3, h: 0.45, fontSize: 11, color: MUTED });
  foot(s, 'Nguồn: kịch bản S5 (bước xếp ca, thất bại, khách đặt ca Tối) và S1 (giao có OTP) trong scenarios.js; ảnh: Hình 8.2.');
  say(s, 'Thành', 'K', [
    "Ghép ba thuật toán trên một đơn: Khách 11. Bảy giờ xếp vào ca sáng. Tám giờ khách vắng, còn tiền nên gửi link; khách chọn buổi tối và dùng đúng chỗ giữ. Trong lúc chờ, đơn có người giữ và hạn hai mươi bốn giờ. Sáu giờ tối giao lần hai, khách đọc OTP, đơn kết thúc có bằng chứng. Em xin trả lại cho bạn Long.",
  ]);
}

// ================================================================ ③ 15. TOGAF
{
  const s = slide('Từ hiện trạng tới đích: 6 khoảng cách cần lấp (TOGAF)', 3);
  const col = (x, w, head, color, fill, items) => {
    box(s, { x, y: 1.45, w, h: 4.35, fill: { color: fill }, line: { color: fill } });
    T(s, head, { x: x + 0.25, y: 1.58, w: w - 0.5, h: 0.45, fontSize: 18, bold: true, color, fontFace: 'Arial' });
    T(s, items.map((t, i) => (Array.isArray(t)
      ? [{ text: `${t[0]}  `, options: { fontSize: 11, color: MUTED, bold: true } }, { text: t[1], options: { breakLine: i < items.length - 1 } }]
      : [{ text: t, options: { bullet: true, breakLine: i < items.length - 1 } }])).flat(), { x: x + 0.25, y: 2.1, w: w - 0.5, h: 3.55, fontSize: 15, paraSpaceAfter: 7 });
  };
  col(M, 3.55, 'Hiện trạng', SLATE, SLATE_L, ['Chia đơn bằng Excel', 'Kết quả và ảnh giao hàng gửi qua Zalo', 'Giao lại "đến khi được"', 'Không ai theo dõi đơn đang chờ']);
  arrow(s, 4.2, 3.6, 4.5, 3.6, { color: MUTED, width: 2.25 });
  col(4.55, 4.2, 'Khoảng cách', RED_D, RED_L, [
    ['GAP-01', 'Mã đơn thống nhất và nhật ký sự kiện'], ['GAP-02', 'Bằng chứng giao hàng dạng số'], ['GAP-03', 'Sổ sức chứa của từng ca'],
    ['GAP-04', 'Phân tuyến theo ca'], ['GAP-05', 'Giao lại theo ngân sách, khách tự hẹn'], ['GAP-06', 'Đổi hàng có thu hồi, bảng KPI'],
  ]);
  arrow(s, 8.8, 3.6, 9.1, 3.6, { color: MUTED, width: 2.25 });
  col(9.15, 3.58, 'Đích', GREEN, GREEN_L, ['Mọi đơn có mã, nhật ký, người giữ', 'Sổ ca chặn xếp quá sức', 'Giao lại có trần tiền, khách tự hẹn', 'Quản lý có bảng KPI hằng ngày']);
  plain(s, 'TOGAF', 'khung các bước thiết kế kiến trúc: hiểu hiện trạng → vẽ đích → tìm khoảng cách → lập lộ trình.', M, 5.9, CW, 0.5);
  foot(s, 'Nguồn: Bảng 10.1 (Gap Analysis), hiện trạng PL-0 ở Hình 5.2, đích PL-3 ở Chương 5. Thứ tự lấp khoảng cách là lộ trình ở slide 29.');
  say(s, 'Long', 'K', [
    "Phần kiến trúc bắt đầu bằng TOGAF: hiểu hiện trạng, vẽ đích, tìm khoảng cách, lập lộ trình. Cột giữa là sáu khoảng cách phải lấp. Chúng được xếp theo phụ thuộc, ví dụ phải có sổ ca rồi mới cho khách tự hẹn, vì trang hẹn chỉ hiện ca còn chỗ. Thứ tự này thành lộ trình ở cuối bài.",
  ]);
}

// ================================================================ ③ 16. Bốn tầng ArchiMate
{
  const s = slide('Kiến trúc nhìn theo 4 tầng (ArchiMate)', 3);
  const tiers = [
    ['Lý do', 'Motivation', LAYER.mot, '8 nhóm người liên quan · 3 động lực · 4 yêu cầu · 2 nguyên tắc: kiểm ở một chỗ, mọi ngưỡng là tham số', 'Vì sao?', 'Hình 5.1'],
    ['Nghiệp vụ', 'Business', LAYER.bus, '5 vai trò trong công ty + shop + khách · 3 quy trình: xếp ca, giao hàng, xử lý thất bại · 4 dịch vụ cho shop và khách', 'Ai làm gì?', 'Hình 5.3'],
    ['Ứng dụng', 'Application', LAYER.app, '7 khối phần mềm · 14 dịch vụ (đúng 14 API của prototype) · 3 bảng dữ liệu quan trọng: sổ ca, ngân sách, đơn', 'Phần mềm nào?', 'Hình 5.5'],
    ['Hạ tầng', 'Technology', LAYER.tech, 'Máy chủ ứng dụng · CSDL PostgreSQL · hàng đợi sự kiện · điện thoại shipper · nhà cung cấp SMS/Zalo', 'Chạy ở đâu?', 'Hình 5.4'],
  ];
  tiers.forEach(([vn, en, fill, body, q, fig], i) => {
    const y = 1.45 + i * 1.12, h = 0.98;
    box(s, { x: M, y, w: 9.6, h, fill: { color: fill }, line: { color: fill } });
    T(s, [{ text: vn, options: { bold: true, fontSize: 19, color: NAVY, breakLine: true } }, { text: en, options: { fontSize: 12, color: MUTED } }], { x: M + 0.25, y, w: 1.9, h, valign: 'middle', fontFace: 'Arial' });
    T(s, body, { x: 2.75, y, w: 7.3, h, fontSize: 15, valign: 'middle' });
    T(s, [{ text: q, options: { bold: true, fontSize: 16, color: NAVY, breakLine: true } }, { text: fig, options: { fontSize: 12, color: MUTED } }], { x: 10.45, y, w: 2.3, h, valign: 'middle' });
    if (i < 3) arrow(s, 6.4, y + 1.12, 6.4, y + h, { color: MUTED });
  });
  plain(s, 'ArchiMate', 'ngôn ngữ vẽ kiến trúc chuẩn; mỗi tầng trả lời một câu hỏi, tầng dưới phục vụ tầng trên.', M, 5.95, CW, 0.45);
  foot(s, 'Nguồn: 7 view V1–V7 sinh từ models/lastmile.archimate (mở được bằng Archi), kiểm bằng tools/check-models.mjs: 26.940 phép kiểm, 0 lỗi.');
  say(s, 'Long', 'K', [
    "Nhóm vẽ đủ bốn tầng ArchiMate, mỗi tầng trả lời một câu hỏi ở cột phải: vì sao, ai làm gì, phần mềm nào, chạy ở đâu. Mô hình sinh từ một file nguồn và được kiểm tự động hơn hai mươi nghìn phép kiểm, nên tên trên sơ đồ, slide và code là một.",
  ]);
}

// ================================================================ ③ 17. Tầng nghiệp vụ
{
  const s = slide('Tầng nghiệp vụ: ai tham gia quy trình nào', 3);
  frame(s, fit(s, IMG.v3, M, 1.4, 8.1, 4.95));
  const notes = [
    ['5 vai trò của công ty', 'mỗi vai trò chỉ tham gia đúng quy trình của mình'],
    ['3 quy trình nối nhau', 'xếp ca → giao hàng → xử lý thất bại; thất bại thì quay lại xếp ca: đó là vòng A×B'],
    ['4 dịch vụ bên ngoài', 'shop và khách thấy: giao theo ca, hẹn lại, hoàn và đổi, tra cứu đơn'],
  ];
  notes.forEach(([h, b], i) => {
    const y = 1.5 + i * 1.6;
    dot(s, i + 1, 9.0, y, NAVY);
    T(s, h, { x: 9.6, y: y + 0.02, w: 3.13, h: 0.45, fontSize: 17, bold: true, color: NAVY, fontFace: 'Arial' });
    T(s, b, { x: 9.6, y: y + 0.5, w: 3.13, h: 1.0, fontSize: 14 });
  });
  foot(s, 'Nguồn: Hình 5.3 (view V3 Business đích). Tra cứu: ROLE-DP, ROLE-SP, ROLE-KHO, ROLE-CSKH, ROLE-QL; BP-01..03; BS-01..04.');
  say(s, 'Long', 'L', [
    "Tầng nghiệp vụ: năm vai trò, ba quy trình nối nhau, bốn dịch vụ cho shop và khách. Mũi tên từ xử lý thất bại quay về xếp ca chính là vòng A và B trên mô hình.",
  ]);
}

// ================================================================ ③ 18. Tầng ứng dụng
{
  const s = slide('Tầng ứng dụng: 7 khối, 14 dịch vụ, 3 bảng dữ liệu quan trọng', 3);
  frame(s, fit(s, IMG.v4, M, 1.4, 4.9, 4.95));
  T(s, 'Ba bảng dữ liệu mang ràng buộc của kiến trúc', { x: 5.85, y: 1.45, w: 6.88, h: 0.4, fontSize: 17, bold: true, color: NAVY, fontFace: 'Arial' });
  const data = [
    ['Sổ ca', 'A', 'mỗi ca: sức chứa, số chỗ đã đặt cho đơn mới và đơn giao lại, số chỗ giữ', 'giữ yêu cầu 1'],
    ['Ngân sách giao lại', 'B', 'mỗi đơn: trần 36.000đ, đã tiêu bao nhiêu, đã được duyệt thêm chưa', 'giữ yêu cầu 2'],
    ['Đơn hàng', 'A×B', 'trạng thái, người đang giữ, hạn xử lý, khung giờ khách muốn', 'giữ yêu cầu 4'],
  ];
  data.forEach(([h, scope, b, r], i) => {
    const y = 2.0 + i * 1.22;
    box(s, { x: 5.85, y, w: 6.88, h: 1.08, fill: { color: SCOPE[scope][1] }, line: { color: SCOPE[scope][1] } });
    T(s, h, { x: 6.1, y: y + 0.1, w: 3.5, h: 0.4, fontSize: 17, bold: true, color: SCOPE[scope][0] });
    T(s, r, { x: 10.0, y: y + 0.1, w: 2.5, h: 0.4, fontSize: 12, bold: true, color: MUTED, align: 'right' });
    T(s, b, { x: 6.1, y: y + 0.5, w: 6.4, h: 0.55, fontSize: 14 });
  });
  T(s, 'Mỗi dịch vụ ứng dụng là đúng một API của prototype, nên mô hình và code không thể lệch nhau mà không bị phát hiện.', { x: 5.85, y: 5.75, w: 6.88, h: 0.65, fontSize: 14, italic: true });
  foot(s, 'Nguồn: Hình 5.5 (view V4), Bảng 5.2. Tra cứu: DO-LEDGER, DO-BUDGET, DO-ORDER; AC-01..07; AS-01..14.');
  say(s, 'Long', 'K', [
    "Tầng ứng dụng có bảy khối và mười bốn dịch vụ, mỗi dịch vụ là đúng một API của prototype. Điều cần nhớ là ba bảng dữ liệu bên phải, mỗi bảng giữ một yêu cầu: sổ ca giữ yêu cầu một, ngân sách giữ yêu cầu hai, bảng đơn với người giữ và hạn giữ yêu cầu bốn.",
  ]);
}

// ================================================================ ③ 19. Tầng hạ tầng
{
  const s = slide('Tầng hạ tầng: một ứng dụng chia module, có dự phòng', 3);
  frame(s, fit(s, IMG.v5, M, 1.4, 7.6, 4.95));
  const notes = [
    ['Một ứng dụng, chia module', 'Đội IT nhỏ, và lệnh giữ chỗ cần đơn và sổ ca trong cùng một giao dịch, nên chưa tách microservice.'],
    ['Đủ dùng trong ca', 'Ít nhất 2 bản ứng dụng và CSDL có bản dự phòng để đạt 99,5% thời gian trong ca.'],
    ['Prototype thay thế', 'CSDL thành bộ nhớ, SMS thành hộp thư giả lập; bản demo đang chạy trên cloud Render.'],
  ];
  notes.forEach(([h, b], i) => {
    const y = 1.5 + i * 1.6;
    dot(s, i + 1, 8.5, y, NAVY);
    T(s, h, { x: 9.1, y: y + 0.02, w: 3.63, h: 0.45, fontSize: 17, bold: true, color: NAVY, fontFace: 'Arial' });
    T(s, b, { x: 9.1, y: y + 0.5, w: 3.63, h: 1.05, fontSize: 14 });
  });
  foot(s, 'Nguồn: Hình 5.4 (view V5 Technology), Mục 5.5, Bảng 8.1. Tra cứu: TN-01..05, NFR-AV.');
  say(s, 'Long', 'L', [
    "Tầng hạ tầng: một ứng dụng chia module, chưa tách microservice, vì đội IT nhỏ và lệnh giữ chỗ cần đơn và sổ ca trong cùng một giao dịch. Prototype thay cơ sở dữ liệu bằng bộ nhớ và SMS bằng hộp thư giả lập.",
  ]);
}

// ================================================================ ③ 20. BPMN-01
{
  const s = slide('Quy trình chính: nhận đơn và xếp ca (BPMN)', 3);
  const r = fit(s, IMG.bpmn01, M, 1.4, 8.5, 4.4);
  frame(s, r);
  const [hx, hy] = at(r, 0.462, 0.615);
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: hx, y: hy, w: 0.145 * r.w, h: 0.152 * r.h, rectRadius: 0.06, fill: { type: 'none' }, line: { color: RED, width: 2.5 } });
  [[0.205, 0.225], [0.452, 0.6], [0.79, 0.6], [0.617, 0.5]].forEach(([fx, fy], i) => { const [x, y] = at(r, fx, fy); dot(s, i + 1, x - 0.2, y - 0.2, RED, 0.38); });
  const notes = [
    ['Đơn vào', 'Lô đơn mới từ shop, cả đơn đổi hàng'],
    ['Cửa giữ chỗ', 'Thuật toán 1 chạy ở ô khoanh đỏ'],
    ['Hết chỗ', 'Vào hàng chờ, Điều phối giữ, có hạn'],
    ['Đơn quay về', 'Giao thất bại hoặc hết ca chưa giao: quay lại đúng cửa này'],
  ];
  notes.forEach(([h, b], i) => {
    const y = 1.45 + i * 1.12;
    dot(s, i + 1, 9.35, y, RED, 0.4);
    T(s, h, { x: 9.9, y, w: 2.83, h: 0.4, fontSize: 16, bold: true, color: NAVY, fontFace: 'Arial' });
    T(s, b, { x: 9.9, y: y + 0.4, w: 2.83, h: 0.65, fontSize: 14 });
  });
  plain(s, 'BPMN', 'tròn = sự kiện, chữ nhật = việc, thoi = rẽ nhánh, mỗi làn là một người.', M, 5.95, CW, 0.45);
  foot(s, 'Nguồn: Hình 6.1, models/bpmn/BPMN-01-lap-ke-hoach-ca.bpmn (mở bằng Camunda Modeler). Tra cứu: T-01.2, G-01.1, T-01.3, EV-01.3.');
  say(s, 'Long', 'K', [
    "BPMN là cách vẽ quy trình: tròn là sự kiện, chữ nhật là việc, thoi là rẽ nhánh, mỗi làn là một người. Đây là quy trình xếp ca. Số hai, ô khoanh đỏ, là cửa giữ chỗ nơi thuật toán một chạy. Số bốn cho thấy đơn giao thất bại cũng quay lại đúng cửa này.",
  ]);
}

// ================================================================ ③ 21. BPMN-03
{
  const s = slide('Quy trình ngoại lệ: xử lý giao thất bại (BPMN)', 3);
  const r = fit(s, IMG.bpmn03, M, 1.4, 6.6, 4.95);
  frame(s, r);
  // Vị trí vòng số theo tọa độ BPMN DI (ảnh có lề 12pt, tỉ lệ ~1:1): góc T-03.1, T-03.2, bên phải EV-03.3 (24 giờ), góc T-03.4, T-03.6
  [[0.112, 0.138], [0.543, 0.138], [0.732, 0.283], [0.282, 0.574], [0.876, 0.792]].forEach(([fx, fy], i) => { const [x, y] = at(r, fx, fy); dot(s, i + 1, x - 0.18, y - 0.18, ORANGE, 0.36); });
  const notes = [
    ['Đánh giá ngay', 'Ngay khi shipper báo thất bại, hệ thống xét lý do và ngân sách (thuật toán 2).'],
    ['Gửi link hẹn lại', 'Gửi qua hộp gửi: SMS lỗi không chặn shipper.'],
    ['Quá 24 giờ', 'Khách không phản hồi → CSKH gọi.'],
    ['Hết ngân sách', 'Shop yêu cầu thêm thì quản lý duyệt trong 4 giờ.'],
    ['Hoàn hàng', 'Thủ kho xác nhận, có biên nhận.'],
  ];
  notes.forEach(([h, b], i) => {
    const y = 1.45 + i * 0.97;
    dot(s, i + 1, 7.55, y, ORANGE, 0.4);
    T(s, [{ text: `${h}. `, options: { bold: true, color: NAVY } }, { text: b }], { x: 8.1, y: y - 0.04, w: 4.63, h: 0.9, fontSize: 15 });
  });
  foot(s, 'Nguồn: Hình 6.3, models/bpmn/BPMN-03-xu-ly-giao-that-bai.bpmn. Tra cứu: T-03.1..T-03.7, G-03.1..G-03.5, EV-03.3, EV-03.4.');
  say(s, 'Long', 'K', [
    "Quy trình ngoại lệ xử lý giao thất bại, các số khớp lưu đồ thuật toán hai: đánh giá ngay, gửi link qua hộp gửi, quá hai mươi bốn giờ thì chăm sóc khách hàng gọi, hết ngân sách thì quản lý duyệt, cuối cùng hoàn hàng có biên nhận. Nhóm có ba quy trình, quy trình giao hàng nằm trong báo cáo. Em mời bạn Thành.",
  ]);
}

// ================================================================ ④ 22. Cách chấm
{
  const s = slide('Nhóm chấm phương án thế nào: 5 tiêu chí chốt trước khi chấm', 4);
  const tc = [
    ['Đáp ứng 4 yêu cầu', 'vượt mức tối thiểu tới đâu', 30],
    ['Đổi chính sách không sửa code', 'đổi ngân sách, số shipper bằng tham số', 20],
    ['Dễ triển khai, vận hành', 'với một đơn vị 3 quận, đội IT nhỏ', 20],
    ['Chịu được ngày cao điểm', 'xếp 8.400 đơn dưới 5 phút', 15],
    ['Dễ kiểm thử, truy vết', 'chạy được trên prototype', 15],
  ];
  tc.forEach(([h, b, w], i) => {
    const y = 1.5 + i * 0.95;
    T(s, h, { x: M, y, w: 4.3, h: 0.4, fontSize: 16, bold: true, color: NAVY });
    T(s, b, { x: M, y: y + 0.4, w: 4.3, h: 0.35, fontSize: 13, color: MUTED });
    s.addShape(pres.shapes.RECTANGLE, { x: 5.0, y: y + 0.12, w: w * 0.055, h: 0.5, fill: { color: i === 0 ? RED : BLUE }, line: { color: i === 0 ? RED : BLUE } });
    T(s, `${w}%`, { x: 5.1 + w * 0.055, y: y + 0.12, w: 0.8, h: 0.5, fontSize: 16, bold: true, valign: 'middle' });
  });
  const steps = [
    'Chốt tiêu chí và trọng số trước (Chương 4)',
    'Loại phương án không qua yêu cầu bắt buộc',
    'Chấm 1–5 từng ô; script tính tổng có trọng số',
    'Đổi từng trọng số ±10 điểm % xem kết quả có đổi không',
  ];
  steps.forEach((t, i) => {
    const y = 1.5 + i * 0.85;
    dot(s, i + 1, 7.55, y, NAVY, 0.42);
    T(s, t, { x: 8.15, y: y + 0.02, w: 4.58, h: 0.7, fontSize: 15 });
  });
  box(s, { x: 7.55, y: 4.95, w: 5.18, h: 1.4, fill: { color: RED_L }, line: { color: RED_L } });
  T(s, [
    { text: 'Ví dụ ADR-001, phương án được chọn:', options: { bold: true, breakLine: true } },
    { text: '5×0,3+4×0,2+5×0,2+3×0,15+5×0,15 = 4,50', options: { fontFace: 'Courier New', breakLine: true } },
    { text: 'Chênh dưới 0,3 điểm coi là hòa → chọn theo tiêu chí 1.', options: { color: RED_D } },
  ], { x: 7.8, y: 4.95, w: 4.8, h: 1.4, fontSize: 14, valign: 'middle' });
  foot(s, 'Nguồn: Bảng 4.4 (tiêu chí TC-1..TC-5), Bảng 7.1 (điểm), Bảng 7.3 (độ nhạy); điểm từng ô trong tools/score-adr.mjs.');
  say(s, 'Thành', 'K', [
    "Trước khi so phương án, nhóm chốt năm tiêu chí và trọng số, nặng nhất là đáp ứng yêu cầu. Trọng số chốt trước khi chấm, điểm do script tính, và có thử đổi trọng số để xem quyết định có còn đứng không. Chênh dưới không phẩy ba thì coi là hòa.",
  ]);
}

// ================================================================ ④ 23. ADR-001
{
  const s = slide('Quyết định 1: giữ chỗ ngay trong CSDL, mỗi đơn một lệnh', 4);
  s.addChart(pres.charts.BAR, [{ name: 'Điểm', labels: ['PA1 Chốt danh sách trước ca', 'PA2 Giữ chỗ trong CSDL', 'PA3 Bộ đếm phân tán'], values: [335, 450, 340] }], {
    x: M, y: 1.4, w: 6.2, h: 3.0, barDir: 'bar', chartColors: ['94A3B8', RED, '94A3B8'], showValue: true, dataLabelPosition: 'outEnd',
    dataLabelFormatCode: '0","00', dataLabelFontSize: 14, dataLabelColor: INK, dataLabelFontFace: 'Calibri',
    valAxisMinVal: 0, valAxisMaxVal: 500, valAxisHidden: true, valGridLine: { style: 'none' }, catGridLine: { style: 'none' },
    catAxisLabelFontSize: 14, catAxisLabelColor: INK, catAxisLabelFontFace: 'Calibri', catAxisOrientation: 'maxMin',
    showLegend: false, showTitle: true, title: 'Điểm có trọng số (thang 5)', titleFontSize: 14, titleColor: MUTED, titleFontFace: 'Calibri',
  });
  const opts = [
    ['PA1', 'Chốt danh sách trước ca: không nhận được đơn hẹn lại phát sinh trong ngày.'],
    ['PA2', 'Mỗi lần xếp là một lệnh "cộng 1 nếu còn chỗ" trên dòng sổ của ca.'],
    ['PA3', 'Nhanh nhất, nhưng sổ ca và đơn nằm hai nơi, khó vận hành.'],
  ];
  opts.forEach(([k, t], i) => {
    const y = 4.55 + i * 0.6;
    chip(s, k, M, y + 0.06, k === 'PA2' ? [RED, RED_L] : [SLATE, SLATE_L], 0.7);
    T(s, t, { x: M + 0.85, y, w: 5.35, h: 0.55, fontSize: 14, valign: 'middle' });
  });
  const items = [
    ['Được', 'Không bao giờ vượt sức chứa, kể cả khi nhiều người cùng xếp; đơn hẹn lại trong ngày cũng đi qua cùng sổ. Hơn PA3 1,10 điểm.'],
    ['Mất', 'Tối ưu tuyến chỉ còn trong từng ca; đầu ca nhiều người cùng ghi một dòng sổ (rủi ro 8).'],
    ['Xem lại khi', 'Xếp lô quá 3 phút hoặc vượt khoảng 30.000 đơn/ngày: chia sổ theo quận.'],
  ];
  items.forEach(([h, b], i) => {
    const y = 1.45 + i * 1.65;
    box(s, { x: 7.2, y, w: W - M - 7.2, h: 1.48, fill: { color: i === 0 ? RED_L : TINT }, line: { color: i === 0 ? RED_L : TINT } });
    T(s, h, { x: 7.45, y: y + 0.12, w: 5, h: 0.4, fontSize: 16, bold: true, color: i === 0 ? RED_D : NAVY, fontFace: 'Arial' });
    T(s, b, { x: 7.45, y: y + 0.52, w: W - M - 7.7, h: 0.9, fontSize: 14 });
  });
  foot(s, 'Nguồn: adr/ADR-001-suc-chua-ca.md, Bảng 7.1; ước tính 8.400 lệnh × 5 ms ≈ 42 giây (Mục 7.1). Tra cứu: R1, RK-08.');
  say(s, 'Thành', 'K', [
    "Quyết định một là làm sổ ca thế nào. Phương án một chốt danh sách trước ca, không nhận được đơn hẹn lại trong ngày. Phương án ba nhanh nhưng khó vận hành. Nhóm chọn phương án hai, giữ chỗ ngay trong cơ sở dữ liệu, bốn phẩy năm mươi điểm. Cái giá là đầu ca có thể nghẽn ở một dòng sổ, ước tính vẫn trong năm phút.",
  ]);
}

// ================================================================ ④ 24. ADR-002/003/004
{
  const s = slide('Quyết định 2–4: ngân sách, hộp gửi tin, nhật ký', 4);
  const A = [
    ['Quyết định 2', 'B', 'Giao lại theo ngân sách, khách tự hẹn ca', '3,95', 'Hơn "ngân sách, điều phối xếp lại" 0,25: coi là hòa, chọn theo tiêu chí 1. Vì thắng sát nút nên phải thí điểm trước.', 'Dưới khoảng 40% khách dùng link → bỏ phần tự hẹn'],
    ['Quyết định 3', 'A×B', 'Gửi tin qua hộp gửi (outbox)', '4,25', 'Hơn quét CSDL định kỳ 0,60: SMS lỗi không bắt shipper chờ; tin không mất, không gửi trùng.', 'Đội IT không vận hành nổi hàng đợi riêng'],
    ['Quyết định 4', 'CORE', 'Lưu trạng thái và nhật ký trong cùng một giao dịch', '4,45', 'Hơn event sourcing 0,55: ghép được với lệnh giữ chỗ, đơn giản hơn.', 'Cần dựng lại trạng thái quá khứ cho kiểm toán'],
  ];
  A.forEach(([id, scope, dec, score, why, rev], i) => {
    const x = M + i * 4.1, w = 3.85, y = 1.45, h = 4.9;
    box(s, { x, y, w, h, fill: { color: TINT } });
    T(s, id, { x: x + 0.3, y: y + 0.22, w: 2.2, h: 0.4, fontSize: 17, bold: true, color: NAVY, fontFace: 'Arial' });
    chip(s, scope, x + w - 1.2, y + 0.25, SCOPE[scope]);
    T(s, dec, { x: x + 0.3, y: y + 0.72, w: w - 0.6, h: 0.8, fontSize: 17, bold: true, color: SCOPE[scope][0] });
    T(s, score, { x: x + 0.3, y: y + 1.5, w: 2, h: 0.75, fontSize: 38, bold: true, color: INK, fontFace: 'Arial' });
    T(s, why, { x: x + 0.3, y: y + 2.3, w: w - 0.6, h: 1.35, fontSize: 14 });
    T(s, 'Xem lại khi', { x: x + 0.3, y: y + 3.7, w: w - 0.6, h: 0.3, fontSize: 12, bold: true, color: MUTED });
    T(s, rev, { x: x + 0.3, y: y + 4.0, w: w - 0.6, h: 0.8, fontSize: 14 });
  });
  foot(s, 'ADR = bản ghi quyết định kiến trúc: vấn đề, ≥ 2 phương án, tiêu chí, chọn gì, đánh đổi gì. Nguồn: adr/ADR-002..004, Bảng 7.1, 7.3.');
  say(s, 'Thành', 'K', [
    "Ba quyết định còn lại. Quyết định hai là quyết định yếu nhất, chỉ hơn không phẩy hai lăm, nằm trong vùng hòa, nên lộ trình bắt buộc thí điểm trước. Quyết định ba là hộp gửi tin, chính là điều thầy thấy ở Khách 07. Quyết định bốn ghi trạng thái và nhật ký trong cùng một giao dịch. Mỗi thẻ ghi rõ khi nào phải xem lại.",
  ]);
}

// ================================================================ ⑤ 25. Truy vết
{
  const s = slide('Một yêu cầu đi xuyên mọi mô hình (truy vết)', 5);
  const head = (t, sub, on) => ({ text: `${t}\n${sub}`, options: { bold: true, color: on ? WHITE : NAVY, fill: { color: on ? RED : SLATE_L }, align: 'center' } });
  const rows = [
    ['Mục tiêu', 'GOAL-01', 'GOAL-02', 'GOAL-03', 'GOAL-01, GOAL-03'],
    ['Quy trình (BPMN)', 'T-01.2, G-01.1', 'T-03.1, G-03.1, T-03.4', 'T-01.6, T-02.4, T-03.6', 'T-01.4, T-03.3'],
    ['Phần mềm', 'AC-02, AS-01, AS-12', 'AC-05, AS-04, AS-06', 'AC-01, AS-03, AS-08', 'AC-07, AS-05, AS-10'],
    ['Quyết định', 'ADR-001', 'ADR-002', 'ADR-004', 'ADR-001, 002, 003'],
    ['Kiểm bằng kịch bản', 'S2, S4a, S4c, S5', 'S3, S4b', 'S1', 'S2, S3, S5'],
    ['Rủi ro liên quan', 'RK-01, RK-02, RK-08', 'RK-03, RK-04, RK-05', 'RK-06, RK-07', 'RK-02, RK-04'],
  ];
  const tbl = [[
    { text: '', options: { fill: { color: WHITE } } },
    head('R1 · Không quá sức', '(A)', true), head('R2 · Trong hạn mức tiền', '(B)'), head('R3 · Có bằng chứng', '(CORE)'), head('R4 · Đơn chờ có người lo', '(A×B)'),
  ], ...rows.map((r) => r.map((c, j) => ({ text: c, options: j === 0 ? { bold: true, color: NAVY, fill: { color: TINT } } : { fill: { color: j === 1 ? RED_L : WHITE }, align: 'center' } })))];
  s.addTable(tbl, { x: M, y: 1.45, w: CW, colW: [2.1, 2.5, 2.5, 2.5, 2.5], fontSize: 13, fontFace: 'Calibri', color: INK, border: { type: 'solid', pt: 0.75, color: LINE }, valign: 'middle', rowH: [0.62, 0.52, 0.52, 0.52, 0.52, 0.52, 0.52], margin: 0.06 });
  box(s, { x: M, y: 5.35, w: CW, h: 1.0, fill: { color: NAVY }, line: { color: NAVY } });
  T(s, [
    { text: 'Đọc từ trên xuống: ', options: { bold: true, color: 'FCA5A5' } }, { text: 'mục tiêu được bảo đảm bằng gì. ', options: { color: WHITE } },
    { text: 'Đọc từ dưới lên: ', options: { bold: true, color: 'FCA5A5' } }, { text: 'một test hỏng thì mục tiêu nào bị ảnh hưởng. Cả 4 yêu cầu đều đi được tới một phép thử tự động.', options: { color: WHITE } },
  ], { x: M + 0.3, y: 5.35, w: CW - 0.6, h: 1.0, fontSize: 16, valign: 'middle' });
  foot(s, 'Nguồn: Bảng 8.4 (bản rút gọn); bản đầy đủ có cả stakeholder, FR, NFR ở docs/traceability.md. Cột đỏ: đường đi của R1.');
  say(s, 'Thành', 'K', [
    "Phần kiểm chứng. Nhóm truy vết cả bốn yêu cầu. Cột đỏ là yêu cầu không nhận quá sức: từ mục tiêu, xuống bước BPMN cửa giữ chỗ, khối sổ ca, quyết định một, tới bốn kịch bản test. Đọc ngược lên thì biết test hỏng ảnh hưởng mục tiêu nào.",
  ]);
}

// ================================================================ ⑤ 26. Prototype
{
  const s = slide('Prototype chạy thật: mở được trên điện thoại', 5);
  const r1 = cropImg(s, IMG.dieuphoi, [20, 375, 1420, 625], M, 1.4, 5.6);
  frame(s, r1);
  T(s, 'Điều phối: ca Sáng kín chỗ, ca Tối giữ 1 chỗ cho khách hẹn lại', { x: M, y: r1.y + r1.h + 0.04, w: 5.6, h: 0.28, fontSize: 11, color: MUTED });
  const r2 = cropImg(s, IMG.quanly, [30, 375, 1860, 620], M, 4.25, 5.6);
  frame(s, r2);
  T(s, 'Quản lý: đơn hết ngân sách chờ quyết định, hạn 22:00', { x: M, y: r2.y + r2.h + 0.04, w: 5.6, h: 0.28, fontSize: 11, color: MUTED });
  const r3 = cropImg(s, IMG.khach, [1300, 380, 575, 850], 6.5, 1.4, 2.75);
  frame(s, r3);
  T(s, 'Khách: tự chọn ca giao lại', { x: 6.5, y: r3.y + r3.h + 0.04, w: 2.75, h: 0.28, fontSize: 11, color: MUTED });
  s.addImage({ data: QR, x: 10.1, y: 1.4, w: 2.0, h: 2.0 });
  T(s, 'lt-express.onrender.com', { x: 9.6, y: 3.45, w: 3.13, h: 0.35, fontSize: 15, bold: true, color: RED, align: 'center' });
  T(s, 'Demo trên lớp', { x: 9.6, y: 3.95, w: 3.13, h: 0.35, fontSize: 15, bold: true, color: NAVY });
  T(s, [
    { text: 'Luồng chính: xếp ca → giao → OTP', options: { bullet: true, breakLine: true } },
    { text: 'Ngoại lệ: vắng 3 lần → quản lý → hoàn', options: { bullet: true, breakLine: true } },
    { text: 'Laptop là Điều phối, điện thoại là Shipper và Khách, tự đồng bộ', options: { bullet: true } },
  ], { x: 9.6, y: 4.35, w: 3.13, h: 2.0, fontSize: 13, paraSpaceAfter: 4 });
  foot(s, 'Nguồn: prototype/ (Node, không thư viện ngoài), ảnh Hình 8.1–8.3. Gói miễn phí của Render ngủ khi không dùng: mở link trước 2 phút.');
  say(s, 'Thành', 'K', [
    "Prototype đang chạy trên cloud, quét mã QR là mở được. Mỗi vai trò có một màn hình: điều phối thấy chỗ của từng ca, khách tự chọn ca, quản lý thấy đơn hết ngân sách chờ quyết định. Nếu thầy cho phép, em demo luồng chính và kịch bản Khách 07, laptop làm điều phối, điện thoại làm shipper và khách.",
  ]);
}

// ================================================================ ⑤ 27. Kết quả kiểm thử
{
  const s = slide('Kết quả kiểm thử: kịch bản demo cũng là test tự động', 5);
  const stats = [
    ['103/103', 'phép thử tự động đạt; chạy lại bằng một lệnh', RED],
    ['131', 'bước trong 8 kịch bản; nút "Kịch bản mẫu" chạy đúng các bước này', RED],
    ['1,3 giây', 'xếp 8.400 đơn và sắp tuyến; yêu cầu dưới 5 phút. Đo trong bộ nhớ nên là mức thấp nhất', RED],
    ['0', 'lần vượt sức chứa trong mọi phép thử', GREEN],
  ];
  stats.forEach(([n, l, color], i) => {
    const x = M + i * 3.07;
    T(s, n, { x, y: 1.35, w: 2.9, h: 0.75, fontSize: 34, bold: true, color, fontFace: 'Arial' });
    T(s, l, { x, y: 2.1, w: 2.85, h: 0.85, fontSize: 13 });
  });
  const K = [
    ['S1', 'Luồng chính', 'Giao có bằng chứng; OTP sai bị chặn; đơn đổi phải có OTP và kiện thu hồi'],
    ['S2', 'Ngoại lệ A', 'Ca đầy: đơn thứ 6 vào hàng chờ có người giữ, hạn 13:00'],
    ['S3', 'Ngoại lệ B', 'Khách vắng 3 lần: hết ngân sách → quản lý → hoàn; SMS lỗi không mất tin'],
    ['S4a', 'Đổi giả định', 'Bớt 1 shipper ca Sáng: ca chỉ nhận 4 đơn'],
    ['S4b', 'Đổi giả định', 'Ngân sách còn 18.000đ: hết sớm hơn một lần; ngoại lệ chỉ duyệt một lần'],
    ['S4c', 'Đổi giả định', 'Bỏ chỗ giữ ca Tối: khách hẹn lại bị đẩy sang ca Chiều'],
    ['S5', 'Va chạm A×B', 'Ca Tối vừa hết: khách hẹn lại vào hàng chờ, rồi vào chỗ giữ'],
    ['S6', 'Chống gian lận', 'Báo vắng thiếu vị trí, cuộc gọi bị chặn; khách khiếu nại được bù lượt; hết ca, hàng về kho → hàng chờ'],
  ];
  const tbl = [
    ['Kịch bản', 'Loại', 'Thử điều gì', 'Kết quả'].map((t) => ({ text: t, options: { bold: true, color: WHITE, fill: { color: NAVY } } })),
    ...K.map(([k, t, d]) => [{ text: k, options: { bold: true } }, { text: t, options: { color: MUTED } }, { text: d }, { text: 'Đạt', options: { bold: true, color: GREEN } }]),
  ];
  s.addTable(tbl, { x: M, y: 3.1, w: CW, colW: [1.1, 1.6, 8.33, 1.1], fontSize: 13, fontFace: 'Calibri', color: INK, border: { type: 'solid', pt: 0.75, color: LINE }, valign: 'middle', rowH: 0.37, margin: 0.05 });
  foot(s, 'Nguồn: node --test trong prototype/; Bảng 8.2 (kịch bản), Bảng 8.3 (đo bằng test/bench.test.js, ghi ở bench/nfr-a2.json).');
  say(s, 'Thành', 'K', [
    "Bốn con số: một trăm linh ba trên một trăm linh ba phép thử đạt; một trăm ba mươi mốt bước trong tám kịch bản, cũng là các bước của nút Kịch bản mẫu, nên demo cũng là test; một phẩy ba giây để xếp tám nghìn bốn trăm đơn và sắp tuyến, đo trong bộ nhớ nên là mức thấp nhất; và không lần nào vượt sức chứa.",
  ]);
}

// ================================================================ ⑤ 28. Đổi giả định
{
  const s = slide('Nếu giả định thay đổi: mọi ngưỡng là tham số, không sửa code', 5);
  s.addChart(pres.charts.BAR, [
    { name: 'Đơn mới phải chờ', labels: ['Giữ chỗ 0', 'Giữ chỗ 0,25', 'Giữ chỗ 0,33'], values: [0, 180, 300] },
    { name: 'Đơn hẹn lại phải chờ', labels: ['Giữ chỗ 0', 'Giữ chỗ 0,25', 'Giữ chỗ 0,33'], values: [300, 120, 0] },
  ], {
    x: M, y: 1.4, w: 5.6, h: 4.2, barDir: 'col', barGrouping: 'stacked', chartColors: [BLUE, ORANGE],
    showValue: true, dataLabelPosition: 'ctr', dataLabelFormatCode: '0;;;', dataLabelColor: WHITE, dataLabelFontSize: 14, dataLabelFontBold: true, dataLabelFontFace: 'Calibri',
    valAxisHidden: true, valGridLine: { style: 'none' }, catGridLine: { style: 'none' }, valAxisMaxVal: 320,
    catAxisLabelFontSize: 14, catAxisLabelColor: INK, catAxisLabelFontFace: 'Calibri',
    showLegend: true, legendPos: 'b', legendFontSize: 13, legendFontFace: 'Calibri', legendColor: INK,
    showTitle: true, title: 'Ca Tối mất 20% người: luôn có 300 đơn phải chờ', titleFontSize: 14, titleColor: MUTED, titleFontFace: 'Calibri',
  });
  T(s, 'Giữ chỗ không tạo thêm chỗ, chỉ chọn ai phải chờ. Đơn hẹn lại bị đẩy dễ thất bại lần nữa, nên nhóm chọn 0,25: mức giữa 0 và 0,33, chỉnh lại sau thí điểm.', { x: M, y: 5.6, w: 5.6, h: 0.85, fontSize: 13.5, bold: true, color: RED_D });
  const rows = [
    ['Thiếu 20% shipper', 'Thiếu chỗ tăng từ 685 lên khoảng 2.365', 'Đơn dư vào hàng chờ có người giữ; KPI báo sớm'],
    ['Tỷ lệ giao lần đầu không tăng', 'Giao lại khoảng 1.028 lượt/ngày', 'Thí điểm trước khi mở rộng'],
    ['Khách không dùng link', 'Giao lại khoảng 857 lượt/ngày', 'CSKH gọi nhiều hơn; xem lại quyết định 2'],
    ['90% khách hẹn chọn Tối', 'Ca Tối thiếu 77 chỗ dù đủ người', 'Nâng tỷ lệ giữ chỗ trên màn Quản lý'],
    ['Ngân sách còn 18.000đ', 'Hoàn hàng tăng lên khoảng 215 đơn/ngày', 'Ảnh hưởng quan hệ với shop; quyết định 2'],
  ];
  const tbl = [
    ['Nếu…', 'thì theo mô hình…', 'hệ thống xử lý'].map((t) => ({ text: t, options: { bold: true, color: WHITE, fill: { color: NAVY } } })),
    ...rows.map((r) => r.map((c, j) => ({ text: c, options: j === 0 ? { bold: true } : {} }))),
  ];
  s.addTable(tbl, { x: 6.5, y: 1.45, w: 6.23, colW: [1.95, 2.13, 2.15], fontSize: 13, fontFace: 'Calibri', color: INK, border: { type: 'solid', pt: 0.75, color: LINE }, valign: 'middle', rowH: [0.42, 0.78, 0.78, 0.78, 0.78, 0.78], margin: 0.06 });
  foot(s, 'Nguồn: docs/assumptions.md mục 4 (độ nhạy), Bảng 9.1; kiểm trên prototype bằng kịch bản S4a, S4b, S4c. Tham số đổi qua AS-11 (NFR-B4).');
  say(s, 'Thành', 'K', [
    "Nếu thầy đổi giả định: trường hợp khó nhất là ca Tối mất hai mươi phần trăm người, luôn có ba trăm đơn phải chờ. Giữ chỗ không tạo thêm chỗ, chỉ chọn ai phải chờ; nhóm ưu tiên đơn hẹn lại vì bị đẩy thì dễ thất bại lần nữa. Bảng bên phải là năm trường hợp đã tính sẵn. Mọi ngưỡng là tham số, quản lý đổi trên màn hình, không sửa code. Em mời bạn Long.",
  ]);
}

// ================================================================ ⑥ 29. Lộ trình
{
  const s = slide('Triển khai 4 bước, bước nào cũng có lợi ngay', 6);
  const steps = [
    ['Bước 1', 'PL-1 · WP-01', 'Mã đơn, nhật ký, bằng chứng giao số', 'Bỏ tin nhắn Zalo; CSKH tra được đơn', '100% đơn có mã; 2 tuần không đơn giao xong nào thiếu bằng chứng'],
    ['Bước 2', 'PL-2 · WP-02', 'Sổ ca, phân tuyến theo ca', 'Hết xếp quá sức; đơn tràn có người lo', '0 lần vượt; xếp 8.400 đơn dưới 5 phút trên PostgreSQL thật'],
    ['Bước 3', 'PL-3 · WP-03', 'Giao lại theo ngân sách, khách tự hẹn: thí điểm Đống Đa 4 tuần', 'Chi phí giao lại có trần', 'Thí điểm đạt; hẹn đúng khung ≥ 90%'],
    ['Bước 4', 'PL-3 · WP-04', 'Đổi hàng có thu hồi, bảng KPI', 'Kiện thu hồi có biên nhận; KPI hằng ngày', '100% kiện thu hồi có biên nhận'],
  ];
  steps.forEach(([b, code, what, gain, ok], i) => {
    const x = M + i * 3.07, w = 2.85, hi = i === 2;
    box(s, { x, y: 1.45, w, h: 4.25, fill: { color: hi ? RED_L : TINT }, line: { color: hi ? RED : TINT } });
    T(s, b, { x: x + 0.2, y: 1.58, w: 1.4, h: 0.4, fontSize: 18, bold: true, color: hi ? RED_D : NAVY, fontFace: 'Arial' });
    T(s, code, { x: x + 1.2, y: 1.62, w: w - 1.4, h: 0.32, fontSize: 11, color: MUTED, align: 'right' });
    T(s, what, { x: x + 0.2, y: 2.05, w: w - 0.4, h: 1.05, fontSize: 15, bold: true });
    T(s, 'Được ngay', { x: x + 0.2, y: 3.15, w: w - 0.4, h: 0.28, fontSize: 12, bold: true, color: GREEN });
    T(s, gain, { x: x + 0.2, y: 3.43, w: w - 0.4, h: 0.8, fontSize: 14 });
    T(s, 'Nghiệm thu khi', { x: x + 0.2, y: 4.3, w: w - 0.4, h: 0.28, fontSize: 12, bold: true, color: MUTED });
    T(s, ok, { x: x + 0.2, y: 4.58, w: w - 0.4, h: 1.05, fontSize: 13 });
    if (i < 3) s.addShape(pres.shapes.RIGHT_ARROW, { x: x + w + 0.01, y: 3.4, w: 0.2, h: 0.3, fill: { color: MUTED }, line: { color: MUTED } });
  });
  box(s, { x: M, y: 5.85, w: CW, h: 0.55, fill: { color: NAVY }, line: { color: NAVY } });
  T(s, 'Thí điểm đo: tỷ lệ giao lần đầu, tỷ lệ khách mở link, tỷ lệ chọn ca Tối. Dưới 40% khách dùng link → bỏ phần tự hẹn, giữ ngân sách.', { x: M + 0.3, y: 5.85, w: CW - 0.6, h: 0.55, fontSize: 14, color: WHITE, valign: 'middle' });
  foot(s, 'Nguồn: Bảng 10.2, Hình 10.1 (view V6 Implementation & Migration). Bước 1–4 lấp lần lượt GAP-01..06 của slide 15.');
  say(s, 'Long', 'K', [
    "Sáu khoảng cách được lấp trong bốn bước, bước nào cũng có lợi ngay. Bước một có mã đơn và bằng chứng giao số. Bước hai có sổ ca. Bước ba tô đỏ vì phải thí điểm ở Đống Đa bốn tuần, do quyết định hai thắng sát nút. Bước bốn là đổi hàng và KPI. Mỗi bước có điều kiện nghiệm thu đo được.",
  ]);
}

// ================================================================ ⑥ 30. Rủi ro
{
  const s = slide('8 rủi ro và cách đỡ', 6);
  // Lưới xác suất × tác động
  const gx = 1.35, gy = 1.6, cw = 1.25, ch = 1.25;
  const LV = ['Thấp', 'TB', 'Cao'];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    const sev = (2 - r) + c;
    s.addShape(pres.shapes.RECTANGLE, { x: gx + c * cw, y: gy + r * ch, w: cw, h: ch, fill: { color: sev >= 3 ? 'FECACA' : sev === 2 ? 'FED7AA' : 'F1F5F9' }, line: { color: WHITE, width: 2 } });
  }
  LV.forEach((t, i) => {
    T(s, t, { x: gx + i * cw, y: gy + 3 * ch + 0.05, w: cw, h: 0.28, fontSize: 12, color: MUTED, align: 'center' });
    T(s, t, { x: gx - 0.6, y: gy + (2 - i) * ch, w: 0.55, h: ch, fontSize: 12, color: MUTED, align: 'right', valign: 'middle' });
  });
  T(s, 'Tác động →', { x: gx, y: gy + 3 * ch + 0.32, w: 3 * cw, h: 0.3, fontSize: 13, bold: true, color: NAVY, align: 'center' });
  T(s, 'Xác suất ↑', { x: M - 0.05, y: 1.25, w: 1.5, h: 0.3, fontSize: 13, bold: true, color: NAVY });
  const cell = { 'C/TB': ['RK-02', 'RK-06'], 'TB/C': ['RK-01', 'RK-03', 'RK-04'], 'TB/TB': ['RK-05'], 'T/C': ['RK-07'], 'T/TB': ['RK-08'] };
  const row = { C: 0, TB: 1, T: 2 }, col = { T: 0, TB: 1, C: 2 };
  for (const [k, ids] of Object.entries(cell)) {
    const [xs, td] = k.split('/');
    ids.forEach((id, j) => chip(s, id, gx + col[td] * cw + 0.15, gy + row[xs] * ch + 0.1 + j * 0.36, [NAVY, WHITE], 0.95, 0.3, 10));
  }
  const R = [
    ['RK-01', 'Khai sai số shipper', 'sửa số shipper trước ca, không hạ dưới số đã xếp'],
    ['RK-02', 'Hẹn lại dồn ca Tối', 'nâng tỷ lệ giữ chỗ; đơn chờ giữ khung giờ khách muốn'],
    ['RK-03', 'Ngân sách quá chặt, hoàn nhiều', 'ngân sách là tham số; ngoại lệ một lần; KPI hoàn theo shop'],
    ['RK-04', 'Khách không mở link', 'quá 24 giờ CSKH gọi; thí điểm trước'],
    ['RK-05', 'Nhà cung cấp SMS nghẽn', 'hộp gửi, gửi bù không trùng; nhà cung cấp dự phòng'],
    ['RK-06', 'Nhân viên ngại bỏ Excel, Zalo', 'bước 1 có lợi ngay; chạy song song 2 tuần'],
    ['RK-07', 'Lộ số điện thoại, ảnh giao hàng', 'số chỉ hiện khi đang giao; OTP chỉ khách thấy; ảnh chỉ chụp kiện'],
    ['RK-08', 'Nghẽn sổ ca đầu ca', 'mỗi đơn một lệnh ngắn; vượt ngưỡng thì chia sổ theo quận'],
  ];
  R.forEach(([id, h, b], i) => {
    const y = 1.4 + i * 0.62;
    chip(s, id, 5.55, y + 0.1, [NAVY, SLATE_L], 0.85, 0.32, 10);
    T(s, [{ text: `${h}: `, options: { bold: true } }, { text: b }], { x: 6.55, y, w: 6.18, h: 0.55, fontSize: 13, valign: 'middle' });
  });
  foot(s, 'Nguồn: Bảng 10.3 (dấu hiệu sớm, đối sách, người chịu trách nhiệm cho từng rủi ro). Mỗi rủi ro gắn với một giả định hoặc quyết định cụ thể.');
  say(s, 'Long', 'K', [
    "Tám rủi ro trên lưới xác suất và tác động. Hai rủi ro xác suất cao là hẹn lại dồn ca Tối, đã có tham số giữ chỗ và KPI báo sớm, và nhân viên ngại bỏ Excel, Zalo, xử lý bằng việc bước một có lợi ngay. Bên phải là cách đỡ từng rủi ro; báo cáo có thêm dấu hiệu sớm và người chịu trách nhiệm.",
  ]);
}

// ================================================================ ⑥ 31. Kết luận và hướng phát triển
{
  const s = slide('Kết luận và hướng phát triển', 6);
  const cols = [
    ['Làm được', GREEN, GREEN_L, ['A và B là một vòng; nhóm cắt vòng ở một chỗ: sổ ca chung cho đơn mới và đơn giao lại', '4 quyết định có tiêu chí chốt trước, nói rõ chỗ yếu và khi nào xem lại', 'Một bộ tên từ mô hình tới code: 103/103 test, kiểm mô hình tự động']],
    ['Hạn chế, nói thẳng', ORANGE, ORANGE_L, ['Số liệu là giả định, cần thí điểm để đo thật', 'Tốc độ mới đo trong bộ nhớ; chưa có CSDL, đăng nhập và mạng thật', 'Sắp tuyến còn đơn giản: theo quận, điểm gần nhất trước']],
    ['Hướng phát triển', BLUE, BLUE_L, ['Định tuyến có khung giờ cho phần đơn đã chốt đầu ca', 'Shipper mất mạng (biến thể VI-C): hàng đợi lệnh trên máy, đồng bộ không trùng', 'Zalo OA thật và đối soát tiền thu hộ COD với shop']],
  ];
  cols.forEach(([h, color, fill, items], i) => {
    const x = M + i * 4.1, w = 3.85;
    box(s, { x, y: 1.45, w, h: 4.9, fill: { color: fill }, line: { color: fill } });
    T(s, h, { x: x + 0.3, y: 1.6, w: w - 0.6, h: 0.45, fontSize: 19, bold: true, color, fontFace: 'Arial' });
    items.forEach((t, j) => {
      const y = 2.25 + j * 1.35;
      dot(s, j + 1, x + 0.3, y, color, 0.38);
      T(s, t, { x: x + 0.85, y: y - 0.04, w: w - 1.15, h: 1.25, fontSize: 15 });
    });
  });
  foot(s, 'Nguồn: Chương 11 (đóng góp, hạn chế, hướng phát triển), Mục 9.4 (bốn điều kiện làm kiến trúc sai).');
  say(s, 'Long', 'K', [
    "Kết luận: nhóm chỉ ra A và B là một vòng và cắt vòng ở sổ ca chung; bốn quyết định có tiêu chí chốt trước; một bộ tên từ mô hình tới code. Hạn chế là số liệu giả định và tốc độ mới đo trong bộ nhớ. Hướng phát triển là định tuyến có khung giờ, hỗ trợ shipper mất mạng, và tích hợp Zalo OA thật.",
  ]);
}

// ================================================================ 32. Cảm ơn
{
  const s = slide('', 6, { dark: true });
  fit(s, IMG.ltWhite, M, 0.7, 2.6, 0.8);
  T(s, 'Cảm ơn thầy và các bạn\nđã lắng nghe', { x: M, y: 2.2, w: 8.9, h: 1.4, fontSize: 36, bold: true, color: WHITE, fontFace: 'Arial' });
  T(s, 'Mời hội đồng đặt câu hỏi', { x: M, y: 3.75, w: 8.6, h: 0.6, fontSize: 24, color: 'FCA5A5', bold: true });
  T(s, [
    { text: 'Nhóm 19', options: { bold: true, color: WHITE, breakLine: true } },
    { text: 'Nguyễn Quốc Bảo Long · 20230045', options: { breakLine: true } },
    { text: 'Trần Nguyên Thành · 20235224' },
  ], { x: M, y: 5.1, w: 6, h: 1.2, fontSize: 16, color: 'CBD5E1', paraSpaceAfter: 2 });
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 9.75, y: 2.0, w: 2.95, h: 3.55, rectRadius: 0.1, fill: { color: WHITE }, line: { color: WHITE } });
  s.addImage({ data: QR, x: 9.95, y: 2.15, w: 2.55, h: 2.55 });
  T(s, 'Dùng thử prototype', { x: 9.75, y: 4.75, w: 2.95, h: 0.3, fontSize: 13, bold: true, color: NAVY, align: 'center' });
  T(s, 'lt-express.onrender.com', { x: 9.75, y: 5.07, w: 2.95, h: 0.3, fontSize: 13, color: RED, align: 'center' });
  T(s, 'Mã nguồn, báo cáo, mô hình: github.com/long6mui/L-TExpress', { x: 7.0, y: 6.3, w: W - M - 7.0, h: 0.35, fontSize: 13, color: 'CBD5E1', align: 'right' });
  say(s, 'Long', 'L', [
    "Phần trình bày của nhóm em đến đây là hết. Em cảm ơn thầy và các bạn. Mã QR mở được prototype trên điện thoại. Nhóm em xin mời thầy đặt câu hỏi.",
  ]);
}

const out = path.join(HERE, 'Slide-bao-ve.pptx');
await pres.writeFile({ fileName: out });
if (applyTheme) await applyTheme(out, THEME);
// Thời lượng ước tính theo số âm tiết trong notes (nói khoảng 160 âm tiết/phút)
const RATE = 160;
const sec = (arr) => Math.round(arr.reduce((a, n) => a + n.words, 0) / RATE * 60);
const mmss = (t) => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
const byWho = (w) => NOTES.filter((n) => n.who === w);
console.log(`slides/Slide-bao-ve.pptx: ${pres.slides.length} slide · bài nói ~${mmss(sec(NOTES))} (Long ${mmss(sec(byWho('Long')))}, Thành ${mmss(sec(byWho('Thành')))})`);
if (process.env.NOTES_TABLE) for (const n of NOTES) console.log(`${n.n}\t${n.who}\t${n.pace}\t${n.words}\t${mmss(Math.round(n.words / RATE * 60))}`);
