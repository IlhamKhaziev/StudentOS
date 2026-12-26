import { getStorage } from '../../utils/storage';
import { deleteFileData, getFileData, putFileData } from '../../utils/idb';
import { getDefaultSubjects, getDefaultTasks } from '../study/studyDefaults';
import { DEFAULT_SETTINGS, getDefaultGoals, getDefaultSubscriptions, getDefaultTransactions } from '../finance/financeDefaults';
import { getDefaultFolders, getDefaultNotes } from '../files/filesDefaults';
import { getDefaultApplications, getDefaultResume } from '../career/careerDefaults';

export const BACKUP_APP = 'StudentOS';
export const BACKUP_SCHEMA = 1;
export const MAX_BACKUP_BYTES = 120 * 1024 * 1024;
const KEY_RE = /^studentos-[a-z0-9-]{1,60}$/;

// Настройки интерфейса и временное состояние в резервную копию не входят.
const EXCLUDED = new Set([
  'studentos-theme', 'studentos-lang', 'studentos-sidebar-collapsed', 'studentos-pomo-timer', 'studentos-notifications-read', 'studentos-sync-meta',
  'studentos-fx-cache', // кэш курсов валют: пересобирается сам, на других устройствах не нужен
]);
// Известные формы данных: массив или объект. Остальное (вкладки, режимы) — любые JSON-значения.
const ARRAY_KEYS = new Set([
  'studentos-study-tasks', 'studentos-study-subjects', 'studentos-pomo-sessions', 'studentos-gpa-courses',
  'studentos-finance-transactions', 'studentos-finance-goals', 'studentos-finance-subscriptions',
  'studentos-finance-payments', 'studentos-finance-incomes', 'studentos-study-schedule',
  'studentos-files-folders', 'studentos-files-files', 'studentos-files-notes', 'studentos-career-applications', 'studentos-career-certificates',
]);
const OBJECT_KEYS = new Set(['studentos-profile', 'studentos-finance-settings', 'studentos-career-resume', 'studentos-pomo-settings', 'studentos-study-schedule-settings']);

// Модуль сохраняет демо-данные только после первого изменения. В копию кладём то, что пользователь видит.
const DEFAULTS = {
  'studentos-study-tasks': getDefaultTasks,
  'studentos-study-subjects': getDefaultSubjects,
  'studentos-finance-transactions': getDefaultTransactions,
  'studentos-finance-goals': getDefaultGoals,
  'studentos-finance-subscriptions': getDefaultSubscriptions,
  'studentos-finance-settings': () => DEFAULT_SETTINGS,
  'studentos-files-folders': getDefaultFolders,
  'studentos-files-notes': getDefaultNotes,
  'studentos-career-resume': getDefaultResume,
  'studentos-career-applications': getDefaultApplications,
};

export const backupFileName = (date = new Date()) => {
  const p = (n) => String(n).padStart(2, '0');
  return `studentos-backup-${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}.json`;
};

export function listDataKeys() {
  const keys = [];
  for (let i = 0; i < window.localStorage.length; i += 1) {
    const k = window.localStorage.key(i);
    if (k && KEY_RE.test(k) && !EXCLUDED.has(k)) keys.push(k);
  }
  return keys.sort();
}

// JSON-копия хранит файлы в base64, поэтому большие файлы в неё не кладём (иначе вкладка упадёт по памяти).
export const BACKUP_FILE_LIMIT = 20 * 1024 * 1024;
export const BACKUP_FILES_TOTAL = 80 * 1024 * 1024;

async function toBase64(data) {
  const buffer = data instanceof Blob ? await data.arrayBuffer() : data;
  const bytes = new Uint8Array(buffer);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

function fromBase64(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out.buffer;
}

// Содержимое файлов лежит в IndexedDB; метаданные — в localStorage.
function readFileMeta() {
  try {
    const list = JSON.parse(getStorage('studentos-files-files', '[]'));
    return Array.isArray(list) ? list.filter((x) => x && typeof x.id === 'string') : [];
  } catch {
    return [];
  }
}

export async function buildBackup({ includeFiles = true } = {}) {
  const data = {};
  listDataKeys().forEach((key) => {
    try { data[key] = JSON.parse(getStorage(key)); } catch { /* повреждённое значение пропускаем */ }
  });
  Object.entries(DEFAULTS).forEach(([key, make]) => { if (!(key in data)) data[key] = make(); });
  const backup = { app: BACKUP_APP, schema: BACKUP_SCHEMA, exportedAt: new Date().toISOString(), includesFiles: includeFiles, data };
  if (includeFiles) {
    const blobs = {};
    let total = 0;
    let skippedLarge = 0;
    for (const meta of readFileMeta()) {
      const size = Number(meta.size) || 0;
      if (size > BACKUP_FILE_LIMIT || total + size > BACKUP_FILES_TOTAL) { skippedLarge += 1; continue; }
      const buf = await getFileData(meta.id).catch(() => null);
      if (buf) { blobs[meta.id] = await toBase64(buf); total += size; }
    }
    backup.fileData = blobs;
    backup.skippedLarge = skippedLarge;
  }
  return backup;
}

export function downloadBackup(backup) {
  const blob = new Blob([JSON.stringify(backup)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = backupFileName();
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Проверка файла резервной копии. Возвращает { ok, backup, summary } или { ok:false, code }.
 * Коды: tooLarge | notJson | notBackup | schema | structure | empty
 */
export async function parseBackupFile(file) {
  if (file.size > MAX_BACKUP_BYTES) return { ok: false, code: 'tooLarge' };
  let json;
  try {
    json = JSON.parse(await file.text());
  } catch {
    return { ok: false, code: 'notJson' };
  }
  const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
  if (!isObj(json) || json.app !== BACKUP_APP || !isObj(json.data)) return { ok: false, code: 'notBackup' };
  if (!Number.isInteger(json.schema) || json.schema < 1 || json.schema > BACKUP_SCHEMA) return { ok: false, code: 'schema', params: { value: json.schema } };

  const data = {};
  for (const [key, value] of Object.entries(json.data)) {
    if (!KEY_RE.test(key) || EXCLUDED.has(key)) continue; // чужие и служебные ключи игнорируем
    if (ARRAY_KEYS.has(key) && !Array.isArray(value)) return { ok: false, code: 'structure', params: { key } };
    if (OBJECT_KEYS.has(key) && !isObj(value)) return { ok: false, code: 'structure', params: { key } };
    // Мусорные элементы массивов (null, числа) отбрасываем, чтобы модули не падали.
    if (ARRAY_KEYS.has(key)) {
      data[key] = value.filter((x) => (key === 'studentos-study-subjects' ? typeof x === 'string' : isObj(x)));
    } else {
      data[key] = value;
    }
  }
  const keys = Object.keys(data);
  if (keys.length === 0) return { ok: false, code: 'empty' };

  const fileData = {};
  if (isObj(json.fileData)) {
    Object.entries(json.fileData).forEach(([id, b64]) => {
      if (typeof id === 'string' && /^[\w-]{1,80}$/.test(id) && typeof b64 === 'string') fileData[id] = b64;
    });
  }
  const exportedAt = typeof json.exportedAt === 'string' && !Number.isNaN(Date.parse(json.exportedAt)) ? json.exportedAt : '';
  const count = (k) => (Array.isArray(data[k]) ? data[k].length : 0);
  return {
    ok: true,
    backup: { data, fileData, exportedAt },
    summary: {
      exportedAt,
      keys: keys.length,
      tasks: count('studentos-study-tasks'),
      transactions: count('studentos-finance-transactions'),
      notes: count('studentos-files-notes'),
      files: count('studentos-files-files'),
      applications: count('studentos-career-applications'),
      hasFileData: Object.keys(fileData).length,
    },
  };
}

/**
 * Полная замена пользовательских данных данными из копии. Возвращает { restored, skippedFiles }.
 * При ошибке записи (например, переполнено хранилище) прежние данные возвращаются на место.
 */
export async function restoreBackup({ data, fileData }) {
  const oldMeta = readFileMeta();
  const next = { ...data };

  // Метаданные файлов без содержимого убираем — иначе предпросмотр сломается.
  let skippedFiles = 0;
  const keepLocal = new Set();
  if (Array.isArray(next['studentos-files-files'])) {
    const before = next['studentos-files-files'].length;
    // Файлы, не попавшие в копию как слишком большие, но ещё лежащие на этом устройстве, остаются в списке.
    const local = new Set(oldMeta.map((m) => m.id));
    const kept = [];
    for (const m of next['studentos-files-files']) {
      if (typeof m.id !== 'string') continue;
      if (fileData[m.id]) kept.push(m);
      else if (local.has(m.id) && (await getFileData(m.id).catch(() => null))) { kept.push(m); keepLocal.add(m.id); }
    }
    next['studentos-files-files'] = kept;
    skippedFiles = before - next['studentos-files-files'].length;
  }
  const newIds = new Set((next['studentos-files-files'] || []).map((m) => m.id));

  // Сначала декодируем всё содержимое: битый base64 прервёт импорт до любых изменений.
  const buffers = [...newIds].filter((id) => fileData[id]).map((id) => [id, fromBase64(fileData[id])]);
  const previousBlobs = new Map();
  for (const [id] of buffers) previousBlobs.set(id, await getFileData(id).catch(() => null));
  const previous = listDataKeys().map((k) => [k, window.localStorage.getItem(k)]);

  try {
    for (const [id, buffer] of buffers) await putFileData(id, buffer);
    listDataKeys().forEach((k) => window.localStorage.removeItem(k));
    Object.entries(next).forEach(([k, v]) => window.localStorage.setItem(k, JSON.stringify(v)));
  } catch (error) {
    listDataKeys().forEach((k) => window.localStorage.removeItem(k));
    previous.forEach(([k, v]) => window.localStorage.setItem(k, v));
    for (const [id, buffer] of previousBlobs) {
      await (buffer ? putFileData(id, buffer) : deleteFileData(id)).catch(() => {});
    }
    throw error;
  }

  // Старое содержимое, которого нет в копии, удаляем только после успешной записи.
  for (const meta of oldMeta) if (!newIds.has(meta.id) && !keepLocal.has(meta.id)) await deleteFileData(meta.id).catch(() => {});
  return { restored: Object.keys(next).length, skippedFiles };
}
