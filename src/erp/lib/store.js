/**
 * Local-first store.
 *
 * `server` stands in for the shared hotel database and `outbox` for the changes made on this
 * device while offline. `base` is the last server copy this device saw before it lost the
 * connection, so offline the screens show base + outbox. On reconnect the
 * outbox is replayed on the newest server data; a change that no longer fits becomes a
 * conflict for a person to resolve, and is never dropped silently.
 *
 * This demo has no backend: both halves live in this browser. A real one would replace the
 * two places that assign `session.server`.
 */
import { useSyncExternalStore } from 'react';
import { createSeed } from '../data/seed';
import { addDays, localToday } from './dates';
import { applyCommand, DomainError, hasSpace } from './engine';

export const STORAGE_KEY = 'khata:v1';

/** Closing the day needs everybody's entries, so it cannot run on one offline device. */
const NEEDS_CONNECTION = new Set(['day.close']);

const newSession = (server) => ({ server, base: null, outbox: [], conflicts: [] });
const freshState = () => ({
  live: newSession(createSeed(localToday())),
  connected: true,
  role: 'front',
  lang: 'en',
});

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved?.live?.server?.businessDate && Array.isArray(saved.live.outbox)) return { ...freshState(), ...saved };
  } catch {
    // Unreadable or blocked storage: start with a fresh demo hotel.
  }
  return freshState();
}

let state = load();
/** Practice mode works on a copy that is never saved. */
let practice = null;
/** Command types run in this visit; guided help ticks its steps from it. */
let recent = [];
let snapshot = null;
const listeners = new Set();

const session = () => practice ?? state.live;
const isOnline = () => state.connected && navigator.onLine !== false;
const replay = ({ server, base, outbox }) => outbox.reduce(applyCommand, base ?? server);
const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

function buildSnapshot() {
  const { outbox, conflicts } = session();
  return {
    db: replay(session()),
    pending: outbox.length,
    conflicts,
    online: isOnline(),
    practice: Boolean(practice),
    role: state.role,
    lang: state.lang,
    recent,
  };
}

function emit({ save = true } = {}) {
  snapshot = null;
  if (save) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage full or blocked: the demo keeps working until the tab closes.
    }
  }
  listeners.forEach((listener) => listener());
}

function sync(target) {
  let { server } = target;
  const conflicts = [...target.conflicts];
  for (const command of target.outbox) {
    try {
      server = applyCommand(server, command);
    } catch (error) {
      if (!(error instanceof DomainError)) throw error;
      conflicts.push({ command, message: error.message, params: error.params });
    }
  }
  Object.assign(target, { server, base: null, outbox: [], conflicts });
}

/** Syncs when connected; otherwise pins the data this device last saw. */
function followConnection() {
  for (const target of [state.live, practice]) {
    if (!target) continue;
    if (isOnline()) sync(target);
    else target.base ??= target.server;
  }
}

followConnection();

/** Runs a command. Returns { ok, queued } or { ok: false, message, params }. */
export function dispatch(type, payload) {
  const target = session();
  const command = { id: newId(), at: new Date().toISOString(), type, payload };
  const online = isOnline();
  if (!online && NEEDS_CONNECTION.has(type))
    return { ok: false, message: 'Closing the day needs a connection, so that every entry is included.', params: {} };
  try {
    if (online) {
      target.server = applyCommand(target.server, command);
    } else {
      applyCommand(replay(target), command); // Refuse bad input now, not at sync time.
      target.outbox = [...target.outbox, command];
    }
  } catch (error) {
    if (error instanceof DomainError) return { ok: false, message: error.message, params: error.params };
    throw error;
  }
  recent = [...recent.slice(-49), type];
  emit();
  return { ok: true, queued: !online };
}

export function setConnected(connected) {
  state.connected = connected;
  const { conflicts } = session();
  const waiting = session().outbox.length;
  followConnection();
  emit();
  return { synced: waiting - (session().conflicts.length - conflicts.length), conflicts: session().conflicts.length - conflicts.length };
}

export function resolveConflict(commandId, action) {
  const target = session();
  const conflict = target.conflicts.find((item) => item.command.id === commandId);
  if (!conflict) return { ok: true };
  if (action === 'retry') {
    const result = dispatch(conflict.command.type, conflict.command.payload);
    if (!result.ok) return result;
  }
  target.conflicts = target.conflicts.filter((item) => item !== conflict);
  emit();
  return { ok: true };
}

const CHANNEL_GUESTS = ['Maria Lopez', 'Anwar Kabir', 'Chen Wei', 'Sharmin Sultana', 'Tom Becker', 'Nadia Rahim'];

/**
 * A reservation from an online channel lands on the server, whether this device is
 * connected or not. While offline it asks for a suite tonight: the likeliest clash.
 */
export function receiveChannelBooking() {
  const target = session();
  const { server } = target;
  const today = server.businessDate;
  const guest = CHANNEL_GUESTS[server.counters.booking % CHANNEL_GUESTS.length];
  const source = server.counters.booking % 2 ? 'Booking.com' : 'Agoda';
  for (const [type, from] of [
    ...(isOnline() ? [['deluxe', 1]] : [['suite', 0]]),
    ['deluxe', 0], ['standard', 0], ['standard', 1], ['deluxe', 4], ['suite', 5], ['standard', 6], ['standard', 10], ['standard', 20],
  ]) {
    const stay = { type, checkIn: addDays(today, from), checkOut: addDays(today, from + 1) };
    if (!hasSpace(server, type, stay.checkIn, stay.checkOut)) continue;
    target.server = applyCommand(server, {
      id: newId(),
      at: new Date().toISOString(),
      type: 'booking.create',
      payload: { guest, source, adults: 2, ...stay },
    });
    emit();
    return { ok: true, guest, source, ...stay };
  }
  return { ok: false };
}

export function setPractice(on) {
  practice = on ? newSession(replay(state.live)) : null;
  followConnection();
  recent = [];
  emit();
}

export function setPreference(patch) {
  state = { ...state, ...patch };
  emit();
}

export function clearRecent() {
  recent = [];
  emit({ save: false });
}

export function resetDemo() {
  const { role, lang } = state;
  state = { ...freshState(), role, lang };
  practice = null;
  followConnection();
  recent = [];
  emit();
}

/** Forget everything in memory and read storage again (another tab, or a test). */
export function reloadFromStorage() {
  state = load();
  followConnection();
  emit({ save: false });
}

if (typeof window !== 'undefined') {
  const onConnectionChange = () => {
    followConnection();
    emit();
  };
  window.addEventListener('online', onConnectionChange);
  window.addEventListener('offline', onConnectionChange);
  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY) reloadFromStorage();
  });
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const getSnapshot = () => (snapshot ??= buildSnapshot());
export const useStore = () => useSyncExternalStore(subscribe, getSnapshot);
