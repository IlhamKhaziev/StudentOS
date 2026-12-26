import { useEffect, useRef } from 'react';
import { GO_ROUTES, NEW_TARGETS } from '../components/layout/shortcuts';
import { runCommand } from '../utils/commands';
import { setStorage } from '../utils/storage';

const SEQUENCE_MS = 1200;

const isTyping = (el) => Boolean(el) && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
const modalOpen = () => Boolean(document.querySelector('[role="dialog"][aria-modal="true"]'));
// Буква по физической клавише: сочетания работают и в русской/казахской раскладке.
const letterOf = (e) => (/^Key[A-Z]$/.test(e.code) ? e.code.slice(3).toLowerCase() : e.key.toLowerCase());

/**
 * Централизованный обработчик горячих клавиш.
 * Одиночные клавиши не срабатывают при вводе текста и при открытых модалках; Ctrl/Cmd/Alt-сочетания — всегда.
 * Escape обрабатывают сами модалки и поповеры.
 */
export function useGlobalShortcuts(actions) {
  const ref = useRef(actions);
  ref.current = actions;
  const goStarted = useRef(0);

  useEffect(() => {
    const onKey = (e) => {
      if (e.defaultPrevented || e.isComposing) return;
      const a = ref.current;
      const mod = e.ctrlKey || e.metaKey;

      if (mod && !e.altKey && letterOf(e) === 'k') {
        e.preventDefault();
        a.toggleSearch();
        return;
      }
      if (mod && !e.altKey && (e.code === 'Slash' || e.key === '/' || e.key === '?')) {
        e.preventDefault();
        a.toggleHelp();
        return;
      }
      if (e.altKey && !mod && /^Digit[1-5]$/.test(e.code)) {
        const route = GO_ROUTES.find((r) => r.digit === e.code.slice(5));
        if (route && !modalOpen()) { e.preventDefault(); a.go(route.path); }
        return;
      }
      if (mod || e.altKey || e.repeat || isTyping(e.target) || modalOpen()) return;

      const key = letterOf(e);
      if (Date.now() - goStarted.current < SEQUENCE_MS) {
        goStarted.current = 0;
        const route = GO_ROUTES.find((r) => r.letter === key);
        if (route) { e.preventDefault(); a.go(route.path); return; }
      }
      if (e.key === '?') { e.preventDefault(); a.toggleHelp(); return; }
      if (e.shiftKey) return;
      if (key === 'g') { goStarted.current = Date.now(); return; }
      if (key === 't') { e.preventDefault(); a.toggleTheme(); return; }
      if (key === 'b') { e.preventDefault(); a.openBackup(); return; }
      if (key === 'n') {
        const target = NEW_TARGETS[a.pathname];
        if (!target) return;
        e.preventDefault();
        setStorage(target.tabKey, JSON.stringify(target.tab));
        runCommand('new');
        a.go(target.path);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
