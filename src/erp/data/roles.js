import {
  LuBedDouble, LuBookOpen, LuBrush, LuCalendarCheck, LuCalendarDays, LuChartColumn, LuCircleHelp, LuClipboardList,
  LuConciergeBell, LuFileText, LuListPlus, LuMoonStar, LuPackage, LuReceipt, LuUsers, LuUtensils, LuWrench,
} from 'react-icons/lu';

/** Screens, keyed by URL segment. `steps` feed the guided help; `done` is the command that ticks one off. */
export const SCREENS = {
  desk: {
    name: 'Front desk', icon: LuConciergeBell,
    steps: [
      { text: 'Pick a guest under Arriving today and press Check in.' },
      { text: 'Choose a ready room, enter the NID or passport number and confirm.', done: 'booking.checkIn' },
      { text: 'Under Leaving today, take the payment on the bill.', done: 'payment.add' },
      { text: 'Check the guest out. The room goes to housekeeping by itself.', done: 'booking.checkOut' },
    ],
  },
  bookings: {
    name: 'Bookings', icon: LuCalendarDays,
    steps: [
      { text: 'Look at the table to see how many rooms are left each night.' },
      { text: 'Press New booking, or press a night in the table to start from that date.' },
      { text: 'Enter the guest and save. The free rooms update at once.', done: 'booking.create' },
    ],
  },
  rooms: {
    name: 'Rooms', icon: LuBedDouble,
    steps: [
      { text: 'Each key is a room. The colour and the word show its state.' },
      { text: 'Press a room to see the guest, notes and what you can do.' },
      { text: 'Move a guest to another ready room if needed.', done: 'booking.move' },
    ],
  },
  bills: {
    name: 'Guest bills', icon: LuReceipt,
    steps: [
      { text: 'Choose a guest to open the bill.' },
      { text: 'Add a charge such as laundry.', done: 'charge.add' },
      { text: 'Record a payment, then print the bill.', done: 'payment.add' },
    ],
  },
  housekeeping: {
    name: 'Housekeeping', icon: LuBrush,
    steps: [
      { text: 'Take the first room. Rooms for guests arriving today come first.' },
      { text: 'Press Start cleaning.', done: 'room.start' },
      { text: 'Tick each step, then press Room is clean. The front desk sees it at once.', done: 'room.finish' },
    ],
  },
  restaurant: {
    name: 'Restaurant', icon: LuUtensils,
    steps: [
      { text: 'Choose the table or room, then press the dishes.' },
      { text: 'Send the order. The kitchen ticket and the stock update together.', done: 'order.create' },
      { text: 'Move the ticket from cooking to served.', done: 'order.advance' },
      { text: 'Take the payment or put it on the room bill.', done: 'order.settle' },
    ],
  },
  store: {
    name: 'Store', icon: LuPackage,
    steps: [
      { text: 'Items below their minimum are at the top.' },
      { text: 'Press Order what is low. One order per supplier is made for you.', done: 'po.createLow' },
      { text: 'When goods arrive, press Goods received. The stock goes up.', done: 'po.receive' },
      { text: 'After counting a shelf, enter the real quantity.', done: 'stock.count' },
    ],
  },
  audit: {
    name: 'Night audit', icon: LuMoonStar,
    steps: [
      { text: 'Work through the open items until every line is done.' },
      { text: 'Check the figures of the day.' },
      { text: 'Close the day. Room nights are added to every bill.', done: 'day.close' },
    ],
  },
  staff: {
    name: 'Attendance and payroll', icon: LuCalendarCheck,
    steps: [
      { text: 'Mark each person for today.', done: 'attendance.set' },
      { text: 'The payroll of the month updates from these marks.' },
    ],
  },
  overview: {
    name: 'Overview', icon: LuChartColumn,
    steps: [
      { text: 'See tonight at a glance and what needs attention.' },
      { text: 'Point at a day in the chart to see its figures.' },
    ],
  },
  outside: {
    name: 'Work outside the ERP', icon: LuBookOpen,
    steps: [
      { text: 'Compare the tasks: a high share means the ERP does not fit that task yet.' },
      { text: 'Read the main reason, then fix the screen or add the missing field.' },
      { text: 'Staff can tell you with Did it outside. No name is stored.', done: 'outside.report' },
    ],
  },
  reports: {
    name: 'Reports and forms', icon: LuFileText,
    steps: [
      { text: 'Choose what the report is about and tick the columns.' },
      { text: 'Save the layout under a name to use it again.', done: 'report.save' },
      { text: 'Print it or download it for Excel.' },
    ],
  },
  fields: {
    name: 'Fields and checklists', icon: LuListPlus,
    steps: [
      { text: 'Think of what staff still write in a register.' },
      { text: 'Add it as a field. It appears on the screen at once.', done: 'field.add' },
      { text: 'Change the housekeeping checklist in the same way.', done: 'checklist.add' },
    ],
  },
  problems: {
    name: 'Problems', icon: LuWrench,
    steps: [
      { text: 'Report a problem in your own words.', done: 'problem.report' },
      { text: 'Everyone can see its status and how long it has been open.' },
    ],
  },
  research: { name: 'About the research', icon: LuCircleHelp, steps: [] },
};

/** Task-based screens: each role sees only the steps for its own work. The first one is its home. */
export const ROLES = [
  { id: 'front', name: 'Front office', icon: LuConciergeBell, screens: ['desk', 'bookings', 'rooms', 'bills'] },
  { id: 'housekeeping', name: 'Housekeeping', icon: LuBrush, screens: ['housekeeping'] },
  { id: 'restaurant', name: 'Restaurant and kitchen', icon: LuUtensils, screens: ['restaurant'] },
  { id: 'store', name: 'Store and purchasing', icon: LuPackage, screens: ['store'] },
  { id: 'accounts', name: 'Accounts and night audit', icon: LuReceipt, screens: ['audit', 'bills', 'reports'] },
  { id: 'hr', name: 'HR', icon: LuUsers, screens: ['staff'] },
  { id: 'manager', name: 'Management', icon: LuClipboardList, screens: ['overview', 'outside', 'reports', 'fields', 'rooms'] },
];

/** Open to every role. */
export const SHARED_SCREENS = ['problems', 'research'];

export const roleById = (id) => ROLES.find((role) => role.id === id) ?? ROLES[0];
export const roleCanOpen = (roleId, screen) => SHARED_SCREENS.includes(screen) || roleById(roleId).screens.includes(screen);
/** The current role when it owns the screen, otherwise the first role that does. */
export const roleForScreen = (screen, current) =>
  roleCanOpen(current, screen) ? current : (ROLES.find((role) => role.screens.includes(screen))?.id ?? current);
