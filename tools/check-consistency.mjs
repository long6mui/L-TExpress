#!/usr/bin/env node
// Kiểm tra nhất quán mã giữa mọi hiện vật và docs/glossary.md (nguồn duy nhất):
//   1. Mã lạ: một chuỗi có tiền tố mã (AC-, RK-, T-01.x, R1, S4a…) xuất hiện trong hiện vật nhưng không có trong
//      glossary.md / requirements.md / assumptions.md;
//   2. Mã thừa: mã có trong glossary nhưng không hiện vật nào dùng;
//   3. Báo cáo không có trang xoay ngang (sidewaysfigure, gói rotating/pdflscape);
//   4. Không còn tên cũ: "giao hỏng", "LMX";
//   5. Số đếm "N chuyển", "N dịch vụ" khớp bảng chuyển trạng thái trong code và số AS trong glossary.
// Hiện vật quét: README, docs/ (trừ nguồn mã và plan-goc), adr/, models/, prototype/ (trừ node_modules),
// report/main.tex + chapters + figures/gen, slides/build-slides.mjs.
// Chạy: node tools/check-consistency.mjs        Mã thoát 1 nếu có lỗi.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadGlossary, parseMarkdownTables } from './lib/glossary.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rel = (p) => path.relative(ROOT, p).replace(/\\/g, '/');
const read = (p) => fs.readFileSync(p, 'utf8');

// ---------- Tập mã hợp lệ ----------
const SOURCES = ['docs/glossary.md', 'docs/requirements.md', 'docs/assumptions.md'];
const known = new Set(loadGlossary(ROOT).keys());
for (const f of SOURCES) {
  for (const { rows } of parseMarkdownTables(read(path.join(ROOT, f)))) {
    for (const { cells } of rows) if (/^[A-Z][A-Z0-9]*(-[A-Z0-9]+)+(\.[0-9]+)?$|^[RS][0-9]$/.test(cells[0])) known.add(cells[0]);
  }
}
// Tiền tố có gạch nối lấy từ chính tập mã (bỏ mã trạng thái như ASSIGNED, không có gạch nối)
const prefixes = [...new Set([...known].filter((c) => c.includes('-')).map((c) => c.split('-')[0]))].sort((a, b) => b.length - a.length);
const CODE = new RegExp(`(?<![A-Za-z0-9_-])(?:(?:${prefixes.join('|')})-[A-Z0-9]+(?:-[A-Z0-9]+)*(?:\\.[0-9]+)?|[RS][0-9][a-c]?)(?![A-Za-z0-9{]|-[A-Za-z0-9]|\\.[0-9])`, 'g');
// Mã không gạch nối và không phải R/S (SYS, trạng thái đơn) được đếm bằng tìm nguyên từ
const WORDS = [...known].filter((c) => !c.includes('-') && !/^[RS][0-9]$/.test(c));

// ---------- Danh sách hiện vật ----------
const SKIP_DIRS = new Set(['node_modules', '.git']);
const TEXT_EXT = new Set(['.md', '.tex', '.mjs', '.js', '.cjs', '.json', '.html', '.css', '.archimate', '.bpmn', '.xml']);
function* walkFiles(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) yield* walkFiles(p); }
    else if (TEXT_EXT.has(path.extname(e.name))) yield p;
  }
}
const files = [
  path.join(ROOT, 'README.md'),
  ...[...walkFiles(path.join(ROOT, 'docs'))].filter((p) => !SOURCES.includes(rel(p)) && !rel(p).startsWith('docs/plan-goc')),
  ...walkFiles(path.join(ROOT, 'adr')),
  ...walkFiles(path.join(ROOT, 'models')),
  ...walkFiles(path.join(ROOT, 'prototype')),
  path.join(ROOT, 'report/main.tex'),
  ...walkFiles(path.join(ROOT, 'report/chapters')),
  ...walkFiles(path.join(ROOT, 'report/figures/gen')),
  path.join(ROOT, 'slides/build-slides.mjs'),
];

// ---------- Số đếm phải khớp code ----------
// "N chuyển" khớp số dòng của bảng TRANSITIONS; "N dịch vụ" khớp số Application Service AS-xx trong glossary.
// Bỏ qua các dòng nhật ký có ngày (docs/traceability.md mục 3), vì đó là lịch sử.
const nTransitions = (read(path.join(ROOT, 'prototype/domain/orderStateMachine.js')).match(/^\s+\d+: \{ from:/gm) ?? []).length;
const nServices = [...known].filter((c) => /^AS-\d+$/.test(c)).length;
const COUNTS = [
  [/(?<![#\d.,-])(\d+)[ ~]chuyển\b/g, nTransitions, 'chuyển trạng thái'],
  [/(?<![#\d.,-])(\d+)[ ~](?:Application Service|dịch vụ(?! (?:nghiệp vụ|cho|bên ngoài)))/g, nServices, 'Application Service'],
];

// ---------- Quét ----------
const errors = [];
const used = new Set();
const unknown = new Map(); // mã → [file:dòng]
for (const f of files) {
  const lines = read(f).split(/\r?\n/);
  lines.forEach((line, i) => {
    for (const m of line.matchAll(CODE)) {
      let code = m[0];
      if (/^S[0-9][a-c]$/.test(code)) code = code.slice(0, 2); // S4a, S4b, S4c là biến thể của S4
      if (known.has(code)) { used.add(code); continue; }
      if (!unknown.has(code)) unknown.set(code, []);
      unknown.get(code).push(`${rel(f)}:${i + 1}`);
    }
    for (const w of WORDS) if (!used.has(w) && new RegExp(`\\b${w}\\b`).test(line)) used.add(w);
    if (/giao hỏng|\bLMX\b/i.test(line)) errors.push(`${rel(f)}:${i + 1}: còn tên cũ "${line.match(/giao hỏng|LMX/i)[0]}"`);
    if (rel(f).startsWith('report/') && /sidewaysfigure|sidewaystable|\{rotating\}|\{pdflscape\}|\{lscape\}/.test(line)) errors.push(`${rel(f)}:${i + 1}: có trang xoay ngang`);
    if (!/^\| 20\d\d-\d\d-\d\d \|/.test(line)) {
      for (const [re, want, what] of COUNTS) {
        for (const m of line.matchAll(re)) if (+m[1] !== want) errors.push(`${rel(f)}:${i + 1}: ghi "${m[0]}" nhưng code có ${want} ${what}`);
      }
    }
  });
}
for (const [code, where] of unknown) errors.push(`mã lạ ${code} (không có trong glossary): ${where.slice(0, 3).join(', ')}${where.length > 3 ? ` … (+${where.length - 3})` : ''}`);
const unused = [...known].filter((c) => !used.has(c));
for (const c of unused) errors.push(`mã ${c} có trong glossary nhưng không hiện vật nào dùng`);

console.log(`check-consistency: ${files.length} file, ${known.size} mã hợp lệ, ${used.size} mã được dùng`);
if (errors.length) {
  for (const e of errors) console.log(`  LỖI ${e}`);
  console.log(`${errors.length} lỗi`);
  process.exit(1);
}
console.log('0 lỗi');
