import { firebaseConfig } from './config';

let promise = null;

// SDK подгружается динамически: в локальном режиме он не скачивается.
export function loadFirebase() {
  if (!promise) {
    promise = create().catch((error) => {
      promise = null;
      throw error;
    });
  }
  return promise;
}

const POPUP_FALLBACK = new Set(['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment']);

async function create() {
  const [app, auth, db] = await Promise.all([import('firebase/app'), import('firebase/auth'), import('firebase/firestore')]);
  const instance = app.initializeApp(firebaseConfig);
  const authInstance = auth.getAuth(instance);
  const store = db.getFirestore(instance);

  return {
    onAuth: (next, error) => auth.onAuthStateChanged(authInstance, next, error),
    signInEmail: (email, password) => auth.signInWithEmailAndPassword(authInstance, email, password),
    async register(email, password, name) {
      const { user } = await auth.createUserWithEmailAndPassword(authInstance, email, password);
      if (name) await auth.updateProfile(user, { displayName: name });
      return user;
    },
    resetPassword: (email) => auth.sendPasswordResetEmail(authInstance, email),
    async signInGoogle() {
      const provider = new auth.GoogleAuthProvider();
      try {
        await auth.signInWithPopup(authInstance, provider);
      } catch (error) {
        if (!POPUP_FALLBACK.has(error?.code)) throw error;
        await auth.signInWithRedirect(authInstance, provider);
      }
    },
    signOut: () => auth.signOut(authInstance),

    // Транспорт для движка синхронизации: users/{uid}/data/{ключ} → { value: string, updatedAt }.
    transport(uid) {
      return {
        subscribe(onData, onError) {
          return db.onSnapshot(
            db.collection(store, 'users', uid, 'data'),
            { includeMetadataChanges: true },
            (snapshot) => {
              // Ждём подтверждённое сервером состояние: кэш и неподтверждённые записи не считаются «облаком».
              if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) return;
              const data = {};
              snapshot.forEach((item) => {
                const { value } = item.data();
                if (typeof value === 'string') data[item.id] = value;
              });
              onData(data);
            },
            onError,
          );
        },
        write: (key, value) => db.setDoc(db.doc(store, 'users', uid, 'data', key), { value, updatedAt: db.serverTimestamp() }),
      };
    },
  };
}
