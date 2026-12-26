import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Clock, CheckCircle2, ClipboardCheck, Receipt, FilePlus2, Loader2 } from "lucide-react";
import { getDashboardInsights } from "../lib/dashboardApi";

// Status cards, per-currency revenue cards and the three report tables
// (projects per month, quarterly revenue, monthly sales with the yearly average).

const SYMBOL = { INR: "₹", USD: "$", EUR: "€", GBP: "£" };
const money = (currency, value) =>
  `${SYMBOL[currency] || ""}${Math.round(value || 0).toLocaleString(currency === "INR" ? "en-IN" : "en-US")}`;

const StatCard = ({ icon: Icon, symbol, label, value, sub, gradient, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="text-left bg-white/70 rounded-3xl p-5 border border-white shadow-lg shadow-slate-200/50 hover:shadow-xl hover:-translate-y-0.5 transition-all"
  >
    <div className="flex items-center justify-between mb-4">
      <div className={`p-2.5 rounded-xl bg-gradient-to-br ${gradient} text-white shadow-md`}>
        {Icon ? <Icon className="w-4 h-4" /> : <span className="block w-4 h-4 text-center text-sm font-black leading-4">{symbol}</span>}
      </div>
    </div>
    <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-500 mb-1">{label}</p>
    <p className="text-2xl font-black text-slate-800 tracking-tight">{value}</p>
    {sub && <p className="mt-1.5 text-[11px] font-semibold text-slate-500 leading-snug">{sub}</p>}
  </button>
);

const ReportTable = ({ title, caption, children }) => (
  <div className="bg-white/80 rounded-[2rem] border border-white shadow-xl shadow-slate-200/60 overflow-hidden">
    <div className="px-6 pt-6 pb-3">
      <h3 className="text-lg font-black text-slate-900 tracking-tight italic">{title}</h3>
      {caption && <p className="text-[11px] font-bold uppercase tracking-widest text-slate-400 mt-0.5">{caption}</p>}
    </div>
    <div className="overflow-x-auto">{children}</div>
  </div>
);

const th = "px-5 py-3 text-[10px] font-black uppercase tracking-widest text-slate-500 text-right first:text-left whitespace-nowrap";
const td = "px-5 py-3 text-[13px] font-semibold text-slate-700 text-right first:text-left whitespace-nowrap tabular-nums";

export default function DashboardInsights() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    getDashboardInsights()
      .then((res) => !cancelled && res.success && setData(res.data))
      .catch(() => !cancelled && setError("Could not load the extra dashboard figures."));
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) return <p className="text-sm font-bold text-rose-500">{error}</p>;
  if (!data) {
    return (
      <div className="flex items-center gap-2 text-sm font-bold text-slate-400">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading more figures…
      </div>
    );
  }

  const { cards, currencies, projectsPerMonth, quarterlyRevenue, monthlySales } = data;
  const pendingSub = Object.entries(cards.pendingInvoices.byCurrency)
    .map(([c, v]) => money(c, v))
    .join(" · ");
  const otherCurrencies = Object.entries(cards.revenue.other || {});

  return (
    <div className="space-y-6">
      {/* Project and invoice status */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
        <StatCard icon={Clock} label="In Progress" value={cards.inProgress.toLocaleString()} sub="Projects being worked on" gradient="from-blue-500 to-indigo-600" onClick={() => navigate("/projects")} />
        <StatCard icon={CheckCircle2} label="Completed Projects" value={cards.completed.toLocaleString()} sub="Delivered projects" gradient="from-emerald-500 to-teal-600" onClick={() => navigate("/projects")} />
        <StatCard icon={ClipboardCheck} label="PO Received" value={cards.poReceived.toLocaleString()} sub="Projects with a client PO" gradient="from-violet-500 to-purple-600" onClick={() => navigate("/projects")} />
        <StatCard icon={Receipt} label="Pending Invoices" value={cards.pendingInvoices.count.toLocaleString()} sub={pendingSub || "Nothing pending"} gradient="from-amber-500 to-orange-600" onClick={() => navigate("/invoice")} />
        <StatCard icon={FilePlus2} label="To Be Invoiced" value={cards.toBeInvoiced.toLocaleString()} sub="Delivered, no invoice yet" gradient="from-rose-500 to-pink-600" onClick={() => navigate("/projects")} />
      </div>

      {/* Revenue per currency */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {currencies.map((c) => (
          <StatCard
            key={c}
            symbol={SYMBOL[c]}
            label={`${c} Revenue`}
            value={money(c, cards.revenue[c])}
            sub="Invoiced, all time"
            gradient="from-slate-700 to-slate-900"
            onClick={() => navigate("/invoice")}
          />
        ))}
      </div>
      {otherCurrencies.length > 0 && (
        <p className="text-[11px] font-bold text-slate-500">
          Other currencies: {otherCurrencies.map(([c, v]) => `${c} ${Math.round(v).toLocaleString()}`).join(" · ")}
        </p>
      )}

      {/* Report tables */}
      <ReportTable title="Quarterly Revenue" caption="Last 4 quarters · invoiced">
        <table className="w-full">
          <thead>
            <tr className="bg-slate-50/80">
              <th className={th}>Quarter</th>
              {currencies.map((c) => (
                <th key={c} className={th}>{c}</th>
              ))}
              <th className={th}>Invoices</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {quarterlyRevenue.map((row) => (
              <tr key={row.key} className="hover:bg-indigo-50/30">
                <td className={td}>{row.label}</td>
                {currencies.map((c) => (
                  <td key={c} className={td}>{money(c, row[c])}</td>
                ))}
                <td className={td}>{row.invoices}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </ReportTable>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <ReportTable title="Projects per Month" caption="Last 12 months">
          <table className="w-full">
            <thead>
              <tr className="bg-slate-50/80">
                <th className={th}>Month</th>
                <th className={th}>New</th>
                <th className={th}>Completed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {projectsPerMonth.map((row) => (
                <tr key={row.month} className="hover:bg-indigo-50/30">
                  <td className={td}>{row.label}</td>
                  <td className={td}>{row.created}</td>
                  <td className={td}>{row.completed}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-slate-50/80">
                <td className={`${td} font-black`}>Total</td>
                <td className={`${td} font-black`}>{projectsPerMonth.reduce((n, r) => n + r.created, 0)}</td>
                <td className={`${td} font-black`}>{projectsPerMonth.reduce((n, r) => n + r.completed, 0)}</td>
              </tr>
            </tfoot>
          </table>
        </ReportTable>
        <ReportTable title="Average Monthly Sales" caption="Last 12 months · invoiced">
          <table className="w-full">
            <thead>
              <tr className="bg-slate-50/80">
                <th className={th}>Month</th>
                {currencies.map((c) => (
                  <th key={c} className={th}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {monthlySales.months.map((row) => (
                <tr key={row.month} className="hover:bg-indigo-50/30">
                  <td className={td}>{row.label}</td>
                  {currencies.map((c) => (
                    <td key={c} className={td}>{money(c, row[c])}</td>
                  ))}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-slate-50/80">
                <td className={`${td} font-black`}>Total (12 months)</td>
                {currencies.map((c) => (
                  <td key={c} className={`${td} font-black`}>{money(c, monthlySales.total[c])}</td>
                ))}
              </tr>
              <tr className="bg-indigo-50/60">
                <td className={`${td} font-black text-indigo-700`}>Average / month</td>
                {currencies.map((c) => (
                  <td key={c} className={`${td} font-black text-indigo-700`}>{money(c, monthlySales.average[c])}</td>
                ))}
              </tr>
            </tfoot>
          </table>
        </ReportTable>
      </div>
    </div>
  );
}
