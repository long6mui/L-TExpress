#!/usr/bin/env node
// Vẽ lại 6 view ArchiMate và 3 BPMN thành hình vector TikZ cho báo cáo (report/figures/gen/*.tex).
// Đọc đúng tọa độ trong models/ (do gen-models.mjs sinh), nên hình trong báo cáo khớp 1–1 với file Archi/Camunda.
// Chữ trong hình dùng font của báo cáo và lớn hơn ảnh xuất từ Archi, để vẫn đọc được khi thu nhỏ vào trang A4.
// Chạy: node tools/gen-figures.mjs   (sau gen-models.mjs)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseXml, walk, kids } from './lib/xml.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'report/figures/gen');
fs.mkdirSync(OUT, { recursive: true });

const n2 = (v) => Number(v.toFixed(2));
const pt = ([x, y]) => `(${n2(x)},${n2(y)})`;
const tex = (s) => String(s)
  .replace(/\\/g, '\\textbackslash{}')
  .replace(/([&%$#_{}])/g, '\\$1')
  .replace(/~/g, '\\textasciitilde{}')
  .replace(/\^/g, '\\textasciicircum{}');
// Hình trong báo cáo chỉ ghi tên cho dễ đọc: bỏ mã đứng đầu (vd. "AC-01 Quản lý đơn" → "Quản lý đơn") và
// cụm ngoặc chỉ gồm mã (vd. "Hệ thống tự động (AC-05, AC-06)"). Mã vẫn nằm trong file mô hình, tra ở Phụ lục A.
// Riêng R1–R4 giữ mã vì báo cáo dùng chúng làm tay nắm truy vết.
const CODE = /^([A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*(?:\.\d+)?|R\d+)(\s|$)/;
const ONLY_CODES = /[A-Z][A-Z0-9_]*(?:-[A-Z0-9_]+)*(?:\.\d+)*|R\d+|\.\.|,|và|từ|–|\s/g;
const label = (s) => {
  const m = CODE.exec(s);
  if (m && /^R\d+$/.test(m[1])) return `\\mbox{${tex(m[1])}}${tex(s.slice(m[1].length))}`;
  let rest = m ? s.slice(m[1].length).trim() : s;
  rest = rest.replace(/\s*\(([^()]*)\)/g, (all, inner) => (inner.replace(ONLY_CODES, '') === '' ? '' : all)).trim();
  return tex(rest || s);
};
const header = (src) => [
  `% Sinh tự động bởi tools/gen-figures.mjs từ ${src}. Không sửa tay: sửa tools/gen-models.mjs rồi chạy lại hai script.`,
  '\\begin{tikzpicture}[x=1pt,y=-1pt]',
];

// ---------------------------------------------------------------------------------------
// Kiểu dùng chung (được \input trong main.tex)
// ---------------------------------------------------------------------------------------
const STYLES = String.raw`% Sinh tự động bởi tools/gen-figures.mjs. Kiểu vẽ cho hình ArchiMate và BPMN.
\definecolor{amMot}{HTML}{CCCCFF}
\definecolor{amBus}{HTML}{FFFFB5}
\definecolor{amApp}{HTML}{B5FFFF}
\definecolor{amTec}{HTML}{C9E7B7}
\definecolor{amPla}{HTML}{E0FFE0}
\definecolor{amWp}{HTML}{FFE0E0}
\newcommand{\mfArch}{\fontsize{14}{15.5}\selectfont\hyphenpenalty=10000\exhyphenpenalty=10000}
\newcommand{\mfType}{\fontsize{9}{10}\selectfont\itshape}
\newcommand{\mfTask}{\fontsize{14}{15.5}\selectfont\hyphenpenalty=10000\exhyphenpenalty=10000}
\newcommand{\mfLabel}{\fontsize{13}{15}\selectfont\hyphenpenalty=10000\exhyphenpenalty=10000}
\newcommand{\mfLane}{\fontsize{11}{12}\selectfont\hyphenpenalty=10000\exhyphenpenalty=10000}
\newcommand{\mfPool}{\fontsize{14}{15}\selectfont\bfseries}
\tikzset{
  am box/.style={draw=black!70, line width=0.9pt},
  am rel/.style={line width=1.1pt, black!80},
  am Association/.style={am rel},
  am Influence/.style={am rel, dash pattern=on 6pt off 4pt, -{Straight Barb[length=9pt,width=9pt]}},
  am Realization/.style={am rel, dash pattern=on 3pt off 3pt, -{Triangle[open,length=11pt,width=11pt]}},
  am Serving/.style={am rel, -{Straight Barb[length=9pt,width=10pt]}},
  am Assignment/.style={am rel, {Circle[length=6pt]}-{Stealth[length=10pt,width=8pt]}},
  am AccessW/.style={am rel, densely dotted, -{Straight Barb[length=7pt,width=7pt]}},
  am AccessR/.style={am rel, densely dotted, {Straight Barb[length=7pt,width=7pt]}-},
  am AccessRW/.style={am rel, densely dotted, {Straight Barb[length=7pt,width=7pt]}-{Straight Barb[length=7pt,width=7pt]}},
  am Triggering/.style={am rel, -{Triangle[length=10pt,width=8pt]}},
  am Flow/.style={am rel, dash pattern=on 6pt off 4pt, -{Triangle[length=10pt,width=8pt]}},
  am Aggregation/.style={am rel, {Diamond[open,length=14pt,width=9pt]}-},
  bp line/.style={line width=1.1pt},
  bp seq/.style={bp line, -{Triangle[length=9pt,width=7pt]}},
  bp msg/.style={line width=1pt, dash pattern=on 5pt off 4pt, {Circle[open,length=7pt]}-{Triangle[open,length=10pt,width=8pt]}},
}
% \modelfig{tên}{chiều cao tối đa}: ưu tiên ảnh xuất thủ công từ Archi/Camunda, theo thứ tự
% figures/export/<tên>.pdf rồi ../models/export/<tên>.png; nếu chưa có thì dùng bản vector sinh từ mô hình.
% Co theo chiều rộng dòng hoặc chiều cao tối đa, lấy giá trị nhỏ hơn.
\newsavebox{\mfbox}
\newcommand{\modelfig}[2]{%
  \IfFileExists{figures/export/#1.pdf}%
    {\sbox{\mfbox}{\includegraphics{figures/export/#1.pdf}}}%
    {\IfFileExists{../models/export/#1.png}%
      {\sbox{\mfbox}{\includegraphics{../models/export/#1.png}}}%
      {\sbox{\mfbox}{\input{figures/gen/#1.tex}}}}%
  \ifdim\fpeval{\the\ht\mfbox/\the\wd\mfbox}pt>\fpeval{\the\dimexpr#2\relax/\the\linewidth}pt
    \resizebox{!}{#2}{\usebox{\mfbox}}%
  \else
    \resizebox{\linewidth}{!}{\usebox{\mfbox}}%
  \fi}
`;

// ---------------------------------------------------------------------------------------
// ArchiMate
// ---------------------------------------------------------------------------------------
const LAYER = {
  Stakeholder: 'amMot', Driver: 'amMot', Assessment: 'amMot', Goal: 'amMot', Outcome: 'amMot', Principle: 'amMot',
  Constraint: 'amMot', Requirement: 'amMot',
  BusinessActor: 'amBus', BusinessRole: 'amBus', BusinessProcess: 'amBus', BusinessService: 'amBus', Representation: 'amBus',
  ApplicationComponent: 'amApp', ApplicationService: 'amApp', DataObject: 'amApp',
  Node: 'amTec', Device: 'amTec', SystemSoftware: 'amTec',
  Plateau: 'amPla', Gap: 'amPla', WorkPackage: 'amWp',
};
const TYPE_LABEL = {
  BusinessActor: 'Business Actor', BusinessRole: 'Business Role', BusinessProcess: 'Business Process',
  BusinessService: 'Business Service', ApplicationComponent: 'Application Component',
  ApplicationService: 'Application Service', DataObject: 'Data Object', SystemSoftware: 'System Software',
  WorkPackage: 'Work Package',
};
const wrapCount = (s, n) => {
  let lines = 0, cur = 0;
  for (const w of s.split(/\s+/)) {
    if (cur === 0) { lines++; cur = w.length; } else if (cur + 1 + w.length <= n) cur += 1 + w.length; else { lines++; cur = w.length; }
  }
  return lines;
};

function archiFigures() {
  const file = path.join(ROOT, 'models/lastmile.archimate');
  const root = parseXml(fs.readFileSync(file, 'utf8'));
  const els = new Map();
  walk(root, (n) => { if (n.name === 'element' && n.attrs.id) els.set(n.attrs.id, n); });
  const made = [];
  walk(root, (v) => {
    if (v.attrs['xsi:type'] !== 'archimate:ArchimateDiagramModel') return;
    const tag = v.attrs.name.split(' ')[0].toLowerCase();
    const objs = new Map();
    walk(v, (c) => {
      if (c.name !== 'child') return;
      const b = kids(c, 'bounds')[0].attrs;
      objs.set(c.attrs.id, { x: +b.x, y: +b.y, w: +b.width, h: +b.height, el: els.get(c.attrs.archimateElement) });
    });
    const o = header('models/lastmile.archimate');
    // Đường nối trước, hộp sau (hộp che phần đầu/cuối nằm trong hộp)
    walk(v, (c) => {
      if (c.name !== 'sourceConnection') return;
      const s = objs.get(c.attrs.source), t = objs.get(c.attrs.target);
      const r = els.get(c.attrs.archimateRelationship);
      const sc = [s.x + s.w / 2, s.y + s.h / 2], tc = [t.x + t.w / 2, t.y + t.h / 2];
      const bends = kids(c, 'bendpoint').map((b) => [sc[0] + +b.attrs.startX, sc[1] + +b.attrs.startY]);
      const clip = (inside, outside, box) => (Math.abs(inside[0] - outside[0]) < 0.5
        ? [inside[0], outside[1] > inside[1] ? box.y + box.h : box.y]
        : [outside[0] > inside[0] ? box.x + box.w : box.x, inside[1]]);
      const p1 = bends[0] ?? tc, pn = bends[bends.length - 1] ?? sc;
      const pts = [clip(sc, p1, s), ...bends, clip(tc, pn, t)];
      let type = r.attrs['xsi:type'].replace('archimate:', '').replace('Relationship', '');
      if (type === 'Access') type = { 1: 'AccessR', 3: 'AccessRW' }[r.attrs.accessType] ?? 'AccessW';
      o.push(`\\draw[am ${type}] ${pts.map(pt).join(' -- ')};`);
    });
    for (const b of objs.values()) {
      const t = b.el.attrs['xsi:type'].replace('archimate:', '');
      const name = b.el.attrs.name;
      o.push(`\\filldraw[am box, fill=${LAYER[t] ?? 'white'}] ${pt([b.x, b.y])} rectangle ++(${b.w},${b.h});`);
      o.push(`\\node[anchor=north, inner sep=0, text width=${b.w - 12}pt, align=center, font=\\mfArch] at ${pt([b.x + b.w / 2, b.y + 6])} {${label(name)}};`);
      if (wrapCount(name, 25) <= 3) {
        o.push(`\\node[anchor=south east, inner sep=0, font=\\mfType, text=black!55] at ${pt([b.x + b.w - 4, b.y + b.h - 3])} {${TYPE_LABEL[t] ?? t}};`);
      }
    }
    o.push('\\end{tikzpicture}');
    fs.writeFileSync(path.join(OUT, `archi-${tag}.tex`), o.join('\n') + '\n', 'utf8');
    made.push(`archi-${tag}`);
  });
  return made;
}

// ---------------------------------------------------------------------------------------
// BPMN
// ---------------------------------------------------------------------------------------
function envelope(o, cx, cy, filled = false) {
  const w = 16, h = 11, x = cx - w / 2, y = cy - h / 2;
  o.push(`\\draw[line width=0.8pt${filled ? ', fill=black' : ''}] ${pt([x, y])} rectangle ++(${w},${h});`);
  o.push(`\\draw[line width=0.8pt${filled ? ', white' : ''}] ${pt([x, y])} -- ${pt([cx, cy + 1])} -- ${pt([x + w, y])};`);
}
function clock(o, cx, cy) {
  o.push(`\\draw[line width=0.8pt, fill=white] ${pt([cx, cy])} circle (10);`);
  for (let k = 0; k < 12; k++) {
    const a = (k * Math.PI) / 6;
    o.push(`\\draw[line width=0.5pt] ${pt([cx + 8 * Math.cos(a), cy + 8 * Math.sin(a)])} -- ${pt([cx + 10 * Math.cos(a), cy + 10 * Math.sin(a)])};`);
  }
  o.push(`\\draw[line width=0.8pt] ${pt([cx, cy - 7])} -- ${pt([cx, cy])} -- ${pt([cx + 5, cy + 2])};`);
}
function taskMarker(o, type, x, y) {
  if (type === 'userTask') {
    o.push(`\\draw[line width=0.7pt] ${pt([x + 13, y + 10])} circle (3.2);`);
    o.push(`\\draw[line width=0.7pt] ${pt([x + 6, y + 21])} .. controls ${pt([x + 6, y + 13])} and ${pt([x + 20, y + 13])} .. ${pt([x + 20, y + 21])} -- cycle;`);
  } else if (type === 'serviceTask') {
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      o.push(`\\draw[line width=1.6pt] ${pt([x + 13 + 4 * Math.cos(a), y + 14 + 4 * Math.sin(a)])} -- ${pt([x + 13 + 7.5 * Math.cos(a), y + 14 + 7.5 * Math.sin(a)])};`);
    }
    o.push(`\\draw[line width=0.8pt, fill=white] ${pt([x + 13, y + 14])} circle (5);`);
    o.push(`\\draw[line width=0.8pt] ${pt([x + 13, y + 14])} circle (2);`);
  } else if (type === 'businessRuleTask') {
    o.push(`\\draw[line width=0.7pt] ${pt([x + 6, y + 7])} rectangle ++(17,12);`);
    o.push(`\\fill[black!35] ${pt([x + 6, y + 7])} rectangle ++(17,3.5);`);
    o.push(`\\draw[line width=0.5pt] ${pt([x + 6, y + 14.5])} -- ++(17,0) ${pt([x + 11, y + 10.5])} -- ++(0,8.5);`);
  } else if (type === 'sendTask') {
    envelope(o, x + 15, y + 13, true);
  }
}

function bpmnFigure(file) {
  const src = fs.readFileSync(path.join(ROOT, 'models/bpmn', file), 'utf8');
  const root = parseXml(src);
  const byId = new Map();
  walk(root, (n) => { if (n.attrs.id) byId.set(n.attrs.id, n); });
  const local = (n) => n.name.replace(/^bpmn:/, '');
  const shapes = [], edges = [];
  walk(root, (n) => {
    if (n.name === 'bpmndi:BPMNShape') {
      const b = kids(n, 'dc:Bounds')[0].attrs;
      const lb = kids(n, 'bpmndi:BPMNLabel')[0];
      shapes.push({ el: byId.get(n.attrs.bpmnElement), x: +b.x, y: +b.y, w: +b.width, h: +b.height,
        label: lb && kids(lb, 'dc:Bounds')[0].attrs });
    }
    if (n.name === 'bpmndi:BPMNEdge') {
      const lb = kids(n, 'bpmndi:BPMNLabel')[0];
      edges.push({ el: byId.get(n.attrs.bpmnElement), pts: kids(n, 'di:waypoint').map((w) => [+w.attrs.x, +w.attrs.y]),
        label: lb && kids(lb, 'dc:Bounds')[0].attrs });
    }
  });
  const o = header(`models/bpmn/${file}`);
  const labelNode = (lb, text) => o.push(`\\node[anchor=north west, inner sep=0, text width=${+lb.width}pt, align=center, font=\\mfLabel] at ${pt([+lb.x, +lb.y])} {${label(text)}};`);
  // Pool và làn
  for (const s of shapes) {
    const t = local(s.el);
    if (t === 'participant') {
      o.push(`\\draw[line width=1pt] ${pt([s.x, s.y])} rectangle ++(${s.w},${s.h});`);
      if (s.el.attrs.processRef) {
        o.push(`\\draw[line width=1pt] ${pt([s.x + 30, s.y])} -- ++(0,${s.h});`);
        o.push(`\\node[rotate=90, inner sep=0, text width=${s.h - 20}pt, align=center, font=\\mfPool] at ${pt([s.x + 15, s.y + s.h / 2])} {${label(s.el.attrs.name)}};`);
      } else {
        o.push(`\\node[inner sep=0, font=\\mfPool] at ${pt([s.x + s.w / 2, s.y + s.h / 2])} {${label(s.el.attrs.name)}};`);
      }
    } else if (t === 'lane') {
      o.push(`\\draw[line width=0.8pt] ${pt([s.x, s.y])} rectangle ++(${s.w},${s.h});`);
      o.push(`\\draw[line width=0.8pt] ${pt([s.x + 30, s.y])} -- ++(0,${s.h});`);
      o.push(`\\node[rotate=90, inner sep=0, text width=${s.h - 12}pt, align=center, font=\\mfLane] at ${pt([s.x + 15, s.y + s.h / 2])} {${label(s.el.attrs.name)}};`);
    }
  }
  // Luồng
  for (const e of edges) {
    const t = local(e.el);
    const style = t === 'messageFlow' ? 'bp msg' : 'bp seq';
    o.push(`\\draw[${style}] ${e.pts.map(pt).join(' -- ')};`);
    const src = byId.get(e.el.attrs.sourceRef);
    if (t === 'sequenceFlow' && src?.attrs.default === e.el.attrs.id) {
      const [a, b] = e.pts;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const d = [(b[0] - a[0]) / len, (b[1] - a[1]) / len], nrm = [-d[1], d[0]];
      const p = [a[0] + 12 * d[0], a[1] + 12 * d[1]];
      o.push(`\\draw[line width=1.1pt] ${pt([p[0] - 6 * nrm[0] - 4 * d[0], p[1] - 6 * nrm[1] - 4 * d[1]])} -- ${pt([p[0] + 6 * nrm[0] + 4 * d[0], p[1] + 6 * nrm[1] + 4 * d[1]])};`);
    }
    if (e.label && e.el.attrs.name) labelNode(e.label, e.el.attrs.name);
  }
  // Nút
  for (const s of shapes) {
    const t = local(s.el);
    if (t === 'participant' || t === 'lane') continue;
    const cx = s.x + s.w / 2, cy = s.y + s.h / 2;
    const defs = s.el.children.map(local);
    if (/Task$/.test(t)) {
      o.push(`\\filldraw[line width=1.1pt, fill=white, rounded corners=9pt] ${pt([s.x, s.y])} rectangle ++(${s.w},${s.h});`);
      taskMarker(o, t, s.x, s.y);
      o.push(`\\node[inner sep=0, text width=${s.w - 12}pt, align=center, font=\\mfTask] at ${pt([cx, cy + 6])} {${label(s.el.attrs.name)}};`);
    } else if (/Gateway$/.test(t)) {
      o.push(`\\filldraw[line width=1.1pt, fill=white] ${pt([cx, s.y])} -- ${pt([s.x + s.w, cy])} -- ${pt([cx, s.y + s.h])} -- ${pt([s.x, cy])} -- cycle;`);
      if (t === 'exclusiveGateway') {
        o.push(`\\draw[line width=3pt] ${pt([cx - 8, cy - 8])} -- ${pt([cx + 8, cy + 8])} ${pt([cx - 8, cy + 8])} -- ${pt([cx + 8, cy - 8])};`);
      } else if (t === 'eventBasedGateway') {
        o.push(`\\draw[line width=0.8pt] ${pt([cx, cy])} circle (13) ${pt([cx, cy])} circle (10.5);`);
        const pent = Array.from({ length: 5 }, (_, k) => {
          const a = -Math.PI / 2 + (k * 2 * Math.PI) / 5;
          return pt([cx + 7 * Math.cos(a), cy + 7 * Math.sin(a)]);
        });
        o.push(`\\draw[line width=0.8pt] ${pent.join(' -- ')} -- cycle;`);
      }
      if (s.label && s.el.attrs.name) labelNode(s.label, s.el.attrs.name);
    } else if (/Event$/.test(t)) {
      const r = s.w / 2;
      const lw = t === 'endEvent' ? 3.5 : 1.1;
      // Timer biên không ngắt (cancelActivity="false") vẽ viền đứt theo ký hiệu BPMN
      const dash = t === 'boundaryEvent' && s.el.attrs.cancelActivity === 'false' ? ', dashed' : '';
      o.push(`\\filldraw[line width=${lw}pt, fill=white${dash}] ${pt([cx, cy])} circle (${r});`);
      if (t === 'intermediateCatchEvent' || t === 'boundaryEvent') o.push(`\\draw[line width=1pt${dash}] ${pt([cx, cy])} circle (${r - 3.5});`);
      if (defs.includes('messageEventDefinition')) envelope(o, cx, cy);
      if (defs.includes('timerEventDefinition')) clock(o, cx, cy);
      // Terminate end event: chấm đặc bên trong viền đậm
      if (defs.includes('terminateEventDefinition')) o.push(`\\fill ${pt([cx, cy])} circle (${r - 5.5});`);
      if (s.label && s.el.attrs.name) labelNode(s.label, s.el.attrs.name);
    }
  }
  o.push('\\end{tikzpicture}');
  const name = `bpmn-${file.slice(5, 7)}`;
  fs.writeFileSync(path.join(OUT, `${name}.tex`), o.join('\n') + '\n', 'utf8');
  return name;
}

fs.writeFileSync(path.join(OUT, 'styles.tex'), STYLES, 'utf8');
const made = [...archiFigures(), ...fs.readdirSync(path.join(ROOT, 'models/bpmn')).filter((f) => f.endsWith('.bpmn')).sort().map(bpmnFigure)];
console.log(`report/figures/gen: styles.tex + ${made.join(', ')}`);
