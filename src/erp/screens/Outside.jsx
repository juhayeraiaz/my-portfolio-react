import { LuShieldCheck } from 'react-icons/lu';
import { PageHead, Panel, Table } from '../components/ui';
import { TASKS } from '../data/catalog';
import { TASK_SURVEY } from '../data/research';
import { useErp } from '../lib/context';
import { outsideByTask } from '../lib/outside';

export default function Outside() {
  const { db, t, n, percent, go } = useErp();
  const rows = outsideByTask(db);

  return (
    <>
      <PageHead title={t('Work outside the ERP')} lead={t('Where paper, Excel and WhatsApp are still used, by task and never by person.')} />

      <div className="k-notice">
        <LuShieldCheck aria-hidden="true" />
        <div>
          <h2>{t('What is recorded')}</h2>
          <p>{t('For work inside the ERP: a count per task. For work outside: the task, the reason and the date. No name, role or device is stored, so nobody can be judged from this page.')}</p>
        </div>
      </div>

      <Panel title={t('Share of each task done outside')} note={t('Demo data. Highest share first.')}>
        <ul className="k-bars" role="list">
          {rows.map((row) => (
            <li key={row.id} title={t('{outside} outside, {inside} in the ERP', { outside: n(row.outside), inside: n(row.inside) })}>
              <span className="k-bars__name">{t(row.name)}</span>
              <span className="k-bars__track">
                <i style={{ width: `${row.share}%` }} />
              </span>
              <span className="k-bars__value">{percent(row.share)}</span>
              {row.reason && <span className="k-bars__note">{t(row.reason)}</span>}
            </li>
          ))}
        </ul>
        <div className="k-actions">
          <button type="button" className="k-btn" onClick={() => go('fields')}>
            {t('Add a missing field')}
          </button>
        </div>
      </Panel>

      <Panel
        title={t('Next to the survey')}
        note={t('The survey asked where a task is usually done. This page counts entries. The two measure different things, so do not read the gap as an improvement. A pilot would ask the survey question again.')}
      >
        <Table
          caption={t('Next to the survey')}
          rows={TASKS}
          columns={[
            { label: t('Task'), render: (task) => t(task.name) },
            { label: t('Entries in the ERP'), end: true, render: (task) => n(rows.find((row) => row.id === task.id).inside) },
            { label: t('Reported outside'), end: true, render: (task) => n(rows.find((row) => row.id === task.id).outside) },
            { label: t('Survey: at least partly outside'), end: true, render: (task) => percent(TASK_SURVEY[task.id].share) },
          ]}
        />
      </Panel>
    </>
  );
}
