// Helpers shared by the generic table features (Export CSV, column reordering).

export const cleanText = (text) => String(text ?? "").replace(/\s+/g, " ").trim();

// The visible label of a header cell. Filter dropdowns / inputs that live inside a
// header (Role ▾ All / Super Admin …) must not leak their option text into it.
export const headerLabel = (th) => {
  const clone = th.cloneNode(true);
  clone.querySelectorAll("select, option, input, textarea, svg, button, script, style").forEach((n) => n.remove());
  return cleanText(clone.textContent);
};

export const dataRows = (table) =>
  [...table.tBodies]
    .flatMap((body) => [...body.rows])
    // the single wide "Loading… / No records found" row is not data
    .filter((row) => !(row.cells.length === 1 && row.cells[0].colSpan > 1));
