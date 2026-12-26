/**
 * Hotel rules as pure functions: (database, command) -> new database.
 *
 * Every change in the app is a command. Commands are plain data and carry their own id and
 * time, so the ones saved while offline can be replayed on newer data later with the same
 * result, or be refused with a clear reason when another device got there first.
 */
import { MENU, ORDER_STATES, OUTSIDE_REASONS, PROBLEM_STATES, ROOM_TYPES, TASKS } from '../data/catalog';
import { addDays, nightsBetween } from './dates';

/** A broken hotel rule. The message is an English key, so the screen can translate it. */
export class DomainError extends Error {
  constructor(message, params = {}) {
    super(message);
    this.name = 'DomainError';
    this.params = params;
  }
}

const fail = (message, params) => {
  throw new DomainError(message, params);
};

const byId = (list, id) => list.find((item) => item.id === id) ?? fail('This record no longer exists.');
const wholeAmount = (value) =>
  Number.isFinite(Number(value)) && Number(value) > 0 ? Math.round(Number(value)) : fail('Enter an amount above zero.');
const round3 = (value) => Math.round(value * 1000) / 1000;
const text = (value) => String(value ?? '').trim();

/* -------------------------------------------------------------------------- */
/* Questions the screens and the rules both ask                                */
/* -------------------------------------------------------------------------- */

export const guestInRoom = (db, roomId) =>
  db.bookings.find((booking) => booking.status === 'in-house' && booking.roomId === roomId) ?? null;

/** Rooms of a type still free on one night. */
export function roomsLeft(db, typeId, night, ignoreBookingId) {
  const total = db.rooms.filter((room) => room.type === typeId && room.state !== 'ooo').length;
  const taken = db.bookings.filter(
    (booking) =>
      booking.id !== ignoreBookingId &&
      booking.type === typeId &&
      (booking.status === 'booked' || booking.status === 'in-house') &&
      booking.checkIn <= night &&
      booking.checkOut > night,
  ).length;
  return total - taken;
}

export function hasSpace(db, typeId, checkIn, checkOut, ignoreBookingId) {
  for (let night = checkIn; night < checkOut; night = addDays(night, 1)) {
    if (roomsLeft(db, typeId, night, ignoreBookingId) < 1) return false;
  }
  return true;
}

/** Clean, empty rooms of a type; inspected ones first. */
export const readyRooms = (db, typeId) =>
  db.rooms
    .filter((room) => room.type === typeId && ['clean', 'inspected'].includes(room.state) && !guestInRoom(db, room.id))
    .sort((a, b) => (b.state === 'inspected') - (a.state === 'inspected') || a.id.localeCompare(b.id));

export function folioOf(db, bookingId) {
  const charges = db.charges.filter((line) => line.bookingId === bookingId);
  const payments = db.payments.filter((line) => line.bookingId === bookingId);
  const sum = (lines) => lines.reduce((total, line) => total + line.amount, 0);
  const charged = sum(charges);
  const paid = sum(payments);
  return { charges, payments, charged, paid, balance: charged - paid };
}

/** What still has to be dealt with before the day can be closed. */
export function auditBlockers(db) {
  const today = db.businessDate;
  return {
    arrivals: db.bookings.filter((booking) => booking.status === 'booked' && booking.checkIn <= today),
    departures: db.bookings.filter((booking) => booking.status === 'in-house' && booking.checkOut <= today),
    orders: db.orders.filter((order) => order.status !== 'settled'),
  };
}

/** Guests staying tonight whose room night is not on the bill yet. */
const nightsToPost = (db) =>
  db.bookings.filter(
    (booking) =>
      booking.status === 'in-house' &&
      booking.checkOut > db.businessDate &&
      !db.charges.some((line) => line.bookingId === booking.id && line.kind === 'room' && line.date === db.businessDate),
  );

/** Revenue of the open business day, including the room nights that closing will post. */
export function dayFigures(db) {
  const today = db.businessDate;
  const sum = (lines) => lines.reduce((total, line) => total + line.amount, 0);
  const staying = nightsToPost(db);
  const postedToday = db.charges.filter((line) => line.date === today);
  const settledToday = db.orders.filter((order) => order.settledOn === today);
  return {
    date: today,
    roomsSold: staying.length + postedToday.filter((line) => line.kind === 'room').length,
    roomsTotal: db.rooms.length,
    roomRevenue: staying.reduce((total, booking) => total + booking.rate, 0) + sum(postedToday.filter((line) => line.kind === 'room')),
    foodRevenue: settledToday.reduce((total, order) => total + order.total, 0),
    otherRevenue: sum(postedToday.filter((line) => line.kind === 'other')),
    received:
      sum(db.payments.filter((line) => line.date === today)) +
      settledToday.filter((order) => order.method).reduce((total, order) => total + order.total, 0),
  };
}

/** Items below their minimum that are not already on an open purchase order. */
export function itemsToOrder(db) {
  const onOrder = new Set(
    db.purchaseOrders.filter((po) => po.status === 'sent').flatMap((po) => po.lines.map((line) => line.stockId)),
  );
  return db.stock.filter((item) => item.qty < item.min && !onOrder.has(item.id));
}

export function payrollFor(db, person, month) {
  const days = Object.entries(db.attendance)
    .filter(([date]) => date.startsWith(month))
    .map(([, marks]) => marks[person.id]);
  const absent = days.filter((mark) => mark === 'Absent').length;
  const deduction = Math.round((person.salary / 30) * absent);
  return {
    present: days.filter((mark) => mark === 'Present' || mark === 'Late').length,
    late: days.filter((mark) => mark === 'Late').length,
    leave: days.filter((mark) => mark === 'Leave').length,
    absent,
    deduction,
    net: person.salary - deduction,
  };
}

/* -------------------------------------------------------------------------- */
/* Commands                                                                    */
/* -------------------------------------------------------------------------- */

function setRoomDirty(room) {
  room.state = 'dirty';
  room.checked = [];
}

function takeRoom(db, roomId, typeId) {
  const room = byId(db.rooms, roomId);
  if (guestInRoom(db, roomId)) fail('Room {room} is already taken.', { room: roomId });
  if (!['clean', 'inspected'].includes(room.state)) fail('Room {room} is not clean yet.', { room: roomId });
  if (typeId && room.type !== typeId) fail('Room {room} is not the type that was booked.', { room: roomId });
  return room;
}

const inHouse = (db, bookingId) => {
  const booking = byId(db.bookings, bookingId);
  if (booking.status !== 'in-house') fail('{guest} is not in the hotel.', { guest: booking.guest });
  return booking;
};

const HANDLERS = {
  'booking.create'(db, input, { id }) {
    const guest = text(input.guest);
    if (!guest) fail('Enter the guest name.');
    if (!input.checkIn || !input.checkOut || nightsBetween(input.checkIn, input.checkOut) < 1)
      fail('Check-out must be after check-in.');
    if (nightsBetween(input.checkIn, input.checkOut) > 60) fail('A booking can be at most 60 nights.');
    if (input.checkIn < db.businessDate) fail('Check-in cannot be in the past.');
    const type = byId(ROOM_TYPES, input.type);
    if (!hasSpace(db, type.id, input.checkIn, input.checkOut))
      fail('No {type} room is free for those dates.', { type: type.name });
    db.counters.booking += 1;
    db.bookings.push({
      id: `B-${id}`,
      no: db.counters.booking,
      guest,
      phone: text(input.phone),
      source: input.source || 'Walk-in',
      type: type.id,
      roomId: null,
      checkIn: input.checkIn,
      checkOut: input.checkOut,
      adults: Math.max(1, Number(input.adults) || 1),
      rate: type.rate,
      status: 'booked',
      idNumber: '',
      custom: input.custom ?? {},
    });
  },

  'booking.checkIn'(db, { bookingId, roomId, idNumber }) {
    const booking = byId(db.bookings, bookingId);
    if (booking.status !== 'booked') fail('{guest} is already checked in or cancelled.', { guest: booking.guest });
    if (booking.checkIn > db.businessDate) fail('This booking starts on a later day.');
    if (!text(idNumber)) fail('Enter the NID or passport number.');
    if (!roomId) fail('Choose a room.');
    takeRoom(db, roomId, booking.type);
    Object.assign(booking, { status: 'in-house', roomId, idNumber: text(idNumber) });
  },

  'booking.checkOut'(db, { bookingId }, { id }) {
    const booking = inHouse(db, bookingId);
    // A guest who leaves on the day of arrival still pays for one night.
    if (!db.charges.some((line) => line.bookingId === bookingId && line.kind === 'room')) {
      if (folioOf(db, bookingId).balance + booking.rate > 0)
        fail('Add one room night to the bill before check-out.');
      db.charges.push({ id, bookingId, date: db.businessDate, kind: 'room', label: 'Room night', amount: booking.rate });
    }
    if (db.orders.some((order) => order.bookingId === bookingId && order.status !== 'settled'))
      fail('{guest} still has an open restaurant order.', { guest: booking.guest });
    const { balance } = folioOf(db, bookingId);
    if (balance > 0) fail('The bill is not fully paid.');
    if (balance < 0) fail('The guest has paid too much. Record a refund first.');
    booking.status = 'checked-out';
    booking.leftOn = db.businessDate;
    setRoomDirty(byId(db.rooms, booking.roomId));
  },

  'booking.extend'(db, { bookingId }) {
    const booking = inHouse(db, bookingId);
    const checkOut = addDays(booking.checkOut, 1);
    if (!hasSpace(db, booking.type, booking.checkOut, checkOut, bookingId))
      fail('No {type} room is free for those dates.', { type: byId(ROOM_TYPES, booking.type).name });
    booking.checkOut = checkOut;
  },

  'booking.move'(db, { bookingId, roomId }) {
    const booking = inHouse(db, bookingId);
    if (!roomId) fail('Choose a room.');
    takeRoom(db, roomId, booking.type);
    setRoomDirty(byId(db.rooms, booking.roomId));
    booking.roomId = roomId;
  },

  'booking.cancel'(db, { bookingId, noShow }) {
    const booking = byId(db.bookings, bookingId);
    if (booking.status !== 'booked') fail('{guest} is already checked in or cancelled.', { guest: booking.guest });
    booking.status = noShow ? 'no-show' : 'cancelled';
  },

  'charge.add'(db, { bookingId, label, amount }, { id }) {
    const booking = inHouse(db, bookingId);
    const isNight = label === 'Room night';
    if (isNight && db.charges.some((line) => line.bookingId === bookingId && line.kind === 'room' && line.date === db.businessDate))
      fail('Tonight is already on the bill.');
    db.charges.push({
      id,
      bookingId,
      date: db.businessDate,
      kind: isNight ? 'room' : 'other',
      label: text(label) || 'Other',
      amount: isNight ? booking.rate : wholeAmount(amount),
    });
  },

  'payment.add'(db, { bookingId, method, amount, refund }, { id }) {
    inHouse(db, bookingId);
    const value = wholeAmount(amount);
    if (refund && value > -folioOf(db, bookingId).balance) fail('The refund is more than the guest is owed.');
    db.payments.push({ id, bookingId, date: db.businessDate, method, amount: refund ? -value : value });
  },

  'room.start'(db, { roomId }) {
    const room = byId(db.rooms, roomId);
    if (room.state !== 'dirty') fail('Room {room} does not need cleaning.', { room: roomId });
    room.state = 'cleaning';
    room.checked = [];
  },

  'room.check'(db, { roomId, itemId, done }) {
    const room = byId(db.rooms, roomId);
    if (room.state !== 'cleaning') fail('Start cleaning room {room} first.', { room: roomId });
    room.checked = done ? [...new Set([...room.checked, itemId])] : room.checked.filter((id) => id !== itemId);
  },

  'room.finish'(db, { roomId }) {
    const room = byId(db.rooms, roomId);
    if (room.state !== 'cleaning') fail('Start cleaning room {room} first.', { room: roomId });
    if (db.checklist.some((item) => !room.checked.includes(item.id))) fail('Finish the checklist first.');
    room.state = 'clean';
  },

  'room.inspect'(db, { roomId, passed }) {
    const room = byId(db.rooms, roomId);
    if (room.state !== 'clean') fail('Room {room} is not clean yet.', { room: roomId });
    if (passed) room.state = 'inspected';
    else setRoomDirty(room);
  },

  'room.outOfOrder'(db, { roomId, out }) {
    const room = byId(db.rooms, roomId);
    if (guestInRoom(db, roomId)) fail('Room {room} is already taken.', { room: roomId });
    if (out) room.state = 'ooo';
    else setRoomDirty(room);
  },

  'record.custom'(db, { entity, recordId, fieldId, value }) {
    const list = { booking: db.bookings, room: db.rooms, stock: db.stock }[entity];
    byId(db.fields, fieldId);
    byId(list ?? [], recordId).custom[fieldId] = value;
  },

  'order.create'(db, { place, roomId, items }, { id }) {
    const lines = items
      .filter((line) => line.qty > 0)
      .map((line) => {
        const dish = byId(MENU, line.menuId);
        for (const [stockId, amount] of Object.entries(dish.uses)) {
          const item = db.stock.find((entry) => entry.id === stockId);
          if (item) item.qty = Math.max(0, round3(item.qty - amount * line.qty));
        }
        return { menuId: dish.id, name: dish.name, price: dish.price, qty: line.qty };
      });
    if (!lines.length) fail('Add at least one dish.');
    const guest = roomId ? guestInRoom(db, roomId) : null;
    if (roomId && !guest) fail('Nobody is staying in room {room}.', { room: roomId });
    db.counters.order += 1;
    db.orders.push({
      id: `K-${id}`,
      no: db.counters.order,
      place: roomId ? `Room ${roomId}` : place,
      bookingId: guest?.id ?? null,
      status: 'new',
      items: lines,
      openedOn: db.businessDate,
      total: lines.reduce((sum, line) => sum + line.price * line.qty, 0),
    });
  },

  'order.advance'(db, { orderId, from }) {
    const order = byId(db.orders, orderId);
    const next = ORDER_STATES[order.status].next;
    if (order.status !== from || !next) fail('Someone already moved this order on.');
    order.status = next;
  },

  'order.settle'(db, { orderId, method }, { id }) {
    const order = byId(db.orders, orderId);
    if (order.status !== 'served') fail('Serve the order before you settle it.');
    if (method === 'room') {
      if (!order.bookingId) fail('This order does not belong to a room.');
      inHouse(db, order.bookingId);
      db.charges.push({
        id, bookingId: order.bookingId, date: db.businessDate, kind: 'food', label: 'Restaurant order', ref: order.no, amount: order.total,
      });
    } else {
      order.method = method;
    }
    order.status = 'settled';
    order.settledOn = db.businessDate;
  },

  'stock.count'(db, { stockId, qty }) {
    const value = Number(qty);
    if (text(qty) === '' || !Number.isFinite(value) || value < 0) fail('Enter the counted quantity.');
    byId(db.stock, stockId).qty = round3(value);
  },

  'po.createLow'(db, _input, { id }) {
    const low = itemsToOrder(db);
    if (!low.length) fail('Nothing needs ordering.');
    for (const supplierId of new Set(low.map((item) => item.supplierId))) {
      db.counters.po += 1;
      db.purchaseOrders.push({
        id: `PO-${supplierId}-${id}`,
        no: db.counters.po,
        supplierId,
        status: 'sent',
        date: db.businessDate,
        lines: low
          .filter((item) => item.supplierId === supplierId)
          .map((item) => ({ stockId: item.id, qty: Math.ceil(item.min * 2 - item.qty) })),
      });
    }
  },

  'po.receive'(db, { poId }) {
    const po = byId(db.purchaseOrders, poId);
    if (po.status !== 'sent') fail('This delivery is already received.');
    po.status = 'received';
    for (const line of po.lines) {
      const item = byId(db.stock, line.stockId);
      item.qty = round3(item.qty + line.qty);
    }
  },

  'attendance.set'(db, { staffId, mark }) {
    byId(db.staff, staffId);
    db.attendance[db.businessDate] = { ...db.attendance[db.businessDate], [staffId]: mark };
  },

  'day.close'(db, _input, { id }) {
    const blockers = auditBlockers(db);
    if (blockers.arrivals.length || blockers.departures.length || blockers.orders.length)
      fail('Finish the open items before you close the day.');
    db.audits.push(dayFigures(db));
    for (const booking of nightsToPost(db)) {
      db.charges.push({
        id: `${id}-${booking.id}`, bookingId: booking.id, date: db.businessDate, kind: 'room', label: 'Room night', amount: booking.rate,
      });
    }
    for (const booking of db.bookings.filter((item) => item.status === 'in-house')) setRoomDirty(byId(db.rooms, booking.roomId));
    db.businessDate = addDays(db.businessDate, 1);
  },

  'field.add'(db, { entity, type, label, labelBn, options }, { id }) {
    if (!text(label)) fail('Give the field a name.');
    const choices = text(options).split(',').map(text).filter(Boolean);
    if (type === 'choice' && choices.length < 2) fail('List at least two choices, separated by commas.');
    db.fields.push({ id: `F-${id}`, entity, type, label: text(label), labelBn: text(labelBn), options: choices });
  },

  'field.remove'(db, { fieldId }) {
    byId(db.fields, fieldId);
    db.fields = db.fields.filter((field) => field.id !== fieldId);
  },

  'checklist.add'(db, { label, labelBn }, { id }) {
    if (!text(label)) fail('Describe the step.');
    db.checklist.push({ id: `C-${id}`, label: text(label), labelBn: text(labelBn) });
  },

  'checklist.remove'(db, { itemId }) {
    if (db.checklist.length === 1) fail('Keep at least one step in the checklist.');
    db.checklist = db.checklist.filter((item) => item.id !== itemId);
  },

  'problem.report'(db, { screen, text: description, impact }, { id, at }) {
    if (!text(description)) fail('Describe the problem.');
    db.counters.problem += 1;
    db.problems.push({
      id: `T-${id}`, no: db.counters.problem, screen, text: text(description), impact, status: 'open', at, fixedAt: null,
    });
  },

  'problem.advance'(db, { problemId, from }, { at }) {
    const problem = byId(db.problems, problemId);
    const next = PROBLEM_STATES[problem.status].next;
    if (problem.status !== from || !next) fail('Someone already updated this problem.');
    problem.status = next;
    if (next === 'fixed') problem.fixedAt = at;
  },

  'outside.report'(db, { task, reason }, { id }) {
    if (!TASKS.some((item) => item.id === task)) fail('Choose a task.');
    if (!OUTSIDE_REASONS.includes(reason)) fail('Choose a reason.');
    db.outside.push({ id, task, reason, date: db.businessDate });
  },

  'report.save'(db, { name, source, columns }, { id }) {
    if (!text(name)) fail('Give the report a name.');
    if (!columns.length) fail('Choose at least one column.');
    db.reports.push({ id: `R-${id}`, name: text(name), source, columns });
  },

  'report.remove'(db, { reportId }) {
    db.reports = db.reports.filter((report) => report.id !== reportId);
  },
};

/** Which survey task (B1) each action counts towards. Set-up actions count towards none. */
const TASK_OF = {
  'booking.create': 'reservations',
  'booking.cancel': 'reservations',
  'booking.extend': 'reservations',
  'booking.checkIn': 'checkin',
  'booking.checkOut': 'checkin',
  'booking.move': 'rooms',
  'room.outOfOrder': 'rooms',
  'room.finish': 'housekeeping',
  'room.inspect': 'housekeeping',
  'order.create': 'fnb',
  'order.settle': 'fnb',
  'charge.add': 'bills',
  'payment.add': 'bills',
  'day.close': 'audit',
  'stock.count': 'store',
  'po.createLow': 'store',
  'po.receive': 'store',
  'attendance.set': 'staff',
  'report.save': 'reports',
};

export function applyCommand(db, command) {
  const handler = HANDLERS[command.type];
  if (!handler) throw new Error(`Unknown command: ${command.type}`);
  const next = structuredClone(db);
  handler(next, command.payload ?? {}, command);
  const task = TASK_OF[command.type];
  if (task) next.activity[task] += 1;
  return next;
}
