import React, { useCallback, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { RotateCcw } from "lucide-react";
import { dataRows, headerLabel } from "../lib/tableUtils";

// Lets the user drag any column header left or right, on every list in the admin
// portal. The order is remembered per list until it is changed (or reset).
//
// The tables are plain React markup, so this works on the rendered DOM: header and
// body cells are tagged with their column key and moved with insertBefore. Cells
// are only ever *moved* (never recreated), so React keeps updating the same nodes.
// Select-box / "#" / action columns stay where they are.

const STORE = "adm:cols:";
const PINNED_LABEL = /^(#|s\.?\s*no\.?|actions)$/i;
const ICON_ONLY = "__icon"; // key for header cells with no text (select boxes, row-action buttons)

const tablesIn = (main) =>
  [...main.querySelectorAll("table")].filter((t) => !t.closest("[data-no-reorder], [data-no-export]"));

const headRowOf = (table) => table.tHead?.rows[table.tHead.rows.length - 1];

const uniqueKey = (label, taken) => {
  if (!taken.includes(label)) return label;
  let n = 2;
  while (taken.includes(`${label}#${n}`)) n += 1;
  return `${label}#${n}`;
};

const storeKeyFor = (main, table) => `${STORE}${window.location.hash || window.location.pathname}:${tablesIn(main).indexOf(table)}`;

const readSaved = (key) => {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "null");
    return Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
};

// Columns that must not move: icon-only (select box), "#"/"S.No.", and the Actions column.
const isPinned = (table, key, colIndex) => {
  if (key.startsWith(ICON_ONLY) || PINNED_LABEL.test(key)) return true;
  if (/^action$/i.test(key)) {
    // On some lists "Action" is a data column (the Action master); elsewhere it is the buttons column.
    return !dataRows(table).slice(0, 5).some((r) => {
      const cell = [...r.cells].find((c) => c.dataset.ck === key) || r.cells[colIndex];
      return (cell?.textContent || "").trim();
    });
  }
  return false;
};

// Final left-to-right order of keys: pinned columns keep their slot, the movable ones fill the
// remaining slots in the saved order (columns the saved order does not know keep their place).
const arrange = (natural, pinned, saved) => {
  const movable = natural.filter((k) => !pinned.has(k));
  let order = saved ? saved.filter((k) => movable.includes(k)) : [];
  for (const key of movable) {
    if (order.includes(key)) continue;
    const before = movable.slice(0, movable.indexOf(key)).reverse().find((k) => order.includes(k));
    order.splice(before ? order.indexOf(before) + 1 : 0, 0, key);
  }
  if (!saved) order = movable;
  let next = 0;
  return natural.map((k) => (pinned.has(k) ? k : order[next++]));
};

function sync(main, table) {
  const head = headRowOf(table);
  if (!head) return null;
  const ths = [...head.cells];
  if (ths.length === 0 || ths.some((th) => th.colSpan > 1)) return null;

  // 1. natural (as rendered by React) column order, kept up to date when columns appear/disappear
  let st = table.__cols;
  if (!st) {
    const keys = [];
    ths.forEach((th) => keys.push(uniqueKey(headerLabel(th) || ICON_ONLY, keys)));
    st = table.__cols = { natural: keys };
    ths.forEach((th, i) => (th.dataset.ck = keys[i]));
  } else {
    const present = ths.filter((th) => th.dataset.ck).map((th) => th.dataset.ck);
    const natural = st.natural.filter((k) => present.includes(k));
    ths.filter((th) => !th.dataset.ck).forEach((th) => {
      const key = uniqueKey(headerLabel(th) || ICON_ONLY, natural);
      th.dataset.ck = key;
      // React inserted it right before its natural next sibling (or at the end)
      let next = th.nextElementSibling;
      while (next && !next.dataset.ck) next = next.nextElementSibling;
      const at = next ? natural.indexOf(next.dataset.ck) : -1;
      if (at >= 0) natural.splice(at, 0, key);
      else natural.push(key);
    });
    st.natural = natural;
  }

  // 2. which columns are pinned
  const pinned = new Set(st.natural.filter((k, i) => isPinned(table, k, i)));
  // (index in natural order == index in the data cells React rendered)
  st.pinned = pinned;

  // 3. tag body cells: untagged cells take the natural keys that no tagged cell of the row has
  for (const row of dataRows(table)) {
    const have = new Set([...row.cells].filter((c) => c.dataset.ck).map((c) => c.dataset.ck));
    const untagged = [...row.cells].filter((c) => !c.dataset.ck);
    if (untagged.length === 0) continue;
    const free = st.natural.filter((k) => !have.has(k));
    if (free.length !== untagged.length) continue; // not a normal data row
    untagged.forEach((c, i) => (c.dataset.ck = free[i]));
  }

  // 4. arrange to the saved order
  const saved = readSaved(storeKeyFor(main, table));
  const target = arrange(st.natural, pinned, saved);
  st.target = target;
  for (const row of [...head.parentElement.rows, ...dataRows(table)]) {
    if (row.cells.length !== target.length) continue;
    const byKey = new Map([...row.cells].map((c) => [c.dataset.ck, c]));
    if (byKey.size !== target.length || target.some((k) => !byKey.has(k))) continue;
    target.forEach((key, i) => {
      const cell = byKey.get(key);
      if (row.cells[i] !== cell) row.insertBefore(cell, row.cells[i] || null);
    });
  }
  return { saved: Boolean(saved), table };
}

const STYLE = `
  main th[data-ck].col-dnd-src { opacity: .45; }
  main th[data-ck].col-dnd-left  { box-shadow: inset 3px 0 0 #6366f1; }
  main th[data-ck].col-dnd-right { box-shadow: inset -3px 0 0 #6366f1; }
  main th[data-ck][draggable="true"] { cursor: grab; }
`;

export default function TableColumnReorder() {
  const location = useLocation();
  const [customised, setCustomised] = useState(false);

  const run = useCallback(() => {
    const main = document.querySelector("main");
    if (!main) return;
    let any = false;
    for (const table of tablesIn(main)) {
      const result = sync(main, table);
      if (result?.saved) any = true;
    }
    setCustomised(any);
  }, []);

  useEffect(() => {
    const main = document.querySelector("main");
    if (!main) return undefined;
    let frame = 0;
    const observer = new MutationObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        observer.disconnect(); // our own cell moves must not retrigger us
        run();
        observer.observe(main, { childList: true, subtree: true });
      });
    });
    run();
    observer.observe(main, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [location.pathname, run]);

  // Drag and drop (delegated, so it covers every table that appears later).
  useEffect(() => {
    let source = null; // { th, table, key }
    const headerOf = (el) => el?.closest?.("main th[data-ck]");
    const clear = () =>
      document.querySelectorAll(".col-dnd-src,.col-dnd-left,.col-dnd-right").forEach((n) => n.classList.remove("col-dnd-src", "col-dnd-left", "col-dnd-right"));

    const onMouseDown = (e) => {
      const th = headerOf(e.target);
      if (!th) return;
      const table = th.closest("table");
      const pinned = table?.__cols?.pinned;
      // typing in a header filter, or clicking its buttons, must never start a drag
      const interactive = e.target.closest("input, select, textarea, button, a");
      th.draggable = Boolean(pinned && !pinned.has(th.dataset.ck) && !interactive);
    };
    const onDragStart = (e) => {
      const th = headerOf(e.target);
      if (!th || !th.draggable) return;
      source = { th, table: th.closest("table"), key: th.dataset.ck };
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", source.key);
      th.classList.add("col-dnd-src");
    };
    const onDragOver = (e) => {
      if (!source) return;
      const th = headerOf(e.target);
      if (!th || th.closest("table") !== source.table || source.table.__cols.pinned.has(th.dataset.ck)) return;
      e.preventDefault();
      const rect = th.getBoundingClientRect();
      const left = e.clientX < rect.left + rect.width / 2;
      document.querySelectorAll(".col-dnd-left,.col-dnd-right").forEach((n) => n.classList.remove("col-dnd-left", "col-dnd-right"));
      th.classList.add(left ? "col-dnd-left" : "col-dnd-right");
    };
    const onDrop = (e) => {
      if (!source) return;
      const th = headerOf(e.target);
      const { table, key } = source;
      if (!th || th.closest("table") !== table || th.dataset.ck === key || table.__cols.pinned.has(th.dataset.ck)) return clear();
      e.preventDefault();
      const rect = th.getBoundingClientRect();
      const after = e.clientX >= rect.left + rect.width / 2;
      const st = table.__cols;
      const movable = st.target.filter((k) => !st.pinned.has(k)).filter((k) => k !== key);
      const at = movable.indexOf(th.dataset.ck) + (after ? 1 : 0);
      movable.splice(at, 0, key);
      const main = document.querySelector("main");
      try {
        localStorage.setItem(storeKeyFor(main, table), JSON.stringify(movable));
      } catch {
        /* storage blocked: the new order applies until the page is left */
      }
      clear();
      run();
    };
    const onDragEnd = () => {
      source = null;
      clear();
    };

    document.addEventListener("mousedown", onMouseDown, true);
    document.addEventListener("dragstart", onDragStart);
    document.addEventListener("dragover", onDragOver);
    document.addEventListener("drop", onDrop);
    document.addEventListener("dragend", onDragEnd);
    return () => {
      document.removeEventListener("mousedown", onMouseDown, true);
      document.removeEventListener("dragstart", onDragStart);
      document.removeEventListener("dragover", onDragOver);
      document.removeEventListener("drop", onDrop);
      document.removeEventListener("dragend", onDragEnd);
    };
  }, [run]);

  const reset = () => {
    const main = document.querySelector("main");
    if (!main) return;
    tablesIn(main).forEach((t) => localStorage.removeItem(storeKeyFor(main, t)));
    run();
  };

  return (
    <>
      <style>{STYLE}</style>
      {customised && (
        <button
          type="button"
          onClick={reset}
          title="Put the columns back in their original order"
          className="inline-flex items-center gap-2 px-3 py-2 text-sm font-semibold rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 transition-colors shadow-sm"
        >
          <RotateCcw size={14} />
          <span className="hidden sm:inline">Reset columns</span>
        </button>
      )}
    </>
  );
}
