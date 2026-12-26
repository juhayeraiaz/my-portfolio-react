import { PageHead, Panel, Table } from '../components/ui';
import { TASKS } from '../data/catalog';
import { BARRIERS, FEATURES, TASK_SURVEY, THESIS } from '../data/research';
import { useErp, useShell } from '../lib/context';
import { setPreference } from '../lib/store';

const PARTS = [
  { key: 'erp', name: 'ERP only', color: 'var(--o1)' },
  { key: 'both', name: 'ERP plus paper, Excel or WhatsApp', color: 'var(--o2)' },
  { key: 'outside', name: 'Outside the ERP only', color: 'var(--o3)' },
];

export default function Research() {
  const { t, n, percent, go, lang } = useErp();
  const { openSearch, openHelp } = useShell();

  const tasks = TASKS.map((task) => {
    const survey = TASK_SURVEY[task.id];
    return { ...task, ...survey, known: survey.erp + survey.both + survey.outside };
  }).sort((a, b) => b.share - a.share);

  const tryIt = (feature) => {
    if (feature.action === 'search') openSearch();
    else if (feature.action === 'help') openHelp();
    else if (feature.action === 'language') setPreference({ lang: lang === 'bn' ? 'en' : 'bn' });
    else go(feature.screen);
  };

  return (
    <>
      <PageHead title={t('About the research')} lead={t('Khata is the prototype that the thesis proposes as future work. It answers problems that hotel staff reported.')} />

      <Panel title={t('What staff reported and what Khata does about it')} note={t('From Table 6.1 of the thesis. The last column is how a pilot would test the feature; no pilot has been run yet.')}>
        <Table
          stack
          caption={t('What staff reported and what Khata does about it')}
          rows={FEATURES}
          rowKey={(row) => row.feature}
          columns={[
            { label: t('Reported problem'), render: (row) => t(row.issue) },
            { label: t('Feature'), render: (row) => <><strong>{t(row.feature)}</strong><br />{t(row.built)}</> },
            { label: t('How to test it'), render: (row) => t(row.test) },
            { label: t('In this demo'), render: (row) => <button type="button" className="k-btn" onClick={() => tryIt(row)}>{t('Try it')}<span className="visually-hidden"> {t(row.feature)}</span></button> },
          ]}
        />
      </Panel>

      <Panel title={t('Where ten hotel tasks are done')} note={t('110 employees of five hotels in Bangladesh, share of those who knew the answer. Tasks with the most work outside the ERP come first.')}>
        <p className="k-legend">
          {PARTS.map((part) => (
            <span key={part.key}>
              <i style={{ background: part.color }} /> {t(part.name)}
            </span>
          ))}
        </p>
        <ul className="k-bars" role="list">
          {tasks.map((task) => (
            <li key={task.id}>
              <span className="k-bars__name">{t(task.name)}</span>
              <span className="k-bars__track k-bars__track--parts">
                {PARTS.map((part) => {
                  const text = `${t(part.name)}: ${n(task[part.key])} (${percent((task[part.key] / task.known) * 100)})`;
                  return <i key={part.key} style={{ width: `${(task[part.key] / task.known) * 100}%`, background: part.color }} title={text} />;
                })}
              </span>
              <span className="k-bars__value">{percent(task.share)}</span>
            </li>
          ))}
        </ul>
        <p className="k-note">{t('The figure on the right is the share done at least partly outside the ERP (Table 4.3).')}</p>
        <details className="k-details">
          <summary>{t('Show as a table')}</summary>
          <Table
            caption={t('Where ten hotel tasks are done')}
            rows={tasks}
            columns={[
              { label: t('Task'), render: (row) => t(row.name) },
              ...PARTS.map((part) => ({ label: t(part.name), end: true, render: (row) => n(row[part.key]) })),
            ]}
          />
        </details>
      </Panel>

      <Panel title={t('Problems with the current ERP systems')} note={t('109 employees, up to three answers each (Fig. 4.2).')}>
        <ul className="k-bars" role="list">
          {BARRIERS.map((barrier) => (
            <li key={barrier.name}>
              <span className="k-bars__name">{t(barrier.name)}</span>
              <span className="k-bars__track">
                <i style={{ width: `${barrier.share}%` }} />
              </span>
              <span className="k-bars__value">{percent(barrier.share)}</span>
            </li>
          ))}
        </ul>
      </Panel>

      <div className="k-split">
        <Panel title={t('What the models showed')}>
          <p>{t('We tested whether the reported barriers predict how much a person works outside the ERP. They do not: the best classifier, Random Forest, had a balanced accuracy of 0.487, which is chance level. That is why Khata has no prediction or score about staff, and why its features rest on what employees said and not on SHAP values.')}</p>
        </Panel>
        <Panel title={t('What this demo does not show')}>
          <p>{t('Five hotels chosen by access cannot speak for all hotels. The hotel, guests and figures in the demo are invented. Khata has not been tried by hotel staff, so it cannot claim to be better than an existing ERP before a pilot measures it.')}</p>
        </Panel>
      </div>

      <Panel title={t('The thesis')}>
        <p lang="en">
          <strong>{THESIS.title}</strong>
          <br />
          {THESIS.authors.join(', ')}. {THESIS.school}, {THESIS.date}.
          <br />
          Supervised by {THESIS.supervisor}.
        </p>
      </Panel>
    </>
  );
}
