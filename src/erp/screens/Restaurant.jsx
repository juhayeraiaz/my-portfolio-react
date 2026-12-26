import { useState } from 'react';
import { LuMinus, LuPlus } from 'react-icons/lu';
import { Empty, Field, PageHead, Panel, Pill } from '../components/ui';
import { MENU, ORDER_STATES, PAYMENT_METHODS, TABLES } from '../data/catalog';
import { useErp } from '../lib/context';

export default function Restaurant() {
  const { db, t, n, money, place, run } = useErp();
  const [where, setWhere] = useState(TABLES[0]);
  const [quantities, setQuantities] = useState({});
  const guests = db.bookings.filter((item) => item.status === 'in-house').sort((a, b) => a.roomId.localeCompare(b.roomId));
  const open = db.orders.filter((order) => order.status !== 'settled');
  const chosen = MENU.filter((dish) => quantities[dish.id]);
  const total = chosen.reduce((sum, dish) => sum + dish.price * quantities[dish.id], 0);
  const change = (id, step) => setQuantities((current) => ({ ...current, [id]: Math.max(0, (current[id] ?? 0) + step) }));

  const send = () => {
    const roomId = where.startsWith('room:') ? where.slice(5) : null;
    const items = chosen.map((dish) => ({ menuId: dish.id, qty: quantities[dish.id] }));
    if (run('order.create', { place: where, roomId, items }, 'Order sent to the kitchen')) setQuantities({});
  };

  return (
    <>
      <PageHead title={t('Restaurant')} />
      <div className="k-split k-split--menu">
        <Panel title={t('New order')}>
          <Field label={t('Table or room')}>
            <select value={where} onChange={(event) => setWhere(event.target.value)}>
              <optgroup label={t('Tables')}>
                {TABLES.map((table) => (
                  <option key={table} value={table}>
                    {place(table)}
                  </option>
                ))}
              </optgroup>
              <optgroup label={t('Rooms')}>
                {guests.map((guest) => (
                  <option key={guest.id} value={`room:${guest.roomId}`}>
                    {guest.roomId} {guest.guest}
                  </option>
                ))}
              </optgroup>
            </select>
          </Field>
          <ul className="k-menu" role="list">
            {MENU.map((dish) => {
              const qty = quantities[dish.id] ?? 0;
              return (
                <li key={dish.id} className={qty ? 'is-on' : undefined}>
                  <button type="button" className="k-menu__dish" onClick={() => change(dish.id, 1)}>
                    <strong>{t(dish.name)}</strong>
                    <span>{money(dish.price)}</span>
                  </button>
                  {qty > 0 && (
                    <div className="k-stepper">
                      <button type="button" onClick={() => change(dish.id, -1)} aria-label={t('One less {dish}', { dish: t(dish.name) })}>
                        <LuMinus aria-hidden="true" />
                      </button>
                      <span>{n(qty)}</span>
                      <button type="button" onClick={() => change(dish.id, 1)} aria-label={t('One more {dish}', { dish: t(dish.name) })}>
                        <LuPlus aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          <button type="button" className="k-btn k-btn--main k-btn--big" disabled={!chosen.length} onClick={send}>
            {chosen.length ? t('Send to kitchen, {amount}', { amount: money(total) }) : t('Press a dish to start')}
          </button>
        </Panel>

        <Panel title={`${t('Open orders')} (${n(open.length)})`}>
          {open.length === 0 && <Empty>{t('The kitchen is free.')}</Empty>}
          <ul className="k-tickets" role="list">
            {open.map((order) => (
              <Ticket key={order.id} order={order} />
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}

function Ticket({ order }) {
  const { t, n, money, place, run } = useErp();
  const [method, setMethod] = useState(order.bookingId ? 'room' : 'Cash');
  const state = ORDER_STATES[order.status];

  return (
    <li className="k-ticket">
      <header>
        <strong>{place(order.place)}</strong>
        <Pill tone={state.tone}>{t(state.name)}</Pill>
      </header>
      <ul role="list">
        {order.items.map((line) => (
          <li key={line.menuId}>
            {n(line.qty)} × {t(line.name)}
          </li>
        ))}
      </ul>
      <footer>
        <span>
          {t('Order {no}', { no: String(order.no) })}, {money(order.total)}
        </span>
        {state.next ? (
          <button type="button" className="k-btn" onClick={() => run('order.advance', { orderId: order.id, from: order.status })}>
            {t(state.action)}
          </button>
        ) : (
          <div className="k-inline">
            <select className="k-select" value={method} onChange={(event) => setMethod(event.target.value)} aria-label={t('Method')}>
              {order.bookingId && <option value="room">{t('Room bill')}</option>}
              {PAYMENT_METHODS.map((item) => (
                <option key={item} value={item}>
                  {t(item)}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="k-btn k-btn--main"
              onClick={() => run('order.settle', { orderId: order.id, method }, method === 'room' ? 'Added to the room bill' : 'Payment recorded')}
            >
              {t('Settle')}
            </button>
          </div>
        )}
      </footer>
    </li>
  );
}
