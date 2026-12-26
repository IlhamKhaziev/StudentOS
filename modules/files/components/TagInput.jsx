import { useState } from 'react';
import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { normalizeTag } from '../filesUtils';

const MAX_TAGS = 10;

export default function TagInput({ tags, onChange, id, ariaLabel, max = MAX_TAGS, placeholder, removeKey = 'files.tags.remove' }) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState('');

  const add = (raw) => {
    const tag = normalizeTag(raw);
    setDraft('');
    if (!tag || tags.length >= max || tags.some((x) => x.toLowerCase() === tag.toLowerCase())) return;
    onChange([...tags, tag]);
  };

  return (
    <div className="flex min-h-[40px] flex-wrap items-center gap-1.5 rounded-xl border border-line bg-app px-2 py-1.5 focus-within:border-brand">
      {tags.map((tag) => (
        <span key={tag} className="inline-flex max-w-full items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 text-xs font-medium text-brand-ink">
          <span className="truncate">#{tag}</span>
          <button type="button" onClick={() => onChange(tags.filter((x) => x !== tag))} aria-label={t(removeKey, { tag })} className="shrink-0 rounded-full hover:text-red-500">
            <X size={12} aria-hidden="true" />
          </button>
        </span>
      ))}
      <input
        id={id}
        value={draft}
        maxLength={24}
        aria-label={ariaLabel}
        placeholder={tags.length === 0 ? (placeholder ?? t('files.tags.placeholder')) : ''}
        onChange={(e) => (/[,;]$/.test(e.target.value) ? add(e.target.value) : setDraft(e.target.value))}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            add(draft);
          } else if (e.key === 'Backspace' && !draft && tags.length) {
            onChange(tags.slice(0, -1));
          }
        }}
        onBlur={() => draft && add(draft)}
        className="min-w-[80px] flex-1 bg-transparent px-1 py-0.5 text-sm placeholder:text-muted/70 focus:outline-none focus-visible:ring-0"
      />
    </div>
  );
}
