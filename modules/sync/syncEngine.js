import { SYNC_KEYS, SYNC_META_KEY } from './syncKeys';
import { describe, mergeValues, planKey } from './syncMerge';

const MAX_DOC_BYTES = 950000; // лимит документа Firestore — 1 МиБ

/**
 * Движок синхронизации localStorage ↔ облако. Не зависит от Firebase и React:
 * всё внешнее передаётся параметрами, поэтому его легко тестировать.
 *
 * Статусы: syncing | saved | offline | error | choice
 */
export function createSyncEngine({ uid, transport, storage, subscribeLocal, isBusy, isOnline, onStatus, onConflict, onApplied, debounce = 800 }) {
  let remote = null; // подтверждённое сервером состояние облака
  let decided = false;
  let stopped = false;
  let errorCode = '';
  let timer = null;
  let unsubscribeRemote = null;
  let unsubscribeLocal = null;
  let lastSyncedAt = null;
  const inflight = new Map(); // key → отправляемое значение

  const read = (key) => storage.getItem(key);
  const remoteValue = (key) => (remote && Object.hasOwn(remote, key) ? remote[key] : null);

  const loadMeta = () => {
    try {
      const meta = JSON.parse(storage.getItem(SYNC_META_KEY));
      if (meta && typeof meta === 'object') return { uid: meta.uid || '', base: meta.base || {} };
    } catch {
      /* повреждённые метаданные — начинаем заново */
    }
    return { uid: '', base: {} };
  };
  let meta = loadMeta();
  const saveMeta = () => {
    try {
      storage.setItem(SYNC_META_KEY, JSON.stringify(meta));
    } catch {
      /* переполнено хранилище — синхронизация продолжится без «базы» */
    }
  };
  const remember = (key, value) => {
    meta.base[key] = describe(value);
    saveMeta();
  };

  function status() {
    if (stopped) return;
    let value = 'saved';
    if (errorCode) value = 'error';
    else if (!isOnline()) value = 'offline';
    else if (remote && !decided) value = 'choice';
    else if (!remote || inflight.size > 0 || timer) value = 'syncing';
    if (value === 'saved') lastSyncedAt = Date.now();
    onStatus({ status: value, errorCode, lastSyncedAt });
  }

  function schedule(delay = debounce) {
    if (stopped) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      reconcile();
    }, delay);
    status();
  }

  function push(key, value) {
    if (inflight.get(key) === value) return;
    if (new TextEncoder().encode(value).length > MAX_DOC_BYTES) {
      errorCode = 'tooLarge';
      return;
    }
    inflight.set(key, value);
    transport.write(key, value).then(
      () => {
        if (stopped || inflight.get(key) !== value) return;
        inflight.delete(key);
        remote = { ...remote, [key]: value };
        remember(key, value);
        status();
      },
      (error) => {
        if (stopped) return;
        inflight.delete(key);
        errorCode = error?.code === 'permission-denied' ? 'permission' : 'write';
        status();
      },
    );
  }

  function apply(changes) {
    const applied = [];
    changes.forEach(([key, value]) => {
      try {
        if (value === null) storage.removeItem(key);
        else storage.setItem(key, value);
        applied.push(key);
      } catch {
        errorCode = 'storage';
      }
    });
    if (applied.length) onApplied(applied);
    return applied;
  }

  function reconcile() {
    if (stopped || !decided || !remote) return;
    const pulls = [];
    const pushes = [];
    let deferred = false;
    const busy = isBusy();

    SYNC_KEYS.forEach((key) => {
      const local = read(key);
      const cloud = remoteValue(key);
      if (inflight.has(key)) {
        if (local !== null && local !== inflight.get(key)) pushes.push([key, local]);
        return;
      }
      const plan = planKey(local, cloud, meta.base[key]);
      if (plan.action === 'none') {
        if (local !== null && !meta.base[key]) remember(key, local);
        else if (local !== null && meta.base[key].h !== describe(local).h) remember(key, local);
        return;
      }
      // Пока пользователь печатает или редактирует в модалке, входящие изменения не применяем.
      if (busy && plan.value !== local) {
        deferred = true;
        return;
      }
      if (plan.value !== local) pulls.push([key, plan.value]);
      if (plan.value !== cloud) pushes.push([key, plan.value]);
      else if (plan.value === local) remember(key, plan.value);
    });

    // «Базу» запоминаем только после успешной записи: иначе старая локальная копия перетёрла бы облако.
    if (pulls.length) {
      apply(pulls).forEach((key) => {
        const value = read(key);
        if (value !== null && value === remoteValue(key)) remember(key, value);
      });
    }
    pushes.forEach(([key, value]) => push(key, value));
    if (deferred) schedule(1500);
    else status();
  }

  function decide() {
    if (meta.uid === uid) {
      decided = true;
      return;
    }
    const localKeys = SYNC_KEYS.filter((k) => read(k) !== null);
    const cloudKeys = SYNC_KEYS.filter((k) => remoteValue(k) !== null);
    const identical = SYNC_KEYS.every((k) => read(k) === remoteValue(k));
    // Спрашиваем, только если есть что потерять: на устройстве есть данные, а облако другое или чужое устройство.
    const needsChoice = localKeys.length > 0 && !identical && (cloudKeys.length > 0 || Boolean(meta.uid));
    if (needsChoice) {
      onConflict({ cloudEmpty: cloudKeys.length === 0, otherOwner: Boolean(meta.uid) });
      return;
    }
    meta = { uid, base: {} };
    saveMeta();
    decided = true;
  }

  return {
    start() {
      unsubscribeLocal = subscribeLocal((key) => {
        if (decided && SYNC_KEYS.includes(key)) schedule();
      });
      unsubscribeRemote = transport.subscribe(
        (data) => {
          remote = data;
          if (errorCode === 'read') errorCode = '';
          if (!decided) decide();
          if (decided) schedule(0);
          else status();
        },
        (error) => {
          errorCode = error?.code === 'permission-denied' ? 'permission' : 'read';
          status();
        },
      );
      status();
    },

    // choice: 'cloud' | 'local' | 'merge'
    resolve(choice) {
      if (decided || !remote) return;
      const changes = [];
      const base = {};
      SYNC_KEYS.forEach((key) => {
        const local = read(key);
        const cloud = remoteValue(key);
        if (choice === 'cloud') {
          if (local !== cloud) changes.push([key, cloud]);
          if (cloud !== null) base[key] = describe(cloud);
        } else if (choice === 'local') {
          // «База» = облако: локальная версия считается изменённой и уедет наверх.
          if (cloud !== null && local !== null) base[key] = describe(cloud);
        } else if (local !== null && cloud !== null && local !== cloud) {
          changes.push([key, mergeValues(local, cloud, null, 'remote')]);
          base[key] = describe(cloud);
        }
      });
      decided = true;
      const applied = apply(changes);
      changes.forEach(([key]) => { if (!applied.includes(key)) delete base[key]; });
      meta = { uid, base };
      saveMeta();
      schedule(0);
    },

    syncNow() {
      errorCode = '';
      clearTimeout(timer);
      timer = null;
      reconcile();
      status();
    },

    refreshStatus: () => {
      if (isOnline() && decided) schedule(0);
      else status();
    },

    // Дождаться отправки всех изменений (перед удалением данных с устройства).
    async flush(timeout = 6000) {
      if (!decided || !remote) return false;
      clearTimeout(timer);
      timer = null;
      reconcile();
      const until = Date.now() + timeout;
      while (inflight.size > 0 && Date.now() < until) await new Promise((r) => setTimeout(r, 100));
      return !errorCode && inflight.size === 0 && SYNC_KEYS.every((k) => read(k) === null || read(k) === remoteValue(k));
    },

    stop() {
      stopped = true;
      clearTimeout(timer);
      unsubscribeRemote?.();
      unsubscribeLocal?.();
    },
  };
}
