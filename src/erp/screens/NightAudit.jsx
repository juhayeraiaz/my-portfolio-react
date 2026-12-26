import { PageHead, Panel, Pill, PrintForm, Table, Dialog } from '../components/ui';
import { useErp, useOpenRecord } from '../lib/context';
import { auditBlockers, dayFigures } from '../lib/engine';

export default function NightAudit() {
  const { db, t, n, money, day, longDay, percent, run, go, online } = useErp();
  const [openId, open] = useOpenRecord();
  const blockers = auditBlockers(db);
  const figures = dayFigures(db);
  const left = blockers.arrivals.length + blockers.departures.length + blockers.orders.length;
  const past = db.audits.find((item) => item.date === openId);

  const steps = [
    { items: blockers.arrivals, name: 'Guests who have not arrived', done: 'Every expected guest is here or marked.', screen: 'desk' },
    { items: blockers.departures, name: 'Guests who should have left', done: 'Everyone due out has checked out.', screen: 'desk' },
    { items: blockers.orders, name: 'Restaurant orders not settled', done: 'All orders are settled.', screen: 'restaurant' },
  ];

  return (
    <>
      <PageHead title={t('Night audit')} lead={longDay(db.businessDate)} />
      <Panel title={left ? t('{n} items to finish first', { n: n(left) }) : t('Ready to close')}>
        <ul className="k-list" role="list">
          {steps.map((step) => (
            <li key={step.name}>
              <div className="k-list__main">
                <strong>{t(step.name)}</strong>
                <span>{step.items.length ? step.items.map((item) => item.guest ?? `${t('Order {no}', { no: String(item.no) })}`).join(', ') : t(step.done)}</span>
                <Pill tone={step.items.length ? 'warn' : 'good'}>{step.items.length ? t('{n} open', { n: n(step.items.length) }) : t('Done')}</Pill>
              </div>
              {step.items.length > 0 && (
                <button type="button" className="k-btn" onClick={() => go(step.screen)}>
                  {step.screen === 'desk' ? t('Go to front desk') : t('Go to restaurant')}
                </button>
              )}
            </li>
          ))}
        </ul>
      </Panel>

      <Panel title={t('Figures of the day')}>
        <DayTable figures={figures} />
        <div className="k-actions">
          <button
            type="button"
            className="k-btn k-btn--main"
            disabled={left > 0 || !online}
            onClick={() => run('day.close', {}, 'The day is closed. Room nights are on the bills.')}
          >
            {t('Close {date}', { date: day(db.businessDate) })}
          </button>
          {!online && <span className="k-warn">{t('Closing the day needs a connection, so that every entry is included.')}</span>}
        </div>
      </Panel>

      <Panel title={t('Closed days')}>
        <Table
          caption={t('Closed days')}
          rows={[...db.audits].reverse().slice(0, 14)}
          rowKey={(row) => row.date}
          columns={[
            { label: t('Date'), render: (row) => <button type="button" className="k-link" onClick={() => open(row.date)}>{day(row.date)}</button> },
            { label: t('Occupancy'), end: true, render: (row) => percent((row.roomsSold / row.roomsTotal) * 100) },
            { label: t('Room revenue'), end: true, render: (row) => money(row.roomRevenue) },
            { label: t('Restaurant revenue'), end: true, render: (row) => money(row.foodRevenue) },
            { label: t('Total'), end: true, render: (row) => money(row.roomRevenue + row.foodRevenue + row.otherRevenue) },
          ]}
        />
      </Panel>

      {past && (
        <Dialog title={t('Daily revenue report')} onClose={() => open(null)} wide>
          <PrintForm title={`${t('Daily revenue report')}: ${longDay(past.date)}`}>
            <DayTable figures={past} />
            <p className="k-paper__sign">{t('Signature')}</p>
          </PrintForm>
        </Dialog>
      )}
    </>
  );
}

function DayTable({ figures }) {
  const { t, n, money, percent } = useErp();
  const rows = [
    [t('Rooms sold'), `${n(figures.roomsSold)} / ${n(figures.roomsTotal)} (${percent((figures.roomsSold / figures.roomsTotal) * 100)})`],
    [t('Room revenue'), money(figures.roomRevenue)],
    [t('Restaurant revenue'), money(figures.foodRevenue)],
    [t('Other revenue'), money(figures.otherRevenue)],
    [t('Total revenue'), money(figures.roomRevenue + figures.foodRevenue + figures.otherRevenue)],
    [t('Money received'), money(figures.received)],
  ];
  return (
    <table className="k-bill">
      <tbody>
        {rows.map(([name, value]) => (
          <tr key={name}>
            <th scope="row">{name}</th>
            <td className="is-end">{value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
