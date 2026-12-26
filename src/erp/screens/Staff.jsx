import { PageHead, Panel, Table } from '../components/ui';
import { ATTENDANCE_STATES } from '../data/catalog';
import { useErp } from '../lib/context';
import { payrollFor } from '../lib/engine';

export default function Staff() {
  const { db, t, n, money, longDay, run } = useErp();
  const today = db.attendance[db.businessDate] ?? {};
  const marked = db.staff.filter((person) => today[person.id]).length;
  const month = db.businessDate.slice(0, 7);
  const payroll = db.staff.map((person) => ({ ...person, ...payrollFor(db, person, month) }));

  return (
    <>
      <PageHead title={t('Attendance and payroll')} lead={longDay(db.businessDate)} />
      <Panel title={t('Attendance today')} note={t('{done} of {total} marked', { done: n(marked), total: n(db.staff.length) })}>
        <ul className="k-list" role="list">
          {db.staff.map((person) => (
            <li key={person.id}>
              <div className="k-list__main">
                <strong>{person.name}</strong>
                <span>{t(person.department)}</span>
              </div>
              <div className="k-choice" role="group" aria-label={person.name}>
                {ATTENDANCE_STATES.map((mark) => (
                  <button key={mark} type="button" aria-pressed={today[person.id] === mark} onClick={() => run('attendance.set', { staffId: person.id, mark })}>
                    {t(mark)}
                  </button>
                ))}
              </div>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel title={t('Payroll this month')} note={t('One thirtieth of the salary is taken off for each absent day. Leave is paid.')}>
        <Table
          caption={t('Payroll this month')}
          rows={payroll}
          columns={[
            { label: t('Name'), render: (row) => row.name },
            { label: t('Present'), end: true, render: (row) => n(row.present) },
            { label: t('Late'), end: true, render: (row) => n(row.late) },
            { label: t('Leave'), end: true, render: (row) => n(row.leave) },
            { label: t('Absent'), end: true, render: (row) => n(row.absent) },
            { label: t('Salary'), end: true, render: (row) => money(row.salary) },
            { label: t('Deduction'), end: true, render: (row) => money(row.deduction) },
            { label: t('To pay'), end: true, render: (row) => <strong>{money(row.net)}</strong> },
          ]}
        />
      </Panel>
    </>
  );
}
