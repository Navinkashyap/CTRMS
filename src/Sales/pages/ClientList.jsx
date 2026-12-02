import { useState } from "react";
import { Link } from "react-router-dom";
import { Search, Trash2 } from "lucide-react";
import { getClients, deleteClient } from "../lib/salesApi";
import { hasSalesPermission } from "../lib/permissions";
import { useListSearch } from "../lib/useListSearch";
import { formatPhone, stripMem } from "../lib/format";
import ColumnToggle from "../components/ColumnToggle";
import { useVisibleColumns } from "../lib/useVisibleColumns";

const statusColors = {
  Active: "bg-emerald-100 text-emerald-700",
  Inactive: "bg-zinc-100 text-zinc-600",
  Onboarding: "bg-blue-100 text-blue-700",
  Client: "bg-indigo-100 text-indigo-700",
  "Prospect Warm": "bg-amber-100 text-amber-700",
  "Prospect Cold": "bg-sky-100 text-sky-700",
};

const COLUMNS = [
  { id: "code", label: "Code" },
  { id: "name", label: "Name" },
  { id: "email", label: "Email" },
  { id: "phone", label: "Phone" },
  { id: "status", label: "Status" },
];

const ClientList = () => {
  const { items: clients, setItems: setClients, search, setSearch, loading, error } = useListSearch(getClients, { storageKey: "clients" });
  const [visible, setVisible] = useVisibleColumns("sales.clients.columns", COLUMNS);
  const [actionError, setActionError] = useState("");
  const [deletingId, setDeletingId] = useState(null);
  const show = (id) => visible.includes(id);
  const colSpan = visible.length + 1;

  const handleDelete = async (client) => {
    if (!window.confirm(`Delete client "${client.name}"? This cannot be undone.`)) return;
    setActionError("");
    setDeletingId(client._id);
    try {
      await deleteClient(client._id);
      setClients((prev) => prev.filter((c) => c._id !== client._id));
    } catch (err) {
      setActionError(err.response?.data?.message || "Could not delete the client.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-3rem)]">
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, code or email..."
            className="w-80 max-w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <ColumnToggle columns={COLUMNS} value={visible} onChange={setVisible} />
          {hasSalesPermission("clients", "add") && (
            <Link to="/sales/clients/add" className="px-4 py-2 text-sm rounded-lg bg-indigo-600 text-white hover:bg-indigo-700">
              + Add Client
            </Link>
          )}
        </div>
      </div>

      {(error || actionError) && (
        <div className="shrink-0 mb-3 px-4 py-2.5 text-sm rounded-lg bg-rose-50 border border-rose-200 text-rose-700">
          {actionError || error}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex-1 min-h-0 flex flex-col">
        <div className="flex-1 min-h-0 overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 z-10 bg-slate-50 text-slate-500 text-xs uppercase tracking-wider shadow-sm">
              <tr>
                {show("code") && <th className="text-left px-5 py-3">Code</th>}
                {show("name") && <th className="text-left px-5 py-3">Name</th>}
                {show("email") && <th className="text-left px-5 py-3">Email</th>}
                {show("phone") && <th className="text-left px-5 py-3">Phone</th>}
                {show("status") && <th className="text-left px-5 py-3">Status</th>}
                <th className="text-right px-5 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && (
                <tr><td colSpan={colSpan} className="px-5 py-8 text-center text-slate-400">Loading...</td></tr>
              )}
              {!loading && clients.length === 0 && (
                <tr><td colSpan={colSpan} className="px-5 py-8 text-center text-slate-400">No clients found.</td></tr>
              )}
              {clients.map((client) => (
                <tr key={client._id} className="hover:bg-slate-50">
                  {show("code") && <td className="px-5 py-3 font-medium text-slate-700">{stripMem(client.membershipCode) || "—"}</td>}
                  {show("name") && <td className="px-5 py-3 text-slate-800">{client.name}</td>}
                  {show("email") && <td className="px-5 py-3 text-slate-500">{client.email || "—"}</td>}
                  {show("phone") && (
                    <td className="px-5 py-3 text-slate-500">{formatPhone(client.countryCode || client.phoneCode, client.phone) || "—"}</td>
                  )}
                  {show("status") && (
                    <td className="px-5 py-3">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${statusColors[client.status] || "bg-slate-100 text-slate-600"}`}>
                        {client.status}
                      </span>
                    </td>
                  )}
                  <td className="px-5 py-3 text-right">
                    <div className="inline-flex items-center gap-3">
                      <Link to={`/sales/clients/view/${client._id}`} className="text-indigo-600 hover:underline">View</Link>
                      {hasSalesPermission("clients", "edit") && (
                        <Link to={`/sales/clients/edit/${client._id}`} className="text-slate-600 hover:underline">Edit</Link>
                      )}
                      {hasSalesPermission("clients", "delete") && (
                        <button
                          type="button"
                          onClick={() => handleDelete(client)}
                          disabled={deletingId === client._id}
                          title="Delete client"
                          aria-label={`Delete ${client.name}`}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-40 transition-colors"
                        >
                          <Trash2 size={16} />
                        </button>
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
  );
};

export default ClientList;
