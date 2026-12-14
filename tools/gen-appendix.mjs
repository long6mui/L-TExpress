#!/usr/bin/env node
// Sinh nội dung Phụ lục A, B của báo cáo từ docs/ và prototype/, để phụ lục không bao giờ lệch nguồn.
//   A  bảng tra mã → tên theo nhóm (docs/glossary.md) + bảng giả định (docs/assumptions.md mục 2)
//   (yêu cầu SH, FR, NFR cũng vào bảng tra A; toàn văn ở docs/requirements.md)
//   B  cài đặt, kiểm định, kịch bản S1–S6 (README.md + prototype/public/scenarios.js)
// Kết quả: report/figures/gen/app-{a,b}.tex. Chạy: node tools/gen-appendix.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { md2tex, inline, escTex } from './lib/md2tex.mjs';
import { parseMarkdownTables } from './lib/glossary.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/\r\n/g, '\n');
const OUT = path.join(ROOT, 'report/figures/gen');

/** Tách Markdown theo tiêu đề ## / ###; trả [{ level, title, body }] (body gồm cả dòng tiêu đề). */
function sections(md) {
  const out = [];
  for (const line of md.split('\n')) {
    const m = /^(#{2,3})\s+(.*)$/.exec(line);
    if (m) out.push({ level: m[1].length, title: m[2], lines: [line] });
    else if (out.length) out[out.length - 1].lines.push(line);
  }
  return out.map((s) => ({ ...s, body: s.lines.join('\n') }));
}
const startsWith = (prefixes) => (s) => prefixes.some((p) => s.title.startsWith(p));

// Trích dẫn Markdown (> ...) in thành đoạn thường; # trong tài liệu nguồn hạ một bậc
const clean = (md) => md.replace(/^> ?/gm, '');
const conv = (md) => md2tex(clean(md), {
  longTables: true,
  headings: ['\\section*', '\\section*', '\\subsection*'],
});

function write(name, header, body) {
  const file = path.join(OUT, name);
  fs.writeFileSync(file, `% SINH TỰ ĐỘNG bởi tools/gen-appendix.mjs từ ${header}. Không sửa tay.\n${body}\n`);
  const tables = (body.match(/\\begin\{longtable\}/g) ?? []).length;
  console.log(`report/figures/gen/${name}: ${tables} bảng, ${body.length} ký tự`);
}

// ---------------------------------------------------------------- A
// Bảng tra gọn: mỗi mã một dòng ngắn "mã → tên", theo nhóm của glossary; rồi bảng giả định (mã, nội dung, giá trị).
// Mô tả đầy đủ (endpoint, thuộc tính, quy tắc) nằm ở docs/glossary.md; báo cáo chỉ cần tra nghĩa.
const GROUPS = {
  '1.': 'Động lực, mục tiêu, yêu cầu xương sống và ràng buộc',
  '2.1': 'Tác nhân và vai trò',
  '2.2': 'Quy trình nghiệp vụ và các bước trong sơ đồ BPMN',
  '2.3': 'Dịch vụ nghiệp vụ',
  '2.4': 'Phần tử hiện trạng (chỉ có ở view hiện trạng)',
  '2.5': 'Sự kiện và cổng gộp trong sơ đồ BPMN',
  '3.1': 'Thành phần ứng dụng',
  '3.2': 'Dịch vụ ứng dụng (mỗi dịch vụ là một API của prototype)',
  '3.3': 'Đối tượng dữ liệu',
  '4.': 'Hạ tầng',
  '5.': 'Trạng thái đơn',
  '6.': 'Lý do giao thất bại',
  '7.': 'Quyết định, kịch bản kiểm chứng và rủi ro',
  '7.1': 'Khoảng cách cần lấp và gói công việc',
  '8.': 'Tiêu chí chấm phương án',
};
const NAME_COLS = ['Tên hiển thị', 'Tên', 'Tiêu chí', 'Giả định'];
const IS_CODE = /^[A-Z][A-Z0-9_]*(?:-[A-Z0-9]+(?:\.[0-9]+)?)*$/;
const cellTex = (s) => escTex(s).replace(/"([^"]+)"/g, "``$1''");
const codeTex = (c) => escTex(c).replace(/\\_/g, '\\_\\allowbreak{}');

/** Các cặp (mã, tên) trong mọi bảng có cột đầu là mã của một mục Markdown. */
function pairs(body) {
  const out = [];
  for (const { header, rows } of parseMarkdownTables(body)) {
    const nameCol = NAME_COLS.find((h) => header.includes(h));
    if (!nameCol || !header[0].startsWith('Mã')) continue;
    for (const { cells, row } of rows) if (IS_CODE.test(cells[0])) out.push([cells[0], row[nameCol]]);
  }
  return out;
}
// Hai cặp cột mỗi dòng, đọc dọc: nửa đầu nhóm ở cột trái, nửa sau ở cột phải
function lookupTable(title, items) {
  const half = Math.ceil(items.length / 2);
  const rows = [];
  for (let i = 0; i < half; i++) {
    const [c1, n1] = items[i];
    const [c2, n2] = items[i + half] ?? ['', ''];
    rows.push(`${codeTex(c1)} & ${cellTex(n1)} & ${codeTex(c2)} & ${cellTex(n2)} \\\\`);
  }
  return [
    `\\subsection*{${title}}`,
    '{\\small\\setstretch{1.0}',
    '\\begin{longtable}{@{}>{\\raggedright\\arraybackslash}p{0.15\\linewidth} >{\\raggedright\\arraybackslash}p{0.31\\linewidth} >{\\raggedright\\arraybackslash}p{0.15\\linewidth} >{\\raggedright\\arraybackslash}p{0.31\\linewidth}@{}}',
    ...rows,
    '\\end{longtable}}',
  ].join('\n');
}

// Câu dài (phát biểu yêu cầu) chỉ giữ vế đầu cho bảng tra
const short = (s) => {
  const first = s.split(/(?<=[.;:])\s/)[0].replace(/[.;:]$/, '');
  return first.length > 110 ? `${first.slice(0, 107).replace(/\s\S*$/, '')}…` : first;
};
const REQ_GROUPS = [
  ['1.', 'Bên liên quan', 'Stakeholder'],
  ['3.', 'Yêu cầu chức năng', 'Yêu cầu'],
  ['4.', 'Yêu cầu chất lượng (phi chức năng)', 'Thuộc tính'],
];
const groups = new Map();
const seen = new Set();
const add = (key, title, items) => {
  const fresh = items.filter(([c]) => !seen.has(c) && seen.add(c));
  if (fresh.length) groups.set(key, { title, items: [...(groups.get(key)?.items ?? []), ...fresh] });
};
for (const s of sections(read('docs/glossary.md'))) {
  const key = s.title.split(' ')[0];
  if (GROUPS[key]) add(key, GROUPS[key], pairs(s.body));
}
const rqSections = sections(read('docs/requirements.md'));
for (const [num, title, col] of REQ_GROUPS) {
  const body = rqSections.filter(startsWith([num])).map((s) => s.body).join('\n');
  const items = parseMarkdownTables(body).flatMap((t) => t.rows)
    .filter(({ cells }) => IS_CODE.test(cells[0])).map(({ cells, row }) => [cells[0], short(row[col] ?? '')]);
  add(`rq${num}`, title, items);
}
const gdRows = parseMarkdownTables(sections(read('docs/assumptions.md')).filter(startsWith(['2.'])).map((s) => s.body).join('\n'))
  .flatMap((t) => t.rows).filter(({ cells }) => /^GD-\d+$/.test(cells[0]))
  .map(({ row }) => `${row['Mã']} & ${cellTex(row['Giả định'])} & ${cellTex(row['Giá trị'])} \\\\`);
write('app-a.tex', 'docs/glossary.md, docs/requirements.md, docs/assumptions.md mục 2', [
  `Phần chính của báo cáo gọi mọi thứ bằng tên. Các file mô hình (Archi, BPMN), bộ ADR và prototype thì đặt một mã ngắn trước tên, ví dụ \\code{AS-01 Đặt chỗ sức chứa ca}. Phụ lục này giúp tra một mã ra tên (${seen.size} mã, theo nhóm). Mô tả đầy đủ của từng mã ở \\code{docs/glossary.md} và \\code{docs/requirements.md}.`,
  ...[...groups.values()].map(({ title, items }) => lookupTable(title, items)),
  `\\subsection*{Giả định của nhóm}`,
  `Đề cho phép nhóm tự nêu giả định còn thiếu nhưng phải ghi rõ. Dưới đây là đủ ${gdRows.length} giả định; nguồn và lý do của từng giá trị ở \\code{docs/assumptions.md}.`,
  '{\\small\\setstretch{1.0}',
  '\\begin{longtable}{@{}l >{\\raggedright\\arraybackslash}p{0.3\\linewidth} >{\\raggedright\\arraybackslash}p{0.55\\linewidth}@{}}',
  '\\toprule \\textbf{Mã} & \\textbf{Giả định} & \\textbf{Giá trị} \\\\ \\midrule \\endhead',
  ...gdRows,
  '\\bottomrule',
  '\\end{longtable}}',
].join('\n'));

// ---------------------------------------------------------------- B
process.chdir(path.join(ROOT, 'prototype'));
const { SCENARIOS } = await import(pathToFileURL(path.join(ROOT, 'prototype/public/scenarios.js')).href);
const readme = sections(read('README.md'));
const runBullets = (readme.find(startsWith(['Chạy prototype'])) ?? { body: '' }).body
  .split('\n').filter((l) => /^- /.test(l)).join('\n');
const mobile = (readme.find(startsWith(['Demo trên điện thoại'])) ?? { body: '' }).body.replace(/^#+ .*\n/, '');
const verb = (lines) => ['\\begin{quote}\\small\\raggedright', lines.map((l) => `\\texttt{${escTex(l)}}`).join('\\\\\n'), '\\end{quote}'].join('\n');

const scRows = SCENARIOS.map((s) => {
  const as = [...new Set(s.steps.map((x) => x.as).filter(Boolean))].sort();
  const neg = s.steps.filter((x) => x.expect?.error).length;
  return `${s.id} & ${escTex(s.scope)} & ${inline(s.title)} & ${s.steps.length} (${neg}) & ${as.join(', ')} \\\\`;
});
const total = SCENARIOS.reduce((a, s) => a + s.steps.length, 0);

write('app-b.tex', 'README.md và prototype/public/scenarios.js', [
  '\\section*{Cài đặt và chạy}',
  'Chỉ cần Node.js 18 trở lên; prototype không có thư viện ngoài nên không cần \\texttt{npm install}.',
  verb(['cd prototype', 'node server.js        # http://localhost:3000 (đổi cổng: PORT=3001)', 'node --test           # 103 phép thử: miền, API, benchmark NFR-A2, đồng bộ, mã QR']),
  conv(runBullets),
  '\\section*{Demo trên điện thoại}',
  // khối ``` thành quote đơn cách; bỏ emoji (phông Times New Roman không có glyph)
  ...mobile.replace(/\p{Extended_Pictographic}️?\s?/gu, '').split('```')
    .map((part, i) => (i % 2 ? verb(part.trim().split('\n')) : conv(part))),
  '\\section*{Chuỗi kiểm định toàn bộ hồ sơ}',
  'Chạy từ thư mục gốc của hồ sơ, theo thứ tự; mỗi lệnh thoát mã khác 0 nếu có lỗi.',
  verb([
    'node tools/gen-models.mjs && node tools/check-models.mjs',
    'node tools/score-adr.mjs && node tools/gen-figures.mjs',
    'node tools/gen-appendix.mjs',
    'cd prototype && node --test && cd ..',
    'cd report && lualatex main.tex && lualatex main.tex && cd ..',
    'node tools/check-consistency.mjs',
    'node tools/shoot-demo.mjs          # chụp lại ảnh Chương 8 (Edge headless)',
  ]),
  '\\section*{Kịch bản demo S1--S6}',
  `Mở nút \`\`Kịch bản mẫu'' trên giao diện để chạy từng bước hoặc chạy hết. ${SCENARIOS.length} kịch bản (S4 có ba biến thể) có ${total} bước; cột Bước ghi tổng số bước và (trong ngoặc) số bước cố ý gửi lệnh sai để kiểm mã lỗi.`,
  '{\\small\\setstretch{1.05}',
  '\\begin{longtable}{@{}l l >{\\raggedright\\arraybackslash}p{0.42\\linewidth} l >{\\raggedright\\arraybackslash}p{0.2\\linewidth}@{}}',
  '\\toprule \\textbf{KB} & \\textbf{Phạm vi} & \\textbf{Nội dung} & \\textbf{Bước} & \\textbf{Dịch vụ dùng} \\\\ \\midrule \\endhead',
  ...scRows,
  '\\bottomrule',
  '\\end{longtable}}',
].join('\n'));
