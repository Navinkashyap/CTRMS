import { useEffect, useRef, useState } from "react";
import { Columns3 } from "lucide-react";

// Hide / show list columns. `columns` = [{ id, label }]; `value` = array of visible ids.
// (The remembered-choice hook lives in ../lib/useVisibleColumns.js.)
const ColumnToggle = ({ columns, value, onChange }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const onDown = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const toggle = (id) => {
    const next = value.includes(id) ? value.filter((v) => v !== id) : [...value, id];
    // Keep at least one column so the table never collapses to nothing.
    if (next.length === 0) return;
    onChange(columns.map((c) => c.id).filter((cid) => next.includes(cid)));
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        title="Show / hide columns"
        aria-expanded={open}
        className={`flex items-center gap-2 px-3 py-2 text-sm rounded-lg border transition-colors ${
          open ? "bg-indigo-50 border-indigo-300 text-indigo-700" : "bg-white border-slate-300 text-slate-600 hover:bg-slate-50"
        }`}
      >
        <Columns3 size={16} />
        Columns
        {value.length < columns.length && (
          <span className="text-[10px] font-bold bg-indigo-600 text-white rounded-full px-1.5 py-0.5">
            {value.length}/{columns.length}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-[calc(100%+6px)] z-30 w-52 bg-white border border-slate-200 rounded-xl shadow-xl p-2">
          {columns.map((col) => (
            <label key={col.id} className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-sm text-slate-700 hover:bg-slate-50 cursor-pointer">
              <input
                type="checkbox"
                checked={value.includes(col.id)}
                onChange={() => toggle(col.id)}
                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              {col.label}
            </label>
          ))}
          {value.length < columns.length && (
            <button
              type="button"
              onClick={() => onChange(columns.map((c) => c.id))}
              className="w-full mt-1 px-2.5 py-1.5 text-xs font-semibold text-indigo-600 hover:bg-indigo-50 rounded-lg text-left"
            >
              Show all
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default ColumnToggle;
