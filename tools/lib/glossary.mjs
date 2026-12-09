// Đọc bảng Markdown trong docs/ thành từ điển mã → { name, type, of }.
// glossary.md là nguồn chuẩn; requirements.md chỉ bổ sung mã chưa có (SH-01..08).
import fs from 'node:fs';
import path from 'node:path';

const NAME_COLS = ['Tên hiển thị', 'Tên', 'Stakeholder'];
const TYPE_COLS = ['Loại ArchiMate', 'Loại BPMN', 'Loại'];
export const CODE_RE = /^[A-Z][A-Z0-9]*(?:-[A-Z0-9]+(?:\.[0-9]+)?)*$/;

const splitRow = (line) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
const clean = (s) => (s ?? '').replace(/`/g, '').replace(/\*\*/g, '').trim();

export function parseMarkdownTables(text) {
  const lines = text.split(/\r?\n/);
  const tables = [];
  for (let i = 0; i < lines.length; i++) {
    const isRow = lines[i].trim().startsWith('|');
    const isSep = i + 1 < lines.length && /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1]);
    if (!isRow || !isSep) continue;
    const header = splitRow(lines[i]).map(clean);
    const rows = [];
    i += 2;
    while (i < lines.length && lines[i].trim().startsWith('|')) {
      const cells = splitRow(lines[i]).map(clean);
      const row = {};
      header.forEach((h, k) => { row[h] = cells[k] ?? ''; });
      rows.push({ cells, row });
      i++;
    }
    tables.push({ header, rows });
    i--;
  }
  return tables;
}

export function loadGlossary(root) {
  const map = new Map();
  for (const file of ['docs/requirements.md', 'docs/glossary.md']) {
    const text = fs.readFileSync(path.join(root, file), 'utf8');
    for (const { header, rows } of parseMarkdownTables(text)) {
      const nameCol = NAME_COLS.find((h) => header.includes(h));
      if (!nameCol) continue;
      const typeCol = TYPE_COLS.find((h) => header.includes(h));
      for (const { cells, row } of rows) {
        const code = cells[0];
        if (!CODE_RE.test(code)) continue;
        const entry = { code, name: row[nameCol], type: typeCol ? row[typeCol] : '', of: row['Thuộc'] ?? '', file };
        if (file.endsWith('glossary.md') || !map.has(code)) map.set(code, entry);
      }
    }
  }
  return map;
}
