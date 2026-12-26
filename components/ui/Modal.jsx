import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

// Универсальное модальное окно: Esc, клик по фону, блокировка прокрутки, возврат фокуса.
export default function Modal({ title, onClose, onSubmit, footer, children, maxWidth = 'max-w-lg', autoFocus = true, dismissible = true, syncSafe = false }) {
  const { t } = useTranslation();
  const titleId = useId();
  const dialogRef = useRef(null);
  const Wrapper = onSubmit ? 'form' : 'div';

  useEffect(() => {
    const previouslyFocused = document.activeElement;
    if (autoFocus) dialogRef.current?.querySelector('input:not([type=hidden]), select, textarea')?.focus();
    else dialogRef.current?.focus();
    const onKey = (e) => e.key === 'Escape' && dismissible && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
      previouslyFocused?.focus?.();
    };
    // onClose у несъёмных окон может меняться на каждом рендере — эффект зависит только от закрываемых.
  }, [dismissible ? onClose : null]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center animate-backdrop bg-stone-950/55 p-0 sm:items-center sm:p-4"
      onMouseDown={(e) => dismissible && e.target === e.currentTarget && onClose()}
    >
      <Wrapper
        ref={dialogRef}
        onSubmit={onSubmit}
        noValidate={Boolean(onSubmit)}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        data-sync-safe={syncSafe ? '' : undefined}
        className={`surface-overlay flex max-h-[92dvh] w-full ${maxWidth} animate-sheet-up flex-col rounded-t-2xl sm:animate-pop-in sm:rounded-2xl`}
      >
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
          <h2 id={titleId} className="min-w-0 break-words text-lg font-semibold">{title}</h2>
          {dismissible && (
            <button
              type="button"
              onClick={onClose}
              aria-label={t('study.common.close')}
              className="shrink-0 rounded-lg p-1.5 text-muted hover:bg-subtle hover:text-ink"
            >
              <X size={20} aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-4">{footer}</div>}
      </Wrapper>
    </div>
  );
}
