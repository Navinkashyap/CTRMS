import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Eye,
  Loader2,
  Mail,
  MoreVertical,
  Pencil,
  Phone,
  Search,
  Settings,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { deleteContact, getContacts } from "../lib/salesApi";
import { hasSalesPermission } from "../lib/permissions";
import { contactName } from "../lib/format";
import { EmailBar, SelectAllTh, SelectTd } from "../../components/EmailSelect";
import { useRowSelection } from "../../lib/useRowSelection";
import { usePersistentState } from "../../lib/usePersistentState";

const allColumns = [
  { id: "fullName", label: "Full Name" },
  { id: "countryCode", label: "Country code" },
  { id: "phone", label: "Phone no" },
  { id: "email", label: "Email" },
  { id: "designation", label: "Designation" },
  { id: "department", label: "Department" },
];

export default function ContactList() {
  const navigate = useNavigate();
  const location = useLocation();
  const [contacts, setContacts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [searchQuery, setSearchQuery] = usePersistentState(
    "sales.contacts.search",
    location.state?.clientName || "",
    { session: true, override: Boolean(location.state?.clientName) }
  );
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [activeMenuId, setActiveMenuId] = useState(null);
  const [menuPos, setMenuPos] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    const handleClickOutside = () => setActiveMenuId(null);
    window.addEventListener("click", handleClickOutside);
    return () => window.removeEventListener("click", handleClickOutside);
  }, []);

  useEffect(() => {
    if (!activeMenuId) return;
    const close = () => setActiveMenuId(null);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [activeMenuId]);

  const fetchContacts = async () => {
    try {
      setIsLoading(true);
      setErrorMessage("");
      const data = await getContacts();
      setContacts(Array.isArray(data) ? data : []);
    } catch (err) {
      setErrorMessage(err.response?.data?.message || "Failed to load contacts.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchContacts();
  }, []);

  const handleDelete = async (contact) => {
    const label = contactName(contact) || contact.email || "this contact";
    if (!window.confirm(`Delete contact "${label}"? This cannot be undone.`)) return;
    setErrorMessage("");
    setDeletingId(contact._id);
    try {
      await deleteContact(contact._id);
      setContacts((prev) => prev.filter((c) => c._id !== contact._id));
    } catch (err) {
      setErrorMessage(err.response?.data?.message || "Could not delete the contact.");
    } finally {
      setDeletingId(null);
    }
  };

  const [visibleColumns, setVisibleColumns] = usePersistentState("sales.contacts.columns", [
    "fullName",
    "phone",
    "email",
    "designation",
    "department",
  ]);
  const [tempVisibleColumns, setTempVisibleColumns] = useState(visibleColumns);
  const [sortConfig, setSortConfig] = usePersistentState("sales.contacts.sort", {
    key: "fullName",
    direction: "asc",
  });

  const requestSort = (key) => {
    let direction = "asc";
    if (sortConfig.key === key) {
      if (sortConfig.direction === "asc") direction = "desc";
      else if (sortConfig.direction === "desc") direction = null;
    }
    setSortConfig({ key: direction ? key : null, direction: direction || "asc" });
  };

  const filteredContacts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    let result = contacts.filter((contact) => {
      if (!query) return true;
      const fullName = `${contact.firstName || ""} ${contact.lastName || ""}`.trim().toLowerCase();
      return (
        fullName.includes(query) ||
        (contact.firstName || "").toLowerCase().includes(query) ||
        (contact.lastName || "").toLowerCase().includes(query) ||
        (contact.email || "").toLowerCase().includes(query) ||
        (contact.company || "").toLowerCase().includes(query) ||
        (contact.phone || "").toLowerCase().includes(query)
      );
    });

    if (sortConfig.key) {
      result = [...result].sort((a, b) => {
        let aVal;
        let bVal;
        if (sortConfig.key === "fullName") {
          aVal = `${a.firstName || ""} ${a.lastName || ""}`.trim();
          bVal = `${b.firstName || ""} ${b.lastName || ""}`.trim();
        } else {
          aVal = a[sortConfig.key];
          bVal = b[sortConfig.key];
        }

        if (aVal === null || aVal === undefined) return 1;
        if (bVal === null || bVal === undefined) return -1;

        const comp = String(aVal).localeCompare(String(bVal), undefined, {
          numeric: true,
          sensitivity: "base",
        });
        return sortConfig.direction === "asc" ? comp : -comp;
      });
    }

    return result;
  }, [contacts, searchQuery, sortConfig]);

  const handleView = (contact) => {
    navigate(`/sales/contacts/view/${contact._id}`, { state: { contact } });
  };

  const handleEdit = (contact) => {
    navigate(`/sales/contacts/edit/${contact._id}`, { state: { contact } });
  };

  const handleAdd = () => {
    navigate("/sales/contacts/add");
  };

  const toggleActionMenu = (e, contactId) => {
    e.stopPropagation();
    if (activeMenuId === contactId) {
      setActiveMenuId(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const menuWidth = 176;
    const menuHeight = 160;
    const openUpwards = window.innerHeight - rect.bottom < menuHeight + 12;
    setMenuPos({
      top: openUpwards ? rect.top - menuHeight - 6 : rect.bottom + 6,
      left: Math.max(8, Math.min(window.innerWidth - menuWidth - 8, rect.right - menuWidth)),
    });
    setActiveMenuId(contactId);
  };

  const toggleColumnSelection = (colId) => {
    setTempVisibleColumns((prev) =>
      prev.includes(colId) ? prev.filter((id) => id !== colId) : [...prev, colId]
    );
  };

  const applyColumnSettings = () => {
    setVisibleColumns(tempVisibleColumns);
    setIsSettingsModalOpen(false);
  };

  const renderSortableHeader = (id, label) => {
    const isSorted = sortConfig.key === id;
    return (
      <th
        key={id}
        onClick={() => requestSort(id)}
        className="px-6 py-4 font-semibold text-slate-500 text-xs uppercase tracking-wider cursor-pointer select-none group/th hover:text-indigo-600 transition-colors"
        title={`Sort by ${label}`}
      >
        <div className="inline-flex items-center gap-1.5">
          <span>{label}</span>
          <span
            className={`transition-all duration-200 ${
              isSorted ? "text-indigo-600" : "text-slate-300 group-hover/th:text-slate-500"
            }`}
          >
            {isSorted ? (
              sortConfig.direction === "asc" ? (
                <ArrowUp className="w-3.5 h-3.5" />
              ) : (
                <ArrowDown className="w-3.5 h-3.5" />
              )
            ) : (
              <ArrowUpDown className="w-3.5 h-3.5 opacity-60 group-hover/th:opacity-100" />
            )}
          </span>
        </div>
      </th>
    );
  };

  const canEdit = hasSalesPermission("contacts", "edit");
  const canDelete = hasSalesPermission("contacts", "delete");
  const showActions = true;
  const sel = useRowSelection(filteredContacts);

  return (
    <div className="font-sans text-slate-900 w-full animate-in fade-in duration-700">
      <div className="w-full space-y-4">
        {/* Sticky Header */}
        <div className="sticky top-0 z-30 bg-[#f1f5f9]/95 backdrop-blur-md pb-1">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-4 sm:px-6 rounded-3xl border border-slate-100 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)]">
            <div className="space-y-1.5">
              <h1 className="text-4xl font-extrabold tracking-tight bg-gradient-to-r from-slate-900 via-blue-800 to-indigo-900 bg-clip-text text-transparent">
                Contact List
              </h1>
              <p className="text-slate-500 text-sm font-medium tracking-wide flex items-center gap-3">
                Manage and organize your professional communication directory
                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-600 border border-indigo-100 font-semibold text-[10px] uppercase tracking-wider">
                  {filteredContacts.length} CONTACTS
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative group w-full md:w-64">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                <input
                  type="text"
                  placeholder="Search contacts..."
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

                {hasSalesPermission("contacts", "add") && (
                  <>
                    <div className="w-px h-6 bg-slate-200 hidden md:block" />
                    <button
                      type="button"
                      onClick={handleAdd}
                      className="flex flex-1 md:flex-none items-center justify-center gap-2 px-6 py-2.5 bg-indigo-600 text-white rounded-2xl text-sm font-semibold shadow-[0_4px_12px_-2px_rgba(79,70,229,0.3)] hover:bg-indigo-700 transition-all active:scale-95 cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4" />
                      Add Contact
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

        <EmailBar sel={sel} rows={filteredContacts} getEmail={(r) => r.email} />

        <div className="bg-white border border-slate-100 rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-hidden relative">
          <div className="overflow-auto max-h-[calc(100vh-225px)] custom-scrollbarThin">
            <table className="w-full text-left text-sm border-collapse min-w-[1000px]">
              <thead className="sticky top-0 z-20 bg-slate-50 border-b border-slate-100 shadow-xs">
                <tr className="bg-slate-50 border-b border-slate-100">
                  <SelectAllTh sel={sel} />
                  {visibleColumns.includes("fullName") && renderSortableHeader("fullName", "Full Name")}
                  {visibleColumns.includes("countryCode") && renderSortableHeader("countryCode", "Country Code")}
                  {visibleColumns.includes("phone") && renderSortableHeader("phone", "Phone")}
                  {visibleColumns.includes("email") && renderSortableHeader("email", "Email")}
                  {visibleColumns.includes("designation") && renderSortableHeader("designation", "Designation")}
                  {visibleColumns.includes("department") && renderSortableHeader("department", "Department")}
                  {showActions && (
                    <th className="px-6 py-4 font-semibold text-slate-500 text-xs uppercase tracking-wider text-center border-l border-slate-100">
                      Action
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100/80">
                {isLoading ? (
                  <tr>
                    <td colSpan={visibleColumns.length + (showActions ? 2 : 1)} className="px-8 py-16 text-center">
                      <div className="flex flex-col items-center justify-center text-slate-600 space-y-3">
                        <Loader2 className="w-10 h-10 animate-spin text-indigo-500" />
                        <p className="font-medium text-slate-500">Loading contacts...</p>
                      </div>
                    </td>
                  </tr>
                ) : filteredContacts.length === 0 ? (
                  <tr>
                    <td colSpan={visibleColumns.length + (showActions ? 2 : 1)} className="px-8 py-16 text-center">
                      <div className="flex flex-col items-center justify-center text-slate-600 space-y-3">
                        <Search className="w-12 h-12 text-slate-200" />
                        <p className="font-medium text-slate-500">No contacts found matching your search.</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredContacts.map((contact) => (
                    <tr key={contact._id} className="group hover:bg-slate-50/50 transition-colors">
                      <SelectTd sel={sel} id={contact._id} />
                      {visibleColumns.includes("fullName") && (
                        <td className="px-6 py-4">
                          <div
                            className="flex items-center gap-3 cursor-pointer"
                            onClick={() => handleView(contact)}
                          >
                            <div className="w-9 h-9 rounded-full bg-indigo-50 border border-indigo-100 flex items-center justify-center text-sm font-semibold text-indigo-600 shrink-0">
                              {(contact.firstName?.charAt(0) || "").toUpperCase()}
                              {(contact.lastName?.charAt(0) || "").toUpperCase()}
                            </div>
                            <span className="font-semibold text-slate-900 capitalize group-hover:text-indigo-600 transition-colors hover:underline">
                              {contact.firstName} {contact.lastName}
                            </span>
                          </div>
                        </td>
                      )}
                      {visibleColumns.includes("countryCode") && (
                        <td className="px-6 py-4 text-slate-600">{contact.countryCode || "—"}</td>
                      )}
                      {visibleColumns.includes("phone") && (
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2 text-slate-600 tabular-nums">
                            <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            {contact.phone || <span className="text-slate-400">—</span>}
                          </div>
                        </td>
                      )}
                      {visibleColumns.includes("email") && (
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2 text-slate-600">
                            <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            {contact.email || "—"}
                          </div>
                        </td>
                      )}
                      {visibleColumns.includes("designation") && (
                        <td className="px-6 py-4">
                          <span className="font-medium text-slate-700">{contact.designation || "—"}</span>
                        </td>
                      )}
                      {visibleColumns.includes("department") && (
                        <td className="px-6 py-4">
                          <span className="font-medium text-slate-700">{contact.department || "—"}</span>
                        </td>
                      )}

                      {showActions && (
                        <td className="px-6 py-4 text-center bg-white group-hover:bg-slate-50 transition-colors border-l border-slate-100">
                          <div className="relative flex justify-center" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={(e) => toggleActionMenu(e, contact._id)}
                              className={`p-2 rounded-xl transition-all cursor-pointer ${
                                activeMenuId === contact._id
                                  ? "bg-indigo-50 text-indigo-600 shadow-inner"
                                  : "hover:bg-slate-100 text-slate-400 hover:text-slate-600"
                              }`}
                            >
                              <MoreVertical className="w-5 h-5" />
                            </button>

                            {activeMenuId === contact._id &&
                              menuPos &&
                              createPortal(
                                <div
                                  style={{ position: "fixed", top: `${menuPos.top}px`, left: `${menuPos.left}px` }}
                                  onClick={(e) => e.stopPropagation()}
                                  className="w-44 bg-white rounded-xl shadow-[0_10px_40px_-10px_rgba(0,0,0,0.15)] border border-slate-100 py-2 z-[9999]"
                                >
                                  <div className="px-4 py-1.5 mb-1 border-b border-slate-50">
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                      Actions
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveMenuId(null);
                                      handleView(contact);
                                    }}
                                    className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-indigo-50 hover:text-indigo-600 transition-all group/item cursor-pointer"
                                  >
                                    <div className="w-8 h-8 rounded-lg bg-slate-50 group-hover/item:bg-white flex items-center justify-center transition-colors">
                                      <Eye className="w-4 h-4" />
                                    </div>
                                    View Details
                                  </button>
                                  {canEdit && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        handleEdit(contact);
                                        setActiveMenuId(null);
                                      }}
                                      className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-indigo-50 hover:text-indigo-600 transition-all group/item cursor-pointer"
                                    >
                                      <div className="w-8 h-8 rounded-lg bg-slate-50 group-hover/item:bg-white flex items-center justify-center transition-colors">
                                        <Pencil className="w-4 h-4" />
                                      </div>
                                      Edit Contact
                                    </button>
                                  )}
                                  {canDelete && (
                                    <button
                                      type="button"
                                      disabled={deletingId === contact._id}
                                      onClick={() => {
                                        handleDelete(contact);
                                        setActiveMenuId(null);
                                      }}
                                      className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-semibold text-rose-600 hover:bg-rose-50 transition-all group/item disabled:opacity-40 cursor-pointer"
                                    >
                                      <div className="w-8 h-8 rounded-lg bg-rose-50 group-hover/item:bg-white flex items-center justify-center transition-colors">
                                        <Trash2 className="w-4 h-4" />
                                      </div>
                                      Delete
                                    </button>
                                  )}
                                </div>,
                                document.body
                              )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {isSettingsModalOpen && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            onClick={() => setIsSettingsModalOpen(false)}
          />

          <div className="relative bg-white rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden border border-slate-100">
            <div className="bg-slate-900 px-6 py-4 flex items-center justify-between">
              <h2 className="text-white text-lg font-semibold tracking-tight">Choose Columns</h2>
              <button
                type="button"
                onClick={() => setIsSettingsModalOpen(false)}
                className="text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-2 max-h-[60vh] overflow-y-auto custom-scrollbar">
              <div className="space-y-0.5">
                {allColumns.map((col) => (
                  <label
                    key={col.id}
                    className="flex items-center gap-3 px-6 py-3 hover:bg-slate-50 cursor-pointer transition-colors group"
                  >
                    <div className="relative flex items-center">
                      <input
                        type="checkbox"
                        className="peer h-5 w-5 appearance-none rounded border-2 border-slate-200 checked:bg-indigo-600 checked:border-indigo-600 transition-all cursor-pointer"
                        checked={tempVisibleColumns.includes(col.id)}
                        onChange={() => toggleColumnSelection(col.id)}
                      />
                      <svg
                        className="absolute h-3.5 w-3.5 text-white opacity-0 peer-checked:opacity-100 transition-opacity pointer-events-none left-0.5"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth="4"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                    <span className="text-sm font-medium text-slate-700 group-hover:text-slate-900">
                      {col.label}
                    </span>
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
