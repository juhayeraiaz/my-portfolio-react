import { bn } from './bn';
import { toDate } from './dates';

const fill = (template, params) =>
  params ? template.replace(/\{(\w+)\}/g, (match, key) => (key in params ? params[key] : match)) : template;

const cache = {};

/**
 * Text and number helpers for one language. English strings are the keys, so a missing
 * translation shows readable English. A test checks that no translation is missing.
 */
export function makeI18n(lang) {
  if (cache[lang]) return cache[lang];
  const locale = lang === 'bn' ? 'bn-BD' : 'en-GB';
  const numbers = new Intl.NumberFormat(lang === 'bn' ? 'bn-BD' : 'en-IN', { maximumFractionDigits: 2 });
  const day = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const longDay = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' });
  const n = (value) => numbers.format(value);

  const t = (key, params) => {
    const show = (value) => (typeof value === 'number' ? n(value) : (lang === 'bn' && bn[value]) || value);
    const translated = params && Object.fromEntries(Object.entries(params).map(([name, value]) => [name, show(value)]));
    const result = fill((lang === 'bn' && bn[key]) || key, translated);
    return lang === 'bn' || !params ? result : result.replace(/\b1 ((?:open |offline )?)(night|room|guest|item|day|change|order|problem)s\b/g, '1 $1$2').replace(/\b1 people\b/, '1 person');
  };

  return (cache[lang] = {
    lang,
    t,
    n,
    /** Amount in taka. */
    money: (value) => `${value < 0 ? '−' : ''}৳${n(Math.abs(value))}`,
    percent: (value) => `${n(Math.round(value * 10) / 10)}%`,
    day: (iso) => day.format(toDate(iso)),
    longDay: (iso) => longDay.format(toDate(iso)),
    weekday: (iso) => weekday.format(toDate(iso)),
    /** Fields and checklist steps carry their own optional Bengali label. */
    label: (item) => (lang === 'bn' && (item.labelBn || bn[item.label])) || item.label,
    /** "Room 301" and "Table 2" as stored on an order. */
    place: (value) => {
      const [word, ...rest] = value.split(' ');
      return `${t(word)} ${rest.join(' ')}`;
    },
  });
}
