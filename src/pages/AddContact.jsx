import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Check,
  ChevronDown,
  CircleAlert,
  CircleCheckBig,
  X,
} from 'lucide-react';
import { getDepartments } from '../lib/departmentApi';
import { getDesignations } from '../lib/designationApi';
import { createContact, updateContact } from '../lib/contactApi';
import { getClients } from '../lib/clientApi';
import { getCountries } from '../lib/countryApi';
import { getStates } from '../lib/stateApi';
import { getCities } from '../lib/cityApi';
import { countryCodes } from '../lib/countryCodes';
import TypeSelectionDropdown from '../components/TypeSelectionDropdown';
import { resolveDepartmentForDesignation } from '../lib/designationUtils';
import {
  getDefaultZip,
  getMasterCountryNames,
  getZipsForCity,
  resolveLocationFromMasters,
} from '../lib/locationData';

const isActive = (item) => item?.status !== 'Inactive';
const sameText = (a, b) => (a || '').trim().toLowerCase() === (b || '').trim().toLowerCase();
const withCurrent = (options, current) =>
  current && !options.some((o) => sameText(o, current)) ? [current, ...options] : options;

const uniqueActiveNames = (items = []) => {
  const seen = new Set();
  const result = [];
  for (const item of items) {
    if (!isActive(item)) continue;
    const name = String(item?.name || '').trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(name);
  }
  return result.sort((a, b) => a.localeCompare(b));
};

const byNameAsc = (a, b) => (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' });

const emptyContact = {
  salutation: 'Mr.',
  firstName: '',
  lastName: '',
  phone: '',
  email: '',
  company: '',
  clientId: '',
  clientCode: '',
  designation: '',
  status: 'Active',
  dob: '',
  department: '',
  countryCode: '+91',
  isWhatsapp: false,
  remark: '',
  address: '',
  country: '',
  state: '',
  city: '',
  zip: '',
};

const inputClass =
  'w-full px-3 py-2 bg-white border border-slate-200/90 rounded-xl text-sm font-semibold text-slate-800 placeholder:text-slate-400 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all shadow-2xs';

const InlineInputField = ({ label, required, children, className = '' }) => (
  <div className={`flex flex-col sm:flex-row items-stretch sm:items-center gap-1.5 sm:gap-4 px-4 sm:px-6 py-3.5 ${className}`}>
    <label className="w-full sm:w-36 md:w-40 shrink-0 text-xs sm:text-sm font-medium text-slate-500">
      {label}
      {required && <span className="text-rose-500 ml-0.5">*</span>}
    </label>
    <div className="min-w-0 flex-1">{children}</div>
  </div>
);

const StackedInputField = ({ label, required, children }) => (
  <div className="px-5 py-3.5 md:border-l md:border-slate-200/80">
    <label className="block text-xs font-medium text-slate-500 mb-1.5">
      {label}
      {required && <span className="text-rose-500 ml-0.5">*</span>}
    </label>
    {children}
  </div>
);

const SelectField = ({ value, onChange, required, disabled, children, className = '' }) => (
  <div className="relative">
    <select
      value={value}
      onChange={onChange}
      required={required}
      disabled={disabled}
      className={`${inputClass} appearance-none pr-9 cursor-pointer ${className}`}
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
  const [typed, setTyped] = useState(value || '+91');
  const wrapperRef = useRef(null);

  useEffect(() => {
    setTyped(value || '+91');
  }, [value]);

  const filtered = useMemo(() => {
    const q = typed.replace(/\+/g, '').trim().toLowerCase();
    if (!q) return countryCodes.slice(0, 40);
    return countryCodes.filter(
      (c) =>
        c.code.replace(/\+/g, '').includes(q) ||
        c.label.toLowerCase().includes(q)
    );
  }, [typed]);

  useEffect(() => {
    const handleOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setIsOpen(false);
        setTyped(value || '+91');
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [value]);

  const handleSelect = (code) => {
    onChange(code);
    setTyped(code);
    setIsOpen(false);
  };

  const handleInputChange = (e) => {
    let inputVal = e.target.value.trim();
    if (!inputVal.startsWith('+') && inputVal.length > 0) {
      inputVal = '+' + inputVal.replace(/\D/g, '');
    } else {
      inputVal = '+' + inputVal.slice(1).replace(/\D/g, '');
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
          className={`w-3.5 h-3.5 text-slate-400 absolute right-2 pointer-events-auto cursor-pointer transition-transform ${isOpen ? 'rotate-180' : ''}`}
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
                  c.code === value ? 'bg-indigo-50 text-indigo-700 font-bold' : 'hover:bg-slate-50 text-slate-700'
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

export default function AddContact() {
  const navigate = useNavigate();
  const location = useLocation();
  const editingContact = location.state?.contact;
  const returnTo = location.state?.returnTo;
  const prefillClientId = location.state?.clientId || '';
  const prefillClientName = location.state?.clientName || '';
  const isEditMode = Boolean(editingContact);

  const [formData, setFormData] = useState(emptyContact);
  const [departments, setDepartments] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [clients, setClients] = useState([]);
  const [locationMasters, setLocationMasters] = useState({
    countries: [],
    states: [],
    cities: [],
  });

  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [depsData, clientsData, desigsData, countriesData, statesData, citiesData] = await Promise.all([
          getDepartments().catch(() => []),
          getClients().catch(() => []),
          getDesignations().catch(() => []),
          getCountries().catch(() => []),
          getStates().catch(() => []),
          getCities().catch(() => []),
        ]);
        setDepartments(depsData || []);
        setClients(clientsData || []);
        setDesignations(desigsData || []);
        const activeMasters = {
          countries: (Array.isArray(countriesData) ? countriesData : []).filter(isActive),
          states: (Array.isArray(statesData) ? statesData : []).filter(isActive),
          cities: (Array.isArray(citiesData) ? citiesData : []).filter(isActive),
        };
        setLocationMasters(activeMasters);

        if (!isEditMode && (prefillClientId || prefillClientName) && clientsData?.length) {
          const matchedClient = clientsData.find(
            (c) => (prefillClientId && c._id === prefillClientId) || (prefillClientName && c.name === prefillClientName)
          );
          if (matchedClient) {
            const resolved = matchedClient.country
              ? resolveLocationFromMasters(
                  {
                    country: matchedClient.country,
                    state: matchedClient.state,
                    city: matchedClient.city,
                    zip: matchedClient.zip || matchedClient.zipCode,
                  },
                  activeMasters
                )
              : {
                  country: '',
                  state: matchedClient.state || '',
                  city: matchedClient.city || '',
                  zip: matchedClient.zip || matchedClient.zipCode || '',
                };

            setFormData((prev) => ({
              ...prev,
              company: matchedClient.name,
              clientId: matchedClient._id || '',
              clientCode: matchedClient.membershipCode || '',
              address: matchedClient.address || prev.address || '',
              country: resolved.country,
              state: resolved.state,
              city: resolved.city,
              zip: resolved.zip,
            }));
          }
        }
      } catch (err) {
        console.error('Failed to fetch data', err);
      }
    };
    fetchData();

    if (isEditMode && editingContact) {
      let phone = editingContact.phone || '';
      let countryCode = editingContact.countryCode || '+91';
      const matched = countryCodes.find((c) => phone.startsWith(c.code + ' ') || phone.startsWith(c.code));
      if (matched) {
        countryCode = matched.code;
        phone = phone.replace(matched.code, '').trim();
      }
      setFormData({
        ...emptyContact,
        ...editingContact,
        address: editingContact.address || editingContact.fullAddress || '',
        country: editingContact.country || '',
        state: editingContact.state || editingContact.region || '',
        city: editingContact.city || '',
        zip: editingContact.zip || editingContact.zipCode || '',
        countryCode,
        phone: phone.replace(/\D/g, ''),
      });
    }
  }, [editingContact, isEditMode, prefillClientId, prefillClientName]);

  const updateField = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const sortedClients = useMemo(() => [...clients].sort(byNameAsc), [clients]);

  const handleDesignationChange = (value) => {
    setFormData((prev) => {
      const pmDepartment = resolveDepartmentForDesignation(value, departments);
      if (!pmDepartment) {
        return { ...prev, designation: value };
      }
      return {
        ...prev,
        designation: value,
        department: pmDepartment,
      };
    });
  };

  const handleClientChange = (e) => {
    const selectedName = e.target.value;
    const client = clients.find((c) => c.name === selectedName);
    const resolved = client?.country
      ? resolveLocationFromMasters(
          {
            country: client.country,
            state: client.state,
            city: client.city,
            zip: client.zip || client.zipCode,
          },
          locationMasters
        )
      : {
          country: '',
          state: client?.state || '',
          city: client?.city || '',
          zip: client?.zip || client?.zipCode || '',
        };

    setFormData((prev) => ({
      ...prev,
      company: selectedName,
      clientId: client?._id || '',
      clientCode: client?.membershipCode || '',
      address: client?.address || prev.address || '',
      country: resolved.country,
      state: resolved.state,
      city: resolved.city,
      zip: resolved.zip,
    }));
  };

  // Country, State, City mapped directly from Admin masters (Country.jsx, State.jsx, City.jsx)
  const masterCountryNames = useMemo(
    () => getMasterCountryNames(locationMasters.countries),
    [locationMasters.countries]
  );

  const countryOptions = useMemo(
    () => withCurrent(masterCountryNames, formData.country),
    [masterCountryNames, formData.country]
  );

  const masterStateNames = useMemo(
    () => uniqueActiveNames(locationMasters.states),
    [locationMasters.states]
  );

  const stateOptions = useMemo(
    () => withCurrent(masterStateNames, formData.state),
    [masterStateNames, formData.state]
  );

  const masterCityNames = useMemo(
    () => uniqueActiveNames(locationMasters.cities),
    [locationMasters.cities]
  );

  const cityOptions = useMemo(
    () => withCurrent(masterCityNames, formData.city),
    [masterCityNames, formData.city]
  );

  const zipOptions = useMemo(
    () => getZipsForCity(formData.city, formData.country, formData.state),
    [formData.city, formData.country, formData.state]
  );

  const handleCountryChange = (val) => {
    const matched = masterCountryNames.find((name) => sameText(name, val));
    setFormData((prev) => ({
      ...prev,
      country: matched || val,
    }));
  };

  const handleStateChange = (val) => {
    const matched = masterStateNames.find((name) => sameText(name, val));
    setFormData((prev) => ({
      ...prev,
      state: matched || val,
    }));
  };

  const handleCityChange = (val) => {
    const matchedCity = masterCityNames.find((name) => sameText(name, val));
    if (matchedCity) {
      const zip = getDefaultZip(matchedCity, formData.country, formData.state);
      setFormData((prev) => ({
        ...prev,
        city: matchedCity,
        zip,
      }));
      return;
    }

    setFormData((prev) => ({
      ...prev,
      city: val,
      zip: '',
    }));
  };

  const handleZipChange = (val) => {
    updateField('zip', val);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setIsSaving(true);
      setErrorMessage('');
      setSuccessMessage('');

      const payload = {
        ...formData,
        phone: formData.phone ? `${formData.countryCode} ${formData.phone}`.trim() : '',
        fullAddress: formData.address,
        zipCode: formData.zip,
        region: formData.state,
      };

      let createdContact = null;
      if (isEditMode) {
        await updateContact(editingContact._id, payload);
        setSuccessMessage('Contact updated successfully!');
      } else {
        createdContact = await createContact(payload);
        setSuccessMessage('Contact added successfully!');
      }
      setTimeout(() => {
        if (returnTo) {
          navigate(returnTo, {
            state: {
              restoreProjectDraft: true,
              ...(createdContact ? { createdContact, createdContactId: createdContact._id } : {}),
            },
          });
        } else {
          navigate('/contacts');
        }
      }, 500);
    } catch (err) {
      console.error('Error saving contact:', err);
      setErrorMessage(err.response?.data?.message || 'Failed to save contact. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () =>
    navigate(returnTo || '/contacts', returnTo ? { state: { restoreProjectDraft: true } } : undefined);

  const displayName = [formData.firstName, formData.lastName].filter(Boolean).join(' ').trim();

  return (
    <div className="font-sans text-slate-900 min-h-screen bg-[#fafbfc] px-4 sm:px-6 pt-3 pb-10 animate-in fade-in duration-500">
      <div className="max-w-[1400px] mx-auto">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          {/* Card Header (matching ViewContact) */}
          <div className="px-6 py-5 border-b border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
                {displayName || (isEditMode ? 'Edit Contact' : 'Add Client Contact')}
              </h1>
              <p className="text-sm font-medium text-slate-500 mt-0.5">
                Professional Contact Profile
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
                form="admin-contact-form"
                disabled={isSaving}
                aria-label={isSaving ? 'Saving...' : isEditMode ? 'Save Changes' : 'Create Client Contact'}
                title={isSaving ? 'Saving...' : isEditMode ? 'Save Changes' : 'Create Client Contact'}
                className="inline-flex items-center gap-1.5 px-3 sm:px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold shadow-sm shadow-indigo-500/20 transition-all active:scale-95 disabled:opacity-60 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span className="hidden sm:inline">{isSaving ? 'Saving...' : isEditMode ? 'Save Changes' : 'Create Client Contact'}</span>
              </button>
            </div>
          </div>

          <form id="admin-contact-form" onSubmit={handleSubmit}>
            {(errorMessage || successMessage) && (
              <div className="px-6 pt-4 space-y-3">
                {errorMessage && (
                  <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
                    <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{errorMessage}</span>
                  </div>
                )}
                {successMessage && (
                  <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
                    <CircleCheckBig className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{successMessage}</span>
                  </div>
                )}
              </div>
            )}

            {/* Tabular Fields (matching ViewContact) */}
            <div className="divide-y divide-slate-200/80">
              {/* Row 1: First Name | Last Name */}
              <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 divide-slate-200/80">
                <InlineInputField label="First Name" required>
                  <div className="flex items-center gap-2">
                    <div className="w-20 shrink-0">
                      <SelectField
                        value={formData.salutation}
                        onChange={(e) => updateField('salutation', e.target.value)}
                      >
                        <option value="Mr.">Mr.</option>
                        <option value="Ms.">Ms.</option>
                        <option value="Mrs.">Mrs.</option>
                        <option value="Dr.">Dr.</option>
                      </SelectField>
                    </div>
                    <input
                      type="text"
                      required
                      className={inputClass}
                      placeholder="First name"
                      value={formData.firstName}
                      onChange={(e) => updateField('firstName', e.target.value)}
                    />
                  </div>
                </InlineInputField>

                <InlineInputField label="Last Name" required>
                  <input
                    type="text"
                    required
                    className={inputClass}
                    placeholder="Last name"
                    value={formData.lastName}
                    onChange={(e) => updateField('lastName', e.target.value)}
                  />
                </InlineInputField>
              </div>

              {/* Row 2: Date of Birth | Status */}
              <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 divide-slate-200/80">
                <InlineInputField label="Date of Birth">
                  <input
                    type="date"
                    className={inputClass}
                    value={formData.dob || ''}
                    onChange={(e) => updateField('dob', e.target.value)}
                  />
                </InlineInputField>

                <InlineInputField label="Status" required>
                  <SelectField
                    value={formData.status}
                    onChange={(e) => updateField('status', e.target.value)}
                    required
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </SelectField>
                </InlineInputField>
              </div>

              {/* Row 3: Company | Designation */}
              <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 divide-slate-200/80">
                <InlineInputField label="Company" required>
                  <SelectField
                    value={formData.company}
                    onChange={handleClientChange}
                    required
                  >
                    <option value="" disabled>Select client</option>
                    {sortedClients.map((client) => (
                      <option key={client._id} value={client.name}>
                        {client.name}
                      </option>
                    ))}
                  </SelectField>
                </InlineInputField>

                <InlineInputField label="Designation">
                  {designations.length > 0 ? (
                    <SelectField
                      value={formData.designation}
                      onChange={(e) => handleDesignationChange(e.target.value)}
                    >
                      <option value="">Select designation</option>
                      {designations.map((d) => (
                        <option key={d._id || d.name} value={d.name}>
                          {d.name}
                        </option>
                      ))}
                      {formData.designation && !designations.some((d) => d.name === formData.designation) && (
                        <option value={formData.designation}>{formData.designation}</option>
                      )}
                    </SelectField>
                  ) : (
                    <input
                      type="text"
                      className={inputClass}
                      placeholder="e.g. Software Developer"
                      value={formData.designation}
                      onChange={(e) => handleDesignationChange(e.target.value)}
                    />
                  )}
                </InlineInputField>
              </div>

              {/* Row 4: Client Code | Department */}
              <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 divide-slate-200/80">
                <InlineInputField label="Client Code">
                  <input
                    type="text"
                    readOnly
                    className={`${inputClass} bg-slate-50 text-slate-500 cursor-default`}
                    placeholder="Auto-filled from client"
                    value={formData.clientCode || ''}
                  />
                </InlineInputField>

                <InlineInputField label="Department">
                  {departments.length > 0 ? (
                    <SelectField
                      value={formData.department}
                      onChange={(e) => updateField('department', e.target.value)}
                    >
                      <option value="">Select department</option>
                      {departments.map((d) => (
                        <option key={d._id || d.name} value={d.name}>
                          {d.name}
                        </option>
                      ))}
                      {formData.department && !departments.some((d) => d.name === formData.department) && (
                        <option value={formData.department}>{formData.department}</option>
                      )}
                    </SelectField>
                  ) : (
                    <input
                      type="text"
                      className={inputClass}
                      placeholder="e.g. Localization"
                      value={formData.department}
                      onChange={(e) => updateField('department', e.target.value)}
                    />
                  )}
                </InlineInputField>
              </div>

              {/* Row 5: Email Address | Phone Number */}
              <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 divide-slate-200/80">
                <InlineInputField label="Email Address" required>
                  <input
                    type="email"
                    required
                    className={inputClass}
                    placeholder="contact@company.com"
                    value={formData.email}
                    onChange={(e) => updateField('email', e.target.value)}
                  />
                </InlineInputField>

                <InlineInputField label="Phone Number">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 w-full">
                      <NumericCountryCodeSearch
                        value={formData.countryCode}
                        onChange={(val) => updateField('countryCode', val)}
                      />
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={15}
                        className={`flex-1 min-w-0 ${inputClass}`}
                        placeholder="Phone Number"
                        value={formData.phone}
                        onChange={(e) => updateField('phone', e.target.value.replace(/\D/g, ''))}
                      />
                    </div>
                    <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500/20 cursor-pointer"
                        checked={Boolean(formData.isWhatsapp)}
                        onChange={(e) => updateField('isWhatsapp', e.target.checked)}
                      />
                      <span className="text-xs font-semibold text-slate-600">Available on WhatsApp</span>
                    </label>
                  </div>
                </InlineInputField>
              </div>

              {/* Row 6: Full Address */}
              <InlineInputField label="Full Address">
                <textarea
                  rows={2}
                  className={`${inputClass} min-h-[60px] resize-y`}
                  placeholder="Enter full address"
                  value={formData.address}
                  onChange={(e) => updateField('address', e.target.value)}
                />
              </InlineInputField>

              {/* Row 7: Country | State | City | ZIP Code */}
              <div className="grid grid-cols-1 md:grid-cols-5 divide-y md:divide-y-0 divide-slate-200/80">
                <div className="md:col-span-2">
                  <InlineInputField label="Country">
                    <TypeSelectionDropdown
                      value={formData.country}
                      onChange={handleCountryChange}
                      options={countryOptions}
                      placeholder="Type or select country"
                      inputClassName={inputClass}
                    />
                  </InlineInputField>
                </div>

                <StackedInputField label="State">
                  <TypeSelectionDropdown
                    value={formData.state}
                    onChange={handleStateChange}
                    options={stateOptions}
                    placeholder="Type or select state"
                    inputClassName={inputClass}
                  />
                </StackedInputField>

                <StackedInputField label="City">
                  <TypeSelectionDropdown
                    value={formData.city}
                    onChange={handleCityChange}
                    options={cityOptions}
                    placeholder="Type or select city"
                    inputClassName={inputClass}
                  />
                </StackedInputField>

                <StackedInputField label="ZIP Code">
                  <TypeSelectionDropdown
                    value={formData.zip}
                    onChange={handleZipChange}
                    options={zipOptions}
                    placeholder="Type or select ZIP"
                    inputClassName={inputClass}
                  />
                </StackedInputField>
              </div>

              {/* Row 8: Remarks / Notes */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-start gap-1.5 sm:gap-4 px-4 sm:px-6 py-4">
                <label className="w-full sm:w-36 md:w-40 shrink-0 text-xs sm:text-sm font-medium text-slate-500 sm:pt-2">
                  Remarks / Notes
                </label>
                <div className="min-w-0 flex-1">
                  <textarea
                    rows={3}
                    className={`${inputClass} min-h-[88px] resize-y`}
                    placeholder="Enter any remarks or notes about this contact..."
                    value={formData.remark}
                    onChange={(e) => updateField('remark', e.target.value)}
                  />
                </div>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
