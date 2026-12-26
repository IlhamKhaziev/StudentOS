// Принимает "7,5" и "7.5"; пустая строка или мусор → null.
export function parseNum(value) {
  if (value === '' || value === null || value === undefined) return null;
  const n = Number(String(value).replace(',', '.').trim());
  return Number.isFinite(n) ? n : null;
}
