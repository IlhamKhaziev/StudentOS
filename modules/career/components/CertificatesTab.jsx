import { useEffect, useMemo, useRef, useState } from 'react';
import { Award, Download, ExternalLink, FileUp, Paperclip, Pencil, Plus, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Modal from '../../../components/ui/Modal';
import { Field, TextInput, inputClass } from './FormParts';
import { LIMITS, MAX_CERT_BYTES, certBlobKey, safeUrl } from '../careerUtils';
import { deleteFileData, getFileData, putFileData } from '../../../utils/idb';
import { formatSize } from '../../files/filesUtils';
import { uid } from '../../../utils/id';
import { useCommand } from '../../../utils/commands';

// Только эти типы можно открыть во вкладке; всё остальное — только скачивание (никакого HTML/SVG из чужих файлов).
const OPEN_MIME = /^(application\/pdf|image\/(png|jpeg|gif|webp|avif|bmp))$/;
const guessMime = (file) => (OPEN_MIME.test(file.type) ? file.type : 'application/octet-stream');

async function readBlob(id, file) {
  const data = await getFileData(certBlobKey(id));
  if (!data) return null;
  const blob = data instanceof Blob ? data : new Blob([data]);
  return new Blob([blob], { type: file?.mime && OPEN_MIME.test(file.mime) ? file.mime : 'application/octet-stream' });
}

function saveBlob(blob, name) {
  const url = URL.createObjectURL(new Blob([blob], { type: 'application/octet-stream' }));
  const a = document.createElement('a');
  a.href = url; a.download = name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_') || 'file';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function CertificateModal({ cert, onSave, onClose }) {
  const { t, i18n } = useTranslation();
  const sz = (n) => formatSize(n, t, i18n.resolvedLanguage);
  const fileRef = useRef(null);
  const [form, setForm] = useState(() => ({
    title: cert?.title ?? '', issuer: cert?.issuer ?? '', date: cert?.date ?? '', number: cert?.number ?? '', link: cert?.link ?? '', description: cert?.description ?? '',
  }));
  const [file, setFile] = useState(null); // новый файл
  const [removeFile, setRemoveFile] = useState(false);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  const onPick = (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (f.size > MAX_CERT_BYTES) { setErrors((x) => ({ ...x, file: t('career.certs.errors.tooLarge', { limit: sz(MAX_CERT_BYTES) }) })); return; }
    setErrors((x) => ({ ...x, file: '' }));
    setFile(f); setRemoveFile(false);
  };

  const submit = async (e) => {
    e.preventDefault();
    const next = {};
    if (!form.title.trim()) next.title = t('career.certs.errors.titleRequired');
    if (form.link.trim() && !safeUrl(form.link)) next.link = t('career.errors.badUrl');
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    const id = cert?.id ?? uid();
    let meta = removeFile ? null : cert?.file ?? null;
    try {
      if (file) {
        await putFileData(certBlobKey(id), file);
        meta = { name: file.name, size: file.size, mime: guessMime(file), at: new Date().toISOString() };
      } else if (removeFile && cert?.file) {
        await deleteFileData(certBlobKey(id));
      }
    } catch (err) {
      setBusy(false);
      setErrors({ file: t('career.certs.errors.saveFailed') });
      return;
    }
    onSave({
      id, createdAt: cert?.createdAt ?? new Date().toISOString(), inResume: cert?.inResume ?? false,
      title: form.title.trim(), issuer: form.issuer.trim(), date: form.date.trim(), number: form.number.trim(),
      link: form.link.trim() ? safeUrl(form.link) : '', description: form.description.trim(), file: meta,
    });
  };

  const shown = file ? { name: file.name, size: file.size } : removeFile ? null : cert?.file;

  return (
    <Modal title={t(cert ? 'career.certs.editTitle' : 'career.certs.addTitle')} onClose={onClose} onSubmit={submit} dismissible={!busy}
      footer={(
        <div className="ml-auto flex gap-2">
          <button type="button" disabled={busy} onClick={onClose} className="rounded-xl px-4 py-2 text-sm font-medium text-muted hover:bg-subtle hover:text-ink">{t('study.common.cancel')}</button>
          <button type="submit" disabled={busy} data-testid="cert-save" className="rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-60 dark:text-stone-900">{busy ? t('career.certs.saving') : t('study.common.save')}</button>
        </div>
      )}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field id="cert-title" label={t('career.certs.title')} error={errors.title} className="sm:col-span-2"><TextInput id="cert-title" value={form.title} maxLength={LIMITS.medium} onChange={set('title')} /></Field>
        <Field id="cert-issuer" label={t('career.certs.issuer')}><TextInput id="cert-issuer" value={form.issuer} maxLength={LIMITS.medium} onChange={set('issuer')} /></Field>
        <Field id="cert-date" label={t('career.certs.date')}><TextInput id="cert-date" value={form.date} maxLength={20} onChange={set('date')} placeholder="2025" /></Field>
        <Field id="cert-number" label={t('career.certs.number')}><TextInput id="cert-number" value={form.number} maxLength={120} onChange={set('number')} /></Field>
        <Field id="cert-link" label={t('career.certs.link')} error={errors.link}><TextInput id="cert-link" value={form.link} maxLength={300} onChange={set('link')} placeholder="https://…" /></Field>
        <Field id="cert-desc" label={t('career.fields.description')} className="sm:col-span-2">
          <textarea id="cert-desc" rows={3} maxLength={LIMITS.long} value={form.description} onChange={(e) => set('description')(e.target.value)} className={`${inputClass} resize-y`} />
        </Field>
        <div className="sm:col-span-2">
          <span className="mb-1 block text-xs font-medium text-muted">{t('career.certs.file')}</span>
          <input ref={fileRef} type="file" className="sr-only" tabIndex={-1} onChange={onPick} data-testid="cert-file" aria-label={t('career.certs.file')} />
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-line p-3">
            <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-sm font-medium hover:bg-subtle"><FileUp size={16} aria-hidden="true" />{t(shown ? 'career.certs.replaceFile' : 'career.certs.attach')}</button>
            {shown && (
              <>
                <span className="inline-flex min-w-0 items-center gap-1.5 text-sm"><Paperclip size={14} className="shrink-0 text-muted" aria-hidden="true" /><span className="break-all">{shown.name}</span><span className="shrink-0 text-xs text-muted">{sz(shown.size)}</span></span>
                <button type="button" onClick={() => { setFile(null); setRemoveFile(true); }} className="text-xs font-medium text-red-600 hover:underline dark:text-red-400">{t('career.certs.removeFile')}</button>
              </>
            )}
          </div>
          <p className="mt-1 text-xs text-muted">{t('career.certs.fileHint', { limit: sz(MAX_CERT_BYTES) })}</p>
          {errors.file && <p role="alert" className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.file}</p>}
        </div>
      </div>
    </Modal>
  );
}

export default function CertificatesTab({ certificates, setCertificates, notify }) {
  const { t, i18n } = useTranslation();
  const sz = (n) => formatSize(n, t, i18n.resolvedLanguage);
  const [modal, setModal] = useState(null); // null | 'new' | cert
  const [confirmId, setConfirmId] = useState(null);
  useCommand('new', () => setModal('new'));

  const sorted = useMemo(() => [...certificates].sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.createdAt.localeCompare(a.createdAt)), [certificates]);
  useEffect(() => { if (confirmId) { const x = setTimeout(() => setConfirmId(null), 4000); return () => clearTimeout(x); } return undefined; }, [confirmId]);

  const save = (c) => {
    setCertificates((prev) => (prev.some((x) => x.id === c.id) ? prev.map((x) => (x.id === c.id ? c : x)) : [c, ...prev]));
    setModal(null);
  };
  const remove = async (c) => {
    if (c.file) await deleteFileData(certBlobKey(c.id));
    setCertificates((prev) => prev.filter((x) => x.id !== c.id));
    setConfirmId(null);
  };

  const withBlob = async (c, action) => {
    try {
      const blob = await readBlob(c.id, c.file);
      if (!blob) { notify(t('career.certs.otherDevice')); return; }
      action(blob);
    } catch {
      notify(t('career.certs.errors.readFailed'));
    }
  };
  const download = (c) => withBlob(c, (blob) => saveBlob(blob, c.file.name));
  const open = (c) => withBlob(c, (blob) => {
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank', 'noopener');
    setTimeout(() => URL.revokeObjectURL(url), 600_000);
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 flex-1 text-sm text-muted">{t('career.certs.hint')}</p>
        <button type="button" onClick={() => setModal('new')} data-testid="cert-add" className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white hover:opacity-90 dark:text-stone-900"><Plus size={16} aria-hidden="true" />{t('career.certs.add')}</button>
      </div>

      {sorted.length === 0 ? (
        <div className="card p-8 text-center text-sm text-muted">{t('career.certs.empty')}</div>
      ) : (
        <ul className="stagger grid gap-3 md:grid-cols-2 2xl:grid-cols-3" data-testid="cert-list">
          {sorted.map((c) => {
            const url = safeUrl(c.link);
            const canOpen = c.file && OPEN_MIME.test(c.file.mime);
            return (
              <li key={c.id} className="card flex min-w-0 flex-col gap-3 p-4">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-ink"><Award size={18} aria-hidden="true" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="break-words font-semibold leading-snug">{c.title}</p>
                    <p className="break-words text-sm text-muted">{[c.issuer, c.date].filter(Boolean).join(' · ')}</p>
                  </div>
                  <button type="button" onClick={() => setModal(c)} aria-label={t('career.apps.edit')} title={t('career.apps.edit')} className="shrink-0 rounded-lg p-1.5 text-muted hover:bg-subtle hover:text-ink"><Pencil size={16} aria-hidden="true" /></button>
                </div>
                {c.number && <p className="break-all text-xs text-muted">{t('career.certs.number')}: {c.number}</p>}
                {c.description && <p className="line-clamp-3 whitespace-pre-line break-words text-sm text-muted">{c.description}</p>}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs">
                  {url && <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-brand hover:underline"><ExternalLink size={13} aria-hidden="true" />{t('career.apps.openLink')}</a>}
                  {c.file && (
                    <>
                      <span className="inline-flex min-w-0 items-center gap-1 text-muted"><Paperclip size={13} aria-hidden="true" /><span className="break-all">{c.file.name}</span> ({sz(c.file.size)})</span>
                      <button type="button" onClick={() => download(c)} data-testid="cert-download" className="inline-flex items-center gap-1 font-medium text-brand hover:underline"><Download size={13} aria-hidden="true" />{t('career.certs.download')}</button>
                      {canOpen && <button type="button" onClick={() => open(c)} className="font-medium text-brand hover:underline">{t('career.certs.open')}</button>}
                    </>
                  )}
                </div>
                <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-3">
                  <span className={`text-xs ${c.inResume ? 'text-emerald-700 dark:text-emerald-300' : 'text-muted'}`}>{t(c.inResume ? 'career.certs.inResume' : 'career.certs.notInResume')}</span>
                  {confirmId === c.id
                    ? <button type="button" onClick={() => remove(c)} className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700">{t('career.apps.confirmDelete')}</button>
                    : <button type="button" onClick={() => setConfirmId(c.id)} aria-label={t('career.apps.delete')} title={t('career.apps.delete')} className="rounded-lg p-1.5 text-muted hover:bg-subtle hover:text-red-500"><Trash2 size={16} aria-hidden="true" /></button>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {modal && <CertificateModal cert={modal === 'new' ? null : modal} onSave={save} onClose={() => setModal(null)} />}
    </div>
  );
}
