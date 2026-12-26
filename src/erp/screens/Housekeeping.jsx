import { LuCheck } from 'react-icons/lu';
import { CustomFieldsForm, Empty, PageHead, Pill } from '../components/ui';
import { ROOM_STATES, ROOM_TYPES } from '../data/catalog';
import { useErp, useOpenRecord } from '../lib/context';
import { guestInRoom, readyRooms } from '../lib/engine';

/** Rooms that are blocking an arrival first, then empty rooms, then rooms with a guest. */
function workOrder(db) {
  const missing = {};
  for (const { id } of ROOM_TYPES) {
    const arrivals = db.bookings.filter((item) => item.status === 'booked' && item.checkIn <= db.businessDate && item.type === id).length;
    missing[id] = arrivals - readyRooms(db, id).length;
  }
  return db.rooms
    .filter((room) => room.state !== 'ooo' && room.state !== 'inspected')
    .map((room) => {
      const guest = guestInRoom(db, room.id);
      const urgent = !guest && room.state !== 'clean' && missing[room.type] > 0;
      const rank = { cleaning: 0, dirty: urgent ? 1 : guest ? 3 : 2, clean: 4 }[room.state];
      return { ...room, guest, urgent, rank };
    })
    .sort((a, b) => a.rank - b.rank || a.id.localeCompare(b.id));
}

export default function Housekeeping() {
  const { db, t, n } = useErp();
  const [openId, open] = useOpenRecord();
  const work = workOrder(db);
  const todo = work.filter((room) => room.state !== 'clean');
  const toInspect = work.filter((room) => room.state === 'clean');
  const selected = db.rooms.find((room) => room.id === openId);

  if (selected) return <RoomWork key={selected.id} room={selected} onBack={() => open(null)} />;

  const list = (rooms) => (
    <ul className="k-list" role="list">
      {rooms.map((room) => (
        <li key={room.id}>
          <button type="button" className="k-list__main k-list__main--room" onClick={() => open(room.id)}>
            <strong className="k-roomno">{room.id}</strong>
            <span>{room.urgent ? t('Guest arriving today') : room.guest ? t('Guest is staying') : t('Empty')}</span>
            <Pill tone={room.urgent ? 'bad' : ROOM_STATES[room.state].tone}>{room.urgent ? t('Do first') : t(ROOM_STATES[room.state].name)}</Pill>
          </button>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="k-phone">
      <PageHead title={t('Housekeeping')} lead={t('{n} rooms to clean', { n: n(todo.length) })} />
      {todo.length === 0 ? <Empty>{t('Every room is clean. Well done.')}</Empty> : list(todo)}
      {toInspect.length > 0 && (
        <>
          <h2 className="k-sub">{t('Waiting for inspection')}</h2>
          {list(toInspect)}
        </>
      )}
    </div>
  );
}

function RoomWork({ room, onBack }) {
  const { db, t, n, label, run } = useErp();
  const done = db.checklist.filter((item) => room.checked.includes(item.id)).length;
  const finished = done === db.checklist.length;
  const state = ROOM_STATES[room.state];

  return (
    <div className="k-phone">
      <button type="button" className="k-link" onClick={onBack}>
        {t('All rooms')}
      </button>
      <PageHead title={t('Room {room}', { room: room.id })}>
        <Pill tone={state.tone}>{t(state.name)}</Pill>
      </PageHead>

      {room.state === 'dirty' && (
        <button type="button" className="k-btn k-btn--main k-btn--big" onClick={() => run('room.start', { roomId: room.id })}>
          {t('Start cleaning')}
        </button>
      )}

      {room.state === 'cleaning' && (
        <>
          <ul className="k-checks" role="list">
            {db.checklist.map((item) => (
              <li key={item.id}>
                <label>
                  <input
                    type="checkbox"
                    checked={room.checked.includes(item.id)}
                    onChange={(event) => run('room.check', { roomId: room.id, itemId: item.id, done: event.target.checked })}
                  />
                  {label(item)}
                </label>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="k-btn k-btn--main k-btn--big"
            disabled={!finished}
            onClick={() => run('room.finish', { roomId: room.id }, 'Room {room} is clean', { room: room.id }) && onBack()}
          >
            <LuCheck aria-hidden="true" /> {finished ? t('Room is clean') : t('{done} of {total} done', { done: n(done), total: n(db.checklist.length) })}
          </button>
        </>
      )}

      {room.state === 'clean' && (
        <div className="k-stack">
          <button type="button" className="k-btn k-btn--main k-btn--big" onClick={() => run('room.inspect', { roomId: room.id, passed: true }, 'Room inspected') && onBack()}>
            {t('Inspection passed')}
          </button>
          <button type="button" className="k-btn k-btn--big" onClick={() => run('room.inspect', { roomId: room.id, passed: false }, 'Room sent to housekeeping')}>
            {t('Clean again')}
          </button>
        </div>
      )}

      <h2 className="k-sub">{t('Details this hotel records')}</h2>
      <CustomFieldsForm entity="room" record={room} />
    </div>
  );
}
