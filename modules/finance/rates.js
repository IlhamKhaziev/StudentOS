// Курсы валют. Всё хранится как «сколько единиц валюты за 1 USD».
import { addDaysISO } from '../../utils/date';

export const FX_CACHE_KEY = 'studentos-fx-cache'; // кэш устройства: не синхронизируется и не входит в бэкап
// Опорные значения только для расчётного режима (когда сеть недоступна и реального курса ещё не было).
const ANCHOR = { KZT: 500, EUR: 0.86 };

function hash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

const dayNumber = (iso) => Math.round(Date.parse(`${iso}T00:00:00Z`) / 86400000);

/** Расчётный (не рыночный) курс: зависит только от даты и каждый день другой. */
export function estimateRates(date, anchor = ANCHOR) {
  const n = dayNumber(date);
  const move = (code) => {
    const wave = Math.sin(n / 11 + (code === 'KZT' ? 0 : 2)) * 0.012;
    // Чётные и нечётные дни расходятся в разные стороны — соседние даты не совпадают.
    const step = (n % 2 === 0 ? 1 : -1) * (0.0015 + hash(`${code}:${date}`) * 0.003);
    return 1 + wave + step;
  };
  return {
    date,
    source: 'estimate',
    perUsd: { USD: 1, KZT: Math.round(anchor.KZT * move('KZT') * 100) / 100, EUR: Math.round(anchor.EUR * move('EUR') * 10000) / 10000 },
  };
}

const urls = (date) => [
  `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${date}/v1/currencies/usd.json`,
  `https://${date}.currency-api.pages.dev/v1/currencies/usd.json`,
];

export function parseApi(json) {
  const kzt = Number(json?.usd?.kzt);
  const eur = Number(json?.usd?.eur);
  if (!(kzt > 0) || !(eur > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(json.date)) return null;
  return { date: json.date, source: 'network', perUsd: { USD: 1, KZT: kzt, EUR: eur } };
}

async function fetchDay(date, fetcher) {
  for (const url of urls(date)) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6000);
      const response = await fetcher(url, { signal: controller.signal });
      clearTimeout(timer);
      if (response.ok) {
        const parsed = parseApi(await response.json());
        if (parsed) return parsed;
      }
    } catch {
      /* пробуем следующий адрес */
    }
  }
  return null;
}

/** Последний доступный реальный курс и курс за день до него (для дельты). null — сеть недоступна. */
export async function fetchRates(today, fetcher = fetch) {
  const current = (await fetchDay(today, fetcher)) || (await fetchDay('latest', fetcher));
  if (!current) return null;
  const from = new Date(`${current.date}T00:00:00`);
  const previous = (await fetchDay(addDaysISO(-1, from), fetcher)) || (await fetchDay(addDaysISO(-2, from), fetcher));
  return { current, previous };
}

export function sanitizeCache(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const net = (q) => q && q.source === 'network' && q.perUsd?.KZT > 0 && q.perUsd?.EUR > 0;
  return { fetchedOn: typeof source.fetchedOn === 'string' ? source.fetchedOn : '', current: net(source.current) ? source.current : null, previous: net(source.previous) ? source.previous : null };
}

/** Что показывать сегодня: реальный курс, если он свежий (≤ 1 дня), иначе расчётный. */
export function quoteFor(today, cache, live) {
  const { current, previous } = cache;
  if (live && current && dayNumber(today) - dayNumber(current.date) <= 1 && dayNumber(today) >= dayNumber(current.date)) {
    return { today: current, previous };
  }
  // Расчётный курс «колеблется» вокруг последнего известного реального.
  const anchor = current ? current.perUsd : ANCHOR;
  return { today: estimateRates(today, anchor), previous: estimateRates(addDaysISO(-1, new Date(`${today}T00:00:00`)), anchor) };
}

export function convert(amount, from, to, quote) {
  if (from === to) return amount;
  const a = quote.perUsd[from];
  const b = quote.perUsd[to];
  if (!a || !b) return amount;
  return (amount / a) * b;
}

