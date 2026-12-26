import { useEffect, useMemo, useRef, useState } from 'react';
import {
  LuCheck, LuCircleHelp, LuCloud, LuCloudOff, LuGraduationCap, LuNotebookPen, LuSearch, LuTriangleAlert, LuWrench,
} from 'react-icons/lu';
import { Link, NavLink } from 'react-router-dom';
import { ThemeToggle } from '../../components/ui/ThemeToggle';
import { toast } from '../../lib/toast';
import { Dialog, Field, PageHead } from './ui';
import SearchBox from './SearchBox';
import { LanguageSwitch } from '../screens/Start';
import { OUTSIDE_REASONS, TASKS } from '../data/catalog';
import { roleById, roleCanOpen, roleForScreen, ROLES, SCREENS, SHARED_SCREENS } from '../data/roles';
import { ShellContext, useErp } from '../lib/context';
import { clearRecent, resolveConflict, setConnected, setPractice, setPreference } from '../lib/store';

const isTyping = (target) => target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);

export default function Shell({ screen, children }) {
  const { t, role: roleId, practice, online, pending, conflicts, go } = useErp();
  const [panel, setPanel] = useState(null); // 'search' | 'help' | 'outside' | 'sync'
  const role = roleById(roleId);
  const nav = useRef(null);
  const close = () => setPanel(null);

  // On a phone the screens are one scrolling row: keep the open one in view.
  useEffect(() => {
    const active = nav.current?.querySelector('[aria-current="page"]');
    if (active) nav.current.scrollLeft = active.offsetLeft - nav.current.offsetLeft - 16;
  }, [screen, roleId]);

  useEffect(() => {
    const onKeyDown = (event) => {
      const shortcut = (event.key === '/' && !isTyping(event.target)) || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k');
      if (!shortcut || document.querySelector('dialog[open]')) return;
      event.preventDefault();
      setPanel('search');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const shell = useMemo(
    () => ({
      openSearch: () => setPanel('search'),
      openHelp: () => {
        clearRecent();
        setPanel('help');
      },
    }),
    [],
  );

  const toggleConnection = () => {
    const result = setConnected(!online);
    if (online) toast(t('You are offline. Keep working, nothing is lost.'), { tone: 'info' });
    else if (result.conflicts) toast(t('{n} changes could not be saved. Please check them.', { n: result.conflicts }), { tone: 'error', duration: 5000 });
    else if (result.synced) toast(t('Back online. {n} changes synced.', { n: result.synced }));
    else toast(t('Back online'));
  };

  const link = (id) => {
    const { name, icon: Icon } = SCREENS[id];
    return (
      <NavLink key={id} to={`/erp/${id}`}>
        <Icon aria-hidden="true" />
        <span>{t(name)}</span>
      </NavLink>
    );
  };

  return (
    <ShellContext value={shell}>
      <a className="skip-link" href="#main">
        {t('Skip to content')}
      </a>
      <div className="k-shell">
        <aside className="k-spine">
          <Link to="/erp" className="k-brand" aria-label={t('Khata start page')}>
            <span lang="bn" aria-hidden="true">
              খাতা
            </span>
            Khata
          </Link>
          <label className="k-role">
            <span>{t('Working as')}</span>
            <select
              value={roleId}
              onChange={(event) => {
                setPreference({ role: event.target.value });
                go(roleById(event.target.value).screens[0]);
              }}
            >
              {ROLES.map((item) => (
                <option key={item.id} value={item.id}>
                  {t(item.name)}
                </option>
              ))}
            </select>
          </label>
          <nav ref={nav} aria-label={t('Screens')}>
            {role.screens.map(link)}
            <hr />
            {SHARED_SCREENS.map(link)}
          </nav>
        </aside>

        <div className="k-work">
          <div className="k-top">
            <button type="button" className="k-top__search" onClick={() => setPanel('search')}>
              <LuSearch aria-hidden="true" />
              <span>{t('Search guests, rooms and bills')}</span>
              <kbd>/</kbd>
            </button>
            <button type="button" className={`k-btn k-net${online ? '' : ' is-off'}`} onClick={toggleConnection} title={t(online ? 'Try the demo without internet' : 'Connect again')}>
              {online ? <LuCloud aria-hidden="true" /> : <LuCloudOff aria-hidden="true" />}
              {online ? t('Online') : t('Offline, {n} waiting', { n: pending })}
            </button>
            <LanguageSwitch />
            <ThemeToggle />
          </div>

          {practice && (
            <div className="k-banner k-banner--practice" role="status">
              <LuGraduationCap aria-hidden="true" />
              <span>{t('Practice mode. Try anything, nothing here is kept.')}</span>
              <button
                type="button"
                className="k-btn"
                onClick={() => {
                  setPractice(false);
                  toast(t('Practice ended. The real records are unchanged.'));
                }}
              >
                {t('End practice')}
              </button>
            </div>
          )}
          {conflicts.length > 0 && (
            <div className="k-banner k-banner--bad" role="status">
              <LuTriangleAlert aria-hidden="true" />
              <span>{t('{n} offline changes could not be saved.', { n: conflicts.length })}</span>
              <button type="button" className="k-btn" onClick={() => setPanel('sync')}>
                {t('Check them')}
              </button>
            </div>
          )}

          <main id="main" className="k-main" tabIndex={-1}>
            {roleCanOpen(roleId, screen) ? children : <OtherRole screen={screen} />}
          </main>

          <div className="k-tools">
            <button type="button" onClick={shell.openHelp}>
              <LuCircleHelp aria-hidden="true" /> {t('Help')}
            </button>
            <button type="button" onClick={() => setPanel('outside')}>
              <LuNotebookPen aria-hidden="true" /> {t('Did it outside')}
            </button>
            <button type="button" onClick={() => go('problems', screen)}>
              <LuWrench aria-hidden="true" /> {t('Report a problem')}
            </button>
          </div>
        </div>
      </div>

      {panel === 'search' && <SearchBox onClose={close} />}
      {panel === 'help' && <Help screen={screen} onClose={close} />}
      {panel === 'outside' && <OutsideForm onClose={close} />}
      {panel === 'sync' && <Conflicts onClose={close} />}
    </ShellContext>
  );
}

function OtherRole({ screen }) {
  const { t, role } = useErp();
  const owner = roleById(roleForScreen(screen, role));
  return (
    <>
      <PageHead title={t(SCREENS[screen].name)} lead={t('This screen belongs to {role}.', { role: owner.name })} />
      <button type="button" className="k-btn k-btn--main" onClick={() => setPreference({ role: owner.id })}>
        {t('Work as {role}', { role: owner.name })}
      </button>
    </>
  );
}

function Help({ screen, onClose }) {
  const { t, practice, recent } = useErp();
  const { name, steps } = SCREENS[screen];
  return (
    <Dialog title={t('How to: {screen}', { screen: name })} onClose={onClose} side>
      {steps.length > 0 ? (
        <ol className="k-help">
          {steps.map((step) => {
            const done = step.done && recent.includes(step.done);
            return (
              <li key={step.text} className={done ? 'is-done' : undefined}>
                {t(step.text)}
                {done && (
                  <span>
                    <LuCheck aria-hidden="true" /> {t('Done')}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      ) : (
        <p>{t('This page explains where Khata comes from. Press Try it to open a feature.')}</p>
      )}
      <div className="k-form--box">
        <h3>{t('New here? Practise first')}</h3>
        <p className="k-note">{t('Practice mode is a copy of the hotel. Do these steps there, then end practice. The steps you complete are ticked here.')}</p>
        <button
          type="button"
          className="k-btn k-btn--main"
          onClick={() => {
            setPractice(!practice);
            onClose();
          }}
        >
          {practice ? t('End practice') : t('Start practice')}
        </button>
      </div>
    </Dialog>
  );
}

function OutsideForm({ onClose }) {
  const { t, run } = useErp();
  return (
    <Dialog title={t('I did this outside the ERP')} onClose={onClose}>
      <p className="k-note">{t('This shows managers where the ERP does not fit. Your name, role and device are not stored.')}</p>
      <form
        className="k-form k-form--one"
        onSubmit={(event) => {
          event.preventDefault();
          if (run('outside.report', Object.fromEntries(new FormData(event.currentTarget)), 'Thank you, it was counted without your name')) onClose();
        }}
      >
        <Field label={t('Which task?')}>
          <select name="task">
            {TASKS.map((task) => (
              <option key={task.id} value={task.id}>
                {t(task.name)}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('Why?')}>
          <select name="reason">
            {OUTSIDE_REASONS.map((reason) => (
              <option key={reason} value={reason}>
                {t(reason)}
              </option>
            ))}
          </select>
        </Field>
        <div className="k-actions">
          <button type="submit" className="k-btn k-btn--main">
            {t('Count it')}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

const COMMAND_NAMES = {
  'booking.create': 'New booking', 'booking.checkIn': 'Check in', 'booking.checkOut': 'Check out', 'booking.move': 'Move guest',
  'booking.extend': 'Longer stay', 'booking.cancel': 'Cancel booking', 'payment.add': 'Payment', 'charge.add': 'Add charge',
};

function Conflicts({ onClose }) {
  const { db, t, day, conflicts } = useErp();
  return (
    <Dialog title={t('Offline changes that no longer fit')} onClose={onClose}>
      <p className="k-note">{t('Someone else changed the same records while this device was offline. Nothing was overwritten.')}</p>
      {conflicts.length === 0 && <p className="k-empty">{t('All sorted out.')}</p>}
      <ul className="k-list" role="list">
        {conflicts.map(({ command, message, params }) => {
          const { payload } = command;
          const guest = payload.guest ?? db.bookings.find((item) => item.id === payload.bookingId)?.guest;
          return (
            <li key={command.id}>
              <div className="k-list__main">
                <strong>
                  {t(COMMAND_NAMES[command.type] ?? 'Other change')}
                  {guest && `: ${guest}`}
                </strong>
                {payload.checkIn && (
                  <span>
                    {day(payload.checkIn)} – {day(payload.checkOut)}
                  </span>
                )}
                <span className="k-warn">{t(message, params)}</span>
              </div>
              <div className="k-actions">
                <button
                  type="button"
                  className="k-btn"
                  onClick={() => {
                    const result = resolveConflict(command.id, 'retry');
                    if (result.ok) toast(t('Saved'));
                    else toast(t(result.message, result.params), { tone: 'error', duration: 5000 });
                  }}
                >
                  {t('Try again')}
                </button>
                <button type="button" className="k-btn k-btn--bad" onClick={() => resolveConflict(command.id, 'drop')}>
                  {t('Discard')}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </Dialog>
  );
}
