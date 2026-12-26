import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import Modal from '../ui/Modal';
import { SHORTCUT_GROUPS } from './shortcuts';

export default function ShortcutsModal({ onClose }) {
  const { t } = useTranslation();
  return (
    <Modal title={t('shortcuts.title')} onClose={onClose}>
      <p className="text-sm text-muted">{t('shortcuts.hint')}</p>
      {SHORTCUT_GROUPS.map((group) => (
        <section key={group.id}>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">{t(`shortcuts.groups.${group.id}`)}</h3>
          <ul className="divide-y divide-line rounded-xl border border-line">
            {group.items.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                <span className="min-w-0 break-words">{group.id === 'navigation' ? t(`nav.${item.id}`) : t(`shortcuts.items.${item.id}`)}</span>
                <span className="flex shrink-0 flex-wrap items-center justify-end gap-1">
                  {item.combos.map((combo, i) => (
                    <Fragment key={combo.join('+')}>
                      {i > 0 && <span className="px-0.5 text-xs text-muted">/</span>}
                      {combo.map((key) => <kbd key={key} className="min-w-[1.6rem] rounded-md border border-line bg-subtle px-1.5 py-0.5 text-center text-[11px] font-semibold shadow-card">{key}</kbd>)}
                    </Fragment>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Modal>
  );
}
