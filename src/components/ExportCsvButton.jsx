import React, { useCallback, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { Download } from "lucide-react";

// "Export CSV" for every list in the admin portal. It reads the table that is on
// screen, so the file is exactly what the user sees: the current search, filters,
// sort order and visible columns. Icon-only columns (select boxes, row actions)
// and index columns (#, S.No.) are left out. A table inside an element marked
// data-no-export (e.g. the permission matrix) is ignored.

const clean = (text) => String(text ?? "").replace(/\s+/g, " ").trim();
const cellText = (cell) => clean((cell.innerText || cell.textContent || "").replace(/\s*\n\s*/g, " · "));

const pickTable = () => {
  const tables = [...document.querySelectorAll("main table")].filter((t) => !t.closest("[data-no-export]"));
  let best = null;
  let bestRows = 0;
  for (const table of tables) {
    const rows = dataRows(table).length;
    if (rows > bestRows) {
      best = table;
      bestRows = rows;
    }
  }
  return best;
};

// Body rows that hold data (not the single wide "Loading… / No records" row).
const dataRows = (table) =>
  [...table.tBodies]
    .flatMap((body) => [...body.rows])
    .filter((row) => !(row.cells.length === 1 && row.cells[0].colSpan > 1));

// Spreadsheet apps run cells that start with = + - @ as formulas. Neutralise those,
// but leave phone numbers / amounts such as "+91 98765 43210" or "-120" alone.
const safe = (value) => (/^[=+\-@\t\r]/.test(value) && !/^[+-]?[\d\s().,-]+$/.test(value) ? `'${value}` : value);
const quote = (value) => `"${safe(value).replace(/"/g, '""')}"`;

const tableToCsv = (table) => {
  const headRow = table.tHead?.rows[table.tHead.rows.length - 1];
  if (!headRow) return null;
  const headers = [...headRow.cells].map((th) => clean(th.textContent));
  const rows = dataRows(table).map((row) => [...row.cells].map(cellText));

  const keep = headers
    .map((label, i) => i)
    .filter((i) => headers[i] && !/^(#|s\.?\s*no\.?)$/i.test(headers[i]) && rows.some((r) => r[i]));
  if (keep.length === 0 || rows.length === 0) return null;

  const lines = [keep.map((i) => quote(headers[i])).join(",")];
  rows.forEach((r) => lines.push(keep.map((i) => quote(r[i] ?? "")).join(",")));
  return `\uFEFF${lines.join("\r\n")}`; // BOM so Excel reads UTF-8 names correctly
};

const fileStem = () => {
  const title = clean(document.querySelector("main h1")?.textContent) || "export";
  return title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "export";
};

export default function ExportCsvButton() {
  const location = useLocation();
  const [available, setAvailable] = useState(false);

  const check = useCallback(() => setAvailable(Boolean(pickTable())), []);

  // The table appears after data loads, so watch the page content, not just the route.
  useEffect(() => {
    check();
    const main = document.querySelector("main");
    if (!main) return undefined;
    let frame = 0;
    const observer = new MutationObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(check);
    });
    observer.observe(main, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [location.pathname, check]);

  const exportCsv = () => {
    const table = pickTable();
    const csv = table && tableToCsv(table);
    if (!csv) return;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${fileStem()}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  if (!available) return null;
  return (
    <button
      type="button"
      onClick={exportCsv}
      title="Download this list as a CSV file"
      className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-indigo-50 hover:border-indigo-300 hover:text-indigo-700 transition-colors shadow-sm"
    >
      <Download size={15} />
      <span className="hidden sm:inline">Export CSV</span>
    </button>
  );
}
