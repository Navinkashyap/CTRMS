import { useCallback, useEffect, useRef, useState } from "react";
import { usePersistentState } from "../../lib/usePersistentState";

// Search-as-you-type for the Sales lists: waits for a short pause in typing, asks the
// API, and ignores answers that arrive out of order (an older, slower request must
// never overwrite the result of the one the user is looking at).
export const useListSearch = (fetchFn, { delay = 300, storageKey = "list" } = {}) => {
  const [items, setItems] = useState([]);
  // The search text is remembered for the tab, so coming back to the list shows what you left.
  const [search, setSearch] = usePersistentState(`sales.${storageKey}.search`, "", { session: true });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const latest = useRef(0);

  const reload = useCallback(
    async (query = "") => {
      const id = ++latest.current;
      setLoading(true);
      try {
        const data = await fetchFn(query ? { search: query } : {});
        if (id !== latest.current) return;
        setItems(Array.isArray(data) ? data : []);
        setError("");
      } catch (err) {
        if (id !== latest.current) return;
        setError(err.response?.data?.message || "Could not load the list.");
      } finally {
        if (id === latest.current) setLoading(false);
      }
    },
    [fetchFn]
  );

  useEffect(() => {
    const query = search.trim();
    const timer = setTimeout(() => reload(query), query ? delay : 0);
    return () => clearTimeout(timer);
  }, [search, reload, delay]);

  return { items, setItems, search, setSearch, loading, error, reload };
};
