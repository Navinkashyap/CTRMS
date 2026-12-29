import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, Plus, MinusCircle, Save } from 'lucide-react';
import { getClients } from '../lib/clientApi';
import { getProjects } from '../lib/projectApi';
import { createInvoice, updateInvoice, getInvoice, getNextInvoiceNumber } from '../lib/invoiceApi';
import { getInvoiceMaster } from '../lib/invoiceMasterApi';
import { isSameState, calcGst } from '../lib/gst';
import { sortAlpha } from '../lib/sortOptions';
import { INVOICE_LABELS } from '../lib/projectStatus';
import InvoiceSheet, { Field } from '../components/InvoiceSheet';

const EMPTY_ITEMS = Array.from({ length: 10 }, (_, i) => ({
  sNo: i + 1,
  particulars: '',
  amount: 0,
}));

const DEFAULT_FROM = {
  fromCompany: 'Convaq Technologies Pvt. Ltd.',
  fromAddress: 'B-11, Sector 65, Noida, IN 2001301',
  fromPhone: '+91-120-4280-274',
  fromEmail: 'accounts@perfectrans.com',
  fromWebsite: 'www.perfectrans.com',
  fromGSTIN: '09AAGCC0048P1ZD',
};

const DEFAULT_BANK = {
  paypalEmail: 'paypal@perfectrans.com',
  bankGSTIN: '09AAGCC0048P1ZD',
  sacCode: '00440153',
  panNo: 'AAGCC0048P',
  accountHolderName: 'CONVAQ TECHNOLOGIES PRIVATE LIMITED',
  accountNumber: '000705041421',
  bankName: 'ICICI Bank',
  branchAddress: '9A Phelps, Connaught Place, New Delhi-110001',
  ifscCode: 'ICIC0000007',
  swiftCode: 'ICICINBBCTS',
  micrCode: '110229002',
  accountType: 'Current',
  payoneerEmail: '',
};

// Bill To fields for a client.
const billTo = (client) => ({
  client: client?._id || '',
  billToCompany: client?.name || '',
  billToAddress: [client?.address, client?.city, client?.state, client?.zip, client?.country].filter(Boolean).join(', ') || '',
  billToEmail: client?.billingEmail || client?.email || '',
  billToPhone: client?.phone || '',
  billToGSTIN: client?.gstIn || '',
  currency: client?.currency || 'INR',
});

// Line item for a project. `project` is what links the invoice to it, so the
// project's status follows this invoice.
const projectLine = (project) => {
  let particularsText = '';
  const po = project.clientPO ? `PO No: ${project.clientPO}` : '';
  const name = project.isProgramGroup ? project.programName : project.projectName;
  const code = project.projectCode ? `Code: ${project.projectCode}` : '';
  
  particularsText = [po, name, code].filter(Boolean).join(' / ');

  // Try to calculate total fees and words from targets/tasks if available
  let totalFees = 0;
  let totalWords = 0;
  let rate = 0;

  if (project.targets && project.targets.length > 0) {
    project.targets.forEach(target => {
      if (target.tasks && target.tasks.length > 0) {
        target.tasks.forEach(task => {
          totalFees += Number(task.fees) || 0;
          if (task.unit === 'Words') {
            totalWords += Number(task.quantity) || 0;
          }
          if (task.rate) rate = task.rate; // just taking last rate for particulars if needed
        });
      }
    });
  }

  if (totalWords > 0) {
    particularsText += ` / ${totalWords} Words`;
  }
  if (rate > 0) {
    particularsText += ` / Rate: ${rate}`;
  }

  const amount = totalFees > 0 ? totalFees : (Number(project.amount) || 0);

  return { project: project._id, particulars: particularsText, amount };
};

// Invoices saved before line items carried their project: link the last line,
// which is the one the stored project was added on.
const linkItems = (items, projectId) => {
  if (!projectId || items.some((item) => item.project)) return items;
  return items.map((item, i) => (i === items.length - 1 ? { ...item, project: projectId } : item));
};

export default function AddInvoice() {
  const navigate = useNavigate();
  const location = useLocation();

  const editId = location.state?.invoiceId;
  const isEditMode = Boolean(editId);
  const forProjectId = location.state?.projectId;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [numberEdited, setNumberEdited] = useState(false);
  const [clients, setClients] = useState([]);
  const [projects, setProjects] = useState([]);

  const [formData, setFormData] = useState({
    invoiceNumber: '',
    invoiceDate: new Date().toISOString().split('T')[0],
    supplierNo: 'N/A',
    ...DEFAULT_FROM,
    client: '',
    billToCompany: '',
    billToAddress: '',
    billToEmail: '',
    billToPhone: '',
    billToGSTIN: '',
    items: EMPTY_ITEMS.map((item) => ({ ...item })),
    gstEnabled: false,
    cgstPercent: 9,
    sgstPercent: 9,
    igstPercent: 18,
    currency: 'INR',
    status: 'Pending',
    project: '',
    ...DEFAULT_BANK,
  });

  // Fetch masters
  useEffect(() => {
    const fetchAll = async () => {
      try {
        setLoading(true);
        const [clientsRes, projectsRes, invoiceMasterRes] = await Promise.all([
          getClients(),
          getProjects(),
          getInvoiceMaster().catch(() => null),
        ]);
        setClients(sortAlpha(clientsRes, (c) => c.name));
        setProjects(projectsRes);

        const masterFrom = invoiceMasterRes ? {
          fromCompany: invoiceMasterRes.fromCompany ?? DEFAULT_FROM.fromCompany,
          fromAddress: invoiceMasterRes.fromAddress ?? DEFAULT_FROM.fromAddress,
          fromPhone: invoiceMasterRes.fromPhone ?? DEFAULT_FROM.fromPhone,
          fromEmail: invoiceMasterRes.fromEmail ?? DEFAULT_FROM.fromEmail,
          fromWebsite: invoiceMasterRes.fromWebsite ?? DEFAULT_FROM.fromWebsite,
          fromGSTIN: invoiceMasterRes.fromGSTIN ?? DEFAULT_FROM.fromGSTIN,
        } : DEFAULT_FROM;

        const masterBank = invoiceMasterRes ? {
          paypalEmail: invoiceMasterRes.paypalEmail ?? DEFAULT_BANK.paypalEmail,
          bankGSTIN: invoiceMasterRes.fromGSTIN ?? DEFAULT_BANK.bankGSTIN,
          sacCode: DEFAULT_BANK.sacCode,
          panNo: invoiceMasterRes.panNo ?? DEFAULT_BANK.panNo,
          accountHolderName: invoiceMasterRes.accountHolderName ?? DEFAULT_BANK.accountHolderName,
          accountNumber: invoiceMasterRes.accountNumber ?? DEFAULT_BANK.accountNumber,
          bankName: invoiceMasterRes.bankName ?? DEFAULT_BANK.bankName,
          branchAddress: invoiceMasterRes.branchAddress ?? DEFAULT_BANK.branchAddress,
          ifscCode: invoiceMasterRes.ifscCode ?? DEFAULT_BANK.ifscCode,
          swiftCode: invoiceMasterRes.swiftCode ?? DEFAULT_BANK.swiftCode,
          micrCode: invoiceMasterRes.micrCode ?? DEFAULT_BANK.micrCode,
          accountType: invoiceMasterRes.accountType ?? DEFAULT_BANK.accountType,
          payoneerEmail: invoiceMasterRes.payoneerEmail ?? DEFAULT_BANK.payoneerEmail,
        } : DEFAULT_BANK;

        if (isEditMode) {
          const inv = await getInvoice(editId);
          setFormData({
            invoiceNumber: inv.invoiceNumber || '',
            invoiceDate: inv.invoiceDate ? inv.invoiceDate.split('T')[0] : '',
            supplierNo: inv.supplierNo || 'N/A',
            fromCompany: inv.fromCompany || masterFrom.fromCompany,
            fromAddress: inv.fromAddress || masterFrom.fromAddress,
            fromPhone: inv.fromPhone || masterFrom.fromPhone,
            fromEmail: inv.fromEmail || masterFrom.fromEmail,
            fromWebsite: inv.fromWebsite || masterFrom.fromWebsite,
            fromGSTIN: inv.fromGSTIN || masterFrom.fromGSTIN,
            client: inv.client?._id || inv.client || '',
            billToCompany: inv.billToCompany || '',
            billToAddress: inv.billToAddress || '',
            billToEmail: inv.billToEmail || '',
            billToPhone: inv.billToPhone || '',
            billToGSTIN: inv.billToGSTIN || '',
            items: inv.items && inv.items.length > 0
              ? [...linkItems(inv.items, inv.project?._id || inv.project), ...EMPTY_ITEMS.slice(inv.items.length)]
              : EMPTY_ITEMS.map((item) => ({ ...item })),
            gstEnabled: inv.gstEnabled || false,
            cgstPercent: inv.cgstPercent ?? 9,
            sgstPercent: inv.sgstPercent ?? 9,
            igstPercent: inv.igstPercent ?? 18,
            currency: inv.currency || 'INR',
            status: inv.status || 'Pending',
            project: inv.project?._id || inv.project || '',
            bankGSTIN: inv.bankGSTIN || masterBank.bankGSTIN,
            sacCode: inv.sacCode || masterBank.sacCode,
            panNo: inv.panNo || masterBank.panNo,
            accountHolderName: inv.accountHolderName || masterBank.accountHolderName,
            accountNumber: inv.accountNumber || masterBank.accountNumber,
            bankName: inv.bankName || masterBank.bankName,
            branchAddress: inv.branchAddress || masterBank.branchAddress,
            ifscCode: inv.ifscCode || masterBank.ifscCode,
            swiftCode: inv.swiftCode || masterBank.swiftCode,
            micrCode: inv.micrCode || masterBank.micrCode,
            accountType: inv.accountType || masterBank.accountType,
            paypalEmail: inv.paypalEmail || masterBank.paypalEmail,
            payoneerEmail: inv.payoneerEmail ?? masterBank.payoneerEmail,
          });
        } else {
          setFormData((prev) => ({
            ...prev,
            ...masterFrom,
            ...masterBank,
          }));
          try {
            const { invoiceNumber } = await getNextInvoiceNumber();
            setFormData((prev) => ({ ...prev, invoiceNumber }));
          } catch {
            // fallback
          }
          // Opened from a delivered project: fill in its client and line item.
          const project = projectsRes.find((p) => p._id === forProjectId);
          if (project) {
            const client = clientsRes.find((c) => c._id === (project.client?._id || project.client));
            setFormData((prev) => ({
              ...prev,
              ...billTo(client),
              items: prev.items.map((item, i) => (i === 0 ? { ...item, ...projectLine(project) } : item)),
            }));
          }
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchAll();
  }, [editId, isEditMode, forProjectId]);

  // When client changes, auto-fill Bill To fields
  const handleClientChange = (clientId) => {
    const selected = clients.find((c) => c._id === clientId);
    setFormData((prev) => ({
      ...prev,
      ...billTo(selected),
      // The lines already added belong to the previous client's projects.
      items: prev.items.map((item) => ({ ...item, project: null })),
    }));
  };

  // When project changes, auto-fill particulars and amount into the next empty row
  const [selectedProjectId, setSelectedProjectId] = useState('');

  const handleProjectChange = (projectId) => {
    if (!projectId) {
      setSelectedProjectId('');
      return;
    }

    const selectedProject = projects.find((p) => p._id === projectId);
    
    if (selectedProject) {
      const newItems = [...formData.items];
      
      // Find the first empty row
      let emptyIndex = newItems.findIndex(item => item.particulars.trim() === '' && (!item.amount || Number(item.amount) === 0));
      
      if (emptyIndex === -1) {
        // No empty row found, append a new one
        emptyIndex = newItems.length;
        newItems.push({ sNo: emptyIndex + 1, particulars: '', amount: 0 });
      }

      newItems[emptyIndex] = {
        ...newItems[emptyIndex],
        ...projectLine(selectedProject),
      };

      setFormData((prev) => ({
        ...prev,
        items: newItems
      }));
      
      // Reset dropdown so they can pick another project
      setSelectedProjectId('');
    }
  };

  // Same state as our GSTIN -> CGST + SGST, otherwise IGST (see lib/gst.js).
  // The Bill-To GSTIN wins over the client's state field when both are present.
  const selectedClient = clients.find((c) => c._id === formData.client);
  const clientProjects = sortAlpha(
    projects.filter((p) => p.client === formData.client || p.client?._id === formData.client),
    (p) => (p.isProgramGroup ? p.programName : p.projectName)
  );
  const sameState = isSameState({
    supplierGstin: formData.fromGSTIN,
    gstin: formData.billToGSTIN || selectedClient?.gstIn,
    state: selectedClient?.state,
    country: selectedClient?.country,
  });

  // Calculate totals
  const subtotal = formData.items.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  const { cgstAmount, sgstAmount, igstAmount, taxAmount } = calcGst(subtotal, formData, sameState);
  const totalAmount = subtotal + taxAmount;

  // Item handlers
  const handleItemChange = (index, field, value) => {
    const updated = [...formData.items];
    updated[index] = { ...updated[index], [field]: field === 'amount' ? Number(value) || 0 : value };
    // Emptying a line takes its project off the invoice.
    if (field === 'particulars' && !value.trim()) updated[index].project = null;
    setFormData((prev) => ({ ...prev, items: updated }));
  };

  const addItemRow = () => {
    setFormData((prev) => ({
      ...prev,
      items: [...prev.items, { sNo: prev.items.length + 1, particulars: '', amount: 0 }],
    }));
  };

  const removeItemRow = (index) => {
    if (formData.items.length <= 1) return;
    const updated = formData.items.filter((_, i) => i !== index).map((item, i) => ({ ...item, sNo: i + 1 }));
    setFormData((prev) => ({ ...prev, items: updated }));
  };

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  // Submit
  const handleSubmit = async () => {
    if (!formData.billToCompany.trim()) {
      alert('Please select a client (Bill To)');
      return;
    }

    const payload = {
      ...formData,
      // An untouched preview is left out so the server issues the next free number.
      invoiceNumber: isEditMode || numberEdited ? formData.invoiceNumber.trim() : undefined,
      subtotal,
      cgstAmount,
      sgstAmount,
      igstAmount,
      totalAmount,
      project: undefined, // the server takes it from the line items
      items: formData.items
        .filter((item) => item.particulars.trim() || item.amount > 0)
        .map((item) => ({ ...item, project: item.project || null })),
    };

    try {
      setSaving(true);
      if (isEditMode) {
        await updateInvoice(editId, payload);
        alert('Invoice updated successfully!');
      } else {
        await createInvoice(payload);
        alert('Invoice created successfully!');
      }
      navigate('/invoice');
    } catch (err) {
      console.error(err);
      alert(err?.response?.data?.message || 'Failed to save invoice.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
          <p className="text-sm font-semibold text-slate-500">Loading invoice…</p>
        </div>
      </div>
    );
  }

  const cellInput = 'w-full px-2 py-1 bg-white border border-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-indigo-400';

  return (
    <div className="min-h-screen bg-white text-slate-900 pb-20">
      <div className="max-w-[1100px] mx-auto px-4 md:px-6 pt-3 pb-6 space-y-6">

        {/* Back + Title */}
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => navigate('/invoice')}
            className="p-2 bg-white border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50 transition-all shadow-sm"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-xl font-black text-slate-800 tracking-tight">
            {isEditMode ? 'Edit Invoice' : 'Create Invoice'}
          </h1>
        </div>

        {/* ── INVOICE DOCUMENT ── */}
        <InvoiceSheet title="INVOICE">

          {/* Date / Invoice # / Supplier */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-8 gap-y-5 mb-8">
            <Field label="Date">
              <input
                type="date"
                value={formData.invoiceDate}
                onChange={(e) => handleInputChange('invoiceDate', e.target.value)}
                className={cellInput}
              />
            </Field>
            <Field label="Invoice #">
              <input
                type="text"
                value={formData.invoiceNumber}
                onChange={(e) => {
                  setNumberEdited(true);
                  handleInputChange('invoiceNumber', e.target.value);
                }}
                placeholder="Auto"
                className={`${cellInput} font-bold`}
              />
            </Field>
            <Field label="Supplier No.">
              <input
                type="text"
                value={formData.supplierNo}
                onChange={(e) => handleInputChange('supplierNo', e.target.value)}
                className={cellInput}
              />
            </Field>
          </div>

          {/* From / Bill To */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 mb-10">
            {/* FROM */}
            <div className="space-y-2">
              <p className="font-bold text-[#333333] mb-3">From:</p>
              <input
                type="text"
                value={formData.fromCompany}
                onChange={(e) => handleInputChange('fromCompany', e.target.value)}
                className="w-full font-extrabold text-slate-900 px-2 py-1 border border-slate-200 rounded text-sm focus:outline-none focus:ring-1 focus:ring-indigo-400"
                placeholder="Company Name"
              />
              <input
                type="text"
                value={formData.fromAddress}
                onChange={(e) => handleInputChange('fromAddress', e.target.value)}
                className="w-full text-slate-600 px-2 py-1 border border-slate-200 rounded text-sm focus:outline-none focus:ring-1 focus:ring-indigo-400"
                placeholder="Address"
              />
              <div className="flex items-center gap-2">
                <span className="text-slate-600 w-16 shrink-0">Phone:</span>
                <input
                  type="text"
                  value={formData.fromPhone}
                  onChange={(e) => handleInputChange('fromPhone', e.target.value)}
                  className="flex-1 px-2 py-1 border border-slate-200 rounded text-sm focus:outline-none focus:ring-1 focus:ring-indigo-400"
                  placeholder="Phone"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-slate-600 w-16 shrink-0">e-mail:</span>
                <input
                  type="text"
                  value={formData.fromEmail}
                  onChange={(e) => handleInputChange('fromEmail', e.target.value)}
                  className="flex-1 px-2 py-1 border border-slate-200 rounded text-sm text-blue-600 focus:outline-none focus:ring-1 focus:ring-indigo-400"
                  placeholder="Email"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-slate-600 w-16 shrink-0">Website:</span>
                <input
                  type="text"
                  value={formData.fromWebsite}
                  onChange={(e) => handleInputChange('fromWebsite', e.target.value)}
                  className="flex-1 px-2 py-1 border border-slate-200 rounded text-sm text-blue-600 focus:outline-none focus:ring-1 focus:ring-indigo-400"
                  placeholder="Website"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-slate-600 w-16 shrink-0">GSTIN:</span>
                <input
                  type="text"
                  value={formData.fromGSTIN}
                  onChange={(e) => handleInputChange('fromGSTIN', e.target.value)}
                  className="flex-1 px-2 py-1 border border-slate-200 rounded text-sm focus:outline-none focus:ring-1 focus:ring-indigo-400"
                  placeholder="GSTIN"
                />
              </div>
            </div>

            {/* BILL TO */}
            <div className="space-y-2">
              <p className="font-bold text-[#333333] mb-3">Bill to:</p>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-500">Select Client</label>
                <select
                  value={formData.client}
                  onChange={(e) => handleClientChange(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md shadow-sm focus:ring-2 focus:ring-indigo-500/20"
                >
                  <option value="">Select Client</option>
                  {clients.map((c) => (
                    <option key={c._id} value={c._id}>{c.name}</option>
                  ))}
                </select>
              </div>

              {/* Project Dropdown */}
              {formData.client && (
                <div className="space-y-1.5 mt-2">
                  <label className="block text-xs font-bold text-indigo-600">Add Project as Line Item</label>
                  <select
                    value={selectedProjectId}
                    onChange={(e) => handleProjectChange(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-indigo-50 border border-indigo-200 rounded-md shadow-sm focus:ring-2 focus:ring-indigo-500/20"
                  >
                    <option value="">
                      {clientProjects.length ? 'Select a Project to add...' : 'No projects found for this client'}
                    </option>
                    {clientProjects.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.isProgramGroup ? p.programName : p.projectName} {p.clientPO ? `(PO: ${p.clientPO})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 gap-1.5 mt-4">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-700 w-20 shrink-0">Company</span>
                  <input
                    type="text"
                    value={formData.billToCompany}
                    onChange={(e) => handleInputChange('billToCompany', e.target.value)}
                    className="flex-1 px-2 py-1 border border-slate-200 rounded text-sm"
                    placeholder="Company Name"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-700 w-20 shrink-0">Address:</span>
                  <input
                    type="text"
                    value={formData.billToAddress}
                    onChange={(e) => handleInputChange('billToAddress', e.target.value)}
                    className="flex-1 px-2 py-1 border border-slate-200 rounded text-sm"
                    placeholder="Address"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-700 w-20 shrink-0">Email:</span>
                  <input
                    type="text"
                    value={formData.billToEmail}
                    onChange={(e) => handleInputChange('billToEmail', e.target.value)}
                    className="flex-1 px-2 py-1 border border-slate-200 rounded text-sm"
                    placeholder="Email"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-700 w-20 shrink-0">Phone:</span>
                  <input
                    type="text"
                    value={formData.billToPhone}
                    onChange={(e) => handleInputChange('billToPhone', e.target.value)}
                    className="flex-1 px-2 py-1 border border-slate-200 rounded text-sm"
                    placeholder="Phone"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-700 w-20 shrink-0">GSTIN:</span>
                  <input
                    type="text"
                    value={formData.billToGSTIN}
                    onChange={(e) => handleInputChange('billToGSTIN', e.target.value)}
                    className="flex-1 px-2 py-1 border border-slate-200 rounded text-sm"
                    placeholder="GSTIN"
                  />
                </div>
                {selectedClient?.billingNotes && (
                  <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded p-2 whitespace-pre-wrap">
                    <b>Billing note (not printed):</b> {selectedClient.billingNotes}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* ── Items Table ── */}
          <div className="mb-8">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b border-[#777777]">
                    <th className="py-2.5 font-bold text-[#333333] pr-3 text-left w-12">No.</th>
                    <th className="py-2.5 font-bold text-[#333333] pr-3 text-left">Particulars</th>
                    <th className="py-2.5 font-bold text-[#333333] px-2 text-right w-36">Amount</th>
                    <th className="py-2.5 font-bold text-[#333333] w-10"></th>
                  </tr>
                </thead>
                <tbody>
                  {formData.items.map((item, idx) => (
                    <tr key={idx} className="border-b border-[#b5b5b5]">
                      <td className="py-1.5 pr-3">
                        {item.sNo}
                      </td>
                      <td className="py-1.5 pr-2">
                        <input
                          type="text"
                          value={item.particulars}
                          onChange={(e) => handleItemChange(idx, 'particulars', e.target.value)}
                          className={cellInput}
                          placeholder={idx === 0 ? 'PO No. / PM / Project Code / Words / Lang Pair / Rate / Fees' : ''}
                        />
                      </td>
                      <td className="py-1.5 pr-2">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.amount || ''}
                          onChange={(e) => handleItemChange(idx, 'amount', e.target.value)}
                          className={`${cellInput} text-right font-semibold`}
                          placeholder="0.00"
                        />
                      </td>
                      <td className="py-1.5 text-center">
                        <button
                          type="button"
                          onClick={() => removeItemRow(idx)}
                          disabled={formData.items.length <= 1}
                          className="text-rose-500 hover:text-rose-700 disabled:opacity-20 p-1"
                          title="Remove row"
                        >
                          <MinusCircle className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="pt-2">
              <button
                type="button"
                onClick={addItemRow}
                className="flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:text-indigo-800"
              >
                <Plus className="w-3.5 h-3.5" /> Add Row
              </button>
            </div>
          </div>

          {/* ── GST & Totals ── */}
          <div className="flex flex-col-reverse sm:flex-row gap-8 mb-10">
            {/* Left: GST Toggle */}
            <div className="flex-1 space-y-3">
              <label className="block text-sm font-bold text-slate-700">GST Applicable</label>
              <div className="flex items-center gap-6">
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="gstEnabled"
                    checked={formData.gstEnabled === true}
                    onChange={() => handleInputChange('gstEnabled', true)}
                    className="w-4 h-4 accent-indigo-600"
                  />
                  <span className="text-sm font-medium">Yes</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="gstEnabled"
                    checked={formData.gstEnabled === false}
                    onChange={() => handleInputChange('gstEnabled', false)}
                    className="w-4 h-4 accent-indigo-600"
                  />
                  <span className="text-sm font-medium">No</span>
                </label>
              </div>
              {formData.gstEnabled && (
                <div className="flex items-center gap-4 mt-2">
                  {sameState ? (
                    <>
                      <label className="flex items-center gap-2 text-sm font-bold text-slate-700">
                        CGST (%):
                        <input
                          type="number"
                          min="0"
                          value={formData.cgstPercent}
                          onChange={(e) => handleInputChange('cgstPercent', e.target.value)}
                          className="w-16 px-2 py-1 border border-slate-300 rounded text-center"
                        />
                      </label>
                      <label className="flex items-center gap-2 text-sm font-bold text-slate-700">
                        SGST (%):
                        <input
                          type="number"
                          min="0"
                          value={formData.sgstPercent}
                          onChange={(e) => handleInputChange('sgstPercent', e.target.value)}
                          className="w-16 px-2 py-1 border border-slate-300 rounded text-center"
                        />
                      </label>
                    </>
                  ) : (
                    <label className="flex items-center gap-2 text-sm font-bold text-slate-700">
                      IGST (%):
                      <input
                        type="number"
                        min="0"
                        value={formData.igstPercent}
                        onChange={(e) => handleInputChange('igstPercent', e.target.value)}
                        className="w-16 px-2 py-1 border border-slate-300 rounded text-center"
                      />
                    </label>
                  )}
                </div>
              )}

              {/* Status */}
              <div className="pt-3 space-y-1.5">
                <label className="block text-sm font-bold text-slate-700">Status</label>
                <select
                  value={formData.status}
                  onChange={(e) => handleInputChange('status', e.target.value)}
                  className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-md shadow-sm focus:ring-2 focus:ring-indigo-500/20"
                >
                  {Object.entries(INVOICE_LABELS).map(([status, label]) => (
                    <option key={status} value={status}>
                      {['Draft', 'Overdue'].includes(status) ? `${label} (${status})` : label}
                    </option>
                  ))}
                </select>
                <p className="m-0 text-xs text-slate-500">The projects on this invoice take the same status.</p>
              </div>
            </div>

            {/* Right: Totals Table */}
            <div className="w-full sm:max-w-xs">
              <table className="w-full border-collapse">
                <tbody>
                  {[
                    ['Subtotal', subtotal],
                    ...(sameState
                      ? [
                          [`CGST (${formData.cgstPercent}%)`, cgstAmount],
                          [`SGST (${formData.sgstPercent}%)`, sgstAmount],
                        ]
                      : [[`IGST (${formData.igstPercent}%)`, igstAmount]]),
                  ].map(([label, value]) => (
                    <tr key={label.split(' ')[0]} className="border-b border-[#b5b5b5] font-bold text-[#333333]">
                      <td className="py-2.5 pr-3 text-right">{label}</td>
                      <td className="py-2.5 pl-3 text-right whitespace-nowrap">
                        {formData.currency} {value.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                  <tr className="font-bold text-[#2f3bff]">
                    <td className="py-2.5 pr-3 text-right">Total (in {formData.currency})</td>
                    <td className="py-2.5 pl-3 text-right whitespace-nowrap">
                      {formData.currency} {totalAmount.toFixed(2)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* ── Bank Info Section ── */}
          <div>
              <div className="font-bold text-[#333333] pb-2 mb-4 border-b border-[#777777]">Bank info</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-8 gap-y-4">
                  {[
                    ['PAN No.', 'panNo'],
                    ['A/c holder\'s name:', 'accountHolderName'],
                    ['Account number:', 'accountNumber'],
                    ['Bank Name:', 'bankName'],
                    ['Branch Address:', 'branchAddress'],
                    ['IFSC code:', 'ifscCode'],
                    ['Swift Code:', 'swiftCode'],
                    ['MICR Code', 'micrCode'],
                    ['Account type:', 'accountType'],
                    ['PayPal:', 'paypalEmail'],
                    ['Payoneer:', 'payoneerEmail'],
                  ].map(([label, field]) => (
                    <Field key={field} label={label}>
                      <input
                        type="text"
                        value={formData[field]}
                        onChange={(e) => handleInputChange(field, e.target.value)}
                        className={cellInput}
                      />
                    </Field>
                  ))}
              </div>
          </div>

        </InvoiceSheet>

        {/* ── Action Buttons ── */}
        <div className="flex gap-3 pt-2">
          <button
            onClick={handleSubmit}
            disabled={saving}
            className="px-6 py-2.5 text-sm bg-[#3f5d9a] hover:bg-[#344d7e] text-white rounded-lg font-bold flex items-center gap-2 disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : isEditMode ? 'Save Changes' : 'Create Invoice'}
          </button>
          <button
            onClick={() => navigate('/invoice')}
            className="px-6 py-2.5 text-sm bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-bold"
          >
            Cancel
          </button>
        </div>
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800;900&display=swap');
        * { font-family: 'Outfit', sans-serif; }
        .invoice-doc, .invoice-doc * { font-family: Arial, Helvetica, sans-serif; }
      `}</style>
    </div>
  );
}
