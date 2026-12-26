import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { isFirebaseConfigured } from '../../services/firebase/config';
import { loadFirebase } from '../../services/firebase/client';
import { createSyncEngine } from '../sync/syncEngine';
import { SYNC_META_KEY } from '../sync/syncKeys';
import { listDataKeys } from '../backup/backupUtils';
import { deleteFileData } from '../../utils/idb';
import { emitDataChanged, getStorage, subscribeStorage } from '../../utils/storage';
import { readProfile, writeProfile } from './profile';

const AccountContext = createContext(null);
export const useAccount = () => useContext(AccountContext);

const IDLE_SYNC = { status: 'local', errorCode: '', lastSyncedAt: null };

const isBusy = () => {
  const el = document.activeElement;
  if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return true;
  return Boolean(document.querySelector('[role="dialog"][aria-modal="true"]:not([data-sync-safe])'));
};

// После загрузки папок из облака локальные файлы не должны «потеряться» в несуществующей папке.
function rescueOrphanFiles() {
  try {
    const folders = new Set(JSON.parse(getStorage('studentos-files-folders', '[]')).map((f) => f.id));
    const files = JSON.parse(getStorage('studentos-files-files', '[]'));
    if (!files.some((f) => f.folderId && !folders.has(f.folderId))) return;
    window.localStorage.setItem('studentos-files-files', JSON.stringify(files.map((f) => (f.folderId && !folders.has(f.folderId) ? { ...f, folderId: null } : f))));
  } catch {
    /* повреждённые данные обработает сам модуль */
  }
}

async function wipeDevice() {
  try {
    const files = JSON.parse(getStorage('studentos-files-files', '[]'));
    for (const file of files) await deleteFileData(file.id);
  } catch {
    /* список файлов повреждён */
  }
  [...listDataKeys(), SYNC_META_KEY, 'studentos-notifications-read', 'studentos-pomo-timer'].forEach((k) => window.localStorage.removeItem(k));
}

export function AccountProvider({ children, onOpenAccount, onRemoteData }) {
  const [authStatus, setAuthStatus] = useState(isFirebaseConfigured ? 'loading' : 'disabled');
  const [user, setUser] = useState(null);
  const [sync, setSync] = useState(IDLE_SYNC);
  const [conflict, setConflict] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const api = useRef(null);
  const engine = useRef(null);
  const remoteData = useRef(onRemoteData);
  remoteData.current = onRemoteData;

  // Подписка на состояние входа.
  useEffect(() => {
    if (!isFirebaseConfigured) return undefined;
    let cancelled = false;
    let unsubscribe = null;
    setAuthStatus('loading');
    loadFirebase()
      .then((firebase) => {
        if (cancelled) return;
        api.current = firebase;
        unsubscribe = firebase.onAuth(
          (next) => {
            const provider = next?.providerData?.[0]?.providerId === 'google.com' ? 'google' : 'password';
            setUser(next ? { uid: next.uid, email: next.email || '', displayName: next.displayName || '', provider } : null);
            setAuthStatus(next ? 'user' : 'guest');
          },
          () => setAuthStatus('error'),
        );
      })
      .catch(() => !cancelled && setAuthStatus('error'));
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [attempt]);

  // Движок синхронизации живёт, пока пользователь вошёл.
  const uid = user?.uid;
  useEffect(() => {
    if (!uid || !api.current) return undefined;
    const instance = createSyncEngine({
      uid,
      transport: api.current.transport(uid),
      storage: window.localStorage,
      subscribeLocal: subscribeStorage,
      isBusy,
      isOnline: () => navigator.onLine,
      onStatus: setSync,
      onConflict: setConflict,
      onApplied: (keys) => {
        if (keys.includes('studentos-files-folders')) rescueOrphanFiles();
        emitDataChanged();
        remoteData.current?.();
      },
    });
    engine.current = instance;
    instance.start();
    const onNetwork = () => instance.refreshStatus();
    window.addEventListener('online', onNetwork);
    window.addEventListener('offline', onNetwork);
    return () => {
      window.removeEventListener('online', onNetwork);
      window.removeEventListener('offline', onNetwork);
      instance.stop();
      engine.current = null;
      setSync(IDLE_SYNC);
      setConflict(null);
    };
  }, [uid]);

  // Имя из Google/регистрации подставляем, только когда облако уже загружено и имя не задано.
  useEffect(() => {
    if (sync.status !== 'saved' || !user?.displayName) return;
    const profile = readProfile();
    if (!profile.name) writeProfile({ ...profile, name: user.displayName });
  }, [sync.status, user?.displayName]);

  const resolveConflict = useCallback((choice) => {
    setConflict(null);
    engine.current?.resolve(choice);
  }, []);

  const signOut = useCallback(async ({ removeData = false } = {}) => {
    if (removeData && !(await engine.current?.flush())) return false;
    engine.current?.stop();
    await api.current.signOut();
    if (removeData) {
      await wipeDevice();
      window.location.reload();
    }
    return true;
  }, []);

  const value = useMemo(
    () => ({
      authStatus,
      user,
      sync,
      conflict,
      resolveConflict,
      signOut,
      openAccount: onOpenAccount,
      retry: () => setAttempt((n) => n + 1),
      syncNow: () => engine.current?.syncNow(),
      signInEmail: (email, password) => api.current.signInEmail(email, password),
      register: async (email, password, name) => {
        const created = await api.current.register(email, password, name);
        setUser((prev) => (prev && prev.uid === created.uid ? { ...prev, displayName: name } : prev));
      },
      resetPassword: (email) => api.current.resetPassword(email),
      signInGoogle: () => api.current.signInGoogle(),
    }),
    [authStatus, user, sync, conflict, resolveConflict, signOut, onOpenAccount],
  );

  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}
