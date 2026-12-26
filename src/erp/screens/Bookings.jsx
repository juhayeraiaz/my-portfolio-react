import { useState } from 'react';
import { LuGlobe, LuPlus } from 'react-icons/lu';
import { toast } from '../../lib/toast';
import { CustomFields, Dialog, Empty, Field, PageHead, Panel, Pill, Table } from '../components/ui';
import { BookingDialog } from './FrontDesk';
import { BOOKING_STATES, ROOM_TYPES, SOURCES } from '../data/catalog';
import { useErp, useOpenRecord } from '../lib/context';
import { addDays, nightsBetween } from '../lib/dates';
import { roomsLeft } from '../lib/engine';
import { receiveChannelBooking } from '../lib/store';

const typeName = (id) => ROOM_TYPES.find((type) => type.id === id).name;

export default function Bookings() {
  const { db, t, n, day, weekday, online } = useErp();
  const [openId, open] = useOpenRecord();
  const [draft, setDraft] = useState(null);
  const [filter, setFilter] = useState('booked');
  const nights = Array.from({ length: 14 }, (_, index) => addDays(db.businessDate, index));
  const rows = db.bookings.filter((item) => filter === 'all' || item.status === filter).sort((a, b) => a.checkIn.localeCompare(b.checkIn));
  const selected = db.bookings.find((item) => item.id === openId);

  const testChannel = () => {
    const result = receiveChannelBooking();
    if (!result.ok) toast(t('The hotel is full, so the channel cannot sell a room.'), { tone: 'info' });
    else if (online)
      toast(t('{source}: {guest} booked a {type} room for {date}', { source: result.source, guest: result.guest, type: typeName(result.type), date: day(result.checkIn) }));
    else toast(t('A booking reached the hotel server. You will see it after you reconnect.'), { tone: 'info', duration: 5000 });
  };

  return (
    <>
      <PageHead title={t('Bookings')}>
        <button type="button" className="k-btn k-btn--main" onClick={() => setDraft({ type: 'standard', checkIn: db.businessDate })}>
          <LuPlus aria-hidden="true" /> {t('New booking')}
        </button>
      </PageHead>

      <Panel title={t('Rooms left each night')} note={t('Press a night to start a booking from it.')}>
        <div className="k-scroll">
          <table className="k-nights">
            <thead>
              <tr>
                <th scope="col">{t('Room type')}</th>
                {nights.map((night) => (
                  <th key={night} scope="col">
                    <span>{weekday(night)}</span>
                    {day(night)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ROOM_TYPES.map((type) => (
                <tr key={type.id}>
                  <th scope="row">{t(type.name)}</th>
                  {nights.map((night) => {
                    const left = Math.max(0, roomsLeft(db, type.id, night));
                    return (
                      <td key={night}>
                        <button
                          type="button"
                          className={left === 0 ? 'is-full' : left <= 2 ? 'is-low' : undefined}
                          disabled={left === 0}
                          aria-label={t('{type}, {date}: {n} rooms left', { type: type.name, date: day(night), n: left })}
                          onClick={() => setDraft({ type: type.id, checkIn: night })}
                        >
                          {left === 0 ? t('Full') : n(left)}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel
        title={t('All bookings')}
        actions={
          <select className="k-select" value={filter} onChange={(event) => setFilter(event.target.value)} aria-label={t('Show')}>
            {Object.entries(BOOKING_STATES).map(([id, state]) => (
              <option key={id} value={id}>
                {t(state.name)}
              </option>
            ))}
            <option value="all">{t('All')}</option>
          </select>
        }
      >
        {rows.length === 0 ? (
          <Empty>{t('No bookings here.')}</Empty>
        ) : (
          <Table
            caption={t('All bookings')}
            rows={rows}
            columns={[
              { label: t('Guest'), render: (row) => <button type="button" className="k-link" onClick={() => open(row.id)}>{row.guest}</button> },
              { label: t('Check-in'), render: (row) => day(row.checkIn) },
              { label: t('Nights'), end: true, render: (row) => n(nightsBetween(row.checkIn, row.checkOut)) },
              { label: t('Room'), render: (row) => row.roomId ?? t(typeName(row.type)) },
              { label: t('Booked through'), render: (row) => t(row.source) },
              { label: t('Status'), render: (row) => <Pill tone={BOOKING_STATES[row.status].tone}>{t(BOOKING_STATES[row.status].name)}</Pill> },
            ]}
          />
        )}
      </Panel>

      <Panel title={t('Online booking channels')} note={t('Reservations from Booking.com and Agoda arrive here without retyping. The connection is simulated in this demo.')}>
        <button type="button" className="k-btn" onClick={testChannel}>
          <LuGlobe aria-hidden="true" /> {t('Receive a test booking')}
        </button>
      </Panel>

      {draft && <NewBooking initial={draft} onClose={() => setDraft(null)} />}
      {selected && <BookingDialog key={selected.id} booking={selected} onClose={() => open(null)} />}
    </>
  );
}

export function NewBooking({ initial = {}, onClose }) {
  const { db, t, n, money, run } = useErp();
  const [stay, setStay] = useState(() => {
    const checkIn = initial.checkIn ?? db.businessDate;
    return { type: initial.type ?? 'standard', checkIn, checkOut: addDays(checkIn, 1) };
  });
  const nights = nightsBetween(stay.checkIn, stay.checkOut);
  const { rate } = ROOM_TYPES.find((type) => type.id === stay.type);
  const change = (key) => (event) => {
    const { value } = event.target;
    setStay((current) => {
      const next = { ...current, [key]: value };
      if (key === 'checkIn' && value && next.checkOut <= value) next.checkOut = addDays(value, 1);
      return next;
    });
  };

  const save = (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const custom = Object.fromEntries(
      db.fields.filter((field) => field.entity === 'booking' && form.get(field.id)).map((field) => [field.id, form.get(field.id)]),
    );
    const payload = { ...stay, guest: form.get('guest'), phone: form.get('phone'), source: form.get('source'), adults: form.get('adults'), custom };
    if (run('booking.create', payload, 'Booking saved')) onClose();
  };

  return (
    <Dialog title={t('New booking')} onClose={onClose}>
      <form className="k-form" onSubmit={save}>
        <Field label={t('Guest name')}>
          <input name="guest" autoComplete="off" maxLength={80} data-first />
        </Field>
        <Field label={t('Phone')}>
          <input name="phone" type="tel" autoComplete="off" maxLength={30} />
        </Field>
        <Field label={t('Check-in')}>
          <input type="date" required min={db.businessDate} value={stay.checkIn} onChange={change('checkIn')} />
        </Field>
        <Field label={t('Check-out')}>
          <input type="date" required min={stay.checkIn ? addDays(stay.checkIn, 1) : undefined} value={stay.checkOut} onChange={change('checkOut')} />
        </Field>
        <Field label={t('Room type')}>
          <select value={stay.type} onChange={change('type')}>
            {ROOM_TYPES.map((type) => (
              <option key={type.id} value={type.id}>
                {t(type.name)} ({money(type.rate)})
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('Guests')}>
          <input name="adults" type="number" min="1" max="6" defaultValue="1" />
        </Field>
        <Field label={t('Booked through')}>
          <select name="source" defaultValue="Walk-in">
            {SOURCES.map((source) => (
              <option key={source} value={source}>
                {t(source)}
              </option>
            ))}
          </select>
        </Field>
        <CustomFields entity="booking" />
        <div className="k-actions k-form__full">
          <button type="submit" className="k-btn k-btn--main">
            {t('Save booking')}
          </button>
          {nights > 0 && (
            <span className="k-total">
              {t('{n} nights, {amount}', { n: n(nights), amount: money(nights * rate) })}
            </span>
          )}
        </div>
      </form>
    </Dialog>
  );
}
