// Links between a vendor invoice and the purchase orders (Jobs) it bills for.
import Job from "../../models/Job.js";

const cleanPo = (po) => String(po || "").replace(/^PO#/i, "").trim();

// Matches the jobs an invoice bills, from every place the vendor portal records
// them. Null when the invoice names none.
export function linkedJobsFilter(invoice) {
  const particulars = invoice.particulars || [];
  const ids = [invoice.job, ...(invoice.jobs || []), ...particulars.map((p) => p.jobId)]
    .filter(Boolean)
    .map(String)
    .filter((id) => /^[a-f\d]{24}$/i.test(id));
  const pos = particulars.map((p) => cleanPo(p.po)).filter((po) => po && po !== "—");

  const or = [];
  if (ids.length) or.push({ _id: { $in: [...new Set(ids)] } });
  if (pos.length) or.push({ po: { $in: [...new Set(pos)] } });
  if (!or.length) return null;
  // Never reach another vendor's jobs.
  return { $or: or, ...(invoice.vendorCode ? { vendorCode: invoice.vendorCode } : {}) };
}

const NOT_INVOICED = { invoiceId: null, paymentStatus: "Not Invoiced" };

// Best-effort: the invoice itself is already saved.
export async function syncJobsFromInvoice(invoice) {
  const filter = linkedJobsFilter(invoice);
  if (!filter) return;
  try {
    const invoiceId = invoice.invoiceNo || String(invoice._id);
    await Job.updateMany(filter, {
      invoiceId,
      paymentStatus: invoice.status === "Paid" ? "Paid" : "Invoiced",
    });
    // Tasks taken off the invoice can be invoiced again.
    if (invoice.vendorCode) {
      await Job.updateMany({ invoiceId, vendorCode: invoice.vendorCode, $nor: filter.$or }, NOT_INVOICED);
    }
  } catch (error) {
    console.error("Failed to sync jobs for invoice", invoice.invoiceNo, error.message);
  }
}

export async function releaseJobsOfInvoice(invoice) {
  const filter = linkedJobsFilter(invoice);
  if (!filter) return;
  try {
    await Job.updateMany(filter, NOT_INVOICED);
  } catch (error) {
    console.error("Failed to release jobs of invoice", invoice.invoiceNo, error.message);
  }
}

// Has the PM approved the fees of every task on the invoice?
// "approved" | "pending" | "unlinked" (no task to approve), plus the POs still waiting.
export async function feesApproval(invoice) {
  const filter = linkedJobsFilter(invoice);
  const jobs = filter ? await Job.find(filter).select("po feesApprovedAt").lean() : [];
  if (!jobs.length) return { state: "unlinked", waiting: [] };
  const waiting = jobs.filter((j) => !j.feesApprovedAt).map((j) => j.po);
  return { state: waiting.length ? "pending" : "approved", waiting };
}
