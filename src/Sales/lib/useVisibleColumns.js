import { useState } from "react";

// Which list columns are visible; the choice is remembered per list in localStorage.
// `columns` = [{ id, label }]. Returns [visibleIds, setVisibleIds].
export const useVisibleColumns = (storageKey, columns) => {
  const all = columns.map((c) => c.id);
  const [visible, setVisible] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || "null");
      if (Array.isArray(saved)) return all.filter((id) => saved.includes(id));
    } catch {
      /* corrupt value: fall back to all columns */
    }
    return all;
  });

  const update = (next) => {
    setVisible(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      /* storage unavailable: the choice just won't persist */
    }
  };
  return [visible, update];
};

