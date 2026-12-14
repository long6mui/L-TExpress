#!/usr/bin/env node
// Sinh models/lastmile.archimate (Archi 5.x, 7 view) và 3 file models/bpmn/*.bpmn (Camunda Modeler 5.x).
// Tên hiển thị đọc từ docs/glossary.md; script chỉ khai báo mã, loại, quan hệ và vị trí lưới.
// Chạy: node tools/gen-models.mjs   (sau đó: node tools/check-models.mjs)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadGlossary, parseMarkdownTables } from './lib/glossary.mjs';
import { esc, attrs } from './lib/xml.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const G = loadGlossary(ROOT);
const nameOf = (code) => {
  const e = G.get(code);
  if (!e) throw new Error(`Mã ${code} chưa có trong docs/glossary.md`);
  return e.name;
};
const label = (code) => `${code} ${nameOf(code)}`;
const seq = (prefix, a, b, pad = 2) => Array.from({ length: b - a + 1 }, (_, k) => `${prefix}${String(a + k).padStart(pad, '0')}`);

// ====================================================================================
// 1. ArchiMate
// ====================================================================================
export const ARCHI_TYPES = {
  Stakeholder: seq('SH-', 1, 8),
  Driver: seq('DRV-', 1, 3),
  Assessment: seq('AST-', 1, 2),
  Goal: seq('GOAL-', 1, 3),
  Outcome: seq('OUT-', 1, 2),
  Principle: seq('PRI-', 1, 2),
  Constraint: seq('CON-', 1, 2),
  Requirement: ['R1', 'R2', 'R3', 'R4'],
  BusinessActor: ['ACT-SHOP', 'ACT-KH', 'ACT-LT'],
  BusinessRole: ['ROLE-DP', 'ROLE-SP', 'ROLE-KHO', 'ROLE-CSKH', 'ROLE-QL'],
  BusinessProcess: [...seq('BP-', 1, 3), ...seq('BL-', 1, 3)],
  BusinessService: seq('BS-', 1, 4),
  Representation: ['BL-06'],
  ApplicationComponent: [...seq('AC-', 1, 7), 'AC-EXT-01', 'AC-EXT-02', 'BL-04', 'BL-05'],
  ApplicationService: seq('AS-', 1, 14),
  DataObject: ['DO-ORDER', 'DO-SHIFT', 'DO-LEDGER', 'DO-ROUTE', 'DO-ATTEMPT', 'DO-POD', 'DO-COLLECT',
    'DO-BUDGET', 'DO-POLICY', 'DO-EVENT', 'DO-RECEIPT'],
  Node: ['TN-01', 'TN-05'],
  SystemSoftware: ['TN-02', 'TN-03'],
  Device: ['TN-04'],
  Plateau: ['PL-0', 'PL-1', 'PL-2', 'PL-3'],
  Gap: seq('GAP-', 1, 6),
  WorkPackage: seq('WP-', 1, 4),
};

export const FOLDER_OF = {
  Stakeholder: 'motivation', Driver: 'motivation', Assessment: 'motivation', Goal: 'motivation', Outcome: 'motivation',
  Principle: 'motivation', Constraint: 'motivation', Requirement: 'motivation',
  BusinessActor: 'business', BusinessRole: 'business', BusinessProcess: 'business', BusinessService: 'business',
  Representation: 'business',
  ApplicationComponent: 'application', ApplicationService: 'application', DataObject: 'application',
  Node: 'technology', SystemSoftware: 'technology', Device: 'technology',
  Plateau: 'implementation_migration', Gap: 'implementation_migration', WorkPackage: 'implementation_migration',
};

const FOLDERS = [
  ['strategy', 'Strategy'], ['business', 'Business'], ['application', 'Application'],
  ['technology', 'Technology & Physical'], ['motivation', 'Motivation'],
  ['implementation_migration', 'Implementation & Migration'], ['other', 'Other'],
  ['relations', 'Relations'], ['diagrams', 'Views'],
];

const typeOf = new Map();
for (const [t, codes] of Object.entries(ARCHI_TYPES)) for (const c of codes) typeOf.set(c, t);
const elId = (code) => `id-${code}`;

// Quan hệ: [loại, nguồn, đích, thuộc tính phụ]
const REL = {
  assoc: 'AssociationRelationship', infl: 'InfluenceRelationship', real: 'RealizationRelationship',
  assign: 'AssignmentRelationship', serve: 'ServingRelationship', access: 'AccessRelationship',
  trig: 'TriggeringRelationship', flow: 'FlowRelationship', aggr: 'AggregationRelationship',
};
const relations = new Map();
function rel(kind, src, tgt, extra = {}) {
  const type = REL[kind];
  const key = `${type}|${src}|${tgt}`;
  if (!relations.has(key)) {
    relations.set(key, { id: `id-rel-${String(relations.size + 1).padStart(3, '0')}`, type, src, tgt, extra });
  }
  return key;
}
const READ = { accessType: '1' };
const RW = { accessType: '3' };

// Bố cục lưới: phần tử W×H, cột cách CX, hàng cách RY (khoảng trống giữa hai hàng = RY − H dành cho đường nối).
const W = 180, H = 70, X0 = 40, Y0 = 40;

// transpose: hàng của lưới thành cột dọc trên hình (dùng cho view có nhiều phần tử mỗi lớp). Bố cục và định tuyến
// tính trong không gian "ảo" có hộp xoay (H×W), rồi hoán đổi x/y khi ghi ra file.
function view(id, name, { cx = 220, ry = 180, rows, links, transpose = false }) {
  const nodes = new Map();
  rows.forEach((row, r) => {
    for (const [code, col] of row) nodes.set(code, { code, x: Math.round(X0 + col * cx), y: Y0 + r * ry, row: r });
  });
  return { id, name, ry, nodes, links, transpose, bw: transpose ? H : W, bh: transpose ? W : H };
}

// Hàng giãn đều: n phần tử chia đều cùng một bề rộng (dùng cho view nhiều phần tử)
const stretch = (codes, totalCols) => codes.map((c, i) => [c, (i + 0.5) * (totalCols / codes.length) - 0.5]);

const V = [];

// ---- V1 Motivation ----
// Năm cột để hình đặt dọc trên trang A4. Tám stakeholder chia hai hàng: hàng trên là nhóm của DRV-01 và DRV-02,
// hàng dưới (lệch sang phải) là nhóm của DRV-03. DRV-01, DRV-02 đứng ở nửa cột để đường từ hàng trên đi lọt khe
// bên trái của hàng stakeholder thứ hai.
V.push(view('id-view-1', 'V1 Motivation – Động lực, mục tiêu và yêu cầu', {
  rows: [
    [['SH-03', 0], ['SH-04', 1], ['SH-01', 2], ['SH-07', 3], ['SH-08', 4]],
    [['SH-02', 2], ['SH-05', 3], ['SH-06', 4]],
    [['DRV-01', 0.5], ['DRV-02', 1.5], ['DRV-03', 4]],
    // Assessment đứng cùng hàng với Goal: 4 quan hệ influence AST × GOAL không bắt chéo trong cùng một dải
    [['AST-01', 0], ['GOAL-01', 1], ['GOAL-02', 2], ['AST-02', 3], ['GOAL-03', 4]],
    // OUT-02 và R1 lùi về cột 0 để cột 1 trống: đường R4 → GOAL-01 đi thẳng lên GOAL-01, không cắt OUT-02
    [['OUT-02', 0], ['OUT-01', 2]],
    [['R1', 0], ['R2', 2], ['R3', 3], ['R4', 4]],
    [['PRI-01', 0], ['CON-01', 1], ['PRI-02', 2], ['CON-02', 3]],
  ],
  links: [
    rel('assoc', 'SH-03', 'DRV-01'), rel('assoc', 'SH-04', 'DRV-01'),
    rel('assoc', 'SH-01', 'DRV-02'), rel('assoc', 'SH-07', 'DRV-02'), rel('assoc', 'SH-08', 'DRV-02'),
    rel('assoc', 'SH-02', 'DRV-03'), rel('assoc', 'SH-05', 'DRV-03'), rel('assoc', 'SH-06', 'DRV-03'),
    rel('assoc', 'DRV-01', 'AST-01'), rel('assoc', 'DRV-02', 'AST-01'),
    rel('assoc', 'DRV-01', 'AST-02'), rel('assoc', 'DRV-02', 'AST-02'),
    rel('infl', 'AST-01', 'GOAL-01'), rel('infl', 'AST-01', 'GOAL-02'),
    rel('infl', 'AST-02', 'GOAL-01'), rel('infl', 'AST-02', 'GOAL-02'),
    rel('infl', 'DRV-03', 'GOAL-03'),
    rel('real', 'OUT-02', 'GOAL-01'), rel('real', 'OUT-01', 'GOAL-02'),
    rel('real', 'R1', 'OUT-02'), rel('real', 'R2', 'OUT-01'),
    rel('real', 'R3', 'GOAL-03'), rel('real', 'R4', 'GOAL-03'), rel('real', 'R4', 'GOAL-01'),
    rel('infl', 'PRI-01', 'R1'), rel('infl', 'CON-01', 'R1'),
    rel('infl', 'PRI-02', 'R2'), rel('infl', 'CON-02', 'R2'),
  ],
}));

// ---- V2 Business hiện trạng (PL-0) ----
V.push(view('id-view-2', 'V2 Business hiện trạng (PL-0) – Excel, Zalo, sổ tay', {
  rows: [
    [['ACT-LT', 2]],
    [['ROLE-DP', 0], ['ROLE-SP', 2], ['ROLE-KHO', 4]],
    [['BL-01', 0], ['BL-02', 2], ['BL-03', 4]],
    [['BL-04', 0], ['DRV-01', 1], ['BL-05', 2], ['DRV-02', 3], ['BL-06', 4], ['DRV-03', 5]],
  ],
  links: [
    rel('assign', 'ACT-LT', 'ROLE-DP'), rel('assign', 'ACT-LT', 'ROLE-SP'), rel('assign', 'ACT-LT', 'ROLE-KHO'),
    rel('assign', 'ROLE-DP', 'BL-01'), rel('assign', 'ROLE-SP', 'BL-02'), rel('assign', 'ROLE-KHO', 'BL-03'),
    rel('trig', 'BL-01', 'BL-02'), rel('trig', 'BL-02', 'BL-03'),
    rel('serve', 'BL-04', 'BL-01'), rel('serve', 'BL-05', 'BL-02'), rel('access', 'BL-03', 'BL-06'),
    rel('assoc', 'DRV-01', 'BL-01'), rel('assoc', 'DRV-02', 'BL-02'), rel('assoc', 'DRV-03', 'BL-03'),
  ],
}));

// ---- V3 Business đích ----
V.push(view('id-view-3', 'V3 Business đích – Vai trò, quy trình, dịch vụ nghiệp vụ', {
  rows: [
    [['ACT-LT', 2.5]],
    [['ROLE-DP', 0], ['ROLE-SP', 1.5], ['ROLE-KHO', 2.5], ['ROLE-CSKH', 3.5], ['ROLE-QL', 4.5]],
    [['BP-01', 0], ['BP-02', 2], ['BP-03', 4]],
    [['BS-01', 1], ['BS-04', 2], ['BS-03', 3], ['BS-02', 4]],
    [['ACT-SHOP', 1.5], ['ACT-KH', 3]],
  ],
  links: [
    ...['ROLE-DP', 'ROLE-SP', 'ROLE-KHO', 'ROLE-CSKH', 'ROLE-QL'].map((r) => rel('assign', 'ACT-LT', r)),
    rel('assign', 'ROLE-DP', 'BP-01'), rel('assign', 'ROLE-SP', 'BP-02'), rel('assign', 'ROLE-KHO', 'BP-02'),
    rel('assign', 'ROLE-KHO', 'BP-03'), rel('assign', 'ROLE-CSKH', 'BP-03'), rel('assign', 'ROLE-QL', 'BP-03'),
    rel('trig', 'BP-01', 'BP-02'), rel('trig', 'BP-02', 'BP-03'), rel('trig', 'BP-03', 'BP-01'),
    rel('real', 'BP-01', 'BS-01'), rel('real', 'BP-02', 'BS-01'), rel('real', 'BP-02', 'BS-04'),
    rel('real', 'BP-02', 'BS-03'), rel('real', 'BP-03', 'BS-03'), rel('real', 'BP-03', 'BS-02'),
    rel('serve', 'BS-01', 'ACT-SHOP'), rel('serve', 'BS-01', 'ACT-KH'), rel('serve', 'BS-02', 'ACT-KH'),
    rel('serve', 'BS-03', 'ACT-SHOP'), rel('serve', 'BS-04', 'ACT-SHOP'), rel('serve', 'BS-04', 'ACT-KH'),
  ],
}));

// ---- V4 Application Cooperation + Data Object ----
const AC_ROW = ['AC-EXT-01', 'AC-01', 'AC-04', 'AC-03', 'AC-02', 'AC-05', 'AC-06', 'AC-EXT-02', 'AC-07'];
const AS_ROW = ['AS-13', 'AS-07', 'AS-08', 'AS-09', 'AS-02', 'AS-03', 'AS-14', 'AS-12', 'AS-01', 'AS-04', 'AS-11', 'AS-05', 'AS-06', 'AS-10'];
const DO_ROW = ['DO-ORDER', 'DO-RECEIPT', 'DO-COLLECT', 'DO-EVENT', 'DO-ATTEMPT', 'DO-POD', 'DO-ROUTE', 'DO-LEDGER',
  'DO-SHIFT', 'DO-BUDGET', 'DO-POLICY'];
const REALIZE = { // AS ← AC theo cột Component của glossary mục 3.2
  'AS-01': ['AC-02'], 'AS-02': ['AC-01'], 'AS-03': ['AC-01'], 'AS-04': ['AC-01', 'AC-05'], 'AS-05': ['AC-05', 'AC-02'],
  'AS-06': ['AC-05'], 'AS-07': ['AC-01'], 'AS-08': ['AC-01'], 'AS-09': ['AC-01'], 'AS-10': ['AC-07'],
  'AS-11': ['AC-05', 'AC-02'], 'AS-12': ['AC-03'], 'AS-13': ['AC-01'], 'AS-14': ['AC-01'],
};
// Cạnh truy cập theo lệnh ghi thật của prototype (domain/orderStateMachine.js): ai đổi trạng thái đơn thì ghi DO-ORDER,
// ai cộng/trừ chi phí giao lại thì ghi DO-BUDGET (AS-02 trừ lượt, AS-05 hoàn lượt khi khách khiếu nại, AS-14 hoàn lượt hủy).
const ACCESS = [
  ['AS-01', 'DO-LEDGER', RW], ['AS-01', 'DO-ORDER'], ['AS-01', 'DO-SHIFT', READ],
  ['AS-02', 'DO-ORDER'], ['AS-02', 'DO-ATTEMPT'], ['AS-02', 'DO-BUDGET', RW],
  ['AS-03', 'DO-POD'], ['AS-03', 'DO-COLLECT'], ['AS-03', 'DO-ORDER'],
  ['AS-04', 'DO-ORDER'], ['AS-04', 'DO-ATTEMPT'], ['AS-04', 'DO-BUDGET', RW], ['AS-04', 'DO-POLICY', READ],
  ['AS-05', 'DO-LEDGER', RW], ['AS-05', 'DO-ORDER'], ['AS-05', 'DO-ATTEMPT'], ['AS-05', 'DO-BUDGET', RW],
  ['AS-06', 'DO-ORDER'], ['AS-06', 'DO-BUDGET', RW], ['AS-07', 'DO-ORDER'],
  ['AS-08', 'DO-ORDER'], ['AS-08', 'DO-RECEIPT'], ['AS-08', 'DO-COLLECT'],
  ['AS-09', 'DO-EVENT', READ], ['AS-10', 'DO-ORDER', READ], ['AS-10', 'DO-ATTEMPT', READ], ['AS-10', 'DO-BUDGET', READ],
  ['AS-10', 'DO-LEDGER', READ], ['AS-10', 'DO-EVENT', READ],
  ['AS-11', 'DO-POLICY'], ['AS-11', 'DO-SHIFT'], ['AS-11', 'DO-LEDGER'],
  ['AS-12', 'DO-ORDER', READ], ['AS-12', 'DO-SHIFT', READ], ['AS-12', 'DO-ROUTE', RW], ['AS-13', 'DO-ORDER'],
  ['AS-14', 'DO-ORDER'], ['AS-14', 'DO-ATTEMPT'], ['AS-14', 'DO-BUDGET', RW],
];
V.push(view('id-view-4', 'V4 Application Cooperation – Thành phần, dịch vụ ứng dụng, dữ liệu', {
  // Ba lớp thành ba cột dọc (thành phần | dịch vụ | dữ liệu) để hình gần vuông, đặt vừa trang A4 dọc
  transpose: true, cx: 100, ry: 480,
  rows: [stretch(AC_ROW, 14), stretch(AS_ROW, 14), stretch(DO_ROW, 14)],
  links: [
    rel('flow', 'AC-EXT-01', 'AC-01'), rel('flow', 'AC-05', 'AC-06'), rel('serve', 'AC-EXT-02', 'AC-06'),
    ...Object.entries(REALIZE).flatMap(([as, acs]) => acs.map((ac) => rel('real', ac, as))),
    rel('serve', 'AS-02', 'AC-04'), rel('serve', 'AS-03', 'AC-04'), rel('serve', 'AS-04', 'AC-04'),
    ...ACCESS.map(([as, d, x]) => rel('access', as, d, x ?? {})),
  ],
}));

// ---- V5 Technology ----
V.push(view('id-view-5', 'V5 Technology – Hạ tầng triển khai', {
  // Xoay thành cột dọc như V4 để hình gần vuông
  transpose: true, cx: 110, ry: 480,
  rows: [
    [['AC-01', 0], ['AC-02', 1], ['AC-03', 2], ['AC-05', 3], ['AC-06', 4], ['AC-07', 5], ['AC-04', 6], ['AC-EXT-02', 7]],
    [['TN-01', 2.5], ['TN-04', 6]],
    [['TN-02', 1.5], ['TN-03', 3.5], ['TN-05', 7]],
  ],
  links: [
    ...['AC-01', 'AC-02', 'AC-03', 'AC-05', 'AC-06', 'AC-07'].map((ac) => rel('serve', 'TN-01', ac)),
    rel('serve', 'TN-04', 'AC-04'), rel('serve', 'TN-05', 'AC-EXT-02'),
    rel('serve', 'TN-02', 'TN-01'), rel('serve', 'TN-03', 'TN-01'), rel('serve', 'TN-05', 'TN-01'),
    rel('serve', 'TN-01', 'TN-04'),
  ],
}));

// ---- V6 Implementation & Migration ----
// Bốn cột dọc như V4, V5 (Gap | Plateau | Work Package | thành phần), thời gian chạy từ trên xuống.
// Plateau đứng giữa các phần tử nó gom; WP đặt ở nửa hàng để đường aggregation Plateau → phần tử đi lọt khe.
V.push(view('id-view-6', 'V6 Implementation & Migration – Plateau, Gap, Work Package', {
  transpose: true, cx: 110, ry: 320,
  rows: [
    [['GAP-01', 1], ['GAP-02', 2], ['GAP-03', 3], ['GAP-04', 4], ['GAP-05', 5.5], ['GAP-06', 6.5]],
    [['PL-0', 0.5], ['PL-1', 2.5], ['PL-2', 4.5], ['PL-3', 7]],
    [['WP-01', 1.5], ['WP-02', 3.5], ['WP-03', 5.5], ['WP-04', 6.5]],
    [['BL-04', 0], ['BL-05', 1], ['AC-01', 2], ['AC-04', 3], ['AC-02', 4], ['AC-03', 5], ['AC-05', 6], ['AC-06', 7], ['AC-07', 8]],
  ],
  links: [
    rel('trig', 'PL-0', 'PL-1'), rel('trig', 'PL-1', 'PL-2'), rel('trig', 'PL-2', 'PL-3'),
    rel('trig', 'WP-01', 'WP-02'), rel('trig', 'WP-02', 'WP-03'), rel('trig', 'WP-03', 'WP-04'),
    rel('assoc', 'WP-01', 'PL-1'), rel('assoc', 'WP-02', 'PL-2'), rel('assoc', 'WP-03', 'PL-3'), rel('assoc', 'WP-04', 'PL-3'),
    ...[['GAP-01', 'PL-0', 'PL-1'], ['GAP-02', 'PL-0', 'PL-1'], ['GAP-03', 'PL-1', 'PL-2'], ['GAP-04', 'PL-1', 'PL-2'],
      ['GAP-05', 'PL-2', 'PL-3'], ['GAP-06', 'PL-2', 'PL-3']].flatMap(([g, a, b]) => [rel('assoc', g, a), rel('assoc', g, b)]),
    rel('aggr', 'PL-0', 'BL-04'), rel('aggr', 'PL-0', 'BL-05'),
    rel('aggr', 'PL-1', 'AC-01'), rel('aggr', 'PL-1', 'AC-04'),
    rel('aggr', 'PL-2', 'AC-02'), rel('aggr', 'PL-2', 'AC-03'),
    rel('aggr', 'PL-3', 'AC-05'), rel('aggr', 'PL-3', 'AC-06'), rel('aggr', 'PL-3', 'AC-07'),
  ],
}));

// ---- V7 Truy vết xuyên tầng: yêu cầu ← quy trình ← dịch vụ ứng dụng ----
// Quy trình realize yêu cầu theo hàng BPMN của bảng truy vết (docs/traceability.md, Bảng 8.4 báo cáo).
// Dịch vụ serve quy trình đọc từ cột AS của bảng task ở glossary mục 2.5, nên hình luôn khớp BPMN.
const TRACE_BP = { 'BP-01': ['R1', 'R3', 'R4'], 'BP-02': ['R3', 'R4'], 'BP-03': ['R2', 'R3', 'R4'] };
const taskTable = parseMarkdownTables(fs.readFileSync(path.join(ROOT, 'docs/glossary.md'), 'utf8'))
  .find((t) => t.header.includes('AS') && t.header.includes('Loại BPMN'));
const SERVES = [];
for (const { row } of taskTable.rows) {
  for (const as of row.AS.match(/AS-\d+/g) ?? []) if (!SERVES.some(([a, b]) => a === as && b === row['Thuộc'])) SERVES.push([as, row['Thuộc']]);
}
// Thứ tự dịch vụ theo quy trình được phục vụ, để đường nối ít cắt nhau
const V7_AS = ['AS-13', 'AS-01', 'AS-12', 'AS-02', 'AS-03', 'AS-04', 'AS-14', 'AS-08', 'AS-07', 'AS-06', 'AS-05'];
for (const [as] of SERVES) if (!V7_AS.includes(as)) throw new Error(`V7 thiếu ${as} (glossary mục 2.5)`);
V.push(view('id-view-7', 'V7 Truy vết xuyên tầng – Yêu cầu, quy trình, dịch vụ ứng dụng', {
  transpose: true, cx: 100, ry: 480,
  rows: [stretch(['R1', 'R3', 'R4', 'R2'], 11), stretch(['BP-01', 'BP-02', 'BP-03'], 11), stretch(V7_AS, 11)],
  links: [
    ...Object.entries(TRACE_BP).flatMap(([bp, rs]) => rs.map((r) => rel('real', bp, r))),
    ...SERVES.map(([as, bp]) => rel('serve', as, bp)),
  ],
}));

// Định tuyến vuông góc cho Archi: đường đi từ tâm nguồn, rẽ ở đường giữa của dải trống, vào tâm đích.
function layoutConnections(v) {
  const conns = [];
  const bands = new Map();
  v.links.forEach((key, k) => {
    const r = relations.get(key);
    const s = v.nodes.get(r.src);
    const t = v.nodes.get(r.tgt);
    if (!s || !t) throw new Error(`${v.name}: thiếu phần tử cho quan hệ ${key}`);
    const sc = { x: s.x + v.bw / 2, y: s.y + v.bh / 2 };
    const tc = { x: t.x + v.bw / 2, y: t.y + v.bh / 2 };
    const c = { id: `${v.id}-c${String(k + 1).padStart(3, '0')}`, rel: r, s, t, sc, tc, bend: null };
    const sameRow = s.row === t.row;
    const blocked = sameRow && [...v.nodes.values()].some((n) => n.row === s.row && n !== s && n !== t
      && n.x > Math.min(s.x, t.x) && n.x < Math.max(s.x, t.x));
    if (Math.abs(sc.x - tc.x) < 0.5 || (sameRow && !blocked)) {
      conns.push(c);
      return;
    }
    const gap = v.ry - v.bh;
    const down = sameRow ? true : t.row > s.row;
    const top = down ? s.y + v.bh : s.y - gap;
    const bandKey = `${top}`;
    if (!bands.has(bandKey)) bands.set(bandKey, { top, gap, items: [] });
    bands.get(bandKey).items.push(c);
    // Chân đứng chạm mép trên / mép dưới dải trống
    if (sameRow) { c.topX = [sc.x, tc.x]; c.botX = []; }
    else if (down) { c.topX = [sc.x]; c.botX = [tc.x]; }
    else { c.topX = [tc.x]; c.botX = [sc.x]; }
    c.key = Math.min(sc.x, tc.x);
    conns.push(c);
  });
  for (const b of bands.values()) {
    const order = bandOrder(b.items);
    order.forEach((c, k) => {
      const y = Math.round(b.top + ((k + 1) * b.gap) / (order.length + 1));
      c.bend = [{ x: c.sc.x, y }, { x: c.tc.x, y }];
    });
  }
  return conns;
}

// Xếp thứ tự đường ngang trong một dải: nếu chân trên của A trùng x với chân dưới của B thì A phải nằm cao hơn B,
// nếu không hai đoạn đứng sẽ chồng lên nhau. Sắp topo, hòa thì ưu tiên đường bắt đầu bên trái.
function bandOrder(items) {
  const same = (a, b) => a.some((x) => b.some((y) => Math.abs(x - y) < 0.5));
  const pairKey = (c) => [c.s.code, c.t.code].sort().join('|');
  const before = new Map(items.map((c) => [c, new Set()]));
  const indeg = new Map(items.map((c) => [c, 0]));
  for (const a of items) {
    for (const b of items) {
      if (a === b || pairKey(a) === pairKey(b)) continue;
      if (same(a.topX, b.botX) && !before.get(a).has(b)) { before.get(a).add(b); indeg.set(b, indeg.get(b) + 1); }
    }
  }
  const out = [];
  const left = new Set(items);
  while (left.size) {
    const ready = [...left].filter((c) => indeg.get(c) === 0);
    const pick = (ready.length ? ready : [...left]).sort((p, q) => p.key - q.key || p.id.localeCompare(q.id))[0];
    left.delete(pick);
    out.push(pick);
    for (const b of before.get(pick)) indeg.set(b, indeg.get(b) - 1);
  }
  return out;
}

function archimateXml() {
  for (const [t, codes] of Object.entries(ARCHI_TYPES)) for (const c of codes) nameOf(c);
  const out = [];
  out.push('<?xml version="1.0" encoding="UTF-8"?>');
  out.push(`<archimate:model xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:archimate="http://www.archimatetool.com/archimate"${attrs({ name: 'L&T Express Last-mile – Biến thể A + B', id: 'id-model-lt', version: '5.0.0' })}>`);
  for (const [type, fname] of FOLDERS) {
    const body = [];
    if (type === 'relations') {
      for (const r of relations.values()) {
        body.push(`    <element xsi:type="archimate:${r.type}"${attrs({ id: r.id, source: elId(r.src), target: elId(r.tgt), ...r.extra })}/>`);
      }
    } else if (type === 'diagrams') {
      for (const v of V) body.push(...diagramXml(v));
    } else {
      for (const [t, codes] of Object.entries(ARCHI_TYPES)) {
        if (FOLDER_OF[t] !== type) continue;
        for (const c of codes) {
          body.push(`    <element xsi:type="archimate:${t}"${attrs({ name: label(c), id: elId(c) })}>`);
          body.push(`      <property${attrs({ key: 'code', value: c })}/>`);
          body.push('    </element>');
        }
      }
    }
    const fa = attrs({ name: fname, id: `id-folder-${type}`, type });
    out.push(body.length ? `  <folder${fa}>\n${body.join('\n')}\n  </folder>` : `  <folder${fa}/>`);
  }
  out.push('</archimate:model>');
  return out.join('\n') + '\n';
}

function diagramXml(v) {
  const conns = layoutConnections(v);
  const objId = (code) => `${v.id}-${code}`;
  const P = (p) => (v.transpose ? { x: p.y, y: p.x } : p);
  const incoming = new Map();
  for (const c of conns) {
    const k = objId(c.t.code);
    if (!incoming.has(k)) incoming.set(k, []);
    incoming.get(k).push(c.id);
  }
  const lines = [`    <element xsi:type="archimate:ArchimateDiagramModel"${attrs({ name: v.name, id: v.id })}>`];
  for (const n of v.nodes.values()) {
    const oid = objId(n.code);
    lines.push(`      <child xsi:type="archimate:DiagramObject"${attrs({ id: oid, targetConnections: (incoming.get(oid) ?? []).join(' '), archimateElement: elId(n.code) })}>`);
    const pn = P(n);
    lines.push(`        <bounds${attrs({ x: pn.x, y: pn.y, width: W, height: H })}/>`);
    for (const c of conns.filter((q) => q.s === n)) {
      const a = attrs({ id: c.id, source: oid, target: objId(c.t.code), archimateRelationship: c.rel.id });
      if (!c.bend) {
        lines.push(`        <sourceConnection xsi:type="archimate:Connection"${a}/>`);
      } else {
        lines.push(`        <sourceConnection xsi:type="archimate:Connection"${a}>`);
        for (const p of c.bend) {
          const q = P(p), sc = P(c.sc), tc = P(c.tc);
          lines.push(`          <bendpoint${attrs({ startX: q.x - sc.x, startY: q.y - sc.y, endX: q.x - tc.x, endY: q.y - tc.y })}/>`);
        }
        lines.push('        </sourceConnection>');
      }
    }
    lines.push('      </child>');
  }
  lines.push('    </element>');
  return lines;
}

// ====================================================================================
// 2. BPMN
// ====================================================================================
const SIZE = {
  task: [140, 80], gateway: [50, 50], event: [36, 36],
};
const KIND = {
  start: ['startEvent', 'event'], msgStart: ['startEvent', 'event'], end: ['endEvent', 'event'], termEnd: ['endEvent', 'event'],
  msgCatch: ['intermediateCatchEvent', 'event'], timerCatch: ['intermediateCatchEvent', 'event'],
  boundaryTimer: ['boundaryEvent', 'event'], boundaryMsg: ['boundaryEvent', 'event'],
  userTask: ['userTask', 'task'], serviceTask: ['serviceTask', 'task'], businessRuleTask: ['businessRuleTask', 'task'],
  sendTask: ['sendTask', 'task'], xor: ['exclusiveGateway', 'gateway'], eventGw: ['eventBasedGateway', 'gateway'],
};
const ROWH = 120, POOL_X = 160, EXT_Y = 40, EXT_H = 70, POOL_Y = 160;
// Cột co giãn theo nội dung: hai hình kề nhau trong cùng một hàng (hoặc nối bằng luồng đi sang phải) cách nhau
// GAP pt tính từ mép, luồng có tên được nới thêm chỗ cho nhãn. Cột chỉ có sự kiện 36 pt hay gateway 50 pt vì thế
// hẹp hơn cột có task 140 pt. LANE_X là bề rộng hai dải tên pool + làn, MARGIN là lề trống đầu/cuối làn.
const GAP = 40, MINSTEP = 40, LANE_X = 60, MARGIN = 24, EDGE_LABEL = 48, SIDE_LABEL = 92;

export const BPMN_SPECS = [
  {
    file: 'BPMN-01-lap-ke-hoach-ca.bpmn', bp: 'BP-01', ext: 'ACT-SHOP',
    // message flow tới EV-01.2 đi qua khe giữa EV-01.1 và T-01.1: chừa chỗ cho nhãn dưới EV-01.1
    minStep: { 0.5: 64, 5: 230 },
    // khe sau G-01.1 rộng hơn để nhãn "Ca còn sức chứa?" nằm dưới–phải gateway, không chạm T-01.3
    // Nhánh "Còn chỗ" gập xuống hàng 2 của làn hệ thống; vòng phân lại (T-01.3 → M-01.2 → T-01.4) dựng đứng
    // ngay sau G-01.1 và quay về M-01.1 theo hàng trên của làn điều phối.
    lanes: [{ code: 'ROLE-DP', rows: 2 }, { code: 'SYS', rows: 2, suffix: ' (AC-02, AC-03)' }],
    nodes: [
      ['EV-01.1', 'msgStart', 'ROLE-DP', 0, 0], ['T-01.1', 'userTask', 'ROLE-DP', 0, 1],
      ['EV-01.2', 'msgStart', 'ROLE-DP', 1, 0.5], ['T-01.6', 'userTask', 'ROLE-DP', 1, 1],
      ['EV-01.3', 'msgStart', 'ROLE-DP', 1, 4], ['M-01.2', 'xor', 'ROLE-DP', 1, 5], ['T-01.4', 'userTask', 'ROLE-DP', 0, 5],
      ['M-01.1', 'xor', 'SYS', 0, 2], ['T-01.2', 'serviceTask', 'SYS', 0, 3], ['G-01.1', 'xor', 'SYS', 0, 4],
      ['T-01.3', 'serviceTask', 'SYS', 0, 5],
      ['T-01.5', 'serviceTask', 'SYS', 1, 4], ['EV-01.4', 'end', 'SYS', 1, 5],
    ],
    flows: [
      ['EV-01.1', 'T-01.1'], ['T-01.1', 'M-01.1'], ['EV-01.2', 'T-01.6'], ['T-01.6', 'M-01.1'],
      ['T-01.4', 'M-01.1', { mode: 'hv' }],
      ['M-01.1', 'T-01.2'], ['T-01.2', 'G-01.1'],
      ['G-01.1', 'T-01.5', { name: 'Còn chỗ', cond: '${reservationSucceeded}' }],
      ['G-01.1', 'T-01.3', { name: 'Hết chỗ', def: true }],
      ['T-01.3', 'M-01.2'], ['EV-01.3', 'M-01.2'], ['M-01.2', 'T-01.4'], ['T-01.5', 'EV-01.4'],
    ],
    msgs: [['ACT-SHOP', 'EV-01.1', 'Lô đơn (AC-EXT-01)'], ['ACT-SHOP', 'EV-01.2', 'Yêu cầu đổi hàng']],
  },
  {
    file: 'BPMN-02-giao-hang-pod.bpmn', bp: 'BP-02', ext: 'ACT-KH',
    // khe T-02.6 → G-02.1 đủ rộng để nhãn timer EV-02.7 (dưới T-02.6) không chạm luồng xuống T-02.3
    minStep: { 3: 320 },
    lanes: [{ code: 'ROLE-SP', rows: 3 }, { code: 'ROLE-KHO', rows: 2 }, { code: 'ROLE-DP', rows: 2 }],
    nodes: [
      // T-02.4 (thu hồi kiện cũ) đứng ngay dưới cổng gộp M-02.1 nên nhánh đơn đổi không cần cột riêng
      ['EV-02.1', 'start', 'ROLE-SP', 0, 0], ['T-02.1', 'userTask', 'ROLE-SP', 0, 1], ['T-02.6', 'userTask', 'ROLE-SP', 0, 2],
      ['G-02.1', 'xor', 'ROLE-SP', 0, 3], ['G-02.2', 'xor', 'ROLE-SP', 0, 4], ['M-02.1', 'xor', 'ROLE-SP', 0, 5],
      ['T-02.2', 'userTask', 'ROLE-SP', 0, 6], ['G-02.3', 'xor', 'ROLE-SP', 0, 7], ['EV-02.2', 'end', 'ROLE-SP', 0, 8],
      ['T-02.4', 'userTask', 'ROLE-SP', 1, 5],
      ['T-02.3', 'userTask', 'ROLE-SP', 2, 3], ['EV-02.3', 'end', 'ROLE-SP', 2, 4],
      ['T-02.5', 'userTask', 'ROLE-KHO', 0, 7], ['EV-02.4', 'end', 'ROLE-KHO', 1, 7],
      // #16: hết ca mà shipper chưa nhận hàng thì ngắt T-02.1, đơn về hàng chờ phân lại của BP-01
      ['EV-02.5', 'boundaryTimer', 'ROLE-SP', 0, 1, { attachedTo: 'T-02.1', date: '${shiftEnd}' }],
      ['EV-02.6', 'end', 'ROLE-SP', 1, 0],
      // #17: hết ca mà đơn đang giao chưa có kết quả thì điều phối đối soát (AS-14); timer không ngắt nên T-02.6 vẫn tiếp tục
      ['EV-02.7', 'boundaryTimer', 'ROLE-SP', 0, 2, { attachedTo: 'T-02.6', date: '${shiftEnd}', nonInterrupting: true }],
      ['T-02.7', 'userTask', 'ROLE-DP', 0, 3], ['G-02.4', 'xor', 'ROLE-DP', 0, 4], ['EV-02.9', 'termEnd', 'ROLE-DP', 0, 5],
      ['EV-02.8', 'end', 'ROLE-DP', 1, 4],
    ],
    flows: [
      ['EV-02.1', 'T-02.1'], ['T-02.1', 'T-02.6'], ['T-02.6', 'G-02.1'],
      ['G-02.1', 'G-02.2', { name: 'Giao được', cond: '${delivered}' }],
      ['G-02.1', 'T-02.3', { name: 'Không giao được', def: true }],
      ['G-02.2', 'T-02.4', { name: 'Đơn đổi', cond: "${orderType == 'EXCHANGE'}" }],
      ['G-02.2', 'M-02.1', { name: 'Đơn thường', def: true }],
      ['T-02.4', 'M-02.1'], ['M-02.1', 'T-02.2'],
      ['T-02.2', 'G-02.3'],
      ['G-02.3', 'EV-02.2', { name: 'Không', def: true }],
      ['G-02.3', 'T-02.5', { name: 'Có (đơn đổi)', cond: '${collectedParcelId != null}' }],
      ['T-02.3', 'EV-02.3'], ['T-02.5', 'EV-02.4'],
      ['EV-02.5', 'EV-02.6', { mode: 'vh' }],
      ['EV-02.7', 'T-02.7', { mode: 'vh' }], ['T-02.7', 'G-02.4'],
      ['G-02.4', 'EV-02.9', { name: 'Có (hàng về kho)', cond: "${outcome == 'NOT_REACHED'}" }],
      ['G-02.4', 'EV-02.8', { name: 'Không', def: true }],
    ],
    // T-02.1 sinh OTP, AC-06 nhắn cho khách; khách đọc mã cho shipper ở T-02.2
    msgs: [['T-02.1', 'ACT-KH', 'Mã OTP (AC-06)'], ['ACT-KH', 'T-02.2', 'Khách đọc OTP']],
  },
  {
    file: 'BPMN-03-xu-ly-giao-that-bai.bpmn', bp: 'BP-03', ext: 'ACT-KH',
    // khe T-03.1 → G-03.3 đủ rộng để nhãn "Khách từ chối nhận?" nằm ngay trên G-03.3, không lệch sang G-03.1;
    // khe EV-03.5 → T-03.5 đủ rộng cho đường đứng của luồng M-03.2 → T-03.5
    minStep: { 2: 172, 6: 175, 7: 175, 9: 240 },
    // G-03.5 tách đơn sai địa chỉ (owner = care) xuống M-03.3, gộp với nhánh quá 24h rồi tới CSKH. Hai sự kiện chờ
    // (EV-03.3, EV-03.5) và cổng gộp M-03.3 ở hàng 2 của làn hệ thống. Bốn đường hoàn hàng gộp ở M-03.2 (làn quản lý),
    // rồi hệ thống ghi yêu cầu hoàn (T-03.5, làn hệ thống) và kho xác nhận ngay bên dưới.
    lanes: [{ code: 'SYS', rows: 2, suffix: ' (AC-05, AC-06)' }, { code: 'ROLE-CSKH', rows: 2 },
      { code: 'ROLE-QL', rows: 2 }, { code: 'ROLE-KHO', rows: 2 }],
    nodes: [
      ['EV-03.1', 'start', 'SYS', 0, 0], ['T-03.1', 'businessRuleTask', 'SYS', 0, 1], ['G-03.3', 'xor', 'SYS', 0, 2],
      ['G-03.1', 'xor', 'SYS', 0, 3], ['M-03.1', 'xor', 'SYS', 0, 4], ['G-03.5', 'xor', 'SYS', 0, 5],
      ['T-03.2', 'sendTask', 'SYS', 0, 6], ['E-03.1', 'eventGw', 'SYS', 0, 7], ['EV-03.2', 'msgCatch', 'SYS', 0, 8],
      ['M-03.3', 'xor', 'SYS', 1, 5], ['EV-03.3', 'timerCatch', 'SYS', 1, 7, { duration: 'PT24H' }],
      ['EV-03.5', 'end', 'SYS', 1, 8], ['T-03.5', 'serviceTask', 'SYS', 1, 9],
      ['T-03.3', 'userTask', 'ROLE-CSKH', 0, 5], ['G-03.4', 'xor', 'ROLE-CSKH', 0, 6], ['T-03.7', 'userTask', 'ROLE-CSKH', 0, 7],
      ['EV-03.6', 'end', 'ROLE-CSKH', 0, 8],
      ['T-03.4', 'userTask', 'ROLE-QL', 0, 3], ['G-03.2', 'xor', 'ROLE-QL', 0, 4], ['M-03.2', 'xor', 'ROLE-QL', 0, 6],
      ['EV-03.4', 'boundaryTimer', 'ROLE-QL', 0, 3, { attachedTo: 'T-03.4', duration: 'PT4H' }],
      // T-03.3 có hạn theo deadline của đơn (48h kể từ lần thất bại); hết hạn thì hệ thống tự hoàn (#12)
      ['EV-03.8', 'boundaryTimer', 'ROLE-CSKH', 0, 5, { attachedTo: 'T-03.3', date: '${deadline}' }],
      // Khách khiếu nại khi đơn đã hết ngân sách (#7 → #9/#10): ngắt việc chờ quản lý duyệt; kết thúc ngay phía trên, làn CSKH hàng 2
      ['EV-03.9', 'boundaryMsg', 'ROLE-QL', 0, 3, { attachedTo: 'T-03.4' }],
      ['EV-03.10', 'end', 'ROLE-CSKH', 1, 3, { dx: 40 }],
      ['T-03.6', 'userTask', 'ROLE-KHO', 0, 9], ['EV-03.7', 'end', 'ROLE-KHO', 1, 9],
    ],
    flows: [
      ['EV-03.1', 'T-03.1'], ['T-03.1', 'G-03.3'],
      ['G-03.3', 'M-03.2', { name: 'Có (RC-REFUSED)', cond: "${reasonCode == 'RC-REFUSED'}", mode: 'vhv', y: (L) => L.laneTop('ROLE-QL') + ROWH * 1.5 }],
      ['G-03.3', 'G-03.1', { name: 'Không', def: true }],
      ['G-03.1', 'M-03.1', { name: 'Còn ngân sách', cond: '${budgetLimit - retrySpent >= costPerAttempt}' }],
      ['G-03.1', 'T-03.4', { name: 'Hết ngân sách', def: true }],
      ['M-03.1', 'G-03.5'],
      ['G-03.5', 'M-03.3', { name: 'Có (sai địa chỉ)', cond: "${reasonCode == 'RC-BAD-ADDRESS'}" }],
      ['G-03.5', 'T-03.2', { name: 'Không', def: true }],
      ['T-03.2', 'E-03.1'], ['E-03.1', 'EV-03.2'], ['E-03.1', 'EV-03.3'],
      ['EV-03.2', 'EV-03.5'], ['EV-03.3', 'M-03.3', { mode: 'h' }], ['M-03.3', 'T-03.3'], ['T-03.3', 'G-03.4'],
      ['G-03.4', 'T-03.7', { name: 'Có', cond: '${customerAgrees}' }], ['T-03.7', 'EV-03.6'],
      ['G-03.4', 'M-03.2', { name: 'Không (hủy, ngoài vùng)', def: true }],
      ['EV-03.8', 'M-03.2', { mode: 'vhv', y: (L) => L.laneTop('ROLE-CSKH') + ROWH * 1.45 }],
      ['EV-03.9', 'EV-03.10'],
      ['T-03.4', 'G-03.2'],
      ['G-03.2', 'M-03.1', { name: 'Duyệt', cond: '${approved}' }],
      ['G-03.2', 'M-03.2', { name: 'Không duyệt', def: true }],
      ['EV-03.4', 'M-03.2', { mode: 'vhv', y: (L, s) => s.y + s.h + 30 }],
      ['M-03.2', 'T-03.5', { mode: 'hvh', x: (L, S, T) => T.left - 40 }], ['T-03.5', 'T-03.6'], ['T-03.6', 'EV-03.7'],
    ],
    msgs: [['T-03.2', 'ACT-KH', 'Liên kết hẹn lại'], ['ACT-KH', 'EV-03.2', 'Khách chọn ca (AS-05)']],
  },
];

const box = (s) => ({ ...s, cx: s.x + s.w / 2, cy: s.y + s.h / 2, left: s.x, right: s.x + s.w, top: s.y, bottom: s.y + s.h });
const isBoundary = (kind) => kind === 'boundaryTimer' || kind === 'boundaryMsg';
const pointLike = (s) => s.shape === 'gateway' || isBoundary(s.kind);

function route(s0, t0, o, L) {
  const S = box(s0), T = box(t0);
  if (o.mode === 'vhv') {
    const y = typeof o.y === 'function' ? o.y(L, S) : o.y;
    return [[S.cx, y > S.cy ? S.bottom : S.top], [S.cx, y], [T.cx, y], [T.cx, y < T.cy ? T.top : T.bottom]];
  }
  if (o.mode === 'hv') {
    return [[T.cx > S.cx ? S.right : S.left, S.cy], [T.cx, S.cy], [T.cx, T.cy > S.cy ? T.top : T.bottom]];
  }
  if (o.mode === 'h') { // cùng hàng, kể cả đi sang trái
    return T.cx > S.cx ? [[S.right, S.cy], [T.left, T.cy]] : [[S.left, S.cy], [T.right, T.cy]];
  }
  if (o.mode === 'hvh') { // ra mép phải, đứng ở khe x, vào mép trái đích
    const x = typeof o.x === 'function' ? o.x(L, S, T) : o.x;
    return [[S.right, S.cy], [x, S.cy], [x, T.cy], [T.left, T.cy]];
  }
  if (o.mode === 'vh') {
    return [[S.cx, T.cy > S.cy ? S.bottom : S.top], [S.cx, T.cy], [T.cx > S.cx ? T.left : T.right, T.cy]];
  }
  if (Math.abs(S.cy - T.cy) < 0.5) {
    if (T.cx > S.cx) return [[S.right, S.cy], [T.left, T.cy]];
    throw new Error(`luồng ngược cùng hàng ${s0.id} → ${t0.id} cần khai báo mode`);
  }
  const down = T.cy > S.cy;
  if (Math.abs(S.cx - T.cx) < 0.5) return down ? [[S.cx, S.bottom], [T.cx, T.top]] : [[S.cx, S.top], [T.cx, T.bottom]];
  if (T.cx > S.cx) {
    if (pointLike(s0)) return [[S.cx, down ? S.bottom : S.top], [S.cx, T.cy], [T.left, T.cy]];
    if (t0.shape === 'gateway') return [[S.right, S.cy], [T.cx, S.cy], [T.cx, down ? T.top : T.bottom]];
    const mx = (S.right + T.left) / 2;
    return [[S.right, S.cy], [mx, S.cy], [mx, T.cy], [T.left, T.cy]];
  }
  const y = down ? (S.bottom + T.top) / 2 : (S.top + T.bottom) / 2;
  return route(s0, t0, { mode: 'vhv', y }, L);
}

// Nhãn ngoài (sự kiện, gateway, luồng có tên): thử lần lượt các vị trí ứng viên, lấy vị trí đầu tiên
// không đè hình, không đè nhãn đã đặt, không cắt đường nối và nằm gọn trong một làn.
export const CHAR_W = 7, LINE_H = 16;
export function textBox(text, maxW) {
  const maxChars = Math.max(4, Math.floor(maxW / CHAR_W));
  const lines = [];
  let cur = '';
  for (const w of text.split(/\s+/)) {
    if (!cur) cur = w;
    else if ((cur + ' ' + w).length <= maxChars) cur += ' ' + w;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return { w: Math.ceil(Math.max(...lines.map((l) => l.length)) * CHAR_W) + 4, h: lines.length * LINE_H };
}
export const rectHit = (a, b, pad = 0) => a.x < b.x + b.w + pad && b.x < a.x + a.w + pad
  && a.y < b.y + b.h + pad && b.y < a.y + a.h + pad;
export function segHitsRect([x1, y1], [x2, y2], r, pad = 0) {
  const sx = Math.min(x1, x2), ex = Math.max(x1, x2), sy = Math.min(y1, y2), ey = Math.max(y1, y2);
  return sx < r.x + r.w + pad && ex > r.x - pad && sy < r.y + r.h + pad && ey > r.y - pad;
}

function placeLabels({ nodes, flows, msgFlows, laneGeo, poolX, poolW }) {
  const shapes = [...nodes.values()];
  const segs = [];
  for (const e of [...flows, ...msgFlows]) for (let k = 1; k < e.pts.length; k++) segs.push([e.pts[k - 1], e.pts[k]]);
  const placed = [];
  // Vùng được đặt nhãn: từng làn, cộng khe giữa pool ngoài và pool chính (cho nhãn message flow)
  const lanes = [...laneGeo.values()].map((l) => ({ x: poolX + LANE_X, y: l.y, w: poolW - LANE_X, h: l.h }));
  lanes.push({ x: poolX, y: EXT_Y + EXT_H, w: poolW, h: POOL_Y - EXT_Y - EXT_H });
  const free = (r) => lanes.some((l) => r.x >= l.x + 4 && r.y >= l.y + 2 && r.x + r.w <= l.x + l.w - 4 && r.y + r.h <= l.y + l.h - 2)
    && !shapes.some((s) => rectHit(r, s, 2))
    && !placed.some((p) => rectHit(r, p, 3))
    && !segs.some(([a, b]) => segHitsRect(a, b, r, 2));
  const choose = (cands, what) => {
    const r = cands.find(free);
    if (!r && process.env.LABEL_DEBUG) { console.log(`  [thiếu chỗ nhãn] ${what}`); placed.push(cands[0]); return cands[0]; }
    if (!r) throw new Error(`không tìm được chỗ đặt nhãn cho ${what}`);
    placed.push(r);
    return r;
  };
  for (const n of shapes) {
    if (n.shape === 'task' || !n.name) continue;
    const cx = n.x + n.w / 2, cy = n.y + n.h / 2, g = 4;
    n.label = choose([120, 84, 200].flatMap((maxW) => {
      const { w, h } = textBox(n.name, maxW);
      return [
        { x: cx - w / 2, y: n.y + n.h + g }, { x: cx - w / 2, y: n.y - g - h },
        { x: n.x + n.w + g, y: cy - h / 2 }, { x: n.x - g - w, y: cy - h / 2 },
        { x: n.x - g - w, y: n.y + n.h + g }, { x: n.x + n.w + g, y: n.y + n.h + g },
        { x: n.x - g - w, y: n.y - g - h }, { x: n.x + n.w + g, y: n.y - g - h },
      ].map((p) => ({ x: Math.round(p.x), y: Math.round(p.y), w, h }));
    }), n.id);
  }
  for (const e of [...flows, ...msgFlows]) {
    const name = e.o?.name ?? e.name;
    if (!name) continue;
    const cands = [];
    for (const maxW of [130, 84, 220]) for (let k = 1; k < e.pts.length; k++) {
      const { w, h } = textBox(name, maxW);
      const [x1, y1] = e.pts[k - 1], [x2, y2] = e.pts[k];
      if (y1 === y2) {
        const xs = [x2 > x1 ? x1 + 8 : x1 - 8 - w, ...[0.5, 0.25, 0.75].map((f) => x1 + (x2 - x1) * f - w / 2)];
        for (const x of xs) cands.push({ x, y: y1 - 3 - h, w, h }, { x, y: y1 + 3, w, h });
      } else {
        const ys = [y2 > y1 ? y1 + 6 : y1 - 6 - h, ...[0.5, 0.25, 0.75].map((f) => y1 + (y2 - y1) * f - h / 2)];
        for (const y of ys) cands.push({ x: x1 + 5, y, w, h }, { x: x1 - 5 - w, y, w, h });
      }
    }
    e.label = choose(cands.map((p) => ({ ...p, x: Math.round(p.x), y: Math.round(p.y) })), e.id);
  }
}

// Tọa độ tâm của từng giá trị cột. Ràng buộc: (1) hai hình liền nhau trong cùng làn + hàng, (2) nguồn và đích của
// một luồng đi sang phải, phải cách nhau nửa bề rộng hai hình + GAP (+ chỗ cho nhãn luồng); (3) các cột khác nhau
// cách nhau ít nhất MINSTEP để đường dọc đi qua khe không trùng nhau. Giải tham lam từ trái sang phải.
function columnXs(spec) {
  const info = new Map(spec.nodes.filter((n) => !isBoundary(n[1]))
    .map(([id, kind, lane, row, col]) => [id, { lane, row, col, hw: SIZE[KIND[kind][1]][0] / 2 }]));
  const cols = [...new Set([...info.values()].map((n) => n.col))].sort((a, b) => a - b);
  const need = []; // [cột trái, cột phải, khoảng cách tâm tối thiểu]
  const named = new Map(spec.flows.filter((f) => f[2]?.name).map(([a, b, o]) => [`${a}|${b}`, o.name]));
  const gapFor = (a, b) => {
    const nm = named.get(`${a}|${b}`);
    return nm ? Math.max(GAP, textBox(nm, 130).w + 16) : GAP;
  };
  const rows = new Map();
  for (const [id, n] of info) {
    const k = `${n.lane}|${n.row}`;
    if (!rows.has(k)) rows.set(k, []);
    rows.get(k).push(id);
  }
  for (const ids of rows.values()) {
    ids.sort((p, q) => info.get(p).col - info.get(q).col);
    for (let k = 1; k < ids.length; k++) {
      const a = info.get(ids[k - 1]), b = info.get(ids[k]);
      need.push([a.col, b.col, a.hw + b.hw + gapFor(ids[k - 1], ids[k])]);
    }
  }
  for (const [s, t] of spec.flows) {
    const a = info.get(s), b = info.get(t);
    if (a && b && b.col > a.col) need.push([a.col, b.col, a.hw + b.hw + gapFor(s, t)]);
  }
  const hwAt = (c) => Math.max(...[...info.values()].filter((n) => n.col === c).map((n) => n.hw));
  // Ở hai đầu làn, sự kiện/gateway cần chỗ cho nhãn đặt dưới hình (≈ 96 pt), nên lề tính theo nửa bề rộng nhãn
  const edgeAt = (c) => Math.max(hwAt(c), EDGE_LABEL);
  const xs = new Map();
  cols.forEach((c, i) => {
    let x = i === 0 ? POOL_X + LANE_X + 4 + edgeAt(c) : xs.get(cols[i - 1]) + (spec.minStep?.[c] ?? MINSTEP);
    for (const [a, b, d] of need) if (b === c) x = Math.max(x, xs.get(a) + d);
    xs.set(c, x);
  });
  // Cột cuối: sự kiện/gateway thường đã có luồng ở trái, trên, dưới, nên nhãn chỉ còn chỗ bên phải (≈ 92 pt)
  const last = cols[cols.length - 1];
  const right = Math.max(...[...info.values()].map((n) => xs.get(n.col) + n.hw
    + (n.col === last && n.hw < 70 ? 4 + SIDE_LABEL + 8 : MARGIN)));
  return { xs, poolW: right - POOL_X };
}

function bpmnXml(spec) {
  const bpNo = spec.bp.slice(3);
  const { xs, poolW } = columnXs(spec);
  const laneGeo = new Map();
  let y = POOL_Y;
  for (const l of spec.lanes) {
    laneGeo.set(l.code, { ...l, y, h: l.rows * ROWH, id: `Lane_${l.code}` });
    y += l.rows * ROWH;
  }
  const poolH = y - POOL_Y;
  const L = { laneTop: (code) => laneGeo.get(code).y, laneMid: (code) => laneGeo.get(code).y + ROWH / 2 };
  const colX = (c) => xs.get(c);

  const nodes = new Map();
  for (const [id, kind, lane, row, col, opt = {}] of spec.nodes) {
    if (!G.has(id)) throw new Error(`Mã ${id} chưa có trong glossary`);
    const [tag, shape] = KIND[kind];
    const [w, h] = SIZE[shape];
    const lg = laneGeo.get(lane);
    let x = colX(col) - w / 2 + (opt.dx ?? 0); // dx: lệch khỏi tâm cột, để thẳng hàng với sự kiện biên
    let yy = lg.y + ROWH / 2 + row * ROWH - h / 2;
    if (isBoundary(kind)) {
      // timer: góc dưới phải của task; message: góc trên phải
      const host = nodes.get(opt.attachedTo);
      x = host.x + host.w - 30 - w / 2;
      yy = kind === 'boundaryMsg' ? host.y - h / 2 : host.y + host.h - h / 2;
    }
    const name = id.startsWith('M-') ? '' : label(id);
    nodes.set(id, { id, kind, tag, shape, lane, x, y: yy, w, h, name, opt, inc: [], out: [] });
  }

  const flows = spec.flows.map(([a, b, o = {}], k) => {
    const id = `Flow_${bpNo}_${String(k + 1).padStart(2, '0')}`;
    const s = nodes.get(a), t = nodes.get(b);
    if (!s || !t) throw new Error(`${spec.file}: luồng ${a} → ${b} trỏ tới nút không tồn tại`);
    s.out.push(id); t.inc.push(id);
    if (o.def) s.default = id;
    return { id, s, t, o, pts: route(s, t, o, L).map(([px, py]) => [Math.round(px), Math.round(py)]) };
  });

  const ext = { x: POOL_X, y: EXT_Y, w: poolW, h: EXT_H, id: `Participant_${spec.ext}` };
  const msgFlows = spec.msgs.map(([a, b, name], k) => {
    const id = `MessageFlow_${bpNo}_${k + 1}`;
    const toNode = a === spec.ext;
    const n = nodes.get(toNode ? b : a);
    const cx = n.x + n.w / 2;
    const pts = toNode ? [[cx, ext.y + ext.h], [cx, n.y]] : [[cx, n.y], [cx, ext.y + ext.h]];
    return { id, name, sourceRef: toNode ? ext.id : n.id, targetRef: toNode ? n.id : ext.id, pts };
  });

  placeLabels({ nodes, flows, msgFlows, laneGeo, poolX: POOL_X, poolW });

  const procId = `Process_${spec.bp}`;
  const mainId = `Participant_${spec.bp}`;
  const o = [];
  o.push('<?xml version="1.0" encoding="UTF-8"?>');
  o.push(`<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI" xmlns:dc="http://www.omg.org/spec/DD/20100524/DC" xmlns:di="http://www.omg.org/spec/DD/20100524/DI" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"${attrs({ id: `Definitions_${spec.bp}`, targetNamespace: 'http://bpmn.io/schema/bpmn', exporter: 'tools/gen-models.mjs', exporterVersion: '1.0.0' })}>`);
  o.push(`  <bpmn:collaboration${attrs({ id: `Collaboration_${spec.bp}` })}>`);
  o.push(`    <bpmn:participant${attrs({ id: mainId, name: `${label(spec.bp)} (ACT-LT)`, processRef: procId })}/>`);
  o.push(`    <bpmn:participant${attrs({ id: ext.id, name: label(spec.ext) })}/>`);
  for (const m of msgFlows) o.push(`    <bpmn:messageFlow${attrs({ id: m.id, name: m.name, sourceRef: m.sourceRef, targetRef: m.targetRef })}/>`);
  o.push('  </bpmn:collaboration>');
  o.push(`  <bpmn:process${attrs({ id: procId, name: label(spec.bp), isExecutable: 'false' })}>`);
  o.push(`    <bpmn:laneSet${attrs({ id: `LaneSet_${spec.bp}` })}>`);
  for (const lg of laneGeo.values()) {
    o.push(`      <bpmn:lane${attrs({ id: lg.id, name: label(lg.code) + (lg.suffix ?? '') })}>`);
    for (const n of nodes.values()) if (n.lane === lg.code) o.push(`        <bpmn:flowNodeRef>${esc(n.id)}</bpmn:flowNodeRef>`);
    o.push('      </bpmn:lane>');
  }
  o.push('    </bpmn:laneSet>');
  for (const n of nodes.values()) {
    const a = { id: n.id, name: n.name, default: n.default };
    if (isBoundary(n.kind)) Object.assign(a, { attachedToRef: n.opt.attachedTo, cancelActivity: n.opt.nonInterrupting ? 'false' : 'true' });
    o.push(`    <bpmn:${n.tag}${attrs(a)}>`);
    for (const f of n.inc) o.push(`      <bpmn:incoming>${f}</bpmn:incoming>`);
    for (const f of n.out) o.push(`      <bpmn:outgoing>${f}</bpmn:outgoing>`);
    if (n.kind === 'msgStart' || n.kind === 'msgCatch' || n.kind === 'boundaryMsg') o.push(`      <bpmn:messageEventDefinition${attrs({ id: `${n.id}_med` })}/>`);
    if (n.kind === 'termEnd') o.push(`      <bpmn:terminateEventDefinition${attrs({ id: `${n.id}_ted` })}/>`);
    if (n.kind === 'timerCatch' || n.kind === 'boundaryTimer') {
      o.push(`      <bpmn:timerEventDefinition${attrs({ id: `${n.id}_ted` })}>`);
      // timeDate: mốc giờ cố định (hết ca); timeDuration: khoảng chờ tính từ lúc vào sự kiện (24h, 4h)
      if (n.opt.date) o.push(`        <bpmn:timeDate xsi:type="bpmn:tFormalExpression">${esc(n.opt.date)}</bpmn:timeDate>`);
      else o.push(`        <bpmn:timeDuration xsi:type="bpmn:tFormalExpression">${esc(n.opt.duration)}</bpmn:timeDuration>`);
      o.push('      </bpmn:timerEventDefinition>');
    }
    o.push(`    </bpmn:${n.tag}>`);
  }
  for (const f of flows) {
    const a = attrs({ id: f.id, name: f.o.name, sourceRef: f.s.id, targetRef: f.t.id });
    if (f.o.cond) {
      o.push(`    <bpmn:sequenceFlow${a}>`);
      o.push(`      <bpmn:conditionExpression xsi:type="bpmn:tFormalExpression">${esc(f.o.cond)}</bpmn:conditionExpression>`);
      o.push('    </bpmn:sequenceFlow>');
    } else {
      o.push(`    <bpmn:sequenceFlow${a}/>`);
    }
  }
  o.push('  </bpmn:process>');
  o.push(`  <bpmndi:BPMNDiagram${attrs({ id: `Diagram_${spec.bp}` })}>`);
  o.push(`    <bpmndi:BPMNPlane${attrs({ id: `Plane_${spec.bp}`, bpmnElement: `Collaboration_${spec.bp}` })}>`);
  const labelXml = (r) => {
    o.push('        <bpmndi:BPMNLabel>');
    o.push(`          <dc:Bounds${attrs({ x: r.x, y: r.y, width: r.w, height: r.h })}/>`);
    o.push('        </bpmndi:BPMNLabel>');
  };
  const shape = (el, b, extra = {}) => {
    o.push(`      <bpmndi:BPMNShape${attrs({ id: `${el}_di`, bpmnElement: el, ...extra })}>`);
    o.push(`        <dc:Bounds${attrs({ x: b.x, y: b.y, width: b.w, height: b.h })}/>`);
    if (b.label) labelXml(b.label);
    o.push('      </bpmndi:BPMNShape>');
  };
  shape(mainId, { x: POOL_X, y: POOL_Y, w: poolW, h: poolH }, { isHorizontal: 'true' });
  for (const lg of laneGeo.values()) shape(lg.id, { x: POOL_X + 30, y: lg.y, w: poolW - 30, h: lg.h }, { isHorizontal: 'true' });
  for (const n of nodes.values()) shape(n.id, n, n.tag === 'exclusiveGateway' ? { isMarkerVisible: 'true' } : {});
  shape(ext.id, ext, { isHorizontal: 'true' });
  const edge = (e) => {
    o.push(`      <bpmndi:BPMNEdge${attrs({ id: `${e.id}_di`, bpmnElement: e.id })}>`);
    for (const [px, py] of e.pts) o.push(`        <di:waypoint${attrs({ x: px, y: py })}/>`);
    if (e.label) labelXml(e.label);
    o.push('      </bpmndi:BPMNEdge>');
  };
  for (const f of flows) edge(f);
  for (const m of msgFlows) edge(m);
  o.push('    </bpmndi:BPMNPlane>');
  o.push('  </bpmndi:BPMNDiagram>');
  o.push('</bpmn:definitions>');
  return o.join('\n') + '\n';
}

// ====================================================================================
// 3. Ghi file
// ====================================================================================
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const modelDir = path.join(ROOT, 'models');
  fs.mkdirSync(path.join(modelDir, 'bpmn'), { recursive: true });
  const archi = archimateXml();
  fs.writeFileSync(path.join(modelDir, 'lastmile.archimate'), archi, 'utf8');
  console.log(`models/lastmile.archimate: ${typeOf.size} phần tử, ${relations.size} quan hệ, ${V.length} view`);
  for (const spec of BPMN_SPECS) {
    fs.writeFileSync(path.join(modelDir, 'bpmn', spec.file), bpmnXml(spec), 'utf8');
    console.log(`models/bpmn/${spec.file}: ${spec.nodes.length} nút, ${spec.flows.length} luồng, ${spec.msgs.length} message flow`);
  }
}
