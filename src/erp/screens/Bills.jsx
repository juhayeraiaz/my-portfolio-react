import { useState } from 'react';
import { LuPrinter } from 'react-icons/lu';
import { Dialog, Empty, Field, PageHead, Panel, Pill, PrintForm, Table } from '../components/ui';
import { EXTRA_CHARGES, PAYMENT_METHODS } from '../data/catalog';
import { useErp, useOpenRecord } from '../lib/context';
import { folioOf } from '../lib/engine';

export default function Bills() {
  const { db, t, day, money } = useErp();
  const [openId, open] = useOpenRecord();
  const rows = db.bookings
    .filter((item) => item.status === 'in-house')
    .map((item) => ({ ...item, folio: folioOf(db, item.id) }))
    .sort((a, b) => a.roomId.localeCompare(b.roomId));
  const selected = db.bookings.find((item) => item.id === openId);

  return (
    <>
      <PageHead title={t('Guest bills')} lead={t('Restaurant orders, extras and room nights arrive on the bill by themselves.')} />
      <Panel>
        {rows.length === 0 ? (
          <Empty>{t('No guests are staying now.')}</Empty>
        ) : (
          <Table
            caption={t('Guest bills')}
            rows={rows}
            columns={[
              { label: t('Room'), render: (row) => row.roomId },
              { label: t('Guest'), render: (row) => <button type="button" className="k-link" onClick={() => open(row.id)}>{row.guest}</button> },
              { label: t('Leaves'), render: (row) => day(row.checkOut) },
              { label: t('Charges'), end: true, render: (row) => money(row.folio.charged) },
              { label: t('Paid'), end: true, render: (row) => money(row.folio.paid) },
              { label: t('To pay'), end: true, render: (row) => <strong>{money(row.folio.balance)}</strong> },
            ]}
          />
        )}
      </Panel>
      {selected && (
        <Dialog title={t('Bill of {guest}', { guest: selected.guest })} onClose={() => open(null)} wide>
          <BillPanel key={selected.id} booking={selected} />
        </Dialog>
      )}
    </>
  );
}

export function BillPanel({ booking }) {
  const { db, t, day, money, run } = useErp();
  const [printing, setPrinting] = useState(false);
  const { charges, payments, charged, paid, balance } = folioOf(db, booking.id);
  const open = booking.status === 'in-house';
  const owed = balance < 0;

  const addCharge = (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    if (run('charge.add', { bookingId: booking.id, label: values.get('label'), amount: values.get('amount') }, 'Charge added')) form.reset();
  };
  const addPayment = (event) => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    run(
      'payment.add',
      { bookingId: booking.id, method: values.get('method'), amount: values.get('amount'), refund: owed },
      owed ? 'Refund recorded' : 'Payment recorded',
    );
  };

  const lines = (
    <table className="k-bill">
      <tbody>
        {charges.map((line) => (
          <tr key={line.id}>
            <td>{day(line.date)}</td>
            <td>
              {t(line.label)}
              {line.ref ? ` ${line.ref}` : ''}
            </td>
            <td className="is-end">{money(line.amount)}</td>
          </tr>
        ))}
        {payments.map((line) => (
          <tr key={line.id} className="is-payment">
            <td>{day(line.date)}</td>
            <td>
              {t(line.amount < 0 ? 'Refund' : 'Payment')} ({t(line.method)})
            </td>
            <td className="is-end">{money(-line.amount)}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <td colSpan={2}>{owed ? t('Hotel owes the guest') : t('To pay')}</td>
          <td className="is-end">{money(Math.abs(balance))}</td>
        </tr>
      </tfoot>
    </table>
  );

  if (printing)
    return (
      <>
        <PrintForm title={t('Bill of {guest}', { guest: booking.guest })}>
          <p>
            {t('Room {room}', { room: booking.roomId })}, {day(booking.checkIn)} – {day(booking.checkOut)}
          </p>
          {lines}
          <p>{t('Charges {charged}, paid {paid}', { charged: money(charged), paid: money(paid) })}</p>
        </PrintForm>
        <button type="button" className="k-link" onClick={() => setPrinting(false)}>
          {t('Back to the bill')}
        </button>
      </>
    );

  return (
    <div className="k-billing">
      <div>
        {charges.length + payments.length === 0 ? <Empty>{t('Nothing on this bill yet. Room nights are added at the night audit.')}</Empty> : lines}
        <button type="button" className="k-btn" onClick={() => setPrinting(true)}>
          <LuPrinter aria-hidden="true" /> {t('Print bill')}
        </button>
      </div>
      {open && (
        <div>
          {balance === 0 && <Pill tone="good">{t('Paid')}</Pill>}
          {/* The key refills the amount whenever the balance changes. */}
          <form key={balance} className="k-form k-form--box" onSubmit={addPayment}>
            <Field label={owed ? t('Refund (৳)') : t('Payment (৳)')}>
              <input name="amount" type="number" min="1" inputMode="numeric" defaultValue={balance === 0 ? '' : Math.abs(balance)} />
            </Field>
            <Field label={t('Method')}>
              <select name="method">
                {PAYMENT_METHODS.map((method) => (
                  <option key={method} value={method}>
                    {t(method)}
                  </option>
                ))}
              </select>
            </Field>
            <div className="k-actions k-form__full">
              <button type="submit" className="k-btn k-btn--main">
                {owed ? t('Record refund') : t('Record payment')}
              </button>
            </div>
          </form>
          <form className="k-form k-form--box" onSubmit={addCharge}>
            <Field label={t('Extra charge')}>
              <select name="label">
                {[...EXTRA_CHARGES, 'Room night'].map((item) => (
                  <option key={item} value={item}>
                    {t(item)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t('Amount (৳)')} hint={t('Room night uses the booked rate.')}>
              <input name="amount" type="number" min="1" inputMode="numeric" />
            </Field>
            <div className="k-actions k-form__full">
              <button type="submit" className="k-btn">
                {t('Add charge')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
