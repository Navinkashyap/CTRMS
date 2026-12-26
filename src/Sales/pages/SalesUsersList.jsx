import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  Edit3,
  LayoutGrid,
  Mail,
  Phone,
  Settings,
  Shield,
  Trash2,
  User,
  UserPlus,
  X,
} from "lucide-react";
import { deleteSalesUser, getSalesUsers, updateSalesUser } from "../lib/salesApi";
import { EmailBar, SelectAllTh, SelectTd } from "../../components/EmailSelect";
import { useRowSelection } from "../../lib/useRowSelection";
import { usePersistentState } from "../../lib/usePersistentState";

const allColumns = [
  { id: "id", label: "Manager ID" },
  { id: "name", label: "Full Name" },
  { id: "email", label: "Email" },
  { id: "mobile", label: "Mobile No" },
  { id: "gender", label: "Gender" },
  { id: "status", label: "Status" },
];

export default function SalesUsersList() {
  const navigate = useNavigate();
  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [notification, setNotification] = useState(null);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [previewUser, setPreviewUser] = useState(null);
  const [visibleColumns, setVisibleColumns] = usePersistentState("sales.users.columns", [
    "name",
    "email",
    "mobile",
    "gender",
    "status",
  ]);
  const [tempVisibleColumns, setTempVisibleColumns] = useState(visibleColumns);

  const [filters, setFilters] = usePersistentState(
    "sales.users.filters",
    {
      name: "",
      email: "",
      mobile: "",
      gender: "All",
      status: "All",
    },
    { session: true }
  );

  const [sortConfig, setSortConfig] = usePersistentState("sales.users.sort", {
    key: "name",
    direction: "asc",
  });

  const showNotification = (msg) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3000);
  };

  const load = async () => {
    try {
      setIsLoading(true);
      setErrorMessage("");
      const data = await getSalesUsers();
      const normalized = (Array.isArray(data) ? data : []).map((u) => ({
        ...u,
        _id: u._id || u.id,
        id: u.id || u._id,
      }));
      setUsers(normalized);
    } catch (err) {
      setErrorMessage(err.response?.data?.message || "Failed to load Sales Managers.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const requestSort = (key) => {
    let direction = "asc";
    if (sortConfig.key === key) {
      if (sortConfig.direction === "asc") direction = "desc";
      else if (sortConfig.direction === "desc") direction = null;
    }
    setSortConfig({ key: direction ? key : null, direction: direction || "asc" });
  };

  const filteredUsers = useMemo(() => {
    let result = users.filter((user) => {
      const matchesName = (user.name || "").toLowerCase().includes(filters.name.toLowerCase());
      const matchesEmail = (user.email || "").toLowerCase().includes(filters.email.toLowerCase());
      const matchesMobile = (user.mobile || "").toLowerCase().includes(filters.mobile.toLowerCase());
      const matchesGender = filters.gender === "All" || (user.gender || "") === filters.gender;
      const matchesStatus = filters.status === "All" || (user.status || "") === filters.status;
      return matchesName && matchesEmail && matchesMobile && matchesGender && matchesStatus;
    });

    if (sortConfig.key) {
      result = [...result].sort((a, b) => {
        const aVal = a[sortConfig.key];
        const bVal = b[sortConfig.key];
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
  }, [users, filters, sortConfig]);

  const toggleStatus = async (user) => {
    const nextStatus = user.status === "Active" ? "Inactive" : "Active";
    try {
      await updateSalesUser(user.id, { status: nextStatus });
      setUsers((prev) =>
        prev.map((u) => (u.id === user.id ? { ...u, status: nextStatus } : u))
      );
      showNotification(`${user.name || user.email} marked as ${nextStatus}.`);
    } catch (err) {
      setErrorMessage(err.response?.data?.message || "Could not update manager status.");
    }
  };

  const remove = async (user) => {
    if (!window.confirm(`Delete ${user.name || user.email}? This cannot be undone.`)) return;
    try {
      await deleteSalesUser(user.id);
      setUsers((prev) => prev.filter((u) => u.id !== user.id));
      showNotification(`Deleted ${user.name || user.email}.`);
    } catch (err) {
      setErrorMessage(err.response?.data?.message || "Could not delete Sales Manager.");
    }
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

  const renderSortIcon = (key) => {
    const isSorted = sortConfig.key === key;
    return (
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
    );
  };

  const sel = useRowSelection(filteredUsers);

  return (
    <div className="font-sans text-slate-900 w-full animate-in fade-in duration-700">
      <div className="w-full space-y-4">
        {/* Sticky Header */}
        <div className="sticky top-0 z-30 bg-[#f1f5f9]/95 backdrop-blur-md pb-1">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-4 sm:px-6 rounded-3xl border border-slate-100 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)]">
            <div className="space-y-1.5">
              <div className="flex items-center gap-3 flex-wrap">
                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight bg-gradient-to-r from-slate-900 via-blue-800 to-indigo-900 bg-clip-text text-transparent">
                  Sales Managers
                </h1>
                {sel.count > 0 && (
                  <EmailBar sel={sel} rows={filteredUsers} getEmail={(r) => r.email} />
                )}
              </div>
              <p className="text-slate-500 text-sm font-medium tracking-wide flex items-center gap-3">
                Create and manage Sales Manager accounts and their permissions
                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-600 border border-indigo-100 font-semibold text-[10px] uppercase tracking-wider">
                  {filteredUsers.length} MANAGERS
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 ml-auto md:ml-0">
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
              <button
                type="button"
                onClick={() => navigate("/sales/users/add")}
                aria-label="Add Sales Manager"
                title="Add Sales Manager"
                className="group relative flex items-center gap-2 px-3 sm:px-6 py-2.5 bg-indigo-600 text-white rounded-2xl text-sm font-semibold shadow-[0_4px_12px_-2px_rgba(79,70,229,0.3)] hover:bg-indigo-700 transition-all active:scale-95 cursor-pointer"
              >
                <UserPlus className="relative w-4 h-4" />
                <span className="hidden sm:inline relative">Add Sales Manager</span>
              </button>
            </div>
          </div>
        </div>

        {notification && (
          <div className="px-5 py-3 rounded-2xl border border-emerald-200 bg-emerald-50 text-sm font-semibold text-emerald-700 shadow-xs">
            {notification}
          </div>
        )}

        {errorMessage && (
          <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm font-semibold text-rose-700 shadow-sm">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Table Card */}
        <div className="bg-white border border-slate-100 rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-hidden relative text-left">
          <div className="overflow-auto max-h-[calc(100vh-225px)] custom-scrollbarThin">
            <table className="w-full text-left text-[13px] border-collapse min-w-[950px]">
              <thead className="sticky top-0 z-20 bg-slate-50 border-b border-slate-100 shadow-xs">
                <tr className="bg-slate-50 border-b border-slate-100">
                  <SelectAllTh sel={sel} />
                  <th className="px-6 py-5 font-black text-slate-700 uppercase tracking-wider text-[11px] border-r border-slate-100 w-16 text-center">
                    #
                  </th>

                  {visibleColumns.includes("id") && (
                    <th
                      onClick={() => requestSort("id")}
                      className="px-6 py-5 border-r border-slate-100 font-black text-slate-700 uppercase tracking-wider text-[11px] cursor-pointer select-none group/th hover:text-indigo-600 transition-colors"
                    >
                      <div className="inline-flex items-center gap-1.5">
                        <span>Manager ID</span>
                        {renderSortIcon("id")}
                      </div>
                    </th>
                  )}

                  {visibleColumns.includes("name") && (
                    <th className="px-6 py-5 border-r border-slate-100 min-w-[200px]">
                      <div className="space-y-3">
                        <div
                          onClick={() => requestSort("name")}
                          className="flex items-center justify-between cursor-pointer select-none group/th hover:text-indigo-600 transition-colors"
                          title="Sort by Full Name"
                        >
                          <div className="inline-flex items-center gap-1.5">
                            <span className="font-black text-slate-700 group-hover/th:text-indigo-600 uppercase tracking-wider text-[11px]">
                              Full Name
                            </span>
                            {renderSortIcon("name")}
                          </div>
                          <LayoutGrid className="w-3.5 h-3.5 text-slate-500 rotate-45" />
                        </div>
                        <input
                          type="text"
                          placeholder="Filter name..."
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all shadow-sm"
                          value={filters.name}
                          onChange={(e) => setFilters({ ...filters, name: e.target.value })}
                        />
                      </div>
                    </th>
                  )}

                  {visibleColumns.includes("email") && (
                    <th className="px-6 py-5 border-r border-slate-100 min-w-[240px]">
                      <div className="space-y-3">
                        <div
                          onClick={() => requestSort("email")}
                          className="flex items-center justify-between cursor-pointer select-none group/th hover:text-indigo-600 transition-colors"
                          title="Sort by Email"
                        >
                          <div className="inline-flex items-center gap-1.5">
                            <span className="font-black text-slate-700 group-hover/th:text-indigo-600 uppercase tracking-wider text-[11px]">
                              Email
                            </span>
                            {renderSortIcon("email")}
                          </div>
                          <LayoutGrid className="w-3.5 h-3.5 text-slate-500 rotate-45" />
                        </div>
                        <input
                          type="text"
                          placeholder="Filter email..."
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all shadow-sm"
                          value={filters.email}
                          onChange={(e) => setFilters({ ...filters, email: e.target.value })}
                        />
                      </div>
                    </th>
                  )}

                  {visibleColumns.includes("mobile") && (
                    <th className="px-6 py-5 border-r border-slate-100 min-w-[170px]">
                      <div className="space-y-3">
                        <div
                          onClick={() => requestSort("mobile")}
                          className="flex items-center justify-between cursor-pointer select-none group/th hover:text-indigo-600 transition-colors"
                          title="Sort by Mobile No"
                        >
                          <div className="inline-flex items-center gap-1.5">
                            <span className="font-black text-slate-700 group-hover/th:text-indigo-600 uppercase tracking-wider text-[11px]">
                              Mobile No
                            </span>
                            {renderSortIcon("mobile")}
                          </div>
                          <LayoutGrid className="w-3.5 h-3.5 text-slate-500 rotate-45" />
                        </div>
                        <input
                          type="text"
                          placeholder="Filter mobile..."
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all shadow-sm"
                          value={filters.mobile}
                          onChange={(e) => setFilters({ ...filters, mobile: e.target.value })}
                        />
                      </div>
                    </th>
                  )}

                  {visibleColumns.includes("gender") && (
                    <th className="px-6 py-5 border-r border-slate-100 min-w-[140px]">
                      <div className="space-y-3">
                        <div
                          onClick={() => requestSort("gender")}
                          className="flex items-center justify-between cursor-pointer select-none group/th hover:text-indigo-600 transition-colors"
                          title="Sort by Gender"
                        >
                          <div className="inline-flex items-center gap-1.5">
                            <span className="font-black text-slate-700 group-hover/th:text-indigo-600 uppercase tracking-wider text-[11px]">
                              Gender
                            </span>
                            {renderSortIcon("gender")}
                          </div>
                        </div>
                        <div className="relative">
                          <select
                            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all shadow-sm cursor-pointer appearance-none"
                            value={filters.gender}
                            onChange={(e) => setFilters({ ...filters, gender: e.target.value })}
                          >
                            <option>All</option>
                            <option>Male</option>
                            <option>Female</option>
                            <option>Other</option>
                          </select>
                          <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 pointer-events-none" />
                        </div>
                      </div>
                    </th>
                  )}

                  {visibleColumns.includes("status") && (
                    <th className="px-6 py-5 border-r border-slate-100 min-w-[140px]">
                      <div className="space-y-3">
                        <div
                          onClick={() => requestSort("status")}
                          className="inline-flex items-center gap-1.5 cursor-pointer select-none group/th hover:text-indigo-600 transition-colors"
                          title="Sort by Status"
                        >
                          <span className="font-black text-slate-700 group-hover/th:text-indigo-600 uppercase tracking-wider text-[11px] block text-left">
                            Status
                          </span>
                          {renderSortIcon("status")}
                        </div>
                        <div className="relative">
                          <select
                            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all shadow-sm cursor-pointer appearance-none"
                            value={filters.status}
                            onChange={(e) => setFilters({ ...filters, status: e.target.value })}
                          >
                            <option>All</option>
                            <option>Active</option>
                            <option>Inactive</option>
                          </select>
                          <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 pointer-events-none" />
                        </div>
                      </div>
                    </th>
                  )}

                  <th className="px-6 py-5 font-black text-slate-700 uppercase tracking-wider text-[11px] text-center w-32">
                    Action
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-50">
                {isLoading && (
                  <tr>
                    <td colSpan={visibleColumns.length + 3} className="px-6 py-12 text-center text-slate-400 font-medium italic">
                      Loading Sales Managers...
                    </td>
                  </tr>
                )}
                {!isLoading && filteredUsers.length === 0 && (
                  <tr>
                    <td colSpan={visibleColumns.length + 3} className="px-6 py-12 text-center text-slate-400 font-medium italic">
                      No Sales Managers found.
                    </td>
                  </tr>
                )}
                {!isLoading &&
                  filteredUsers.map((user, idx) => (
                    <tr key={user.id} className="group hover:bg-indigo-50/20 transition-all duration-200">
                      <SelectTd sel={sel} id={user._id} />
                      <td className="px-6 py-4 text-center border-r border-slate-50">
                        <span className="font-bold text-slate-600 group-hover:text-slate-900 transition-colors">
                          {idx + 1}
                        </span>
                      </td>

                      {visibleColumns.includes("id") && (
                        <td className="px-6 py-4 border-r border-slate-50 font-bold text-slate-600">
                          {String(user.id).slice(-6).toUpperCase()}
                        </td>
                      )}

                      {visibleColumns.includes("name") && (
                        <td className="px-6 py-4 border-r border-slate-50">
                          <button
                            type="button"
                            onClick={() => setPreviewUser(user)}
                            className="text-left font-extrabold text-slate-900 group-hover:text-indigo-700 hover:underline cursor-pointer transition-colors"
                            title="Click to view manager details"
                          >
                            {user.name}
                          </button>
                        </td>
                      )}

                      {visibleColumns.includes("email") && (
                        <td className="px-6 py-4 border-r border-slate-50 text-slate-500 font-medium">
                          {user.email}
                        </td>
                      )}

                      {visibleColumns.includes("mobile") && (
                        <td className="px-6 py-4 border-r border-slate-50 tabular-nums text-slate-500 font-semibold">
                          {user.mobile || "—"}
                        </td>
                      )}

                      {visibleColumns.includes("gender") && (
                        <td className="px-6 py-4 border-r border-slate-50 text-slate-600 font-semibold">
                          {user.gender || "—"}
                        </td>
                      )}

                      {visibleColumns.includes("status") && (
                        <td className="px-6 py-4 border-r border-slate-50 text-left">
                          <button
                            type="button"
                            onClick={() => toggleStatus(user)}
                            title="Click to toggle Active / Inactive"
                            className={`px-4 py-1.5 rounded-lg text-[11px] font-black uppercase tracking-wider transition-all hover:scale-105 active:scale-95 cursor-pointer ${
                              user.status === "Active"
                                ? "bg-[#3b5998] text-white shadow-md shadow-blue-500/20"
                                : "bg-slate-200 text-slate-600"
                            }`}
                          >
                            {user.status}
                          </button>
                        </td>
                      )}

                      <td className="px-6 py-4 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => navigate(`/sales/users/edit/${user.id}`)}
                            title="Edit Sales Manager"
                            className="p-2.5 bg-slate-50 text-indigo-600 rounded-xl hover:bg-indigo-600 hover:text-white hover:scale-110 transition-all shadow-sm border border-slate-100 cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => remove(user)}
                            title="Delete Sales Manager"
                            className="p-2.5 bg-rose-50 text-rose-600 rounded-xl hover:bg-rose-600 hover:text-white hover:scale-110 transition-all shadow-sm border border-rose-100 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Choose Columns Modal */}
      {isSettingsModalOpen && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-300"
            onClick={() => setIsSettingsModalOpen(false)}
          />

          <div className="relative bg-white rounded-3xl w-full max-w-sm shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300 border border-white">
            <div className="bg-[#1a1c31] px-6 py-4 flex items-center justify-between">
              <h2 className="text-white text-lg font-bold tracking-tight">Choose Columns</h2>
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
                    <span className="text-[14px] font-bold text-slate-700 group-hover:text-slate-900">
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
                className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-sm transition-all active:scale-95 shadow-lg shadow-indigo-500/10 cursor-pointer"
              >
                Apply
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Manager Details Preview Modal */}
      {previewUser && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-300"
            onClick={() => setPreviewUser(null)}
          />

          <div className="relative bg-white rounded-[2.5rem] w-full max-w-xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300 border border-white">
            <div className="relative bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-900 p-8 text-white">
              <button
                type="button"
                onClick={() => setPreviewUser(null)}
                className="absolute right-6 top-6 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-colors cursor-pointer"
                title="Close preview"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-indigo-500 to-blue-400 flex items-center justify-center text-white text-xl font-black shadow-lg shadow-indigo-500/30">
                  {previewUser.name
                    ? previewUser.name
                        .split(" ")
                        .map((n) => n[0])
                        .slice(0, 2)
                        .join("")
                        .toUpperCase()
                    : "S"}
                </div>
                <div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h2 className="text-2xl font-black tracking-tight text-white">
                      {previewUser.name}
                    </h2>
                    <span
                      className={`px-3 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                        previewUser.status === "Active"
                          ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                          : "bg-slate-500/20 text-slate-300 border border-slate-500/30"
                      }`}
                    >
                      {previewUser.status}
                    </span>
                  </div>
                  <p className="text-indigo-200 text-xs font-semibold mt-1 flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5 text-indigo-300" />
                    Sales Manager
                  </p>
                </div>
              </div>
            </div>

            <div className="p-8 space-y-6 max-h-[65vh] overflow-y-auto custom-scrollbar">
              <div>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-3">
                  Account Information
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="p-3.5 rounded-2xl bg-slate-50/80 border border-slate-100 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                      <User className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Full Name</p>
                      <p className="text-sm font-bold text-slate-800 truncate">{previewUser.name || "—"}</p>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-50/80 border border-slate-100 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                      <Mail className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Email Address</p>
                      <p className="text-sm font-bold text-slate-800 truncate" title={previewUser.email}>
                        {previewUser.email || "—"}
                      </p>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-50/80 border border-slate-100 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                      <Phone className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Mobile Number</p>
                      <p className="text-sm font-bold text-slate-800">{previewUser.mobile || "—"}</p>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-50/80 border border-slate-100 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
                      <Shield className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Gender</p>
                      <p className="text-sm font-bold text-slate-800">{previewUser.gender || "—"}</p>
                    </div>
                  </div>
                </div>
              </div>

              {previewUser.permissions && (
                <div>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-3">
                    Module Permissions
                  </p>
                  <div className="space-y-2.5">
                    {Object.entries(previewUser.permissions).map(([mod, actions]) => {
                      const granted = Object.entries(actions || {})
                        .filter(([, enabled]) => Boolean(enabled))
                        .map(([act]) => act);
                      return (
                        <div
                          key={mod}
                          className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50/80 border border-slate-100"
                        >
                          <span className="text-sm font-bold text-slate-800 capitalize">{mod}</span>
                          <div className="flex flex-wrap gap-1.5 justify-end">
                            {granted.length > 0 ? (
                              granted.map((act) => (
                                <span
                                  key={act}
                                  className="px-2.5 py-0.5 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-100 text-[10px] font-bold uppercase tracking-wider"
                                >
                                  {act}
                                </span>
                              ))
                            ) : (
                              <span className="text-xs text-slate-400 italic">No access</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    const id = previewUser.id;
                    setPreviewUser(null);
                    navigate(`/sales/users/edit/${id}`);
                  }}
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold shadow-sm cursor-pointer"
                >
                  Edit Manager
                </button>
              </div>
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
