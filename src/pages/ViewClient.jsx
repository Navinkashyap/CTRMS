import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  Mail,
  Pencil,
  Phone,
  FileText,
  LoaderCircle,
  AlertCircle,
  Eye,
  EyeOff,
} from 'lucide-react';
import { getClient as fetchClientById } from '../lib/clientApi';
import { getContacts } from '../lib/contactApi';
import { formatPhone } from '../Sales/lib/format';

const Field = ({ label, children, className = '' }) => (
  <div className={className}>
    <p className="text-xs font-medium text-slate-500 mb-0.5">{label}</p>
    <div className="text-sm font-semibold text-slate-900 break-words">{children || '-'}</div>
  </div>
);

export default function ViewClient() {
  const navigate = useNavigate();
  const { id } = useParams();
  const location = useLocation();
  const [client, setClient] = useState(location.state?.client || null);
  const [loading, setLoading] = useState(!client);
  const [error, setError] = useState(null);
  const [contacts, setContacts] = useState([]);
  const [showPortalPassword, setShowPortalPassword] = useState(false);

  useEffect(() => {
    if (id) {
      const loadClient = async () => {
        try {
          setLoading(true);
          const data = await fetchClientById(id);
          setClient(data);
        } catch (err) {
          setError(err.response?.data?.message || 'Failed to load client details.');
        } finally {
          setLoading(false);
        }
      };
      loadClient();
    }
  }, [id]);

  useEffect(() => {
    if (!client?._id) return;
    getContacts()
      .then((all) =>
        setContacts(
          all.filter((c) => c.clientId === client._id || (c.company && c.company === client.name))
        )
      )
      .catch(() => setContacts([]));
  }, [client?._id, client?.name]);

  // Documents live in a private S3 bucket, so an absolute URL has to be fetched
  // through /api/files/view, which redirects to a short-lived signed link.
  const getFileUrl = (url) => {
    if (!url) return '';
    const apiBase = import.meta.env.VITE_API_BASE_URL || '/api';
    if (/^https?:\/\//i.test(url)) {
      return `${apiBase}/files/view?url=${encodeURIComponent(url)}`;
    }
    const normalizedPath = url.startsWith('/') ? url : `/${url}`;
    return `${apiBase.replace(/\/api\/?$/, '')}${normalizedPath}`;
  };

  // Some documents were uploaded before the S3 migration and stored on local
  // disk (/uploads/...); those files no longer exist on the server, so clicking
  // "Click to view" would otherwise open a silent blank/broken tab. Check first
  // and tell the client-record owner the file needs to be re-uploaded.
  const handleViewDocument = async (e, url, name) => {
    if (/^https?:\/\//i.test(url || '')) return;

    e.preventDefault();
    const href = getFileUrl(url);
    const win = window.open('', '_blank');
    try {
      const res = await fetch(href, { method: 'HEAD' });
      if (!res.ok) throw new Error('missing');
      if (win) win.location.href = href;
      else window.open(href, '_blank', 'noreferrer');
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
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-6 bg-white rounded-3xl border border-slate-100 shadow-sm mx-auto max-w-md mt-10">
        <div className="w-16 h-16 bg-rose-50 rounded-2xl flex items-center justify-center mb-4">
          <AlertCircle className="w-8 h-8 text-rose-500" />
        </div>
        <h2 className="text-2xl font-bold text-slate-800 mb-2">Client Not Found</h2>
        <p className="text-slate-500 mb-8">{error || "We couldn't find the details for this client."}</p>
        <button
          onClick={() => navigate('/clients')}
          className="w-full py-3 bg-indigo-600 text-white rounded-xl font-bold shadow-lg shadow-indigo-200 hover:bg-indigo-700 transition active:scale-95 cursor-pointer"
        >
          Back to Client List
        </button>
      </div>
    );
  }

  return (
    <div className="font-sans text-slate-900 min-h-screen bg-[#fafbfc] px-4 sm:px-6 pt-3 pb-10 animate-in fade-in duration-500">
      <div className="max-w-[1400px] mx-auto">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          {/* Card Header */}
          <div className="px-6 py-5 border-b border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
                {client.name}
              </h1>
              <p className="text-sm font-medium text-slate-500 mt-0.5">
                Client Profile &amp; Details
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/clients/add-client', { state: { client } })}
              aria-label="Edit Profile"
              title="Edit Profile"
              className="inline-flex items-center gap-1.5 px-3 sm:px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold shadow-sm shadow-indigo-500/20 transition-all active:scale-95 self-start sm:self-auto cursor-pointer"
            >
              <Pencil className="w-4 h-4" />
              <span className="hidden sm:inline">Edit Profile</span>
            </button>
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
                  <Field label="Client Code">{client.membershipCode?.replace('CLI-', '')}</Field>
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
                      client.membership || '-'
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
                        '-'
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
                        client.portal || '-'
                      )}
                    </Field>
                    <Field label="Portal Password">
                      {client.portalPassword ? (
                        <div className="inline-flex items-center gap-2">
                          <span>
                            {showPortalPassword
                              ? client.portalPassword
                              : '•'.repeat(Math.min(Math.max(client.portalPassword.length, 6), 12))}
                          </span>
                          <button
                            type="button"
                            onClick={() => setShowPortalPassword((prev) => !prev)}
                            aria-label={showPortalPassword ? 'Hide portal password' : 'Show portal password'}
                            title={showPortalPassword ? 'Hide password' : 'Show password'}
                            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                          >
                            {showPortalPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      ) : (
                        '-'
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
                  <Field label="Zip Code" className="sm:border-l sm:border-slate-200/80 sm:pl-4">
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
                  <Field label="Preferred Currency">{client.currency || 'USD'}</Field>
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
                      {client.billingNotes || '-'}
                    </div>
                  </Field>
                </div>
              </div>
            </div>

            {/* Right Column */}
            <div className="lg:col-span-5 space-y-5">
              {/* Note */}
              <div>
                <h3 className="text-sm font-bold text-slate-900 mb-2">
                  Note
                </h3>
                <div className="py-3 px-4 rounded-xl bg-slate-50/80 border border-slate-200/60">
                  <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
                    {client.notes || <span className="italic text-slate-400">No notes provided for this client.</span>}
                  </p>
                </div>
              </div>

              {/* Contacts */}
              <div>
                <button
                  type="button"
                  onClick={() =>
                    navigate('/contacts', {
                      state: { clientId: client._id, clientName: client.name },
                    })
                  }
                  title={`View all contacts for ${client.name}`}
                  className="text-sm font-bold text-slate-900 hover:text-indigo-600 mb-2 flex items-center gap-2 transition-colors cursor-pointer group"
                >
                  <span className="group-hover:underline">Contacts</span>
                  <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-600 text-xs font-bold">
                    {contacts.length}
                  </span>
                </button>
                {contacts.length > 0 ? (
                  <div className="space-y-2">
                    {contacts.map((c) => (
                      <div
                        key={c._id}
                        onClick={() => navigate(`/contacts/view-contact/${c._id}`, { state: { contact: c } })}
                        className="p-3 rounded-xl bg-slate-50/80 hover:bg-white border border-slate-200/60 hover:border-indigo-200 transition-all cursor-pointer"
                      >
                        <p className="font-semibold text-slate-800 text-sm capitalize">
                          {c.firstName} {c.lastName}
                        </p>
                        <p className="text-xs text-slate-500">
                          {[c.designation, c.department].filter(Boolean).join(' · ') || '—'}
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
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
