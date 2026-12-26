import { useState } from 'react';
import { LuPlus, LuPrinter } from 'react-icons/lu';
import { CustomFieldsForm, Dialog, Empty, Field, PageHead, Panel, Pill, PrintForm } from '../components/ui';
import { BillPanel } from './Bills';
import { NewBooking } from './Bookings';
import { BOOKING_STATES, ROOM_TYPES } from '../data/catalog';
import { useErp, useOpenRecord } from '../lib/context';
import { nightsBetween } from '../lib/dates';
import { folioOf, readyRooms } from '../lib/engine';

const typeName = (id) => ROOM_TYPES.find((type) => type.id === id).name;

export default function FrontDesk() {
  const { db, t, n, day, longDay, money, run } = useErp();
  const [openId, open] = useOpenRecord();
  const [adding, setAdding] = useState(false);
  const today = db.businessDate;

  const arriving = db.bookings.filter((item) => item.status === 'booked' && item.checkIn <= today);
  const leaving = db.bookings.filter((item) => item.status === 'in-house' && item.checkOut <= today);
  const staying = db.bookings.filter((item) => item.status === 'in-house' && item.checkOut > today);
  const selected = db.bookings.find((item) => item.id === openId);

  const checkOut = (booking) => {
    if (folioOf(db, booking.id).balance !== 0) open(booking.id);
    else run('booking.checkOut', { bookingId: booking.id }, '{guest} checked out', { guest: booking.guest });
  };

  return (
    <>
      <PageHead title={t('Front desk')} lead={longDay(today)}>
        <button type="button" className="k-btn k-btn--main" onClick={() => setAdding(true)}>
          <LuPlus aria-hidden="true" /> {t('New booking')}
        </button>
      </PageHead>

      <div className="k-split">
        <Panel title={`${t('Arriving today')} (${n(arriving.length)})`}>
          {arriving.length === 0 && <Empty>{t('Everyone expected today is here.')}</Empty>}
          <ul className="k-list" role="list">
            {arriving.map((booking) => {
              const ready = readyRooms(db, booking.type).length;
              return (
                <li key={booking.id}>
                  <button type="button" className="k-list__main" onClick={() => open(booking.id)}>
                    <strong>{booking.guest}</strong>
                    <span>
                      {t('{type}, {n} nights, {source}', { type: typeName(booking.type), n: nightsBetween(booking.checkIn, booking.checkOut), source: booking.source })}
                    </span>
                    <Pill tone={ready ? 'good' : 'warn'}>{ready ? t('{n} rooms ready', { n: ready }) : t('No clean room yet')}</Pill>
                  </button>
                  <button type="button" className="k-btn" onClick={() => open(booking.id)}>
                    {t('Check in')}<span className="visually-hidden"> {booking.guest}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Panel>

        <Panel title={`${t('Leaving today')} (${n(leaving.length)})`}>
          {leaving.length === 0 && <Empty>{t('Nobody else is leaving today.')}</Empty>}
          <ul className="k-list" role="list">
            {leaving.map((booking) => {
              const { balance } = folioOf(db, booking.id);
              return (
                <li key={booking.id}>
                  <button type="button" className="k-list__main" onClick={() => open(booking.id)}>
                    <strong>{booking.guest}</strong>
                    <span>{t('Room {room}', { room: booking.roomId })}</span>
                    <Pill tone={balance > 0 ? 'warn' : 'good'}>{balance > 0 ? t('{amount} to pay', { amount: money(balance) }) : t('Paid')}</Pill>
                  </button>
                  <button type="button" className="k-btn" onClick={() => checkOut(booking)}>
                    {balance === 0 ? t('Check out') : t('Take payment')}<span className="visually-hidden"> {booking.guest}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Panel>
      </div>

      <Panel title={`${t('Staying')} (${n(staying.length)})`}>
        <ul className="k-list k-list--grid" role="list">
          {staying.map((booking) => (
            <li key={booking.id}>
              <button type="button" className="k-list__main" onClick={() => open(booking.id)}>
                <strong>{booking.guest}</strong>
                <span>{t('Room {room}, until {date}', { room: booking.roomId, date: day(booking.checkOut) })}</span>
              </button>
            </li>
          ))}
        </ul>
      </Panel>

      {adding && <NewBooking onClose={() => setAdding(false)} />}
      {selected && <BookingDialog key={selected.id} booking={selected} onClose={() => open(null)} />}
    </>
  );
}

/** Everything about one booking. What it offers depends on where the guest is in the stay. */
export function BookingDialog({ booking, onClose }) {
  const { db, t, day, n, run } = useErp();
  const [printing, setPrinting] = useState(false);
  const rooms = readyRooms(db, booking.type);
  const state = BOOKING_STATES[booking.status];

  if (printing)
    return (
      <Dialog title={t('Guest registration card')} onClose={() => setPrinting(false)} wide>
        <RegistrationCard booking={booking} />
      </Dialog>
    );

  const checkIn = (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    run(
      'booking.checkIn',
      { bookingId: booking.id, roomId: form.get('room'), idNumber: form.get('idNumber') },
      '{guest} is in room {room}',
      { guest: booking.guest, room: form.get('room') },
    );
  };

  return (
    <Dialog title={booking.guest} onClose={onClose} wide={booking.status !== 'booked'}>
      <p className="k-facts">
        <Pill tone={state.tone}>{t(state.name)}</Pill>
        <span>{t('Booking {no}', { no: String(booking.no) })}</span>
        <span>
          {day(booking.checkIn)} – {day(booking.checkOut)}
        </span>
        <span>{booking.roomId ? t('Room {room}', { room: booking.roomId }) : t(typeName(booking.type))}</span>
        <span>{t('{n} guests', { n: booking.adults })}</span>
        <span>{t(booking.source)}</span>
        {booking.phone && <span>{booking.phone}</span>}
      </p>

      {booking.status === 'booked' && booking.checkIn <= db.businessDate && (
        <form className="k-form k-form--box" onSubmit={checkIn}>
          {rooms.length === 0 && (
            <p className="k-form__full k-warn">{t('No {type} room is clean yet. Housekeeping sees this guest at the top of its list.', { type: typeName(booking.type) })}</p>
          )}
          <Field label={t('Room')} hint={t('Only clean, empty rooms are listed.')}>
            <select name="room" defaultValue={rooms[0]?.id ?? ''}>
              {rooms.length === 0 && <option value="">{t('No clean room yet')}</option>}
              {rooms.map((room) => (
                <option key={room.id} value={room.id}>
                  {room.id} ({t(room.state === 'inspected' ? 'Inspected' : 'Clean')})
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('NID or passport number')} hint={t('Demo: type anything, not a real number.')}>
            <input name="idNumber" autoComplete="off" maxLength={40} />
          </Field>
          <div className="k-actions k-form__full">
            <button type="submit" className="k-btn k-btn--main" disabled={rooms.length === 0}>
              {t('Check in')}
            </button>
          </div>
        </form>
      )}

      {booking.status === 'in-house' && <BillPanel booking={booking} />}

      {['booked', 'in-house'].includes(booking.status) && (
        <>
          <h3 className="k-sub">{t('Details this hotel records')}</h3>
          <CustomFieldsForm entity="booking" record={booking} />
        </>
      )}

      <div className="k-actions k-dialog__foot">
        {booking.status === 'in-house' && (
          <button
            type="button"
            className="k-btn k-btn--main"
            onClick={() => run('booking.checkOut', { bookingId: booking.id }, '{guest} checked out', { guest: booking.guest })}
          >
            {t('Check out')}
          </button>
        )}
        {booking.status === 'in-house' && (
          <button type="button" className="k-btn" onClick={() => run('booking.extend', { bookingId: booking.id }, 'One night added')}>
            {t('Stay {n} more night', { n: n(1) })}
          </button>
        )}
        {booking.idNumber && (
          <button type="button" className="k-btn" onClick={() => setPrinting(true)}>
            <LuPrinter aria-hidden="true" /> {t('Registration card')}
          </button>
        )}
        {booking.status === 'booked' && (
          <>
            {booking.checkIn <= db.businessDate && (
              <button type="button" className="k-btn" onClick={() => run('booking.cancel', { bookingId: booking.id, noShow: true }, 'Marked as no-show')}>
                {t('Did not come')}
              </button>
            )}
            <button type="button" className="k-btn k-btn--bad" onClick={() => run('booking.cancel', { bookingId: booking.id }, 'Booking cancelled')}>
              {t('Cancel booking')}
            </button>
          </>
        )}
      </div>
    </Dialog>
  );
}

function RegistrationCard({ booking }) {
  const { db, t, n, day, label } = useErp();
  const rows = [
    [t('Guest'), booking.guest],
    [t('Phone'), booking.phone],
    [t('NID or passport number'), booking.idNumber],
    [t('Room'), booking.roomId],
    [t('Check-in'), day(booking.checkIn)],
    [t('Check-out'), day(booking.checkOut)],
    [t('Guests'), n(booking.adults)],
    ...db.fields
      .filter((field) => field.entity === 'booking' && booking.custom[field.id])
      .map((field) => [label(field), { yes: t('Yes'), no: t('No') }[booking.custom[field.id]] ?? booking.custom[field.id]]),
  ];
  return (
    <PrintForm title={t('Guest registration card')}>
      <dl>
        {rows.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p className="k-paper__sign">{t('Guest signature')}</p>
    </PrintForm>
  );
}
