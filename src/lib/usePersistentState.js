import { useEffect, useState } from "react";

// useState that remembers its value, so a list comes back exactly as it was left
// (sort order, search text, filters, visible columns) until the user changes it.
//   - default: kept in localStorage (survives closing the browser)
//   - { session: true }: kept in sessionStorage (search / filter text: gone when the tab closes)
//   - { override: true }: ignore the stored value this time (e.g. a link that deep-links a filter)
// Everything is stored under the "adm:" prefix so logout can clear it in one go.
export const STORAGE_PREFIX = "adm:";

export function usePersistentState(key, initial, { session = false, override = false } = {}) {
  const storageKey = STORAGE_PREFIX + key;
  const area = () => (session ? window.sessionStorage : window.localStorage);

  const [value, setValue] = useState(() => {
    if (!override) {
      try {
        const raw = area().getItem(storageKey);
        if (raw !== null) return JSON.parse(raw);
      } catch {
        /* unreadable value: fall through to the default */
      }
    }
    return typeof initial === "function" ? initial() : initial;
  });

  useEffect(() => {
    try {
      area().setItem(storageKey, JSON.stringify(value));
    } catch {
      /* storage full or blocked: the value just won't be remembered */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey, value]);

  return [value, setValue];
}

export const clearRememberedListState = () => {
  for (const area of [window.localStorage, window.sessionStorage]) {
    try {
      Object.keys(area)
        .filter((k) => k.startsWith(STORAGE_PREFIX))
        .forEach((k) => area.removeItem(k));
    } catch {
      /* ignore */
    }
  }
};
