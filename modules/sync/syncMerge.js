// Чистые функции трёхстороннего слияния: локальная версия, облачная и «база» — последнее синхронизированное состояние.

export function hashString(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return `${(h >>> 0).toString(36)}.${text.length}`;
}

function parse(text) {
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false };
  }
}

const entryId = (item) => {
  if (typeof item === 'string') return item;
  if (item && typeof item === 'object' && (typeof item.id === 'string' || typeof item.id === 'number')) return String(item.id);
  return null;
};

// Массив разбирается по id элементов, объект — по полям верхнего уровня.
function toEntries(value) {
  if (Array.isArray(value)) {
    const map = new Map();
    for (const item of value) {
      const id = entryId(item);
      if (id === null) return null;
      map.set(id, item);
    }
    return { type: 'array', map };
  }
  if (value && typeof value === 'object') return { type: 'object', map: new Map(Object.entries(value)) };
  return null;
}

// Что запоминаем как «базу» после успешной синхронизации.
export function describe(text) {
  const result = { h: hashString(text) };
  const parsed = parse(text);
  const entries = parsed.ok ? toEntries(parsed.value) : null;
  if (entries) result.e = Object.fromEntries([...entries.map].map(([id, v]) => [id, hashString(JSON.stringify(v))]));
  return result;
}

/**
 * Слияние расходящихся версий. Правка или удаление только с одной стороны применяются;
 * если один и тот же элемент изменён с обеих сторон — побеждает `prefer`.
 */
export function mergeValues(localText, remoteText, base, prefer = 'local') {
  const local = parse(localText);
  const remote = parse(remoteText);
  if (!local.ok) return remoteText;
  if (!remote.ok) return localText;
  const a = toEntries(local.value);
  const b = toEntries(remote.value);
  if (!a || !b || a.type !== b.type) return prefer === 'local' ? localText : remoteText;

  const known = base?.e || {};
  const same = (id, v) => Object.hasOwn(known, id) && known[id] === hashString(JSON.stringify(v));
  const out = [];
  const ids = new Set([...a.map.keys(), ...b.map.keys()]);
  for (const id of ids) {
    const inA = a.map.has(id);
    const inB = b.map.has(id);
    if (inA && inB) {
      const l = a.map.get(id);
      const r = b.map.get(id);
      if (same(id, l)) out.push([id, r]);
      else if (same(id, r)) out.push([id, l]);
      else out.push([id, prefer === 'local' ? l : r]);
    } else {
      const v = inA ? a.map.get(id) : b.map.get(id);
      if (!same(id, v)) out.push([id, v]); // не изменялся с «базы», а на другой стороне его нет — значит, удалён
    }
  }
  return JSON.stringify(a.type === 'array' ? out.map(([, v]) => v) : Object.fromEntries(out));
}

// Решение по одному ключу в обычном режиме. local/remote — строки или null.
export function planKey(local, remote, base) {
  if (local === remote) return { action: 'none' };
  if (remote === null) return { action: 'push', value: local };
  if (local === null) return { action: 'pull', value: remote };
  if (base?.h === hashString(local)) return { action: 'pull', value: remote };
  if (base?.h === hashString(remote)) return { action: 'push', value: local };
  return { action: 'merge', value: mergeValues(local, remote, base) };
}
