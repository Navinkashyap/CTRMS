import { useEffect, useState, useRef, useMemo } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import {
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  UploadCloud,
  FileText,
  X,
  CircleAlert,
  LoaderCircle,
} from "lucide-react";
import {
  createClient,
  getClient,
  updateClient,
  getNextClientCode,
  getDomains,
  getMemberships,
  getCurrencies,
  getCountries,
  getStates,
  getCities,
} from "../lib/salesApi";
import { getCurrentUser } from "../../lib/authApi";
import { countryCodes } from "../../lib/countryCodes";
import TypeSelectionDropdown from "../../components/TypeSelectionDropdown";
import {
  getDefaultMasterLocation,
  getDefaultZip,
} from "../../lib/locationData";
import { useCascadingLocation } from "../lib/useCascadingLocation";

// Fallbacks for when the Membership / Type / Currency masters are empty.
const DEFAULT_MEMBERSHIPS = [
  "CITLOB",
  "EUATC",
  "Gala",
  "Translators Cafe",
  "ATA",
  "Proz",
];

const DEFAULT_DOMAINS = [
  "Gaming Company",
  "IT & Software",
  "Legal & Financial",
  "Healthcare & Pharma",
  "E-Commerce & Retail",
  "Media & Entertainment",
  "Automotive & Engineering",
];

const DEFAULT_CURRENCIES = ["USD", "EUR", "GBP", "INR"];

const isActive = (item) => item?.status !== "Inactive";
const sameText = (a, b) => (a || "").trim().toLowerCase() === (b || "").trim().toLowerCase();
const uniqueSorted = (list) =>
  [...new Set(list.filter(Boolean))].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
// Keeps a saved value selectable even after it was removed from the master.
const withCurrent = (options, current) =>
  current && !options.some((o) => sameText(o, current)) ? [current, ...options] : options;

const emptyClient = {
  name: "",
  membershipCode: "",
  domain: "",
  status: "Client",
  registrationDate: new Date().toISOString().split("T")[0],
  createdBy: "",
  membership: [],
  email: "",
  countryCode: "+91",
  phone: "",
  website: "",
  portal: "",
  portalPassword: "",
  address: "",
  country: "",
  state: "",
  city: "",
  zip: "",
  currency: "USD",
  gstIn: "",
  vat: "",
  billingEmail: "",
  billingNotes: "",
  notes: "",
  documents: [],
};

const statusBadgeClass = (status) => {
  if (["Active", "Client"].includes(status)) {
    return "text-emerald-700 bg-emerald-50 border border-emerald-200";
  }
  if (["Onboarding", "Prospect Warm"].includes(status)) {
    return "text-amber-700 bg-amber-50 border border-amber-200";
  }
  if (status === "Prospect Cold") {
    return "text-blue-700 bg-blue-50 border border-blue-200";
  }
  return "text-slate-600 bg-slate-100 border border-slate-200";
};

const inputClass =
  "w-full px-3 py-2 bg-white border border-slate-200/90 rounded-xl text-sm font-semibold text-slate-800 placeholder:text-slate-400 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all shadow-2xs";

const Field = ({ label, required, children, className = "" }) => (
  <div className={className}>
    <label className="block text-xs font-medium text-slate-500 mb-1">
      {label}
      {required && <span className="text-rose-500 ml-0.5">*</span>}
    </label>
    {children}
  </div>
);

const SelectField = ({ value, onChange, required, disabled, children, className = "" }) => (
  <div className="relative">
    <select
      value={value}
      onChange={onChange}
      required={required}
      disabled={disabled}
      className={`${inputClass} appearance-none pr-9 cursor-pointer disabled:bg-slate-100/80 disabled:cursor-not-allowed ${className}`}
    >
      {children}
    </select>
    <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400 flex items-center">
      <ChevronDown className="w-4 h-4" />
    </div>
  </div>
);

// Type-search Country Code with ONLY numeric code shown
const NumericCountryCodeSearch = ({ value, onChange }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [typed, setTyped] = useState(value || "+91");
  const wrapperRef = useRef(null);

  useEffect(() => {
    setTyped(value || "+91");
  }, [value]);

  // Filter numeric codes and country labels by what user types
  const filtered = useMemo(() => {
    const q = typed.replace(/\+/g, "").trim().toLowerCase();
    if (!q) return countryCodes.slice(0, 40);
    return countryCodes.filter(
      (c) =>
        c.code.replace(/\+/g, "").includes(q) ||
        c.label.toLowerCase().includes(q)
    );
  }, [typed]);

  useEffect(() => {
    const handleOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setIsOpen(false);
        setTyped(value || "+91");
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [value]);

  const handleSelect = (code) => {
    onChange(code);
    setTyped(code);
    setIsOpen(false);
  };

  const handleInputChange = (e) => {
    let inputVal = e.target.value.trim();
    // Keep numeric code format with leading +
    if (!inputVal.startsWith("+") && inputVal.length > 0) {
      inputVal = "+" + inputVal.replace(/\D/g, "");
    } else {
      inputVal = "+" + inputVal.slice(1).replace(/\D/g, "");
    }
    setTyped(inputVal);
    onChange(inputVal);
    setIsOpen(true);
  };

  return (
    <div className="relative w-24 shrink-0" ref={wrapperRef}>
      <div className="relative flex items-center">
        <input
          type="text"
          value={typed}
          onChange={handleInputChange}
          onFocus={() => setIsOpen(true)}
          placeholder="+91"
          className="w-full h-[38px] px-2.5 pr-6 bg-white border border-slate-200/90 rounded-xl text-sm font-semibold text-slate-800 text-center focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all shadow-2xs"
        />
        <ChevronDown
          onClick={() => setIsOpen((prev) => !prev)}
          className={`w-3.5 h-3.5 text-slate-400 absolute right-2 pointer-events-auto cursor-pointer transition-transform ${isOpen ? "rotate-180" : ""}`}
        />
      </div>

      {isOpen && (
        <div className="absolute left-0 top-full mt-1.5 w-44 bg-white rounded-xl shadow-2xl border border-slate-100 z-50 overflow-hidden max-h-56 overflow-y-auto p-1 text-xs animate-in fade-in zoom-in-95 duration-100">
          {filtered.length > 0 ? (
            filtered.map((c) => (
              <button
                key={`${c.code}-${c.label}`}
                type="button"
                onClick={() => handleSelect(c.code)}
                className={`w-full px-2.5 py-1.5 rounded-lg text-left flex items-center justify-between transition-colors ${
                  c.code === value ? "bg-indigo-50 text-indigo-700 font-bold" : "hover:bg-slate-50 text-slate-700"
                }`}
              >
                <span className="font-mono font-bold">{c.code}</span>
                <span className="text-slate-400 font-medium">({c.label})</span>
              </button>
            ))
          ) : (
            <p className="p-2.5 text-center text-slate-400 text-xs">No matching code</p>
          )}
        </div>
      )}
    </div>
  );
};

const ALLOWED_DOC_EXTENSIONS = [".pdf", ".doc", ".docx", ".xls", ".xlsx", ".csv", ".ppt", ".pptx", ".txt", ".zip", ".jpg", ".jpeg", ".png"];
const MAX_DOC_SIZE_MB = 10;

const ClientForm = () => {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const location = useLocation();
  const returnTo = location.state?.returnTo;

  const [form, setForm] = useState(() => ({
    ...emptyClient,
    createdBy: getCurrentUser()?.name || getCurrentUser()?.email || "",
  }));
  const [loading, setLoading] = useState(isEdit);
  const [loadingCode, setLoadingCode] = useState(!isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [uploadedFiles, setUploadedFiles] = useState([]);
  const [existingDocuments, setExistingDocuments] = useState([]);
  const [documentDescription, setDocumentDescription] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [isNoteOpen, setIsNoteOpen] = useState(true);
  const [showPortalPassword, setShowPortalPassword] = useState(false);
  const [emailUnlocked, setEmailUnlocked] = useState(false);
  const [portalPasswordUnlocked, setPortalPasswordUnlocked] = useState(false);
  const fileInputRef = useRef(null);

  const [masters, setMasters] = useState({
    domains: [],
    memberships: [],
    currencies: [],
    countries: [],
    states: [],
    cities: [],
  });

  useEffect(() => {
    Promise.all([
      getDomains().catch(() => []),
      getMemberships().catch(() => []),
      getCurrencies().catch(() => []),
      getCountries().catch(() => []),
      getStates().catch(() => []),
      getCities().catch(() => []),
    ]).then(([domains, memberships, currencies, countries, states, cities]) => {
      const loaded = {
        domains: uniqueSorted(domains.filter(isActive).map((t) => t.type)),
        memberships: uniqueSorted(memberships.filter(isActive).map((m) => m.name)),
        currencies: uniqueSorted(currencies.filter(isActive).map((c) => c.name)),
        countries: countries.filter(isActive),
        states: states.filter(isActive),
        cities: cities.filter(isActive),
      };
      setMasters(loaded);

      if (!isEdit) {
        const domainList = loaded.domains.length ? loaded.domains : DEFAULT_DOMAINS;
        const defaultLoc = getDefaultMasterLocation({
          countries: loaded.countries,
          states: loaded.states,
          cities: loaded.cities,
        });
        setForm((prev) => ({
          ...prev,
          domain: prev.domain || domainList.find((d) => d === "Gaming Company") || domainList[0] || "",
          ...(prev.country ? {} : { ...defaultLoc, currency: prev.currency || "USD" }),
        }));
      }
    });

    if (!isEdit) {
      getNextClientCode()
        .then((membershipCode) => setForm((prev) => ({ ...prev, membershipCode })))
        .catch(() => {})
        .finally(() => setLoadingCode(false));
    }
  }, [isEdit]);

  useEffect(() => {
    if (!isEdit) return;
    getClient(id)
      .then((client) => {
        let phone = client.phone || "";
        let countryCode = "+91";
        const matched = countryCodes.find((c) => phone.startsWith(c.code + " ") || phone.startsWith(c.code));
        if (matched) {
          countryCode = matched.code;
          phone = phone.replace(matched.code, "").trim();
        }
        const country = (client.country || "").trim();
        const state = (client.state || "").trim();
        const city = (client.city || "").trim();
        const zip = (client.zip || client.zipCode || "").trim() || getDefaultZip(city, country, state);
        setForm({
          ...emptyClient,
          ...client,
          country,
          state,
          city,
          zip,
          currency: client.currency || "USD",
          countryCode,
          phone: phone.replace(/\D/g, ""),
          registrationDate: client.registrationDate
            ? new Date(client.registrationDate).toISOString().split("T")[0]
            : emptyClient.registrationDate,
          membership: Array.isArray(client.membership) ? client.membership : [],
        });
        setExistingDocuments(Array.isArray(client.documents) ? client.documents : []);
      })
      .catch((err) => setError(err.response?.data?.message || "Failed to load client"))
      .finally(() => setLoading(false));
  }, [id, isEdit]);

  const handleChange = (e) => setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  const updateField = (field, val) => setForm((prev) => ({ ...prev, [field]: val }));

  const domainOptions = withCurrent(masters.domains.length ? masters.domains : DEFAULT_DOMAINS, form.domain);
  const currencyOptions = withCurrent(
    masters.currencies.length ? masters.currencies : DEFAULT_CURRENCIES,
    form.currency
  );
  const membershipOptions = uniqueSorted([
    ...(masters.memberships.length ? masters.memberships : DEFAULT_MEMBERSHIPS),
    ...form.membership,
  ]);

  const {
    countryOptions,
    availableStates,
    availableCities,
    availableZips,
    loadingZips,
    handleCountryChange,
    handleStateChange,
    handleCityChange,
    handleZipChange,
  } = useCascadingLocation({ form, setForm, masters, syncCurrency: true });

  // Drag and drop documents
  const handleFilesAdded = (files) => {
    const valid = Array.from(files).filter((file) => {
      const ext = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
      if (!ALLOWED_DOC_EXTENSIONS.includes(ext)) {
        alert(`Unsupported file type "${ext}". Supported: ${ALLOWED_DOC_EXTENSIONS.join(", ")}`);
        return false;
      }
      if (file.size > MAX_DOC_SIZE_MB * 1024 * 1024) {
        alert(`"${file.name}" is larger than ${MAX_DOC_SIZE_MB} MB.`);
        return false;
      }
      return true;
    });

    if (valid.length > 0) {
      const initialDescription = documentDescription.trim();
      const newDocs = valid.map((file) => ({
        file,
        name: file.name.replace(/\.[^.]+$/, ""),
        description: initialDescription,
        size: (file.size / (1024 * 1024)).toFixed(2) + " MB",
      }));
      setUploadedFiles((prev) => [...prev, ...newDocs]);
      if (initialDescription) {
        setDocumentDescription("");
      }
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFilesAdded(e.dataTransfer.files);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const removeUploadedFile = (index) => {
    setUploadedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const removeExistingDocument = (index) => {
    setExistingDocuments((prev) => prev.filter((_, i) => i !== index));
  };

  const getFileUrl = (url) => {
    if (!url) return "";
    const apiBase = import.meta.env.VITE_API_BASE_URL || "http://localhost:5001/api";
    if (/^https?:\/\//i.test(url)) {
      return `${apiBase}/files/view?url=${encodeURIComponent(url)}`;
    }
    const normalizedPath = url.startsWith("/") ? url : `/${url}`;
    return `${apiBase.replace(/\/api\/?$/, "")}${normalizedPath}`;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const trim = (value) => String(value ?? "").trim();
      // Client code and Created By are set by the server.
      const fields = {
        name: trim(form.name),
        domain: form.domain,
        status: form.status,
        registrationDate: form.registrationDate,
        email: trim(form.email),
        phone: form.phone ? `${form.countryCode} ${form.phone}`.trim() : "",
        website: trim(form.website),
        portal: trim(form.portal),
        portalPassword: trim(form.portalPassword),
        address: trim(form.address),
        country: trim(form.country),
        state: trim(form.state),
        city: trim(form.city),
        zip: trim(form.zip),
        currency: form.currency,
        gstIn: trim(form.gstIn),
        vat: trim(form.vat),
        billingEmail: trim(form.billingEmail),
        billingNotes: trim(form.billingNotes),
        notes: form.notes,
      };

      const payload = new FormData();
      Object.entries(fields).forEach(([key, value]) => payload.append(key, value ?? ""));
      payload.append("membership", JSON.stringify(form.membership));
      const fallbackDescription = documentDescription.trim();
      if (isEdit) payload.append("existingDocuments", JSON.stringify(existingDocuments));
      payload.append("documentNames", JSON.stringify(uploadedFiles.map((d) => d.name.trim())));
      payload.append(
        "documentDescriptions",
        JSON.stringify(uploadedFiles.map((d) => (d.description || "").trim() || fallbackDescription))
      );
      uploadedFiles.forEach((d) => payload.append("documents", d.file));

      if (isEdit) {
        await updateClient(id, payload);
        if (returnTo) {
          navigate(returnTo, { state: { restoreProjectDraft: true } });
        } else {
          navigate("/sales/clients");
        }
      } else {
        const created = await createClient(payload);
        if (returnTo) {
          navigate(returnTo, {
            state: {
              restoreProjectDraft: true,
              createdClient: created,
              createdClientId: created?._id,
            },
          });
        } else {
          navigate("/sales/clients");
        }
      }
    } catch (err) {
      const apiErrors = err.response?.data?.errors;
      setError(
        Array.isArray(apiErrors) && apiErrors.length
          ? apiErrors.join(", ")
          : err.response?.data?.message || "Failed to save client"
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
      document.querySelector("main")?.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () =>
    navigate(
      returnTo || "/sales/clients",
      returnTo ? { state: { restoreProjectDraft: true } } : undefined
    );

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <LoaderCircle className="w-12 h-12 text-indigo-500 animate-spin" />
        <p className="text-slate-500 font-medium animate-pulse">Loading client profile...</p>
      </div>
    );
  }

  const totalDocumentsCount = existingDocuments.length + uploadedFiles.length;

  return (
    <div className="font-sans text-slate-900 pb-6 animate-in fade-in duration-500">
      <div className="max-w-[1400px] mx-auto">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          {/* Card Header (matching AddClient) */}
          <div className="px-6 py-5 border-b border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2.5 flex-wrap">
                {form.name.trim() || (isEdit ? "Edit Client" : "Add New Client")}
                {isEdit && form.status && (
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider ${statusBadgeClass(form.status)}`}>
                    {form.status}
                  </span>
                )}
              </h1>
              <p className="text-sm font-medium text-slate-500 mt-0.5">
                Client Profile &amp; Details
              </p>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleCancel}
                aria-label="Cancel"
                title="Cancel"
                className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2.5 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xl text-sm font-semibold transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
                <span className="hidden sm:inline">Cancel</span>
              </button>
              <button
                type="submit"
                form="client-form"
                disabled={saving}
                aria-label={saving ? "Saving..." : isEdit ? "Save Changes" : "Create Client"}
                title={saving ? "Saving..." : isEdit ? "Save Changes" : "Create Client"}
                className="inline-flex items-center gap-1.5 px-3 sm:px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold shadow-sm shadow-indigo-500/20 transition-all active:scale-95 disabled:opacity-60 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span className="hidden sm:inline">{saving ? "Saving..." : isEdit ? "Save Changes" : "Create Client"}</span>
              </button>
            </div>
          </div>

          <form id="client-form" autoComplete="off" onSubmit={handleSubmit} className="p-6">
            {error && (
              <div className="mb-6 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
                <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left Column (matching AddClient) */}
              <div className="lg:col-span-7 divide-y divide-slate-200/80">
                {/* Primary Information */}
                <div className="pb-5">
                  <h3 className="text-sm font-bold text-slate-900 mb-3">
                    Primary Information
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3.5">
                    <Field label="Company Name" required>
                      <input
                        name="name"
                        type="text"
                        required
                        className={inputClass}
                        placeholder="Company Name"
                        value={form.name}
                        onChange={handleChange}
                      />
                    </Field>

                    <Field label="Client Code">
                      <input
                        name="membershipCode"
                        type="text"
                        readOnly
                        title={isEdit ? "" : "Final code is assigned when the client is saved"}
                        className={`${inputClass} bg-slate-50 text-slate-500 cursor-not-allowed`}
                        value={loadingCode ? "Loading..." : form.membershipCode || "Assigned on save"}
                      />
                    </Field>

                    <Field label="Domain">
                      <SelectField
                        value={form.domain}
                        onChange={(e) => updateField("domain", e.target.value)}
                      >
                        <option value="">Select domain</option>
                        {domainOptions.map((dom) => (
                          <option key={dom} value={dom}>
                            {dom}
                          </option>
                        ))}
                      </SelectField>
                    </Field>

                    <Field label="Status" required>
                      <SelectField
                        value={form.status}
                        onChange={(e) => updateField("status", e.target.value)}
                        required
                      >
                        <option value="Client">Client</option>
                        <option value="Active">Active</option>
                        <option value="Inactive">Inactive</option>
                        <option value="Onboarding">Onboarding</option>
                        <option value="Prospect Warm">Prospect Warm</option>
                        <option value="Prospect Cold">Prospect Cold</option>
                      </SelectField>
                    </Field>

                    <Field label="Registration Date">
                      <input
                        name="registrationDate"
                        type="date"
                        className={inputClass}
                        value={form.registrationDate}
                        onChange={handleChange}
                      />
                    </Field>

                    <Field label="Created By">
                      <input
                        name="createdBy"
                        type="text"
                        readOnly
                        className={`${inputClass} bg-slate-50 text-slate-500 cursor-not-allowed`}
                        value={form.createdBy}
                      />
                    </Field>

                    <Field label="Membership" className="sm:col-span-2">
                      <div className="flex flex-wrap items-center gap-2.5 px-3 py-2 bg-white border border-slate-200/90 rounded-xl min-h-[40px]">
                        {membershipOptions.map((mName) => {
                          const isChecked = form.membership.includes(mName);
                          return (
                            <label key={mName} className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                              <input
                                type="checkbox"
                                className="w-3.5 h-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500/20 cursor-pointer"
                                checked={isChecked}
                                onChange={(e) => {
                                  const checked = e.target.checked;
                                  setForm((prev) => ({
                                    ...prev,
                                    membership: checked
                                      ? [...prev.membership, mName]
                                      : prev.membership.filter((n) => n !== mName),
                                  }));
                                }}
                              />
                              <span
                                className={`px-2 py-0.5 rounded text-xs font-semibold tracking-wide transition-all ${
                                  isChecked
                                    ? "bg-indigo-600 text-white shadow-2xs"
                                    : "bg-indigo-50 text-indigo-700 border border-indigo-100 hover:bg-indigo-100/70"
                                }`}
                              >
                                {mName}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </Field>
                  </div>
                </div>

                {/* Contact Information */}
                <div className="py-5">
                  <h3 className="text-sm font-bold text-slate-900 mb-3">
                    Contact Information
                  </h3>
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <Field label="Email Address">
                        <input
                          name="clientEmail"
                          type="email"
                          autoComplete="off"
                          readOnly={!emailUnlocked}
                          onFocus={() => setEmailUnlocked(true)}
                          onMouseDown={() => setEmailUnlocked(true)}
                          className={inputClass}
                          placeholder="Email Address"
                          value={form.email}
                          onChange={(e) => updateField("email", e.target.value)}
                        />
                      </Field>

                      <Field label="Website">
                        <input
                          name="website"
                          type="text"
                          className={inputClass}
                          placeholder="https://..."
                          value={form.website}
                          onChange={handleChange}
                        />
                      </Field>
                    </div>

                    <Field label="Phone Number">
                      <div className="flex items-center gap-2 w-full">
                        <NumericCountryCodeSearch
                          value={form.countryCode}
                          onChange={(val) => updateField("countryCode", val)}
                        />
                        <input
                          name="phone"
                          type="tel"
                          inputMode="numeric"
                          maxLength={15}
                          className={`flex-1 min-w-0 ${inputClass}`}
                          placeholder="Phone Number"
                          value={form.phone}
                          onChange={(e) => updateField("phone", e.target.value.replace(/\D/g, ""))}
                        />
                      </div>
                    </Field>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <Field label="Portal">
                        <input
                          name="clientPortal"
                          type="text"
                          autoComplete="off"
                          className={inputClass}
                          placeholder="Portal URL or login"
                          value={form.portal || ""}
                          onChange={(e) => updateField("portal", e.target.value)}
                        />
                      </Field>

                      <Field label="Portal Password">
                        <div className="relative">
                          <input
                            name="clientPortalPassword"
                            type={showPortalPassword ? "text" : "password"}
                            autoComplete="new-password"
                            readOnly={!portalPasswordUnlocked}
                            onFocus={() => setPortalPasswordUnlocked(true)}
                            onMouseDown={() => setPortalPasswordUnlocked(true)}
                            className={`${inputClass} pr-10`}
                            placeholder="Portal password"
                            value={form.portalPassword || ""}
                            onChange={(e) => updateField("portalPassword", e.target.value)}
                          />
                          <button
                            type="button"
                            onClick={() => setShowPortalPassword((prev) => !prev)}
                            aria-label={showPortalPassword ? "Hide portal password" : "Show portal password"}
                            title={showPortalPassword ? "Hide password" : "Show password"}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                          >
                            {showPortalPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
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
                    <Field label="Full Address">
                      <textarea
                        name="address"
                        rows={1}
                        className={`${inputClass} min-h-[38px] resize-y`}
                        placeholder="Full Address"
                        value={form.address}
                        onChange={handleChange}
                      />
                    </Field>

                    <Field label="Country" className="sm:border-l sm:border-slate-200/80 sm:pl-4">
                      <SelectField value={form.country} onChange={handleCountryChange}>
                        <option value="" disabled>Select Country</option>
                        {countryOptions.map((name) => (
                          <option key={name} value={name}>
                            {name}
                          </option>
                        ))}
                      </SelectField>
                    </Field>

                    <Field label="State" className="sm:border-l sm:border-slate-200/80 sm:pl-4">
                      {availableStates.length > 0 ? (
                        <SelectField value={form.state} onChange={handleStateChange}>
                          <option value="" disabled>Select State</option>
                          {availableStates.map((name) => (
                            <option key={name} value={name}>
                              {name}
                            </option>
                          ))}
                        </SelectField>
                      ) : (
                        <input
                          name="state"
                          type="text"
                          className={inputClass}
                          placeholder="State"
                          value={form.state}
                          onChange={handleChange}
                        />
                      )}
                    </Field>

                    <Field label="City">
                      {availableCities.length > 0 ? (
                        <SelectField value={form.city} onChange={handleCityChange}>
                          <option value="" disabled>Select City</option>
                          {availableCities.map((cityName) => (
                            <option key={cityName} value={cityName}>
                              {cityName}
                            </option>
                          ))}
                        </SelectField>
                      ) : (
                        <input
                          name="city"
                          type="text"
                          className={inputClass}
                          placeholder="City"
                          value={form.city}
                          onChange={handleChange}
                        />
                      )}
                    </Field>

                    <Field label="ZIP Code" className="sm:border-l sm:border-slate-200/80 sm:pl-4">
                      <TypeSelectionDropdown
                        value={form.zip || ""}
                        onChange={handleZipChange}
                        options={availableZips}
                        placeholder={loadingZips ? "Loading ZIP codes..." : "Type or select ZIP code"}
                        inputClassName={inputClass}
                      />
                    </Field>
                  </div>
                </div>

                {/* Financial Information */}
                <div className="pt-5">
                  <h3 className="text-sm font-bold text-slate-900 mb-3">
                    Financial Information
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <Field label="Preferred Currency">
                      <SelectField
                        value={form.currency}
                        onChange={(e) => updateField("currency", e.target.value)}
                      >
                        {currencyOptions.map((code) => (
                          <option key={code} value={code}>
                            {code === "INR" ? "INR (Rs.)" : code}
                          </option>
                        ))}
                      </SelectField>
                    </Field>

                    <Field label="GSTIN" className="sm:border-l sm:border-slate-200/80 sm:pl-4">
                      <input
                        name="gstIn"
                        type="text"
                        className={inputClass}
                        placeholder="GST Number"
                        value={form.gstIn}
                        onChange={handleChange}
                      />
                    </Field>

                    <Field label="VAT Number" className="sm:border-l sm:border-slate-200/80 sm:pl-4">
                      <input
                        name="vat"
                        type="text"
                        className={inputClass}
                        placeholder="VAT Number"
                        value={form.vat}
                        onChange={handleChange}
                      />
                    </Field>

                    <Field label="Bill to: Email" className="sm:col-span-3">
                      <input
                        name="billingEmail"
                        type="email"
                        multiple
                        className={inputClass}
                        placeholder="Invoices go to this email (blank = client email)"
                        value={form.billingEmail}
                        onChange={handleChange}
                      />
                    </Field>

                    <Field label="Billing Note" className="sm:col-span-3">
                      <textarea
                        name="billingNotes"
                        rows={5}
                        className={`${inputClass} resize-y`}
                        placeholder="Internal billing instructions, not printed on the invoice"
                        value={form.billingNotes}
                        onChange={handleChange}
                      />
                    </Field>
                  </div>
                </div>
              </div>

              {/* Right Column (matching AddClient) */}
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
                    <div className="p-3 rounded-xl bg-slate-50/80 border border-slate-200/60">
                      <textarea
                        name="notes"
                        rows={4}
                        className={`${inputClass} min-h-[100px] resize-y`}
                        placeholder="Enter any notes or comments about this client..."
                        value={form.notes}
                        onChange={handleChange}
                      />
                    </div>
                  )}
                </div>

                {/* Uploaded Documents */}
                <div>
                  <h3 className="text-sm font-bold text-slate-900 mb-2 flex items-center gap-2">
                    Uploaded Documents
                    {totalDocumentsCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-600 text-xs font-bold">
                        {totalDocumentsCount}
                      </span>
                    )}
                  </h3>

                  <div className="space-y-3">
                    <Field label="Document Description">
                      <input
                        type="text"
                        value={documentDescription}
                        onChange={(e) => setDocumentDescription(e.target.value)}
                        className={inputClass}
                        placeholder="Add a description for uploaded document(s) (optional)"
                      />
                    </Field>

                    {/* Drag & Drop Zone */}
                    <div
                      onDragOver={handleDragOver}
                      onDragLeave={handleDragLeave}
                      onDrop={handleDrop}
                      onClick={() => fileInputRef.current?.click()}
                      className={`relative flex flex-col items-center justify-center p-5 rounded-xl border-2 border-dashed transition-all cursor-pointer ${
                        isDragging
                          ? "border-indigo-500 bg-indigo-50/70 scale-[1.005]"
                          : "border-slate-200 bg-slate-50/50 hover:bg-slate-50/80 hover:border-indigo-300"
                      }`}
                    >
                      <input
                        ref={fileInputRef}
                        type="file"
                        multiple
                        accept={ALLOWED_DOC_EXTENSIONS.join(",")}
                        className="hidden"
                        onChange={(e) => {
                          if (e.target.files) handleFilesAdded(e.target.files);
                          e.target.value = "";
                        }}
                      />
                      <div className="w-9 h-9 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600 mb-2">
                        <UploadCloud className="w-5 h-5" />
                      </div>
                      <p className="text-xs sm:text-sm font-bold text-slate-800 text-center mb-0.5">
                        {isDragging ? "Drop your files here to attach" : "Drag & drop client documents here, or click to browse"}
                      </p>
                      <p className="text-[11px] text-slate-400 text-center max-w-sm mb-2">
                        PDF, DOCX, XLSX, CSV, JPG, PNG up to 10 MB per file
                      </p>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          fileInputRef.current?.click();
                        }}
                        className="px-3.5 py-1.5 text-xs font-bold text-indigo-600 bg-white border border-slate-200 rounded-xl hover:bg-indigo-50 hover:border-indigo-200 transition-all shadow-2xs cursor-pointer"
                      >
                        Browse Files
                      </button>
                    </div>

                    {/* Documents already saved on this client (edit mode) */}
                    {existingDocuments.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-slate-500">
                          Saved Documents ({existingDocuments.length})
                        </p>
                        <div className="space-y-2">
                          {existingDocuments.map((doc, idx) => (
                            <div
                              key={`${doc.url}-${idx}`}
                              className="flex flex-col gap-2 p-3 rounded-xl bg-slate-50/80 hover:bg-white border border-slate-200/60 hover:border-indigo-200 transition-all"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <a
                                  href={getFileUrl(doc.url)}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="flex items-center gap-2.5 overflow-hidden flex-1 min-w-0 group"
                                >
                                  <div className="w-8 h-8 rounded-lg bg-indigo-50 group-hover:bg-indigo-100 text-indigo-500 flex items-center justify-center shrink-0 transition-colors">
                                    <FileText className="w-4 h-4" />
                                  </div>
                                  <div className="overflow-hidden min-w-0">
                                    <p className="font-semibold text-slate-800 text-xs sm:text-sm truncate group-hover:text-indigo-600">
                                      {doc.name}
                                    </p>
                                    <p className="text-xs font-semibold text-indigo-600">
                                      Click to view
                                    </p>
                                  </div>
                                </a>
                                <button
                                  type="button"
                                  onClick={() => removeExistingDocument(idx)}
                                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors shrink-0 cursor-pointer"
                                  title="Remove document"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </div>
                              <input
                                type="text"
                                value={doc.description || ""}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setExistingDocuments((prev) =>
                                    prev.map((item, i) => (i === idx ? { ...item, description: val } : item))
                                  );
                                }}
                                className="w-full px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200/80 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 placeholder:text-slate-400"
                                placeholder="Document description (optional)"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* List of uploaded/dragged files */}
                    {uploadedFiles.length > 0 ? (
                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-slate-500">
                          Attached Files ({uploadedFiles.length})
                        </p>
                        <div className="space-y-2">
                          {uploadedFiles.map((doc, idx) => (
                            <div
                              key={idx}
                              className="flex flex-col gap-2 p-3 rounded-xl bg-slate-50/80 hover:bg-white border border-slate-200/60 hover:border-indigo-200 transition-all"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2.5 overflow-hidden flex-1 min-w-0">
                                  <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-500 flex items-center justify-center shrink-0">
                                    <FileText className="w-4 h-4" />
                                  </div>
                                  <div className="overflow-hidden flex-1 min-w-0">
                                    <input
                                      type="text"
                                      value={doc.name}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setUploadedFiles((prev) =>
                                          prev.map((item, i) => (i === idx ? { ...item, name: val } : item))
                                        );
                                      }}
                                      className="w-full text-xs sm:text-sm font-semibold text-slate-800 bg-transparent border-none p-0 focus:outline-none focus:ring-0 truncate"
                                      placeholder="Document name"
                                    />
                                    <p className="text-[10px] text-slate-400 font-medium">{doc.size}</p>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => removeUploadedFile(idx)}
                                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors shrink-0 cursor-pointer"
                                  title="Remove file"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </div>
                              <input
                                type="text"
                                value={doc.description || ""}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setUploadedFiles((prev) =>
                                    prev.map((item, i) => (i === idx ? { ...item, description: val } : item))
                                  );
                                }}
                                className="w-full px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200/80 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 placeholder:text-slate-400"
                                placeholder="Document description (optional)"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : existingDocuments.length === 0 && (
                      <div className="py-3.5 px-4 text-center bg-slate-50/80 rounded-xl border border-slate-200/60">
                        <p className="text-xs font-medium text-slate-400 italic">
                          No documents uploaded for this client yet.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default ClientForm;
