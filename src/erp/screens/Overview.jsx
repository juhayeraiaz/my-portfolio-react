import { useState } from 'react';
import { PageHead, Panel, Pill, Table } from '../components/ui';
import { useErp } from '../lib/context';
import { auditBlockers, dayFigures, itemsToOrder } from '../lib/engine';
import { isOverdue } from '../lib/problems';

export default function Overview() {
  const { db, t, n, money, percent, longDay, go } = useErp();
  const today = dayFigures(db);
  const blockers = auditBlockers(db);
  const overdue = db.problems.filter((problem) => isOverdue(problem)).length;
  const low = itemsToOrder(db).length;
  const urgentRooms = db.rooms.filter((room) => room.state === 'dirty').length;

  const attention = [
    { count: blockers.arrivals.length, text: 'guests still to arrive', screen: 'desk' },
    { count: blockers.departures.length, text: 'guests due to leave', screen: 'desk' },
    { count: urgentRooms, text: 'rooms need cleaning', screen: 'housekeeping' },
    { count: low, text: 'store items to order', screen: 'store' },
    { count: overdue, text: 'problems past their repair time', screen: 'problems' },
  ].filter((item) => item.count > 0);

  return (
    <>
      <PageHead title={t('Overview')} lead={longDay(db.businessDate)} />
      <dl className="k-stats">
        <div>
          <dt>{t('Rooms taken tonight')}</dt>
          <dd>{percent((today.roomsSold / today.roomsTotal) * 100)}</dd>
          <dd className="k-stats__sub">{t('{n} of {total}', { n: n(today.roomsSold), total: n(today.roomsTotal) })}</dd>
        </div>
        <div>
          <dt>{t('Average room rate')}</dt>
          <dd>{money(today.roomsSold ? Math.round(today.roomRevenue / today.roomsSold) : 0)}</dd>
          <dd className="k-stats__sub">{t('for rooms taken tonight')}</dd>
        </div>
        <div>
          <dt>{t('Revenue so far today')}</dt>
          <dd>{money(today.roomRevenue + today.foodRevenue + today.otherRevenue)}</dd>
          <dd className="k-stats__sub">{t('{amount} received', { amount: money(today.received) })}</dd>
        </div>
      </dl>

      <Panel title={t('Needs attention')}>
        <ul className="k-list k-list--grid" role="list">
          {attention.map((item) => (
            <li key={item.text}>
              <button type="button" className="k-list__main" onClick={() => go(item.screen)}>
                <strong className="k-roomno">{n(item.count)}</strong>
                <span>{t(item.text)}</span>
              </button>
            </li>
          ))}
        </ul>
        {attention.length === 0 && <Pill tone="good">{t('Nothing is waiting.')}</Pill>}
      </Panel>

      <Panel title={t('Revenue in the last 14 closed days')}>
        <RevenueChart days={db.audits.slice(-14)} />
      </Panel>
    </>
  );
}

const SERIES = [
  { key: 'roomRevenue', name: 'Rooms', color: 'var(--c1)' },
  { key: 'foodRevenue', name: 'Restaurant', color: 'var(--c2)' },
];

function RevenueChart({ days }) {
  const { t, n, money, day, longDay } = useErp();
  const [active, setActive] = useState(null);
  const top = Math.max(...days.map((item) => item.roomRevenue + item.foodRevenue));
  const step = Math.max(1, Math.ceil(top / 4 / 20000)) * 20000;
  const max = Math.ceil(top / step) * step;
  const ticks = Array.from({ length: max / step + 1 }, (_, index) => index * step);
  const shown = days[active] ?? days.at(-1);

  return (
    <>
      <div className="k-chart__info" aria-live="polite">
        <strong>{longDay(shown.date)}</strong>
        {SERIES.map((series) => (
          <span key={series.key}>
            <i style={{ background: series.color }} /> {t(series.name)} {money(shown[series.key])}
          </span>
        ))}
      </div>
      <div className="k-chart" onMouseLeave={() => setActive(null)}>
        <div className="k-chart__axis" aria-hidden="true">
          {ticks.map((tick) => (
            <span key={tick} style={{ bottom: `${(tick / max) * 100}%` }}>
              {t('{n}k', { n: n(tick / 1000) })}
            </span>
          ))}
        </div>
        <div className="k-chart__plot">
          {days.map((item, index) => (
            <button
              key={item.date}
              type="button"
              className={active === index ? 'is-active' : undefined}
              onMouseEnter={() => setActive(index)}
              onFocus={() => setActive(index)}
              aria-label={`${day(item.date)}: ${t('Rooms')} ${money(item.roomRevenue)}, ${t('Restaurant')} ${money(item.foodRevenue)}`}
            >
              <i style={{ height: `${(item.foodRevenue / max) * 100}%`, background: 'var(--c2)' }} />
              <i style={{ height: `${(item.roomRevenue / max) * 100}%`, background: 'var(--c1)' }} />
              <span aria-hidden="true">{day(item.date)}</span>
            </button>
          ))}
        </div>
      </div>
      <details className="k-details">
        <summary>{t('Show as a table')}</summary>
        <Table
          caption={t('Revenue in the last 14 closed days')}
          rows={days}
          rowKey={(row) => row.date}
          columns={[
            { label: t('Date'), render: (row) => day(row.date) },
            { label: t('Rooms'), end: true, render: (row) => money(row.roomRevenue) },
            { label: t('Restaurant'), end: true, render: (row) => money(row.foodRevenue) },
          ]}
        />
      </details>
    </>
  );
}
