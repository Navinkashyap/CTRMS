import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Banknote,
  Building2,
  CheckCircle2,
  FileText,
  Globe,
  Hourglass,
  Layers,
  PencilLine,
  Receipt,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import { useReport } from '../lib/useReport';
import { usePersistentState } from '../lib/usePersistentState';
import { STATUS, projectStatusStyle } from '../lib/projectStatus';
import { BarList, Cards, DataState, InactiveClients, PaymentProgress, ReportTable, StageFlow, Summary } from '../components/ReportWidgets';
import { PERIODS, periodRange } from '../lib/reports';

const TABS = {
  clients: { label: 'Clients', icon: Building2 },
  projects: { label: 'Projects', icon: Layers },
  invoices: { label: 'Invoices', icon: FileText },
};

const amount = (value) =>
  (value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const showDay = (day) => (day ? day.split('-').reverse().join('/') : '—');
const valueText = (values) =>
  Object.entries(values)
    .map(([c, v]) => `${c} ${amount(v)}`)
    .join(' · ') || '—';

// Column helpers. `csv` is what goes into the downloaded file (plain numbers).
const col = (label, key, extra = {}) => ({ label, csv: (r) => r[key], render: (r) => r[key] || '—', ...extra });
const num = (label, key) => col(label, key, { right: true, render: (r) => r[key] });
const money = (label, key) => ({
  label,
  right: true,
  csv: (r) => (r[key] || 0).toFixed(2),
  render: (r) => (r[key] ? amount(r[key]) : <span className="text-slate-300">{amount(0)}</span>),
});
const date = (label, csv) => ({ label, csv, render: (r) => showDay(csv(r)) });
const share = { label: 'Share %', csv: (r) => r.share.toFixed(1) };
const values = {
  label: 'Value',
  right: true,
  csv: (r) => valueText(r.values),
  render: (r) => valueText(r.values).split(' · ').map((line) => <span key={line} className="block">{line}</span>),
};
// names get room to read; ids never break
const wide = (label, key) => col(label, key, { render: (r) => <span className="block min-w-[110px]">{r[key] || '—'}</span> });
const statusCol = (label, key) =>
  col(label, key, {
    render: (r) => (
      <span className={`inline-block px-2 py-0.5 rounded-md text-xs font-medium border whitespace-nowrap ${projectStatusStyle(r[key])}`}>
        {r[key]}
      </span>
    ),
  });

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const late = {
  label: 'Late by',
  csv: (p) => (p.overdue ? plural(p.lateDays, 'day') : ''),
  render: (p) =>
    p.overdue ? (
      <span className="inline-flex items-center gap-1 whitespace-nowrap font-semibold text-rose-600">
        <AlertTriangle size={13} /> {plural(p.lateDays, 'day')}
      </span>
    ) : (
      <span className="text-slate-300">—</span>
    ),
};

function ClientsReport({ data: r, days, setDays }) {
  const navigate = useNavigate();
  const inactive = r.activity.find((a) => a.key === 'inactive');
  const countries = r.byCountry.filter((c) => c.key !== 'not set');
  const barNote = (row) => `${plural(row.count, 'client')} · ${row.share.toFixed(1)}%`;
  const countColumns = (label) => [col(label, 'name'), num('Clients', 'count'), share];
  return (
    <>
      <Summary>
        {r.added.length ? (
          <>
            <b>{plural(r.added.length, 'client')}</b> added{countries.length > 0 && <> from <b>{countries.length === 1 ? '1 country' : `${countries.length} countries`}</b></>}.
            {countries.length > 0 && <> The most are from <b>{countries[0].name}</b> ({countries[0].count}).</>}
          </>
        ) : (
          <>No new clients were added in this period.</>
        )}{' '}
        <b className="text-amber-700">
          {inactive.count} of {r.totalClients} clients
        </b>{' '}
        have not sent a project in the last {days} days.
      </Summary>
      <Cards
        items={[
          { label: 'Total clients', value: r.totalClients, hint: 'Everyone on the client list', icon: Users, tone: 'blue' },
          { label: 'New clients', value: r.added.length, hint: 'Added in this period', icon: UserPlus, tone: 'blue' },
          { label: 'Gave us projects', value: r.withProjects, hint: 'Clients with a project', icon: Layers },
          { label: 'Invoiced', value: r.withInvoices, hint: 'Clients we sent a bill to', icon: Receipt },
          { label: 'Countries', value: countries.length, hint: 'Where new clients are based', icon: Globe },
        ]}
      />
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
        <BarList title="Where clients are from" caption="New clients by country" rows={r.byCountry} columns={countColumns('Country')} note={barNote} />
        <BarList
          title="Client status"
          caption={`Project in last ${days} days = Active. Click to view.`}
          rows={r.activity}
          onSelect={(row) => navigate(`/report/clients/${row.key}`)}
          columns={countColumns('Status')}
          note={barNote}
        />
      </div>
      <InactiveClients entry={inactive} days={days} setDays={setDays} />
      <ReportTable
        title="New client details"
        caption="Contact details of clients added in this period"
        searchable
        rows={r.added}
        columns={[
          col('Code', 'membershipCode', { render: (c) => <span className="whitespace-nowrap">{c.membershipCode || '—'}</span> }),
          col('Client', 'name'),
          col('Status', 'status'),
          col('Country', 'country'),
          col('Currency', 'currency'),
          col('Email', 'email'),
          col('Phone', 'phone'),
          date('Added on', (c) => c.addedOn),
        ]}
      />
    </>
  );
}

const STAGES = [
  [STATUS.ADDED, 'Not started', 'Manager has not accepted yet'],
  [STATUS.IN_PROGRESS, 'In progress', 'Work is going on'],
  [STATUS.DELIVERED, 'Delivered', 'Sent to the client'],
  [STATUS.TO_INVOICE, 'Bill to be sent', 'Invoice not raised yet'],
  [STATUS.UNPAID, 'Payment pending', 'Billed, money not received'],
  [STATUS.PAID, 'Paid', 'Money received'],
];

function ProjectsReport({ data: r }) {
  const countOf = (status) => r.byStatus.find((s) => s.name === status)?.count || 0;
  const stages = STAGES.map(([status, label, hint]) => ({ label, hint, count: countOf(status) }));
  // any other stored status (e.g. "On Hold") still has to be counted somewhere
  r.byStatus
    .filter((s) => !STAGES.some(([status]) => status === s.name))
    .forEach((s) => stages.push({ label: s.name, hint: 'Other status', count: s.count }));
  const groupColumns = (label) => [col(label, 'name'), num('Projects', 'count'), values];
  return (
    <>
      <Summary>
        {r.rows.length ? (
          <>
            <b>{plural(r.rows.length, 'project')}</b> received. <b>{r.open}</b> still to be delivered
            {r.overdue > 0 ? (
              <>, and <b className="text-rose-600">{r.overdue} of them are past the due date</b>.</>
            ) : (
              <>, none of them late.</>
            )}
          </>
        ) : (
          <>No projects were received in this period.</>
        )}
      </Summary>
      <Cards
        items={[
          { label: 'Total projects', value: r.rows.length, hint: 'Received in this period', icon: Layers, tone: 'blue' },
          { label: 'Still open', value: r.open, hint: 'Not delivered yet', icon: Hourglass, tone: 'amber' },
          { label: 'Late', value: r.overdue, hint: 'Open and past due date', icon: AlertTriangle, tone: r.overdue ? 'red' : 'slate' },
          { label: 'Delivered', value: r.done, hint: 'Work completed', icon: CheckCircle2, tone: 'green' },
          { label: 'Bill to be sent', value: r.toInvoice, hint: 'Delivered, not invoiced', icon: Receipt },
        ]}
      />
      <StageFlow
        title="Where each project stands"
        caption="Projects move from left to right"
        stages={stages}
        rows={r.byStatus}
        columns={[col('Status', 'name'), num('Projects', 'count'), values]}
      />
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
        <BarList
          title="Projects received each month"
          rows={r.byMonth}
          columns={groupColumns('Month')}
          note={(row) => `${plural(row.count, 'project')} · ${valueText(row.values)}`}
        />
        <BarList
          title="Which clients send the most"
          rows={r.byClient}
          columns={groupColumns('Client')}
          note={(row) => `${plural(row.count, 'project')} · ${valueText(row.values)}`}
        />
      </div>
      <ReportTable
        title="All projects"
        searchable
        rows={r.rows}
        columns={[
          col('Project ID', 'projectId', { render: (p) => <span className="whitespace-nowrap">{p.projectId || '—'}</span> }),
          wide('Project', 'name'),
          wide('Client', 'client'),
          statusCol('Status', 'status'),
          date('Received on', (p) => p.received),
          date('Due date', (p) => p.due),
          late,
          values,
        ]}
      />
    </>
  );
}

function InvoicesReport({ data: r }) {
  const total = (key) => (r.totals.length ? r.totals.map((t) => `${t.currency} ${amount(t[key])}`) : ['0.00']);
  const pending = r.totals.filter((t) => t.outstanding > 0).map((t) => `${t.currency} ${amount(t.outstanding)}`);
  const sums = [money('Billed', 'billed'), money('Received', 'received'), money('Pending', 'outstanding')];
  const statusColumns = [col('Status', 'name'), col('Currency', 'currency'), num('Invoices', 'count'), money('Amount', 'total')];
  return (
    <>
      <Summary>
        {r.issued ? (
          <>
            <b>{plural(r.issued, 'invoice')}</b> raised.{' '}
            {pending.length ? (
              <>Money still to be received: <b className="text-amber-700">{pending.join(' and ')}</b>.</>
            ) : (
              <>All billed money has been received.</>
            )}
          </>
        ) : (
          <>No invoices were raised in this period.</>
        )}
      </Summary>
      <Cards
        items={[
          { label: 'Invoices raised', value: r.issued, hint: 'Dated in this period', icon: FileText, tone: 'blue' },
          { label: 'Total billed', value: total('billed'), hint: 'Including GST', icon: Banknote, tone: 'blue' },
          { label: 'Money received', value: total('received'), hint: 'Invoices marked paid', icon: Wallet, tone: 'green' },
          { label: 'Money pending', value: total('outstanding'), hint: 'Not paid yet', icon: Hourglass, tone: 'amber' },
          { label: 'Drafts', value: r.drafts, hint: 'Not final, not counted', icon: PencilLine },
        ]}
      />
      <PaymentProgress
        title="How much money has come in"
        caption="Green is received, yellow is still pending"
        totals={r.totals}
        drafts={r.byStatus.filter((s) => s.name === STATUS.TO_INVOICE)}
        amount={amount}
        rows={r.byStatus}
        columns={statusColumns}
      />
      <ReportTable
        title="Who has to pay us"
        caption="Bills and payments for each client"
        searchable
        rows={r.byClient}
        columns={[wide('Client', 'name'), col('Currency', 'currency'), num('Invoices', 'count'), ...sums]}
      />
      <ReportTable
        title="Month by month"
        caption="Billing and GST of each month"
        rows={r.byMonth}
        columns={[
          col('Month', 'name'),
          col('Currency', 'currency'),
          num('Invoices', 'count'),
          money('Before tax', 'taxable'),
          money('CGST', 'cgst'),
          money('SGST', 'sgst'),
          money('IGST', 'igst'),
          ...sums,
        ]}
      />
      <ReportTable
        title="All invoices"
        searchable
        rows={r.rows}
        columns={[
          col('Invoice No.', 'number', { render: (i) => <span className="whitespace-nowrap">{i.number || '—'}</span> }),
          date('Date', (i) => i.date),
          wide('Client', 'client'),
          statusCol('Status', 'status'),
          col('Currency', 'currency'),
          money('Before tax', 'subtotal'),
          money('GST', 'tax'),
          money('Total', 'total'),
        ]}
      />
    </>
  );
}

const VIEWS = { clients: ClientsReport, projects: ProjectsReport, invoices: InvoicesReport };

export default function Reports() {
  const [saved, setSaved] = usePersistentState('Reports.view', { tab: 'clients', period: 'all', from: '', to: '' }, { session: true });

  const tab = VIEWS[saved.tab] ? saved.tab : 'clients';
  const period = PERIODS[saved.period] ? saved.period : 'all';
  const range = useMemo(
    () => (period === 'custom' ? { from: saved.from, to: saved.to } : periodRange(period)),
    [period, saved.from, saved.to]
  );

  // how long without a project makes a client inactive; shared with the client list page
  const [days, setDays] = usePersistentState('Reports.inactiveDays', 30, { session: true });
  // the server works out the figures for the tab and filters on screen
  const { data, error, updating, load } = useReport(tab, tab === 'clients' ? { ...range, days } : range);

  const View = VIEWS[tab];
  // Picking a date switches to "Custom", keeping the other end as it was shown.
  const setDate = (key, value) => setSaved({ ...saved, ...range, period: 'custom', [key]: value });
  const field = 'px-3.5 py-2.5 bg-slate-50/50 hover:bg-slate-50 border border-slate-200 rounded-2xl text-sm font-medium text-slate-700 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all focus:bg-white';

  return (
    // data-no-export: every table here has its own CSV button, so the header's is hidden.
    <div data-no-export className="font-sans text-slate-900 min-h-screen bg-[#fafbfc] px-4 sm:px-8 pt-2 pb-10 animate-in fade-in duration-700">
      <div className="max-w-[1400px] mx-auto space-y-3">
        {/* Modern Header Section (Sticky / Non-scrollable) */}
        <div className="sticky top-0 z-30 bg-[#fafbfc]/95 backdrop-blur-md pt-1 pb-1.5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-4 sm:px-6 rounded-3xl border border-slate-100 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)]">
            <div className="space-y-1.5">
              <div className="flex items-center gap-3 flex-wrap">
                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight bg-gradient-to-r from-slate-900 via-blue-800 to-indigo-900 bg-clip-text text-transparent">
                  Reports
                </h1>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-600 border border-indigo-100 font-semibold text-[10px] uppercase tracking-wider">
                  {TABS[tab]?.label || tab}
                </span>
              </div>
              <p className="text-slate-500 text-sm font-medium tracking-wide">
                {range.from || range.to ? `Showing ${showDay(range.from)} to ${showDay(range.to)}` : 'Showing all records, from the beginning till today'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select aria-label="Period" className={field} value={period} onChange={(e) => setSaved({ ...saved, ...range, period: e.target.value })}>
                {Object.entries(PERIODS).map(([key, label]) => (
                  <option key={key} value={key}>{label}</option>
                ))}
              </select>
              <input type="date" aria-label="From date" className={field} value={range.from} onChange={(e) => setDate('from', e.target.value)} />
              <span className="text-xs font-medium text-slate-400">to</span>
              <input type="date" aria-label="To date" className={field} value={range.to} onChange={(e) => setDate('to', e.target.value)} />
            </div>
          </div>
        </div>

        <nav className="flex gap-6 border-b border-slate-200">
          {Object.entries(TABS).map(([key, item]) => (
            <button
              key={key}
              type="button"
              aria-pressed={tab === key}
              onClick={() => setSaved({ ...saved, tab: key })}
              className={`-mb-px inline-flex items-center gap-2 px-1 py-2.5 border-b-2 text-sm font-medium transition-colors ${
                tab === key
                  ? 'border-indigo-600 text-indigo-600'
                  : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
              }`}
            >
              <item.icon size={16} />
              {item.label}
            </button>
          ))}
        </nav>

        {data ? (
          <div aria-busy={updating} className={`space-y-4 transition-opacity ${updating ? 'opacity-60' : ''}`}>
            <View data={data} days={days} setDays={setDays} />
          </div>
        ) : (
          <DataState error={error} retry={load} />
        )}
      </div>
    </div>
  );
}
