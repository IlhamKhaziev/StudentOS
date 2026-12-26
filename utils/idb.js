// Мини-обёртка над IndexedDB для хранения содержимого файлов (метаданные лежат в localStorage).
// Большие файлы (до 1 ГБ) кладём как Blob: браузер хранит его на диске и не держит в памяти вкладки.
const DB_NAME = 'studentos-files';
const STORE = 'blobs';
const BUFFER_FALLBACK_MAX = 256 * 1024 * 1024; // Blob → ArrayBuffer только для файлов не больше этого размера
let dbPromise = null;

function openDb() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(Object.assign(new Error('IndexedDB is not available'), { code: 'noIdb' }));
        return;
      }
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => {
        req.result.onversionchange = () => { req.result.close(); dbPromise = null; };
        resolve(req.result);
      };
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new Error('IndexedDB is blocked'));
    }).catch((err) => {
      dbPromise = null; // дать шанс повторить
      throw err;
    });
  }
  return dbPromise;
}

function run(mode, action) {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        let request;
        let tx;
        try {
          tx = db.transaction(STORE, mode);
          request = action(tx.objectStore(STORE));
        } catch (err) {
          reject(err);
          return;
        }
        tx.oncomplete = () => resolve(request?.result);
        tx.onerror = () => reject(tx.error || request?.error);
        tx.onabort = () => reject(tx.error || request?.error || new Error('Transaction aborted'));
      }),
  );
}

export const isQuotaError = (err) =>
  Boolean(err) && (err.name === 'QuotaExceededError' || err.code === 22 || /quota/i.test(String(err.message || '')));

/** Сколько места ещё доступно браузеру для этого сайта (null — браузер не сообщает). */
export async function getStorageEstimate() {
  try {
    if (!navigator.storage?.estimate) return null;
    const { quota, usage } = await navigator.storage.estimate();
    if (!Number.isFinite(quota)) return null;
    return { quota, usage: usage || 0, available: Math.max(0, quota - (usage || 0)) };
  } catch {
    return null;
  }
}

// Просим браузер не вытеснять данные при нехватке места (безвредно, если отказал).
export async function requestPersistence() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist();
  } catch {
    /* не критично */
  }
}

/**
 * Сохраняет содержимое. Blob пишется как есть (без чтения в память); если браузер не умеет хранить Blob
 * (старый Safari, приватный режим), небольшой файл сохраняется как ArrayBuffer. Крупный — понятной ошибкой.
 */
export async function putFileData(id, data) {
  if (data instanceof Blob) {
    try {
      await run('readwrite', (s) => s.put(data, id));
      return;
    } catch (err) {
      if (isQuotaError(err)) throw err;
      if (data.size > BUFFER_FALLBACK_MAX) throw Object.assign(new Error('Blob storage failed'), { code: 'blobFailed', cause: err });
      // Буфер читаем до открытия транзакции: иначе она закроется, пока идёт чтение.
      const buffer = await data.arrayBuffer();
      await run('readwrite', (s) => s.put(buffer, id)).catch((e) => {
        throw isQuotaError(e) ? e : err;
      });
      return;
    }
  }
  await run('readwrite', (s) => s.put(data, id));
}

export const getFileData = (id) => run('readonly', (s) => s.get(id));
export const deleteFileData = (id) => run('readwrite', (s) => s.delete(id)).catch(() => {});
