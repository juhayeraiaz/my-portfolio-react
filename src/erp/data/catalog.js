/** Fixed reference data. Labels are English keys; lib/bn.js holds the Bengali text. */

export const ROOM_TYPES = [
  { id: 'standard', name: 'Standard', rate: 4500 },
  { id: 'deluxe', name: 'Deluxe', rate: 7000 },
  { id: 'suite', name: 'Suite', rate: 12000 },
];

export const SOURCES = ['Walk-in', 'Phone', 'Booking.com', 'Agoda', 'Company'];
export const PAYMENT_METHODS = ['Cash', 'Card', 'bKash', 'Bank transfer'];
export const EXTRA_CHARGES = ['Laundry', 'Airport transfer', 'Minibar', 'Other'];
export const TABLES = ['Table 1', 'Table 2', 'Table 3', 'Table 4', 'Table 5', 'Table 6'];

/** The ten tasks of survey question B1. Every ERP action is counted against one of them. */
export const TASKS = [
  { id: 'reservations', name: 'Reservations and room bookings' },
  { id: 'checkin', name: 'Guest check-in and check-out' },
  { id: 'rooms', name: 'Room allocation and room status' },
  { id: 'housekeeping', name: 'Housekeeping and room cleaning status' },
  { id: 'fnb', name: 'Restaurant and bar orders and billing' },
  { id: 'bills', name: 'Guest bills, folios and payments' },
  { id: 'audit', name: 'Night audit and daily revenue reports' },
  { id: 'store', name: 'Store, inventory and purchasing' },
  { id: 'staff', name: 'Staff attendance and payroll' },
  { id: 'reports', name: 'Reports for management' },
];

/** Reasons from survey question D3. */
export const OUTSIDE_REASONS = [
  'The ERP has no place for this information',
  'It is faster on paper, in Excel or on WhatsApp',
  'My manager or team wants it in another format',
  'I keep it as a backup',
  'Rules require a paper copy',
  "I don't fully trust the ERP data",
  'I was never shown how to do it in the ERP',
];

export const ROOM_STATES = {
  dirty: { name: 'Needs cleaning', tone: 'warn' },
  cleaning: { name: 'Being cleaned', tone: 'info' },
  clean: { name: 'Clean', tone: 'good' },
  inspected: { name: 'Inspected', tone: 'good' },
  ooo: { name: 'Out of order', tone: 'bad' },
};

export const BOOKING_STATES = {
  booked: { name: 'Booked', tone: 'info' },
  'in-house': { name: 'In house', tone: 'good' },
  'checked-out': { name: 'Checked out', tone: 'none' },
  cancelled: { name: 'Cancelled', tone: 'none' },
  'no-show': { name: 'No-show', tone: 'bad' },
};

export const ORDER_STATES = {
  new: { name: 'New', tone: 'info', next: 'preparing', action: 'Start cooking' },
  preparing: { name: 'Cooking', tone: 'warn', next: 'ready', action: 'Mark ready' },
  ready: { name: 'Ready', tone: 'good', next: 'served', action: 'Mark served' },
  served: { name: 'Served, not paid', tone: 'warn' },
  settled: { name: 'Settled', tone: 'none' },
};

export const ATTENDANCE_STATES = ['Present', 'Late', 'Leave', 'Absent'];

/** Repair times agreed with the vendor, in days, by how badly a problem hurts. */
export const IMPACTS = [
  { id: 'blocks', name: 'I cannot do my work', days: 1 },
  { id: 'slows', name: 'It slows me down', days: 3 },
  { id: 'minor', name: 'Small annoyance or idea', days: 7 },
];

export const PROBLEM_STATES = {
  open: { name: 'Reported', tone: 'warn', next: 'progress', action: 'Start fixing' },
  progress: { name: 'Being fixed', tone: 'info', next: 'fixed', action: 'Mark fixed' },
  fixed: { name: 'Fixed', tone: 'good' },
};

export const FIELD_ENTITIES = [
  { id: 'booking', name: 'Booking' },
  { id: 'room', name: 'Room' },
  { id: 'stock', name: 'Stock item' },
];
export const FIELD_TYPES = [
  { id: 'text', name: 'Text' },
  { id: 'number', name: 'Number' },
  { id: 'yesno', name: 'Yes or no' },
  { id: 'choice', name: 'Choose from a list' },
];

/** `uses` ties each dish to store items, so one order also updates the stock. */
export const MENU = [
  { id: 'paratha', name: 'Paratha and egg', price: 180, uses: { flour: 0.15, eggs: 2 } },
  { id: 'tehari', name: 'Beef tehari', price: 420, uses: { rice: 0.2, beef: 0.15 } },
  { id: 'biryani', name: 'Chicken biryani', price: 390, uses: { rice: 0.2, chicken: 0.25 } },
  { id: 'hilsa', name: 'Hilsa curry', price: 650, uses: { fish: 0.2, rice: 0.15 } },
  { id: 'dal', name: 'Dal and rice', price: 160, uses: { rice: 0.2 } },
  { id: 'soup', name: 'Chicken corn soup', price: 220, uses: { chicken: 0.1, eggs: 1 } },
  { id: 'tea', name: 'Milk tea', price: 60, uses: { tea: 0.01 } },
  { id: 'water', name: 'Bottled water', price: 40, uses: { water: 1 } },
];
