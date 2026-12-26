import { MENU, OUTSIDE_REASONS, ROOM_TYPES, TASKS } from './catalog';
import { addDays, toDate } from '../lib/dates';

/** Small seeded generator: the demo hotel looks the same on every reset. */
function randomFrom(seed) {
  let value = seed;
  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
}

const rateOf = (typeId) => ROOM_TYPES.find((type) => type.id === typeId).rate;

// guest, source, type, room, check-in and check-out as days from today, adults, paid
const IN_HOUSE = [
  ['Rafiq Ahmed', 'Booking.com', 'standard', '101', -2, 0, 2, 9000],
  ['Nusrat Jahan', 'Phone', 'standard', '103', -1, 2, 1, 0],
  ['Tanvir Hasan', 'Company', 'standard', '104', -3, 1, 1, 9000],
  ['Farzana Akter', 'Agoda', 'standard', '202', -1, 0, 2, 0],
  ['Imran Chowdhury', 'Walk-in', 'standard', '205', -1, 3, 2, 4500],
  ['Sadia Islam', 'Booking.com', 'deluxe', '301', -2, 1, 2, 7000],
  ['Daniel Costa', 'Agoda', 'deluxe', '303', -4, 0, 1, 20000],
  ['Mahbub Alam', 'Company', 'deluxe', '402', -1, 4, 2, 0],
  ['Priya Sen', 'Phone', 'suite', '305', -1, 2, 2, 12000],
  ['Arif Rahman', 'Company', 'suite', '405', -2, 1, 2, 0],
];

const ARRIVING = [
  ['Shahana Begum', 'Booking.com', 'standard', 0, 2, 2],
  ['Kamal Uddin', 'Phone', 'standard', 0, 1, 1],
  ['Emily Carter', 'Agoda', 'deluxe', 0, 3, 2],
  ['Rezaul Karim', 'Company', 'deluxe', 0, 2, 1],
  ['Tasnim Haque', 'Booking.com', 'suite', 0, 2, 2],
  ['Jamal Hossain', 'Phone', 'standard', 1, 3, 2],
  ['Lamia Noor', 'Agoda', 'deluxe', 1, 4, 2],
  ['Oliver Brandt', 'Booking.com', 'suite', 2, 5, 2],
  ['Sabbir Khan', 'Company', 'standard', 2, 4, 1],
  ['Mitu Das', 'Phone', 'deluxe', 3, 5, 2],
  ['Habib Mia', 'Booking.com', 'standard', 5, 8, 2],
  ['Rumana Ali', 'Agoda', 'suite', 7, 9, 2],
];

const DEPARTED = [
  ['Zahid Iqbal', 'Phone', 'standard', '102', -4, -2, 1],
  ['Moushumi Roy', 'Booking.com', 'deluxe', '304', -3, -1, 2],
  ['Hasan Mahmud', 'Company', 'standard', '201', -2, -1, 1],
];

const ROOM_STATE = {
  101: 'dirty', 102: 'inspected', 103: 'clean', 104: 'dirty', 105: 'inspected', 106: 'dirty',
  201: 'dirty', 202: 'dirty', 203: 'clean', 204: 'ooo', 205: 'clean', 206: 'inspected',
  301: 'dirty', 302: 'inspected', 303: 'dirty', 304: 'dirty', 305: 'clean', 306: 'inspected',
  401: 'clean', 402: 'dirty', 403: 'dirty', 404: 'inspected', 405: 'dirty', 406: 'dirty',
};

const STOCK = [
  // id, name, unit, quantity, minimum, cost, supplier
  ['rice', 'Rice', 'kg', 64, 40, 78, 'grocer'],
  ['flour', 'Flour', 'kg', 9, 15, 62, 'grocer'],
  ['eggs', 'Eggs', 'pcs', 140, 90, 12, 'grocer'],
  ['tea', 'Tea leaves', 'kg', 1.4, 2, 520, 'grocer'],
  ['chicken', 'Chicken', 'kg', 11, 12, 310, 'butcher'],
  ['beef', 'Beef', 'kg', 14, 10, 760, 'butcher'],
  ['fish', 'Hilsa fish', 'kg', 7, 5, 1400, 'butcher'],
  ['water', 'Bottled water', 'pcs', 210, 120, 15, 'hotelware'],
  ['soap', 'Guest soap', 'pcs', 60, 100, 18, 'hotelware'],
  ['towels', 'Bath towels', 'pcs', 74, 60, 420, 'hotelware'],
  ['linen', 'Bed sheets', 'pcs', 58, 50, 950, 'hotelware'],
];

const STAFF = [
  ['Ayesha Siddika', 'Front office', 28000],
  ['Rakib Hossain', 'Front office', 22000],
  ['Shefali Khatun', 'Housekeeping', 16000],
  ['Monir Mia', 'Housekeeping', 16000],
  ['Jesmin Ara', 'Housekeeping', 19000],
  ['Babul Sheikh', 'Restaurant', 26000],
  ['Sumon Das', 'Restaurant', 17000],
  ['Nasima Begum', 'Accounts', 32000],
  ['Faruk Ahmed', 'Store', 21000],
];

export function createSeed(today) {
  const random = randomFrom(2027);
  const pick = (list) => list[Math.floor(random() * list.length)];

  const rooms = Object.entries(ROOM_STATE).map(([id, state]) => {
    const position = Number(id.slice(1));
    const type = Number(id[0]) <= 2 ? 'standard' : position <= 4 ? 'deluxe' : 'suite';
    return { id, floor: Number(id[0]), type, state, checked: [], custom: {} };
  });
  rooms.find((room) => room.id === '204').custom.note = 'Air conditioner needs a new compressor';

  let bookingNo = 1040;
  const booking = (guest, source, type, roomId, from, to, adults, status) => {
    bookingNo += 1;
    return {
      id: `B${bookingNo}`,
      no: bookingNo,
      guest,
      phone: `01700-000${bookingNo % 1000}`,
      source,
      type,
      roomId,
      checkIn: addDays(today, from),
      checkOut: addDays(today, to),
      adults,
      rate: rateOf(type),
      status,
      idNumber: status === 'booked' ? '' : `DEMO-${bookingNo}`,
      custom: {},
    };
  };

  const charges = [];
  const payments = [];
  const nightly = (item, lastNight) => {
    for (let date = item.checkIn; date < lastNight; date = addDays(date, 1)) {
      charges.push({ id: `${item.id}-${date}`, bookingId: item.id, date, kind: 'room', label: 'Room night', amount: item.rate });
    }
  };

  const inHouse = IN_HOUSE.map(([guest, source, type, room, from, to, adults, paid]) => {
    const item = booking(guest, source, type, room, from, to, adults, 'in-house');
    nightly(item, today);
    if (paid) payments.push({ id: `P-${item.id}`, bookingId: item.id, date: item.checkIn, method: 'Card', amount: paid });
    return item;
  });
  const arriving = ARRIVING.map(([guest, source, type, from, to, adults]) =>
    booking(guest, source, type, null, from, to, adults, 'booked'),
  );
  const departed = DEPARTED.map(([guest, source, type, room, from, to, adults]) => {
    const item = booking(guest, source, type, room, from, to, adults, 'checked-out');
    nightly(item, item.checkOut);
    const total = item.rate * (to - from);
    payments.push({ id: `P-${item.id}`, bookingId: item.id, date: item.checkOut, method: 'Cash', amount: total });
    return item;
  });

  arriving[0].custom.pickup = 'yes';
  arriving[0].custom.arrival = '18:30';
  charges.push(
    { id: 'X1', bookingId: inHouse[0].id, date: addDays(today, -1), kind: 'other', label: 'Laundry', amount: 350 },
    { id: 'X2', bookingId: inHouse[8].id, date: addDays(today, -1), kind: 'other', label: 'Airport transfer', amount: 1800 },
  );

  const lines = (...pairs) =>
    pairs.map(([menuId, qty]) => {
      const dish = MENU.find((item) => item.id === menuId);
      return { menuId, name: dish.name, price: dish.price, qty };
    });
  const order = (no, place, bookingId, status, items) => ({
    id: `K${no}`, no, place, bookingId, status, items, openedOn: today,
    total: items.reduce((sum, line) => sum + line.price * line.qty, 0),
  });

  const audits = Array.from({ length: 14 }, (_, index) => {
    const date = addDays(today, index - 14);
    const weekend = [4, 5].includes(toDate(date).getUTCDay());
    const roomsSold = Math.round(8 + random() * 5 + (weekend ? 5 : 0));
    const roomRevenue = roomsSold * 5800 + Math.round(random() * 60) * 100;
    const foodRevenue = Math.round((5200 + random() * 6800 + (weekend ? 4200 : 0)) / 10) * 10;
    const otherRevenue = Math.round(random() * 30) * 100;
    return { date, roomsSold, roomsTotal: 24, roomRevenue, foodRevenue, otherRevenue, received: roomRevenue + foodRevenue - 3000 };
  });

  const staff = STAFF.map(([name, department, salary], index) => ({ id: `S${index + 1}`, name, department, salary }));
  const attendance = {};
  for (let back = 1; back <= 31; back += 1) {
    attendance[addDays(today, -back)] = Object.fromEntries(
      staff.map(({ id }) => {
        const roll = random();
        return [id, roll > 0.97 ? 'Absent' : roll > 0.93 ? 'Leave' : roll > 0.85 ? 'Late' : 'Present'];
      }),
    );
  }

  const outsideCounts = [4, 2, 5, 3, 3, 2, 5, 9, 6, 3];
  const inErpCounts = [46, 38, 41, 52, 64, 47, 14, 23, 27, 12];
  const at = (daysAgo, hour) => `${addDays(today, -daysAgo)}T${String(hour).padStart(2, '0')}:00:00.000Z`;

  return {
    businessDate: today,
    rooms,
    bookings: [...inHouse, ...arriving, ...departed],
    charges,
    payments,
    orders: [
      order(311, 'Table 2', null, 'preparing', lines(['biryani', 2], ['water', 2])),
      order(312, 'Room 301', inHouse[5].id, 'new', lines(['soup', 1], ['tea', 2])),
      order(313, 'Table 5', null, 'served', lines(['hilsa', 1], ['dal', 1], ['tea', 2])),
    ],
    stock: STOCK.map(([id, name, unit, qty, min, cost, supplierId]) => ({ id, name, unit, qty, min, cost, supplierId, custom: {} })),
    suppliers: [
      { id: 'grocer', name: 'Demo Grocers' },
      { id: 'butcher', name: 'Demo Meat and Fish' },
      { id: 'hotelware', name: 'Demo Hotel Supplies' },
    ],
    purchaseOrders: [
      { id: 'PO51', no: 51, supplierId: 'butcher', status: 'sent', date: addDays(today, -1), lines: [{ stockId: 'chicken', qty: 13 }] },
    ],
    staff,
    attendance,
    audits,
    fields: [
      { id: 'pickup', entity: 'booking', type: 'yesno', label: 'Needs airport pickup' },
      { id: 'arrival', entity: 'booking', type: 'text', label: 'Expected arrival time' },
      { id: 'note', entity: 'room', type: 'text', label: 'Maintenance note' },
      { id: 'shelf', entity: 'stock', type: 'text', label: 'Shelf or location' },
    ],
    checklist: [
      { id: 'linen', label: 'Change bed linen' },
      { id: 'bath', label: 'Clean bathroom' },
      { id: 'towels', label: 'Replace towels and soap' },
      { id: 'floor', label: 'Clean the floor' },
      { id: 'minibar', label: 'Check the minibar' },
    ],
    problems: [
      { id: 'T21', no: 21, screen: 'store', text: 'Stock list does not show the shelf number', impact: 'slows', status: 'progress', at: at(4, 6), fixedAt: null },
      { id: 'T22', no: 22, screen: 'desk', text: 'Card machine total has to be typed twice', impact: 'slows', status: 'open', at: at(1, 9), fixedAt: null },
      { id: 'T20', no: 20, screen: 'restaurant', text: 'Kitchen could not see room service orders', impact: 'blocks', status: 'fixed', at: at(9, 4), fixedAt: at(9, 11) },
      { id: 'T19', no: 19, screen: 'reports', text: 'Occupancy missing from the daily report', impact: 'minor', status: 'fixed', at: at(14, 5), fixedAt: at(11, 5) },
    ],
    // Counts per task only. No name, role or device is ever stored here.
    activity: Object.fromEntries(TASKS.map((task, index) => [task.id, inErpCounts[index]])),
    outside: TASKS.flatMap((task, index) =>
      Array.from({ length: outsideCounts[index] }, (_, count) => ({
        id: `O-${task.id}-${count}`,
        task: task.id,
        reason: random() < 0.6 ? OUTSIDE_REASONS[count % 2] : pick(OUTSIDE_REASONS),
        date: addDays(today, -Math.ceil(random() * 13)),
      })),
    ),
    reports: [],
    counters: { booking: bookingNo, order: 313, po: 51, problem: 22 },
  };
}
