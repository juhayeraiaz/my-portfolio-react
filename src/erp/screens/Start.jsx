import { LuArrowLeft } from 'react-icons/lu';
import { Link } from 'react-router-dom';
import { ROLES } from '../data/roles';
import { useErp } from '../lib/context';
import { auditBlockers, itemsToOrder } from '../lib/engine';
import { resetDemo, setPreference } from '../lib/store';
import { toast } from '../../lib/toast';

/** The register: its cover with the label on the left, the list of departments on the right. */
export default function Start() {
  const { db, t, n, go, longDay } = useErp();
  const blockers = auditBlockers(db);
  const waiting = {
    front: t('{a} arriving, {b} leaving', { a: n(blockers.arrivals.length), b: n(blockers.departures.length) }),
    housekeeping: t('{n} rooms to clean', { n: n(db.rooms.filter((room) => ['dirty', 'cleaning'].includes(room.state)).length) }),
    restaurant: t('{n} open orders', { n: n(blockers.orders.length) }),
    store: t('{n} items low', { n: n(itemsToOrder(db).length) }),
    accounts: t('{n} items before closing', { n: n(blockers.arrivals.length + blockers.departures.length + blockers.orders.length) }),
    hr: t('{n} people to mark', { n: n(db.staff.length - Object.keys(db.attendance[db.businessDate] ?? {}).length) }),
    manager: t('{n} open problems', { n: n(db.problems.filter((problem) => problem.status !== 'fixed').length) }),
  };

  return (
    <main id="main" className="k-start" tabIndex={-1}>
      <section className="k-cover">
        <Link to="/" className="k-cover__back">
          <LuArrowLeft aria-hidden="true" /> {t('Portfolio of Juhayer Aiaz')}
        </Link>
        <div className="k-label">
          <p className="k-label__mark" lang="bn" aria-hidden="true">
            খাতা
          </p>
          <h1>{t('Khata, hotel ERP')}</h1>
          <dl>
            <div>
              <dt>{t('Hotel')}</dt>
              <dd>{t('Hotel Kolpona (not a real hotel)')}</dd>
            </div>
            <div>
              <dt>{t('Made for')}</dt>
              <dd>{t('BSc thesis, Sonargaon University')}</dd>
            </div>
            <div>
              <dt>{t('Date')}</dt>
              <dd>{longDay(db.businessDate)}</dd>
            </div>
          </dl>
        </div>
        <div className="k-cover__foot">
          <p>{t('We surveyed staff at five hotels in Bangladesh. For each of ten daily tasks, more than half of those who knew said some of it is still done on paper, in Excel or on WhatsApp. This is an ERP with room for that work.')}</p>
          <p>{t('The guests and figures are made up. What you enter stays in this browser.')}</p>
        </div>
      </section>

      <section className="k-page" aria-labelledby="k-roles">
        <div className="k-page__top">
          <h2 id="k-roles">{t('Open as')}</h2>
          <LanguageSwitch />
        </div>
        <ul className="k-roles" role="list">
          {ROLES.map((role) => (
            <li key={role.id}>
              <button
                type="button"
                onClick={() => {
                  setPreference({ role: role.id });
                  go(role.screens[0]);
                }}
              >
                <strong>{t(role.name)}</strong>
                <span>{waiting[role.id]}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="k-page__foot">
          <button type="button" className="k-link" onClick={() => go('research')}>
            {t('About the research')}
          </button>
          <button
            type="button"
            className="k-link"
            onClick={() => {
              if (!window.confirm(t('Delete everything you entered and start with a fresh demo hotel?'))) return;
              resetDemo();
              toast(t('The demo hotel is fresh again'));
            }}
          >
            {t('Reset the demo')}
          </button>
        </div>
      </section>
    </main>
  );
}

export function LanguageSwitch() {
  const { lang, t } = useErp();
  return (
    <div className="k-choice" role="group" aria-label={t('Language')}>
      <button type="button" lang="bn" aria-pressed={lang === 'bn'} onClick={() => setPreference({ lang: 'bn' })}>
        বাংলা
      </button>
      <button type="button" lang="en" aria-pressed={lang === 'en'} onClick={() => setPreference({ lang: 'en' })}>
        English
      </button>
    </div>
  );
}
