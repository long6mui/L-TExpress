// Ghi và đọc XML tối giản, không phụ thuộc thư viện ngoài.
// parseXml ném lỗi kèm vị trí nếu tài liệu không well-formed.

export const esc = (s) => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const attrs = (o) => Object.entries(o)
  .filter(([, v]) => v !== undefined && v !== null && v !== '')
  .map(([k, v]) => ` ${k}="${esc(v)}"`).join('');

const ENTITY = /&(amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);/g;
const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decode = (s) => s.replace(ENTITY, (m, e) => NAMED[e]
  ?? String.fromCodePoint(e[1] === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)));

function checkEntities(s, pos) {
  for (let k = s.indexOf('&'); k >= 0; k = s.indexOf('&', k + 1)) {
    const m = /^&(amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);/.exec(s.slice(k));
    if (!m) throw new Error(`thực thể XML sai tại vị trí ${pos + k}`);
  }
}

const isWs = (c) => c === ' ' || c === '\t' || c === '\n' || c === '\r';

export function parseXml(src) {
  let i = src.charCodeAt(0) === 0xfeff ? 1 : 0;
  const doc = { name: '#document', attrs: {}, children: [], text: '' };
  const stack = [doc];
  const top = () => stack[stack.length - 1];
  const NAME = /[A-Za-z_][\w:.-]*/y;
  let sawRoot = false;

  while (i < src.length) {
    const lt = src.indexOf('<', i);
    const end = lt < 0 ? src.length : lt;
    if (end > i) {
      const t = src.slice(i, end);
      checkEntities(t, i);
      if (stack.length === 1 && t.trim()) throw new Error(`có chữ ngoài phần tử gốc tại ${i}`);
      top().text += decode(t);
    }
    if (lt < 0) break;
    if (src.startsWith('<?', lt)) {
      const e = src.indexOf('?>', lt);
      if (e < 0) throw new Error(`khai báo <? chưa đóng tại ${lt}`);
      i = e + 2; continue;
    }
    if (src.startsWith('<!--', lt)) {
      const e = src.indexOf('-->', lt + 4);
      if (e < 0) throw new Error(`chú thích chưa đóng tại ${lt}`);
      i = e + 3; continue;
    }
    if (src.startsWith('<![CDATA[', lt)) {
      const e = src.indexOf(']]>', lt);
      if (e < 0) throw new Error(`CDATA chưa đóng tại ${lt}`);
      top().text += src.slice(lt + 9, e);
      i = e + 3; continue;
    }
    if (src[lt + 1] === '/') {
      NAME.lastIndex = lt + 2;
      const m = NAME.exec(src);
      if (!m) throw new Error(`thẻ đóng sai tại ${lt}`);
      let j = NAME.lastIndex;
      while (isWs(src[j])) j++;
      if (src[j] !== '>') throw new Error(`thẻ đóng </${m[0]}> thiếu '>' tại ${lt}`);
      const node = stack.pop();
      if (node === doc || node.name !== m[0]) {
        throw new Error(`thẻ đóng </${m[0]}> không khớp <${node === doc ? '' : node.name}> tại ${lt}`);
      }
      i = j + 1; continue;
    }
    NAME.lastIndex = lt + 1;
    const m = NAME.exec(src);
    if (!m) throw new Error(`thẻ mở sai tại ${lt}`);
    const node = { name: m[0], attrs: {}, children: [], text: '', parent: top(), pos: lt };
    let j = NAME.lastIndex;
    let selfClose = false;
    for (;;) {
      const before = j;
      while (isWs(src[j])) j++;
      if (src.startsWith('/>', j)) { selfClose = true; j += 2; break; }
      if (src[j] === '>') { j++; break; }
      if (j >= src.length) throw new Error(`thẻ <${node.name}> chưa đóng tại ${lt}`);
      if (j === before) throw new Error(`thiếu khoảng trắng trước thuộc tính trong <${node.name}> tại ${j}`);
      NAME.lastIndex = j;
      const a = NAME.exec(src);
      if (!a) throw new Error(`thuộc tính sai trong <${node.name}> tại ${j}`);
      j = NAME.lastIndex;
      while (isWs(src[j])) j++;
      if (src[j] !== '=') throw new Error(`thuộc tính ${a[0]} thiếu '=' tại ${j}`);
      j++;
      while (isWs(src[j])) j++;
      const q = src[j];
      if (q !== '"' && q !== "'") throw new Error(`giá trị ${a[0]} thiếu dấu nháy tại ${j}`);
      const e = src.indexOf(q, j + 1);
      if (e < 0) throw new Error(`giá trị ${a[0]} chưa đóng nháy tại ${j}`);
      const raw = src.slice(j + 1, e);
      if (raw.includes('<')) throw new Error(`giá trị ${a[0]} chứa '<' tại ${j}`);
      checkEntities(raw, j + 1);
      if (Object.prototype.hasOwnProperty.call(node.attrs, a[0])) {
        throw new Error(`thuộc tính ${a[0]} bị lặp trong <${node.name}> tại ${j}`);
      }
      node.attrs[a[0]] = decode(raw);
      j = e + 1;
    }
    if (stack.length === 1) {
      if (sawRoot) throw new Error(`có hơn một phần tử gốc tại ${lt}`);
      sawRoot = true;
    }
    top().children.push(node);
    if (!selfClose) stack.push(node);
    i = j;
  }
  if (stack.length !== 1) throw new Error(`thẻ <${top().name}> chưa đóng`);
  if (!sawRoot) throw new Error('không có phần tử gốc');
  return doc.children[0];
}

export function walk(node, fn) {
  fn(node);
  for (const c of node.children) walk(c, fn);
}

export const kids = (node, name) => node.children.filter((c) => c.name === name);
