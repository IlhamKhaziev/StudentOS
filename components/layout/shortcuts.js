// Единое описание горячих клавиш: по нему работает обработчик и строится шпаргалка.
export const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
const MOD = IS_MAC ? '⌘' : 'Ctrl';
const ALT = IS_MAC ? '⌥' : 'Alt';

// Переходы: последовательность «G, затем буква» и Alt + цифра.
export const GO_ROUTES = [
  { id: 'dashboard', path: '/', letter: 'd', digit: '1' },
  { id: 'study', path: '/study', letter: 's', digit: '2' },
  { id: 'files', path: '/files', letter: 'f', digit: '3' },
  { id: 'finance', path: '/finance', letter: 'm', digit: '4' },
  { id: 'career', path: '/career', letter: 'c', digit: '5' },
];

// «N» — создать новый элемент в текущем разделе (на дашборде — новая задача).
export const NEW_TARGETS = {
  '/': { path: '/study', tabKey: 'studentos-study-tab', tab: 'kanban' },
  '/study': { path: '/study', tabKey: 'studentos-study-tab', tab: 'kanban' },
  '/files': { path: '/files', tabKey: 'studentos-files-tab', tab: 'notes' },
  '/finance': { path: '/finance', tabKey: 'studentos-finance-tab', tab: 'overview' },
  '/career': { path: '/career', tabKey: 'studentos-career-tab', tab: 'applications' },
};

export const SHORTCUT_GROUPS = [
  {
    id: 'general',
    items: [
      { id: 'search', combos: [[MOD, 'K']] },
      { id: 'help', combos: [['?'], [MOD, '/']] },
      { id: 'theme', combos: [['T']] },
      { id: 'backup', combos: [['B']] },
      { id: 'close', combos: [['Esc']] },
    ],
  },
  { id: 'navigation', items: GO_ROUTES.map((r) => ({ id: r.id, combos: [['G', r.letter.toUpperCase()], [ALT, r.digit]] })) },
  { id: 'actions', items: [{ id: 'new', combos: [['N']] }] },
];
