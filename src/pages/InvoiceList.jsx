import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileText,
  ChevronLeft,
  ChevronRight,
  Plus,
  Eye,
  Edit,
  Trash2,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Settings
} from 'lucide-react';
import { getInvoices, deleteInvoice } from '../lib/invoiceApi';
import { getProjects } from '../lib/projectApi';
import { usePersistentState } from '../lib/usePersistentState';
import { useAutoRefresh } from '../lib/useAutoRefresh';
import { INVOICE_LABELS, STATUS, invoiceLabel, invoiceProjectIds, projectStatusStyle } from '../lib/projectStatus';

const LABELS = [...new Set(Object.values(INVOICE_LABELS))];

export default function InvoiceList() {
  const navigate = useNavigate();
  const [invoices, setInvoices] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = usePersistentState('InvoiceList.filters', {
    invoiceNo: '',
    vendor: '',
    status: 'Status',
  }, { session: true });

  // Manual column widths (px), keyed by column id — lets users drag a column
  // border to resize it. Persisted so the layout survives a refresh.
  const [colWidths, setColWidths] = useState(() => {
    try {
      const saved = localStorage.getItem('invoiceListColWidths');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  const resizingRef = useRef(null);

  const startResize = (e, colId) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startWidth = colWidths[colId] || e.currentTarget.parentElement.offsetWidth;
    resizingRef.current = { colId, startX, startWidth };

    const onMouseMove = (moveEvent) => {
      if (!resizingRef.current) return;
      const { colId: id, startX: sx, startWidth: sw } = resizingRef.current;
      const newWidth = Math.max(80, sw + (moveEvent.clientX - sx));
      setColWidths((prev) => ({ ...prev, [id]: newWidth }));
    };
    const onMouseUp = () => {
      resizingRef.current = null;
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      setColWidths((current) => {
        localStorage.setItem('invoiceListColWidths', JSON.stringify(current));
        return current;
      });
    };
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  };

  const colStyle = (colId) =>
    colWidths[colId] ? { width: `${colWidths[colId]}px`, minWidth: `${colWidths[colId]}px`, maxWidth: `${colWidths[colId]}px` } : undefined;

  const ResizeHandle = ({ colId }) => (
    <div
      onMouseDown={(e) => startResize(e, colId)}
      onClick={(e) => e.stopPropagation()}
      className="absolute top-0 right-0 h-full w-2 cursor-col-resize hover:bg-indigo-200/60 active:bg-indigo-300"
    />
  );

  // silent: background refresh — no spinner, and the list stays if it fails.
  const fetchInvoices = async ({ silent = false } = {}) => {
    try {
      if (!silent) setLoading(true);
      const [data, projectsData] = await Promise.all([getInvoices(), getProjects().catch(() => null)]);
      setInvoices(data);
      if (projectsData) setProjects(projectsData);
    } catch (err) {
      console.error('Failed to fetch invoices', err);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    fetchInvoices();
  }, []);

  useAutoRefresh(() => fetchInvoices({ silent: true }));

  // Delivered work still waiting for its invoice, with the draft if one was started.
  const toInvoice = projects
    .filter((p) => [STATUS.DELIVERED, STATUS.TO_INVOICE].includes(p.status))
    .map((p) => ({ ...p, draft: invoices.find((inv) => inv.status === 'Draft' && invoiceProjectIds(inv).includes(p._id)) }));
  // A filter remembered from before may hold a value that no longer exists.
  const statusFilter = LABELS.includes(filters.status) ? filters.status : 'Status';

  const handleDelete = async (id, invoiceNumber) => {
    if (!window.confirm(`Delete invoice ${invoiceNumber}?`)) return;
    try {
      await deleteInvoice(id);
      setInvoices((prev) => prev.filter((inv) => inv._id !== id));
      fetchInvoices({ silent: true }); // its projects go back to "Invoice to client"
    } catch (err) {
      console.error(err);
      alert('Failed to delete invoice');
    }
  };

  const [sortConfig, setSortConfig] = usePersistentState('InvoiceList.sort', { key: 'invoiceNumber', direction: 'asc' });

  const requestSort = (key) => {
    let direction = 'asc';
    if (sortConfig.key === key) {
      if (sortConfig.direction === 'asc') direction = 'desc';
      else if (sortConfig.direction === 'desc') direction = null;
    }
    setSortConfig({ key: direction ? key : null, direction: direction || 'asc' });
  };

  const filteredInvoices = useMemo(() => {
    let result = invoices.filter((invoice) => {
      const matchesInvoiceNo = (invoice.invoiceNumber || '').toLowerCase().includes(filters.invoiceNo.toLowerCase());
      const matchesVendor = (invoice.billToCompany || '').toLowerCase().includes(filters.vendor.toLowerCase());
      const matchesStatus = statusFilter === 'Status' || invoiceLabel(invoice.status) === statusFilter;
      return matchesInvoiceNo && matchesVendor && matchesStatus;
    });

    if (sortConfig.key) {
      result = [...result].sort((a, b) => {
        let aVal = a[sortConfig.key];
        let bVal = b[sortConfig.key];

        if (aVal === null || aVal === undefined) return 1;
        if (bVal === null || bVal === undefined) return -1;

        if (typeof aVal === 'number' && typeof bVal === 'number') {
          return sortConfig.direction === 'asc' ? aVal - bVal : bVal - aVal;
        }

        const comp = String(aVal).localeCompare(String(bVal), undefined, { numeric: true, sensitivity: 'base' });
        return sortConfig.direction === 'asc' ? comp : -comp;
      });
    }

    return result;
  }, [invoices, filters, statusFilter, sortConfig]);

  return (
    <div className="font-sans text-slate-900 min-h-screen bg-[#fafbfc] px-4 sm:px-8 pt-2 pb-10 animate-in fade-in duration-700">
      <div className="max-w-[1400px] mx-auto space-y-3">

        {/* Modern Header Section (Sticky / Non-scrollable) */}
        <div className="sticky top-0 z-30 bg-[#fafbfc]/95 backdrop-blur-md pt-1 pb-1.5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-4 sm:px-6 rounded-3xl border border-slate-100 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)]">
            <div className="space-y-1.5">
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight bg-gradient-to-r from-slate-900 via-blue-800 to-indigo-900 bg-clip-text text-transparent">
                Invoice List
              </h1>
              <p className="text-slate-500 text-sm font-medium tracking-wide flex items-center gap-3">
                Manage and track all your client invoices and payments
                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-600 border border-indigo-100 font-semibold text-[10px] uppercase tracking-wider">
                  {filteredInvoices.length} INVOICES
                </span>
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => navigate('/master/invoice')}
                aria-label="Invoice Master"
                title="Invoice Master"
                className="flex items-center gap-2 px-3 sm:px-4 py-2.5 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-2xl text-sm font-semibold shadow-xs transition-all cursor-pointer"
              >
                <Settings className="w-4 h-4 text-indigo-600" />
                <span className="hidden sm:inline">Invoice Master</span>
              </button>
              <button
                onClick={() => navigate('/invoice/add-invoice')}
                aria-label="Create Invoice"
                title="Create Invoice"
                className="group relative flex items-center gap-2 px-3 sm:px-6 py-2.5 bg-indigo-600 text-white rounded-2xl text-sm font-semibold shadow-[0_4px_12px_-2px_rgba(79,70,229,0.3)] hover:bg-indigo-700 transition-all active:scale-95 cursor-pointer"
              >
                <Plus className="relative w-4 h-4" />
                <span className="hidden sm:inline relative">Create Invoice</span>
              </button>
            </div>
          </div>
        </div>

        {/* Delivered projects waiting for an invoice */}
        {!loading && toInvoice.length > 0 && (
          <div className="bg-white border border-slate-100 rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-hidden">
            <h2 className="m-0 px-6 py-4 text-sm font-bold text-slate-800 border-b border-slate-100">
              Projects to invoice ({toInvoice.length})
            </h2>
            <ul className="m-0 p-0 list-none divide-y divide-slate-50 max-h-64 overflow-y-auto">
              {toInvoice.map((p) => (
                <li key={p._id} className="px-6 py-3 flex flex-wrap items-center gap-3 text-[13px]">
                  <span className="font-bold text-indigo-600">{p.projectId}</span>
                  <span className="font-semibold text-slate-800">{p.projectName}</span>
                  <span className="text-slate-500">{p.client?.name || '—'}</span>
                  <span className={`px-3 py-1 rounded-full text-[11px] font-bold border ${projectStatusStyle(p.status)}`}>
                    {p.status}
                  </span>
                  <button
                    onClick={() =>
                      navigate('/invoice/add-invoice', {
                        state: p.draft ? { invoiceId: p.draft._id } : { projectId: p._id },
                      })
                    }
                    className="ml-auto px-4 py-1.5 bg-indigo-50 text-indigo-600 rounded-xl font-semibold hover:bg-indigo-600 hover:text-white transition-all"
                  >
                    {p.draft ? 'Open Draft' : 'Create Invoice'}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Invoice Table Card */}
        <div className="bg-white border border-slate-100 rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-hidden relative">
          {loading ? (
            <div className="flex items-center justify-center py-20">
              <div className="flex flex-col items-center gap-3">
                <div className="w-10 h-10 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
                <p className="text-sm font-semibold text-slate-500">Loading invoices…</p>
              </div>
            </div>
          ) : (
            <div className="overflow-auto max-h-[calc(100vh-260px)] custom-scrollbarThin">
              <table className="w-full text-left text-[13px] border-collapse min-w-[1000px] table-fixed">
                <thead className="sticky top-0 z-20 bg-slate-50 border-b border-slate-100 shadow-xs">
                  <tr className="bg-slate-50 border-b border-slate-100">
                    <th style={colStyle('idx')} className="relative px-4 py-3 font-black text-slate-700 uppercase tracking-wider text-[11px] border-r border-slate-100 w-12 text-center">#<ResizeHandle colId="idx" /></th>
                    <th style={colStyle('invoiceNo')} className="relative px-4 py-3 border-r border-slate-100 min-w-[200px] text-left">
                      <div className="space-y-2">
                        <div
                          onClick={() => requestSort('invoiceNumber')}
                          className="inline-flex items-center gap-1.5 cursor-pointer select-none group/th hover:text-indigo-600 transition-colors"
                          title="Sort by Invoice No."
                        >
                          <span className="font-black text-slate-700 group-hover/th:text-indigo-600 uppercase tracking-wider text-[11px]">Invoice No.</span>
                          <span className={`transition-all duration-200 ${sortConfig.key === 'invoiceNumber' ? 'text-indigo-600' : 'text-slate-300 group-hover/th:text-slate-500'}`}>
                            {sortConfig.key === 'invoiceNumber' ? (
                              sortConfig.direction === 'asc' ? <ArrowUp className="w-3.5 h-3.5" /> : <ArrowDown className="w-3.5 h-3.5" />
                            ) : (
                              <ArrowUpDown className="w-3.5 h-3.5 opacity-60 group-hover/th:opacity-100" />
                            )}
                          </span>
                        </div>
                        <div className="relative group">
                          <input
                            type="text"
                            placeholder=""
                            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all shadow-sm"
                            value={filters.invoiceNo}
                            onChange={(e) => setFilters({ ...filters, invoiceNo: e.target.value })}
                          />
                        </div>
                      </div>
                      <ResizeHandle colId="invoiceNo" />
                    </th>
                    <th style={colStyle('client')} className="relative px-4 py-3 border-r border-slate-100 min-w-[250px] text-left">
                      <div className="space-y-2 text-left">
                        <div
                          onClick={() => requestSort('billToCompany')}
                          className="inline-flex items-center gap-1.5 cursor-pointer select-none group/th hover:text-indigo-600 transition-colors"
                          title="Sort by Client"
                        >
                          <span className="font-black text-slate-700 group-hover/th:text-indigo-600 uppercase tracking-wider text-[11px]">Client</span>
                          <span className={`transition-all duration-200 ${sortConfig.key === 'billToCompany' ? 'text-indigo-600' : 'text-slate-300 group-hover/th:text-slate-500'}`}>
                            {sortConfig.key === 'billToCompany' ? (
                              sortConfig.direction === 'asc' ? <ArrowUp className="w-3.5 h-3.5" /> : <ArrowDown className="w-3.5 h-3.5" />
                            ) : (
                              <ArrowUpDown className="w-3.5 h-3.5 opacity-60 group-hover/th:opacity-100" />
                            )}
                          </span>
                        </div>
                        <div className="relative group">
                          <input
                            type="text"
                            placeholder=""
                            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all shadow-sm"
                            value={filters.vendor}
                            onChange={(e) => setFilters({ ...filters, vendor: e.target.value })}
                          />
                        </div>
                      </div>
                      <ResizeHandle colId="client" />
                    </th>
                    <th style={colStyle('amount')} className="relative px-4 py-3 border-r border-slate-100 text-left">
                      <div
                        onClick={() => requestSort('totalAmount')}
                        className="inline-flex items-center gap-1.5 cursor-pointer select-none group/th hover:text-indigo-600 transition-colors"
                        title="Sort by Total Amount"
                      >
                        <span className="font-black text-slate-700 group-hover/th:text-indigo-600 uppercase tracking-wider text-[11px]">Total Amount</span>
                        <span className={`transition-all duration-200 ${sortConfig.key === 'totalAmount' ? 'text-indigo-600' : 'text-slate-300 group-hover/th:text-slate-500'}`}>
                          {sortConfig.key === 'totalAmount' ? (
                            sortConfig.direction === 'asc' ? <ArrowUp className="w-3.5 h-3.5" /> : <ArrowDown className="w-3.5 h-3.5" />
                          ) : (
                            <ArrowUpDown className="w-3.5 h-3.5 opacity-60 group-hover/th:opacity-100" />
                          )}
                        </span>
                      </div>
                      <ResizeHandle colId="amount" />
                    </th>
                    <th style={colStyle('status')} className="relative px-4 py-3 border-r border-slate-100 min-w-[150px] text-left">
                      <div className="space-y-2">
                        <div
                          onClick={() => requestSort('status')}
                          className="inline-flex items-center gap-1.5 cursor-pointer select-none group/th hover:text-indigo-600 transition-colors"
                          title="Sort by Status"
                        >
                          <span className="font-black text-slate-700 group-hover/th:text-indigo-600 uppercase tracking-wider text-[11px]">Status</span>
                          <span className={`transition-all duration-200 ${sortConfig.key === 'status' ? 'text-indigo-600' : 'text-slate-300 group-hover/th:text-slate-500'}`}>
                            {sortConfig.key === 'status' ? (
                              sortConfig.direction === 'asc' ? <ArrowUp className="w-3.5 h-3.5" /> : <ArrowDown className="w-3.5 h-3.5" />
                            ) : (
                              <ArrowUpDown className="w-3.5 h-3.5 opacity-60 group-hover/th:opacity-100" />
                            )}
                          </span>
                        </div>
                        <select
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-400 transition-all shadow-sm cursor-pointer appearance-none relative"
                          style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' fill=\'none\' viewBox=\'0 0 24 24\' stroke=\'%2364748b\'%3E%3Cpath stroke-linecap=\'round\' stroke-linejoin=\'round\' stroke-width=\'2\' d=\'M19 9l-7 7-7-7\'%3E%3C/path%3E%3C/svg%3E")', backgroundRepeat: 'no-repeat', backgroundPosition: 'right 0.75rem center', backgroundSize: '1rem' }}
                          value={statusFilter}
                          onChange={(e) => setFilters({ ...filters, status: e.target.value })}
                        >
                          <option>Status</option>
                          {LABELS.map((label) => <option key={label}>{label}</option>)}
                        </select>
                      </div>
                      <ResizeHandle colId="status" />
                    </th>
                    <th style={colStyle('date')} className="relative px-4 py-3 border-r border-slate-100 text-left">
                      <div
                        onClick={() => requestSort('invoiceDate')}
                        className="inline-flex items-center gap-1.5 cursor-pointer select-none group/th hover:text-indigo-600 transition-colors"
                        title="Sort by Invoice Date"
                      >
                        <span className="font-black text-slate-700 group-hover/th:text-indigo-600 uppercase tracking-wider text-[11px]">Invoice Date</span>
                        <span className={`transition-all duration-200 ${sortConfig.key === 'invoiceDate' ? 'text-indigo-600' : 'text-slate-300 group-hover/th:text-slate-500'}`}>
                          {sortConfig.key === 'invoiceDate' ? (
                            sortConfig.direction === 'asc' ? <ArrowUp className="w-3.5 h-3.5" /> : <ArrowDown className="w-3.5 h-3.5" />
                          ) : (
                            <ArrowUpDown className="w-3.5 h-3.5 opacity-60 group-hover/th:opacity-100" />
                          )}
                        </span>
                      </div>
                      <ResizeHandle colId="date" />
                    </th>
                    <th className="px-4 py-3 text-center">
                      <span className="font-black text-slate-700 uppercase tracking-wider text-[11px]">Action</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {filteredInvoices.length > 0 ? (
                    filteredInvoices.map((invoice, idx) => (
                      <tr key={invoice._id} className="group hover:bg-indigo-50/20 transition-all duration-200">
                        <td className="px-4 py-3 text-center border-r border-slate-50">
                          <span className="font-bold text-slate-600">{idx + 1}</span>
                        </td>
                        <td className="px-4 py-3 border-r border-slate-50 text-left">
                          <span className="font-mono font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded text-[11px] border border-indigo-100 ">
                            {invoice.invoiceNumber}
                          </span>
                        </td>
                        <td className="px-4 py-3 border-r border-slate-50 text-left">
                          <span className="font-extrabold text-slate-900">{invoice.billToCompany || '—'}</span>
                        </td>
                        <td className="px-4 py-3 border-r border-slate-50 text-left">
                          <span className="font-bold text-slate-700 ">
                            {invoice.currency || '₹'} {(invoice.totalAmount || 0).toFixed(2)}
                          </span>
                        </td>
                        <td className="px-4 py-3 border-r border-slate-50 text-left">
                          <span className={`inline-block px-3 py-1 rounded-full text-[11px] font-bold border ${projectStatusStyle(invoiceLabel(invoice.status))}`}>
                            {invoiceLabel(invoice.status)}
                          </span>
                          {invoice.status === 'Overdue' && (
                            <span className="ml-1.5 text-[11px] font-bold text-rose-600">Overdue</span>
                          )}
                        </td>
                        <td className="px-4 py-3 border-r border-slate-50 text-left">
                          <span className="text-slate-500 font-medium ">
                            {invoice.invoiceDate ? new Date(invoice.invoiceDate).toLocaleDateString('en-IN') : '—'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              onClick={() => navigate(`/invoice/view-invoice/${invoice._id}`)}
                              className="p-2 bg-indigo-50 text-indigo-600 rounded-xl hover:bg-indigo-600 hover:text-white transition-all outline-none"
                              title="View Details"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => navigate('/invoice/add-invoice', { state: { invoiceId: invoice._id } })}
                              className="p-2 bg-slate-50 text-slate-600 rounded-xl hover:bg-slate-900 hover:text-white transition-all outline-none"
                              title="Edit"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDelete(invoice._id, invoice.invoiceNumber)}
                              className="p-2 bg-rose-50 text-rose-600 rounded-xl hover:bg-rose-600 hover:text-white transition-all outline-none"
                              title="Delete"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="7" className="px-6 py-12 text-center">
                        <div className="flex flex-col items-center justify-center space-y-3">
                          <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center border border-dashed border-slate-200">
                            <FileText className="w-8 h-8 text-slate-300" />
                          </div>
                          <p className="text-slate-500 font-medium tracking-tight">
                            Currently, there are no invoices available.
                          </p>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination Footer */}
          {filteredInvoices.length > 0 && (
            <div className="px-10 py-6 bg-slate-50/50 border-t border-slate-100 flex items-center justify-between">
              <p className="text-[11px] font-bold text-slate-600 uppercase tracking-widest">
                Showing <span className="text-slate-900 font-black">{filteredInvoices.length}</span> Invoices
              </p>
              <div className="flex items-center gap-1">
                <button className="p-2 text-slate-600 hover:text-indigo-600 transition-colors disabled:opacity-30">
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button className="w-8 h-8 rounded-lg bg-indigo-600 text-white font-black text-xs shadow-lg shadow-indigo-100">1</button>
                <button className="p-2 text-slate-600 hover:text-indigo-600 transition-colors">
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <style>{`
        .custom-scrollbarThin::-webkit-scrollbar { height: 2px; }
        .custom-scrollbarThin::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.1); border-radius: 10px; }
      `}</style>
    </div>
  );
}
