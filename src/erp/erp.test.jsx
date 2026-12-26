import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import App from '../App';
import * as catalog from './data/catalog';
import * as research from './data/research';
import { ROLES, SCREENS } from './data/roles';
import { createSeed } from './data/seed';
import { bn } from './lib/bn';
import { applyCommand, auditBlockers, dayFigures, DomainError, folioOf, hasSpace, itemsToOrder, payrollFor, readyRooms, roomsLeft } from './lib/engine';
import { makeI18n } from './lib/i18n';
import { outsideByTask } from './lib/outside';
import { isOverdue } from './lib/problems';
import { REPORT_SOURCES, toCsv } from './lib/reports';
import { search } from './lib/search';
import { dispatch, getSnapshot, receiveChannelBooking, reloadFromStorage, resolveConflict, setConnected, setPractice } from './lib/store';

const TODAY = '2026-12-26';
let count = 0;
const run = (db, type, payload = {}) => applyCommand(db, { id: `t${(count += 1)}`, at: '2026-12-26T10:00:00.000Z', type, payload });
const guest = (db, name) => db.bookings.find((item) => item.guest === name);
const stay = (over) => ({ guest: 'Test Guest', type: 'standard', checkIn: TODAY, checkOut: '2026-12-28', adults: 1, ...over });

describe('hotel rules', () => {
  let db;
  beforeEach(() => {
    db = createSeed(TODAY);
  });

  it('never changes the database it was given', () => {
    const before = JSON.stringify(db);
    run(db, 'booking.create', stay());
    expect(JSON.stringify(db)).toBe(before);
  });

  it('seeds a consistent hotel: no overbooking and one guest per room', () => {
    const taken = db.bookings.filter((item) => item.status === 'in-house').map((item) => item.roomId);
    expect(new Set(taken).size).toBe(taken.length);
    for (const item of db.bookings.filter((entry) => entry.roomId)) expect(db.rooms.find((room) => room.id === item.roomId).type).toBe(item.type);
    for (const type of catalog.ROOM_TYPES) {
      for (let day = 0; day < 14; day += 1) expect(roomsLeft(db, type.id, `2027-01-${String(day + 1).padStart(2, '0')}`)).toBeGreaterThanOrEqual(0);
      expect(roomsLeft(db, type.id, TODAY)).toBeGreaterThanOrEqual(0);
    }
  });

  it('refuses a booking when the room type is full', () => {
    const left = roomsLeft(db, 'suite', TODAY);
    for (let index = 0; index < left; index += 1) db = run(db, 'booking.create', stay({ type: 'suite', checkOut: '2026-12-27' }));
    expect(hasSpace(db, 'suite', TODAY, '2026-12-27')).toBe(false);
    expect(() => run(db, 'booking.create', stay({ type: 'suite', checkOut: '2026-12-27' }))).toThrow(DomainError);
  });

  it.each([
    [{ guest: ' ' }, /guest name/],
    [{ checkOut: TODAY }, /after check-in/],
    [{ checkIn: '2026-12-01' }, /in the past/],
    [{ checkOut: '' }, /after check-in/],
  ])('refuses bad booking input %j', (over, message) => {
    expect(() => run(db, 'booking.create', stay(over))).toThrow(message);
  });

  it('checks a guest in to a clean room, bills the night at closing and frees the room at check-out', () => {
    const { id } = guest(db, 'Kamal Uddin');
    expect(() => run(db, 'booking.checkIn', { bookingId: id, roomId: '106', idNumber: 'X' })).toThrow(/not clean/);
    expect(() => run(db, 'booking.checkIn', { bookingId: id, roomId: '102', idNumber: '' })).toThrow(/NID/);
    db = run(db, 'booking.checkIn', { bookingId: id, roomId: '102', idNumber: 'X' });
    expect(() => run(db, 'booking.checkOut', { bookingId: id })).toThrow(/room night/);
    db = run(db, 'charge.add', { bookingId: id, label: 'Room night' });
    expect(() => run(db, 'charge.add', { bookingId: id, label: 'Room night' })).toThrow(/already on the bill/);
    expect(folioOf(db, id).balance).toBe(4500);
    db = run(db, 'payment.add', { bookingId: id, method: 'Cash', amount: 5000 });
    expect(() => run(db, 'booking.checkOut', { bookingId: id })).toThrow(/refund/);
    expect(() => run(db, 'payment.add', { bookingId: id, method: 'Cash', amount: 501, refund: true })).toThrow(/more than/);
    db = run(db, 'payment.add', { bookingId: id, method: 'Cash', amount: 500, refund: true });
    db = run(db, 'booking.checkOut', { bookingId: id });
    expect(db.rooms.find((room) => room.id === '102')).toMatchObject({ state: 'dirty', checked: [] });
  });

  it('needs the whole checklist before a room is clean', () => {
    db = run(db, 'room.start', { roomId: '106' });
    expect(() => run(db, 'room.finish', { roomId: '106' })).toThrow(/checklist/);
    for (const item of db.checklist) db = run(db, 'room.check', { roomId: '106', itemId: item.id, done: true });
    db = run(db, 'room.finish', { roomId: '106' });
    expect(readyRooms(db, 'standard').map((room) => room.id)).toContain('106');
  });

  it('puts one restaurant order on the kitchen list, the stock and the room bill', () => {
    const rice = db.stock.find((item) => item.id === 'rice').qty;
    const { id } = guest(db, 'Sadia Islam');
    const before = folioOf(db, id).charged;
    db = run(db, 'order.create', { place: 'room:301', roomId: '301', items: [{ menuId: 'biryani', qty: 2 }] });
    const order = db.orders.at(-1);
    expect(db.stock.find((item) => item.id === 'rice').qty).toBeCloseTo(rice - 0.4);
    expect(() => run(db, 'order.settle', { orderId: order.id, method: 'room' })).toThrow(/Serve/);
    for (const from of ['new', 'preparing', 'ready']) db = run(db, 'order.advance', { orderId: order.id, from });
    db = run(db, 'order.settle', { orderId: order.id, method: 'room' });
    expect(folioOf(db, id).charged).toBe(before + 780);
    expect(dayFigures(db).foodRevenue).toBe(780);
  });

  it('orders low stock once and adds it on delivery', () => {
    expect(itemsToOrder(db).map((item) => item.id).sort()).toEqual(['flour', 'soap', 'tea']); // chicken is already on order
    db = run(db, 'po.createLow');
    expect(db.purchaseOrders.filter((po) => po.status === 'sent')).toHaveLength(3);
    expect(() => run(db, 'po.createLow')).toThrow(/Nothing/);
    const po = db.purchaseOrders.at(-1);
    db = run(db, 'po.receive', { poId: po.id });
    expect(() => run(db, 'po.receive', { poId: po.id })).toThrow(/already received/);
  });

  it('closes the day only when nothing is open, and posts each room night once', () => {
    expect(() => run(db, 'day.close')).toThrow(/open items/);
    const { arrivals, departures, orders } = auditBlockers(db);
    for (const item of arrivals) db = run(db, 'booking.cancel', { bookingId: item.id, noShow: true });
    for (const item of departures) db = run(db, 'booking.extend', { bookingId: item.id });
    for (const order of orders) {
      let { status } = order;
      while (status !== 'served') {
        db = run(db, 'order.advance', { orderId: order.id, from: status });
        ({ status } = db.orders.find((entry) => entry.id === order.id));
      }
      db = run(db, 'order.settle', { orderId: order.id, method: 'Cash' });
    }
    const early = guest(db, 'Priya Sen').id;
    db = run(db, 'charge.add', { bookingId: early, label: 'Room night' });
    const figures = dayFigures(db);
    db = run(db, 'day.close');
    expect(db.businessDate).toBe('2026-12-27');
    expect(db.audits.at(-1)).toEqual(figures);
    const posted = db.charges.filter((line) => line.kind === 'room' && line.date === TODAY);
    expect(posted).toHaveLength(figures.roomsSold);
    expect(posted.reduce((sum, line) => sum + line.amount, 0)).toBe(figures.roomRevenue);
    expect(posted.filter((line) => line.bookingId === early)).toHaveLength(1);
  });

  it('takes one thirtieth off the salary per absent day', () => {
    const person = { id: 'S1', salary: 30000 };
    const attendance = { '2026-12-01': { S1: 'Absent' }, '2026-12-02': { S1: 'Late' }, '2026-11-30': { S1: 'Absent' } };
    expect(payrollFor({ attendance }, person, '2026-12')).toMatchObject({ absent: 1, present: 1, late: 1, deduction: 1000, net: 29000 });
  });

  it('counts outside work per task and stores nothing about the person', () => {
    db = run(db, 'outside.report', { task: 'store', reason: catalog.OUTSIDE_REASONS[0], name: 'Rakib', role: 'front' });
    expect(Object.keys(db.outside.at(-1)).sort()).toEqual(['date', 'id', 'reason', 'task']);
    expect(outsideByTask(db)[0]).toMatchObject({ id: 'store', outside: 10, inside: 23 });
  });

  it('marks a problem overdue after the agreed repair time', () => {
    const problem = { impact: 'blocks', status: 'open', at: '2026-12-20T00:00:00Z', fixedAt: null };
    expect(isOverdue(problem, Date.parse('2026-12-20T20:00:00Z'))).toBe(false);
    expect(isOverdue(problem, Date.parse('2026-12-22T00:00:00Z'))).toBe(true);
  });

  it('shows added fields in reports and keeps formulas out of Excel', () => {
    db = run(db, 'field.add', { entity: 'booking', type: 'text', label: 'Car plate' });
    expect(REPORT_SOURCES.bookings.columns(db).at(-1).field.label).toBe('Car plate');
    expect(toCsv(['a', 'b'], [['=1+1', 'x, "y"'], [-5, '']])).toBe('a,b\r\n\'=1+1,"x, ""y"""\r\n-5,');
  });

  it('finds guests, bills and rooms from one query', () => {
    const i18n = makeI18n('en');
    expect(search(db, 'rafiq', i18n).map((item) => item.kind)).toEqual(['Guest', 'Room', 'Bill']);
    expect(search(db, '303', i18n).map((item) => item.kind)).toEqual(expect.arrayContaining(['Room', 'Guest', 'Bill']));
    expect(search(db, '  ', i18n)).toEqual([]);
  });
});

describe('research figures', () => {
  it('match the shares printed in Table 4.3', () => {
    for (const { erp, both, outside, share } of Object.values(research.TASK_SURVEY))
      expect((((both + outside) / (erp + both + outside)) * 100).toFixed(1)).toBe(share.toFixed(1));
    expect(Object.keys(research.TASK_SURVEY)).toEqual(catalog.TASKS.map((task) => task.id));
  });
});

describe('Bengali', () => {
  it('has a translation for every string on screen', () => {
    const files = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((item) => (item.isDirectory() ? files(join(dir, item.name)) : join(dir, item.name)));
    const keys = new Set();
    for (const file of files('src/erp').filter((name) => /\.jsx?$/.test(name) && !name.includes('.test.'))) {
      const code = readFileSync(file, 'utf8');
      for (const pattern of [/\b(?:t|fail)\(\s*'((?:[^'\\]|\\.)+)'/g, /\bmessage: '([^']+)'/g, /\brun\([^)]*?, '([A-Z{][^']+)'/g])
        for (const [, key] of code.matchAll(pattern)) keys.add(key);
    }
    const seed = createSeed(TODAY);
    const collect = (value) => {
      if (Array.isArray(value)) value.forEach(collect);
      else if (value && typeof value === 'object')
        for (const [key, item] of Object.entries(value)) {
          if (['name', 'label', 'text', 'action', 'unit', 'issue', 'feature', 'built', 'test'].includes(key) && typeof item === 'string') {
            if (!/^(search|help|language)$/.test(item)) keys.add(item);
          }
          else if (typeof item !== 'function') collect(item);
        }
    };
    [catalog.ROOM_TYPES, catalog.TASKS, catalog.ROOM_STATES, catalog.BOOKING_STATES, catalog.ORDER_STATES, catalog.IMPACTS, catalog.PROBLEM_STATES,
      catalog.FIELD_ENTITIES, catalog.FIELD_TYPES, catalog.MENU, research.BARRIERS, research.FEATURES, ROLES.map(({ name }) => ({ name })),
      Object.values(SCREENS).map(({ name, steps }) => ({ name, steps })), seed.stock, seed.fields, seed.checklist,
      Object.values(REPORT_SOURCES).flatMap((source) => [{ name: source.name }, ...source.columns({ ...seed, fields: [] })])].forEach(collect);
    [catalog.SOURCES, catalog.PAYMENT_METHODS, catalog.EXTRA_CHARGES, catalog.OUTSIDE_REASONS, catalog.ATTENDANCE_STATES, seed.staff.map((person) => person.department)]
      .flat().forEach((key) => keys.add(key));
    expect(keys.size).toBeGreaterThan(300);
    expect([...keys].filter((key) => !bn[key])).toEqual([]);
  });

  it('formats numbers and names in the chosen language', () => {
    expect(makeI18n('bn').t('Room {room}', { room: '301' })).toBe('রুম 301');
    expect(makeI18n('bn').money(12500)).toBe('৳১২,৫০০');
    expect(makeI18n('en').t('{n} rooms ready', { n: 1 })).toBe('1 room ready');
    expect(makeI18n('en').t('{n} rooms ready', { n: 11 })).toBe('11 rooms ready');
  });
});

describe('offline work', () => {
  const booking = (name, type = 'standard') => {
    const date = getSnapshot().db.businessDate;
    return { guest: name, type, checkIn: date, checkOut: new Date(Date.parse(date) + 86_400_000).toISOString().slice(0, 10) };
  };
  beforeEach(() => {
    setPractice(false);
    localStorage.clear();
    reloadFromStorage();
  });

  it('keeps changes on the device and syncs them later', () => {
    setConnected(false);
    expect(dispatch('booking.create', booking('Offline Guest'))).toEqual({ ok: true, queued: true });
    expect(getSnapshot()).toMatchObject({ online: false, pending: 1 });
    reloadFromStorage(); // The queue survives a page reload.
    expect(guest(getSnapshot().db, 'Offline Guest')).toBeTruthy();
    expect(setConnected(true)).toEqual({ synced: 1, conflicts: 0 });
    expect(getSnapshot().pending).toBe(0);
    expect(guest(getSnapshot().db, 'Offline Guest')).toBeTruthy();
  });

  it('refuses to close the day and refuses bad input while offline', () => {
    setConnected(false);
    expect(dispatch('day.close').message).toMatch(/needs a connection/);
    expect(dispatch('booking.create', booking('')).ok).toBe(false);
    expect(getSnapshot().pending).toBe(0);
  });

  it('turns a clash with another device into a conflict instead of an overbooking', () => {
    expect(roomsLeft(getSnapshot().db, 'suite', getSnapshot().db.businessDate)).toBe(1);
    setConnected(false);
    dispatch('booking.create', booking('Offline Guest', 'suite'));
    const other = receiveChannelBooking();
    expect(other.type).toBe('suite');
    expect(guest(getSnapshot().db, other.guest)).toBeUndefined(); // Not visible before the sync.
    expect(setConnected(true)).toEqual({ synced: 0, conflicts: 1 });

    const { db, conflicts } = getSnapshot();
    expect(guest(db, other.guest)).toBeTruthy();
    expect(guest(db, 'Offline Guest')).toBeUndefined();
    expect(resolveConflict(conflicts[0].command.id, 'retry').ok).toBe(false);
    dispatch('booking.cancel', { bookingId: guest(db, other.guest).id });
    expect(resolveConflict(conflicts[0].command.id, 'retry').ok).toBe(true);
    expect(getSnapshot().conflicts).toEqual([]);
    expect(guest(getSnapshot().db, 'Offline Guest')).toBeTruthy();
  });

  it('throws practice changes away', () => {
    setPractice(true);
    dispatch('booking.create', booking('Practice Guest'));
    expect(guest(getSnapshot().db, 'Practice Guest')).toBeTruthy();
    setPractice(false);
    expect(guest(getSnapshot().db, 'Practice Guest')).toBeUndefined();
  });
});

describe('screens', () => {
  const open = async (path) => {
    act(() => reloadFromStorage());
    window.history.replaceState(null, '', path);
    render(<App />);
    return screen.findByRole('main', {}, { timeout: 10_000 });
  };

  it('starts with the roles and opens only the screens of the chosen one', async () => {
    await open('/erp');
    await userEvent.click(screen.getByRole('button', { name: /^Housekeeping/ }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Housekeeping' })).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: 'Screens' });
    expect(within(nav).getAllByRole('link').map((link) => link.textContent)).toEqual(['Housekeeping', 'Problems', 'About the research']);
  }, 20_000);

  it('checks a guest in from the front desk', async () => {
    await open('/erp/desk');
    await userEvent.click(screen.getByRole('button', { name: /^Check in.*Kamal Uddin/ }));
    const dialog = screen.getByRole('dialog', { name: 'Kamal Uddin' });
    await userEvent.type(within(dialog).getByLabelText(/NID or passport/), 'DEMO');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Check in' }));
    expect(guest(getSnapshot().db, 'Kamal Uddin').status).toBe('in-house');
    expect(within(dialog).getByText('In house')).toBeInTheDocument();
  }, 20_000);

  it('offers the right role when a screen belongs to someone else, and switches language', async () => {
    await open('/erp/audit');
    await userEvent.click(screen.getByRole('button', { name: 'Work as Accounts and night audit' }));
    expect(screen.getByRole('heading', { name: 'Figures of the day' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'বাংলা' }));
    expect(screen.getByRole('heading', { level: 1, name: 'নাইট অডিট' })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('bn');
  }, 20_000);

  it.each(Object.keys(SCREENS))('renders /erp/%s in both languages', async (id) => {
    const role = ROLES.find((item) => item.screens.includes(id))?.id ?? 'front';
    const { live } = JSON.parse(localStorage.getItem('khata:v1') ?? '{}');
    localStorage.setItem('khata:v1', JSON.stringify({ live, role, lang: 'en' }));
    await open(`/erp/${id}`);
    expect(screen.getByRole('heading', { level: 1, name: SCREENS[id].name })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'বাংলা' }));
    expect(screen.getByRole('heading', { level: 1, name: bn[SCREENS[id].name] })).toBeInTheDocument();
  }, 20_000);

  it('shows the 404 page for an unknown screen', async () => {
    await open('/erp/nothing-here');
    expect(await screen.findByRole('heading', { name: /wandered off/i })).toBeInTheDocument();
  });
});
