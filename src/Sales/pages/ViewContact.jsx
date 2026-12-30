import React, { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { AlertCircle, ArrowLeft, LoaderCircle, Pencil } from "lucide-react";
import { getClients, getContact } from "../lib/salesApi";
import { hasSalesPermission } from "../lib/permissions";

const InlineField = ({ label, value }) => (
  <div className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-4 px-4 sm:px-6 py-3.5 sm:py-4">
    <span className="w-full sm:w-40 shrink-0 text-xs sm:text-sm font-medium text-slate-500">{label}</span>
    <span className="text-sm font-semibold text-slate-900 break-words min-w-0 flex-1">{value || "-"}</span>
  </div>
);

const StackedField = ({ label, value }) => (
  <div className="px-5 py-4 md:border-l md:border-slate-200/80">
    <p className="text-xs font-medium text-slate-500 mb-1">{label}</p>
    <p className="text-sm font-semibold text-slate-900 break-words">{value || "-"}</p>
  </div>
);

export default function ViewContact() {
  const navigate = useNavigate();
  const { id } = useParams();
  const location = useLocation();
  const [contact, setContact] = useState(location.state?.contact || null);
  const [clientData, setClientData] = useState(null);
  const [loading, setLoading] = useState(!contact);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (id && !contact) {
      const loadContact = async () => {
        try {
          setLoading(true);
          const data = await getContact(id);
          setContact(data);
        } catch (err) {
          setError(err.response?.data?.message || "Failed to load contact details.");
        } finally {
          setLoading(false);
        }
      };
      loadContact();
    }
  }, [id, contact]);

  // Fallback to parent client's location details if the contact doesn't carry its own
  useEffect(() => {
    if (contact && (contact.clientId || contact.company) && hasSalesPermission("clients", "view")) {
      const hasDirectLocation = Boolean(
        contact.address ||
          contact.fullAddress ||
          contact.country ||
          contact.city ||
          contact.state ||
          contact.zip
      );
      if (!hasDirectLocation) {
        getClients()
          .then((clients) => {
            const match = (Array.isArray(clients) ? clients : []).find(
              (c) =>
                (contact.clientId && String(c._id) === String(contact.clientId)) ||
                (contact.company &&
                  c.name?.trim().toLowerCase() === contact.company?.trim().toLowerCase())
            );
            if (match) setClientData(match);
          })
          .catch(() => {});
      }
    }
  }, [contact]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <LoaderCircle className="w-12 h-12 text-indigo-500 animate-spin" />
        <p className="text-slate-500 font-medium animate-pulse">Loading contact profile...</p>
      </div>
    );
  }

  if (error || !contact) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-6 bg-white rounded-3xl border border-slate-100 shadow-sm mx-auto max-w-md mt-10">
        <div className="w-16 h-16 bg-rose-50 rounded-2xl flex items-center justify-center mb-4">
          <AlertCircle className="w-8 h-8 text-rose-500" />
        </div>
        <h2 className="text-2xl font-bold text-slate-800 mb-2">Contact Not Found</h2>
        <p className="text-slate-500 mb-8">
          {error || "We couldn't find the details for this contact."}
        </p>
        <button
          type="button"
          onClick={() => navigate("/sales/contacts")}
          className="w-full py-3 bg-indigo-600 text-white rounded-xl font-bold shadow-lg shadow-indigo-200 hover:bg-indigo-700 transition active:scale-95 cursor-pointer"
        >
          Back to Contact List
        </button>
      </div>
    );
  }

  const fullAddress =
    contact.address || contact.fullAddress || clientData?.address || "";
  const country = contact.country || clientData?.country || "";
  const state = contact.state || contact.region || clientData?.state || "";
  const city = contact.city || clientData?.city || "";
  const zip =
    contact.zip || contact.zipCode || contact.postalCode || clientData?.zip || "";
  const remarks = contact.remark || contact.remarks || contact.notes || contact.note || "";

  return (
    <div className="font-sans text-slate-900 pb-6 animate-in fade-in duration-500">
      <div className="max-w-[1400px] mx-auto">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          {/* Card Header */}
          <div className="px-6 py-5 border-b border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
                {[contact.firstName, contact.lastName].filter(Boolean).join(" ") || "-"}
              </h1>
              <p className="text-sm font-medium text-slate-500 mt-0.5">
                Professional Contact Profile
              </p>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => navigate("/sales/contacts")}
                aria-label="Back to Contact List"
                title="Back"
                className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2.5 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xl text-sm font-semibold transition-all cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span className="hidden sm:inline">Back</span>
              </button>
              {hasSalesPermission("contacts", "edit") && (
                <button
                  type="button"
                  onClick={() => navigate(`/sales/contacts/edit/${contact._id}`, { state: { contact } })}
                  aria-label="Edit Contact"
                  title="Edit Contact"
                  className="inline-flex items-center gap-1.5 px-3 sm:px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold shadow-sm shadow-indigo-500/20 transition-all active:scale-95 cursor-pointer"
                >
                  <Pencil className="w-4 h-4" />
                  <span className="hidden sm:inline">Edit Contact</span>
                </button>
              )}
            </div>
          </div>

          {/* Tabular Details */}
          <div className="divide-y divide-slate-200/80">
            {/* Row 1: Client Code | Status */}
            <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 divide-slate-200/80">
              <InlineField label="Client Code" value={contact.clientCode} />
              <InlineField label="Status" value={contact.status} />
            </div>

            {/* Row 2: Company | Department */}
            <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 divide-slate-200/80">
              <InlineField label="Company" value={contact.company} />
              <InlineField label="Department" value={contact.department} />
            </div>

            {/* Row 3: First Name | Last Name */}
            <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 divide-slate-200/80">
              <InlineField
                label="First Name"
                value={[contact.salutation, contact.firstName].filter(Boolean).join(" ")}
              />
              <InlineField label="Last Name" value={contact.lastName} />
            </div>

            {/* Row 4: Designation | Email Address */}
            <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 divide-slate-200/80">
              <InlineField label="Designation" value={contact.designation} />
              <InlineField label="Email Address" value={contact.email} />
            </div>

            {/* Row 5: Full Address */}
            <InlineField label="Full Address" value={fullAddress} />

            {/* Row 6: Country | Phone Number */}
            <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 divide-slate-200/80">
              <InlineField label="Country" value={country} />
              <InlineField
                label="Phone Number"
                value={
                  contact.phone
                    ? `${contact.countryCode && !String(contact.phone).startsWith("+") ? `${contact.countryCode} ` : ""}${contact.phone}${contact.isWhatsapp ? " (WhatsApp)" : ""}`
                    : ""
                }
              />
            </div>

            {/* Row 7: State | City */}
            <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 divide-slate-200/80">
              <InlineField label="State" value={state} />
              <InlineField label="City" value={city} />
            </div>

            {/* Row 8: ZIP Code */}
            <div className="grid grid-cols-1 md:grid-cols-2">
              <InlineField label="ZIP Code" value={zip} />
            </div>

            {/* Row 9: Remarks / Notes */}
            <div className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-4 px-4 sm:px-6 py-3.5 sm:py-4">
              <span className="w-full sm:w-40 shrink-0 text-xs sm:text-sm font-medium text-slate-500">Remarks / Notes</span>
              <span className="text-sm font-semibold text-slate-900 whitespace-pre-wrap break-words min-w-0 flex-1">
                {remarks || "-"}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
