// CSV download shared by the header's "Export CSV" button and the Report page.

// Spreadsheet apps run cells that start with = + - @ as formulas. Neutralise those,
// but leave phone numbers / amounts such as "+91 98765 43210" or "-120" alone.
const safe = (value) => (/^[=+\-@\t\r]/.test(value) && !/^[+-]?[\d\s().,-]+$/.test(value) ? `'${value}` : value);
const quote = (value) => `"${safe(String(value ?? "")).replace(/"/g, '""')}"`;

// BOM so Excel reads UTF-8 names correctly
export const toCsv = (headers, rows) =>
  `\uFEFF${[headers, ...rows].map((row) => row.map(quote).join(",")).join("\r\n")}`;

export const downloadCsv = (name, csv) => {
  const stem = String(name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "export";
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${stem}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
