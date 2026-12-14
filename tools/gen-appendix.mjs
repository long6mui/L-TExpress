#!/usr/bin/env node
// Sinh nội dung Phụ lục A, B, D, E của báo cáo từ docs/ và prototype/, để phụ lục không bao giờ lệch nguồn.
//   A  từ điển kiến trúc (docs/glossary.md, trừ phần đã in ở D và Bảng 6.1) + bảng giả định (docs/assumptions.md mục 2)
//   B  stakeholder, FR, NFR, ràng buộc (docs/requirements.md)
//   D  Application Service ↔ REST (glossary 3.2) + quy tắc từ chối và mã HTTP (glossary 5.2)
//   E  cài đặt, kiểm định, kịch bản S1–S6 (README.md + prototype/public/scenarios.js)
// Kết quả: report/figures/gen/app-{a,b,d,e}.tex. Chạy: node tools/gen-appendix.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { md2tex, inline, escTex } from './lib/md2tex.mjs';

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
const gl = sections(read('docs/glossary.md'));
const inD = startsWith(['3.2', '5.2']);
const inCh6 = startsWith(['5.1']); // 17 chuyển trạng thái đã in ở Bảng 6.1
const glA = gl.filter((s) => !inD(s) && !inCh6(s)).map((s) => s.body).join('\n');
const gd = sections(read('docs/assumptions.md')).filter(startsWith(['2.'])).map((s) => s.body).join('\n');
write('app-a.tex', 'docs/glossary.md, docs/assumptions.md mục 2', [
  conv(glA),
  '\\section*{Bảng giả định GD-01 đến GD-26}',
  conv(gd.replace(/^## .*\n/, '')),
].join('\n'));

// ---------------------------------------------------------------- B
const rq = sections(read('docs/requirements.md')).map((s) => s.body).join('\n');
write('app-b.tex', 'docs/requirements.md', conv(rq));

// ---------------------------------------------------------------- D
write('app-d.tex', 'docs/glossary.md mục 3.2 và 5.2', conv(gl.filter(inD).map((s) => s.body).join('\n')));

// ---------------------------------------------------------------- E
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

write('app-e.tex', 'README.md và prototype/public/scenarios.js', [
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
