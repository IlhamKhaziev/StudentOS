// Что уезжает в облако. Настройки интерфейса, вкладки и таймер остаются на устройстве.
// studentos-files-files не синхронизируется: содержимое файлов лежит в IndexedDB (Firebase Storage — следующий этап).
export const SYNC_KEYS = [
  'studentos-profile',
  'studentos-study-tasks', 'studentos-study-subjects', 'studentos-pomo-sessions', 'studentos-pomo-settings',
  'studentos-gpa-courses', 'studentos-gpa-mode', 'studentos-exam-calc',
  'studentos-finance-transactions', 'studentos-finance-goals', 'studentos-finance-subscriptions', 'studentos-finance-settings',
  'studentos-finance-payments', 'studentos-finance-incomes',
  'studentos-study-schedule', 'studentos-study-schedule-settings',
  'studentos-files-folders', 'studentos-files-notes',
  'studentos-career-resume', 'studentos-career-applications', 'studentos-career-certificates',
];

export const SYNC_META_KEY = 'studentos-sync-meta';
