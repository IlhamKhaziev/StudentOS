import { useState } from 'react';
import { CalendarClock, CheckCircle2, Pencil, PiggyBank, Plus, Target, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Modal from '../../../components/ui/Modal';
import { daysUntil, formatShortDate, todayISO } from '../../../utils/date';
import { uid } from '../../../utils/id';
import { parseNum } from '../../../utils/number';
import { goalProgress, round2 } from '../financeUtils';
import { incomePerMonth, savingPlan } from '../recurring';
import { fieldClass, labelClass } from './TransactionModal';

function GoalModal({ goal, onSave, onDelete, onClose }) {
  const { t } = useTranslation();
  const isEdit = Boolean(goal);
  const [form, setForm] = useState(() => ({
    name: goal?.name ?? '',
    target: goal ? String(goal.target) : '',
    saved: goal ? String(goal.saved) : '0',
    deadline: goal?.deadline ?? '',
    pace: goal?.pace ? String(goal.pace) : '',
  }));
  const [errors, setErrors] = useState({});
  const [confirmDelete, setConfirmDelete] = useState(false);
  const update = (patch) => setForm((f) => ({ ...f, ...patch }));

  const submit = (e) => {
    e.preventDefault();
    const target = parseNum(form.target);
    const saved = parseNum(form.saved) ?? 0;
    const next = { name: !form.name.trim(), target: target === null || target <= 0, saved: saved < 0 };
    setErrors(next);
    if (next.name || next.target || next.saved) return;
    onSave({
      ...(goal || {}),
      id: goal?.id ?? uid(),
      name: form.name.trim(),
      target: round2(target),
      saved: round2(saved),
      deadline: form.deadline,
      pace: Math.max(0, parseNum(form.pace) ?? 0),
      createdAt: goal?.createdAt ?? new Date().toISOString(),
    });
  };

  return (
    <Modal
      title={isEdit ? t('finance.goals.editTitle') : t('finance.goals.createTitle')}
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <div>
            {isEdit &&
              (confirmDelete ? (
                <button type="button" onClick={() => onDelete(goal.id)} className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3 py-2 text-sm font-medium text-white hover:bg-red-700">
                  <Trash2 size={16} aria-hidden="true" />{t('finance.common.confirmDelete')}
                </button>
              ) : (
                <button type="button" onClick={() => setConfirmDelete(true)} className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10">
                  <Trash2 size={16} aria-hidden="true" />{t('finance.common.delete')}
                </button>
              ))}
          </div>
          <div className="ml-auto flex gap-2">
            <button type="button" onClick={onClose} className="rounded-xl border border-line px-4 py-2 text-sm font-medium text-muted hover:text-ink">{t('study.common.cancel')}</button>
            <button type="submit" className="rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white hover:opacity-90 dark:text-stone-900">{t('study.common.save')}</button>
          </div>
        </>
      }
    >
      <div>
        <label htmlFor="goal-name" className={labelClass}>{t('finance.goals.name')}</label>
        <input id="goal-name" value={form.name} maxLength={80} onChange={(e) => update({ name: e.target.value })} placeholder={t('finance.goals.namePlaceholder')} aria-invalid={errors.name} className={`${fieldClass} ${errors.name ? 'border-red-500' : ''}`} />
        {errors.name && <p className="mt-1 text-xs text-red-500">{t('finance.goals.nameError')}</p>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="goal-target" className={labelClass}>{t('finance.goals.target')}</label>
          <input id="goal-target" type="number" inputMode="decimal" min="0" step="any" value={form.target} onChange={(e) => update({ target: e.target.value })} aria-invalid={errors.target} className={`${fieldClass} tabular-nums ${errors.target ? 'border-red-500' : ''}`} />
          {errors.target && <p className="mt-1 text-xs text-red-500">{t('finance.txModal.amountError')}</p>}
        </div>
        <div>
          <label htmlFor="goal-saved" className={labelClass}>{t('finance.goals.saved')}</label>
          <input id="goal-saved" type="number" inputMode="decimal" min="0" step="any" value={form.saved} onChange={(e) => update({ saved: e.target.value })} aria-invalid={errors.saved} className={`${fieldClass} tabular-nums ${errors.saved ? 'border-red-500' : ''}`} />
        </div>
      </div>
      <div>
        <label htmlFor="goal-deadline" className={labelClass}>{t('finance.goals.deadline')}</label>
        <input id="goal-deadline" type="date" value={form.deadline} onChange={(e) => update({ deadline: e.target.value })} className={fieldClass} />
      </div>
      <div>
        <label htmlFor="goal-pace" className={labelClass}>{t('finance.goals.pace')}</label>
        <input id="goal-pace" type="number" inputMode="decimal" min="0" step="any" value={form.pace} onChange={(e) => update({ pace: e.target.value })} className={`${fieldClass} tabular-nums`} />
      </div>
    </Modal>
  );
}

function ContributeModal({ goal, money, onSubmit, onClose }) {
  const { t } = useTranslation();
  const [amount, setAmount] = useState('');
  const [createExpense, setCreateExpense] = useState(true);
  const [error, setError] = useState(false);

  const submit = (e) => {
    e.preventDefault();
    const value = parseNum(amount);
    if (value === null || value <= 0 || value > 1e12) {
      setError(true);
      return;
    }
    onSubmit(goal, round2(value), createExpense);
  };

  return (
    <Modal
      title={t('finance.goals.contributeTitle', { name: goal.name })}
      onClose={onClose}
      onSubmit={submit}
      maxWidth="max-w-md"
      footer={
        <div className="ml-auto flex gap-2">
          <button type="button" onClick={onClose} className="rounded-xl border border-line px-4 py-2 text-sm font-medium text-muted hover:text-ink">{t('study.common.cancel')}</button>
          <button type="submit" className="rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white hover:opacity-90 dark:text-stone-900">{t('finance.goals.contribute')}</button>
        </div>
      }
    >
      <p className="text-sm text-muted">{t('finance.goals.contributeInfo', { saved: money(goal.saved), target: money(goal.target) })}</p>
      <div>
        <label htmlFor="contrib-amount" className={labelClass}>{t('finance.txModal.amount')}</label>
        <input
          id="contrib-amount"
          type="number"
          inputMode="decimal"
          min="0"
          step="any"
          value={amount}
          onChange={(e) => {
            setAmount(e.target.value);
            if (error) setError(false);
          }}
          aria-invalid={error}
          className={`${fieldClass} text-lg font-semibold tabular-nums ${error ? 'border-red-500' : ''}`}
        />
        {error && <p className="mt-1 text-xs text-red-500">{t('finance.txModal.amountError')}</p>}
      </div>
      <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-subtle p-3 text-sm">
        <input type="checkbox" checked={createExpense} onChange={(e) => setCreateExpense(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 rounded accent-brand" />
        <span className="min-w-0">
          <span className="block font-medium">{t('finance.goals.createExpense')}</span>
          <span className="block text-xs text-muted">{t('finance.goals.createExpenseHint')}</span>
        </span>
      </label>
    </Modal>
  );
}

export default function GoalsTab({ goals, setGoals, setTransactions, incomes, money }) {
  const { t } = useTranslation();
  const [modal, setModal] = useState(null); // { type: 'edit' | 'contribute', goal }

  const saveGoal = (goal) => {
    setGoals((prev) => (prev.some((x) => x.id === goal.id) ? prev.map((x) => (x.id === goal.id ? goal : x)) : [...prev, goal]));
    setModal(null);
  };
  const deleteGoal = (id) => {
    setGoals((prev) => prev.filter((x) => x.id !== id));
    setModal(null);
  };
  const contribute = (goal, amount, createExpense) => {
    setGoals((prev) => prev.map((x) => (x.id === goal.id ? { ...x, saved: round2(x.saved + amount) } : x)));
    if (createExpense) {
      setTransactions((prev) => [
        ...prev,
        {
          id: uid(),
          type: 'expense',
          category: 'savings',
          amount,
          date: todayISO(),
          note: t('finance.goals.contributionNote', { name: goal.name }),
          goalId: goal.id,
        },
      ]);
    }
    setModal(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button type="button" onClick={() => setModal({ type: 'edit', goal: null })} className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-medium text-white hover:opacity-90 dark:text-stone-900">
          <Plus size={18} className="shrink-0" aria-hidden="true" />
          <span className="min-w-0 truncate">{t('finance.goals.add')}</span>
        </button>
      </div>

      {goals.length === 0 ? (
        <div className="card flex flex-col items-center gap-2 px-4 py-12 text-center">
          <PiggyBank size={32} className="text-muted" aria-hidden="true" />
          <p className="text-sm text-muted">{t('finance.goals.empty')}</p>
        </div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {goals.map((goal) => {
            const { pct, remaining, reached } = goalProgress(goal);
            const left = goal.deadline ? daysUntil(goal.deadline) : null;
            const plan = savingPlan(goal);
            const income = incomePerMonth(incomes);
            return (
              <li key={goal.id} className="card flex flex-col p-5">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
                    {reached ? <CheckCircle2 size={20} aria-hidden="true" /> : <Target size={20} aria-hidden="true" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="break-words font-semibold leading-snug">{goal.name}</h3>
                    {reached && <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">{t('finance.goals.reached')}</p>}
                  </div>
                  <button type="button" onClick={() => setModal({ type: 'edit', goal })} aria-label={t('study.common.edit')} title={t('study.common.edit')} className="shrink-0 rounded-lg p-1.5 text-muted hover:bg-subtle hover:text-ink">
                    <Pencil size={15} aria-hidden="true" />
                  </button>
                </div>

                <div className="mt-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="break-words text-lg font-bold tabular-nums">{money(goal.saved)}</span>
                    <span className="shrink-0 text-xs tabular-nums text-muted">{Math.floor(pct)}%</span>
                  </div>
                  <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-subtle" role="progressbar" aria-valuenow={Math.floor(pct)} aria-valuemin={0} aria-valuemax={100} aria-label={goal.name}>
                    <div className={`h-full rounded-full transition-all ${reached ? 'bg-emerald-500' : 'bg-brand'}`} style={{ width: `${pct}%` }} />
                  </div>
                  <p className="mt-1.5 break-words text-xs text-muted">
                    {t('finance.goals.ofTarget', { target: money(goal.target) })}
                    {!reached && ` · ${t('finance.goals.remaining', { value: money(remaining) })}`}
                  </p>
                </div>

                <div className="mt-3 space-y-1 text-xs text-muted">
                  {goal.deadline && (
                    <p className={`flex items-center gap-1.5 ${left !== null && left < 0 && !reached ? 'text-red-600 dark:text-red-400' : ''}`}>
                      <CalendarClock size={13} className="shrink-0" aria-hidden="true" />
                      <span className="min-w-0 break-words">
                        {formatShortDate(goal.deadline)}
                        {!reached && left !== null && ` · ${left < 0 ? t('finance.goals.overdue') : t('finance.goals.daysLeft', { value: left })}`}
                      </span>
                    </p>
                  )}
                  {plan.perWeek !== undefined && (
                    <div className="mt-2 grid grid-cols-2 gap-2" data-testid="goal-plan">
                      {[['perWeek', plan.perWeek], ['perMonthShort', plan.perMonth]].map(([k, v]) => (
                        <div key={k} className="rounded-lg bg-subtle px-2 py-1.5">
                          <p>{t(`finance.goals.${k}`)}</p>
                          <p className="text-sm font-semibold tabular-nums text-ink">{money(v)}</p>
                        </div>
                      ))}
                    </div>
                  )}
                  {plan.perMonth !== undefined && income > 0 && <p>{t('finance.goals.shareOfIncome', { value: Math.round((plan.perMonth / income) * 100) })}</p>}
                  {plan.reachDate && (
                    <p className={plan.late ? 'text-red-600 dark:text-red-400' : ''} data-testid="goal-pace-result">
                      {t(plan.late ? 'finance.goals.paceLate' : 'finance.goals.paceOk', { pace: money(goal.pace), date: `${formatShortDate(plan.reachDate)} ${plan.reachDate.slice(0, 4)}` })}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setModal({ type: 'contribute', goal })}
                  className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-brand px-3 py-2 text-sm font-medium text-brand transition hover:bg-brand-soft"
                >
                  <Plus size={16} className="shrink-0" aria-hidden="true" />
                  <span className="min-w-0 truncate">{t('finance.goals.contribute')}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {modal?.type === 'edit' && <GoalModal key={modal.goal?.id ?? 'new'} goal={modal.goal} onSave={saveGoal} onDelete={deleteGoal} onClose={() => setModal(null)} />}
      {modal?.type === 'contribute' && <ContributeModal goal={modal.goal} money={money} onSubmit={contribute} onClose={() => setModal(null)} />}
    </div>
  );
}
