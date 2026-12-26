import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocalStorageState } from '../../../hooks/useLocalStorageState';
import { deleteFileData, getFileData, getStorageEstimate, isQuotaError, putFileData, requestPersistence } from '../../../utils/idb';
import { uid } from '../../../utils/id';
import { getDefaultFolders, getDefaultNotes } from '../filesDefaults';
import { mimeForExt, splitName, validateTargetExt } from '../convert';
import {
  FALLBACK_TOTAL_BYTES, MAX_TOTAL_BYTES, TRASH_DAYS, descendantIds, getExtension, hasBlockedSegment, isActive,
  ALLOWED_TYPES, sanitizeFileName, sanitizeFiles, sanitizeFolders, sanitizeNotes, validateFile,
} from '../filesUtils';

const nowISO = () => new Date().toISOString();
const clearTrash = ({ deletedAt, trashGroup, ...rest }) => rest; // eslint-disable-line no-unused-vars

// Единое хранилище модуля: папки, файлы и заметки (метаданные в localStorage, содержимое файлов в IndexedDB).
export function useFilesStore() {
  const [rawFolders, setFolders] = useLocalStorageState('studentos-files-folders', getDefaultFolders);
  const [rawFiles, setFiles] = useLocalStorageState('studentos-files-files', []);
  const [rawNotes, setNotes] = useLocalStorageState('studentos-files-notes', getDefaultNotes);

  const folders = useMemo(() => sanitizeFolders(rawFolders), [rawFolders]);
  const files = useMemo(() => sanitizeFiles(rawFiles), [rawFiles]);
  const notes = useMemo(() => sanitizeNotes(rawNotes), [rawNotes]);

  const latest = useRef({});
  latest.current = { folders, files, notes };

  const activeFolders = useMemo(() => folders.filter(isActive), [folders]);
  const activeFiles = useMemo(() => files.filter(isActive), [files]);
  const activeNotes = useMemo(() => notes.filter(isActive), [notes]);
  const usedBytes = useMemo(() => files.reduce((s, f) => s + f.size, 0), [files]); // вместе с корзиной: данные ещё хранятся

  // Реальное место, которое даёт браузер (null — не сообщает). Обновляем при смене объёма файлов.
  const [estimate, setEstimate] = useState(null);
  useEffect(() => {
    let alive = true;
    getStorageEstimate().then((e) => alive && setEstimate(e));
    return () => { alive = false; };
  }, [usedBytes]);
  // Верхняя граница шкалы: собственные файлы + то, что ещё свободно у браузера.
  const maxBytes = estimate ? Math.min(MAX_TOTAL_BYTES, usedBytes + estimate.available) : FALLBACK_TOTAL_BYTES;

  /* ---------- Папки ---------- */

  const createFolder = useCallback(
    (parentId, name) => {
      const id = uid();
      setFolders((prev) => [...prev, { id, parentId: parentId || null, name: name.trim(), createdAt: nowISO() }]);
      return id;
    },
    [setFolders],
  );

  const renameFolder = useCallback(
    (id, name) => setFolders((prev) => prev.map((f) => (f.id === id ? { ...f, name: name.trim() } : f))),
    [setFolders],
  );

  // Мягкое удаление папки: вместе с вложенными папками и файлами, одной «группой» корзины.
  const deleteFolder = useCallback(
    (id) => {
      const ids = new Set([id, ...descendantIds(latest.current.folders, id)]);
      const at = nowISO();
      setFolders((prev) => prev.map((f) => (ids.has(f.id) && !f.deletedAt ? { ...f, deletedAt: at, trashGroup: id } : f)));
      setFiles((prev) => prev.map((f) => (ids.has(f.folderId) && !f.deletedAt ? { ...f, deletedAt: at, trashGroup: id } : f)));
    },
    [setFolders, setFiles],
  );

  /* ---------- Файлы ---------- */

  // Загружает набор файлов. Содержимое пишется в IndexedDB как Blob — без чтения 1 ГБ в память вкладки.
  const uploadFiles = useCallback(
    async (fileList, folderId, onProgress) => {
      const accepted = [];
      const rejected = [];
      const list = Array.from(fileList);
      let used = latest.current.files.reduce((s, f) => s + f.size, 0);
      const target = latest.current.folders.some((f) => f.id === folderId && isActive(f)) ? folderId : null;
      if (list.some((f) => f.size > 64 * 1024 * 1024)) requestPersistence();

      for (let index = 0; index < list.length; index += 1) {
        const file = list[index];
        const name = sanitizeFileName(file.name);
        onProgress?.({ index, total: list.length, name, size: file.size });
        // Свободное место спрашиваем перед каждым файлом: предыдущие уже заняли часть квоты.
        // eslint-disable-next-line no-await-in-loop
        const est = await getStorageEstimate();
        // eslint-disable-next-line no-await-in-loop
        const check = await validateFile({ name, type: file.type, size: file.size, slice: file.slice.bind(file) }, used, { total: est ? MAX_TOTAL_BYTES : FALLBACK_TOTAL_BYTES, available: est?.available });
        if (!check.ok) {
          rejected.push({ name: file.name, code: check.code, params: check.params });
          continue;
        }
        const id = uid();
        try {
          // eslint-disable-next-line no-await-in-loop
          await putFileData(id, file);
        } catch (err) {
          await deleteFileData(id); // не оставляем половину записи
          rejected.push({ name: file.name, code: isQuotaError(err) ? 'browserQuotaWrite' : err?.code === 'noIdb' ? 'noIdb' : 'saveFailed', params: {} });
          continue;
        }
        used += file.size;
        const meta = { id, folderId: target, name, size: file.size, mime: check.mime, kind: check.kind, tags: [], createdAt: nowISO() };
        setFiles((prev) => [...prev, meta]);
        accepted.push(meta);
      }
      return { accepted, rejected };
    },
    [setFiles],
  );

  // Переименование: расширение менять нельзя (иначе можно «переименовать» в .exe).
  const renameFile = useCallback(
    (id, newName) => {
      const file = latest.current.files.find((f) => f.id === id);
      if (!file) return { ok: false, code: 'nameEmpty' };
      const name = sanitizeFileName(newName);
      if (!name || name === getExtension(name)) return { ok: false, code: 'nameEmpty' };
      // Расширение здесь менять нельзя: для этого есть «Изменить формат» (с проверкой и предупреждением).
      if (hasBlockedSegment(name) || getExtension(name) !== getExtension(file.name)) {
        return { ok: false, code: 'extChange' };
      }
      setFiles((prev) => prev.map((f) => (f.id === id ? { ...f, name } : f)));
      return { ok: true, name };
    },
    [setFiles],
  );

  const setFileTags = useCallback((id, tags) => setFiles((prev) => prev.map((f) => (f.id === id ? { ...f, tags } : f))), [setFiles]);

  const deleteFile = useCallback(
    (id) => setFiles((prev) => prev.map((f) => (f.id === id && !f.deletedAt ? { ...f, deletedAt: nowISO(), trashGroup: id } : f))),
    [setFiles],
  );

  const readFile = useCallback(async (file) => {
    const buffer = await getFileData(file.id);
    if (!buffer) throw new Error('missing');
    const type = file.mime || 'application/octet-stream';
    // Blob достаём как есть (содержимое читается лениво); ArrayBuffer — для данных старого формата.
    return buffer instanceof Blob ? buffer.slice(0, buffer.size, type) : new Blob([buffer], { type });
  }, []);

  /* ---------- Смена и конвертация формата ---------- */

  // Меняет только имя и тип: содержимое не трогаем (поэтому работает и для файла в 1 ГБ).
  const relabelFile = useCallback(
    (id, targetExt) => {
      const file = latest.current.files.find((f) => f.id === id);
      const check = validateTargetExt(targetExt);
      if (!file || !check.ok) return { ok: false, code: check.code || 'invalid' };
      const { base } = splitName(file.name);
      const name = sanitizeFileName(`${base}.${check.ext}`);
      const known = ALLOWED_TYPES[check.ext];
      setFiles((prev) => prev.map((f) => (f.id === id ? { ...f, name, mime: known?.mime ?? 'application/octet-stream', kind: known?.kind ?? 'other', relabeledFrom: f.relabeledFrom || getExtension(f.name) } : f)));
      return { ok: true, name };
    },
    [setFiles],
  );

  // Сохраняет результат конвертации как новый файл рядом с исходным.
  const addBlobAsFile = useCallback(
    async (blob, source, targetExt) => {
      const check = validateTargetExt(targetExt, { allowMarkup: true });
      if (!check.ok) return { ok: false, code: check.code };
      const known = ALLOWED_TYPES[check.ext];
      if (!known) return { ok: false, code: 'notStorable' };
      const id = uid();
      try {
        await putFileData(id, blob);
      } catch (err) {
        await deleteFileData(id);
        return { ok: false, code: isQuotaError(err) ? 'browserQuotaWrite' : 'saveFailed' };
      }
      const { base } = splitName(source.name);
      const name = sanitizeFileName(`${base}.${check.ext}`);
      const meta = { id, folderId: source.folderId, name, size: blob.size, mime: known.mime || mimeForExt(check.ext), kind: known.kind, tags: [...source.tags], createdAt: nowISO(), convertedFrom: getExtension(source.name) };
      setFiles((prev) => [...prev, meta]);
      return { ok: true, name };
    },
    [setFiles],
  );

  /* ---------- Заметки ---------- */

  // init: заголовок, текст, теги и связи (subject, taskId, classId) — из шаблона или из других модулей.
  const createNote = useCallback(
    (folderId = null, init = {}) => {
      const id = uid();
      const at = nowISO();
      setNotes((prev) => [...prev, {
        id, title: init.title || '', body: init.body || '', tags: init.tags || [], folderId,
        pinned: false, subject: init.subject || '', taskId: init.taskId || '', classId: init.classId || '',
        createdAt: at, updatedAt: at,
      }]);
      return id;
    },
    [setNotes],
  );

  const updateNote = useCallback(
    (id, patch) => setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, ...patch, updatedAt: nowISO() } : n))),
    [setNotes],
  );

  const deleteNote = useCallback(
    (id) => setNotes((prev) => prev.map((n) => (n.id === id && !n.deletedAt ? { ...n, deletedAt: nowISO(), trashGroup: id } : n))),
    [setNotes],
  );

  /* ---------- Корзина ---------- */

  const trashItems = useMemo(() => {
    const items = [];
    folders.filter((f) => f.deletedAt && f.trashGroup === f.id).forEach((f) => {
      const inside = files.filter((x) => x.trashGroup === f.id).length;
      const subfolders = folders.filter((x) => x.trashGroup === f.id && x.id !== f.id).length;
      items.push({ kind: 'folder', id: f.id, name: f.name, deletedAt: f.deletedAt, files: inside, subfolders });
    });
    files.filter((f) => f.deletedAt && f.trashGroup === f.id).forEach((f) =>
      items.push({ kind: 'file', id: f.id, name: f.name, deletedAt: f.deletedAt, size: f.size, fileKind: f.kind }),
    );
    notes.filter((n) => n.deletedAt && n.trashGroup === n.id).forEach((n) =>
      items.push({ kind: 'note', id: n.id, name: n.title, deletedAt: n.deletedAt }),
    );
    return items.sort((a, b) => (a.deletedAt < b.deletedAt ? 1 : -1));
  }, [folders, files, notes]);

  const restoreItem = useCallback(
    (item) => {
      const { folders: fs } = latest.current;
      const activeAfter = (id) => id && fs.some((f) => f.id === id && (!f.deletedAt || f.trashGroup === item.id));
      if (item.kind === 'folder') {
        setFolders((prev) =>
          prev.map((f) => {
            if (f.trashGroup !== item.id) return f;
            const restored = clearTrash(f);
            if (f.id === item.id && f.parentId && !activeAfter(f.parentId)) restored.parentId = null;
            return restored;
          }),
        );
        setFiles((prev) => prev.map((f) => (f.trashGroup === item.id ? clearTrash(f) : f)));
      } else if (item.kind === 'file') {
        setFiles((prev) =>
          prev.map((f) => {
            if (f.id !== item.id) return f;
            const restored = clearTrash(f);
            if (f.folderId && !activeAfter(f.folderId)) restored.folderId = null;
            return restored;
          }),
        );
      } else {
        setNotes((prev) =>
          prev.map((n) => {
            if (n.id !== item.id) return n;
            const restored = clearTrash(n);
            if (n.folderId && !activeAfter(n.folderId)) restored.folderId = null;
            return restored;
          }),
        );
      }
    },
    [setFolders, setFiles, setNotes],
  );

  const purgeGroups = useCallback(
    (groupIds) => {
      const set = new Set(groupIds.filter(Boolean));
      if (set.size === 0) return;
      const doomed = (x) => Boolean(x.deletedAt) && set.has(x.trashGroup);
      latest.current.files.filter(doomed).forEach((f) => deleteFileData(f.id));
      setFolders((prev) => prev.filter((f) => !doomed(f)));
      setFiles((prev) => prev.filter((f) => !doomed(f)));
      setNotes((prev) => prev.filter((n) => !doomed(n)));
    },
    [setFolders, setFiles, setNotes],
  );

  const purgeItem = useCallback((item) => purgeGroups([item.id]), [purgeGroups]);
  const emptyTrash = useCallback(() => purgeGroups(latest.current.folders.concat(latest.current.files, latest.current.notes).filter((x) => x.deletedAt).map((x) => x.trashGroup)), [purgeGroups]);

  // Автоочистка: всё, что лежит в корзине дольше TRASH_DAYS дней.
  useEffect(() => {
    const limit = TRASH_DAYS * 86400000;
    const { folders: f, files: x, notes: n } = latest.current;
    const expired = [...f, ...x, ...n].filter((i) => i.deletedAt && Date.now() - new Date(i.deletedAt).getTime() > limit).map((i) => i.trashGroup);
    purgeGroups([...new Set(expired)]);
  }, [purgeGroups]);

  return {
    folders: activeFolders,
    files: activeFiles,
    notes: activeNotes,
    trashItems,
    usedBytes,
    maxBytes,
    estimate,
    createFolder, renameFolder, deleteFolder,
    uploadFiles, renameFile, setFileTags, deleteFile, readFile, relabelFile, addBlobAsFile,
    createNote, updateNote, deleteNote,
    restoreItem, purgeItem, emptyTrash,
  };
}
