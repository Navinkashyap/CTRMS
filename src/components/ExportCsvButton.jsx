import React, { useCallback, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { Download } from "lucide-react";
import { cleanText, dataRows, headerLabel } from "../lib/tableUtils";
import { downloadCsv, toCsv } from "../lib/csv";

// "Export CSV" for every list in the admin portal. It reads the table that is on
// screen, so the file is exactly what the user sees: the current search, filters,
// sort order and visible columns. Icon-only columns (select boxes, row actions)
// and index columns (#, S.No.) are left out. A table inside an element marked
// data-no-export (e.g. the permission matrix) is ignored.

const cellText = (cell) => cleanText((cell.innerText || cell.textContent || "").replace(/\s*\n\s*/g, " · "));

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

const tableToCsv = (table) => {
  const headRow = table.tHead?.rows[table.tHead.rows.length - 1];
  if (!headRow) return null;
  const headers = [...headRow.cells].map(headerLabel);
  const rows = dataRows(table).map((row) => [...row.cells].map(cellText));

  const keep = headers
    .map((label, i) => i)
    .filter((i) => headers[i] && !/^(#|s\.?\s*no\.?)$/i.test(headers[i]) && rows.some((r) => r[i]));
  if (keep.length === 0 || rows.length === 0) return null;

  return toCsv(keep.map((i) => headers[i]), rows.map((r) => keep.map((i) => r[i] ?? "")));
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
    downloadCsv(cleanText(document.querySelector("main h1")?.textContent), csv);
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
