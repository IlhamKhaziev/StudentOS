// Смена и конвертация расширения файла прямо в браузере.
// Честно разделяем два режима:
//  • convert — содержимое реально перекодируется (изображения, текст и данные, DOCX/ODT/XLSX → текст, tar.gz → zip);
//  • relabel — меняется только имя (расширение): содержимое и контейнер остаются прежними.
import { unzipSync, zipSync, gunzipSync, strFromU8 } from 'fflate';
import { BLOCKED_EXTENSIONS } from './filesUtils';

export const MAX_CONVERT_BYTES = 100 * 1024 * 1024; // реальная перекодировка читает файл в память: ограничиваем
export const MAX_IMAGE_PIXELS = 100 * 1000 * 1000;

/* ---------- Имена и расширения ---------- */

const DOUBLE_EXT = ['tar.gz', 'tar.bz2', 'tar.xz'];

export function splitName(name) {
  const lower = String(name).toLowerCase();
  const double = DOUBLE_EXT.find((e) => lower.endsWith(`.${e}`) && name.length > e.length + 1);
  if (double) return { base: name.slice(0, -(double.length + 1)), ext: double };
  const i = name.lastIndexOf('.');
  return i > 0 ? { base: name.slice(0, i), ext: lower.slice(i + 1) } : { base: name, ext: '' };
}

const EXT_RE = /^[a-z0-9][a-z0-9_+-]{0,14}(\.[a-z0-9]{1,6})?$/;
// Исполняемые и скриптовые форматы; html допускается только как результат реальной конвертации.
const DANGEROUS = new Set([...BLOCKED_EXTENSIONS].filter((e) => !['html', 'htm', 'xhtml', 'dmg'].includes(e)));
const MARKUP = new Set(['html', 'htm', 'xhtml']);

export function validateTargetExt(raw, { allowMarkup = false } = {}) {
  const ext = String(raw ?? '').trim().replace(/^\.+/, '').toLowerCase();
  if (!ext) return { ok: false, code: 'empty' };
  if (!EXT_RE.test(ext)) return { ok: false, code: 'invalid' };
  if (ext.split('.').some((seg) => DANGEROUS.has(seg))) return { ok: false, code: 'blocked', ext };
  if (MARKUP.has(ext) && !allowMarkup) return { ok: false, code: 'markup', ext };
  return { ok: true, ext };
}

/* ---------- Подсказки популярных сценариев ---------- */

const group = (sources, targets) => Object.fromEntries(sources.map((s) => [s, targets.filter((t) => t !== s)]));

export const SUGGESTIONS = {
  ...group(['png'], ['jpg', 'jpeg', 'webp', 'bmp']),
  ...group(['jpg', 'jpeg'], ['png', 'webp', 'bmp']),
  ...group(['webp', 'avif'], ['jpg', 'png', 'jpeg']),
  ...group(['heic', 'heif'], ['jpg', 'jpeg', 'png']),
  ...group(['gif', 'bmp', 'tiff', 'tif'], ['png', 'jpg', 'webp']),
  svg: ['png', 'jpg', 'webp'],
  ...group(['psd', 'ai', 'raw', 'cr2', 'nef', 'arw'], ['png', 'jpg', 'svg', 'dng']),
  docx: ['pdf', 'odt', 'txt', 'doc', 'md', 'html'],
  doc: ['docx', 'pdf', 'odt', 'txt'],
  odt: ['docx', 'pdf', 'txt', 'rtf'],
  rtf: ['docx', 'pdf', 'odt', 'txt'],
  pdf: ['docx', 'xlsx', 'jpg', 'png', 'txt'],
  epub: ['mobi', 'azw3', 'pdf', 'fb2'],
  fb2: ['mobi', 'azw3', 'pdf', 'epub'],
  mobi: ['epub', 'azw3', 'pdf'],
  xlsx: ['csv', 'pdf', 'ods', 'xls', 'tsv'],
  xls: ['xlsx', 'csv', 'pdf', 'ods'],
  ods: ['xlsx', 'csv', 'pdf'],
  csv: ['xlsx', 'tsv', 'json', 'ods', 'html'],
  tsv: ['xlsx', 'csv', 'json'],
  md: ['html', 'pdf', 'docx', 'txt'],
  txt: ['md', 'docx', 'pdf', 'html'],
  json: ['csv', 'xlsx', 'yaml', 'xml', 'txt'],
  xml: ['csv', 'xlsx', 'json', 'yaml'],
  yaml: ['json', 'xml', 'csv'],
  yml: ['json', 'xml', 'csv'],
  ...group(['mov', 'mkv', 'avi', 'wmv', 'flv'], ['mp4', 'webm']),
  mp4: ['mp3', 'wav', 'gif', 'webm'],
  ...group(['flac', 'wav', 'm4a', 'aac', 'wma'], ['mp3', 'ogg', 'aac', 'wav']),
  webm: ['mp4', 'mp3', 'ogg'],
  ogg: ['mp4', 'mp3', 'wav'],
  mp3: ['wav', 'ogg', 'aac', 'm4a'],
  ...group(['rar', '7z'], ['zip']),
  'tar.gz': ['zip'],
  tgz: ['zip'],
  ...group(['dmg', 'img'], ['iso']),
  iso: ['img', 'zip'],
  zip: ['7z', 'rar', 'tar.gz'],
};

export function suggestionsFor(ext) {
  return (SUGGESTIONS[ext] || []).filter((e, i, arr) => e !== ext && arr.indexOf(e) === i);
}

/* ---------- MIME ---------- */

const MIME = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', bmp: 'image/bmp', gif: 'image/gif', svg: 'image/svg+xml',
  pdf: 'application/pdf', txt: 'text/plain', md: 'text/plain', csv: 'text/plain', tsv: 'text/plain', json: 'text/plain', xml: 'text/plain',
  yaml: 'text/plain', yml: 'text/plain', html: 'text/html', zip: 'application/zip',
};
export const mimeForExt = (ext) => MIME[ext] || 'application/octet-stream';

/* ---------- Какие преобразования реальные ---------- */

const IMAGE_IN = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'svg', 'avif', 'heic', 'heif']);
const IMAGE_OUT = new Set(['png', 'jpg', 'jpeg', 'webp', 'bmp']);

const DATA_PAIRS = new Set([
  'csv>tsv', 'tsv>csv', 'csv>json', 'tsv>json', 'json>csv', 'json>yaml', 'json>yml', 'json>xml',
  'md>html', 'md>txt', 'txt>md', 'txt>html', 'csv>html',
  'docx>txt', 'docx>md', 'docx>html', 'odt>txt', 'odt>md', 'odt>html',
  'xlsx>csv', 'xlsx>tsv',
  'tar.gz>zip', 'tgz>zip',
]);

/** 'convert' — реальная перекодировка есть; 'relabel' — только смена расширения. */
export function modeFor(src, dst) {
  if (IMAGE_IN.has(src) && IMAGE_OUT.has(dst)) return 'convert';
  if (DATA_PAIRS.has(`${src}>${dst}`)) return 'convert';
  return 'relabel';
}

/* ---------- Изображения ---------- */

function encodeBmp(canvas) {
  const { width, height } = canvas;
  const data = canvas.getContext('2d').getImageData(0, 0, width, height).data;
  const rowSize = Math.ceil((width * 3) / 4) * 4;
  const size = 54 + rowSize * height;
  const out = new Uint8Array(size);
  const view = new DataView(out.buffer);
  out[0] = 0x42; out[1] = 0x4d;
  view.setUint32(2, size, true); view.setUint32(10, 54, true); view.setUint32(14, 40, true);
  view.setInt32(18, width, true); view.setInt32(22, height, true);
  view.setUint16(26, 1, true); view.setUint16(28, 24, true); view.setUint32(34, rowSize * height, true);
  for (let y = 0; y < height; y += 1) {
    let o = 54 + (height - 1 - y) * rowSize;
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      out[o++] = data[i + 2]; out[o++] = data[i + 1]; out[o++] = data[i];
    }
  }
  return new Blob([out], { type: 'image/bmp' });
}

async function decodeImage(blob, srcExt) {
  if (srcExt !== 'svg' && typeof createImageBitmap === 'function') {
    try {
      const bmp = await createImageBitmap(blob);
      return { source: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close?.() };
    } catch {
      /* пробуем через <img> */
    }
  }
  const url = URL.createObjectURL(srcExt === 'svg' ? new Blob([blob], { type: 'image/svg+xml' }) : blob);
  try {
    const img = new Image();
    img.decoding = 'async';
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(Object.assign(new Error('decode'), { code: 'decodeFailed' }));
      img.src = url;
    });
    const width = img.naturalWidth || 1024;
    const height = img.naturalHeight || 1024;
    return { source: img, width, height, close: () => {} };
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function convertImage(blob, src, dst) {
  let decoded;
  try {
    decoded = await decodeImage(blob, src);
  } catch {
    throw Object.assign(new Error('decode'), { code: 'decodeFailed' });
  }
  try {
    if (decoded.width * decoded.height > MAX_IMAGE_PIXELS || decoded.width > 16384 || decoded.height > 16384) {
      throw Object.assign(new Error('pixels'), { code: 'imageTooBig' });
    }
    const canvas = document.createElement('canvas');
    canvas.width = decoded.width;
    canvas.height = decoded.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: dst === 'bmp' });
    if (!ctx) throw Object.assign(new Error('canvas'), { code: 'canvasFailed' });
    // JPEG и BMP не хранят прозрачность: подкладываем белый фон.
    if (dst === 'jpg' || dst === 'jpeg' || dst === 'bmp') {
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(decoded.source, 0, 0);
    if (dst === 'bmp') return encodeBmp(canvas);
    const mime = mimeForExt(dst);
    const out = await new Promise((resolve) => canvas.toBlob(resolve, mime, 0.92));
    canvas.width = 0; // освобождаем память канваса
    if (!out) throw Object.assign(new Error('encode'), { code: 'canvasFailed' });
    if (out.type !== mime) throw Object.assign(new Error('encoder'), { code: 'encoderUnsupported' });
    return out;
  } finally {
    decoded.close();
  }
}

/* ---------- Текст и данные ---------- */

const escHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function parseDelimited(text, delimiter) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  const src = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') { cell += '"'; i += 1; } else quoted = false;
      } else cell += ch;
    } else if (ch === '"' && cell === '') quoted = true;
    else if (ch === delimiter) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i += 1;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.length > 1 || r[0] !== '');
}

export function toDelimited(rows, delimiter) {
  const q = (v) => {
    const s = String(v ?? '');
    return s.includes(delimiter) || /["\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return `${rows.map((r) => r.map(q).join(delimiter)).join('\n')}\n`;
}

const detectDelimiter = (text) => {
  const head = text.slice(0, 2000).split('\n')[0] || '';
  return (head.match(/;/g) || []).length > (head.match(/,/g) || []).length ? ';' : ',';
};

function rowsToObjects(rows) {
  const [head = [], ...rest] = rows;
  const keys = head.map((h, i) => (String(h).trim() || `column${i + 1}`));
  return rest.map((r) => Object.fromEntries(keys.map((k, i) => [k, r[i] ?? ''])));
}

function jsonToRows(text) {
  let data;
  try { data = JSON.parse(text); } catch { throw Object.assign(new Error('json'), { code: 'badJson' }); }
  const list = Array.isArray(data) ? data : [data];
  if (!list.every((x) => x && typeof x === 'object' && !Array.isArray(x))) throw Object.assign(new Error('shape'), { code: 'badJsonShape' });
  const keys = [...new Set(list.flatMap((x) => Object.keys(x)))];
  const cell = (v) => (v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v));
  return [keys, ...list.map((x) => keys.map((k) => cell(x[k])))];
}

function yamlScalar(v) {
  if (v === null) return 'null';
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  const s = String(v);
  return /^[A-Za-z_][\w .-]*$/.test(s) && !/^(true|false|null|yes|no|on|off|~)$/i.test(s) ? s : JSON.stringify(s);
}
function toYaml(v, indent = '') {
  if (Array.isArray(v)) {
    if (!v.length) return '[]';
    return v.map((x) => {
      if (x && typeof x === 'object') {
        const inner = toYaml(x, `${indent}  `);
        return `${indent}-${inner.startsWith('\n') ? inner.replace(/^\n\s*/, ' ') : ` ${inner}`}`;
      }
      return `${indent}- ${yamlScalar(x)}`;
    }).join('\n');
  }
  if (v && typeof v === 'object') {
    const keys = Object.keys(v);
    if (!keys.length) return '{}';
    return `\n${keys.map((k) => {
      const val = v[k];
      const key = yamlScalar(k);
      if (val && typeof val === 'object' && (Array.isArray(val) ? val.length : Object.keys(val).length)) {
        const inner = toYaml(val, `${indent}  `);
        return `${indent}${key}:${inner.startsWith('\n') ? inner : `\n${inner}`}`;
      }
      return `${indent}${key}: ${val && typeof val === 'object' ? (Array.isArray(val) ? '[]' : '{}') : yamlScalar(val)}`;
    }).join('\n')}`;
  }
  return yamlScalar(v);
}

const xmlName = (k) => { const n = String(k).replace(/[^\w.-]/g, '_'); return /^[A-Za-z_]/.test(n) ? n : `_${n}`; };
function toXml(v, tag, indent) {
  if (Array.isArray(v)) return v.map((x) => toXml(x, 'item', indent)).join('\n');
  if (v && typeof v === 'object') {
    const inner = Object.keys(v).map((k) => toXml(v[k], xmlName(k), `${indent}  `)).join('\n');
    return `${indent}<${tag}>\n${inner}\n${indent}</${tag}>`;
  }
  return `${indent}<${tag}>${escHtml(v ?? '')}</${tag}>`;
}

// Небольшой и безопасный Markdown → HTML: весь текст экранируется до разметки, ссылки только http(s).
export function markdownToHtml(md, title = '') {
  const inline = (s) => {
    let out = escHtml(s);
    out = out.replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" rel="noopener noreferrer">$1</a>');
    return out;
  };
  const lines = md.replace(/\r\n?/g, '\n').split('\n');
  const html = [];
  let list = null;
  let code = null;
  let para = [];
  const flushPara = () => { if (para.length) { html.push(`<p>${inline(para.join(' '))}</p>`); para = []; } };
  const closeList = () => { if (list) { html.push(`</${list}>`); list = null; } };
  lines.forEach((line) => {
    if (code !== null) {
      if (/^```/.test(line)) { html.push(`<pre><code>${escHtml(code.join('\n'))}</code></pre>`); code = null; } else code.push(line);
      return;
    }
    if (/^```/.test(line)) { flushPara(); closeList(); code = []; return; }
    const h = line.match(/^(#{1,6})\s+(.*)$/);
    const ul = line.match(/^\s*[-*+]\s+(?:\[( |x|X)\]\s+)?(.*)$/);
    const ol = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (h) { flushPara(); closeList(); html.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`); return; }
    if (ul || ol) {
      flushPara();
      const kind = ul ? 'ul' : 'ol';
      if (list !== kind) { closeList(); html.push(`<${kind}>`); list = kind; }
      const box = ul && ul[1] !== undefined ? `<input type="checkbox" disabled${ul[1] !== ' ' ? ' checked' : ''}> ` : '';
      html.push(`<li>${box}${inline(ul ? ul[2] : ol[1])}</li>`);
      return;
    }
    if (/^>\s?/.test(line)) { flushPara(); closeList(); html.push(`<blockquote>${inline(line.replace(/^>\s?/, ''))}</blockquote>`); return; }
    if (!line.trim()) { flushPara(); closeList(); return; }
    closeList();
    para.push(line.trim());
  });
  if (code !== null) html.push(`<pre><code>${escHtml(code.join('\n'))}</code></pre>`);
  flushPara(); closeList();
  return wrapHtml(title, html.join('\n'));
}

const wrapHtml = (title, body) => `<!doctype html>\n<html lang="">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>${escHtml(title)}</title>\n<style>body{font-family:system-ui,sans-serif;max-width:48rem;margin:2rem auto;padding:0 1rem;line-height:1.6}pre{background:#f1f5f9;padding:1rem;overflow:auto}code{background:#f1f5f9;padding:.1em .3em}table{border-collapse:collapse}td,th{border:1px solid #cbd5e1;padding:.3rem .6rem}blockquote{border-left:4px solid #cbd5e1;margin-left:0;padding-left:1rem;color:#475569}</style>\n</head>\n<body>\n${body}\n</body>\n</html>\n`;

const stripMarkdown = (md) => md
  .replace(/```[^\n]*\n([\s\S]*?)```/g, '$1')
  .replace(/^#{1,6}\s+/gm, '')
  .replace(/(\*\*|__)(.*?)\1/g, '$2')
  .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1$2')
  .replace(/`([^`]+)`/g, '$1')
  .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
  .replace(/^>\s?/gm, '')
  .replace(/^\s*[-*+]\s+\[( |x)\]\s+/gim, '- ')
  .replace(/^\s*[*+]\s+/gm, '- ');

/* ---------- DOCX / ODT / XLSX ---------- */

const parseXml = (text) => {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.querySelector('parsererror')) throw Object.assign(new Error('xml'), { code: 'badDocument' });
  return doc;
};
const els = (node, name) => Array.from(node.getElementsByTagName('*')).filter((e) => e.localName === name);
const attr = (el, name) => el.getAttribute(name) ?? Array.from(el.attributes).find((a) => a.localName === name)?.value ?? '';

function unzipPick(u8, wanted) {
  try {
    return unzipSync(u8, { filter: (f) => wanted(f.name) });
  } catch {
    throw Object.assign(new Error('zip'), { code: 'badDocument' });
  }
}

function docxToMarkdown(u8) {
  const files = unzipPick(u8, (n) => n === 'word/document.xml');
  const entry = files['word/document.xml'];
  if (!entry) throw Object.assign(new Error('docx'), { code: 'badDocument' });
  const doc = parseXml(strFromU8(entry));
  const lines = [];
  els(doc, 'p').forEach((p) => {
    let text = '';
    const walk = (node) => {
      Array.from(node.childNodes).forEach((c) => {
        if (c.nodeType !== 1) return;
        if (c.localName === 't') text += c.textContent;
        else if (c.localName === 'tab') text += '\t';
        else if (c.localName === 'br' || c.localName === 'cr') text += '\n';
        else walk(c);
      });
    };
    walk(p);
    const styleEl = els(p, 'pStyle')[0];
    const style = styleEl ? attr(styleEl, 'val') : '';
    const heading = style.match(/^(?:Heading|Заголовок|heading)\s*(\d)/i) || (/^Title$/i.test(style) ? [0, 1] : null);
    const listed = els(p, 'numPr').length > 0;
    if (!text.trim()) { lines.push(''); return; }
    if (heading) lines.push(`${'#'.repeat(Math.min(6, Number(heading[1]) || 1))} ${text.trim()}`);
    else if (listed) lines.push(`- ${text.trim()}`);
    else lines.push(text);
  });
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

function odtToMarkdown(u8) {
  const files = unzipPick(u8, (n) => n === 'content.xml');
  if (!files['content.xml']) throw Object.assign(new Error('odt'), { code: 'badDocument' });
  const doc = parseXml(strFromU8(files['content.xml']));
  const body = els(doc, 'text')[0];
  if (!body) throw Object.assign(new Error('odt'), { code: 'badDocument' });
  const lines = [];
  const textOf = (node) => {
    let out = '';
    node.childNodes.forEach((c) => {
      if (c.nodeType === 3) out += c.textContent;
      else if (c.nodeType === 1) {
        if (c.localName === 's') out += ' '.repeat(Number(attr(c, 'c')) || 1);
        else if (c.localName === 'tab') out += '\t';
        else if (c.localName === 'line-break') out += '\n';
        else out += textOf(c);
      }
    });
    return out;
  };
  const walk = (node, inList) => {
    node.childNodes.forEach((c) => {
      if (c.nodeType !== 1) return;
      if (c.localName === 'h') lines.push(`${'#'.repeat(Math.min(6, Number(attr(c, 'outline-level')) || 1))} ${textOf(c).trim()}`);
      else if (c.localName === 'p') lines.push(inList ? `- ${textOf(c).trim()}` : textOf(c));
      else if (c.localName === 'list' || c.localName === 'list-item' || c.localName === 'table' || c.localName === 'table-row' || c.localName === 'table-cell') walk(c, c.localName.startsWith('list') || inList);
    });
  };
  walk(body, false);
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

const colIndex = (ref) => ref.replace(/\d+/g, '').split('').reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;

function xlsxToRows(u8) {
  const files = unzipPick(u8, (n) => /^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/.test(n));
  const wb = files['xl/workbook.xml'];
  if (!wb) throw Object.assign(new Error('xlsx'), { code: 'badDocument' });
  const sheetEl = els(parseXml(strFromU8(wb)), 'sheet')[0];
  let sheetPath = 'xl/worksheets/sheet1.xml';
  if (sheetEl && files['xl/_rels/workbook.xml.rels']) {
    const rid = attr(sheetEl, 'id');
    const rel = els(parseXml(strFromU8(files['xl/_rels/workbook.xml.rels'])), 'Relationship').find((r) => attr(r, 'Id') === rid);
    if (rel) sheetPath = `xl/${attr(rel, 'Target').replace(/^\/?(xl\/)?/, '')}`;
  }
  if (!files[sheetPath]) {
    const alt = Object.keys(files).find((n) => n.startsWith('xl/worksheets/'));
    if (!alt) throw Object.assign(new Error('sheet'), { code: 'badDocument' });
    sheetPath = alt;
  }
  const shared = files['xl/sharedStrings.xml']
    ? els(parseXml(strFromU8(files['xl/sharedStrings.xml'])), 'si').map((si) => els(si, 't').map((t) => t.textContent).join(''))
    : [];
  const rows = [];
  els(parseXml(strFromU8(files[sheetPath])), 'row').forEach((row) => {
    const out = [];
    els(row, 'c').forEach((c, i) => {
      const ref = attr(c, 'r');
      const idx = ref ? colIndex(ref) : i;
      const type = attr(c, 't');
      const v = els(c, 'v')[0]?.textContent ?? '';
      let value = v;
      if (type === 's') value = shared[Number(v)] ?? '';
      else if (type === 'inlineStr') value = els(c, 't').map((t) => t.textContent).join('');
      else if (type === 'b') value = v === '1' ? 'TRUE' : 'FALSE';
      out[idx] = value;
    });
    rows.push(Array.from(out, (x) => x ?? ''));
  });
  return rows;
}

/* ---------- tar.gz → zip ---------- */

function untar(u8) {
  const files = {};
  let pos = 0;
  const text = (a, b) => strFromU8(u8.subarray(a, b)).replace(/\0.*$/s, '');
  while (pos + 512 <= u8.length) {
    const header = u8.subarray(pos, pos + 512);
    if (header.every((b) => b === 0)) break;
    let name = text(pos, pos + 100);
    const prefix = text(pos + 345, pos + 500);
    if (prefix) name = `${prefix}/${name}`;
    const size = parseInt(text(pos + 124, pos + 136).trim() || '0', 8);
    const type = String.fromCharCode(header[156] || 48);
    pos += 512;
    if ((type === '0' || type === '\0') && Number.isFinite(size) && !name.endsWith('/')) {
      // Защита от путей вне архива («../»).
      const safe = name.split('/').filter((s) => s && s !== '.' && s !== '..').join('/');
      if (safe) files[safe] = u8.slice(pos, pos + size);
    }
    pos += Math.ceil(size / 512) * 512;
  }
  return files;
}

/* ---------- Главная функция ---------- */

/**
 * Реально перекодирует файл. Бросает Error с полем code (см. files.convert.errors в локалях).
 * @returns {Promise<Blob>}
 */
export async function convertBlob(blob, src, dst, title = '') {
  if (blob.size > MAX_CONVERT_BYTES) throw Object.assign(new Error('size'), { code: 'tooLargeToConvert', limit: MAX_CONVERT_BYTES });
  if (IMAGE_IN.has(src) && IMAGE_OUT.has(dst)) return convertImage(blob, src, dst);

  const text = async () => (await blob.text()).replace(/^\uFEFF/, '');
  const out = (value, type = 'text/plain;charset=utf-8') => new Blob([value], { type });
  const key = `${src}>${dst}`;

  switch (key) {
    case 'csv>tsv': return out(toDelimited(parseDelimited(await text(), detectDelimiter(await text())), '\t'));
    case 'tsv>csv': return out(toDelimited(parseDelimited(await text(), '\t'), ','));
    case 'csv>json': { const t = await text(); return out(`${JSON.stringify(rowsToObjects(parseDelimited(t, detectDelimiter(t))), null, 2)}\n`); }
    case 'tsv>json': return out(`${JSON.stringify(rowsToObjects(parseDelimited(await text(), '\t')), null, 2)}\n`);
    case 'json>csv': return out(toDelimited(jsonToRows(await text()), ','));
    case 'json>yaml': case 'json>yml': {
      let data;
      try { data = JSON.parse(await text()); } catch { throw Object.assign(new Error('json'), { code: 'badJson' }); }
      return out(`${toYaml(data).replace(/^\n/, '')}\n`);
    }
    case 'json>xml': {
      let data;
      try { data = JSON.parse(await text()); } catch { throw Object.assign(new Error('json'), { code: 'badJson' }); }
      return out(`<?xml version="1.0" encoding="UTF-8"?>\n${toXml(data, 'root', '')}\n`, 'application/xml;charset=utf-8');
    }
    case 'md>html': return out(markdownToHtml(await text(), title), 'text/html;charset=utf-8');
    case 'md>txt': return out(stripMarkdown(await text()));
    case 'txt>md': return out(await text());
    case 'txt>html': return out(wrapHtml(title, `<pre>${escHtml(await text())}</pre>`), 'text/html;charset=utf-8');
    case 'csv>html': {
      const t = await text();
      const rows = parseDelimited(t, detectDelimiter(t));
      const body = rows.map((r, i) => `<tr>${r.map((c) => `<${i ? 'td' : 'th'}>${escHtml(c)}</${i ? 'td' : 'th'}>`).join('')}</tr>`).join('\n');
      return out(wrapHtml(title, `<table>\n${body}\n</table>`), 'text/html;charset=utf-8');
    }
    case 'docx>txt': return out(stripMarkdown(docxToMarkdown(new Uint8Array(await blob.arrayBuffer()))));
    case 'docx>md': return out(docxToMarkdown(new Uint8Array(await blob.arrayBuffer())));
    case 'docx>html': return out(markdownToHtml(docxToMarkdown(new Uint8Array(await blob.arrayBuffer())), title), 'text/html;charset=utf-8');
    case 'odt>txt': return out(stripMarkdown(odtToMarkdown(new Uint8Array(await blob.arrayBuffer()))));
    case 'odt>md': return out(odtToMarkdown(new Uint8Array(await blob.arrayBuffer())));
    case 'odt>html': return out(markdownToHtml(odtToMarkdown(new Uint8Array(await blob.arrayBuffer())), title), 'text/html;charset=utf-8');
    case 'xlsx>csv': return out(toDelimited(xlsxToRows(new Uint8Array(await blob.arrayBuffer())), ','));
    case 'xlsx>tsv': return out(toDelimited(xlsxToRows(new Uint8Array(await blob.arrayBuffer())), '\t'));
    case 'tar.gz>zip': case 'tgz>zip': {
      let tar;
      try { tar = gunzipSync(new Uint8Array(await blob.arrayBuffer())); } catch { throw Object.assign(new Error('gz'), { code: 'badArchive' }); }
      const files = untar(tar);
      if (!Object.keys(files).length) throw Object.assign(new Error('empty'), { code: 'badArchive' });
      return new Blob([zipSync(files)], { type: 'application/zip' });
    }
    default:
      throw Object.assign(new Error('unsupported'), { code: 'noConverter' });
  }
}

