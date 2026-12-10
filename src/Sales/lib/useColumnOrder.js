import { useCallback, useEffect, useMemo, useRef, useState } from "react";

const mergeOrder = (defaultOrder, saved) => {
  if (!Array.isArray(saved) || saved.length === 0) return defaultOrder;
  const known = new Set(defaultOrder);
  const next = saved.filter((id) => known.has(id));
  for (const id of defaultOrder) {
    if (!next.includes(id)) {
      const idx = defaultOrder.indexOf(id);
      const prevKnown = defaultOrder
        .slice(0, idx)
        .reverse()
        .find((k) => next.includes(k));
      next.splice(prevKnown ? next.indexOf(prevKnown) + 1 : 0, 0, id);
    }
  }
  return next;
};

/**
 * Persists table column order in localStorage and provides HTML5 drag-and-drop
 * props for table headers so users can reorder ("swipe") columns left/right.
 */
export const useColumnOrder = (storageKey, defaultOrder) => {
  const defaultOrderRef = useRef(defaultOrder);
  defaultOrderRef.current = defaultOrder;

  const [columnOrder, setColumnOrder] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || "null");
      return mergeOrder(defaultOrder, saved);
    } catch {
      return defaultOrder;
    }
  });

  const [dragState, setDragState] = useState({
    draggingId: null,
    overId: null,
    overSide: null, // "left" | "right"
  });
  const draggingIdRef = useRef(null);

  const persist = useCallback(
    (next) => {
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // Ignore storage quota/access errors.
      }
    },
    [storageKey]
  );

  // Clear drag state if drag ends outside a valid drop target.
  useEffect(() => {
    const clear = () => {
      draggingIdRef.current = null;
      setDragState({ draggingId: null, overId: null, overSide: null });
    };
    window.addEventListener("dragend", clear);
    return () => window.removeEventListener("dragend", clear);
  }, []);

  const isCustomOrder = useMemo(
    () =>
      columnOrder.length === defaultOrder.length &&
      columnOrder.some((id, idx) => id !== defaultOrder[idx]),
    [columnOrder, defaultOrder]
  );

  const resetColumnOrder = useCallback(() => {
    const base = [...defaultOrderRef.current];
    setColumnOrder(base);
    try {
      localStorage.removeItem(storageKey);
    } catch {
      // Ignore storage errors.
    }
  }, [storageKey]);

  const reorderColumn = useCallback(
    (sourceId, targetId, side) => {
      if (!sourceId || !targetId || sourceId === targetId) return;
      setColumnOrder((prev) => {
        const without = prev.filter((id) => id !== sourceId);
        const targetIdx = without.indexOf(targetId);
        if (targetIdx === -1) return prev;
        const insertAt = side === "right" ? targetIdx + 1 : targetIdx;
        const next = [...without];
        next.splice(insertAt, 0, sourceId);
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const getDragHeaderProps = useCallback(
    (colId) => {
      const isSource = dragState.draggingId === colId;
      const isOver = dragState.overId === colId && dragState.draggingId !== colId;
      const dragClassName = [
        "cursor-grab active:cursor-grabbing",
        isSource ? "opacity-45" : "",
        isOver && dragState.overSide === "left" ? "shadow-[inset_3px_0_0_#6366f1]" : "",
        isOver && dragState.overSide === "right" ? "shadow-[inset_-3px_0_0_#6366f1]" : "",
      ]
        .filter(Boolean)
        .join(" ");

      return {
        draggable: true,
        dragClassName,
        onMouseDown: (e) => {
          const blocked = e.target.closest("[data-resize-handle], input, select, textarea, button, a");
          e.currentTarget.draggable = !blocked;
        },
        onDragStart: (e) => {
          if (e.target.closest?.("[data-resize-handle]")) {
            e.preventDefault();
            return;
          }
          draggingIdRef.current = colId;
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", colId);
          setDragState({ draggingId: colId, overId: null, overSide: null });
        },
        onDragOver: (e) => {
          const sourceId = draggingIdRef.current;
          if (!sourceId || sourceId === colId) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = "move";
          const rect = e.currentTarget.getBoundingClientRect();
          const side = e.clientX < rect.left + rect.width / 2 ? "left" : "right";
          setDragState((prev) =>
            prev.overId === colId && prev.overSide === side
              ? prev
              : { draggingId: sourceId, overId: colId, overSide: side }
          );
        },
        onDrop: (e) => {
          const sourceId = draggingIdRef.current || e.dataTransfer.getData("text/plain");
          if (!sourceId || sourceId === colId) return;
          e.preventDefault();
          const rect = e.currentTarget.getBoundingClientRect();
          const side = e.clientX >= rect.left + rect.width / 2 ? "right" : "left";
          reorderColumn(sourceId, colId, side);
          draggingIdRef.current = null;
          setDragState({ draggingId: null, overId: null, overSide: null });
        },
        onDragEnd: () => {
          draggingIdRef.current = null;
          setDragState({ draggingId: null, overId: null, overSide: null });
        },
      };
    },
    [dragState, reorderColumn]
  );

  return {
    columnOrder,
    isCustomOrder,
    resetColumnOrder,
    getDragHeaderProps,
  };
};
