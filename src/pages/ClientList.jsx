import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Edit3,
  Eye,
  LoaderCircle,
  MoreVertical,
  Search,
  Settings,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';

import { deleteClient, getClients } from '../lib/clientApi';
import { EmailBar, SelectAllTh, SelectTd } from '../components/EmailSelect';
import { useRowSelection } from '../lib/useRowSelection';
import { usePersistentState } from '../lib/usePersistentState';

const allColumns = [
  { id: 'name', label: 'Name' },
  { id: 'membershipCode', label: 'Client Code' },
  { id: 'domain', label: 'Domain' },
  { id: 'status', label: 'Status' },
  { id: 'membership', label: 'Membership' },
  { id: 'website', label: 'Website' },
  { id: 'portal', label: 'Portal' },
  { id: 'email', label: 'Email' },
  { id: 'phone', label: 'Phone' },
  { id: 'address', label: 'Address' },
  { id: 'city', label: 'City' },
  { id: 'state', label: 'State' },
  { id: 'zip', label: 'Zip Code' },
  { id: 'country', label: 'Country' },
  { id: 'currency', label: 'Currency' },
  { id: 'gstIn', label: 'GSTIN' },
  { id: 'vat', label: 'VAT Number' },
  { id: 'billingEmail', label: 'Bill to: Email' },
  { id: 'billingNotes', label: 'Billing Note' },
  { id: 'registrationDate', label: 'Date of Registration' },
  { id: 'createdBy', label: 'Added By' },
  { id: 'notes', label: 'Note' },
];

const DEFAULT_VISIBLE_COLUMNS = ['name', 'membershipCode', 'domain', 'status', 'membership', 'website', 'email', 'phone', 'city', 'country', 'registrationDate'];

// Starting widths (px); a width the user has dragged takes priority.
const COLUMN_WIDTHS = {
  name: 320, membershipCode: 130, domain: 180, status: 140, membership: 180, website: 230, portal: 220, email: 250,
  phone: 170, address: 260, city: 140, state: 140, zip: 120, country: 150, currency: 110, gstIn: 170, vat: 170,
  billingEmail: 240, billingNotes: 240, registrationDate: 170, createdBy: 170, notes: 240,
};

// Table order (users can still drag columns). Name and Client Code lead.
const TABLE_COLUMNS = allColumns;

const statusStyle = (status) => {
  if (['Active', 'Client'].includes(status)) return { pill: 'text-emerald-800 bg-emerald-50', dot: 'bg-emerald-500' };
  if (['Onboarding', 'Prospect Warm'].includes(status)) return { pill: 'text-amber-800 bg-amber-50', dot: 'bg-amber-500' };
  if (status === 'Prospect Cold') return { pill: 'text-sky-800 bg-sky-50', dot: 'bg-sky-500' };
  return { pill: 'text-slate-600 bg-slate-100', dot: 'bg-slate-400' };
};

const initials = (name) =>
  String(name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

const formatDate = (value) =>
  value
    ? new Date(value).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
    : '';

const EMPTY = <span className="text-slate-300">—</span>;

export default function ClientList() {
  const navigate = useNavigate();
  const [clients, setClients] = useState([]);
  const [searchQuery, setSearchQuery] = usePersistentState('ClientList.search', '', { session: true });
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [openActionId, setOpenActionId] = useState(null);

  const [statusFilter, setStatusFilter] = usePersistentState('ClientList.status', 'All', { session: true });
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);

  const [visibleColumns, setVisibleColumns] = useState(() => {
    const savedColumns = localStorage.getItem('clientListVisibleColumns');
    if (savedColumns) {
      try {
        const parsed = JSON.parse(savedColumns);
        if (Array.isArray(parsed)) {
          if (!localStorage.getItem('clientListColumnsMigratedV2')) {
            localStorage.setItem('clientListColumnsMigratedV2', '1');
            const migrated = parsed.includes('membershipCode') ? parsed : ['membershipCode', ...parsed];
            localStorage.setItem('clientListVisibleColumns', JSON.stringify(migrated));
            return migrated;
          }
          return parsed;
        }
      } catch {
        return DEFAULT_VISIBLE_COLUMNS;
      }
    }
    localStorage.setItem('clientListColumnsMigratedV2', '1');
    return DEFAULT_VISIBLE_COLUMNS;
  });
  const [tempVisibleColumns, setTempVisibleColumns] = useState(visibleColumns);

  const [sortConfig, setSortConfig] = usePersistentState('ClientList.sort', { key: 'name', direction: 'asc' });

  // Manual column widths (px), keyed by column id — lets users drag a column
  // border to resize it. Persisted so the layout survives a refresh.
  const [colWidths, setColWidths] = useState(() => {
    try {
      const saved = localStorage.getItem('clientListColWidths');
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
        localStorage.setItem('clientListColWidths', JSON.stringify(current));
        return current;
      });
    };
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  };



  useEffect(() => {
    const handleClickOutside = () => setOpenActionId(null);
    window.addEventListener('click', handleClickOutside);
    return () => window.removeEventListener('click', handleClickOutside);
  }, []);

  // The action menu is rendered in a portal with fixed positioning so the
  // table's overflow container can't clip it (e.g. when a filter leaves only
  // one or two rows). Close it on scroll/resize since its position is static.
  const [menuPos, setMenuPos] = useState(null);
  const ACTION_MENU_HEIGHT = 240;

  const toggleActionMenu = (e, clientId) => {
    if (openActionId === clientId) {
      setOpenActionId(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < ACTION_MENU_HEIGHT + 16 && rect.top > spaceBelow;
    setMenuPos({
      right: window.innerWidth - rect.right,
      ...(openUp ? { bottom: window.innerHeight - rect.top + 8 } : { top: rect.bottom + 8 }),
      openUp,
    });
    setOpenActionId(clientId);
  };

  useEffect(() => {
    if (!openActionId) return undefined;
    const close = () => setOpenActionId(null);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [openActionId]);


  useEffect(() => {
    const loadClients = async () => {
      setLoading(true);
      setErrorMessage('');

      try {
        const data = await getClients();
        setClients(data);
      } catch (error) {
        setErrorMessage(error.response?.data?.message || 'Could not load clients.');
      } finally {
        setLoading(false);
      }
    };

    loadClients();
  }, []);



  const statusCounts = useMemo(() => {
    const counts = new Map();
    clients.forEach((c) => c.status && counts.set(c.status, (counts.get(c.status) || 0) + 1));
    return [...counts].sort((a, b) => b[1] - a[1]);
  }, [clients]);
  // A remembered status that no client has any more falls back to All.
  const activeStatus = statusCounts.some(([s]) => s === statusFilter) ? statusFilter : 'All';

  const sortedAndFilteredClients = useMemo(() => {
    let result = activeStatus === 'All' ? [...clients] : clients.filter((c) => c.status === activeStatus);
    const query = searchQuery.toLowerCase();

    if (query) {
      result = result.filter((client) => {
        return (
          (client.name || '').toLowerCase().includes(query) ||
          (client.domain || '').toLowerCase().includes(query) ||
          (client.membershipCode || '').toLowerCase().includes(query) ||
          (client.country || '').toLowerCase().includes(query) ||
          (client.city || '').toLowerCase().includes(query) ||
          (client.email || '').toLowerCase().includes(query) ||
          (client.phone || '').toLowerCase().includes(query)
        );
      });
    }

    if (sortConfig.key) {
      result.sort((a, b) => {
        const aVal = (a[sortConfig.key] || '').toString().toLowerCase();
        const bVal = (b[sortConfig.key] || '').toString().toLowerCase();
        if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1;
        if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1;
        return 0;
      });
    }

    return result;
  }, [clients, searchQuery, sortConfig, activeStatus]);

  const requestSort = (key) => {
    let direction = 'asc';
    if (sortConfig.key === key) {
      if (sortConfig.direction === 'asc') direction = 'desc';
      else if (sortConfig.direction === 'desc') direction = null;
    }
    setSortConfig({ key: direction ? key : null, direction: direction || 'asc' });
  };



  const handleEdit = (client) => {
    navigate('add-client', { state: { client } });
  };

  const handleAdd = () => {
    navigate('add-client');
  };

  const handleDelete = async (client) => {
    const confirmed = window.confirm(
      `Delete "${client.name}"? This also removes them from the Sales Portal. This cannot be undone.`
    );
    if (!confirmed) return;

    try {
      await deleteClient(client._id);
      setClients((prev) => prev.filter((c) => c._id !== client._id));
    } catch (error) {
      setErrorMessage(error.response?.data?.message || 'Could not delete client.');
    }
  };

  const toggleColumnSelection = (colId) => {
    setTempVisibleColumns((prev) =>
      prev.includes(colId) ? prev.filter((id) => id !== colId) : [...prev, colId]
    );
  };

  const applyColumnSettings = () => {
    setVisibleColumns(tempVisibleColumns);
    localStorage.setItem('clientListColumnsMigratedV2', '1');
    localStorage.setItem('clientListVisibleColumns', JSON.stringify(tempVisibleColumns));
    setIsSettingsModalOpen(false);
  };

  const widthOf = (id) => colWidths[id] || COLUMN_WIDTHS[id] || 160;
  const columns = TABLE_COLUMNS.filter((c) => visibleColumns.includes(c.id));
  // 48px select box + 72px action column
  const tableWidth = columns.reduce((sum, c) => sum + widthOf(c.id), 120);

  // The header label must not be a <button>: CSV export and column dragging
  // read it from the cell text and ignore buttons.
  const renderSortableHeader = ({ id, label }) => {
    const isSorted = sortConfig.key === id;
    const SortIcon = !isSorted ? ArrowUpDown : sortConfig.direction === 'asc' ? ArrowUp : ArrowDown;
    return (
      <th
        key={id}
        style={{ width: widthOf(id) }}
        aria-sort={isSorted ? (sortConfig.direction === 'asc' ? 'ascending' : 'descending') : 'none'}
        className="relative px-4 py-2.5 text-[13px] font-semibold text-slate-600 select-none group/th"
      >
        <div
          role="button"
          tabIndex={0}
          title={`Sort by ${label}`}
          className="flex items-center gap-1.5 whitespace-nowrap overflow-hidden cursor-pointer rounded hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-indigo-500"
          onClick={() => requestSort(id)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              requestSort(id);
            }
          }}
        >
          <span className="truncate">{label}</span>
          <SortIcon
            className={`w-3.5 h-3.5 shrink-0 ${isSorted ? 'text-indigo-600' : 'text-slate-400 opacity-0 group-hover/th:opacity-100'}`}
          />
        </div>
        {/* Drag handle to manually resize this column */}
        <div
          onMouseDown={(e) => startResize(e, id)}
          onClick={(e) => e.stopPropagation()}
          className="absolute top-2 bottom-2 right-0 w-1.5 cursor-col-resize rounded-full group-hover/th:bg-slate-200 hover:!bg-indigo-400"
        />
      </th>
    );
  };

  const renderCell = (client, id) => {
    switch (id) {
      case 'name':
        return (
          <div className="flex items-center gap-3 min-w-0">
            {/* Initials are CSS content, so they stay out of the CSV export. */}
            <span
              aria-hidden="true"
              data-initials={initials(client.name)}
              className="w-8 h-8 shrink-0 rounded-lg bg-indigo-50 text-indigo-700 text-[11px] font-bold flex items-center justify-center before:content-[attr(data-initials)]"
            />
            <button
              type="button"
              onClick={() => navigate(`view-client/${client._id}`)}
              title={client.name}
              className="truncate text-left font-semibold text-slate-900 hover:text-indigo-700 hover:underline"
            >
              {client.name}
            </button>
          </div>
        );
      case 'membershipCode':
        return <span className="tabular-nums text-slate-500">{client.membershipCode?.replace('MEM-', '') || EMPTY}</span>;
      case 'status': {
        if (!client.status) return EMPTY;
        const style = statusStyle(client.status);
        return (
          <span className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-semibold whitespace-nowrap ${style.pill}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
            {client.status}
          </span>
        );
      }
      case 'membership': {
        const list = [].concat(client.membership || []).filter(Boolean);
        if (!list.length) return EMPTY;
        return (
          <div className="flex gap-1 overflow-hidden" title={list.join(', ')}>
            {list.map((m) => (
              <span key={m} className="rounded-md border border-slate-200 px-1.5 py-0.5 text-xs font-medium text-slate-600 whitespace-nowrap">
                {m}
              </span>
            ))}
          </div>
        );
      }
      case 'website':
        return client.website ? (
          <a href={client.website} target="_blank" rel="noreferrer" title={client.website} className="text-indigo-700 hover:underline">
            {client.website.replace(/^https?:\/\//i, '').replace(/\/$/, '')}
          </a>
        ) : EMPTY;
      case 'portal':
        return client.portal ? (
          /^https?:\/\//i.test(client.portal) ? (
            <a href={client.portal} target="_blank" rel="noreferrer" title={client.portal} className="text-indigo-700 hover:underline">
              {client.portal.replace(/^https?:\/\//i, '').replace(/\/$/, '')}
            </a>
          ) : (
            <span title={client.portal}>{client.portal}</span>
          )
        ) : EMPTY;
      case 'email':
        return client.email ? (
          <a href={`mailto:${client.email}`} title={client.email} className="hover:text-indigo-700 hover:underline">
            {client.email}
          </a>
        ) : EMPTY;
      case 'billingEmail':
        return client.billingEmail ? (
          <a href={`mailto:${client.billingEmail}`} title={client.billingEmail} className="hover:text-indigo-700 hover:underline">
            {client.billingEmail}
          </a>
        ) : EMPTY;
      case 'phone':
        return client.phone ? <span className="tabular-nums">{client.phone}</span> : EMPTY;
      case 'registrationDate':
        return client.registrationDate ? <span className="tabular-nums">{formatDate(client.registrationDate)}</span> : EMPTY;
      default:
        return client[id] ? <span title={client[id]}>{client[id]}</span> : EMPTY;
    }
  };

  const sel = useRowSelection(sortedAndFilteredClients);
  const isFiltered = Boolean(searchQuery) || activeStatus !== 'All';

  const actions = (client) => [
    { label: 'View Details', icon: <Eye className="w-4 h-4" />, run: () => navigate(`view-client/${client._id}`) },
    { label: 'View Contacts', icon: <Users className="w-4 h-4" />, run: () => navigate('/contacts', { state: { clientName: client.name } }) },
    { label: 'Edit Client', icon: <Edit3 className="w-4 h-4" />, run: () => handleEdit(client) },
    { label: 'Delete Client', icon: <Trash2 className="w-4 h-4" />, run: () => handleDelete(client), danger: true },
  ];

  return (
    <div className="min-h-[420px] h-[calc(100vh-64px)] flex flex-col gap-2.5 px-3 sm:px-6 pt-2 pb-0 text-slate-900">
      <div className="shrink-0">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white py-3 px-4 sm:px-6 rounded-3xl border border-slate-100 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)]">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight bg-gradient-to-r from-slate-900 via-blue-800 to-indigo-900 bg-clip-text text-transparent">
              Client List
            </h1>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-600 border border-indigo-100 font-semibold text-[10px] uppercase tracking-wider">
              {loading ? 'LOADING…' : `${sortedAndFilteredClients.length} CLIENTS`}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative group w-full md:w-64">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
              <input
                type="text"
                aria-label="Search clients"
                placeholder="Search clients..."
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50/50 hover:bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all focus:bg-white"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className="flex items-center gap-3 w-full md:w-auto">
              <button
                type="button"
                onClick={() => {
                  setTempVisibleColumns(visibleColumns);
                  setIsSettingsModalOpen(true);
                }}
                className="p-2.5 bg-white border border-slate-200 rounded-2xl text-slate-600 hover:bg-slate-50 transition-all flex items-center justify-center shadow-xs cursor-pointer"
                title="Choose Columns"
              >
                <Settings className="w-5 h-5" />
              </button>

              <div className="w-px h-6 bg-slate-200 hidden md:block" />

              <button
                type="button"
                onClick={handleAdd}
                aria-label="Add Client"
                title="Add Client"
                className="flex items-center justify-center gap-2 px-3 sm:px-6 py-2.5 bg-indigo-600 text-white rounded-2xl text-sm font-semibold shadow-[0_4px_12px_-2px_rgba(79,70,229,0.3)] hover:bg-indigo-700 transition-all active:scale-95 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span className="hidden sm:inline">Add Client</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {errorMessage && (
        <div role="alert" className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      <div className="flex-1 min-h-0 flex flex-col bg-white border border-slate-200 border-b-0 rounded-t-2xl shadow-sm overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-2">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1" role="group" aria-label="Filter by status">
              {[['All', clients.length], ...statusCounts].map(([status, count]) => (
                <button
                  key={status}
                  type="button"
                  aria-pressed={activeStatus === status}
                  onClick={() => setStatusFilter(status)}
                  className={`rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-colors ${
                    activeStatus === status ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {status}
                  <span className="ml-1.5 tabular-nums font-medium text-slate-400">{count}</span>
                </button>
              ))}
            </div>

            {sel.count > 0 && (
              <EmailBar sel={sel} rows={sortedAndFilteredClients} getEmail={(r) => r.email} />
            )}
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-auto client-table-scroll">
          <table className="w-full table-fixed border-collapse text-left text-sm" style={{ minWidth: tableWidth }}>
            <thead className="sticky top-0 z-20">
              <tr className="bg-slate-50 shadow-[inset_0_-1px_0_#e2e8f0]">
                <SelectAllTh sel={sel} />
                {columns.map(renderSortableHeader)}
                <th style={{ width: 72 }} className="sticky right-0 bg-slate-50 px-3 py-2.5 text-center text-[13px] font-semibold text-slate-600 shadow-[inset_1px_-1px_0_#e2e8f0]">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && (
                <tr>
                  <td colSpan={columns.length + 2} className="px-8 py-16">
                    <div className="flex items-center gap-3 text-sm font-medium text-slate-500">
                      <LoaderCircle className="w-5 h-5 animate-spin text-indigo-600" />
                      Loading clients…
                    </div>
                  </td>
                </tr>
              )}

              {!loading && sortedAndFilteredClients.length === 0 && (
                <tr>
                  <td colSpan={columns.length + 2} className="px-8 py-16">
                    <p className="text-sm font-semibold text-slate-700">
                      {isFiltered ? 'No clients match these filters.' : 'No clients yet.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        if (!isFiltered) return handleAdd();
                        setSearchQuery('');
                        setStatusFilter('All');
                      }}
                      className="mt-2 text-sm font-semibold text-indigo-700 hover:underline"
                    >
                      {isFiltered ? 'Clear search and filter' : 'Add your first client'}
                    </button>
                  </td>
                </tr>
              )}

              {!loading && sortedAndFilteredClients.map((client) => {
                const rowTone = sel.isSelected(client._id) ? 'bg-indigo-50' : 'bg-white group-hover:bg-slate-50';
                return (
                  <tr key={client._id} className={`group ${sel.isSelected(client._id) ? 'bg-indigo-50' : 'hover:bg-slate-50'}`}>
                    <SelectTd sel={sel} id={client._id} />
                    {columns.map((c) => (
                      <td key={c.id} className="truncate px-4 py-2.5 text-slate-700">
                        {renderCell(client, c.id)}
                      </td>
                    ))}
                    <td className={`sticky right-0 px-3 py-1.5 text-center shadow-[inset_1px_0_0_#f1f5f9] ${rowTone}`}>
                      <div className="flex justify-center" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={(e) => toggleActionMenu(e, client._id)}
                          aria-label={`Actions for ${client.name}`}
                          aria-expanded={openActionId === client._id}
                          className={`rounded-lg p-1.5 ${openActionId === client._id ? 'bg-indigo-100 text-indigo-700' : 'text-slate-400 hover:bg-slate-200/60 hover:text-slate-700'}`}
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>

                        {openActionId === client._id && menuPos && createPortal(
                          <div
                            onClick={(e) => e.stopPropagation()}
                            style={{ position: 'fixed', right: menuPos.right, top: menuPos.top, bottom: menuPos.bottom }}
                            className="z-[1000] w-48 rounded-xl border border-slate-200 bg-white p-1 shadow-lg animate-in fade-in zoom-in-95 duration-150"
                          >
                            {actions(client).map(({ label, icon, run, danger }) => (
                              <button
                                key={label}
                                onClick={() => {
                                  setOpenActionId(null);
                                  run();
                                }}
                                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium ${
                                  danger ? 'mt-1 text-rose-600 hover:bg-rose-50' : 'text-slate-700 hover:bg-slate-100'
                                }`}
                              >
                                {icon}
                                {label}
                              </button>
                            ))}
                          </div>,
                          document.body
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <p className="border-t border-slate-200 px-4 py-2 text-[13px] text-slate-500">
          Showing <span className="font-semibold text-slate-800 tabular-nums">{sortedAndFilteredClients.length}</span> of{' '}
          <span className="font-semibold text-slate-800 tabular-nums">{clients.length}</span> clients
        </p>
      </div>

      {isSettingsModalOpen && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setIsSettingsModalOpen(false)} />

          <div role="dialog" aria-modal="true" aria-label="Choose columns" className="relative w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h2 className="text-base font-bold">Choose columns</h2>
              <button onClick={() => setIsSettingsModalOpen(false)} aria-label="Close" className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid max-h-[60vh] grid-cols-1 sm:grid-cols-2 gap-x-2 overflow-y-auto p-3">
              {allColumns.map((col) => (
                <label key={col.id} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                  <input
                    type="checkbox"
                    className="w-4 h-4 accent-indigo-600"
                    checked={tempVisibleColumns.includes(col.id)}
                    onChange={() => toggleColumnSelection(col.id)}
                  />
                  {col.label}
                </label>
              ))}
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3.5">
              <button onClick={() => setIsSettingsModalOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                Cancel
              </button>
              <button onClick={applyColumnSettings} className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
                Apply columns
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        .client-table-scroll::-webkit-scrollbar { width: 8px; height: 8px; }
        .client-table-scroll::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 10px; }
      `}</style>
    </div>
  );
}
