/** Calendar helpers on 'YYYY-MM-DD' strings. UTC maths keeps them free of time-zone drift. */
const DAY = 86_400_000;

export const toDate = (iso) => new Date(`${iso}T00:00:00Z`);
export const addDays = (iso, days) => new Date(toDate(iso).getTime() + days * DAY).toISOString().slice(0, 10);
export const nightsBetween = (from, to) => Math.round((toDate(to) - toDate(from)) / DAY);

/** Today on the user's own calendar, which can differ from the UTC date. */
export function localToday(now = new Date()) {
  const pad = (value) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
