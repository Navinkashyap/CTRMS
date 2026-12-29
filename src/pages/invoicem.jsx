import React, { useEffect, useState } from 'react';
import { Building2, Landmark, RotateCcw, Save, Check, AlertCircle, LoaderCircle } from 'lucide-react';
import { DEFAULT_INVOICE_MASTER, getInvoiceMaster, saveInvoiceMaster } from '../lib/invoiceMasterApi';

const FROM_FIELDS = [
  { key: 'fromCompany', label: 'Company Name', placeholder: 'e.g. Convaq Technologies Pvt. Ltd.', required: true, span: 'md:col-span-2' },
  { key: 'fromAddress', label: 'Address', placeholder: 'e.g. B-11, Sector 65, Noida, IN 2001301', span: 'md:col-span-2' },
  { key: 'fromPhone', label: 'Phone', placeholder: 'e.g. +91-120-4280-274' },
  { key: 'fromEmail', label: 'e-mail', type: 'email', placeholder: 'e.g. accounts@perfectrans.com' },
  { key: 'fromWebsite', label: 'Website', placeholder: 'e.g. www.perfectrans.com' },
  { key: 'fromGSTIN', label: 'GSTIN', placeholder: 'e.g. 09AAGCC0048P1ZD' },
];

const BANK_FIELDS = [
  { key: 'panNo', label: 'PAN No.', placeholder: 'e.g. AAGCC0048P' },
  { key: 'accountHolderName', label: "A/c holder's name", placeholder: 'e.g. CONVAQ TECHNOLOGIES PRIVATE LIMITED', span: 'md:col-span-2' },
  { key: 'accountNumber', label: 'Account number', placeholder: 'e.g. 000705041421' },
  { key: 'bankName', label: 'Bank Name', placeholder: 'e.g. ICICI Bank' },
  { key: 'accountType', label: 'Account type', placeholder: 'e.g. Current' },
  { key: 'branchAddress', label: 'Branch Address', placeholder: 'e.g. 9A Phelps, Connaught Place, New Delhi-110001', span: 'md:col-span-2' },
  { key: 'ifscCode', label: 'IFSC code', placeholder: 'e.g. ICIC0000007' },
  { key: 'swiftCode', label: 'Swift Code', placeholder: 'e.g. ICICINBBCTS' },
  { key: 'micrCode', label: 'MICR Code', placeholder: 'e.g. 110229002' },
  { key: 'paypalEmail', label: 'PayPal', type: 'email', placeholder: 'e.g. paypal@perfectrans.com' },
  { key: 'payoneerEmail', label: 'Payoneer', placeholder: 'Enter Payoneer ID / email' },
];

export default function InvoiceMaster() {
  const [formData, setFormData] = useState(DEFAULT_INVOICE_MASTER);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    getInvoiceMaster()
      .then((data) => {
        if (cancelled) return;
        setFormData({
          ...DEFAULT_INVOICE_MASTER,
          ...(data || {}),
        });
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.response?.data?.message || 'Could not load invoice master details. Reload the page to try again.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleChange = (key, value) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
  };

  const handleResetDefaults = () => {
    setFormData({ ...DEFAULT_INVOICE_MASTER });
    setSavedNotice('');
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading || saving) return;

    if (!String(formData.fromCompany || '').trim()) {
      setError("Company Name under 'From' is required.");
      return;
    }

    setSaving(true);
    setError('');
    setSavedNotice('');
    try {
      const updated = await saveInvoiceMaster(formData);
      setFormData({ ...DEFAULT_INVOICE_MASTER, ...(updated || {}) });
      setSavedNotice('Invoice master details saved successfully.');
      setTimeout(() => setSavedNotice(''), 3000);
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Could not save invoice master details.');
    } finally {
      setSaving(false);
    }
  };

  const renderField = ({ key, label, type = 'text', placeholder, required, span = '' }) => (
    <div key={key} className={`space-y-1.5 ${span}`}>
      <label htmlFor={`invoicem-${key}`} className="block text-xs font-bold uppercase tracking-wider text-slate-600">
        {label}
        {required && <span className="text-rose-500 ml-1">*</span>}
      </label>
      <input
        id={`invoicem-${key}`}
        type={type}
        value={formData[key] ?? ''}
        onChange={(e) => handleChange(key, e.target.value)}
        placeholder={placeholder}
        disabled={loading}
        className="w-full px-3.5 py-2.5 text-sm bg-slate-50/70 hover:bg-white focus:bg-white border border-slate-200 rounded-xl text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all disabled:opacity-60"
      />
    </div>
  );

  return (
    <div className="min-h-full px-3 sm:px-6 pt-2 pb-8 text-slate-900 space-y-5 max-w-[1200px] mx-auto animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white py-3.5 px-4 sm:px-6 rounded-3xl border border-slate-100 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)]">
        <div className="space-y-0.5">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight bg-gradient-to-r from-slate-900 via-blue-800 to-indigo-900 bg-clip-text text-transparent">
            Invoice Master
          </h1>
          <p className="text-slate-500 text-xs sm:text-sm font-medium">
            Manage default company (&ldquo;From&rdquo;) and bank details populated on newly created invoices
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleResetDefaults}
            disabled={loading || saving}
            title="Reset to default values"
            className="flex items-center gap-2 px-3 sm:px-4 py-2.5 rounded-2xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-sm font-semibold transition-all disabled:opacity-50 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span className="hidden sm:inline">Reset Defaults</span>
          </button>

          <button
            type="submit"
            form="invoice-master-form"
            disabled={loading || saving}
            title="Save Invoice Master"
            className="flex items-center gap-2 px-4 sm:px-6 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-[0_4px_12px_-2px_rgba(79,70,229,0.3)] transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
          >
            {saving ? <LoaderCircle className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span className="hidden sm:inline">{saving ? 'Saving...' : 'Save Details'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {savedNotice && (
        <div role="status" className="flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
          <Check className="w-4 h-4 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-12 flex items-center justify-center gap-3 text-sm font-semibold text-slate-500 shadow-sm">
          <LoaderCircle className="w-5 h-5 animate-spin text-indigo-600" />
          <span>Loading invoice master details...</span>
        </div>
      ) : (
        <form id="invoice-master-form" onSubmit={handleSubmit} className="space-y-5">
          {/* From Details Card */}
          <section className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="flex items-center gap-3 px-5 sm:px-6 py-4 border-b border-slate-100 bg-slate-50/50">
              <div className="w-9 h-9 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">From</h2>
                <p className="text-xs text-slate-500 font-medium">Company address and tax details shown in the invoice header</p>
              </div>
            </div>

            <div className="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
              {FROM_FIELDS.map(renderField)}
            </div>
          </section>

          {/* Bank Info Card */}
          <section className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="flex items-center gap-3 px-5 sm:px-6 py-4 border-b border-slate-100 bg-slate-50/50">
              <div className="w-9 h-9 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                <Landmark className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">Bank info</h2>
                <p className="text-xs text-slate-500 font-medium">Payment, bank account, and digital wallet details shown on invoices</p>
              </div>
            </div>

            <div className="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
              {BANK_FIELDS.map(renderField)}
            </div>
          </section>
        </form>
      )}
    </div>
  );
}
