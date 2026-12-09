import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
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
} from "lucide-react";

import { deleteClient, getClients } from "../lib/salesApi";
import { hasSalesPermission } from "../lib/permissions";
import { formatPhone, stripMem } from "../lib/format";
import { EmailBar, SelectAllTh, SelectTd } from "../../components/EmailSelect";
import { useRowSelection } from "../../lib/useRowSelection";
import { usePersistentState } from "../../lib/usePersistentState";

const allColumns = [
  { id: "domain", label: "Domain" },
  { id: "status", label: "Status" },
  { id: "membership", label: "Membership" },
  { id: "name", label: "Name" },
  { id: "website", label: "Website" },
  { id: "email", label: "Email" },
  { id: "phone", label: "Phone" },
  { id: "address", label: "Address" },
  { id: "city", label: "City" },
  { id: "country", label: "Country" },
  { id: "registrationDate", label: "Date of Registration" },
  { id: "currency", label: "Currency" },
  { id: "createdBy", label: "Added By" },
];

const DEFAULT_VISIBLE_COLUMNS = [
  "domain",
  "status",
  "membership",
  "name",
  "website",
  "email",
  "phone",
  "city",
  "country",
  "registrationDate",
];

export default function ClientList() {
  const navigate = useNavigate();
  const [clients, setClients] = useState([]);
  const [searchQuery, setSearchQuery] = usePersistentState("sales.clients.search", "", { session: true });
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [openActionId, setOpenActionId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);

  const [visibleColumns, setVisibleColumns] = useState(() => {
    const savedColumns = localStorage.getItem("salesClientListVisibleColumns");
    if (savedColumns) {
      try {
        return JSON.parse(savedColumns);
      } catch {
        return DEFAULT_VISIBLE_COLUMNS;
      }
    }
    return DEFAULT_VISIBLE_COLUMNS;
  });
  const [tempVisibleColumns, setTempVisibleColumns] = useState(visibleColumns);

  const [sortConfig, setSortConfig] = usePersistentState("sales.clients.sort", { key: "name", direction: "asc" });

  // Manual column widths (px), keyed by column id — persisted across refreshes.
  const [colWidths, setColWidths] = useState(() => {
    try {
      const saved = localStorage.getItem("salesClientListColWidths");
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
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
      setColWidths((current) => {
        localStorage.setItem("salesClientListColWidths", JSON.stringify(current));
        return current;
      });
    };
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  };

  useEffect(() => {
    const handleClickOutside = () => setOpenActionId(null);
    window.addEventListener("click", handleClickOutside);
    return () => window.removeEventListener("click", handleClickOutside);
  }, []);

  // Action menu is rendered via portal with fixed positioning so overflow containers don't clip it.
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
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [openActionId]);

  useEffect(() => {
    const loadClients = async () => {
      setLoading(true);
      setErrorMessage("");
      try {
        const data = await getClients();
        setClients(Array.isArray(data) ? data : []);
      } catch (error) {
        setErrorMessage(error.response?.data?.message || "Could not load clients.");
      } finally {
        setLoading(false);
      }
    };
    loadClients();
  }, []);

  const sortedAndFilteredClients = useMemo(() => {
    let result = [...clients];
    const query = searchQuery.toLowerCase();

    if (query) {
      result = result.filter((client) => {
        return (
          (client.name || "").toLowerCase().includes(query) ||
          (client.domain || "").toLowerCase().includes(query) ||
          (client.membershipCode || "").toLowerCase().includes(query) ||
          (client.country || "").toLowerCase().includes(query) ||
          (client.city || "").toLowerCase().includes(query) ||
          (client.email || "").toLowerCase().includes(query) ||
          (client.phone || "").toLowerCase().includes(query)
        );
      });
    }

    if (sortConfig.key) {
      result.sort((a, b) => {
        const aVal = (a[sortConfig.key] || "").toString().toLowerCase();
        const bVal = (b[sortConfig.key] || "").toString().toLowerCase();
        if (aVal < bVal) return sortConfig.direction === "asc" ? -1 : 1;
        if (aVal > bVal) return sortConfig.direction === "asc" ? 1 : -1;
        return 0;
      });
    }

    return result;
  }, [clients, searchQuery, sortConfig]);

  const requestSort = (key) => {
    let direction = "asc";
    if (sortConfig.key === key) {
      if (sortConfig.direction === "asc") direction = "desc";
      else if (sortConfig.direction === "desc") direction = null;
    }
    setSortConfig({ key: direction ? key : null, direction: direction || "asc" });
  };

  const handleEdit = (client) => {
    navigate(`/sales/clients/edit/${client._id}`, { state: { client } });
  };

  const handleAdd = () => {
    navigate("/sales/clients/add");
  };

  const handleDelete = async (client) => {
    const confirmed = window.confirm(
      `Delete client "${client.name}"? This cannot be undone.`
    );
    if (!confirmed) return;

    setErrorMessage("");
    setDeletingId(client._id);
    try {
      await deleteClient(client._id);
      setClients((prev) => prev.filter((c) => c._id !== client._id));
    } catch (error) {
      setErrorMessage(error.response?.data?.message || "Could not delete the client.");
    } finally {
      setDeletingId(null);
    }
  };

  const toggleColumnSelection = (colId) => {
    setTempVisibleColumns((prev) =>
      prev.includes(colId) ? prev.filter((id) => id !== colId) : [...prev, colId]
    );
  };

  const applyColumnSettings = () => {
    setVisibleColumns(tempVisibleColumns);
    localStorage.setItem("salesClientListVisibleColumns", JSON.stringify(tempVisibleColumns));
    setIsSettingsModalOpen(false);
  };

  const renderSortableHeader = (id, label) => {
    const isSorted = sortConfig.key === id;
    return (
      <th
        key={id}
        style={colWidths[id] ? { width: `${colWidths[id]}px`, minWidth: `${colWidths[id]}px`, maxWidth: `${colWidths[id]}px` } : undefined}
        className="relative px-4 py-3 font-semibold text-slate-500 text-xs uppercase tracking-wider hover:bg-slate-100/50 transition-colors select-none group/th hover:text-indigo-600"
        title={`Sort by ${label}`}
      >
        <div className="flex items-center gap-1.5 whitespace-nowrap overflow-hidden cursor-pointer" onClick={() => requestSort(id)}>
          <span className="truncate">{label}</span>
          <span className={`shrink-0 transition-all duration-200 ${isSorted ? "text-indigo-600" : "text-slate-300 group-hover/th:text-slate-500"}`}>
            {isSorted ? (
              sortConfig.direction === "asc" ? <ArrowUp className="w-3.5 h-3.5" /> : <ArrowDown className="w-3.5 h-3.5" />
            ) : (
              <ArrowUpDown className="w-3.5 h-3.5 opacity-60 group-hover/th:opacity-100" />
            )}
          </span>
        </div>
        <div
          onMouseDown={(e) => startResize(e, id)}
          onClick={(e) => e.stopPropagation()}
          className="absolute top-0 right-0 h-full w-2 cursor-col-resize hover:bg-indigo-200/60 active:bg-indigo-300"
        />
      </th>
    );
  };

  const sel = useRowSelection(sortedAndFilteredClients);

  return (
    <div className="font-sans text-slate-900 w-full animate-in fade-in duration-700">
      <div className="w-full space-y-4">
        {/* Sticky Header */}
        <div className="sticky top-0 z-30 bg-[#f1f5f9]/95 backdrop-blur-md pb-1">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-4 sm:px-6 rounded-3xl border border-slate-100 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)]">
            <div className="space-y-1.5">
              <h1 className="text-4xl font-extrabold tracking-tight bg-gradient-to-r from-slate-900 via-blue-800 to-indigo-900 bg-clip-text text-transparent">
                Client List
              </h1>
              <p className="text-slate-500 text-sm font-medium tracking-wide flex items-center gap-3">
                Manage and monitor your corporate partnerships and client directory
                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-600 border border-indigo-100 font-semibold text-[10px] uppercase tracking-wider">
                  {sortedAndFilteredClients.length} CLIENTS
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative group w-full md:w-64">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                <input
                  type="text"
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

                {hasSalesPermission("clients", "add") && (
                  <>
                    <div className="w-px h-6 bg-slate-200 hidden md:block mx-1"></div>
                    <button
                      type="button"
                      onClick={handleAdd}
                      className="flex flex-1 md:flex-none items-center justify-center gap-2 px-6 py-2.5 bg-indigo-600 text-white rounded-2xl text-sm font-semibold shadow-[0_4px_12px_-2px_rgba(79,70,229,0.3)] hover:bg-indigo-700 transition-all active:scale-95 cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4" />
                      Add Client
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {errorMessage && (
          <div className="flex items-start gap-3 rounded-[2rem] border border-rose-200 bg-rose-50 px-5 py-4 text-sm font-semibold text-rose-700 shadow-sm">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <EmailBar sel={sel} rows={sortedAndFilteredClients} getEmail={(r) => r.email} />

        <div className="bg-white border border-slate-100 rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-hidden relative">
          <div className="overflow-auto max-h-[calc(100vh-225px)] custom-scrollbarThin">
            <table className="w-full text-left text-sm border-collapse min-w-[1400px] table-fixed">
              <thead className="sticky top-0 z-20 bg-slate-50 border-b border-slate-100 shadow-xs">
                <tr className="bg-slate-50 border-b border-slate-100">
                  <SelectAllTh sel={sel} />
                  {renderSortableHeader("membershipCode", "Client Code")}
                  {visibleColumns.includes("domain") && renderSortableHeader("domain", "Domain")}
                  {visibleColumns.includes("status") && renderSortableHeader("status", "Status")}
                  {visibleColumns.includes("membership") && renderSortableHeader("membership", "Membership")}
                  {visibleColumns.includes("name") && renderSortableHeader("name", "Name")}
                  {visibleColumns.includes("website") && renderSortableHeader("website", "Website")}
                  {visibleColumns.includes("email") && renderSortableHeader("email", "Email")}
                  {visibleColumns.includes("phone") && renderSortableHeader("phone", "Phone")}
                  {visibleColumns.includes("address") && renderSortableHeader("address", "Address")}
                  {visibleColumns.includes("city") && renderSortableHeader("city", "City")}
                  {visibleColumns.includes("country") && renderSortableHeader("country", "Country")}
                  {visibleColumns.includes("currency") && renderSortableHeader("currency", "Currency")}
                  {visibleColumns.includes("registrationDate") && renderSortableHeader("registrationDate", "Date of Registration")}
                  {visibleColumns.includes("createdBy") && renderSortableHeader("createdBy", "Added By")}
                  <th className="px-4 py-3 font-semibold text-slate-500 text-xs uppercase tracking-wider text-center border-l border-slate-100">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100/80">
                {loading && (
                  <tr>
                    <td colSpan={visibleColumns.length + 3} className="px-8 py-16 text-center">
                      <div className="flex flex-col items-center justify-center text-slate-600 space-y-3">
                        <LoaderCircle className="w-10 h-10 animate-spin text-indigo-500" />
                        <p className="font-medium text-slate-500">Loading clients...</p>
                      </div>
                    </td>
                  </tr>
                )}

                {!loading && sortedAndFilteredClients.length === 0 && (
                  <tr>
                    <td colSpan={visibleColumns.length + 3} className="px-8 py-16 text-center">
                      <div className="flex flex-col items-center justify-center text-slate-600 space-y-3">
                        <Search className="w-12 h-12 text-slate-200" />
                        <p className="font-medium text-slate-500">No clients found matching your search.</p>
                      </div>
                    </td>
                  </tr>
                )}

                {!loading && sortedAndFilteredClients.map((client) => (
                  <tr key={client._id} className="group hover:bg-slate-50/50 transition-colors">
                    <SelectTd sel={sel} id={client._id} />
                    <td className="px-4 py-3">
                      <span className="text-slate-400 font-medium text-sm">
                        {stripMem(client.membershipCode) || "-"}
                      </span>
                    </td>
                    {visibleColumns.includes("domain") && (
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div
                            className={`w-1.5 h-1.5 rounded-full ${["Active", "Client"].includes(client.status)
                              ? "bg-indigo-500"
                              : ["Onboarding", "Prospect Warm"].includes(client.status)
                                ? "bg-amber-400"
                                : client.status === "Prospect Cold"
                                  ? "bg-blue-400"
                                  : "bg-slate-300"
                              }`}
                          />
                          <span className="font-medium text-slate-700">
                            {client.domain || "NA"}
                          </span>
                        </div>
                      </td>
                    )}
                    {visibleColumns.includes("status") && (
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${["Active", "Client"].includes(client.status)
                            ? "text-emerald-700 bg-emerald-50 border border-emerald-200/60"
                            : ["Onboarding", "Prospect Warm"].includes(client.status)
                              ? "text-amber-700 bg-amber-50 border border-amber-200/60"
                              : client.status === "Prospect Cold"
                                ? "text-blue-700 bg-blue-50 border border-blue-200/60"
                                : "text-slate-600 bg-slate-50 border border-slate-200"
                            }`}
                        >
                          {client.status}
                        </span>
                      </td>
                    )}
                    {visibleColumns.includes("membership") && (
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {Array.isArray(client.membership) && client.membership.length > 0 ? (
                            client.membership.map((m, i) => (
                              <span key={i} className="font-medium text-slate-700 bg-slate-100 border border-slate-200/60 px-2 py-0.5 rounded text-[10px] whitespace-nowrap">
                                {m}
                              </span>
                            ))
                          ) : (
                            <span className="font-medium text-slate-700 bg-slate-100 border border-slate-200/60 px-2 py-0.5 rounded text-[10px]">
                              {client.membership || "PROZ"}
                            </span>
                          )}
                        </div>
                      </td>
                    )}
                    {visibleColumns.includes("name") && (
                      <td className="px-4 py-3">
                        <div className="flex flex-col">
                          <button
                            type="button"
                            onClick={() => navigate(`/sales/clients/view/${client._id}`, { state: { client } })}
                            className="text-left font-semibold text-slate-900 hover:text-indigo-600 hover:underline transition-colors cursor-pointer"
                          >
                            {client.name}
                          </button>
                        </div>
                      </td>
                    )}
                    {visibleColumns.includes("website") && (
                      <td className="px-4 py-3 text-blue-600 truncate max-w-[150px]">
                        {client.website ? (
                          <a href={client.website} target="_blank" rel="noreferrer" className="hover:underline">
                            {client.website}
                          </a>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                    )}
                    {visibleColumns.includes("email") && <td className="px-4 py-3 text-slate-600 truncate" title={client.email || ""}>{client.email || "-"}</td>}
                    {visibleColumns.includes("phone") && (
                      <td className="px-4 py-3 text-slate-600">
                        {formatPhone(client.countryCode || client.phoneCode, client.phone) || "-"}
                      </td>
                    )}
                    {visibleColumns.includes("address") && <td className="px-4 py-3 text-slate-600 max-w-[200px] truncate" title={client.address}>{client.address || "-"}</td>}
                    {visibleColumns.includes("city") && <td className="px-4 py-3 text-slate-600">{client.city || "-"}</td>}
                    {visibleColumns.includes("country") && <td className="px-4 py-3 text-slate-600 font-medium">{client.country || "-"}</td>}
                    {visibleColumns.includes("currency") && (
                      <td className="px-4 py-3">
                        <span className="font-medium text-slate-700 bg-slate-100 border border-slate-200/60 px-2 py-0.5 rounded text-xs">
                          {client.currency || "USD"}
                        </span>
                      </td>
                    )}
                    {visibleColumns.includes("registrationDate") && <td className="px-4 py-3 text-slate-500">{client.registrationDate || "-"}</td>}
                    {visibleColumns.includes("createdBy") && (
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-full bg-indigo-50 border border-indigo-100 flex items-center justify-center text-xs font-semibold text-indigo-600">
                            {client.createdBy?.charAt(0).toUpperCase() || "S"}
                          </div>
                          <span className="font-medium text-slate-700 text-sm whitespace-nowrap">{client.createdBy || "System Admin"}</span>
                        </div>
                      </td>
                    )}

                    <td className="px-4 py-3 text-center bg-white group-hover:bg-slate-50 transition-colors border-l border-slate-100">
                      <div className="relative flex justify-center" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={(e) => toggleActionMenu(e, client._id)}
                          className={`p-2 rounded-xl transition-all cursor-pointer ${openActionId === client._id
                            ? "bg-indigo-50 text-indigo-600 shadow-inner"
                            : "hover:bg-slate-100 text-slate-400 hover:text-slate-600"
                            }`}
                        >
                          <MoreVertical className="w-5 h-5" />
                        </button>

                        {openActionId === client._id && menuPos && createPortal(
                          <div
                            onClick={(e) => e.stopPropagation()}
                            style={{ position: "fixed", right: menuPos.right, top: menuPos.top, bottom: menuPos.bottom }}
                            className={`w-48 bg-white rounded-2xl shadow-[0_10px_40px_-10px_rgba(0,0,0,0.15)] border border-slate-100 py-2 z-[1000] animate-in fade-in zoom-in-95 duration-200 ${menuPos.openUp ? "slide-in-from-bottom-2" : "slide-in-from-top-2"}`}
                          >
                            <div className="px-4 py-1.5 mb-1 border-b border-slate-50">
                              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Actions</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenActionId(null);
                                navigate(`/sales/clients/view/${client._id}`, { state: { client } });
                              }}
                              className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-indigo-50 hover:text-indigo-600 transition-all group cursor-pointer"
                            >
                              <div className="w-8 h-8 rounded-lg bg-slate-50 group-hover:bg-white flex items-center justify-center transition-colors">
                                <Eye className="w-4 h-4" />
                              </div>
                              View Details
                            </button>
                            {hasSalesPermission("contacts", "view") && (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenActionId(null);
                                  navigate("/sales/contacts", { state: { clientName: client.name } });
                                }}
                                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-indigo-50 hover:text-indigo-600 transition-all group cursor-pointer"
                              >
                                <div className="w-8 h-8 rounded-lg bg-slate-50 group-hover:bg-white flex items-center justify-center transition-colors">
                                  <Users className="w-4 h-4" />
                                </div>
                                View Contacts
                              </button>
                            )}
                            {hasSalesPermission("clients", "edit") && (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenActionId(null);
                                  handleEdit(client);
                                }}
                                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-indigo-50 hover:text-indigo-600 transition-all group cursor-pointer"
                              >
                                <div className="w-8 h-8 rounded-lg bg-slate-50 group-hover:bg-white flex items-center justify-center transition-colors">
                                  <Edit3 className="w-4 h-4" />
                                </div>
                                Edit Client
                              </button>
                            )}
                            {hasSalesPermission("clients", "delete") && (
                              <>
                                <div className="my-1 border-t border-slate-50" />
                                <button
                                  type="button"
                                  disabled={deletingId === client._id}
                                  onClick={() => {
                                    setOpenActionId(null);
                                    handleDelete(client);
                                  }}
                                  className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-semibold text-rose-600 hover:bg-rose-50 transition-all group disabled:opacity-40 cursor-pointer"
                                >
                                  <div className="w-8 h-8 rounded-lg bg-rose-50/60 group-hover:bg-white flex items-center justify-center transition-colors">
                                    <Trash2 className="w-4 h-4" />
                                  </div>
                                  Delete Client
                                </button>
                              </>
                            )}
                          </div>,
                          document.body
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {isSettingsModalOpen && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-300" onClick={() => setIsSettingsModalOpen(false)} />

          <div className="relative bg-white rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden border border-slate-100">
            <div className="bg-slate-900 px-6 py-4 flex items-center justify-between">
              <h2 className="text-white text-lg font-semibold tracking-tight">Choose Columns</h2>
              <button type="button" onClick={() => setIsSettingsModalOpen(false)} className="text-slate-400 hover:text-white transition-colors cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-2 max-h-[60vh] overflow-y-auto custom-scrollbar">
              <div className="space-y-0.5">
                {allColumns.map((col) => (
                  <label key={col.id} className="flex items-center gap-3 px-6 py-3 hover:bg-slate-50 cursor-pointer transition-colors group">
                    <div className="relative flex items-center">
                      <input
                        type="checkbox"
                        className="peer h-5 w-5 appearance-none rounded border-2 border-slate-200 checked:bg-indigo-600 checked:border-indigo-600 transition-all cursor-pointer"
                        checked={tempVisibleColumns.includes(col.id)}
                        onChange={() => toggleColumnSelection(col.id)}
                      />
                      <svg className="absolute h-3.5 w-3.5 text-white opacity-0 peer-checked:opacity-100 transition-opacity pointer-events-none left-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="4">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                    <span className="text-sm font-medium text-slate-700 group-hover:text-slate-900">{col.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="p-6 pt-2 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={applyColumnSettings}
                className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-semibold text-sm transition-all active:scale-95 shadow-lg shadow-indigo-500/10 cursor-pointer"
              >
                Apply
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        .custom-scrollbarThin::-webkit-scrollbar { width: 6px; height: 4px; }
        .custom-scrollbarThin::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.1); border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 10px; }
      `}</style>
    </div>
  );
}
