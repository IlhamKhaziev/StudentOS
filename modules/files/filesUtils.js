// Валидация загрузок, размеры, папки. Всё без зависимостей от React.

export const MAX_FILE_BYTES = 1024 * 1024 * 1024; // 1 ГБ на файл
export const MAX_TOTAL_BYTES = 20 * 1024 * 1024 * 1024; // условный потолок хранилища; реальный лимит задаёт квота браузера
export const FALLBACK_TOTAL_BYTES = 2 * 1024 * 1024 * 1024; // если браузер не сообщает квоту
export const TRASH_DAYS = 30;
export const MAX_DEPTH = 5; // семестр → предмет → тип → ещё 2 уровня

/* ---------- Разрешённые и запрещённые типы ---------- */

// Исполняемые файлы и скрипты — строгий запрет (проверяется каждый сегмент имени: «a.exe.pdf» тоже отклоняется).
export const BLOCKED_EXTENSIONS = new Set([
  'exe', 'bat', 'sh', 'js', 'msi', 'cmd', 'com', 'scr', 'ps1', 'vbs', 'vbe', 'jse', 'wsf', 'jar', 'apk',
  'dll', 'dmg', 'app', 'pif', 'cpl', 'reg', 'lnk', 'mjs', 'cjs', 'hta', 'inf', 'bin', 'run', 'deb', 'rpm',
  'bash', 'py', 'rb', 'pl', 'php', 'html', 'htm', 'xhtml',
]);
// dmg — образ диска, а не исполняемый файл: его можно хранить (как и iso/img), но не запускать из приложения.
BLOCKED_EXTENSIONS.delete('dmg');

const BLOCKED_MIME = /javascript|ecmascript|x-msdownload|x-msdos-program|x-sh\b|x-shellscript|x-bat|x-msi|x-dosexec|x-executable|x-mach-binary|portable-executable|java-archive|x-httpd-php|text\/html/i;

// Разрешены только известные безопасные форматы (allowlist).
export const ALLOWED_TYPES = {
  png: { mime: 'image/png', kind: 'image' },
  jpg: { mime: 'image/jpeg', kind: 'image' },
  jpeg: { mime: 'image/jpeg', kind: 'image' },
  gif: { mime: 'image/gif', kind: 'image' },
  webp: { mime: 'image/webp', kind: 'image' },
  bmp: { mime: 'image/bmp', kind: 'image' },
  svg: { mime: 'image/svg+xml', kind: 'image' },
  pdf: { mime: 'application/pdf', kind: 'pdf' },
  txt: { mime: 'text/plain', kind: 'text' },
  md: { mime: 'text/plain', kind: 'text' },
  csv: { mime: 'text/plain', kind: 'text' },
  json: { mime: 'text/plain', kind: 'text' },
  tex: { mime: 'text/plain', kind: 'text' },
  sql: { mime: 'text/plain', kind: 'text' },
  c: { mime: 'text/plain', kind: 'text' },
  cpp: { mime: 'text/plain', kind: 'text' },
  h: { mime: 'text/plain', kind: 'text' },
  java: { mime: 'text/plain', kind: 'text' },
  doc: { mime: 'application/msword', kind: 'doc' },
  docx: { mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', kind: 'doc' },
  rtf: { mime: 'application/rtf', kind: 'doc' },
  odt: { mime: 'application/vnd.oasis.opendocument.text', kind: 'doc' },
  xls: { mime: 'application/vnd.ms-excel', kind: 'sheet' },
  xlsx: { mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', kind: 'sheet' },
  ods: { mime: 'application/vnd.oasis.opendocument.spreadsheet', kind: 'sheet' },
  ppt: { mime: 'application/vnd.ms-powerpoint', kind: 'slides' },
  pptx: { mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', kind: 'slides' },
  odp: { mime: 'application/vnd.oasis.opendocument.presentation', kind: 'slides' },
  zip: { mime: 'application/zip', kind: 'archive' },
  '7z': { mime: 'application/x-7z-compressed', kind: 'archive' },
  rar: { mime: 'application/vnd.rar', kind: 'archive' },
  // Расширенный список: конвертация и смена расширения работают для форматов ниже.
  heic: { mime: 'image/heic', kind: 'image' },
  heif: { mime: 'image/heif', kind: 'image' },
  avif: { mime: 'image/avif', kind: 'image' },
  tif: { mime: 'image/tiff', kind: 'image' },
  tiff: { mime: 'image/tiff', kind: 'image' },
  psd: { mime: 'image/vnd.adobe.photoshop', kind: 'image' },
  ai: { mime: 'application/postscript', kind: 'image' },
  raw: { mime: 'application/octet-stream', kind: 'image' },
  dng: { mime: 'image/x-adobe-dng', kind: 'image' },
  tsv: { mime: 'text/plain', kind: 'text' },
  xml: { mime: 'text/plain', kind: 'text' },
  yaml: { mime: 'text/plain', kind: 'text' },
  yml: { mime: 'text/plain', kind: 'text' },
  epub: { mime: 'application/epub+zip', kind: 'doc' },
  fb2: { mime: 'application/x-fictionbook+xml', kind: 'doc' },
  mobi: { mime: 'application/x-mobipocket-ebook', kind: 'doc' },
  azw3: { mime: 'application/vnd.amazon.ebook', kind: 'doc' },
  mp4: { mime: 'video/mp4', kind: 'media' },
  mov: { mime: 'video/quicktime', kind: 'media' },
  mkv: { mime: 'video/x-matroska', kind: 'media' },
  avi: { mime: 'video/x-msvideo', kind: 'media' },
  webm: { mime: 'video/webm', kind: 'media' },
  mp3: { mime: 'audio/mpeg', kind: 'media' },
  wav: { mime: 'audio/wav', kind: 'media' },
  flac: { mime: 'audio/flac', kind: 'media' },
  m4a: { mime: 'audio/mp4', kind: 'media' },
  ogg: { mime: 'audio/ogg', kind: 'media' },
  aac: { mime: 'audio/aac', kind: 'media' },
  gz: { mime: 'application/gzip', kind: 'archive' },
  tgz: { mime: 'application/gzip', kind: 'archive' },
  tar: { mime: 'application/x-tar', kind: 'archive' },
  iso: { mime: 'application/x-iso9660-image', kind: 'archive' },
  img: { mime: 'application/octet-stream', kind: 'archive' },
  dmg: { mime: 'application/x-apple-diskimage', kind: 'archive' },
};

export const ACCEPT_ATTR = Object.keys(ALLOWED_TYPES).map((e) => `.${e}`).join(',');
export const FILE_KINDS = ['image', 'pdf', 'text', 'doc', 'sheet', 'slides', 'media', 'archive'];

export function getExtension(name) {
  const i = name.lastIndexOf('.');
  return i > 0 ? name.slice(i + 1).toLowerCase() : '';
}

export function kindOf(name) {
  return ALLOWED_TYPES[getExtension(name)]?.kind ?? 'other';
}

export function hasBlockedSegment(name) {
  return name
    .toLowerCase()
    .split('.')
    .slice(1)
    .some((seg) => BLOCKED_EXTENSIONS.has(seg.trim()));
}

// Убираем путь, управляющие и опасные для файловых систем символы.
export function sanitizeFileName(name, max = 120) {
  let clean = String(name ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[\\/:*?"<>|]+/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+/, '');
  if (clean.length > max) {
    const ext = getExtension(clean);
    const dot = ext ? `.${ext}` : '';
    clean = clean.slice(0, max - dot.length) + dot;
  }
  return clean;
}

/* ---------- Проверка содержимого по сигнатурам ---------- */

const startsWith = (bytes, sig) => sig.every((b, i) => bytes[i] === b);
const SIGNATURES = {
  pdf: [[0x25, 0x50, 0x44, 0x46]],
  png: [[0x89, 0x50, 0x4e, 0x47]],
  jpg: [[0xff, 0xd8, 0xff]],
  jpeg: [[0xff, 0xd8, 0xff]],
  gif: [[0x47, 0x49, 0x46, 0x38]],
  zip: [[0x50, 0x4b]],
  docx: [[0x50, 0x4b]],
  xlsx: [[0x50, 0x4b]],
  pptx: [[0x50, 0x4b]],
  odt: [[0x50, 0x4b]],
  ods: [[0x50, 0x4b]],
  odp: [[0x50, 0x4b]],
  '7z': [[0x37, 0x7a, 0xbc, 0xaf]],
  rar: [[0x52, 0x61, 0x72, 0x21]],
};
// Исполняемые файлы, замаскированные под безобидные расширения.
const EXECUTABLE_SIGNATURES = [
  [0x4d, 0x5a], // Windows PE (MZ)
  [0x7f, 0x45, 0x4c, 0x46], // ELF
  [0x23, 0x21], // shebang #!
  [0xca, 0xfe, 0xba, 0xbe], // Java class / Mach-O fat
  [0xcf, 0xfa, 0xed, 0xfe], // Mach-O
  [0xfe, 0xed, 0xfa, 0xce],
  [0xfe, 0xed, 0xfa, 0xcf],
];

async function readHead(file, length = 8) {
  try {
    return new Uint8Array(await file.slice(0, length).arrayBuffer());
  } catch {
    return new Uint8Array();
  }
}

/**
 * Проверяет файл перед загрузкой.
 * @returns {{ok: true, ext, mime, kind} | {ok: false, code, params}}
 */
export async function validateFile(file, usedBytes = 0, limits = {}) {
  const totalLimit = limits.total ?? MAX_TOTAL_BYTES;
  const name = file.name || '';
  const ext = getExtension(name);

  const badSegment = name.toLowerCase().split('.').slice(1).map((seg) => seg.trim()).find((seg) => BLOCKED_EXTENSIONS.has(seg));
  if (badSegment || BLOCKED_MIME.test(file.type || '')) return { ok: false, code: 'blocked', params: { ext: `.${badSegment || ext}` } };
  const type = ALLOWED_TYPES[ext];
  if (!type) return { ok: false, code: 'unsupported', params: { ext: ext ? `.${ext}` : '—' } };
  if (file.size === 0) return { ok: false, code: 'empty', params: {} };
  if (file.size > MAX_FILE_BYTES) return { ok: false, code: 'tooLarge', params: { limit: MAX_FILE_BYTES } };
  if (usedBytes + file.size > totalLimit) return { ok: false, code: 'quota', params: { limit: totalLimit } };
  // Браузер сообщает, сколько места осталось: с запасом на служебные данные (10 % и 32 МБ).
  if (Number.isFinite(limits.available) && file.size + Math.min(file.size * 0.1, 256 * 1024 * 1024) + 32 * 1024 * 1024 > limits.available) {
    return { ok: false, code: 'browserQuota', params: { limit: Math.max(0, limits.available) } };
  }

  const head = await readHead(file);
  if (EXECUTABLE_SIGNATURES.some((sig) => startsWith(head, sig))) return { ok: false, code: 'mismatch', params: { ext: `.${ext}` } };
  const sigs = SIGNATURES[ext];
  if (sigs && !sigs.some((sig) => startsWith(head, sig))) return { ok: false, code: 'mismatch', params: { ext: `.${ext}` } };

  return { ok: true, ext, mime: type.mime, kind: type.kind };
}

/* ---------- Размеры ---------- */

export function formatSize(bytes, t, lang = 'ru') {
  const loc = lang === 'en' ? 'en-US' : 'ru-RU';
  const fmt = (n) => new Intl.NumberFormat(loc, { maximumFractionDigits: 1 }).format(n);
  if (bytes < 1024) return t('files.units.b', { value: bytes });
  if (bytes < 1024 * 1024) return t('files.units.kb', { value: fmt(bytes / 1024) });
  if (bytes < 1024 * 1024 * 1024) return t('files.units.mb', { value: fmt(bytes / (1024 * 1024)) });
  return t('files.units.gb', { value: fmt(bytes / (1024 * 1024 * 1024)) });
}

/* ---------- Папки ---------- */

export const isActive = (x) => !x.deletedAt;

export function folderPath(folders, id) {
  const byId = new Map(folders.map((f) => [f.id, f]));
  const path = [];
  const seen = new Set();
  let cur = id ? byId.get(id) : null;
  while (cur && !seen.has(cur.id)) {
    seen.add(cur.id);
    path.unshift(cur);
    cur = cur.parentId ? byId.get(cur.parentId) : null;
  }
  return path;
}

export const folderDepth = (folders, id) => folderPath(folders, id).length; // 0 для корня

export function descendantIds(folders, id) {
  const result = [];
  const walk = (parent) => {
    folders.filter((f) => f.parentId === parent && isActive(f)).forEach((f) => {
      result.push(f.id);
      walk(f.id);
    });
  };
  walk(id);
  return result;
}

/* ---------- Санитизация данных из localStorage ---------- */

const isObj = (x) => x && typeof x === 'object';

export function sanitizeFolders(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.filter((x) => isObj(x) && x.id && typeof x.name === 'string').map((x) => ({ ...x, parentId: x.parentId || null }));
}

export function sanitizeFiles(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x) => isObj(x) && x.id && typeof x.name === 'string' && Number.isFinite(Number(x.size)))
    .map((x) => ({ ...x, size: Number(x.size), folderId: x.folderId || null, tags: Array.isArray(x.tags) ? x.tags.filter((t) => typeof t === 'string') : [] }));
}

export function sanitizeNotes(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x) => isObj(x) && x.id)
    .map((x) => ({
      ...x,
      title: typeof x.title === 'string' ? x.title : '',
      body: typeof x.body === 'string' ? x.body : '',
      folderId: x.folderId || null,
      tags: Array.isArray(x.tags) ? x.tags.filter((t) => typeof t === 'string') : [],
      pinned: x.pinned === true,
      subject: typeof x.subject === 'string' ? x.subject.slice(0, 80) : '',
      taskId: typeof x.taskId === 'string' ? x.taskId.slice(0, 80) : '',
      classId: typeof x.classId === 'string' ? x.classId.slice(0, 80) : '',
      updatedAt: x.updatedAt || x.createdAt || new Date(0).toISOString(),
    }));
}

export function normalizeTag(raw) {
  return String(raw ?? '').replace(/^#+/, '').replace(/[\u0000-\u001f,;]/g, '').trim().slice(0, 24);
}

export function daysLeftInTrash(deletedAt, now = Date.now()) {
  const passed = Math.floor((now - new Date(deletedAt).getTime()) / 86400000);
  return Math.max(0, TRASH_DAYS - passed);
}

export function formatDateTime(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
