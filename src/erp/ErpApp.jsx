import '@fontsource-variable/anek-bangla/standard.css';
import './erp.css';
import { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { usePageMeta } from '../hooks/usePageMeta';
import NotFound from '../pages/NotFound';
import Shell from './components/Shell';
import { SCREENS } from './data/roles';
import { useErp } from './lib/context';
import Bills from './screens/Bills';
import Bookings from './screens/Bookings';
import Fields from './screens/Fields';
import FrontDesk from './screens/FrontDesk';
import Housekeeping from './screens/Housekeeping';
import NightAudit from './screens/NightAudit';
import Outside from './screens/Outside';
import Overview from './screens/Overview';
import Problems from './screens/Problems';
import Reports from './screens/Reports';
import Research from './screens/Research';
import Restaurant from './screens/Restaurant';
import Rooms from './screens/Rooms';
import Staff from './screens/Staff';
import Start from './screens/Start';
import Store from './screens/Store';

const VIEWS = {
  desk: FrontDesk, bookings: Bookings, rooms: Rooms, bills: Bills, housekeeping: Housekeeping, restaurant: Restaurant, store: Store,
  audit: NightAudit, staff: Staff, overview: Overview, outside: Outside, reports: Reports, fields: Fields, problems: Problems, research: Research,
};

export default function ErpApp() {
  const { screen } = useParams();
  const { lang, t } = useErp();
  const known = !screen || Object.hasOwn(VIEWS, screen);

  usePageMeta({
    title: known && screen ? `${t(SCREENS[screen].name)} | Khata` : 'Khata: a hotel ERP prototype | Juhayer Aiaz',
    description:
      'A working hotel ERP prototype built from a thesis survey of five hotels in Bangladesh: role-based screens, offline work, housekeeping on the phone, Bengali and English.',
    path: '/erp',
  });

  useEffect(() => {
    document.documentElement.lang = lang;
    return () => {
      document.documentElement.lang = 'en';
    };
  }, [lang]);

  useEffect(() => {
    // Braces matter: newer browsers return a promise here, which React would take for a clean-up.
    window.scrollTo(0, 0);
  }, [screen]);

  if (!known) return <NotFound />;
  if (!screen)
    return (
      <div className="erp">
        <Start />
      </div>
    );
  const View = VIEWS[screen];
  return (
    <div className="erp">
      <Shell screen={screen}>
        <View key={screen} />
      </Shell>
    </div>
  );
}
