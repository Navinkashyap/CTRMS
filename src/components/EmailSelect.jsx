import React, { useEffect, useRef, useState } from "react";
import { Copy, Check, X } from "lucide-react";

// Row checkboxes + "Copy emails" for the admin lists that carry an email column.
//   const sel = useRowSelection(rows)   (from ../lib/useRowSelection) — rows currently shown
//   <EmailBar sel={sel} rows={rows} getEmail={(r) => r.email} />   above the table
//   <SelectAllTh sel={sel} />  as the first header cell
//   <SelectTd sel={sel} id={row._id} />  as the first cell of every row

const boxCls = "w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer align-middle";

export const SelectAllTh = ({ sel }) => {
  const ref = useRef(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = sel.someSelected;
  }, [sel.someSelected]);
  return (
    <th className="px-3 py-3 w-12 text-center align-middle">
      <input
        ref={ref}
        type="checkbox"
        className={boxCls}
        checked={sel.allSelected}
        onChange={sel.toggleAll}
        aria-label="Select all rows"
        title="Select all"
      />
    </th>
  );
};

export const SelectTd = ({ sel, id }) => (
  <td className="px-3 py-3 w-12 text-center align-middle">
    <input
      type="checkbox"
      className={boxCls}
      checked={sel.isSelected(id)}
      onChange={() => sel.toggle(id)}
      aria-label="Select row"
    />
  </td>
);

const writeClipboard = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Clipboard API blocked (http page, older browser): fall back to a hidden textarea.
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    document.body.removeChild(area);
    return ok;
  }
};

export const EmailBar = ({ sel, rows, getEmail, allCount }) => {
  const [message, setMessage] = useState("");
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const emailsFor = (list) =>
    [...new Set(list.map((r) => String(getEmail(r) || "").trim()).filter((e) => e.includes("@")))];

  const copy = async () => {
    const source = sel.count > 0 ? rows.filter((r) => sel.selectedIds.includes(r._id)) : rows;
    const emails = emailsFor(source);
    let text;
    if (emails.length === 0) text = "No email addresses to copy";
    else text = (await writeClipboard(emails.join(", "))) ? `Copied ${emails.length} email${emails.length > 1 ? "s" : ""}` : "Could not copy — allow clipboard access";
    setMessage(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(""), 2500);
  };

  const totalCount = allCount ?? emailsFor(rows).length;
  const label =
    sel.allSelected || sel.count === 0
      ? `Copy all emails (${totalCount})`
      : `Copy ${sel.count} selected email${sel.count > 1 ? "s" : ""}`;

  const displayCount = sel.allSelected ? totalCount : sel.count;

  return (
    <div className="flex flex-wrap items-center gap-2 sm:gap-3 px-1">
      <button
        type="button"
        onClick={copy}
        disabled={rows.length === 0}
        aria-label={label}
        title={label}
        className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 text-sm font-semibold rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-indigo-50 hover:border-indigo-300 hover:text-indigo-700 disabled:opacity-40 transition-colors shadow-sm cursor-pointer"
      >
        {message.startsWith("Copied") ? <Check size={15} className="text-emerald-600" /> : <Copy size={15} />}
        <span className="sm:hidden text-xs tabular-nums">({displayCount})</span>
        <span className="hidden sm:inline">{label}</span>
      </button>
      {sel.count > 0 && (
        <button
          type="button"
          onClick={sel.clear}
          aria-label="Clear selection"
          title="Clear selection"
          className="inline-flex items-center gap-1.5 p-2 sm:p-0 text-xs font-semibold text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-100 sm:hover:bg-transparent transition-colors cursor-pointer"
        >
          <X size={14} />
          <span className="hidden sm:inline">Clear selection</span>
        </button>
      )}
      {message && <span className="text-xs font-semibold text-emerald-600" role="status">{message}</span>}
    </div>
  );
};
