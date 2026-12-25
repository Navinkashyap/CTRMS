// Every status label shown in the Admin, Sales, PM, Vendor and Accounts portals
// is worked out here from the stored records, so two portals looking at the same
// project, task or invoice can't disagree. Pure functions only — no database.

/* ---------------- Client side: Admin / Sales / Accounts Receivable ---------------- */

export const CLIENT_STATUS = {
  ADDED: "Project Added",
  IN_PROGRESS: "In Progress",
  DELIVERED: "Delivered to Client",
  TO_INVOICE: "Invoice to client",
  UNPAID: "Invoiced - Payment not received",
  PAID: "Invoiced - Payment received",
};
export const CLIENT_STATUSES = Object.values(CLIENT_STATUS);

// From "Delivered to Client" on, the work itself is done.
export const CLIENT_DONE_STATUSES = CLIENT_STATUSES.slice(2);
export const CLIENT_INVOICED_STATUSES = [CLIENT_STATUS.UNPAID, CLIENT_STATUS.PAID];

const isLegacyCompleted = (p) => [p.projectStatus, p.status].some((s) => /^completed$/i.test(s || ""));

// The first two stages follow the PM's response; the rest are stored. Projects
// saved before this workflow ("Completed", "Not Started", ...) are mapped onto it.
export function clientStatusOf(project) {
  const stored = [project.projectStatus, project.status].find((s) => CLIENT_DONE_STATUSES.includes(s));
  if (stored) return stored;
  if ([project.projectStatus, project.status].includes("On Hold")) return "On Hold";
  return project.pmStatus === "Accepted" || isLegacyCompleted(project)
    ? CLIENT_STATUS.IN_PROGRESS
    : CLIENT_STATUS.ADDED;
}

// The PM has handed the files over, but nobody has delivered them to the client yet.
export const isPmDelivered = (project) => Boolean(project.pmDeliveredAt) || isLegacyCompleted(project);

/* ---------------- Vendor side: one purchase order (Job) ---------------- */

const wasSubmitted = (job) => Boolean(job.submittedAt) || job.reviewStatus === "Rejected";

export function pmTaskStatus(job) {
  switch (job.vendorStatus) {
    case "Cancelled":
      return "Task Cancelled";
    case "Accepted":
      return job.feesApprovedAt ? "Fees Approved" : "Delivery-Accepted";
    case "Changes Requested":
      return "Delivery-Rejected";
    case "Rejected":
      return wasSubmitted(job) ? "Delivery-Rejected" : "Rejected by Vendor";
    case "Pending":
    case "On Hold":
    case "In Progress":
    case "Completed":
      return "Vendors Assigned";
    default:
      return "Assign a Vendor";
  }
}

export function vendorTaskStatus(job) {
  switch (job.vendorStatus) {
    case "Pending":
      return "Accept / Reject";
    case "Completed":
      return "Finish";
    case "Accepted":
      if (job.paymentStatus === "Paid") return "Invoiced & Paid";
      return job.invoiceId || job.paymentStatus === "Invoiced" ? "Invoiced & Unpaid" : "Not invoiced";
    case "Changes Requested":
      return "Delivery-Rejected";
    case "Rejected":
      return wasSubmitted(job) ? "Delivery-Rejected" : "Rejected";
    case "Cancelled":
      return "Task Cancelled";
    default:
      return job.vendorStatus || ""; // "In Progress", "On Hold"
  }
}

/* ---------------- Vendor side: a whole project, as the PM sees it ---------------- */

const STAGES = ["Assign a Vendor", "Vendors Assigned", "Delivery-Accepted", "Fees Approved"];

// One task can be offered to several vendors; the offer that got furthest counts.
function taskStage(jobs) {
  const statuses = jobs.map(pmTaskStatus);
  if (statuses.includes("Delivery-Rejected")) return "Delivery-Rejected";
  const furthest = STAGES.filter((s) => statuses.includes(s)).pop();
  if (furthest) return furthest;
  return statuses.length && statuses.every((s) => s === "Task Cancelled") ? "Task Cancelled" : "Assign a Vendor";
}

// The project is only as far along as its slowest task.
export function pmProjectStatus(project, jobs) {
  if (!jobs.length) return "Accepted by PM";

  const left = new Set(jobs);
  const take = (match) => {
    const found = [...left].filter(match);
    found.forEach((j) => left.delete(j));
    return found;
  };

  const targets = project.targets || [];
  const stages = targets.flatMap((target, i) =>
    (target.tasks || []).map((task) =>
      taskStage(
        take(
          (j) =>
            j.taskId &&
            String(j.taskId) === String(task.id) &&
            (!j.targetId || targets.length === 1 || String(j.targetId) === String(target.id ?? i + 1))
        )
      )
    )
  );
  // POs raised by hand, not tied to a listed task.
  for (const job of left) if (!job.taskId) stages.push(taskStage([job]));

  if (stages.includes("Delivery-Rejected")) return "Delivery-Rejected";
  if (stages.includes("Assign a Vendor")) {
    const hasAssignedTask = stages.some((s) => s !== "Assign a Vendor" && s !== "Task Cancelled");
    return hasAssignedTask ? "Assignment Pending" : "Assign a Vendor";
  }
  return STAGES.find((s) => stages.includes(s)) || (stages.length ? "Task Cancelled" : "Accepted by PM");
}

/* ---------------- Vendor side: Accounts Payable ---------------- */

// Used until Admin saves a Pay Duration, and for invoices submitted before that
// setting existed.
export const DEFAULT_PAY_DURATION = { unit: "Days", duration: 45 };
const DAY_MS = 24 * 60 * 60 * 1000;
const indianDay = (date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(date);

// Each invoice keeps the duration that was in force when it was submitted.
const holdOf = (invoice) =>
  invoice.holdDuration
    ? { unit: invoice.holdUnit, duration: invoice.holdDuration }
    : DEFAULT_PAY_DURATION;

// "45-day" / "1-month"
export function holdLabel(invoice) {
  const { unit, duration } = holdOf(invoice);
  return `${duration}-${unit === "Months" ? "month" : "day"}`;
}

export function holdEnd(from, invoice) {
  const { unit, duration } = holdOf(invoice);
  const date = new Date(from);
  if (unit !== "Months") return new Date(date.getTime() + duration * DAY_MS);
  // Calendar months; 31 January + 1 month is the last day of February.
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + duration);
  const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(day, lastDay));
  return date;
}

// The hold runs from approval when Accounts approved the invoice, otherwise from
// the day the vendor submitted it.
export function payoutDueDate(invoice) {
  if (invoice.payoutDueDate) return new Date(invoice.payoutDueDate);
  const from =
    invoice.approvedAt || (invoice.status === "Approved" ? invoice.updatedAt : invoice.createdAt);
  return from ? holdEnd(from, invoice) : null;
}

// Compared by calendar day, so an invoice due today is payable all day.
export function isPayoutDue(invoice, now = new Date()) {
  const due = payoutDueDate(invoice);
  return Boolean(due) && indianDay(due) <= indianDay(now);
}

export function payableStatus(invoice, now = new Date()) {
  if (["Paid", "Rejected"].includes(invoice.status)) return invoice.status;
  return isPayoutDue(invoice, now) ? "Due today" : "Unpaid";
}
