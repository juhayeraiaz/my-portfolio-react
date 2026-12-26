import { useState } from 'react';
import { LuPlus } from 'react-icons/lu';
import { Dialog, Empty, Field, PageHead, Panel, Pill } from '../components/ui';
import { IMPACTS, PROBLEM_STATES } from '../data/catalog';
import { SCREENS } from '../data/roles';
import { useErp, useOpenRecord } from '../lib/context';
import { daysOpen, isOverdue, promisedDays } from '../lib/problems';

export default function Problems() {
  const { db, t, n, run } = useErp();
  const [from, open] = useOpenRecord();
  const [adding, setAdding] = useState(false);
  const waiting = db.problems.filter((problem) => problem.status !== 'fixed').sort((a, b) => a.at.localeCompare(b.at));
  const fixed = db.problems.filter((problem) => problem.status === 'fixed').sort((a, b) => b.fixedAt.localeCompare(a.fixedAt));
  const average = fixed.length ? fixed.reduce((sum, problem) => sum + daysOpen(problem), 0) / fixed.length : 0;
  const close = () => {
    setAdding(false);
    open(null);
  };

  const list = (problems) => (
    <ul className="k-list" role="list">
      {problems.map((problem) => {
        const state = PROBLEM_STATES[problem.status];
        const days = Math.floor(daysOpen(problem));
        return (
          <li key={problem.id}>
            <div className="k-list__main">
              <strong>{problem.text}</strong>
              <span>
                {t(SCREENS[problem.screen]?.name ?? 'Other')}, {t(IMPACTS.find((impact) => impact.id === problem.impact).name)}
              </span>
              <span className="k-pills">
                <Pill tone={state.tone}>{t(state.name)}</Pill>
                {isOverdue(problem) && <Pill tone="bad">{t('Overdue')}</Pill>}
                <span>
                  {problem.status === 'fixed'
                    ? days < 1 ? t('Fixed the same day') : t('Fixed in {n} days', { n: n(days) })
                    : t('Open {n} days, agreed limit {limit}', { n: n(days), limit: n(promisedDays(problem)) })}
                </span>
              </span>
            </div>
            {state.next && (
              <button type="button" className="k-btn" onClick={() => run('problem.advance', { problemId: problem.id, from: problem.status })}>
                {t(state.action)}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );

  return (
    <>
      <PageHead title={t('Problems')} lead={t('{n} open. Fixed problems took {days} days on average.', { n: n(waiting.length), days: n(Math.round(average * 10) / 10) })}>
        <button type="button" className="k-btn k-btn--main" onClick={() => setAdding(true)}>
          <LuPlus aria-hidden="true" /> {t('Report a problem')}
        </button>
      </PageHead>
      <Panel title={t('Open')}>{waiting.length ? list(waiting) : <Empty>{t('No open problems.')}</Empty>}</Panel>
      {fixed.length > 0 && <Panel title={t('Fixed')}>{list(fixed)}</Panel>}

      {(adding || from) && (
        <Dialog title={t('Report a problem')} onClose={close}>
          <form
            className="k-form"
            onSubmit={(event) => {
              event.preventDefault();
              const payload = Object.fromEntries(new FormData(event.currentTarget));
              if (run('problem.report', payload, 'Problem reported')) close();
            }}
          >
            <Field label={t('Where does it happen?')}>
              <select name="screen" defaultValue={SCREENS[from] ? from : 'desk'}>
                {Object.entries(SCREENS).map(([id, screen]) => (
                  <option key={id} value={id}>
                    {t(screen.name)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t('How bad is it?')}>
              <select name="impact" defaultValue="slows">
                {IMPACTS.map((impact) => (
                  <option key={impact.id} value={impact.id}>
                    {t(impact.name)}
                  </option>
                ))}
              </select>
            </Field>
            <div className="k-form__full">
              <Field label={t('What goes wrong?')}>
                <textarea name="text" rows={3} maxLength={300} data-first />
              </Field>
            </div>
            <div className="k-actions k-form__full">
              <button type="submit" className="k-btn k-btn--main">
                {t('Send report')}
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </>
  );
}
