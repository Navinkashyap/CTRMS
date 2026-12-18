import { useEffect, useRef } from 'react';

// Calls `refresh` every `intervalMs` while the browser tab is visible, and as soon
// as the user comes back to it, so a change made in another portal shows up without
// a reload. Pass enabled: false while something is being edited. `refresh` should
// update quietly: no full-page spinner, and keep the current data if it fails.
export function useAutoRefresh(refresh, { enabled = true, intervalMs = 30000 } = {}) {
  const refreshRef = useRef(refresh);
  const running = useRef(false);

  useEffect(() => {
    refreshRef.current = refresh;
  });

  useEffect(() => {
    if (!enabled) return undefined;

    const run = async () => {
      if (document.visibilityState !== 'visible' || running.current) return;
      running.current = true;
      try {
        await refreshRef.current();
      } catch (error) {
        console.warn('Auto-refresh failed:', error);
      } finally {
        running.current = false;
      }
    };

    const timer = setInterval(run, intervalMs);
    document.addEventListener('visibilitychange', run);
    window.addEventListener('focus', run);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', run);
      window.removeEventListener('focus', run);
    };
  }, [enabled, intervalMs]);
}
