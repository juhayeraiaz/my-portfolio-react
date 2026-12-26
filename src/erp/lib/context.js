import { createContext, use, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from '../../lib/toast';
import { makeI18n } from './i18n';
import { roleForScreen } from '../data/roles';
import { dispatch, setPreference, useStore } from './store';

export const ShellContext = createContext({ openSearch() {}, openHelp() {} });
export const useShell = () => use(ShellContext);

/** Everything a screen needs: data, language helpers and `run` to change something. */
export function useErp() {
  const store = useStore();
  const i18n = makeI18n(store.lang);
  const navigate = useNavigate();

  return useMemo(() => {
    const { t } = i18n;
    return {
      ...store,
      ...i18n,
      /** Runs a command and tells the user what happened. Returns true when it was accepted. */
      run(type, payload, success, params) {
        const result = dispatch(type, payload);
        if (!result.ok) toast(t(result.message, result.params), { tone: 'error', duration: 5000 });
        else if (result.queued) toast(t('Saved on this device. It will sync when you are back online.'), { tone: 'info' });
        else if (success) toast(t(success, params));
        return result.ok;
      },
      /** Opens a screen, switching to a role that owns it when needed. */
      go(screen, openId) {
        const role = roleForScreen(screen, store.role);
        if (role !== store.role) setPreference({ role });
        navigate(`/erp/${screen}${openId ? `?open=${encodeURIComponent(openId)}` : ''}`);
      },
    };
  }, [store, i18n, navigate]);
}

/** The open record lives in the URL (?open=…), so search results and Back both work. */
export function useOpenRecord() {
  const [params, setParams] = useSearchParams();
  return [
    params.get('open'),
    (id) => setParams(id ? { open: id } : {}, { replace: !id }),
  ];
}
