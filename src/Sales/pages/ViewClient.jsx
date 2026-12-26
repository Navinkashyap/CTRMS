import React, { useState, useEffect } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ChevronDown,
  Eye,
  EyeOff,
  Mail,
  Pencil,
  Phone,
  FileText,
  LoaderCircle,
  AlertCircle,
  Plus,
} from "lucide-react";
import { getClient, getContacts, getProjects } from "../lib/salesApi";
import { hasSalesPermission } from "../lib/permissions";
import { contactName, formatPhone } from "../lib/format";
import { projectStatusStyle } from "../../lib/projectStatus";

const Field = ({ label, children, className = "" }) => (
  <div className={className}>
    <p className="text-xs font-medium text-slate-500 mb-0.5">{label}</p>
    <div className="text-sm font-semibold text-slate-900 break-words">{children || "-"}</div>
  </div>
);

const statusStyle = (status) => {
  if (["Active", "Client"].includes(status)) return { pill: "text-emerald-800 bg-emerald-50", dot: "bg-emerald-500" };
  if (["Onboarding", "Prospect Warm"].includes(status)) return { pill: "text-amber-800 bg-amber-50", dot: "bg-amber-500" };
  if (status === "Prospect Cold") return { pill: "text-sky-800 bg-sky-50", dot: "bg-sky-500" };
  return { pill: "text-slate-600 bg-slate-100", dot: "bg-slate-400" };
};

export default function ViewClient() {
  const navigate = useNavigate();
  const { id } = useParams();
  const location = useLocation();
  const [client, setClient] = useState(location.state?.client || null);
  const [loading, setLoading] = useState(!client);
  const [error, setError] = useState(null);
  const [contacts, setContacts] = useState([]);
  const [projects, setProjects] = useState([]);
  const [isNoteOpen, setIsNoteOpen] = useState(true);
  const [showPortalPassword, setShowPortalPassword] = useState(false);

  useEffect(() => {
    if (id) {
      const loadClient = async () => {
        try {
          setLoading(true);
          const data = await getClient(id);
          setClient(data);
        } catch (err) {
          setError(err.response?.data?.message || "Failed to load client details.");
        } finally {
          setLoading(false);
        }
      };
      loadClient();
    }
  }, [id]);

  useEffect(() => {
    if (!client?._id) return;

    if (hasSalesPermission("contacts", "view")) {
      getContacts({ clientId: client._id })
        .then((all) => {
          const list = Array.isArray(all) ? all : all?.contacts || [];
          setContacts(
            list.filter((c) => c.clientId === client._id || (c.company && c.company === client.name))
          );
        })
        .catch(() => setContacts([]));
    }

    if (hasSalesPermission("projects", "view")) {
      getProjects({ clientId: client._id })
        .then((all) => {
          const list = Array.isArray(all) ? all : all?.projects || [];
          setProjects(
            list.filter((p) => p.client === client._id || p.client?._id === client._id)
          );
        })
        .catch(() => setProjects([]));
    }
  }, [client?._id, client?.name]);

  // Documents live in a private S3 bucket, so an absolute URL has to be fetched
  // through /api/files/view, which redirects to a short-lived signed link.
  const getFileUrl = (url) => {
    if (!url) return "";
    const apiBase = import.meta.env.VITE_API_BASE_URL || "/api";
    if (/^https?:\/\//i.test(url)) {
      return `${apiBase}/files/view?url=${encodeURIComponent(url)}`;
    }
    const normalizedPath = url.startsWith("/") ? url : `/${url}`;
    return `${apiBase.replace(/\/api\/?$/, "")}${normalizedPath}`;
  };

  const handleViewDocument = async (e, url, name) => {
    // Remote URLs (S3 / Cloudinary) resolve via /api/files/view, which returns a
    // 302 redirect to a GET-signed URL. Running fetch(HEAD) across that redirect
    // fails due to S3 CORS and HEAD-vs-GET signature mismatch, so let the anchor
    // open the GET route directly in a new tab.
    if (/^https?:\/\//i.test(url || "")) return;

    e.preventDefault();
    const href = getFileUrl(url);
    const win = window.open("", "_blank");
    try {
      const res = await fetch(href, { method: "HEAD" });
      if (!res.ok) throw new Error("missing");
      if (win) win.location.href = href;
      else window.open(href, "_blank", "noreferrer");
    } catch {
      if (win) win.close();
      alert(`"${name}" could not be opened — this file is missing on the server and needs to be re-uploaded.`);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <LoaderCircle className="w-12 h-12 text-indigo-500 animate-spin" />
        <p className="text-slate-500 font-medium animate-pulse">Loading client profile...</p>
      </div>
    );
  }

  if (error || !client) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-6 bg-white rounded-2xl border border-slate-200/80 shadow-xs mx-auto max-w-md mt-10">
        <div className="w-16 h-16 bg-rose-50 rounded-2xl flex items-center justify-center mb-4">
          <AlertCircle className="w-8 h-8 text-rose-500" />
        </div>
        <h2 className="text-2xl font-bold text-slate-800 mb-2">Client Not Found</h2>
        <p className="text-slate-500 mb-8">{error || "We couldn't find the details for this client."}</p>
        <button
          type="button"
          onClick={() => navigate("/sales/clients")}
          className="w-full py-3 bg-indigo-600 text-white rounded-xl font-bold shadow-sm hover:bg-indigo-700 transition active:scale-95 cursor-pointer"
        >
          Back to Client List
        </button>
      </div>
    );
  }

  const badge = statusStyle(client.status);

  return (
    <div className="font-sans text-slate-900 pb-6 animate-in fade-in duration-500">
      <div className="max-w-[1400px] mx-auto">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          {/* Card Header */}
          <div className="px-6 py-5 border-b border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
                  {client.name}
                </h1>
                {client.status && (
                  <span className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-semibold whitespace-nowrap ${badge.pill}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
                    {client.status}
                  </span>
                )}
              </div>
              <p className="text-sm font-medium text-slate-500 mt-0.5">
                Client Profile &amp; Details
              </p>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => navigate("/sales/clients")}
                aria-label="Back to Client List"
                title="Back"
                className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2.5 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xl text-sm font-semibold transition-all cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span className="hidden sm:inline">Back</span>
              </button>
              {hasSalesPermission("clients", "edit") && (
                <button
                  type="button"
                  onClick={() => navigate(`/sales/clients/edit/${client._id}`, { state: { client } })}
                  aria-label="Edit Profile"
                  title="Edit Profile"
                  className="inline-flex items-center gap-1.5 px-3 sm:px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold shadow-sm shadow-indigo-500/20 transition-all active:scale-95 cursor-pointer"
                >
                  <Pencil className="w-4 h-4" />
                  <span className="hidden sm:inline">Edit Profile</span>
                </button>
              )}
            </div>
          </div>

          {/* Card Body */}
          <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Column */}
            <div className="lg:col-span-7 divide-y divide-slate-200/80">
              {/* Primary Information */}
              <div className="pb-5">
                <h3 className="text-sm font-bold text-slate-900 mb-3">
                  Primary Information
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3.5">
                  <Field label="Company Name">{client.name}</Field>
                  <Field label="Client Code">{client.membershipCode?.replace("CLI-", "")}</Field>
                  <Field label="Domain">{client.domain}</Field>
                  <Field label="Membership">
                    {Array.isArray(client.membership) && client.membership.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5 mt-0.5">
                        {client.membership.map((m, i) => (
                          <span
                            key={i}
                            className="px-2 py-0.5 bg-indigo-50 text-indigo-700 border border-indigo-100 rounded text-xs font-semibold"
                          >
                            {m}
                          </span>
                        ))}
                      </div>
                    ) : (
                      client.membership || "-"
                    )}
                  </Field>
                  <Field label="Registration Date">{client.registrationDate}</Field>
                  <Field label="Created By">{client.createdBy}</Field>
                </div>
              </div>

              {/* Contact Information */}
              <div className="py-5">
                <h3 className="text-sm font-bold text-slate-900 mb-3">
                  Contact Information
                </h3>
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
                    <Field label="Email Address">{client.email}</Field>
                    <Field label="Website">
                      {client.website ? (
                        <a
                          href={client.website}
                          target="_blank"
                          rel="noreferrer"
                          className="text-indigo-600 hover:underline"
                        >
                          {client.website}
                        </a>
                      ) : (
                        "-"
                      )}
                    </Field>
                  </div>
                  {client.phone && <Field label="Phone Number">{client.phone}</Field>}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
                    <Field label="Portal">
                      {client.portal && /^https?:\/\//i.test(client.portal) ? (
                        <a
                          href={client.portal}
                          target="_blank"
                          rel="noreferrer"
                          className="text-indigo-600 hover:underline"
                        >
                          {client.portal}
                        </a>
                      ) : (
                        client.portal || "-"
                      )}
                    </Field>
                    <Field label="Portal Password">
                      {client.portalPassword ? (
                        <div className="inline-flex items-center gap-2">
                          <span>
                            {showPortalPassword
                              ? client.portalPassword
                              : "•".repeat(Math.min(Math.max(client.portalPassword.length, 6), 12))}
                          </span>
                          <button
                            type="button"
                            onClick={() => setShowPortalPassword((prev) => !prev)}
                            aria-label={showPortalPassword ? "Hide portal password" : "Show portal password"}
                            title={showPortalPassword ? "Hide password" : "Show password"}
                            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                          >
                            {showPortalPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      ) : (
                        "-"
                      )}
                    </Field>
                  </div>
                </div>
              </div>

              {/* Location Details */}
              <div className="py-5">
                <h3 className="text-sm font-bold text-slate-900 mb-3">
                  Location Details
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-4 gap-y-3.5">
                  <Field label="Full Address">{client.address}</Field>
                  <Field label="City" className="sm:border-l sm:border-slate-200/80 sm:pl-4">
                    {client.city}
                  </Field>
                  <Field label="State" className="sm:border-l sm:border-slate-200/80 sm:pl-4">
                    {client.state}
                  </Field>
                  <Field label="Country">{client.country}</Field>
                  <Field label="ZIP Code" className="sm:border-l sm:border-slate-200/80 sm:pl-4">
                    {client.zip}
                  </Field>
                </div>
              </div>

              {/* Financial Information */}
              <div className="pt-5">
                <h3 className="text-sm font-bold text-slate-900 mb-3">
                  Financial Information
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <Field label="Preferred Currency">{client.currency || "USD"}</Field>
                  <Field label="GSTIN" className="sm:border-l sm:border-slate-200/80 sm:pl-4">
                    {client.gstIn}
                  </Field>
                  <Field label="VAT Number" className="sm:border-l sm:border-slate-200/80 sm:pl-4">
                    {client.vat}
                  </Field>
                  <Field label="Bill to: Email" className="sm:col-span-3">
                    {client.billingEmail || (client.email && (
                      <>{client.email} <span className="text-xs font-normal text-slate-400">(client email)</span></>
                    ))}
                  </Field>
                  <Field label="Billing Note" className="sm:col-span-3">
                    <div className="min-h-[5.5rem] whitespace-pre-wrap">
                      {client.billingNotes || "-"}
                    </div>
                  </Field>
                </div>
              </div>
            </div>

            {/* Right Column */}
            <div className="lg:col-span-5 space-y-5">
              {/* Note */}
              <div>
                <button
                  type="button"
                  onClick={() => setIsNoteOpen((prev) => !prev)}
                  className="w-full flex items-center justify-between mb-2 group cursor-pointer text-left focus:outline-none"
                >
                  <h3 className="text-sm font-bold text-slate-900">
                    Note
                  </h3>
                  <div className="p-1 rounded-lg bg-slate-50 group-hover:bg-indigo-50 text-slate-400 group-hover:text-indigo-600 transition-colors">
                    <ChevronDown
                      className={`w-4 h-4 transition-transform duration-200 ${
                        isNoteOpen ? "rotate-180" : ""
                      }`}
                    />
                  </div>
                </button>
                {isNoteOpen && (
                  <div className="py-3 px-4 rounded-xl bg-slate-50/80 border border-slate-200/60">
                    <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
                      {client.notes || <span className="italic text-slate-400">No notes provided for this client.</span>}
                    </p>
                  </div>
                )}
              </div>

              {/* Contacts */}
              {hasSalesPermission("contacts", "view") && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <button
                      type="button"
                      onClick={() =>
                        navigate("/sales/contacts", {
                          state: { clientId: client._id, clientName: client.name },
                        })
                      }
                      title={`View all contacts for ${client.name}`}
                      className="text-sm font-bold text-slate-900 hover:text-indigo-600 flex items-center gap-2 transition-colors cursor-pointer group"
                    >
                      <span className="group-hover:underline">Contacts</span>
                      <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-600 text-xs font-bold">
                        {contacts.length}
                      </span>
                    </button>
                    {hasSalesPermission("contacts", "add") && (
                      <button
                        type="button"
                        onClick={() => navigate(`/sales/contacts/add?clientId=${client._id}`)}
                        aria-label="Add Contact"
                        title="Add Contact"
                        className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Add Contact</span>
                      </button>
                    )}
                  </div>
                  {contacts.length > 0 ? (
                    <div className="space-y-2">
                      {contacts.map((c) => (
                        <div
                          key={c._id}
                          onClick={() => navigate(`/sales/contacts/view/${c._id}`, { state: { contact: c } })}
                          className="p-3 rounded-xl bg-slate-50/80 hover:bg-white border border-slate-200/60 hover:border-indigo-200 transition-all cursor-pointer"
                        >
                          <p className="font-semibold text-slate-800 text-sm capitalize">{contactName(c)}</p>
                          <p className="text-xs text-slate-500">
                            {[c.designation, c.department].filter(Boolean).join(" · ") || "—"}
                          </p>
                          {(c.email || c.phone) && (
                            <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-slate-600">
                              {c.email && (
                                <span className="flex items-center gap-1">
                                  <Mail className="w-3 h-3" />
                                  {c.email}
                                </span>
                              )}
                              {c.phone && (
                                <span className="flex items-center gap-1">
                                  <Phone className="w-3 h-3" />
                                  {formatPhone(c.countryCode, c.phone)}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="py-3.5 px-4 text-center bg-slate-50/80 rounded-xl border border-slate-200/60">
                      <p className="text-xs font-medium text-slate-400 italic">No contacts for this client.</p>
                    </div>
                  )}
                </div>
              )}

              {/* Uploaded Documents */}
              <div>
                <h3 className="text-sm font-bold text-slate-900 mb-2">
                  Uploaded Documents
                </h3>
                {client.documents && client.documents.length > 0 ? (
                  <div className="space-y-2">
                    {client.documents.map((doc, i) => (
                      <a
                        key={i}
                        href={getFileUrl(doc.url)}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => handleViewDocument(e, doc.url, doc.name)}
                        className="flex items-center gap-3 p-3 rounded-xl bg-slate-50/80 hover:bg-white border border-slate-200/60 hover:border-indigo-200 transition-all group"
                      >
                        <div className="w-8 h-8 rounded-lg bg-indigo-50 group-hover:bg-indigo-100 flex items-center justify-center shrink-0 transition-colors">
                          <FileText className="w-4 h-4 text-indigo-500" />
                        </div>
                        <div className="overflow-hidden min-w-0">
                          <p className="font-semibold text-slate-800 text-xs sm:text-sm truncate" title={doc.name}>
                            {doc.name}
                          </p>
                          {doc.description && (
                            <p className="text-xs text-slate-600 mt-0.5 break-words">
                              {doc.description}
                            </p>
                          )}
                          <p className="text-xs font-semibold text-indigo-600 mt-0.5">
                            Click to view
                          </p>
                        </div>
                      </a>
                    ))}
                  </div>
                ) : (
                  <div className="py-3.5 px-4 text-center bg-slate-50/80 rounded-xl border border-slate-200/60">
                    <p className="text-xs font-medium text-slate-400 italic">No documents uploaded for this client.</p>
                  </div>
                )}
              </div>

              {/* Projects */}
              {hasSalesPermission("projects", "view") && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      Projects
                      <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-600 text-xs font-bold">
                        {projects.length}
                      </span>
                    </h3>
                    {hasSalesPermission("projects", "create") && (
                      <button
                        type="button"
                        onClick={() => navigate(`/sales/projects/create?clientId=${client._id}`)}
                        aria-label="Create Project"
                        title="Create Project"
                        className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Create Project</span>
                      </button>
                    )}
                  </div>
                  {projects.length > 0 ? (
                    <div className="space-y-2">
                      {projects.map((p) => (
                        <div
                          key={p._id}
                          onClick={() => navigate(`/sales/projects/view/${p._id}`)}
                          className="p-3 rounded-xl bg-slate-50/80 hover:bg-white border border-slate-200/60 hover:border-indigo-200 transition-all cursor-pointer flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-800 text-sm truncate">
                              {p.projectId ? `${p.projectId} — ` : ""}{p.projectName}
                            </p>
                            <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-slate-500">
                              {p.priority && <span>Priority: {p.priority}</span>}
                              {p.deadline && <span>Due: {new Date(p.deadline).toLocaleDateString()}</span>}
                            </div>
                          </div>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${projectStatusStyle(p.status)}`}>
                            {p.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="py-3.5 px-4 text-center bg-slate-50/80 rounded-xl border border-slate-200/60">
                      <p className="text-xs font-medium text-slate-400 italic">No projects for this client.</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
