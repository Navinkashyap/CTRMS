import React from "react";

// Shared document layout for every invoice screen. Matches the Purchase Order
// sheet (VendorPOView): logo left, title + blue bar right, bold labels and thin
// grey table rules.
export default function InvoiceSheet({ title, number, details = [], children }) {
  return (
    <div
      className="invoice-doc bg-white w-full max-w-[820px] mx-auto p-6 sm:p-14 shadow-lg border border-slate-200 text-[#222222] text-[12px] leading-[1.45] print:max-w-full print:p-0 print:shadow-none print:border-none"
      style={{
        fontFamily: "Arial, Helvetica, sans-serif",
        WebkitPrintColorAdjust: "exact",
        printColorAdjust: "exact",
      }}
    >
      <div className="flex items-center justify-between gap-4 mb-12">
        <img src="/images/perfectrans-logo.png" alt="Perfectrans" className="h-20 sm:h-32 w-auto object-contain" />
        <div className="flex items-start justify-end gap-4">
          <div className="text-right">
            <h1 className="text-[19px] sm:text-[21px] leading-6 font-bold tracking-wide text-[#333333] m-0 uppercase">{title}</h1>
            {number && <div className="mt-2 text-[13px] font-bold text-[#333333]">{number}</div>}
            {details.map(([label, value]) => (
              <div key={label} className="mt-1">
                <span className="font-bold text-[#333333]">{label}:</span> {value}
              </div>
            ))}
          </div>
          <div className="w-11 sm:w-14 h-4 mt-1 bg-[#2f3bff] -mr-6 sm:-mr-14 print:mr-0 shrink-0"></div>
        </div>
      </div>
      {children}
    </div>
  );
}

export function Field({ label, children, className = "" }) {
  return (
    <div className={className}>
      <div className="font-bold text-[#333333] mb-0.5">{label}</div>
      <div className="text-[#222222] break-words">{children}</div>
    </div>
  );
}
