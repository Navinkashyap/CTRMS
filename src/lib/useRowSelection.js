import { useCallback, useMemo, useState } from "react";

// Which of the rows currently on screen are ticked (used with components/EmailSelect).
export const useRowSelection = (rows, getId = (r) => r._id) => {
  const [chosen, setChosen] = useState(() => new Set());

  // Only rows that are on screen count: a row hidden by a filter is not copied.
  const visibleIds = useMemo(() => rows.map(getId), [rows, getId]);
  const selectedIds = useMemo(() => visibleIds.filter((id) => chosen.has(id)), [visibleIds, chosen]);

  const toggle = useCallback((id) => {
    setChosen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const allSelected = visibleIds.length > 0 && selectedIds.length === visibleIds.length;
  const toggleAll = useCallback(() => {
    setChosen(allSelected ? new Set() : new Set(visibleIds));
  }, [allSelected, visibleIds]);
  const clear = useCallback(() => setChosen(new Set()), []);

  return {
    selectedIds,
    count: selectedIds.length,
    total: visibleIds.length,
    allSelected,
    someSelected: selectedIds.length > 0 && !allSelected,
    isSelected: (id) => chosen.has(id),
    toggle,
    toggleAll,
    clear,
  };
};
