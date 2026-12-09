// Chuyển phần Markdown đơn giản dùng trong adr/*.md sang LaTeX cho phụ lục báo cáo.
// Hỗ trợ: tiêu đề #..###, đoạn văn, danh sách - và 1. (lồng một mức), bảng GFM, **đậm**, *nghiêng*, `mã`.

const BS = '\u0000BS\u0000';
export function escTex(s) {
  return s
    .replace(/\\/g, BS)
    .replace(/([{}$&#%_])/g, '\\$1')
    .replace(/\^/g, '\\^{}')
    .replace(/~/g, '\\textasciitilde{}')
    .split(BS).join('\\textbackslash{}')
    .replace(/▶/g, '$\\blacktriangleright$'); // Times New Roman không có glyph U+25B6
}

// `mã` được thay bằng dấu giữ chỗ trước, để **đậm** và *nghiêng* bọc được cả cụm có mã bên trong
const HOLD = '\u0001';
export function inline(s) {
  const codes = [];
  const held = s.replace(/`([^`]+)`/g, (_, c) => `${HOLD}${codes.push(c) - 1}${HOLD}`);
  return escTex(held)
    .replace(/"([^"]+)"/g, '``$1\'\'')
    .replace(/\*\*(.+?)\*\*/g, '\\textbf{$1}')
    .replace(/(^|[^*\w])\*(?!\s)(.+?)\*(?!\w)/g, '$1\\emph{$2}')
    // Mã dài (ERR_CAPACITY_FULL, docs/glossary.md) được phép xuống dòng sau _ và /
    .replace(new RegExp(`${HOLD}(\\d+)${HOLD}`, 'g'), (_, k) =>
      `\\texttt{${escTex(codes[k]).replace(/\\_/g, '\\_\\allowbreak{}').replace(/\//g, '/\\allowbreak{}')}}`);
}

// Tách cột tại | không có \ đứng trước; \| trong ô (kiểu hợp `A` \| `B`) là ký tự |
const cells = (line) => line.trim().replace(/^\||(?<!\\)\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));

// Bảng dài (phụ lục): longtable ngắt được qua trang, độ rộng cột chia theo độ dài nội dung
function longTable(head, body) {
  const plain = (s) => (s ?? '').replace(/[*`]/g, '');
  const col = (j) => [head[j], ...body.map((r) => r[j])].map(plain);
  // Mỗi cột ít nhất đủ rộng cho từ dài nhất (mã như GD-01, DeliveryAttempt không được ngắt), phần còn lại chia theo độ dài
  const CH = 0.0145; // độ rộng một ký tự \small so với \linewidth (ước lượng, chữ đơn cách rộng hơn chữ thường)
  const minW = head.map((_, j) => Math.max(...col(j).flatMap((s) => s.split(/\s+/)).map((w) => w.length)) * CH + 0.012);
  const want = head.map((_, j) => Math.min(48, Math.max(5, ...col(j).map((s) => s.length))));
  const rest = Math.max(0, 1 - minW.reduce((a, b) => a + b, 0));
  const wsum = want.reduce((a, b) => a + b, 0);
  const frac = minW.map((m, j) => m + rest * want[j] / wsum);
  const fsum = frac.reduce((a, b) => a + b, 0);
  const n = head.length;
  const spec = frac.map((f) => `>{\\raggedright\\arraybackslash}p{${(f / fsum).toFixed(3)}\\dimexpr\\linewidth-${2 * n}\\tabcolsep\\relax}`).join('');
  const hrow = head.map((h) => `\\textbf{${inline(h)}}`).join(' & ') + ' \\\\';
  return [
    '{\\small\\setstretch{1.05}',
    `\\begin{longtable}{@{}${spec}@{}}`,
    '\\toprule', hrow, '\\midrule', '\\endfirsthead',
    '\\toprule', hrow, '\\midrule', '\\endhead',
    ...body.map((r) => head.map((_, j) => inline(r[j] ?? '')).join(' & ') + ' \\\\'),
    '\\bottomrule',
    '\\end{longtable}}',
  ];
}

function table(rows, long = false) {
  const head = cells(rows[0]);
  const align = cells(rows[1]).map((a) => (/:$/.test(a) ? 'r' : null));
  const body = rows.slice(2).map(cells);
  if (long) return longTable(head, body);
  const spec = head.map((h, j) => {
    if (align[j]) return align[j];
    const longest = Math.max(h.length, ...body.map((r) => (r[j] ?? '').replace(/[*`]/g, '').length));
    return longest <= 14 ? 'l' : 'Y';
  });
  if (!spec.includes('Y')) spec[spec.length - 1] = 'Y';
  return [
    '\\par\\smallskip\\noindent',
    `\\begin{tabularx}{\\linewidth}{${spec.join(' ')}}`,
    '\\toprule',
    head.map((h) => `\\textbf{${inline(h)}}`).join(' & ') + ' \\\\',
    '\\midrule',
    ...body.map((r) => head.map((_, j) => inline(r[j] ?? '')).join(' & ') + ' \\\\'),
    '\\bottomrule',
    '\\end{tabularx}\\par\\smallskip',
  ];
}

// Tùy chọn: longTables (bảng ngắt trang), headings (lệnh cho #, ##, ###). Mặc định giữ nguyên bản in ADR.
export function md2tex(md, { sectionLabel, longTables = false, headings = ['\\section', '\\subsection*', '\\subsubsection*'] } = {}) {
  const lines = md.replace(/\r\n/g, '\n').replace(/<!--[^\n]*-->\n?/g, '').split('\n');
  const out = [];
  const lists = []; // [{ indent, env }]
  let para = [];
  const flush = () => { if (para.length) { out.push(para.join(' '), ''); para = []; } };
  const closeLists = (toIndent = -1) => {
    while (lists.length && lists[lists.length - 1].indent > toIndent) out.push(`\\end{${lists.pop().env}}`);
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) {
      flush();
      const next = lines.slice(i + 1).find((l) => l.trim());
      if (lists.length && !(next && /^\s+\S/.test(next))) closeLists();
      continue;
    }
    let m;
    if ((m = /^(#{1,3})\s+(.*)$/.exec(line))) {
      flush(); closeLists();
      const cmd = headings[m[1].length - 1];
      out.push(`${cmd}{${inline(m[2])}}` + (m[1].length === 1 && sectionLabel ? `\\label{${sectionLabel}}` : ''));
      continue;
    }
    if (/^\s*\|/.test(line)) {
      flush(); closeLists();
      const rows = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(lines[i++]);
      i--;
      out.push(...table(rows, longTables));
      continue;
    }
    if ((m = /^(\s*)([-*]|\d+\.)\s+(.*)$/.exec(line))) {
      flush();
      const indent = m[1].length;
      const env = /\d/.test(m[2]) ? 'enumerate' : 'itemize';
      closeLists(indent);
      const top = lists[lists.length - 1];
      if (!top || top.indent < indent) { out.push(`\\begin{${env}}`); lists.push({ indent, env }); }
      out.push(`\\item ${inline(m[3])}`);
      continue;
    }
    if (lists.length && /^\s+\S/.test(line)) {
      // Đoạn tiếp theo của một mục: thuộc về danh sách có thụt lề nhỏ hơn thụt lề của đoạn
      closeLists(line.length - line.trimStart().length - 1);
      out.push(`\\par ${inline(line.trim())}`);
      continue;
    }
    closeLists();
    para.push(inline(line.trim()));
  }
  flush(); closeLists();
  return out.join('\n');
}
