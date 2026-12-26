import { SCREENS } from '../data/roles';
import { BOOKING_STATES, ORDER_STATES, ROOM_STATES } from '../data/catalog';
import { folioOf, guestInRoom } from './engine';

/**
 * One search over guests, bills, rooms, orders, stock and screens. Every word of the query
 * must appear in the English or the translated text of a record.
 */
export function search(db, query, { t, money, place }) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];

  const records = [
    ...db.bookings.map((item) => ({
      kind: 'Guest', title: item.guest, detail: [t(BOOKING_STATES[item.status].name), item.roomId && t('Room {room}', { room: item.roomId })].filter(Boolean).join(', '),
      text: `${item.no} ${item.phone} ${item.idNumber}`, screen: 'desk', id: item.id,
      weight: item.status === 'in-house' ? 0 : item.status === 'booked' ? 1 : 3,
    })),
    ...db.bookings.filter((item) => item.status === 'in-house').map((item) => ({
      kind: 'Bill', title: t('Bill of {guest}', { guest: item.guest }), detail: t('{amount} to pay', { amount: money(folioOf(db, item.id).balance) }),
      text: `bill room ${item.roomId}`, screen: 'bills', id: item.id, weight: 1,
    })),
    ...db.rooms.map((item) => ({
      kind: 'Room', title: t('Room {room}', { room: item.id }), detail: [t(ROOM_STATES[item.state].name), guestInRoom(db, item.id)?.guest].filter(Boolean).join(', '),
      text: `room ${item.type}`, screen: 'rooms', id: item.id, weight: 0,
    })),
    ...db.orders.filter((item) => item.status !== 'settled').map((item) => ({
      kind: 'Order', title: `${t('Order {no}', { no: String(item.no) })}, ${place(item.place)}`, detail: t(ORDER_STATES[item.status].name),
      text: `order ${item.place}`, screen: 'restaurant', weight: 2,
    })),
    ...db.stock.map((item) => ({ kind: 'Stock', title: t(item.name), detail: `${item.qty} ${t(item.unit)}`, text: item.name, screen: 'store', id: item.id, weight: 2 })),
    ...Object.entries(SCREENS).map(([id, item]) => ({ kind: 'Screen', title: t(item.name), detail: '', text: item.name, screen: id, weight: 2 })),
  ];

  return records
    .filter((record) => {
      const haystack = `${record.title} ${record.detail} ${record.text}`.toLowerCase();
      return words.every((word) => haystack.includes(word));
    })
    .sort((a, b) => a.weight - b.weight)
    .slice(0, 12);
}
