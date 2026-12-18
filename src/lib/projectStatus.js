// Client-side workflow shown in the Admin, Sales and invoice screens. The rules
// live in Backend/src/utils/workflowStatus.js; keep these names in step with it.
export const STATUS = {
  ADDED: 'Project Added',
  IN_PROGRESS: 'In Progress',
  DELIVERED: 'Delivered to Client',
  TO_INVOICE: 'Invoice to client',
  UNPAID: 'Invoiced - Payment not received',
  PAID: 'Invoiced - Payment received',
};
export const PROJECT_STATUSES = Object.values(STATUS);

// A project being entered now: the later stages need a PM or an invoice first.
export const NEW_PROJECT_STATUSES = [STATUS.ADDED, STATUS.DELIVERED, STATUS.TO_INVOICE];

// From "Delivered to Client" on, the work itself is done.
export const isProjectDone = (status) => PROJECT_STATUSES.indexOf(status) >= 2;

// Options for a status dropdown, keeping an older value that is still stored.
export const statusOptions = (current) =>
  !current || PROJECT_STATUSES.includes(current) ? PROJECT_STATUSES : [current, ...PROJECT_STATUSES];

const STYLES = {
  [STATUS.ADDED]: 'bg-slate-50 text-slate-600 border-slate-200',
  [STATUS.IN_PROGRESS]: 'bg-indigo-50 text-indigo-700 border-indigo-100',
  [STATUS.DELIVERED]: 'bg-sky-50 text-sky-700 border-sky-100',
  [STATUS.TO_INVOICE]: 'bg-violet-50 text-violet-700 border-violet-100',
  [STATUS.UNPAID]: 'bg-amber-50 text-amber-700 border-amber-100',
  [STATUS.PAID]: 'bg-emerald-50 text-emerald-700 border-emerald-100',
  'On Hold': 'bg-amber-50 text-amber-700 border-amber-100',
};
export const projectStatusStyle = (status) => STYLES[status] || STYLES[STATUS.ADDED];

/* ---------------- Client invoices (Accounts Receivable) ---------------- */

// The stage a client invoice's own status stands for.
export const INVOICE_LABELS = {
  Draft: STATUS.TO_INVOICE,
  Pending: STATUS.UNPAID,
  Overdue: STATUS.UNPAID,
  Paid: STATUS.PAID,
};
export const invoiceLabel = (status) => INVOICE_LABELS[status] || STATUS.UNPAID;

// Projects an invoice bills. Older invoices only have the single `project` field.
export const invoiceProjectIds = (invoice) => {
  const fromItems = (invoice.items || []).map((i) => i.project).filter(Boolean);
  return (fromItems.length ? fromItems : [invoice.project].filter(Boolean)).map((p) => String(p._id || p));
};
