// Building blocks of the Report page.
import React, { useState } from 'react';
import { ChevronRight, Download, Info, Search } from 'lucide-react';
import { downloadCsv, toCsv } from '../lib/csv';

const TONES = {
  blue: 'bg-indigo-50 text-indigo-600',
  green: 'bg-emerald-50 text-emerald-600',
  amber: 'bg-amber-50 text-amber-600',
  red: 'bg-rose-50 text-rose-600',
  slate: 'bg-slate-100 text-slate-600',
};

// The whole tab in one plain sentence.
export const Summary = ({ children }) => (
  <div className="flex items-start gap-3 px-5 py-4 rounded-xl bg-indigo-50 border border-indigo-100">
    <Info size={18} className="mt-0.5 shrink-0 text-indigo-600" />
    <p className="m-0 text-[15px] leading-6 text-slate-800">{children}</p>
  </div>
);

export const Cards = ({ items }) => (
  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
    {items.map(({ label, value, hint, icon, tone = 'slate' }) => {
      const Icon = icon;
      return (
        <div key={label} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <div className="flex items-center gap-2 mb-3">
            <span className={`inline-flex items-center justify-center w-8 h-8 shrink-0 rounded-lg ${TONES[tone]}`}>
              <Icon size={16} />
            </span>
            <p className="m-0 text-[13px] font-medium leading-4 text-slate-600">{label}</p>
          </div>
          {/* a list is money: one line per currency, never a mixed total */}
          {[value].flat().map((line) => (
            <p
              key={line}
              className={`m-0 font-semibold text-slate-900 tracking-tight tabular-nums break-words ${Array.isArray(value) ? 'text-lg leading-7' : 'text-3xl'}`}
            >
              {line}
            </p>
          ))}
          {hint && <p className="m-0 mt-1 text-xs text-slate-500">{hint}</p>}
        </div>
      );
    })}
  </div>
);

const Panel = ({ title, caption, count, columns, rows, actions, children }) => (
  <section className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden min-w-0">
    <div className="px-5 py-3.5 flex flex-wrap items-center gap-3 border-b border-slate-200">
      <div className="mr-auto">
        <div className="flex items-center gap-2">
          <h2 className="m-0 text-[15px] font-semibold text-slate-900">{title}</h2>
          {count !== undefined && (
            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[11px] font-medium text-slate-500 tabular-nums">{count}</span>
          )}
        </div>
        {caption && <p className="m-0 mt-0.5 text-xs text-slate-500">{caption}</p>}
      </div>
      {actions}
      <button
        type="button"
        onClick={() => downloadCsv(title, toCsv(columns.map((c) => c.label), rows.map((r) => columns.map((c) => c.csv(r)))))}
        disabled={!rows.length}
        aria-label={`Export ${title}`}
        title={`Download "${title}" as a CSV file`}
        className="inline-flex items-center gap-1.5 h-8 px-2.5 sm:px-3 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:border-slate-300 disabled:opacity-40 cursor-pointer"
      >
        <Download size={14} />
        <span className="hidden sm:inline">Export</span>
      </button>
    </div>
    {children}
  </section>
);

const Empty = () => <p className="m-0 px-5 py-10 text-center text-sm text-slate-400">Nothing to show for this period.</p>;

export function ReportTable({ title, caption, columns, rows, searchable }) {
  const [search, setSearch] = useState('');
  const needle = search.trim().toLowerCase();
  const shown = needle
    ? rows.filter((r) => columns.some((c) => String(c.csv(r) ?? '').toLowerCase().includes(needle)))
    : rows;

  const searchBox = searchable && (
    <div className="relative">
      <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
      <input
        type="search"
        aria-label={`Search ${title}`}
        placeholder="Search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="w-full sm:w-52 h-8 pl-8 pr-3 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
      />
    </div>
  );

  return (
    <Panel title={title} caption={caption} count={shown.length} columns={columns} rows={shown} actions={searchBox}>
      <div className="overflow-auto max-h-[420px]">
        <table className="w-full text-[13px] border-collapse">
          <thead className="sticky top-0 bg-slate-50 shadow-[0_1px_0_rgb(226,232,240)]">
            <tr>
              {columns.map((c) => (
                <th
                  key={c.label}
                  className={`px-3 first:pl-5 last:pr-5 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500 whitespace-nowrap ${c.right ? 'text-right' : 'text-left'}`}
                >
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {shown.map((row, i) => (
              <tr key={row.key || row._id || row.sort || i} className="hover:bg-slate-50">
                {columns.map((c) => (
                  <td
                    key={c.label}
                    className={`px-3 first:pl-5 last:pr-5 py-3 text-slate-600 first:font-medium first:text-slate-900 ${c.right ? 'text-right tabular-nums whitespace-nowrap' : 'text-left'}`}
                  >
                    {c.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {!shown.length && <Empty />}
      </div>
    </Panel>
  );
}

// Horizontal bar chart: the longest bar is the biggest number. With `onSelect`,
// each bar is clickable.
export function BarList({ title, caption, rows, columns, note, onSelect, limit = 6 }) {
  const [all, setAll] = useState(false);
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <Panel title={title} caption={caption} columns={columns} rows={rows}>
      {rows.length ? (
        <ul className="m-0 px-5 py-3 list-none space-y-3">
          {(all ? rows : rows.slice(0, limit)).map((r) => {
            const bar = (
              <>
                <span className="flex items-baseline justify-between gap-3 mb-1 text-[13px]">
                  <span className="font-medium text-slate-800">{r.name}</span>
                  <span className="inline-flex items-center gap-1 text-right tabular-nums text-slate-500">
                    {note(r)}
                    {onSelect && <ChevronRight size={14} className="self-center text-indigo-500" />}
                  </span>
                </span>
                <span className="block h-2 rounded bg-slate-100">
                  <span className="block h-full rounded bg-indigo-500" style={{ width: `${(r.count / max) * 100}%` }} />
                </span>
              </>
            );
            return (
              <li key={r.key || r.sort || r.name} title={onSelect ? `Open the ${r.name} list` : `${r.name}: ${r.count}`}>
                {onSelect ? (
                  <button
                    type="button"
                    onClick={() => onSelect(r)}
                    className="block w-full box-content -mx-2 px-2 py-1 text-left rounded-lg hover:bg-indigo-50 cursor-pointer"
                  >
                    {bar}
                  </button>
                ) : (
                  bar
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty />
      )}
      {rows.length > limit && (
        <button type="button" onClick={() => setAll(!all)} className="w-full py-2.5 border-t border-slate-100 text-xs font-medium text-indigo-600 hover:bg-slate-50">
          {all ? 'Show less' : `Show all ${rows.length}`}
        </button>
      )}
    </Panel>
  );
}

// Project stages left to right, in the order work moves through them.
export function StageFlow({ title, caption, stages, columns, rows }) {
  return (
    <Panel title={title} caption={caption} columns={columns} rows={rows}>
      <ol className="m-0 p-4 list-none grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        {stages.map((s, i) => (
          <li key={s.label} className={`relative rounded-lg border p-3 ${s.count ? 'border-indigo-200 bg-indigo-50/60' : 'border-slate-200 bg-white'}`}>
            <p className="m-0 text-[11px] font-semibold text-slate-400">STEP {i + 1}</p>
            <p className={`m-0 my-1 text-3xl font-semibold tabular-nums ${s.count ? 'text-slate-900' : 'text-slate-300'}`}>{s.count}</p>
            <p className="m-0 text-[13px] font-semibold leading-4 text-slate-800">{s.label}</p>
            <p className="m-0 mt-1 text-[11px] leading-4 text-slate-500">{s.hint}</p>
            {i < stages.length - 1 && (
              <ChevronRight size={14} className="hidden xl:block absolute -right-[13px] top-1/2 -translate-y-1/2 text-slate-400" />
            )}
          </li>
        ))}
      </ol>
    </Panel>
  );
}

// One bar per currency: how much of the billed amount has come in.
export function PaymentProgress({ title, caption, totals, drafts, amount, columns, rows }) {
  return (
    <Panel title={title} caption={caption} columns={columns} rows={rows}>
      {totals.filter((t) => t.billed > 0).map((t) => {
        const percent = Math.round((t.received / t.billed) * 100);
        return (
          <div key={t.key} className="px-5 py-4 border-b border-slate-100 last:border-b-0">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
              <p className="m-0 text-sm font-semibold text-slate-900">
                {t.currency}: {amount(t.billed)} billed
              </p>
              <p className="m-0 text-sm font-semibold text-slate-700">{percent}% received</p>
            </div>
            <div className="flex gap-0.5 h-3 rounded overflow-hidden bg-slate-100">
              {t.received > 0 && <div className="bg-emerald-500" style={{ width: `${(t.received / t.billed) * 100}%` }} />}
              {t.outstanding > 0 && <div className="bg-amber-500 flex-1" />}
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-1 mt-2 text-[13px] text-slate-600 tabular-nums">
              <span className="inline-flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" /> Received {amount(t.received)}
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-sm bg-amber-500" /> Pending {amount(t.outstanding)}
              </span>
            </div>
          </div>
        );
      })}
      {!totals.some((t) => t.billed > 0) && <Empty />}
      {drafts.length > 0 && (
        <p className="m-0 px-5 py-3 border-t border-slate-100 bg-slate-50 text-xs text-slate-600">
          Drafts, not billed yet: {drafts.map((d) => `${d.currency} ${amount(d.total)} (${d.count})`).join(', ')}
        </p>
      )}
    </Panel>
  );
}

const DAY_CHOICES = [30, 60, 90, 120, 180];
const SYMBOLS = { INR: '₹', USD: '$', EUR: '€', GBP: '£' };
// ₹10.23 K
const short = (currency, value) =>
  `${SYMBOLS[currency] || `${currency} `}${value >= 1000 ? `${(value / 1000).toFixed(2)} K` : value.toFixed(2)}`;
const pendingText = (pending) =>
  Object.entries(pending)
    .map(([currency, value]) => short(currency, value))
    .join(' · ');
// 19 Nov 26
const shortDate = (day) =>
  day
    ? new Date(`${day}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' })
    : 'No project yet';

// Name, what they still owe, and the date of their last project.
function ClientRows({ rows, fullPage }) {
  if (!rows.length) return <Empty />;
  return (
    <ul className={`m-0 p-0 list-none divide-y divide-slate-100 ${fullPage ? '' : 'max-h-[420px] overflow-y-auto'}`}>
      {rows.map((r) => (
        <li key={r.key} className="px-5 py-3 flex items-center justify-between gap-4 hover:bg-slate-50">
          <div className="min-w-0">
            <p className="m-0 text-sm font-semibold text-slate-900">{r.name}</p>
            {pendingText(r.pending) && (
              <p className="m-0 mt-0.5 text-xs text-slate-500">Outstanding Amt: {pendingText(r.pending)}</p>
            )}
          </div>
          <span className={`shrink-0 text-[13px] tabular-nums ${r.last ? 'text-slate-700' : 'text-slate-400'}`}>
            {shortDate(r.last)}
          </span>
        </li>
      ))}
    </ul>
  );
}

// The Inactive (or, on its own page, Active) clients for a chosen number of days.
export function InactiveClients({ entry, days, setDays, fullPage }) {
  const { clients: rows, share, name } = entry;
  const active = entry.key === 'active';
  const [custom, setCustom] = useState(() => !DAY_CHOICES.includes(days));
  const [search, setSearch] = useState('');
  const needle = search.trim().toLowerCase();
  const shown = needle ? rows.filter((r) => String(r.name).toLowerCase().includes(needle)) : rows;

  const columns = [
    { label: 'Client', csv: (r) => r.name },
    { label: 'Last Project Date', csv: (r) => r.last || 'No project yet' },
    { label: 'Days since last project', csv: (r) => r.daysSince ?? '' },
    { label: 'Outstanding Amt', csv: (r) => Object.entries(r.pending).map(([c, v]) => `${c} ${v.toFixed(2)}`).join(' · ') },
  ];
  const chip = (active) =>
    `px-4 py-1.5 rounded-full border text-[13px] font-medium ${
      active ? 'bg-emerald-600 border-emerald-600 text-white' : 'bg-white border-slate-300 text-slate-600 hover:border-emerald-500'
    }`;

  return (
    <Panel
      title={`${name} clients`}
      caption={`${active ? 'Sent a' : 'No'} project in the chosen days, counted from today`}
      columns={columns}
      rows={shown}
      actions={
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            type="search"
            aria-label={`Search ${name} clients`}
            placeholder="Search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full sm:w-52 h-8 pl-8 pr-3 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
          />
        </div>
      }
    >
      <div className="px-5 py-3 flex flex-wrap items-center gap-2 border-b border-slate-200">
        {DAY_CHOICES.map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={!custom && days === n}
            onClick={() => {
              setCustom(false);
              setDays(n);
            }}
            className={chip(!custom && days === n)}
          >
            {n} Days
          </button>
        ))}
        <button type="button" aria-pressed={custom} onClick={() => setCustom(true)} className={chip(custom)}>
          Custom
        </button>
        {custom && (
          <label className="flex items-center gap-2 text-xs text-slate-500">
            <input
              type="number"
              min="1"
              aria-label="Number of days"
              defaultValue={days}
              onChange={(e) => Number(e.target.value) >= 1 && setDays(Math.floor(Number(e.target.value)))}
              className="w-20 h-8 px-2 border border-slate-300 rounded-lg text-[13px] text-slate-700"
            />
            days
          </label>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 bg-slate-50 border-b border-slate-200 text-center">
        {[
          [active ? `Active in last ${days} Days` : `Inactive Since ${days} Days`, rows.length],
          ['% of Total Clients', `${share.toFixed(2)} %`],
        ].map(([label, value]) => (
          <div key={label} className="bg-white border border-slate-200 rounded-xl py-4 shadow-sm">
            <p className="m-0 text-sm text-slate-500">{label}</p>
            <p className="m-0 mt-1 text-2xl font-semibold text-slate-900 tabular-nums">{value}</p>
          </div>
        ))}
      </div>

      <p className="m-0 px-5 py-2.5 text-right text-[13px] font-semibold text-slate-900 border-b border-slate-200">Last Project Date</p>
      <ClientRows rows={shown} fullPage={fullPage} />
    </Panel>
  );
}

export const DataState = ({ error, retry }) =>
  error ? (
    <div className="py-20 text-center">
      <p className="text-sm font-bold text-rose-600">{error}</p>
      <button type="button" onClick={retry} className="px-5 py-2 bg-indigo-600 text-white rounded-xl text-sm font-semibold">
        Try again
      </button>
    </div>
  ) : (
    <p className="py-20 text-center text-sm font-semibold text-slate-500">Loading reports…</p>
  );
