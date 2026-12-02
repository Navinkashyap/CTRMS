import { useState } from "react";
import { Link } from "react-router-dom";
import { Search, Trash2 } from "lucide-react";
import { getContacts, deleteContact } from "../lib/salesApi";
import { hasSalesPermission } from "../lib/permissions";
import { useListSearch } from "../lib/useListSearch";
import { contactName, formatPhone } from "../lib/format";
import ColumnToggle from "../components/ColumnToggle";
import { useVisibleColumns } from "../lib/useVisibleColumns";

const COLUMNS = [
  { id: "name", label: "Name" },
  { id: "client", label: "Client" },
  { id: "email", label: "Email" },
  { id: "phone", label: "Phone" },
  { id: "status", label: "Status" },
];

const ContactList = () => {
  const { items: contacts, setItems: setContacts, search, setSearch, loading, error } = useListSearch(getContacts, { storageKey: "contacts" });
  const [visible, setVisible] = useVisibleColumns("sales.contacts.columns", COLUMNS);
  const [actionError, setActionError] = useState("");
  const [deletingId, setDeletingId] = useState(null);
  const show = (id) => visible.includes(id);
  const colSpan = visible.length + 1;

  const handleDelete = async (contact) => {
    if (!window.confirm(`Delete contact "${contactName(contact) || contact.email}"? This cannot be undone.`)) return;
    setActionError("");
    setDeletingId(contact._id);
    try {
      await deleteContact(contact._id);
      setContacts((prev) => prev.filter((c) => c._id !== contact._id));
    } catch (err) {
      setActionError(err.response?.data?.message || "Could not delete the contact.");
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
            placeholder="Search by name, client, email or phone..."
            className="w-80 max-w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <ColumnToggle columns={COLUMNS} value={visible} onChange={setVisible} />
          {hasSalesPermission("contacts", "add") && (
            <Link to="/sales/contacts/add" className="px-4 py-2 text-sm rounded-lg bg-emerald-600 text-white hover:bg-emerald-700">
              + Add Contact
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
                {show("name") && <th className="text-left px-5 py-3">Name</th>}
                {show("client") && <th className="text-left px-5 py-3">Client</th>}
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
              {!loading && contacts.length === 0 && (
                <tr><td colSpan={colSpan} className="px-5 py-8 text-center text-slate-400">No contacts found.</td></tr>
              )}
              {contacts.map((c) => (
                <tr key={c._id} className="hover:bg-slate-50">
                  {show("name") && <td className="px-5 py-3 text-slate-800">{contactName(c) || "—"}</td>}
                  {show("client") && <td className="px-5 py-3 text-slate-500">{c.company || "—"}</td>}
                  {show("email") && <td className="px-5 py-3 text-slate-500">{c.email || "—"}</td>}
                  {show("phone") && <td className="px-5 py-3 text-slate-500">{formatPhone(c.countryCode, c.phone) || "—"}</td>}
                  {show("status") && (
                    <td className="px-5 py-3">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${c.status === "Active" ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                        {c.status}
                      </span>
                    </td>
                  )}
                  <td className="px-5 py-3 text-right">
                    <div className="inline-flex items-center gap-3">
                      {hasSalesPermission("contacts", "edit") && (
                        <Link to={`/sales/contacts/edit/${c._id}`} className="text-indigo-600 hover:underline">Edit</Link>
                      )}
                      {hasSalesPermission("contacts", "delete") && (
                        <button
                          type="button"
                          onClick={() => handleDelete(c)}
                          disabled={deletingId === c._id}
                          title="Delete contact"
                          aria-label={`Delete ${contactName(c)}`}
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

export default ContactList;
