#!/usr/bin/env node
// Chấm điểm 4 ADR theo bộ tiêu chí đã khóa ở Chương 4 (glossary mục 8) và kiểm tra độ nhạy ±10 điểm phần trăm.
// Một nguồn điểm duy nhất cho cả adr/*.md (đoạn giữa hai dấu <!-- scores:start/end -->) và bảng LaTeX ở Chương 7.
// Chạy: node tools/score-adr.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { md2tex } from './lib/md2tex.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TC = ['TC-1', 'TC-2', 'TC-3', 'TC-4', 'TC-5'];
const W = [0.30, 0.20, 0.20, 0.15, 0.15];
const TIE = 0.3;

// Điểm 1–5. Mọi phương án ở đây đều đã qua gate (ràng buộc cứng của ADR).
export const ADRS = [
  {
    id: 'ADR-001', file: 'ADR-001-suc-chua-ca.md', title: 'Bảo đảm không vượt sức chứa ca',
    options: [
      { key: 'PA1', name: 'Khóa sổ, cắt lô trước ca rồi tối ưu tuyến tĩnh', s: [3, 3, 4, 4, 3] },
      { key: 'PA2', name: 'Sổ đặt chỗ nguyên tử tại CSDL (Capacity Ledger)', s: [5, 4, 5, 3, 5] },
      { key: 'PA3', name: 'Bộ đếm đặt chỗ phân tán trên bộ nhớ đệm có ngưỡng', s: [4, 3, 2, 5, 3] },
    ],
  },
  {
    id: 'ADR-002', file: 'ADR-002-giao-lai-ngan-sach.md', title: 'Chính sách giao lại có ngân sách',
    options: [
      { key: 'PA1', name: 'Giới hạn cố định 2 lần giao lại', s: [2, 2, 5, 4, 3] },
      { key: 'PA2', name: 'Ngân sách chi phí theo đơn, điều phối xếp lần giao lại', s: [3, 4, 4, 4, 4] },
      { key: 'PA3', name: 'Ngân sách + khách tự hẹn ca + bảng quyết định cấu hình được', s: [5, 5, 2, 3, 4] },
    ],
  },
  {
    id: 'ADR-003', file: 'ADR-003-tich-hop.md', title: 'Kiểu tích hợp giữa Điều phối, Tối ưu tuyến và Thông báo khách',
    options: [
      { key: 'PA1', name: 'Gọi REST đồng bộ, có timeout và thử lại', s: [3, 3, 5, 2, 3] },
      { key: 'PA2', name: 'Sự kiện bất đồng bộ qua outbox và hàng đợi', s: [5, 5, 2, 5, 4] },
      { key: 'PA3', name: 'Quét CSDL định kỳ (polling) mỗi phút', s: [4, 3, 4, 3, 4] },
    ],
  },
  {
    id: 'ADR-004', file: 'ADR-004-trang-thai-nhat-ky.md', title: 'Lưu trạng thái đơn kèm nhật ký sự kiện',
    options: [
      { key: 'PA1', name: 'CRUD, bảng audit ghi bằng trigger CSDL', s: [3, 3, 5, 4, 3] },
      { key: 'PA2', name: 'Trạng thái hiện tại + nhật ký sự kiện ghi cùng giao dịch', s: [5, 4, 4, 4, 5] },
      { key: 'PA3', name: 'Event sourcing thuần, trạng thái dựng lại từ sự kiện', s: [5, 4, 2, 3, 5] },
    ],
  },
];

const total = (s, w = W) => s.reduce((a, x, i) => a + x * w[i], 0);
const fmt = (x) => x.toFixed(2).replace('.', ',');

function decide(opts, w = W) {
  const ranked = opts.map((o) => ({ o, t: total(o.s, w) })).sort((a, b) => b.t - a.t);
  const [first, second] = ranked;
  if (first.t - second.t >= TIE - 1e-9) return { winner: first.o, margin: first.t - second.t, tie: false, ranked };
  // Hòa: quyết theo TC-1, rồi TC-3, trong các phương án cách đầu bảng dưới 0,3
  const tied = ranked.filter((x) => first.t - x.t < TIE - 1e-9).map((x) => x.o);
  tied.sort((a, b) => b.s[0] - a.s[0] || b.s[2] - a.s[2]);
  return { winner: tied[0], margin: first.t - second.t, tie: true, ranked };
}

// Độ nhạy: đổi một trọng số ±0,10, các trọng số còn lại co giãn theo tỷ lệ để tổng vẫn bằng 1
function sensitivity(opts) {
  const base = decide(opts).winner;
  const cases = [];
  for (let i = 0; i < W.length; i++) {
    for (const d of [0.10, -0.10]) {
      const wi = Math.max(0, W[i] + d);
      const w = W.map((x, j) => (j === i ? wi : (x * (1 - wi)) / (1 - W[i])));
      const res = decide(opts, w);
      const bt = total(base.s, w);
      const bestOther = Math.max(...opts.filter((o) => o !== base).map((o) => total(o.s, w)));
      cases.push({ tc: TC[i], d, winner: res.winner, tie: res.tie, lead: bt - bestOther });
    }
  }
  const held = cases.filter((c) => c.winner === base).length;
  const worst = cases.reduce((a, c) => (c.lead < a.lead ? c : a));
  return { base, held, n: cases.length, worst, cases };
}

const results = ADRS.map((a) => ({ a, d: decide(a.options), sens: sensitivity(a.options) }));

// ---- Markdown cho từng ADR ----
for (const { a, d, sens } of results) {
  const lines = [
    '| Phương án | ' + TC.map((t, i) => `${t} (${W[i] * 100}%)`).join(' | ') + ' | Tổng |',
    '|---|' + TC.map(() => '---:').join('|') + '|---:|',
    ...a.options.map((o) => `| ${o.key}. ${o.name} | ${o.s.join(' | ')} | ${o === d.winner ? '**' : ''}${fmt(total(o.s))}${o === d.winner ? '**' : ''} |`),
    '',
    d.tie
      ? `Chênh lệch giữa hai phương án đầu là ${fmt(d.margin)} < 0,3 nên **coi là hòa**; theo quy tắc phân xử, quyết theo TC-1 rồi TC-3: **${d.winner.key}** thắng.`
      : `**${d.winner.key}** thắng, hơn phương án thứ hai ${fmt(d.margin)} điểm (≥ 0,3, không hòa).`,
    '',
    `**Độ nhạy (±10 điểm phần trăm cho từng trọng số, các trọng số khác co giãn theo tỷ lệ):** ${d.winner.key} vẫn được chọn trong ${sens.held}/${sens.n} trường hợp. `
      + `Trường hợp sát nhất: ${sens.worst.tc} ${sens.worst.d > 0 ? '+' : '−'}10, ${d.winner.key} ${sens.worst.lead >= 0 ? 'dẫn' : 'kém'} ${fmt(Math.abs(sens.worst.lead))} điểm`
      + (sens.worst.winner !== d.winner ? ` và ${sens.worst.winner.key} được chọn.` : sens.worst.tie ? ' (vào vùng hòa, vẫn thắng nhờ TC-1).' : '.'),
  ];
  const p = path.join(ROOT, 'adr', a.file);
  if (fs.existsSync(p)) {
    const s = fs.readFileSync(p, 'utf8');
    const re = /(<!-- scores:start -->\r?\n)[\s\S]*?(\r?\n<!-- scores:end -->)/;
    if (!re.test(s)) throw new Error(`${a.file} thiếu dấu <!-- scores:start/end -->`);
    fs.writeFileSync(p, s.replace(re, `$1${lines.join('\n')}$2`), 'utf8');
  }
  console.log(`\n## ${a.id}\n${lines.join('\n')}`);
  for (const c of sens.cases) console.log(`   ${c.tc} ${c.d > 0 ? '+' : '-'}10: chọn ${c.winner.key}${c.tie ? ' (hòa, phân xử)' : ''}, ${d.winner.key} dẫn ${fmt(c.lead)}`);
}

// ---- Bảng LaTeX cho Chương 7 ----
const tex = [
  '% Sinh tự động bởi tools/score-adr.mjs. Không sửa tay.',
  '\\begin{tabularx}{\\textwidth}{l Y r r r r r r}',
  '\\toprule',
  '& \\textbf{Phương án} & \\textbf{TC-1} & \\textbf{TC-2} & \\textbf{TC-3} & \\textbf{TC-4} & \\textbf{TC-5} & \\textbf{Tổng} \\\\',
  '& \\textit{Trọng số} & 30\\% & 20\\% & 20\\% & 15\\% & 15\\% & \\\\',
];
for (const { a, d } of results) {
  tex.push('\\midrule');
  a.options.forEach((o, k) => {
    const b = (x) => (o === d.winner ? `\\textbf{${x}}` : x);
    tex.push(`${k === 0 ? a.id : ''} & ${b(`${o.key}. ${o.name}`)} & ${o.s.join(' & ')} & ${b(fmt(total(o.s)))} \\\\`);
  });
}
tex.push('\\bottomrule', '\\end{tabularx}');
const sensTex = [
  '% Sinh tự động bởi tools/score-adr.mjs. Không sửa tay.',
  '\\begin{tabularx}{\\textwidth}{l l r Y}',
  '\\toprule',
  '\\textbf{ADR} & \\textbf{Chọn} & \\textbf{Giữ được} & \\textbf{Trường hợp sát nhất khi đổi một trọng số \\(\\pm\\)10 điểm phần trăm} \\\\',
  '\\midrule',
  ...results.map(({ a, d, sens }) => `${a.id} & ${d.winner.key}${d.tie ? ' (hòa, quyết theo TC-1)' : ''} & ${sens.held}/${sens.n} & ${sens.worst.tc} ${sens.worst.d > 0 ? '+' : '\\(-\\)'}10: ${d.winner.key} ${sens.worst.lead >= 0 ? 'vẫn dẫn' : 'kém'} ${fmt(Math.abs(sens.worst.lead))} điểm${sens.worst.winner !== d.winner ? `, ${sens.worst.winner.key} được chọn` : ''} \\\\`),
  '\\bottomrule',
  '\\end{tabularx}',
];
const out = path.join(ROOT, 'report/figures/gen');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'adr-scores.tex'), tex.join('\n') + '\n', 'utf8');
fs.writeFileSync(path.join(out, 'adr-sensitivity.tex'), sensTex.join('\n') + '\n', 'utf8');

// ---- Toàn văn ADR cho Phụ lục C (sinh từ adr/*.md sau khi đã điền bảng điểm) ----
const full = ['% Sinh tự động bởi tools/score-adr.mjs từ adr/*.md. Không sửa tay: sửa file .md rồi chạy lại.',
  '\\begingroup\\sloppy'];
for (const a of ADRS) {
  const md = fs.readFileSync(path.join(ROOT, 'adr', a.file), 'utf8');
  full.push(md2tex(md, { sectionLabel: `app:${a.id.toLowerCase().replace('-', '')}` }), '\\clearpage');
}
full.push('\\endgroup');
fs.writeFileSync(path.join(out, 'adr-full.tex'), full.join('\n') + '\n', 'utf8');
console.log('\nreport/figures/gen: adr-scores.tex, adr-sensitivity.tex, adr-full.tex');
