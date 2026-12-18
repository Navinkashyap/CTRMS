// Keeps a project's client-side status and its client invoices in step, whichever
// of the two is changed. The rules for the labels are in workflowStatus.js.
import Project from "../models/Project.js";
import Invoice from "../models/Invoice.js";
import { CLIENT_STATUS, CLIENT_STATUSES, CLIENT_INVOICED_STATUSES, clientStatusOf } from "./workflowStatus.js";

// Projects an invoice bills. Invoices saved before line items carried their own
// project only have the single `project` field.
export function invoiceProjectIds(invoice) {
  const fromItems = (invoice?.items || []).map((i) => i.project).filter(Boolean);
  const ids = fromItems.length ? fromItems : [invoice?.project].filter(Boolean);
  return [...new Set(ids.map((id) => String(id?._id || id)))];
}

async function invoicesOf(projectId) {
  const rows = await Invoice.find({ $or: [{ project: projectId }, { "items.project": projectId }] })
    .select("invoiceNumber status project items.project")
    .lean();
  return rows.filter((inv) => invoiceProjectIds(inv).includes(String(projectId)));
}

const issuedOnly = (invoices) => invoices.filter((inv) => inv.status !== "Draft");

// What the project's status should be given its invoices.
export function statusFromInvoices(current, invoices) {
  const issued = issuedOnly(invoices);
  if (issued.length) {
    return issued.every((inv) => inv.status === "Paid") ? CLIENT_STATUS.PAID : CLIENT_STATUS.UNPAID;
  }
  // The invoice was deleted or put back to draft, or a draft was started for delivered work.
  if (CLIENT_INVOICED_STATUSES.includes(current)) return CLIENT_STATUS.TO_INVOICE;
  if (invoices.length && current === CLIENT_STATUS.DELIVERED) return CLIENT_STATUS.TO_INVOICE;
  return current;
}

// Call after any invoice change. Best-effort: the invoice itself is already saved.
export async function syncProjectsFromInvoices(projectIds) {
  for (const id of new Set(projectIds.map(String))) {
    try {
      const project = await Project.findById(id).select("status projectStatus pmStatus").lean();
      if (!project) continue;
      const current = clientStatusOf(project);
      const next = statusFromInvoices(current, await invoicesOf(id));
      if (next !== current) await Project.updateOne({ _id: id }, { status: next, projectStatus: next });
    } catch (error) {
      console.error("Failed to sync project status from invoices:", error.message);
    }
  }
}

const refuse = (message) => Object.assign(new Error(message), { statusCode: 409 });

// Checks a status picked by Admin / Sales. Returns null when there is nothing to
// change, otherwise { status, apply } — call apply() once the project is saved.
export async function planClientStatus(project, requested) {
  if (!CLIENT_STATUSES.includes(requested)) return null;
  const current = clientStatusOf(project);
  if (requested === current) return null;

  const accepted = project.pmStatus === "Accepted";
  if (requested === CLIENT_STATUS.ADDED && accepted) {
    throw refuse("The PM has already accepted this project, so it can't go back to \"Project Added\".");
  }
  if (requested === CLIENT_STATUS.IN_PROGRESS && !accepted) {
    throw refuse("This project moves to \"In Progress\" by itself when the PM accepts it.");
  }

  const issued = issuedOnly(await invoicesOf(project._id));
  if (!CLIENT_INVOICED_STATUSES.includes(requested)) {
    if (issued.length) {
      throw refuse(`Invoice ${issued[0].invoiceNumber} is already issued for this project. Change or delete the invoice first.`);
    }
    return { status: requested, apply: async () => {} };
  }

  if (!issued.length) {
    throw refuse("No invoice is linked to this project yet. Create the invoice first.");
  }
  return {
    status: requested,
    apply: async () => {
      const paid = requested === CLIENT_STATUS.PAID;
      const changed = issued.filter((inv) => (inv.status === "Paid") !== paid);
      await Invoice.updateMany({ _id: { $in: changed.map((i) => i._id) } }, { status: paid ? "Paid" : "Pending" });
      // An invoice can bill several projects; they all follow it.
      await syncProjectsFromInvoices(changed.flatMap(invoiceProjectIds));
    },
  };
}

// A new project waits for the PM, unless it is entered after the work was delivered.
export const initialClientStatus = (requested) =>
  [CLIENT_STATUS.DELIVERED, CLIENT_STATUS.TO_INVOICE].includes(requested) ? requested : CLIENT_STATUS.ADDED;
