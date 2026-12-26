import React, { useEffect, useState, useRef, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Check,
  ChevronDown,
  CircleAlert,
  CircleCheckBig,
  Eye,
  EyeOff,
  UploadCloud,
  FileText,
  X,
} from 'lucide-react';

import { createClient, getClients, getNextMembershipCode, updateClient } from '../lib/clientApi';
import { getTypes } from '../lib/typeApi';
import { getMemberships } from '../lib/membershipApi';
import { getCurrencies } from '../lib/currencyApi';
import { createCountry, getCountries } from '../lib/countryApi';
import { createState, getStates } from '../lib/stateApi';
import { createCity, getCities, updateCity } from '../lib/cityApi';
import { countryCodes } from '../lib/countryCodes';
import TypeSelectionDropdown from '../components/TypeSelectionDropdown';
import {
  findCountry,
  findCscCountry,
  getDefaultMasterLocation,
  getDefaultZip,
  getMasterCityNames,
  getMasterCountryNames,
  getMasterStateNames,
  getZipsForCity,
} from '../lib/locationData';

const isActive = (item) => item?.status !== 'Inactive';
const sameText = (a, b) => (a || '').trim().toLowerCase() === (b || '').trim().toLowerCase();
const withCurrent = (options, current) =>
  current && !options.some((o) => sameText(o, current)) ? [current, ...options] : options;

const DEFAULT_MEMBERSHIPS = [
  'CITLOB',
  'EUATC',
  'Gala',
  'Translators Cafe',
  'ATA',
  'Proz',
];

const DEFAULT_DOMAINS = [
  'Gaming Company',
  'IT & Software',
  'Legal & Financial',
  'Healthcare & Pharma',
  'E-Commerce & Retail',
  'Media & Entertainment',
  'Automotive & Engineering',
];

const getInitialFormData = () => ({
  domain: 'Gaming Company',
  status: 'Client',
  membership: [],
  membershipCode: 'MEM-195',
  name: '',
  website: '',
  portal: '',
  portalPassword: '',
  email: '',
  phone: '',
  countryCode: '+91',
  address: '',
  country: '',
  state: '',
  city: '',
  zip: '',
  currency: 'USD',
  gstIn: '',
  vat: '',
  billingEmail: '',
  billingNotes: '',
  registrationDate: new Date().toISOString().split('T')[0],
  createdBy: 'System Admin',
  notes: '',
});

const normalizeClientForForm = (client) => {
  let countryCode = '+91';
  let phone = client?.phone || '';

  const saved = phone.match(/^(\+[\d-]+)\s+(.*)$/);
  const matched = !saved && countryCodes.find((c) => phone.startsWith(c.code));
  if (saved) {
    [, countryCode, phone] = saved;
  } else if (matched) {
    countryCode = matched.code;
    phone = phone.replace(matched.code, '').trim();
  }

  const country = (client?.country || '').trim();
  const state = (client?.state || '').trim();
  const city = (client?.city || '').trim();
  const zip = (client?.zip || client?.zipCode || '').trim() || getDefaultZip(city, country, state);

  return {
    ...getInitialFormData(),
    ...client,
    countryCode,
    phone: phone.replace(/\D/g, ''),
    membership: Array.isArray(client?.membership) ? client.membership : client?.membership ? [client.membership] : [],
    country,
    state,
    city,
    zip,
    currency: client?.currency || 'USD',
    registrationDate: client?.registrationDate
      ? new Date(client.registrationDate).toISOString().split('T')[0]
      : getInitialFormData().registrationDate,
    existingDocuments: client?.documents || [],
    portal: client?.portal || '',
    portalPassword: client?.portalPassword || '',
    gstIn: client?.gstIn || '',
    vat: client?.vat || '',
    billingEmail: client?.billingEmail || '',
    billingNotes: client?.billingNotes || '',
    notes: client?.notes || '',
  };
};

const inputClass =
  'w-full px-3 py-2 bg-white border border-slate-200/90 rounded-xl text-sm font-semibold text-slate-800 placeholder:text-slate-400 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all shadow-2xs';

const Field = ({ label, required, children, className = '' }) => (
  <div className={className}>
    <label className="block text-xs font-medium text-slate-500 mb-1">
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
      className={`${inputClass} appearance-none pr-9 cursor-pointer disabled:bg-slate-100/80 disabled:cursor-not-allowed ${className}`}
    >
      {children}
    </select>
    <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400 flex items-center">
      <ChevronDown className="w-4 h-4" />
    </div>
  </div>
);

// Country / State / City picker with an "+ Add" that saves to the Admin masters.
const LocationField = ({ label, value, options, onSelect, onAdd, disabled, placeholder, unlistedNote = '', className = '' }) => {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const match = options.find((o) => sameText(o, value));

  const close = () => {
    setAdding(false);
    setName('');
    setError('');
  };

  const save = async () => {
    if (!name.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      await onAdd(name.trim());
      close();
    } catch (err) {
      setError(err.response?.data?.message || err.message || `Unable to add ${label.toLowerCase()}.`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={className}>
      <div className="flex items-center justify-between mb-1">
        <label className="block text-xs font-medium text-slate-500">{label}</label>
        <button
          type="button"
          onClick={() => (adding ? close() : setAdding(true))}
          disabled={disabled}
          className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 disabled:text-slate-300 disabled:cursor-not-allowed cursor-pointer"
        >
          {adding ? 'Cancel' : `+ Add ${label}`}
        </button>
      </div>

      {adding ? (
        <div className="flex items-center gap-2">
          <input
            type="text"
            autoFocus
            className={inputClass}
            placeholder={`New ${label.toLowerCase()} name`}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                save();
              }
              if (e.key === 'Escape') close();
            }}
          />
          <button
            type="button"
            onClick={save}
            disabled={busy || !name.trim()}
            className="px-3 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold disabled:opacity-60 cursor-pointer"
          >
            {busy ? '...' : 'Save'}
          </button>
        </div>
      ) : (
        <SelectField value={match || value} onChange={(e) => onSelect(e.target.value)} disabled={disabled}>
          <option value="" disabled>{placeholder}</option>
          {/* A saved value outside the list stays visible but cannot be picked again. */}
          {value && !match && <option value={value} disabled>{value}{unlistedNote}</option>}
          {options.map((o) => (
            <option key={o} value={o}>{o}</option>
          ))}
        </SelectField>
      )}
      {error && <p className="mt-1.5 text-xs font-semibold text-rose-600">{error}</p>}
    </div>
  );
};

// Type-search Country Code with ONLY numeric code shown
const NumericCountryCodeSearch = ({ value, onChange, options }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [typed, setTyped] = useState(value || '+91');
  const [isFiltering, setIsFiltering] = useState(false);
  const wrapperRef = useRef(null);

  useEffect(() => {
    setTyped(value || '+91');
  }, [value]);

  const filtered = useMemo(() => {
    const q = typed.replace(/\D/g, '');
    if (!isFiltering || !q) return options;
    return options.filter((c) => c.code.replace(/\D/g, '').startsWith(q));
  }, [typed, isFiltering, options]);

  useEffect(() => {
    const handleOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setIsOpen(false);
        setIsFiltering(false);
        setTyped(value || '+91');
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [value]);

  const handleSelect = (code) => {
    onChange(code);
    setTyped(code);
    setIsFiltering(false);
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
    setIsFiltering(true);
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
                <span className="text-slate-400 font-medium truncate ml-2">({c.label})</span>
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

const getStatusBadgeClass = (status) => {
  if (['Active', 'Client'].includes(status)) {
    return 'text-emerald-700 bg-emerald-50 border border-emerald-200';
  }
  if (['Onboarding', 'Prospect Warm'].includes(status)) {
    return 'text-amber-700 bg-amber-50 border border-amber-200';
  }
  if (status === 'Prospect Cold') {
    return 'text-blue-700 bg-blue-50 border border-blue-200';
  }
  return 'text-slate-600 bg-slate-100 border border-slate-200';
};

const ALLOWED_DOC_EXTENSIONS = ['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.csv', '.ppt', '.pptx', '.txt', '.zip', '.jpg', '.jpeg', '.png'];
const MAX_DOC_SIZE_MB = 10;

export default function AddClient() {
  const navigate = useNavigate();
  const location = useLocation();
  const editingClient = location.state?.client;
  const returnTo = location.state?.returnTo;
  const isEditMode = Boolean(editingClient?._id);

  const [formData, setFormData] = useState(getInitialFormData);
  const [loadingCode, setLoadingCode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [showPortalPassword, setShowPortalPassword] = useState(false);
  const [emailUnlocked, setEmailUnlocked] = useState(false);
  const [portalPasswordUnlocked, setPortalPasswordUnlocked] = useState(false);

  // Drag and drop documents state
  const [docRows, setDocRows] = useState([]);
  const [documentDescription, setDocumentDescription] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);

  const [domains, setDomains] = useState([]);
  const [memberships, setMemberships] = useState([]);
  const [currencies, setCurrencies] = useState([]);
  const [existingClients, setExistingClients] = useState([]);
  const [locationMasters, setLocationMasters] = useState({
    countries: [],
    states: [],
    cities: [],
  });

  useEffect(() => {
    const loadOptions = async () => {
      try {
        const [typesData, membershipsData, clientsData, countriesData, statesData, citiesData, currenciesData] = await Promise.all([
          getTypes().catch(() => []),
          getMemberships().catch(() => []),
          getClients().catch(() => []),
          getCountries().catch(() => []),
          getStates().catch(() => []),
          getCities().catch(() => []),
          getCurrencies().catch(() => []),
        ]);

        const activeTypes = Array.isArray(typesData) ? typesData.filter((t) => t.status === 'Active') : [];
        const activeMemberships = Array.isArray(membershipsData) ? membershipsData.filter((m) => m.status === 'Active') : [];
        const activeLocations = {
          countries: (Array.isArray(countriesData) ? countriesData : []).filter(isActive),
          states: (Array.isArray(statesData) ? statesData : []).filter(isActive),
          cities: (Array.isArray(citiesData) ? citiesData : []).filter(isActive),
        };

        setDomains(activeTypes);
        setMemberships(activeMemberships);
        setCurrencies((Array.isArray(currenciesData) ? currenciesData : []).filter(isActive));
        setExistingClients(Array.isArray(clientsData) ? clientsData : []);
        setLocationMasters(activeLocations);

        if (!isEditMode) {
          const defaultLoc = getDefaultMasterLocation(activeLocations);
          setFormData((prev) => ({
            ...prev,
            domain: activeTypes.find((t) => t.type === 'Gaming Company')?.type || activeTypes[0]?.type || 'Gaming Company',
            ...(prev.country ? {} : { ...defaultLoc, currency: prev.currency || 'USD' }),
          }));
        }
      } catch (error) {
        console.error('Error loading options:', error);
      }
    };

    const loadMembershipCode = async () => {
      setLoadingCode(true);
      setErrorMessage('');

      try {
        const membershipCode = await getNextMembershipCode();
        if (membershipCode) {
          setFormData((prev) => ({
            ...prev,
            membershipCode,
          }));
        }
      } catch (error) {
        console.warn('Could not load next membership code, using default.', error);
      } finally {
        setLoadingCode(false);
      }
    };

    loadOptions();

    if (isEditMode) {
      setFormData(normalizeClientForForm(editingClient));
      return;
    }

    setFormData(getInitialFormData());
    loadMembershipCode();
  }, [editingClient, isEditMode]);

  const updateField = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  // Phone country codes come from the Country master.
  const dialCodes = useMemo(
    () =>
      locationMasters.countries
        .filter((c) => c.code?.trim())
        .map((c) => ({ code: c.code.trim(), label: c.name }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [locationMasters.countries]
  );

  // Country, State, City come only from the Admin masters, each list holding
  // just the children of the selection above it.
  const countryOptions = useMemo(
    () => withCurrent(getMasterCountryNames(locationMasters.countries), formData.country),
    [locationMasters.countries, formData.country]
  );

  const stateOptions = useMemo(
    () => getMasterStateNames(formData.country, locationMasters.states),
    [formData.country, locationMasters.states]
  );

  // The selected state as named in the master; empty if it is not in this country.
  const masterState = stateOptions.find((o) => sameText(o, formData.state)) || '';

  // The City master stores a city's state in its `district` field.
  const cityOptions = useMemo(
    () => getMasterCityNames(masterState, locationMasters.cities),
    [masterState, locationMasters.cities]
  );

  const availableZips = useMemo(
    () => getZipsForCity(formData.city, formData.country, formData.state),
    [formData.city, formData.country, formData.state]
  );

  const selectCountry = (country) => {
    const newCurrency = findCountry(country)?.currency || 'USD';

    setFormData((prev) =>
      sameText(prev.country, country)
        ? prev
        : {
            ...prev,
            country,
            state: '',
            city: '',
            zip: '',
            currency: sameText(country, 'India') ? 'INR' : prev.currency || newCurrency,
          }
    );
  };

  const selectState = (state) => {
    setFormData((prev) => (sameText(prev.state, state) ? prev : { ...prev, state, city: '', zip: '' }));
  };

  const selectCity = (city) => {
    setFormData((prev) => ({ ...prev, city, zip: getDefaultZip(city, prev.country, prev.state) }));
  };

  const saveToMasters = (key, record) => {
    setLocationMasters((prev) => ({
      ...prev,
      [key]: [...prev[key].filter((item) => item._id !== record._id), record],
    }));
  };

  const addCountry = async (name) => {
    const iso = findCscCountry(name)?.isoCode;
    const existing = getMasterCountryNames(locationMasters.countries).find(
      (o) => sameText(o, name) || (iso && findCscCountry(o)?.isoCode === iso)
    );
    if (existing) return selectCountry(existing);

    const created = await createCountry({
      name,
      shortName: iso || name.slice(0, 3).toUpperCase(),
      code: findCountry(name)?.code || formData.countryCode,
    });
    saveToMasters('countries', created);
    selectCountry(created.name);
  };

  const addState = async (name) => {
    const existing = stateOptions.find((o) => sameText(o, name));
    if (existing) return selectState(existing);

    // State names are unique across all countries in the master.
    const clash = locationMasters.states.find((s) => sameText(s.name, name));
    if (clash) throw new Error(`"${clash.name}" already exists under ${clash.country}.`);

    const created = await createState({
      name,
      shortName: name.slice(0, 2).toUpperCase(),
      country: formData.country,
    });
    saveToMasters('states', created);
    selectState(created.name);
  };

  const addCity = async (name) => {
    const existing = cityOptions.find((o) => sameText(o, name));
    if (existing) return selectCity(existing);

    const district = masterState;
    // City names are unique in the master. A city whose district is just its own
    // name was never linked to a state, so it can be linked now.
    const master = locationMasters.cities.find((c) => sameText(c.name, name));
    const isLinked =
      master &&
      (!sameText(master.district, master.name) ||
        locationMasters.states.some((s) => sameText(s.name, master.district)));
    if (isLinked) throw new Error(`"${master.name}" already exists under ${master.district}.`);

    const saved = master
      ? await updateCity(master._id, { district })
      : await createCity({ name, shortName: name.slice(0, 3).toUpperCase(), district });
    saveToMasters('cities', saved);
    selectCity(saved.name);
  };

  // Drag and drop file handling
  const handleFilesAdded = (files) => {
    const valid = Array.from(files).filter((file) => {
      const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
      if (!ALLOWED_DOC_EXTENSIONS.includes(ext)) {
        alert(`Unsupported file type "${ext}". Supported: ${ALLOWED_DOC_EXTENSIONS.join(', ')}`);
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
        name: file.name.replace(/\.[^.]+$/, ''),
        description: initialDescription,
        size: (file.size / (1024 * 1024)).toFixed(2) + ' MB',
      }));
      setDocRows((prev) => [...prev, ...newDocs]);
      if (initialDescription) {
        setDocumentDescription('');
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

  const removeDocRow = (index) => {
    setDocRows((prev) => prev.filter((_, i) => i !== index));
  };

  const removeExistingDocument = (index) => {
    setFormData((prev) => ({
      ...prev,
      existingDocuments: prev.existingDocuments.filter((_, i) => i !== index),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const currentName = formData.name.trim().toLowerCase();
    const isDuplicate = existingClients.some(
      (client) => client.name?.toLowerCase() === currentName && client._id !== editingClient?._id
    );

    if (isDuplicate) {
      setErrorMessage('A client with this name already exists.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setSaving(true);
    setErrorMessage('');
    setSuccessMessage('');

    try {
      const formDataToSend = new FormData();

      formDataToSend.append('domain', formData.domain?.trim() || 'Gaming Company');
      formDataToSend.append('status', formData.status || 'Client');
      if (Array.isArray(formData.membership)) {
        formData.membership.forEach((m) => formDataToSend.append('membership', m));
      } else {
        formDataToSend.append('membership', formData.membership || '');
      }
      formDataToSend.append('membershipCode', formData.membershipCode?.trim() || 'MEM-195');
      formDataToSend.append('name', formData.name.trim());
      formDataToSend.append('website', formData.website.trim());
      formDataToSend.append('portal', (formData.portal || '').trim());
      formDataToSend.append('portalPassword', (formData.portalPassword || '').trim());
      if (formData.email) formDataToSend.append('email', formData.email.trim());

      const formattedPhone = formData.phone.trim() ? `${formData.countryCode} ${formData.phone.trim()}` : '';
      formDataToSend.append('phone', formattedPhone);

      formDataToSend.append('address', formData.address.trim());
      formDataToSend.append('country', formData.country.trim());
      formDataToSend.append('state', formData.state.trim());
      formDataToSend.append('city', formData.city.trim());
      formDataToSend.append('zip', formData.zip.trim());
      formDataToSend.append('currency', formData.currency);
      formDataToSend.append('gstIn', formData.gstIn.trim());
      formDataToSend.append('vat', formData.vat.trim());
      formDataToSend.append('billingEmail', formData.billingEmail.trim());
      formDataToSend.append('billingNotes', formData.billingNotes.trim());
      formDataToSend.append('registrationDate', formData.registrationDate);
      formDataToSend.append('createdBy', formData.createdBy || 'System Admin');
      formDataToSend.append('notes', formData.notes || '');

      if (isEditMode) {
        formDataToSend.append('existingDocuments', JSON.stringify(formData.existingDocuments || []));
      }

      const fallbackDescription = documentDescription.trim();
      formDataToSend.append('documentNames', JSON.stringify(docRows.map((r) => r.name.trim())));
      formDataToSend.append(
        'documentDescriptions',
        JSON.stringify(docRows.map((r) => (r.description || '').trim() || fallbackDescription))
      );
      docRows.forEach((r) => {
        if (r.file) {
          formDataToSend.append('documents', r.file);
        }
      });

      let createdClient = null;
      if (isEditMode) {
        await updateClient(editingClient._id, formDataToSend);
      } else {
        createdClient = await createClient(formDataToSend);
      }

      setSuccessMessage(isEditMode ? 'Client updated successfully.' : 'Client created successfully.');
      setTimeout(() => {
        if (returnTo) {
          navigate(returnTo, {
            state: {
              restoreProjectDraft: true,
              ...(createdClient ? { createdClient, createdClientId: createdClient._id } : {}),
            },
          });
        } else {
          navigate('/clients');
        }
      }, 500);
    } catch (error) {
      const apiErrors = error.response?.data?.errors;
      setErrorMessage(
        Array.isArray(apiErrors) && apiErrors.length > 0
          ? apiErrors.join(', ')
          : error.response?.data?.message || 'Unable to save client right now.'
      );
    } finally {
      setSaving(false);
    }
  };

  const getFileUrl = (url) => {
    if (!url) return '';
    const apiBase = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5001/api';
    if (url.startsWith('http://') || url.startsWith('https://')) {
      return `${apiBase}/files/view?url=${encodeURIComponent(url)}`;
    }
    return `${apiBase.replace('/api', '')}${url}`;
  };

  const handleViewDocument = async (e, url, name) => {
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

  // Compile combined membership options
  const combinedMemberships = Array.from(
    new Set([
      ...DEFAULT_MEMBERSHIPS,
      ...memberships.map((m) => m.name || m),
    ])
  );

  // Compile combined domain options
  const combinedDomains = Array.from(
    new Set([
      'Gaming Company',
      ...domains.map((d) => d.type || d.name || d),
      ...DEFAULT_DOMAINS,
    ])
  );

  // Currency master, plus the client's saved currency if it has since been removed.
  const currencyOptions = withCurrent(currencies.map((c) => c.name), formData.currency);

  const handleCancel = () =>
    navigate(returnTo || '/clients', returnTo ? { state: { restoreProjectDraft: true } } : undefined);

  const totalDocumentsCount = (formData.existingDocuments?.length || 0) + docRows.length;

  return (
    <div className="font-sans text-slate-900 min-h-screen bg-[#fafbfc] px-4 sm:px-6 pt-3 pb-10 animate-in fade-in duration-500">
      <div className="max-w-[1400px] mx-auto">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          {/* Card Header (matching ViewClient) */}
          <div className="px-6 py-5 border-b border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2.5 flex-wrap">
                {formData.name.trim() || (isEditMode ? 'Edit Client' : 'Add New Client')}
                {isEditMode && formData.status && (
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider ${getStatusBadgeClass(formData.status)}`}>
                    {formData.status}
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
                form="admin-client-form"
                disabled={saving}
                aria-label={saving ? 'Saving...' : isEditMode ? 'Save Changes' : 'Create Client'}
                title={saving ? 'Saving...' : isEditMode ? 'Save Changes' : 'Create Client'}
                className="inline-flex items-center gap-1.5 px-3 sm:px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold shadow-sm shadow-indigo-500/20 transition-all active:scale-95 disabled:opacity-60 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span className="hidden sm:inline">{saving ? 'Saving...' : isEditMode ? 'Save Changes' : 'Create Client'}</span>
              </button>
            </div>
          </div>

          <form id="admin-client-form" autoComplete="off" onSubmit={handleSubmit} className="p-6">
            {(errorMessage || successMessage) && (
              <div className="mb-6 space-y-3">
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

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left Column (matching ViewClient) */}
              <div className="lg:col-span-7 divide-y divide-slate-200/80">
                {/* Primary Information */}
                <div className="pb-5">
                  <h3 className="text-sm font-bold text-slate-900 mb-3">
                    Primary Information
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3.5">
                    <Field label="Company Name" required>
                      <input
                        type="text"
                        required
                        className={inputClass}
                        placeholder="Company Name"
                        value={formData.name}
                        onChange={(e) => updateField('name', e.target.value)}
                      />
                    </Field>

                    <Field label="Client Code">
                      <input
                        type="text"
                        readOnly
                        className={`${inputClass} bg-slate-50 text-slate-500 cursor-not-allowed`}
                        value={loadingCode ? 'Loading...' : formData.membershipCode || 'MEM-195'}
                      />
                    </Field>

                    <Field label="Domain">
                      <SelectField
                        value={formData.domain}
                        onChange={(e) => updateField('domain', e.target.value)}
                      >
                        {combinedDomains.map((dom) => (
                          <option key={dom} value={dom}>
                            {dom}
                          </option>
                        ))}
                      </SelectField>
                    </Field>

                    <Field label="Status" required>
                      <SelectField
                        value={formData.status}
                        onChange={(e) => updateField('status', e.target.value)}
                        required
                      >
                        <option value="Client">Client</option>
                        <option value="Prospect Warm">Prospect Warm</option>
                        <option value="Prospect Cold">Prospect Cold</option>
                        <option value="Active">Active</option>
                        <option value="Inactive">Inactive</option>
                        <option value="Onboarding">Onboarding</option>
                      </SelectField>
                    </Field>

                    <Field label="Registration Date">
                      <input
                        type="date"
                        className={inputClass}
                        value={formData.registrationDate}
                        onChange={(e) => updateField('registrationDate', e.target.value)}
                      />
                    </Field>

                    <Field label="Created By">
                      <input
                        type="text"
                        className={inputClass}
                        placeholder="System Admin"
                        value={formData.createdBy}
                        onChange={(e) => updateField('createdBy', e.target.value)}
                      />
                    </Field>

                    <Field label="Membership" className="sm:col-span-2">
                      <div className="flex flex-wrap items-center gap-2.5 px-3 py-2 bg-white border border-slate-200/90 rounded-xl min-h-[40px]">
                        {combinedMemberships.map((mName) => {
                          const isChecked = formData.membership.includes(mName);
                          return (
                            <label key={mName} className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                              <input
                                type="checkbox"
                                className="w-3.5 h-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500/20 cursor-pointer"
                                checked={isChecked}
                                onChange={(e) => {
                                  const checked = e.target.checked;
                                  setFormData((prev) => ({
                                    ...prev,
                                    membership: checked
                                      ? [...prev.membership, mName]
                                      : prev.membership.filter((name) => name !== mName),
                                  }));
                                }}
                              />
                              <span
                                className={`px-2 py-0.5 rounded text-xs font-semibold tracking-wide transition-all ${
                                  isChecked
                                    ? 'bg-indigo-600 text-white shadow-2xs'
                                    : 'bg-indigo-50 text-indigo-700 border border-indigo-100 hover:bg-indigo-100/70'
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
                          type="email"
                          name="clientEmail"
                          autoComplete="off"
                          readOnly={!emailUnlocked}
                          onFocus={() => setEmailUnlocked(true)}
                          onMouseDown={() => setEmailUnlocked(true)}
                          className={inputClass}
                          placeholder="Email Address"
                          value={formData.email}
                          onChange={(e) => updateField('email', e.target.value)}
                        />
                      </Field>

                      <Field label="Website">
                        <input
                          type="url"
                          className={inputClass}
                          placeholder="https://..."
                          value={formData.website}
                          onChange={(e) => updateField('website', e.target.value)}
                        />
                      </Field>
                    </div>

                    <Field label="Phone Number">
                      <div className="flex items-center gap-2 w-full">
                        <NumericCountryCodeSearch
                          value={formData.countryCode}
                          onChange={(code) => updateField('countryCode', code)}
                          options={dialCodes}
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
                    </Field>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <Field label="Portal">
                        <input
                          type="text"
                          name="clientPortal"
                          autoComplete="off"
                          className={inputClass}
                          placeholder="Portal URL or login"
                          value={formData.portal || ''}
                          onChange={(e) => updateField('portal', e.target.value)}
                        />
                      </Field>

                      <Field label="Portal Password">
                        <div className="relative">
                          <input
                            type={showPortalPassword ? 'text' : 'password'}
                            name="clientPortalPassword"
                            autoComplete="new-password"
                            readOnly={!portalPasswordUnlocked}
                            onFocus={() => setPortalPasswordUnlocked(true)}
                            onMouseDown={() => setPortalPasswordUnlocked(true)}
                            className={`${inputClass} pr-10`}
                            placeholder="Portal password"
                            value={formData.portalPassword || ''}
                            onChange={(e) => updateField('portalPassword', e.target.value)}
                          />
                          <button
                            type="button"
                            onClick={() => setShowPortalPassword((prev) => !prev)}
                            aria-label={showPortalPassword ? 'Hide portal password' : 'Show portal password'}
                            title={showPortalPassword ? 'Hide password' : 'Show password'}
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
                        rows={1}
                        className={`${inputClass} min-h-[38px] resize-y`}
                        placeholder="Full Address"
                        value={formData.address}
                        onChange={(e) => updateField('address', e.target.value)}
                      />
                    </Field>

                    <LocationField
                      label="Country"
                      value={formData.country}
                      options={countryOptions}
                      onSelect={selectCountry}
                      onAdd={addCountry}
                      placeholder="Select Country"
                      className="sm:border-l sm:border-slate-200/80 sm:pl-4"
                    />

                    <LocationField
                      key={formData.country}
                      label="State"
                      value={formData.state}
                      options={stateOptions}
                      onSelect={selectState}
                      onAdd={addState}
                      disabled={!formData.country}
                      placeholder={
                        !formData.country
                          ? 'Select country first'
                          : stateOptions.length
                            ? 'Select State'
                            : 'No states in master'
                      }
                      unlistedNote={` (not in ${formData.country})`}
                      className="sm:border-l sm:border-slate-200/80 sm:pl-4"
                    />

                    <LocationField
                      key={`${formData.country}|${masterState}`}
                      label="City"
                      value={formData.city}
                      options={cityOptions}
                      onSelect={selectCity}
                      onAdd={addCity}
                      disabled={!masterState}
                      placeholder={
                        !masterState
                          ? 'Select state first'
                          : cityOptions.length
                            ? 'Select City'
                            : 'No cities in master'
                      }
                      unlistedNote={masterState ? ` (not in ${masterState})` : ''}
                    />

                    <Field label="Zip Code" className="sm:border-l sm:border-slate-200/80 sm:pl-4">
                      <TypeSelectionDropdown
                        value={formData.zip || ''}
                        onChange={(val) => updateField('zip', val)}
                        options={availableZips}
                        placeholder="Type or select ZIP code"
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
                      <SelectField value={formData.currency} onChange={(e) => updateField('currency', e.target.value)}>
                        {currencyOptions.map((code) => (
                          <option key={code} value={code}>
                            {code === 'INR' ? 'INR (Rs.)' : code}
                          </option>
                        ))}
                      </SelectField>
                    </Field>

                    <Field label="GSTIN" className="sm:border-l sm:border-slate-200/80 sm:pl-4">
                      <input
                        type="text"
                        className={inputClass}
                        placeholder="GST Number"
                        value={formData.gstIn}
                        onChange={(e) => updateField('gstIn', e.target.value)}
                      />
                    </Field>

                    <Field label="VAT Number" className="sm:border-l sm:border-slate-200/80 sm:pl-4">
                      <input
                        type="text"
                        className={inputClass}
                        placeholder="VAT Number"
                        value={formData.vat}
                        onChange={(e) => updateField('vat', e.target.value)}
                      />
                    </Field>

                    <Field label="Bill to: Email" className="sm:col-span-3">
                      <input
                        name="billingEmail"
                        type="email"
                        multiple
                        className={inputClass}
                        placeholder="Invoices go to this email (blank = client email)"
                        value={formData.billingEmail}
                        onChange={(e) => updateField('billingEmail', e.target.value)}
                      />
                    </Field>

                    <Field label="Billing Note" className="sm:col-span-3">
                      <textarea
                        name="billingNotes"
                        rows={5}
                        className={`${inputClass} resize-y`}
                        placeholder="Internal billing instructions, not printed on the invoice"
                        value={formData.billingNotes}
                        onChange={(e) => updateField('billingNotes', e.target.value)}
                      />
                    </Field>
                  </div>
                </div>
              </div>

              {/* Right Column (matching ViewClient) */}
              <div className="lg:col-span-5 space-y-5">
                {/* Note */}
                <div>
                  <h3 className="text-sm font-bold text-slate-900 mb-2">
                    Note
                  </h3>
                  <div className="p-3 rounded-xl bg-slate-50/80 border border-slate-200/60">
                    <textarea
                      rows={4}
                      className={`${inputClass} min-h-[100px] resize-y`}
                      placeholder="Enter any notes or comments about this client..."
                      value={formData.notes || ''}
                      onChange={(e) => updateField('notes', e.target.value)}
                    />
                  </div>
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
                        className={inputClass}
                        placeholder="Add a description for uploaded document(s) (optional)"
                        value={documentDescription}
                        onChange={(e) => setDocumentDescription(e.target.value)}
                      />
                    </Field>

                    {/* Drag and Drop Zone */}
                    <div
                      onDragOver={handleDragOver}
                      onDragLeave={handleDragLeave}
                      onDrop={handleDrop}
                      onClick={() => fileInputRef.current?.click()}
                      className={`relative flex flex-col items-center justify-center p-5 rounded-xl border-2 border-dashed transition-all cursor-pointer ${
                        isDragging
                          ? 'border-indigo-500 bg-indigo-50/70 scale-[1.005]'
                          : 'border-slate-200 bg-slate-50/50 hover:bg-slate-50/80 hover:border-indigo-300'
                      }`}
                    >
                      <input
                        ref={fileInputRef}
                        type="file"
                        multiple
                        accept={ALLOWED_DOC_EXTENSIONS.join(',')}
                        className="hidden"
                        onChange={(e) => {
                          if (e.target.files) handleFilesAdded(e.target.files);
                          e.target.value = '';
                        }}
                      />
                      <div className="w-9 h-9 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600 mb-2">
                        <UploadCloud className="w-5 h-5" />
                      </div>
                      <p className="text-xs sm:text-sm font-bold text-slate-800 text-center mb-0.5">
                        {isDragging ? 'Drop your files here to attach' : 'Drag & drop client documents here, or click to browse'}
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

                    {/* Files list (uploaded in current session) */}
                    {docRows.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-slate-500">
                          Attached Files ({docRows.length})
                        </p>
                        <div className="space-y-2">
                          {docRows.map((doc, idx) => (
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
                                        setDocRows((prev) =>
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
                                  onClick={() => removeDocRow(idx)}
                                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors shrink-0 cursor-pointer"
                                  title="Remove file"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </div>
                              <input
                                type="text"
                                value={doc.description || ''}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setDocRows((prev) =>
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

                    {/* Existing documents (edit mode) */}
                    {formData.existingDocuments?.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-slate-500">
                          Existing Documents ({formData.existingDocuments.length})
                        </p>
                        <div className="space-y-2">
                          {formData.existingDocuments.map((doc, idx) => (
                            <div
                              key={`existing-${idx}`}
                              className="flex flex-col gap-2 p-3 rounded-xl bg-slate-50/80 hover:bg-white border border-slate-200/60 hover:border-indigo-200 transition-all"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <a
                                  href={getFileUrl(doc.url)}
                                  target="_blank"
                                  rel="noreferrer"
                                  onClick={(e) => handleViewDocument(e, doc.url, doc.name)}
                                  className="flex items-center gap-2.5 overflow-hidden flex-1 min-w-0 group"
                                >
                                  <div className="w-8 h-8 rounded-lg bg-indigo-50 group-hover:bg-indigo-100 text-indigo-500 flex items-center justify-center shrink-0 transition-colors">
                                    <FileText className="w-4 h-4" />
                                  </div>
                                  <div className="overflow-hidden flex-1 min-w-0">
                                    <p className="font-semibold text-slate-800 text-xs sm:text-sm truncate group-hover:text-indigo-600" title={doc.name}>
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
                                  title="Remove file"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </div>
                              <input
                                type="text"
                                value={doc.description || ''}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setFormData((prev) => ({
                                    ...prev,
                                    existingDocuments: prev.existingDocuments.map((item, i) =>
                                      i === idx ? { ...item, description: val } : item
                                    ),
                                  }));
                                }}
                                className="w-full px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200/80 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 placeholder:text-slate-400"
                                placeholder="Document description (optional)"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {docRows.length === 0 && (!formData.existingDocuments || formData.existingDocuments.length === 0) && (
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
}
