import { CustomFieldsForm, Dialog, Field, PageHead, Panel, Pill } from '../components/ui';
import { ROOM_STATES, ROOM_TYPES } from '../data/catalog';
import { useErp, useOpenRecord } from '../lib/context';
import { guestInRoom, readyRooms } from '../lib/engine';

export default function Rooms() {
  const { db, t, n } = useErp();
  const [openId, open] = useOpenRecord();
  const floors = [...new Set(db.rooms.map((room) => room.floor))].sort((a, b) => b - a);
  const taken = db.rooms.filter((room) => guestInRoom(db, room.id)).length;
  const ready = db.rooms.filter((room) => ['clean', 'inspected'].includes(room.state) && !guestInRoom(db, room.id)).length;
  const selected = db.rooms.find((room) => room.id === openId);

  return (
    <>
      <PageHead title={t('Rooms')} lead={t('{taken} of {total} rooms taken, {ready} ready to give out', { taken: n(taken), total: n(db.rooms.length), ready: n(ready) })} />
      <div className="k-rack">
        {floors.map((floor) => (
          <section key={floor} aria-label={t('Floor {n}', { n: floor })}>
            <h2>{t('Floor {n}', { n: floor })}</h2>
            <ul role="list">
              {db.rooms
                .filter((room) => room.floor === floor)
                .map((room) => {
                  const guest = guestInRoom(db, room.id);
                  const state = ROOM_STATES[room.state];
                  return (
                    <li key={room.id}>
                      <button type="button" className={`k-key${guest ? ' is-taken' : ''}`} onClick={() => open(room.id)}>
                        <span className="k-key__no">{room.id}</span>
                        <span className="k-key__guest">{guest?.guest ?? t(room.state === 'ooo' ? 'Closed' : 'Free')}</span>
                        <Pill tone={state.tone}>{t(state.name)}</Pill>
                      </button>
                    </li>
                  );
                })}
            </ul>
          </section>
        ))}
      </div>
      {selected && <RoomDialog key={selected.id} room={selected} onClose={() => open(null)} />}
    </>
  );
}

function RoomDialog({ room, onClose }) {
  const { db, t, day, money, run, go } = useErp();
  const guest = guestInRoom(db, room.id);
  const type = ROOM_TYPES.find((item) => item.id === room.type);
  const others = readyRooms(db, room.type);
  const state = ROOM_STATES[room.state];

  const move = (event) => {
    event.preventDefault();
    const roomId = new FormData(event.currentTarget).get('room');
    if (run('booking.move', { bookingId: guest.id, roomId }, '{guest} is in room {room}', { guest: guest.guest, room: roomId })) onClose();
  };

  return (
    <Dialog title={t('Room {room}', { room: room.id })} onClose={onClose}>
      <p className="k-facts">
        <Pill tone={state.tone}>{t(state.name)}</Pill>
        <span>{t(type.name)}</span>
        <span>{t('{amount} per night', { amount: money(type.rate) })}</span>
      </p>
      {guest && (
        <Panel title={guest.guest}>
          <p className="k-note">{t('Stays until {date}', { date: day(guest.checkOut) })}</p>
          <form className="k-inline" onSubmit={move}>
            <Field label={t('Move to')}>
              <select name="room" disabled={!others.length}>
                {others.length === 0 && <option value="">{t('No clean room yet')}</option>}
                {others.map((item) => (
                  <option key={item.id}>{item.id}</option>
                ))}
              </select>
            </Field>
            <button type="submit" className="k-btn" disabled={!others.length}>
              {t('Move guest')}
            </button>
            <button type="button" className="k-btn" onClick={() => go('bills', guest.id)}>
              {t('Open bill')}
            </button>
          </form>
        </Panel>
      )}
      <h3 className="k-sub">{t('Details this hotel records')}</h3>
      <CustomFieldsForm entity="room" record={room} />
      {!guest && (
        <div className="k-actions k-dialog__foot">
          <button
            type="button"
            className="k-btn"
            onClick={() => run('room.outOfOrder', { roomId: room.id, out: room.state !== 'ooo' }, room.state === 'ooo' ? 'Room sent to housekeeping' : 'Room closed')}
          >
            {room.state === 'ooo' ? t('Put back in use') : t('Close this room for repair')}
          </button>
        </div>
      )}
    </Dialog>
  );
}
