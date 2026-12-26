// Безопасная обёртка над localStorage (приватный режим / запрет доступа не ломают приложение).
const listeners = new Set();

export function getStorage(key, fallback = null) {
  try {
    const value = window.localStorage.getItem(key);
    return value === null ? fallback : value;
  } catch {
    return fallback;
  }
}

export function setStorage(key, value) {
  try {
    if (window.localStorage.getItem(key) === String(value)) return;
    window.localStorage.setItem(key, value);
  } catch {
    return;
  }
  listeners.forEach((listener) => listener(key));
}

// Изменения из этой вкладки (через setStorage) и из других вкладок (событие storage).
export function subscribeStorage(listener) {
  const onOtherTab = (event) => event.key && listener(event.key);
  listeners.add(listener);
  window.addEventListener('storage', onOtherTab);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onOtherTab);
  };
}

// Сигнал «данные заменены извне» (пришли из облака): экраны перечитывают localStorage.
export const DATA_EVENT = 'studentos:data';
export const emitDataChanged = () => window.dispatchEvent(new Event(DATA_EVENT));
