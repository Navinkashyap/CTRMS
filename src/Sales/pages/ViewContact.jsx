import React, { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  Briefcase,
  Building2,
  Calendar,
  ChevronLeft,
  FileText,
  Globe,
  Layers,
  LoaderCircle,
  Mail,
  MapPin,
  Phone,
  User,
  UserCircle,
} from "lucide-react";
import { getClients, getContact } from "../lib/salesApi";
import { hasSalesPermission } from "../lib/permissions";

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

  const DetailItem = ({ icon: Icon, label, value }) => (
    <div className="flex items-center gap-3 py-2.5 px-3.5 rounded-xl bg-slate-50/70 transition-colors">
      {Icon && (
        <div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center shrink-0">
          <Icon className="w-4 h-4 text-indigo-500" />
        </div>
      )}
      <div className="flex-1 min-w-0">
        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">
          {label}
        </p>
        <p className="font-semibold text-slate-800 text-sm break-words">{value || "-"}</p>
      </div>
    </div>
  );

  const fullAddress =
    contact.address || contact.fullAddress || clientData?.address || "";
  const country = contact.country || clientData?.country || "";
  const state = contact.state || contact.region || clientData?.state || "";
  const city = contact.city || clientData?.city || "";
  const zip =
    contact.zip || contact.zipCode || contact.postalCode || clientData?.zip || "";

  return (
    <div className="font-sans text-slate-900 w-full animate-in fade-in duration-700">
      <div className="w-full space-y-4">
        {/* Sticky Header */}
        <div className="sticky top-0 z-30 bg-[#f1f5f9]/95 backdrop-blur-md pb-1">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 sm:px-6 rounded-3xl border border-slate-100 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)]">
            <div className="flex items-center gap-3.5">
              <button
                type="button"
                onClick={() => navigate("/sales/contacts")}
                className="p-2.5 bg-slate-50 hover:bg-slate-100 text-slate-600 hover:text-indigo-600 rounded-2xl border border-slate-200 transition-all group shrink-0 cursor-pointer"
                title="Back to Contact List"
              >
                <ChevronLeft className="w-5 h-5 group-hover:-translate-x-0.5 transition-transform" />
              </button>
              <div className="space-y-1">
                <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight bg-gradient-to-r from-slate-900 via-blue-800 to-indigo-900 bg-clip-text text-transparent flex items-center gap-2.5 flex-wrap">
                  {contact.firstName} {contact.lastName}
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider text-indigo-700 bg-indigo-50 border border-indigo-200">
                    {contact.designation || "Contact"}
                  </span>
                </h1>
                <p className="text-slate-500 text-xs sm:text-sm font-medium tracking-wide">
                  Professional Contact Profile
                </p>
              </div>
            </div>
            {hasSalesPermission("contacts", "edit") && (
              <button
                type="button"
                onClick={() => navigate(`/sales/contacts/edit/${contact._id}`, { state: { contact } })}
                className="flex items-center gap-2 px-6 py-2.5 bg-indigo-600 text-white rounded-2xl text-sm font-semibold shadow-[0_4px_12px_-2px_rgba(79,70,229,0.3)] hover:bg-indigo-700 transition-all active:scale-95 cursor-pointer"
              >
                Edit Contact
              </button>
            )}
          </div>
        </div>

        {/* Details Grid */}
        <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden">
          <div className="p-4 sm:p-6 lg:p-7 space-y-4 sm:space-y-5">
            {/* Section 1: Primary Info */}
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-800 mb-2 flex items-center gap-2">
                <UserCircle className="w-4 h-4 text-indigo-500" />
                Personal Information
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                <DetailItem icon={User} label="First Name" value={contact.firstName} />
                <DetailItem icon={User} label="Last Name" value={contact.lastName} />
                <DetailItem icon={Calendar} label="Date of Birth" value={contact.dob} />
                <DetailItem icon={Globe} label="Country Code" value={contact.countryCode} />
              </div>
            </div>

            {/* Section 2: Professional Info */}
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-800 mb-2 flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-indigo-500" />
                Professional Details
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                <DetailItem icon={Building2} label="Company" value={contact.company} />
                <DetailItem icon={Briefcase} label="Designation" value={contact.designation} />
                <DetailItem icon={Layers} label="Client Code" value={contact.clientCode} />
                <DetailItem icon={Building2} label="Company ID" value={contact.companyId} />
              </div>
            </div>

            {/* Section 3: Contact Info */}
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-800 mb-2 flex items-center gap-2">
                <Phone className="w-4 h-4 text-emerald-500" />
                Contact Information
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <DetailItem icon={Mail} label="Email Address" value={contact.email} />
                <DetailItem icon={Phone} label="Phone Number" value={contact.phone} />
              </div>
            </div>

            {/* Section 4: Location Details */}
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-800 mb-2 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-rose-500" />
                Location Details
              </h3>
              <div className="space-y-2.5">
                <DetailItem icon={MapPin} label="Full Address" value={fullAddress} />
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  <DetailItem icon={Globe} label="Country" value={country} />
                  <DetailItem icon={MapPin} label="State" value={state} />
                  <DetailItem icon={MapPin} label="City" value={city} />
                  <DetailItem icon={MapPin} label="ZIP Code" value={zip} />
                </div>
              </div>
            </div>

            {/* Section 5: Remarks / Notes */}
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-800 mb-2 flex items-center gap-2">
                <FileText className="w-4 h-4 text-amber-500" />
                Remarks / Notes
              </h3>
              <div className="py-3 px-4 rounded-xl bg-slate-50/70 border border-slate-100/80">
                <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
                  {contact.remark || contact.remarks || contact.notes || contact.note || "-"}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
