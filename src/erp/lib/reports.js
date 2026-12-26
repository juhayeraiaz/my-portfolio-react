import { ATTENDANCE_STATES, BOOKING_STATES, ORDER_STATES, ROOM_STATES, ROOM_TYPES } from '../data/catalog';
import { nightsBetween } from './dates';
import { folioOf, guestInRoom } from './engine';

const typeName = (id) => ROOM_TYPES.find((type) => type.id === id).name;
const custom = (db, entity) =>
  db.fields.filter((field) => field.entity === entity).map((field) => ({ id: field.id, field, value: (row) => row.custom[field.id] ?? '' }));

/**
 * What a report can be about. `kind` tells the screen how to show a value ('money', 'date',
 * 'word'); exports always use the plain value. Fields the hotel added appear as columns too.
 */
export const REPORT_SOURCES = {
  revenue: {
    name: 'Daily revenue',
    rows: (db) => [...db.audits].reverse(),
    columns: () => [
      { id: 'date', name: 'Date', kind: 'date', value: (row) => row.date },
      { id: 'sold', name: 'Rooms sold', value: (row) => row.roomsSold },
      { id: 'rooms', name: 'Room revenue', kind: 'money', value: (row) => row.roomRevenue },
      { id: 'food', name: 'Restaurant revenue', kind: 'money', value: (row) => row.foodRevenue },
      { id: 'other', name: 'Other revenue', kind: 'money', value: (row) => row.otherRevenue },
      { id: 'total', name: 'Total revenue', kind: 'money', value: (row) => row.roomRevenue + row.foodRevenue + row.otherRevenue },
      { id: 'received', name: 'Money received', kind: 'money', value: (row) => row.received },
    ],
  },
  bookings: {
    name: 'Bookings',
    rows: (db) => [...db.bookings].sort((a, b) => a.checkIn.localeCompare(b.checkIn)),
    columns: (db) => [
      { id: 'guest', name: 'Guest', value: (row) => row.guest },
      { id: 'in', name: 'Check-in', kind: 'date', value: (row) => row.checkIn },
      { id: 'out', name: 'Check-out', kind: 'date', value: (row) => row.checkOut },
      { id: 'nights', name: 'Nights', value: (row) => nightsBetween(row.checkIn, row.checkOut) },
      { id: 'type', name: 'Room type', kind: 'word', value: (row) => typeName(row.type) },
      { id: 'source', name: 'Booked through', kind: 'word', value: (row) => row.source },
      { id: 'status', name: 'Status', kind: 'word', value: (row) => BOOKING_STATES[row.status].name },
      { id: 'balance', name: 'To pay', kind: 'money', value: (row) => folioOf(db, row.id).balance },
      ...custom(db, 'booking'),
    ],
  },
  rooms: {
    name: 'Rooms',
    rows: (db) => db.rooms,
    columns: (db) => [
      { id: 'room', name: 'Room', kind: 'code', value: (row) => row.id },
      { id: 'type', name: 'Room type', kind: 'word', value: (row) => typeName(row.type) },
      { id: 'state', name: 'Status', kind: 'word', value: (row) => ROOM_STATES[row.state].name },
      { id: 'guest', name: 'Guest', value: (row) => guestInRoom(db, row.id)?.guest ?? '' },
      ...custom(db, 'room'),
    ],
  },
  orders: {
    name: 'Restaurant orders',
    rows: (db) => [...db.orders].reverse(),
    columns: () => [
      { id: 'no', name: 'Order', kind: 'code', value: (row) => row.no },
      { id: 'date', name: 'Date', kind: 'date', value: (row) => row.openedOn },
      { id: 'place', name: 'Table or room', kind: 'place', value: (row) => row.place },
      { id: 'status', name: 'Status', kind: 'word', value: (row) => ORDER_STATES[row.status].name },
      { id: 'total', name: 'Total', kind: 'money', value: (row) => row.total },
    ],
  },
  stock: {
    name: 'Stock',
    rows: (db) => db.stock,
    columns: (db) => [
      { id: 'item', name: 'Item', kind: 'word', value: (row) => row.name },
      { id: 'qty', name: 'In stock', value: (row) => row.qty },
      { id: 'unit', name: 'Unit', kind: 'word', value: (row) => row.unit },
      { id: 'min', name: 'Minimum', value: (row) => row.min },
      { id: 'worth', name: 'Value', kind: 'money', value: (row) => Math.round(row.qty * row.cost) },
      ...custom(db, 'stock'),
    ],
  },
  attendance: {
    name: 'Attendance',
    rows: (db) => Object.entries(db.attendance).sort(([a], [b]) => b.localeCompare(a)).map(([date, marks]) => ({ date, marks })),
    columns: () => [
      { id: 'date', name: 'Date', kind: 'date', value: (row) => row.date },
      ...ATTENDANCE_STATES.map((state) => ({ id: state, name: state, value: (row) => Object.values(row.marks).filter((mark) => mark === state).length })),
    ],
  },
};

/** CSV for Excel. Text that starts like a formula is quoted so that Excel does not run it. */
export function toCsv(headers, rows) {
  const cell = (value) => {
    const safe = typeof value === 'string' && /^[=+\-@\t\r]/.test(value) ? `'${value}` : String(value);
    return /[",\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
  };
  return [headers, ...rows].map((row) => row.map(cell).join(',')).join('\r\n');
}
