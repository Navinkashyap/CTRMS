import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Printer, FileText } from 'lucide-react';
import { getInvoice } from '../lib/invoiceApi';
import { invoiceLabel } from '../lib/projectStatus';
import { useAutoRefresh } from '../lib/useAutoRefresh';
import InvoiceSheet, { Field } from '../components/InvoiceSheet';

export default function ViewInvoice() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [invoice, setInvoice] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchInvoice = async () => {
      try {
        const data = await getInvoice(id);
        setInvoice(data);
      } catch (err) {
        console.error('Failed to fetch invoice:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchInvoice();
  }, [id]);

  useAutoRefresh(async () => setInvoice(await getInvoice(id)), { enabled: Boolean(invoice) });

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
      </div>
    );
  }

  if (!invoice) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-500 font-medium">
        Invoice not found.
      </div>
    );
  }

  return (
    <div className="font-sans text-slate-900 min-h-screen bg-[#fafbfc] px-4 sm:px-8 pt-2 pb-10 animate-in fade-in duration-500">
      <div className="max-w-[1200px] mx-auto space-y-3">
        
        {/* Modern Header Section (Sticky / Non-scrollable) */}
        <div className="sticky top-0 z-30 bg-[#fafbfc]/95 backdrop-blur-md pt-1 pb-1.5 print:hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 sm:px-6 rounded-3xl border border-slate-100 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)]">
            <div className="flex items-center gap-3.5">
              <button
                onClick={() => navigate(-1)}
                className="p-2.5 bg-slate-50 hover:bg-slate-100 text-slate-600 hover:text-indigo-600 rounded-2xl border border-slate-200 transition-all group shrink-0"
                title="Back to Invoices"
              >
                <ArrowLeft className="w-5 h-5 group-hover:-translate-x-0.5 transition-transform" />
              </button>
              <div className="space-y-1">
                <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight bg-gradient-to-r from-slate-900 via-blue-800 to-indigo-900 bg-clip-text text-transparent flex items-center gap-2.5">
                  Invoice Details
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider text-indigo-700 bg-indigo-50 border border-indigo-200">
                    {invoice.invoiceNumber}
                  </span>
                </h1>
                <p className="text-slate-500 text-xs sm:text-sm font-medium tracking-wide">
                  Invoice details, billing breakdown, and payment status
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => window.print()}
                aria-label="Print Invoice"
                title="Print Invoice"
                className="flex items-center gap-2 px-3 sm:px-6 py-2.5 bg-indigo-600 text-white rounded-2xl text-sm font-semibold shadow-[0_4px_12px_-2px_rgba(79,70,229,0.3)] hover:bg-indigo-700 transition-all active:scale-95 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span className="hidden sm:inline">Print Invoice</span>
              </button>
            </div>
          </div>
        </div>

        {/* INVOICE PAPER */}
        <InvoiceSheet
          title="INVOICE"
          number={`Invoice # ${invoice.invoiceNumber}`}
          details={[
            ['Date', invoice.invoiceDate ? new Date(invoice.invoiceDate).toLocaleDateString('en-IN') : 'N/A'],
            ['Supplier No.', invoice.supplierNo || 'N/A'],
            ['Status', invoiceLabel(invoice.status)],
          ]}
        >
          {/* From & Bill To */}
          <div className="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-8 mb-10">
            <div>
              <div className="font-bold text-[#333333] mb-3">From</div>
              <div className="font-medium">{invoice.fromCompany}</div>
              <div className="text-[#444444]">{invoice.fromAddress}</div>
              <div className="text-[#444444]">Phone: {invoice.fromPhone}</div>
              <div className="text-[#444444] break-all">Email: {invoice.fromEmail}</div>
              <div className="text-[#444444]">Website: {invoice.fromWebsite}</div>
              <div className="text-[#444444]">GSTIN: {invoice.fromGSTIN}</div>
            </div>
            <div>
              <div className="font-bold text-[#333333] mb-3">Bill To</div>
              <div className="font-medium">{invoice.billToCompany}</div>
              {invoice.billToAddress && <div className="text-[#444444] whitespace-pre-wrap">{invoice.billToAddress}</div>}
              {invoice.billToPhone && <div className="text-[#444444]">Phone: {invoice.billToPhone}</div>}
              {invoice.billToEmail && <div className="text-[#444444] break-all">Email: {invoice.billToEmail}</div>}
              {invoice.billToGSTIN && <div className="text-[#444444]">GSTIN: {invoice.billToGSTIN}</div>}
            </div>
          </div>

          {/* Items & totals */}
          <table className="w-full border-collapse text-[12px]">
            <thead>
              <tr className="border-b border-[#777777] text-[#333333]">
                <th className="py-2.5 pr-4 text-left font-bold w-12">No.</th>
                <th className="py-2.5 pr-4 text-left font-bold">Particulars</th>
                <th className="py-2.5 pl-3 text-right font-bold w-32">Amount</th>
              </tr>
            </thead>
            <tbody>
              {invoice.items && invoice.items.length > 0 ? (
                invoice.items.map((item, idx) => (
                  <tr key={item._id || idx} className="border-b border-[#b5b5b5] align-top">
                    <td className="py-2.5 pr-4">{item.sNo || idx + 1}</td>
                    <td className="py-2.5 pr-4">{item.particulars}</td>
                    <td className="py-2.5 pl-3 text-right whitespace-nowrap">
                      {invoice.currency} {item.amount.toFixed(2)}
                    </td>
                  </tr>
                ))
              ) : (
                <tr className="border-b border-[#b5b5b5]">
                  <td colSpan="3" className="py-6 text-center text-slate-500">No items found in this invoice.</td>
                </tr>
              )}

              {[
                ['Subtotal', invoice.subtotal || 0],
                invoice.gstEnabled && invoice.cgstAmount > 0 && [`CGST (${invoice.cgstPercent}%)`, invoice.cgstAmount],
                invoice.gstEnabled && invoice.sgstAmount > 0 && [`SGST (${invoice.sgstPercent}%)`, invoice.sgstAmount],
                invoice.gstEnabled && invoice.igstAmount > 0 && [`IGST (${invoice.igstPercent}%)`, invoice.igstAmount],
              ]
                .filter(Boolean)
                .map(([label, value]) => (
                  <tr key={label} className="border-b border-[#b5b5b5] font-bold text-[#333333]">
                    <td colSpan="2" className="py-2.5 pr-3 text-right">{label}</td>
                    <td className="py-2.5 pl-3 text-right whitespace-nowrap">
                      {invoice.currency} {value.toFixed(2)}
                    </td>
                  </tr>
                ))}
              <tr className="font-bold text-[#2f3bff]">
                <td colSpan="2" className="py-2.5 pr-3 text-right">Total</td>
                <td className="py-2.5 pl-3 text-right whitespace-nowrap">
                  {invoice.currency} {(invoice.totalAmount || 0).toFixed(2)}
                </td>
              </tr>
            </tbody>
          </table>

          {/* Bank Info */}
          <div className="mt-10">
            <div className="font-bold text-[#333333] pb-2 mb-4 border-b border-[#777777]">Bank Information</div>
            <table className="border-collapse">
              <tbody>
                {[
                  ['A/c Name', invoice.accountHolderName],
                  ['Account No', invoice.accountNumber],
                  ['Account Type', invoice.accountType],
                  ['Bank Name', invoice.bankName],
                  ['Branch', invoice.branchAddress],
                  ['IFSC Code', invoice.ifscCode],
                  ['Swift Code', invoice.swiftCode],
                  ['MICR Code', invoice.micrCode],
                  ['PayPal', invoice.paypalEmail],
                  ['Payoneer', invoice.payoneerEmail],
                  ['PAN No.', invoice.panNo],
                ]
                  .filter(([, value]) => value)
                  .map(([label, value]) => (
                    <tr key={label} className="align-top">
                      <td className="py-0.5 pr-8 font-bold text-[#333333] whitespace-nowrap">{label}</td>
                      <td className="py-0.5 break-words">{value}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>

          <div className="mt-8">
            <Field label="Notes / Terms">
              Please review all details before processing payment. Thank you for doing business with us!
            </Field>
          </div>
        </InvoiceSheet>

      </div>

      <style>{`
        @media print {
          * {
            -webkit-print-color-adjust: exact !important;
            color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body {
            background-color: white !important;
          }
          .print\\:hidden {
            display: none !important;
          }
          .min-h-screen {
            min-height: auto !important;
            background: white !important;
            padding-bottom: 0 !important;
          }
          .max-w-5xl {
            max-width: 100% !important;
            padding: 0 !important;
          }
          nav, aside, header { 
            display: none !important; 
          }
        }
      `}</style>
    </div>
  );
}
