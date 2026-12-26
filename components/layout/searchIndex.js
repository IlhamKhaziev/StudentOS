import { formatMoney } from '../../modules/finance/financeUtils';
import { formatShortDate } from '../../utils/date';
import { plainSnippet } from '../../modules/files/markdownUtils';
import { folderPath } from '../../modules/files/filesUtils';

// Порядок групп в результатах и типы записей внутри них.
export const GROUP_ORDER = ['study', 'files', 'finance', 'career'];
export const PER_TYPE_LIMIT = 5;

// Индекс для глобального поиска: плоский список записей всех модулей.
export function buildSearchIndex(snap, t, lang) {
  const money = (amount) => formatMoney(amount, snap.finance.currency, lang, { sign: true });
  const entries = [];

  snap.tasks.forEach((x) => entries.push({
    id: `task-${x.id}`, group: 'study', type: 'task', title: x.title, subtitle: [x.subject, x.deadline && formatShortDate(x.deadline)].filter(Boolean).join(' · '),
    text: `${x.title} ${x.description} ${x.subject}`, route: '/study', tab: ['studentos-study-tab', 'kanban'],
  }));
  snap.notes.forEach((x) => entries.push({
    id: `note-${x.id}`, group: 'files', type: 'note', title: x.title || t('files.notes.untitled'), subtitle: plainSnippet(x.body, 70),
    text: `${x.title} ${x.body} ${x.tags.join(' ')}`, route: '/files', tab: ['studentos-files-tab', 'notes'],
  }));
  snap.files.forEach((x) => entries.push({
    id: `file-${x.id}`, group: 'files', type: 'file', title: x.name, subtitle: folderPath(snap.folders, x.folderId).map((f) => f.name).join(' / '),
    text: `${x.name} ${x.tags.join(' ')}`, route: '/files', tab: ['studentos-files-tab', 'files'],
  }));
  snap.transactions.forEach((x) => {
    const category = t(`finance.categories.${x.category}`, { defaultValue: '' });
    entries.push({
      id: `tx-${x.id}`, group: 'finance', type: 'transaction', title: x.note || category || t('search.types.transaction'),
      subtitle: `${formatShortDate(x.date)} · ${money(x.type === 'expense' ? -x.amount : x.amount)}`,
      text: `${x.note} ${category} ${x.amount}`, route: '/finance', tab: ['studentos-finance-tab', 'overview'],
    });
  });
  snap.goals.forEach((x) => entries.push({
    id: `goal-${x.id}`, group: 'finance', type: 'goal', title: x.name, subtitle: `${money(x.saved)} / ${money(x.target).replace(/^\+/, '')}`,
    text: x.name, route: '/finance', tab: ['studentos-finance-tab', 'goals'],
  }));
  snap.subscriptions.forEach((x) => entries.push({
    id: `sub-${x.id}`, group: 'finance', type: 'subscription', title: x.name, subtitle: `${money(x.amount).replace(/^\+/, '')} · ${formatShortDate(x.nextDate)}`,
    text: x.name, route: '/finance', tab: ['studentos-finance-tab', 'subscriptions'],
  }));
  snap.applications.forEach((x) => entries.push({
    id: `app-${x.id}`, group: 'career', type: 'application', title: `${x.position} — ${x.company}`, subtitle: t(`career.statuses.${x.status}`),
    text: `${x.position} ${x.company} ${x.notes} ${x.salary}`, route: '/career', tab: ['studentos-career-tab', 'applications'],
  }));
  return entries;
}

// Регистронезависимый поиск: все слова запроса должны встретиться; совпадение в заголовке выше в выдаче.
export function searchEntries(entries, query) {
  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];
  const scored = [];
  entries.forEach((e) => {
    const title = e.title.toLowerCase();
    const text = `${title} ${e.subtitle.toLowerCase()} ${e.text.toLowerCase()}`;
    if (!tokens.every((tok) => text.includes(tok))) return;
    let score = 0;
    if (title.startsWith(tokens[0])) score += 3;
    if (tokens.every((tok) => title.includes(tok))) score += 2;
    scored.push({ entry: e, score });
  });
  scored.sort((a, b) => b.score - a.score);
  const counts = {};
  const out = [];
  scored.forEach(({ entry }) => {
    counts[entry.type] = (counts[entry.type] || 0) + 1;
    if (counts[entry.type] <= PER_TYPE_LIMIT) out.push(entry);
  });
  // Группировка по модулям с сохранением порядка внутри группы.
  return GROUP_ORDER.flatMap((g) => out.filter((e) => e.group === g));
}
