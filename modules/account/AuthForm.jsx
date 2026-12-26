import { useState } from 'react';
import { LogIn, UserPlus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAccount } from './AccountProvider';
import { authErrorKey } from './authErrors';
import { field, primary, secondary } from './ui';

export default function AuthForm() {
  const { t } = useTranslation();
  const { signInEmail, register, resetPassword, signInGoogle } = useAccount();
  const [mode, setMode] = useState('login'); // login | register
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const set = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const run = async (action) => {
    setBusy(true);
    setError('');
    setInfo('');
    try {
      await action();
    } catch (e) {
      setError(t(authErrorKey(e)));
    } finally {
      setBusy(false);
    }
  };

  const onSubmit = (event) => {
    event.preventDefault();
    const email = form.email.trim();
    if (!email || !form.password) return setError(t('account.errors.required'));
    return run(() => (mode === 'login' ? signInEmail(email, form.password) : register(email, form.password, form.name.trim().slice(0, 40))));
  };

  const onReset = () => {
    const email = form.email.trim();
    if (!email) return setError(t('account.errors.invalidEmail'));
    return run(async () => {
      await resetPassword(email);
      setInfo(t('account.resetSent'));
    });
  };

  return (
    <div>
      <div role="tablist" aria-label={t('account.authMode')} className="grid grid-cols-2 gap-1 rounded-xl bg-subtle p-1">
        {['login', 'register'].map((m) => (
          <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => { setMode(m); setError(''); setInfo(''); }}
            className={`rounded-lg px-2 py-2 text-sm font-medium ${mode === m ? 'bg-card text-ink shadow-sm' : 'text-muted hover:text-ink'}`}>
            {t(`account.${m}`)}
          </button>
        ))}
      </div>

      <form onSubmit={onSubmit} noValidate className="mt-3 space-y-3">
        {mode === 'register' && (
          <label className="block text-xs font-medium text-muted">{t('account.fields.name')}
            <input type="text" autoComplete="name" maxLength={40} value={form.name} onChange={set('name')} className={`${field} mt-1 text-ink`} />
          </label>
        )}
        <label className="block text-xs font-medium text-muted">{t('account.fields.email')}
          <input type="email" autoComplete="email" value={form.email} onChange={set('email')} className={`${field} mt-1 text-ink`} data-testid="auth-email" />
        </label>
        <label className="block text-xs font-medium text-muted">{t('account.fields.password')}
          <input type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={form.password} onChange={set('password')} className={`${field} mt-1 text-ink`} data-testid="auth-password" />
        </label>

        {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">{error}</p>}
        {info && <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">{info}</p>}

        <button type="submit" disabled={busy} className={`${primary} w-full`} data-testid="auth-submit">
          {mode === 'login' ? <LogIn size={16} aria-hidden="true" /> : <UserPlus size={16} aria-hidden="true" />}
          {t(mode === 'login' ? 'account.signIn' : 'account.createAccount')}
        </button>
        {mode === 'login' && <button type="button" onClick={onReset} disabled={busy} className="text-xs font-medium text-brand hover:underline">{t('account.forgot')}</button>}
      </form>

      <div className="my-3 flex items-center gap-3 text-xs text-muted"><span className="h-px flex-1 bg-line" />{t('account.or')}<span className="h-px flex-1 bg-line" /></div>
      <button type="button" onClick={() => run(signInGoogle)} disabled={busy} className={`${secondary} w-full`} data-testid="auth-google">
        <span className="font-bold text-brand" aria-hidden="true">G</span>{t('account.google')}
      </button>
    </div>
  );
}
