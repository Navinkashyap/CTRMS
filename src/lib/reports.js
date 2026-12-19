// Date filter of the Report page. The figures themselves come from the server
// (Backend/src/utils/reports.js).
const pad = (n) => String(n).padStart(2, '0');

// Local calendar day, "YYYY-MM-DD".
const dayOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const PERIODS = {
  all: 'All time',
  month: 'This month',
  lastMonth: 'Last month',
  year: 'This financial year',
  custom: 'Custom',
};

export function periodRange(period, now = new Date()) {
  const y = now.getFullYear();
  const m = now.getMonth();
  const range = (from, to) => ({ from: dayOf(from), to: dayOf(to) });
  if (period === 'month') return range(new Date(y, m, 1), new Date(y, m + 1, 0));
  if (period === 'lastMonth') return range(new Date(y, m - 1, 1), new Date(y, m, 0));
  if (period === 'year') {
    const start = m >= 3 ? y : y - 1; // April to March
    return range(new Date(start, 3, 1), new Date(start + 1, 2, 31));
  }
  return { from: '', to: '' };
}
