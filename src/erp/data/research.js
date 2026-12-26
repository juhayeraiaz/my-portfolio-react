/** Figures from the thesis. Table and figure numbers are kept so each one can be checked. */

export const THESIS = {
  title: 'Digital Transformation and ERP Adoption Barriers in Hospitality Management: An Explainable Machine Learning Approach',
  authors: ['Mohammad Shoriful Islam', 'Juhayer Aiaz', 'Mst. Iftesam Choity', 'Siam Hossain Sifat'],
  supervisor: 'Oishika Khair Esha',
  school: 'Department of Computer Science and Engineering, Sonargaon University',
  date: 'January 2027',
};

/** Table 4.3, N = 110: respondents per answer. `share` is off-ERP work as % of known answers. */
export const TASK_SURVEY = {
  reservations: { erp: 46, both: 52, outside: 7, share: 56.2 },
  checkin: { erp: 48, both: 45, outside: 13, share: 54.7 },
  rooms: { erp: 47, both: 43, outside: 16, share: 55.7 },
  housekeeping: { erp: 50, both: 37, outside: 17, share: 51.9 },
  fnb: { erp: 47, both: 45, outside: 14, share: 55.7 },
  bills: { erp: 46, both: 43, outside: 14, share: 55.3 },
  audit: { erp: 43, both: 44, outside: 18, share: 59.0 },
  store: { erp: 43, both: 47, outside: 16, share: 59.4 },
  staff: { erp: 45, both: 45, outside: 17, share: 57.9 },
  reports: { erp: 49, both: 44, outside: 11, share: 52.9 },
};

/** Fig. 4.2, question D1, n = 109, up to three answers. */
export const BARRIERS = [
  { name: 'The screens do not match how I work', share: 49.5 },
  { name: 'It is hard to use or confusing', share: 34.9 },
  { name: 'It is slow or often down', share: 26.6 },
  { name: 'Internet or power problems', share: 23.9 },
  { name: 'I cannot find the information I need', share: 16.5 },
  { name: 'It asks for too much data entry', share: 14.7 },
  { name: 'I did not get enough training', share: 12.8 },
  { name: 'Problems take too long to fix', share: 9.2 },
  { name: 'It does not connect with other systems', share: 5.5 },
  { name: 'Not enough computers or devices', share: 0.9 },
];

/** Table 6.1: issue, feature and test, with the screen that shows the feature here. */
export const FEATURES = [
  { issue: 'Screens do not match the work (49.5%) or are hard to use (34.9%)', feature: 'Task-based screens for each role', built: 'Each role opens on its own work. Nothing else is in the menu.', test: 'Task time and errors', screen: 'desk' },
  { issue: 'The ERP has no place for the information (33.3%)', feature: 'Fields and checklists the hotel adds itself', built: 'A new field appears on the screen at once, without the vendor.', test: 'Number of outside records (D2)', screen: 'fields' },
  { issue: 'Slow or down (26.6%), internet or power problems (23.9%)', feature: 'Offline mode that synchronises later', built: 'Work goes on offline. Clashes are shown to a person after reconnecting.', test: 'Work lost or moved to paper in outages', screen: 'bookings' },
  { issue: 'Housekeeping checklists (35.8%) and room boards (31.1%) kept outside', feature: 'Mobile housekeeping and room status', built: 'A phone screen with one room, one checklist and one large button.', test: 'Off-ERP share of these two tasks (B1)', screen: 'housekeeping' },
  { issue: 'Too much data entry (14.7%), poor connections (5.5%)', feature: 'Connections to channels, POS and suppliers', built: 'One restaurant order updates kitchen, room bill and stock. Channels are simulated.', test: 'Number of repeated entries', screen: 'restaurant' },
  { issue: 'Information is hard to find (16.5%)', feature: 'One search box', built: 'Guests, rooms, bills, orders and stock in one place. Press / to open it.', test: 'Search time', action: 'search' },
  { issue: 'Managers want other formats (10.5%), rules require paper (8.6%)', feature: 'Configurable reports and printable forms', built: 'Choose columns, save the layout, print or export. Forms print from the same record.', test: 'Reports prepared outside the ERP', screen: 'reports' },
  { issue: 'Under two hours of training (52.4%)', feature: 'Guided help and practice mode', built: 'Every screen has its steps, and practice changes are thrown away.', test: 'Training hours, support requests', action: 'help' },
  { issue: 'Fixes take over a week or never come (30.2%)', feature: 'Problem reports with tracking', built: 'Everyone sees the status, the agreed repair time and what is overdue.', test: 'Repair time (E5)', screen: 'problems' },
  { issue: 'Prefer Bengali or accept either language (24.1%)', feature: 'Bengali and English interface', built: 'The whole interface switches, including numbers and dates.', test: 'Use of each language, user rating', action: 'language' },
  { issue: 'Worry about being monitored (34.5%)', feature: 'Dashboard by task, never by person', built: 'Outside work is counted per task. No name is stored, so none can be shown.', test: 'C24 and B1 before and after', screen: 'outside' },
];
