#!/usr/bin/env node
// Kiểm tra độc lập các file do gen-models.mjs sinh ra (không dùng lại đặc tả của generator):
//   1. XML well-formed, ID không trùng;
//   2. Archi: thư mục đúng loại, quan hệ hợp lệ theo ArchiMate 3.2, liên kết hai chiều sourceConnection ↔ targetConnections,
//      đường nối vuông góc, không cắt hộp, không chồng đường, hộp không đè nhau, chữ vừa hộp;
//   3. BPMN: pool/làn khớp glossary, incoming/outgoing hai đầu, gateway có điều kiện/default, DI đủ, điểm đầu/cuối chạm viền,
//      đường vuông góc, không cắt hình, nhãn không đè;
//   4. Độ phủ: 100% mã glossary thuộc 7 view và 3 BPMN có mặt, không có mã lạ trong tên hiển thị.
// Chạy: node tools/check-models.mjs        Mã thoát 1 nếu có lỗi.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadGlossary, parseMarkdownTables } from './lib/glossary.mjs';
import { parseXml, walk, kids } from './lib/xml.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const G = loadGlossary(ROOT);
const errors = [];
const warnings = [];
let checks = 0;
const err = (where, msg) => errors.push(`${where}: ${msg}`);
const ok = (cond, where, msg) => { checks++; if (!cond) err(where, msg); return cond; };
const rel = (p) => path.relative(ROOT, p).replace(/\\/g, '/');

// ---------- Hình học dùng chung ----------
const CHAR_W = 6.2;
const EPS = 0.5;
const eq = (a, b) => Math.abs(a - b) < EPS;
const rectHit = (a, b, pad = 0) => a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.h + pad && b.y < a.y + a.h + pad;
const segHitsRect = ([x1, y1], [x2, y2], r, pad = 0) => {
  const sx = Math.min(x1, x2), ex = Math.max(x1, x2), sy = Math.min(y1, y2), ey = Math.max(y1, y2);
  return sx < r.x + r.w + pad && ex > r.x - pad && sy < r.y + r.h + pad && ey > r.y - pad;
};
const segments = (pts) => pts.slice(1).map((p, k) => [pts[k], p]);
const wrapLines = (text, chars) => {
  let n = 0, cur = 0;
  for (const w of text.split(/\s+/)) {
    if (cur === 0) { n++; cur = w.length; } else if (cur + 1 + w.length <= chars) cur += 1 + w.length; else { n++; cur = w.length; }
  }
  return n;
};
const onBorder = ([x, y], r) => ((eq(y, r.y) || eq(y, r.y + r.h)) && x >= r.x - EPS && x <= r.x + r.w + EPS)
  || ((eq(x, r.x) || eq(x, r.x + r.w)) && y >= r.y - EPS && y <= r.y + r.h + EPS);
const touches = (p, r) => onBorder(p, r);

// Hai đoạn thẳng nằm cùng một đường và chồng lên nhau một khoảng > 1px
function collinearOverlap([a1, a2], [b1, b2]) {
  if (eq(a1[1], a2[1]) && eq(b1[1], b2[1]) && eq(a1[1], b1[1])) {
    const lo = Math.max(Math.min(a1[0], a2[0]), Math.min(b1[0], b2[0]));
    const hi = Math.min(Math.max(a1[0], a2[0]), Math.max(b1[0], b2[0]));
    return hi - lo > 1 ? [[lo, a1[1]], [hi, a1[1]]] : null;
  }
  if (eq(a1[0], a2[0]) && eq(b1[0], b2[0]) && eq(a1[0], b1[0])) {
    const lo = Math.max(Math.min(a1[1], a2[1]), Math.min(b1[1], b2[1]));
    const hi = Math.min(Math.max(a1[1], a2[1]), Math.max(b1[1], b2[1]));
    return hi - lo > 1 ? [[a1[0], lo], [a1[0], hi]] : null;
  }
  return null;
}

// Đường chồng nhau chỉ được chấp nhận ở "điểm nối" (junction): hai đường có chung một hình
// và phần chồng chạm vào viền chính hình đó (gom nhiều đường vào cùng một đích, hoặc tách từ cùng một nguồn).
function checkOverlaps(where, lines) {
  for (let i = 0; i < lines.length; i++) {
    for (let j = i + 1; j < lines.length; j++) {
      const A = lines[i], B = lines[j];
      const shared = A.ends.filter((e) => B.ends.some((f) => f.id === e.id));
      for (const sa of segments(A.pts)) {
        for (const sb of segments(B.pts)) {
          const ov = collinearOverlap(sa, sb);
          if (!ov) continue;
          const junction = shared.some((e) => touches(ov[0], e.box) || touches(ov[1], e.box));
          ok(junction, where, `đường ${A.id} và ${B.id} chồng lên nhau đoạn (${ov[0]}) → (${ov[1]})`);
        }
      }
    }
  }
}

// ---------- Mã code trong tên hiển thị ----------
const CODE_TOKEN = /(?<![\p{L}\p{N}-])([A-Z][A-Z0-9]*(?:-[A-Z0-9]+)+(?:\.\d+)?|R[1-9]\d*|S[1-9]|SYS)(?![\p{L}\p{N}-])/gu;
function scanCodes(where, text) {
  for (const m of text.matchAll(CODE_TOKEN)) ok(G.has(m[1]), where, `tên "${text}" chứa mã lạ ${m[1]} (không có trong glossary)`);
}
const codeOfName = (name) => name.split(' ')[0];
const expectName = (code) => `${code} ${G.get(code)?.name}`;

// =====================================================================================
// ArchiMate
// =====================================================================================
const ARCHI_PREFIX = /^(SH|DRV|AST|GOAL|OUT|PRI|CON|ACT|ROLE|BP|BS|BL|AC|AS|DO|TN|PL|GAP|WP)-|^R\d+$/;
const PREFIX_TYPE = {
  SH: 'Stakeholder', DRV: 'Driver', AST: 'Assessment', GOAL: 'Goal', OUT: 'Outcome', PRI: 'Principle', CON: 'Constraint',
  ACT: 'BusinessActor', ROLE: 'BusinessRole', BP: 'BusinessProcess', BS: 'BusinessService', AC: 'ApplicationComponent',
  AS: 'ApplicationService', DO: 'DataObject', PL: 'Plateau', GAP: 'Gap', WP: 'WorkPackage',
};
const MOTIVATION = ['Stakeholder', 'Driver', 'Assessment', 'Goal', 'Outcome', 'Principle', 'Requirement', 'Constraint', 'Meaning', 'Value'];
const FOLDER = {
  motivation: MOTIVATION,
  business: ['BusinessActor', 'BusinessRole', 'BusinessCollaboration', 'BusinessInterface', 'BusinessProcess', 'BusinessFunction',
    'BusinessInteraction', 'BusinessEvent', 'BusinessService', 'BusinessObject', 'Contract', 'Representation', 'Product'],
  application: ['ApplicationComponent', 'ApplicationCollaboration', 'ApplicationInterface', 'ApplicationFunction',
    'ApplicationInteraction', 'ApplicationProcess', 'ApplicationEvent', 'ApplicationService', 'DataObject'],
  technology: ['Node', 'Device', 'SystemSoftware', 'TechnologyCollaboration', 'TechnologyInterface', 'Path', 'CommunicationNetwork',
    'TechnologyFunction', 'TechnologyProcess', 'TechnologyInteraction', 'TechnologyEvent', 'TechnologyService', 'Artifact',
    'Equipment', 'Facility', 'DistributionNetwork', 'Material'],
  implementation_migration: ['WorkPackage', 'Deliverable', 'ImplementationEvent', 'Plateau', 'Gap'],
  strategy: ['Resource', 'Capability', 'ValueStream', 'CourseOfAction'],
  other: ['Location', 'Grouping', 'Junction'],
  diagrams: ['ArchimateDiagramModel', 'SketchModel'],
};
const FOLDER_TYPES = ['strategy', 'business', 'application', 'technology', 'motivation', 'implementation_migration', 'other', 'relations', 'diagrams'];
const CORE = [...FOLDER.business, ...FOLDER.application, ...FOLDER.technology];
const is = (...types) => (t) => types.includes(t);
// Ma trận quan hệ được dùng (tập con của bảng quan hệ ArchiMate 3.2, Phụ lục B), theo chiều nguồn → đích
const ALLOWED = {
  AssociationRelationship: [[() => true, () => true]],
  InfluenceRelationship: [[is(...MOTIVATION), is(...MOTIVATION)]],
  RealizationRelationship: [
    [is('Requirement', 'Constraint'), is('Goal', 'Outcome', 'Principle', 'Requirement')],
    [is('Outcome'), is('Goal')], [is('Principle'), is('Goal')],
    [is('BusinessProcess'), is('BusinessService', 'Requirement')], [is('ApplicationComponent'), is('ApplicationService')],
  ],
  AssignmentRelationship: [[is('BusinessActor'), is('BusinessRole')], [is('BusinessRole'), is('BusinessProcess')]],
  ServingRelationship: [
    [is('BusinessService'), is('BusinessActor', 'BusinessRole', 'BusinessProcess')],
    [is('ApplicationService'), is('ApplicationComponent', 'BusinessProcess')],
    [is('ApplicationComponent'), is('ApplicationComponent', 'BusinessProcess')],
    [is('SystemSoftware'), is('Node', 'SystemSoftware')],
    [is('Node'), is('Node', 'Device', 'ApplicationComponent')],
    [is('Device'), is('ApplicationComponent', 'Node')],
  ],
  AccessRelationship: [[is('BusinessProcess'), is('BusinessObject', 'Representation')], [is('ApplicationService'), is('DataObject')]],
  TriggeringRelationship: [[is('BusinessProcess'), is('BusinessProcess')], [is('Plateau'), is('Plateau')], [is('WorkPackage'), is('WorkPackage')]],
  FlowRelationship: [[is('ApplicationComponent'), is('ApplicationComponent')]],
  AggregationRelationship: [[is('Plateau'), (t) => CORE.includes(t)]],
};
// Mỗi view phải chứa đủ nhóm phần tử của nó
const VIEW_MUST = [
  ['V1', /^(SH|DRV|AST|GOAL|OUT|PRI|CON)-|^R\d+$/],
  ['V2', /^BL-/],
  ['V3', /^(ACT|ROLE|BP|BS)-/],
  ['V4', /^(AC|AS|DO)-/],
  ['V5', /^TN-/],
  ['V6', /^(PL|GAP|WP)-/],
  ['V7', /^BP-0\d$|^R\d+$/],
];
const typeKey = (s) => s.replace(/\(.*?\)/g, '').replace(/\s+/g, '');

function checkArchimate(file) {
  const W = rel(file);
  const root = parseXml(fs.readFileSync(file, 'utf8'));
  ok(root.name === 'archimate:model', W, 'phần tử gốc phải là archimate:model');
  ok(root.attrs['xmlns:archimate'] === 'http://www.archimatetool.com/archimate', W, 'sai namespace archimate');
  ok(!!root.attrs.version, W, 'thiếu thuộc tính version');

  const ids = new Map();
  walk(root, (n) => {
    if (n.attrs.id === undefined) return;
    ok(!ids.has(n.attrs.id), W, `ID trùng: ${n.attrs.id}`);
    ids.set(n.attrs.id, n);
  });

  const folders = kids(root, 'folder');
  ok(folders.length === FOLDER_TYPES.length && FOLDER_TYPES.every((t) => folders.filter((f) => f.attrs.type === t).length === 1),
    W, `cần đúng 9 thư mục gốc ${FOLDER_TYPES.join(', ')}`);

  const elements = new Map(); // id → {code, type, node}
  const rels = new Map();
  const views = [];
  for (const f of folders) {
    const ft = f.attrs.type;
    walk(f, (n) => {
      if (n === f || n.name !== 'element') return;
      if (n.parent?.name === 'child' || n.parent?.name === 'element') return;
      const t = (n.attrs['xsi:type'] ?? '').replace(/^archimate:/, '');
      if (ft === 'relations') {
        ok(t.endsWith('Relationship'), W, `phần tử ${n.attrs.id} loại ${t} nằm trong thư mục relations`);
        rels.set(n.attrs.id, { id: n.attrs.id, type: t, src: n.attrs.source, tgt: n.attrs.target, node: n });
      } else if (ft === 'diagrams') {
        ok(FOLDER.diagrams.includes(t), W, `${n.attrs.id} loại ${t} không được nằm trong thư mục diagrams`);
        if (t === 'ArchimateDiagramModel') views.push(n);
      } else {
        ok((FOLDER[ft] ?? []).includes(t), W, `${n.attrs.name} loại ${t} đặt sai thư mục ${ft}`);
        const prop = kids(n, 'property').find((p) => p.attrs.key === 'code');
        const code = prop?.attrs.value ?? codeOfName(n.attrs.name ?? '');
        elements.set(n.attrs.id, { id: n.attrs.id, code, type: t, name: n.attrs.name, node: n });
      }
    });
  }

  // Phần tử: tên, loại, thuộc glossary
  const byCode = new Map();
  for (const e of elements.values()) {
    const where = `${W} [${e.code}]`;
    ok(!byCode.has(e.code), where, 'mã xuất hiện ở hai phần tử');
    byCode.set(e.code, e);
    if (!ok(G.has(e.code), where, 'mã không có trong glossary')) continue;
    ok(e.name === expectName(e.code), where, `tên "${e.name}" khác glossary "${expectName(e.code)}"`);
    const g = G.get(e.code);
    const expType = g.type ? typeKey(g.type) : (/^R\d+$/.test(e.code) ? 'Requirement' : PREFIX_TYPE[e.code.split('-')[0]]);
    ok(e.type === expType, where, `loại ${e.type}, glossary/quy ước mã yêu cầu ${expType}`);
    ok(wrapLines(e.name, Math.floor(170 / CHAR_W)) <= 4, where, `tên quá dài cho hộp 180×70: "${e.name}"`);
    scanCodes(where, e.name);
  }
  // Độ phủ glossary
  for (const code of G.keys()) {
    if (ARCHI_PREFIX.test(code)) ok(byCode.has(code), W, `thiếu phần tử ${code} của glossary`);
  }

  // Quan hệ
  for (const r of rels.values()) {
    const where = `${W} [${r.id}]`;
    const s = elements.get(r.src), t = elements.get(r.tgt);
    if (!ok(s && t, where, `nguồn/đích ${r.src} → ${r.tgt} không tồn tại`)) continue;
    const rules = ALLOWED[r.type];
    if (!ok(!!rules, where, `loại quan hệ ${r.type} không nằm trong ma trận cho phép`)) continue;
    ok(rules.some(([fs_, ft_]) => fs_(s.type) && ft_(t.type)), where,
      `${r.type} ${s.code} (${s.type}) → ${t.code} (${t.type}) không hợp lệ theo ArchiMate 3.2`);
    if (r.type === 'AccessRelationship' && r.node.attrs.accessType !== undefined) {
      ok(['0', '1', '2', '3'].includes(r.node.attrs.accessType), where, 'accessType phải là 0..3');
    }
  }

  // View
  ok(views.length === 7, W, `cần đúng 7 view, đang có ${views.length}`);
  const usedEl = new Set();
  const usedRel = new Set();
  for (const v of views) {
    const VW = `${W} «${v.attrs.name}»`;
    const objs = new Map();
    const conns = [];
    walk(v, (n) => {
      if (n.name === 'child') {
        ok(n.attrs['xsi:type'] === 'archimate:DiagramObject', VW, `child ${n.attrs.id} không phải DiagramObject`);
        const b = kids(n, 'bounds')[0];
        const el = elements.get(n.attrs.archimateElement);
        ok(!!el, VW, `child ${n.attrs.id} trỏ tới phần tử không tồn tại`);
        if (el) usedEl.add(el.id);
        objs.set(n.attrs.id, {
          id: n.attrs.id, el, node: n,
          box: { x: +b.attrs.x, y: +b.attrs.y, w: +b.attrs.width, h: +b.attrs.height },
          tc: (n.attrs.targetConnections ?? '').split(/\s+/).filter(Boolean),
        });
      }
      if (n.name === 'sourceConnection') conns.push(n);
    });
    // Đủ nhóm phần tử
    const tag = v.attrs.name.split(' ')[0];
    const must = VIEW_MUST.find(([t]) => t === tag);
    if (ok(!!must, VW, 'tên view phải bắt đầu bằng V1..V7')) {
      const inView = new Set([...objs.values()].map((o) => o.el?.code));
      for (const code of G.keys()) if (must[1].test(code)) ok(inView.has(code), VW, `view thiếu ${code}`);
    }
    // Liên kết hai chiều
    const connById = new Map();
    for (const c of conns) {
      const where = `${VW} [${c.attrs.id}]`;
      connById.set(c.attrs.id, c);
      ok(c.attrs['xsi:type'] === 'archimate:Connection', where, 'sourceConnection phải có xsi:type="archimate:Connection"');
      const src = objs.get(c.attrs.source), tgt = objs.get(c.attrs.target);
      ok(c.parent.attrs.id === c.attrs.source, where, `nằm trong ${c.parent.attrs.id} nhưng source="${c.attrs.source}"`);
      if (!ok(src && tgt, where, 'source/target không phải đối tượng của view')) continue;
      ok(tgt.tc.includes(c.attrs.id), where, `${tgt.id} thiếu ${c.attrs.id} trong targetConnections`);
      const r = rels.get(c.attrs.archimateRelationship);
      if (!ok(!!r, where, `archimateRelationship ${c.attrs.archimateRelationship} không tồn tại`)) continue;
      usedRel.add(r.id);
      ok(src.el?.id === r.src && tgt.el?.id === r.tgt, where,
        `hướng/đầu mút không khớp quan hệ ${r.id} (${elements.get(r.src)?.code} → ${elements.get(r.tgt)?.code})`);
    }
    for (const o of objs.values()) {
      for (const id of o.tc) {
        const c = connById.get(id);
        ok(!!c && c.attrs.target === o.id, VW, `${o.id}.targetConnections có ${id} nhưng kết nối đó không trỏ tới ${o.id}`);
      }
    }
    // Hộp không đè nhau (cách nhau ≥ 10px)
    const list = [...objs.values()];
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        ok(!rectHit(list[i].box, list[j].box, 10), VW, `hộp ${list[i].el?.code} và ${list[j].el?.code} đè hoặc sát nhau`);
      }
    }
    // Hình học đường nối (ChopboxAnchor: đoạn đầu/cuối hướng về tâm hình)
    const lines = [];
    for (const c of conns) {
      const where = `${VW} [${c.attrs.id}]`;
      const s = objs.get(c.attrs.source), t = objs.get(c.attrs.target);
      if (!s || !t) continue;
      const sc = [s.box.x + s.box.w / 2, s.box.y + s.box.h / 2];
      const tc = [t.box.x + t.box.w / 2, t.box.y + t.box.h / 2];
      const bends = kids(c, 'bendpoint').map((b) => {
        const p = [sc[0] + +b.attrs.startX, sc[1] + +b.attrs.startY];
        const q = [tc[0] + +b.attrs.endX, tc[1] + +b.attrs.endY];
        ok(eq(p[0], q[0]) && eq(p[1], q[1]), where, 'bendpoint: tọa độ tính từ nguồn và từ đích không trùng');
        return p;
      });
      const pts = [sc, ...bends, tc];
      let orth = true;
      for (const [a, b] of segments(pts)) orth &&= eq(a[0], b[0]) || eq(a[1], b[1]);
      if (!ok(orth, where, `đường ${s.el?.code} → ${t.el?.code} không vuông góc`)) continue;
      // Cắt đoạn đầu/cuối tại viền hộp
      const clip = (inside, outside, box) => {
        const [ix, iy] = inside, [ox, oy] = outside;
        if (eq(ix, ox)) return [ix, oy > iy ? box.y + box.h : box.y];
        return [ox > ix ? box.x + box.w : box.x, iy];
      };
      const p1 = pts[1], pn = pts[pts.length - 2];
      ok(!segHitsRect(p1, p1, s.box, -1) && !segHitsRect(pn, pn, t.box, -1), where, 'bendpoint nằm trong hộp nguồn/đích');
      const vis = [clip(sc, p1, s.box), ...bends, clip(tc, pn, t.box)];
      for (const [a, b] of segments(vis)) {
        for (const o of list) {
          if (o === s || o === t) continue;
          ok(!segHitsRect(a, b, o.box, 4), where, `đường ${s.el?.code} → ${t.el?.code} cắt qua hộp ${o.el?.code}`);
        }
      }
      lines.push({ id: c.attrs.id, pts: vis, ends: [s, t] });
    }
    checkOverlaps(VW, lines);
  }
  for (const e of elements.values()) ok(usedEl.has(e.id), W, `phần tử ${e.code} không xuất hiện trên view nào`);
  for (const r of rels.values()) ok(usedRel.has(r.id), W, `quan hệ ${r.id} không xuất hiện trên view nào`);
  return { elements: elements.size, relations: rels.size, views: views.length };
}

// =====================================================================================
// BPMN
// =====================================================================================
const BPMN_TYPE = {
  'User task': ['userTask'], 'Service task': ['serviceTask'], 'Business rule task': ['businessRuleTask'], 'Send task': ['sendTask'],
  'Exclusive gateway': ['exclusiveGateway'], 'Exclusive gateway (gộp)': ['exclusiveGateway', 'merge'],
  'Event-based gateway + timer 24h': ['eventBasedGateway', 'PT24H'],
  'Start event': ['startEvent'], 'Message start event': ['startEvent', 'message'], 'End event': ['endEvent'],
  'Terminate end event': ['endEvent', 'terminate'],
  'Message intermediate catch event': ['intermediateCatchEvent', 'message'],
  'Timer intermediate catch event': ['intermediateCatchEvent', 'timer'],
};
const FLOW_NODE = /^(task|userTask|serviceTask|businessRuleTask|sendTask|receiveTask|manualTask|scriptTask|startEvent|endEvent|intermediateCatchEvent|intermediateThrowEvent|boundaryEvent|exclusiveGateway|parallelGateway|inclusiveGateway|eventBasedGateway|subProcess|callActivity)$/;
const isTask = (t) => /Task$|^task$/.test(t);

function bpmnSpecFromGlossary() {
  const text = fs.readFileSync(path.join(ROOT, 'docs/glossary.md'), 'utf8');
  const tables = parseMarkdownTables(text);
  const fileOf = new Map();
  for (const t of tables) if (t.header.includes('File BPMN')) for (const { row } of t.rows) fileOf.set(row['Mã'], row['File BPMN']);
  const pools = tables.find((t) => t.header.includes('Pool chính') && t.header.includes('Làn'));
  if (!pools) throw new Error('glossary thiếu bảng pool/làn (mục 2.5)');
  return [...fileOf.entries()].map(([bp, file]) => {
    const prefix = file.slice(0, 7);
    const row = pools.rows.find((r) => r.row.File === prefix)?.row;
    if (!row) throw new Error(`bảng pool/làn thiếu dòng ${prefix}`);
    const lanes = row['Làn'].split(/,(?![^(]*\))/).map((s) => s.trim()).map((s) => {
      const m = /^(\S+)(?:\s+\((.*)\))?$/.exec(s);
      return { code: m[1], note: m[2] };
    });
    return { bp, file, ext: row['Pool thu gọn'].trim(), main: row['Pool chính'].trim(), lanes };
  });
}

function checkBpmn(spec) {
  const file = path.join(ROOT, 'models/bpmn', spec.file);
  const W = rel(file);
  if (!ok(fs.existsSync(file), W, 'không tồn tại')) return null;
  const root = parseXml(fs.readFileSync(file, 'utf8'));
  ok(root.name === 'bpmn:definitions', W, 'phần tử gốc phải là bpmn:definitions');
  ok(root.attrs['xmlns:bpmn'] === 'http://www.omg.org/spec/BPMN/20100524/MODEL', W, 'sai namespace bpmn');
  ok(root.attrs['xmlns:bpmndi'] === 'http://www.omg.org/spec/BPMN/20100524/DI', W, 'sai namespace bpmndi');
  ok(!!root.attrs.targetNamespace, W, 'thiếu targetNamespace');
  const ids = new Map();
  walk(root, (n) => {
    if (n.attrs.id === undefined) return;
    ok(!ids.has(n.attrs.id), W, `ID trùng: ${n.attrs.id}`);
    ok(/^[A-Za-z_][\w.-]*$/.test(n.attrs.id), W, `ID ${n.attrs.id} không phải NCName`);
    ids.set(n.attrs.id, n);
  });
  const local = (n) => n.name.replace(/^bpmn:/, '');

  // Collaboration, pool
  const collab = kids(root, 'bpmn:collaboration');
  const procs = kids(root, 'bpmn:process');
  if (!ok(collab.length === 1 && procs.length === 1, W, 'cần đúng 1 collaboration và 1 process')) return null;
  const proc = procs[0];
  const parts = kids(collab[0], 'bpmn:participant');
  const main = parts.find((p) => p.attrs.processRef === proc.attrs.id);
  const ext = parts.find((p) => !p.attrs.processRef);
  ok(parts.length === 2 && main && ext, W, 'cần 1 pool chính (processRef) và 1 pool thu gọn');
  const [mainCode, mainActor] = spec.main.replace(/[()]/g, '').split(/\s+/);
  ok(mainCode === spec.bp, W, `bảng pool ghi pool chính ${mainCode}, file thuộc ${spec.bp}`);
  ok(main?.attrs.name === `${expectName(spec.bp)} (${mainActor})`, W, `tên pool chính "${main?.attrs.name}" sai`);
  ok(ext?.attrs.name === expectName(spec.ext), W, `tên pool thu gọn "${ext?.attrs.name}" phải là "${expectName(spec.ext)}"`);
  ok(proc.attrs.name === expectName(spec.bp), W, `tên process "${proc.attrs.name}" sai`);

  // Làn
  const laneNodes = [];
  walk(proc, (n) => { if (n.name === 'bpmn:lane') laneNodes.push(n); });
  ok(laneNodes.length === spec.lanes.length, W, `cần ${spec.lanes.length} làn, đang có ${laneNodes.length}`);
  spec.lanes.forEach((l, k) => {
    const n = laneNodes[k];
    const want = expectName(l.code) + (l.note ? ` (${l.note})` : '');
    ok(n?.attrs.name === want, W, `làn ${k + 1} phải là "${want}", đang là "${n?.attrs.name}"`);
  });

  // Nút
  const nodes = new Map();
  for (const n of proc.children) {
    const t = local(n);
    if (!FLOW_NODE.test(t)) continue;
    nodes.set(n.attrs.id, { id: n.attrs.id, type: t, node: n, name: n.attrs.name ?? '',
      inc: kids(n, 'bpmn:incoming').map((x) => x.text.trim()), out: kids(n, 'bpmn:outgoing').map((x) => x.text.trim()) });
  }
  const laneOf = new Map();
  for (const l of laneNodes) {
    for (const r of kids(l, 'bpmn:flowNodeRef')) {
      const id = r.text.trim();
      ok(nodes.has(id), W, `làn ${l.attrs.id} tham chiếu nút không tồn tại ${id}`);
      ok(!laneOf.has(id), W, `nút ${id} nằm ở hai làn`);
      laneOf.set(id, l);
    }
  }
  const expected = [...G.values()].filter((e) => e.of === spec.bp);
  for (const e of expected) ok(nodes.has(e.code), W, `thiếu ${e.code} "${e.name}" của glossary`);
  for (const n of nodes.values()) {
    const where = `${W} [${n.id}]`;
    const g = G.get(n.id);
    ok(laneOf.has(n.id), where, 'không thuộc làn nào');
    if (!ok(g && g.of === spec.bp, where, `mã không có trong glossary với "Thuộc" = ${spec.bp}`)) continue;
    const isMerge = n.id.startsWith('M-');
    ok(n.name === (isMerge ? '' : expectName(n.id)), where, `tên "${n.name}" khác glossary`);
    const defs = n.node.children.map(local);
    let want = BPMN_TYPE[g.type];
    const boundary = /^(Timer|Message) boundary event( không ngắt)? \(trên (\S+)\)$/.exec(g.type);
    if (boundary) {
      want = ['boundaryEvent', boundary[1].toLowerCase()];
      boundary.shift();
      ok(n.node.attrs.attachedToRef === boundary[2], where, `phải gắn vào ${boundary[2]}`);
      ok(n.node.attrs.cancelActivity === (boundary[1] ? 'false' : 'true'), where, `cancelActivity phải là ${boundary[1] ? 'false (không ngắt)' : 'true (ngắt)'}`);
      ok(n.inc.length === 0, where, 'boundary event không được có luồng vào');
    }
    if (!ok(!!want, where, `loại BPMN "${g.type}" chưa có trong bảng ánh xạ`)) continue;
    ok(n.type === want[0], where, `loại ${n.type}, glossary yêu cầu ${g.type}`);
    if (want.includes('message')) ok(defs.includes('messageEventDefinition'), where, 'thiếu messageEventDefinition');
    if (want.includes('timer')) ok(defs.includes('timerEventDefinition'), where, 'thiếu timerEventDefinition');
    if (want.includes('terminate')) ok(defs.includes('terminateEventDefinition'), where, 'thiếu terminateEventDefinition');
    if (want.includes('merge')) ok(n.inc.length >= 2 && n.out.length === 1, where, 'cổng gộp phải có ≥2 luồng vào và 1 luồng ra');
    if (!want.includes('message') && !want.includes('timer') && !want.includes('terminate') && /Event$/.test(n.type)) {
      ok(!defs.some((d) => /EventDefinition$/.test(d)), where, 'sự kiện không được có event definition');
    }
    if (isTask(n.type)) ok(wrapLines(n.name, Math.floor(130 / CHAR_W)) <= 5, where, 'tên quá dài cho task 140×80');
    scanCodes(where, n.name);
  }

  // Luồng tuần tự: incoming/outgoing hai đầu
  const flows = new Map();
  for (const f of kids(proc, 'bpmn:sequenceFlow')) {
    const where = `${W} [${f.attrs.id}]`;
    const s = nodes.get(f.attrs.sourceRef), t = nodes.get(f.attrs.targetRef);
    flows.set(f.attrs.id, { id: f.attrs.id, s, t, node: f, cond: kids(f, 'bpmn:conditionExpression')[0] });
    if (!ok(s && t, where, 'sourceRef/targetRef không tồn tại')) continue;
    ok(s.out.includes(f.attrs.id), where, `${s.id} thiếu <bpmn:outgoing>${f.attrs.id}`);
    ok(t.inc.includes(f.attrs.id), where, `${t.id} thiếu <bpmn:incoming>${f.attrs.id}`);
    const c = flows.get(f.attrs.id).cond;
    if (c) ok(c.attrs['xsi:type'] === 'bpmn:tFormalExpression' && c.text.trim(), where, 'conditionExpression phải là tFormalExpression, không rỗng');
    if (f.attrs.name) scanCodes(where, f.attrs.name);
  }
  for (const n of nodes.values()) {
    const where = `${W} [${n.id}]`;
    for (const id of n.inc) ok(flows.get(id)?.t === n, where, `<bpmn:incoming>${id} không phải luồng đi vào nút này`);
    for (const id of n.out) ok(flows.get(id)?.s === n, where, `<bpmn:outgoing>${id} không phải luồng đi ra từ nút này`);
    if (n.type === 'startEvent') ok(n.inc.length === 0 && n.out.length >= 1, where, 'start event: 0 luồng vào, ≥1 luồng ra');
    else if (n.type === 'endEvent') ok(n.out.length === 0 && n.inc.length >= 1, where, 'end event: ≥1 luồng vào, 0 luồng ra');
    else if (n.type === 'boundaryEvent') ok(n.out.length >= 1, where, 'boundary event phải có luồng ra');
    else ok(n.inc.length >= 1 && n.out.length >= 1, where, 'nút giữa phải có luồng vào và luồng ra');
    // Rẽ nhánh: mọi nhánh trừ default phải có điều kiện
    const outs = n.out.map((id) => flows.get(id)).filter(Boolean);
    const def = n.node.attrs.default;
    if (def) ok(n.out.includes(def), where, `default="${def}" không phải luồng ra của nút`);
    if (def) ok(!flows.get(def)?.cond, where, 'luồng default không được có điều kiện');
    if (n.type === 'exclusiveGateway' && outs.length > 1) {
      ok(!!def, where, 'gateway rẽ nhánh phải có luồng default');
      for (const f of outs) if (f.id !== def) ok(!!f.cond, where, `nhánh ${f.id} thiếu conditionExpression`);
      ok(outs.every((f) => !!f.node.attrs.name), where, 'mọi nhánh của gateway rẽ nhánh phải có tên');
    }
    // Mọi rẽ nhánh phải đi qua gateway: task chỉ có đúng 1 luồng ra, không điều kiện, không default
    if (isTask(n.type)) {
      ok(outs.length <= 1, where, `task có ${outs.length} luồng ra; rẽ nhánh phải đặt exclusive gateway sau task`);
      ok(!outs.some((f) => f.cond) && !def, where, 'task không được có luồng ra có điều kiện hoặc default');
    }
    if (/Event$/.test(n.type)) ok(outs.length <= 1, where, 'sự kiện không được rẽ nhiều nhánh');
    if (n.type === 'eventBasedGateway') {
      ok(outs.length >= 2 && outs.every((f) => f.t?.type === 'intermediateCatchEvent' && !f.cond), where,
        'event-based gateway: ≥2 nhánh, mỗi nhánh tới intermediate catch event, không điều kiện');
      if (BPMN_TYPE[G.get(n.id)?.type]?.includes('PT24H')) {
        ok(outs.some((f) => f.t && kids(f.t.node, 'bpmn:timerEventDefinition').some((d) =>
          kids(d, 'bpmn:timeDuration').some((x) => x.text.trim() === 'PT24H'))), where, 'thiếu nhánh timer PT24H');
      }
    }
  }
  // Tới được mọi nút từ start event
  const seen = new Set();
  const stack = [...nodes.values()].filter((n) => n.type === 'startEvent');
  while (stack.length) {
    const n = stack.pop();
    if (seen.has(n.id)) continue;
    seen.add(n.id);
    for (const id of n.out) if (flows.get(id)?.t) stack.push(flows.get(id).t);
    for (const b of nodes.values()) if (b.node.attrs.attachedToRef === n.id) stack.push(b);
  }
  for (const n of nodes.values()) ok(seen.has(n.id), `${W} [${n.id}]`, 'không đi tới được từ start event');

  // Message flow
  const msgs = kids(collab[0], 'bpmn:messageFlow');
  for (const m of msgs) {
    const where = `${W} [${m.attrs.id}]`;
    const ends = [m.attrs.sourceRef, m.attrs.targetRef];
    ok(ends.includes(ext?.attrs.id), where, 'một đầu phải là pool thu gọn');
    const inner = ends.find((e) => e !== ext?.attrs.id);
    ok(nodes.has(inner), where, `đầu ${inner} không phải nút trong process`);
    const n = nodes.get(inner);
    if (n && m.attrs.targetRef === inner && /Event$/.test(n.type)) {
      ok(kids(n.node, 'bpmn:messageEventDefinition').length === 1, where, 'sự kiện nhận message flow phải là message event');
    }
    if (m.attrs.name) scanCodes(where, m.attrs.name);
  }

  // ----- DI -----
  const planes = [];
  walk(root, (n) => { if (n.name === 'bpmndi:BPMNPlane') planes.push(n); });
  if (!ok(planes.length === 1 && planes[0].attrs.bpmnElement === collab[0].attrs.id, W, 'BPMNPlane phải trỏ tới collaboration')) return null;
  const shapes = new Map(), edges = new Map();
  for (const s of kids(planes[0], 'bpmndi:BPMNShape')) {
    ok(!shapes.has(s.attrs.bpmnElement), W, `${s.attrs.bpmnElement} có hai BPMNShape`);
    ok(ids.has(s.attrs.bpmnElement), W, `BPMNShape ${s.attrs.id} trỏ tới phần tử không tồn tại`);
    const b = kids(s, 'dc:Bounds')[0].attrs;
    const lb = kids(s, 'bpmndi:BPMNLabel')[0];
    const la = lb && kids(lb, 'dc:Bounds')[0].attrs;
    shapes.set(s.attrs.bpmnElement, { node: s, box: { x: +b.x, y: +b.y, w: +b.width, h: +b.height },
      label: la && { x: +la.x, y: +la.y, w: +la.width, h: +la.height } });
  }
  for (const e of kids(planes[0], 'bpmndi:BPMNEdge')) {
    ok(!edges.has(e.attrs.bpmnElement), W, `${e.attrs.bpmnElement} có hai BPMNEdge`);
    const lb = kids(e, 'bpmndi:BPMNLabel')[0];
    const la = lb && kids(lb, 'dc:Bounds')[0].attrs;
    edges.set(e.attrs.bpmnElement, { pts: kids(e, 'di:waypoint').map((w) => [+w.attrs.x, +w.attrs.y]),
      label: la && { x: +la.x, y: +la.y, w: +la.width, h: +la.height } });
  }
  for (const p of parts) ok(shapes.get(p.attrs.id)?.node.attrs.isHorizontal === 'true', W, `pool ${p.attrs.id} thiếu BPMNShape isHorizontal`);
  for (const l of laneNodes) ok(shapes.get(l.attrs.id)?.node.attrs.isHorizontal === 'true', W, `làn ${l.attrs.id} thiếu BPMNShape isHorizontal`);
  for (const n of nodes.values()) ok(shapes.has(n.id), W, `nút ${n.id} thiếu BPMNShape`);
  for (const f of flows.values()) ok(edges.has(f.id), W, `luồng ${f.id} thiếu BPMNEdge`);
  for (const m of msgs) ok(edges.has(m.attrs.id), W, `message flow ${m.attrs.id} thiếu BPMNEdge`);

  // Hình học
  const poolBox = shapes.get(main?.attrs.id)?.box;
  laneNodes.forEach((l) => {
    const b = shapes.get(l.attrs.id)?.box;
    if (!b || !poolBox) return;
    ok(b.x >= poolBox.x && b.y >= poolBox.y && b.x + b.w <= poolBox.x + poolBox.w && b.y + b.h <= poolBox.y + poolBox.h,
      W, `làn ${l.attrs.id} tràn khỏi pool`);
    ok(l.attrs.name.length * CHAR_W <= 2 * b.h, W, `tên làn "${l.attrs.name}" quá dài so với chiều cao làn`);
  });
  ok(!rectHit(shapes.get(ext?.attrs.id)?.box ?? { x: 0, y: 0, w: 0, h: 0 }, poolBox ?? { x: 0, y: 0, w: 0, h: 0 }, 20), W, 'hai pool đè hoặc sát nhau');
  for (const n of nodes.values()) {
    const s = shapes.get(n.id), lb = shapes.get(laneOf.get(n.id)?.attrs.id);
    if (!s || !lb) continue;
    const b = s.box;
    ok(b.x >= lb.box.x && b.y >= lb.box.y && b.x + b.w <= lb.box.x + lb.box.w && b.y + b.h <= lb.box.y + lb.box.h + (n.type === 'boundaryEvent' ? b.h : 0),
      `${W} [${n.id}]`, 'hình nằm ngoài làn của nó');
  }
  const nodeList = [...nodes.values()].filter((n) => shapes.has(n.id));
  for (let i = 0; i < nodeList.length; i++) {
    for (let j = i + 1; j < nodeList.length; j++) {
      const a = nodeList[i], b = nodeList[j];
      if (a.node.attrs.attachedToRef === b.id || b.node.attrs.attachedToRef === a.id) {
        const [be, host] = a.type === 'boundaryEvent' ? [a, b] : [b, a];
        const bb = shapes.get(be.id).box, hb = shapes.get(host.id).box;
        ok(onBorder([bb.x + bb.w / 2, bb.y + bb.h / 2], hb), `${W} [${be.id}]`, 'tâm boundary event phải nằm trên viền task');
        continue;
      }
      ok(!rectHit(shapes.get(a.id).box, shapes.get(b.id).box, 15), W, `hình ${a.id} và ${b.id} đè hoặc sát nhau`);
    }
  }
  const pointShape = (t) => /Event$|Gateway$/.test(t);
  const borderOk = (p, n, box) => (n && pointShape(n.type)
    ? [[box.x + box.w / 2, box.y], [box.x + box.w / 2, box.y + box.h], [box.x, box.y + box.h / 2], [box.x + box.w, box.y + box.h / 2]]
      .some(([x, y]) => eq(p[0], x) && eq(p[1], y))
    : onBorder(p, box));
  const lines = [];
  const edgeCheck = (id, sId, tId) => {
    const where = `${W} [${id}]`;
    const e = edges.get(id);
    if (!e) return;
    const sN = nodes.get(sId), tN = nodes.get(tId);
    const sB = shapes.get(sId)?.box, tB = shapes.get(tId)?.box;
    if (!ok(e.pts.length >= 2 && sB && tB, where, 'cần ≥2 waypoint và hình hai đầu')) return;
    const first = e.pts[0], last = e.pts[e.pts.length - 1];
    ok(borderOk(first, sN, sB), where, `waypoint đầu (${first}) không chạm viền ${sId}`);
    ok(borderOk(last, tN, tB), where, `waypoint cuối (${last}) không chạm viền ${tId}`);
    let orth = true;
    for (const [a, b] of segments(e.pts)) orth &&= eq(a[0], b[0]) || eq(a[1], b[1]);
    ok(orth, where, 'đường không vuông góc');
    const segs = segments(e.pts);
    ok(!segHitsRect(...segs[0], { x: sB.x + 1, y: sB.y + 1, w: sB.w - 2, h: sB.h - 2 }), where, 'đoạn đầu đi xuyên vào hình nguồn');
    ok(!segHitsRect(...segs[segs.length - 1], { x: tB.x + 1, y: tB.y + 1, w: tB.w - 2, h: tB.h - 2 }), where, 'đoạn cuối đi xuyên vào hình đích');
    const host = sN?.node.attrs.attachedToRef;
    for (const [a, b] of segs) {
      for (const n of nodeList) {
        if (n.id === sId || n.id === tId || n.id === host || n.node.attrs.attachedToRef === sId || n.node.attrs.attachedToRef === tId) continue;
        ok(!segHitsRect(a, b, shapes.get(n.id).box, 3), where, `đường cắt qua ${n.id}`);
      }
    }
    lines.push({ id, pts: e.pts, ends: [{ id: sId, box: sB }, { id: tId, box: tB }], label: e.label });
  };
  for (const f of flows.values()) if (f.s && f.t) edgeCheck(f.id, f.s.id, f.t.id);
  for (const m of msgs) edgeCheck(m.attrs.id, m.attrs.sourceRef, m.attrs.targetRef);
  checkOverlaps(W, lines);

  // Nhãn: sự kiện/gateway có tên và luồng có tên phải có BPMNLabel, không đè hình, nhãn khác, đường nối
  const labels = [];
  for (const n of nodeList) {
    if (isTask(n.type) || !n.name) continue;
    const l = shapes.get(n.id).label;
    if (ok(!!l, `${W} [${n.id}]`, 'thiếu BPMNLabel')) labels.push({ id: n.id, box: l, own: n.id });
  }
  for (const f of [...flows.values()].filter((x) => x.node.attrs.name).map((x) => x.id).concat(msgs.filter((m) => m.attrs.name).map((m) => m.attrs.id))) {
    const l = edges.get(f)?.label;
    if (ok(!!l, `${W} [${f}]`, 'luồng có tên nhưng thiếu BPMNLabel')) labels.push({ id: f, box: l, own: f });
  }
  for (let i = 0; i < labels.length; i++) {
    const L = labels[i];
    for (const n of nodeList) ok(!rectHit(L.box, shapes.get(n.id).box, 1), W, `nhãn của ${L.id} đè hình ${n.id}`);
    for (let j = i + 1; j < labels.length; j++) ok(!rectHit(L.box, labels[j].box, 2), W, `nhãn ${L.id} đè nhãn ${labels[j].id}`);
    for (const ln of lines) {
      for (const [a, b] of segments(ln.pts)) ok(!segHitsRect(a, b, L.box, 1), W, `nhãn ${L.id} bị đường ${ln.id} cắt qua`);
    }
  }
  return { nodes: nodes.size, flows: flows.size, msgs: msgs.length };
}

// =====================================================================================
// Chạy
// =====================================================================================
const archiFile = path.join(ROOT, 'models/lastmile.archimate');
const summary = [];
try {
  const r = checkArchimate(archiFile);
  summary.push(`models/lastmile.archimate: ${r.elements} phần tử, ${r.relations} quan hệ, ${r.views} view`);
} catch (e) { err(rel(archiFile), `XML lỗi: ${e.message}`); }

const specs = bpmnSpecFromGlossary();
for (const spec of specs) {
  try {
    const r = checkBpmn(spec);
    if (r) summary.push(`models/bpmn/${spec.file}: ${r.nodes} nút, ${r.flows} luồng, ${r.msgs} message flow`);
  } catch (e) { err(`models/bpmn/${spec.file}`, `XML lỗi: ${e.message}`); }
}
const extra = fs.existsSync(path.join(ROOT, 'models/bpmn'))
  ? fs.readdirSync(path.join(ROOT, 'models/bpmn')).filter((f) => f.endsWith('.bpmn') && !specs.some((s) => s.file === f)) : [];
for (const f of extra) err(`models/bpmn/${f}`, 'file BPMN không có trong glossary mục 2.2');

console.log(summary.join('\n'));
for (const w of warnings) console.log(`CẢNH BÁO  ${w}`);
for (const e of errors) console.log(`LỖI  ${e}`);
console.log(`\n${checks} phép kiểm, ${errors.length} lỗi, ${warnings.length} cảnh báo.`);
process.exit(errors.length ? 1 : 0);
