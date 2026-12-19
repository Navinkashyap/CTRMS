import { useCallback, useEffect, useRef, useState } from 'react';
import { getReport } from './reportApi';
import { useAutoRefresh } from './useAutoRefresh';

// One report from the server, fetched again whenever the filters change and
// quietly refreshed while the page is open.
//   - while new filters load, the previous figures stay up (`updating`)
//   - if new filters fail, the old figures are dropped: they don't match
//   - a failed background refresh keeps the figures already on screen
export function useReport(name, params) {
  const url = `${name}?${new URLSearchParams(params)}`;
  const [state, setState] = useState({ name: '', url: '', data: null, error: '' });
  const latest = useRef(0);

  const load = useCallback(async () => {
    latest.current += 1;
    const request = latest.current;
    try {
      const data = await getReport(url);
      // an older, slower answer must not overwrite a newer one
      if (request === latest.current) setState({ name, url, data, error: '' });
    } catch (err) {
      console.error('Failed to load report', err);
      if (request !== latest.current) return;
      setState((s) => (s.url === url && s.data ? s : { name, url, data: null, error: 'Could not load the report.' }));
    }
  }, [name, url]);

  useEffect(() => {
    load();
  }, [load]);
  useAutoRefresh(load);

  // never show one report's figures on another
  const own = state.name === name;
  return {
    data: own ? state.data : null,
    error: own ? state.error : '',
    updating: own && state.url !== url,
    load,
  };
}
