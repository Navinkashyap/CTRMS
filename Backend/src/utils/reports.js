// Figures behind the admin Report page, worked out from the same records the
// Clients, Projects and Invoice lists show. Pure functions only, no database.
// Amounts in different currencies are never added together: every money row
// carries its currency.
import { CLIENT_STATUS, CLIENT_DONE_STATUSES } from "./workflowStatus.js";

// Calendar days are Indian days, whatever timezone the server runs in.
const indianDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

// "YYYY-MM-DD" ('' when there is no usable date).
export const dayOf = (value) => {
  if (!value) return "";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "" : indianDay.format(d);
};

const daysBetween = (from, to) => Math.round((new Date(to) - new Date(from)) / 86400000);

const monthLabel = (month) => {
  if (!month) return "No date";
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
};

const inRange = (value, { from, to }) => {
  if (!from && !to) return true;
  const day = dayOf(value);
  return Boolean(day) && (!from || day >= from) && (!to || day <= to);
};

const currencyCode = (value) => String(value || "").trim().toUpperCase() || "INR";

const clientDate = (c) => c.registrationDate || c.createdAt;
const projectDate = (p) => p.receivingDate || p.createdAt;
const invoiceDate = (i) => i.invoiceDate || i.createdAt;
const idOf = (ref) => String(ref?._id || ref || "");

// Task fees per currency, else the project's flat amount: the same figure an
// invoice raised from the project starts with (before tax).
function projectValues(project) {
  const fallback = currencyCode(project.client?.currency);
  const values = {};
  (project.targets || []).forEach((target) => {
    (target.tasks || []).forEach((task) => {
      const fees = Number(task.fees) || 0;
      if (!fees) return;
      const c = currencyCode(task.currency || fallback);
      values[c] = (values[c] || 0) + fees;
    });
  });
  if (!Object.keys(values).length && Number(project.amount)) values[fallback] = Number(project.amount);
  return values;
}

// The label an invoice's own status stands for.
const invoiceLabel = (status) =>
  ({ Draft: CLIENT_STATUS.TO_INVOICE, Paid: CLIENT_STATUS.PAID })[status] || CLIENT_STATUS.UNPAID;

// One invoice as money: drafts are not billed yet, so they add nothing.
function invoiceMoney(invoice) {
  const draft = invoice.status === "Draft";
  const billed = draft ? 0 : Number(invoice.totalAmount) || 0;
  const paid = invoice.status === "Paid";
  const tax = (key) => (draft ? 0 : Number(invoice[key]) || 0);
  return {
    currency: currencyCode(invoice.currency),
    billed,
    received: paid ? billed : 0,
    outstanding: paid ? 0 : billed,
    taxable: tax("subtotal"),
    cgst: tax("cgstAmount"),
    sgst: tax("sgstAmount"),
    igst: tax("igstAmount"),
  };
}

// Rows keyed by `key`, created on first use.
const grouper = () => {
  const map = new Map();
  return {
    get(key, create) {
      if (!map.has(key)) map.set(key, create());
      return map.get(key);
    },
    rows: () => [...map.values()],
  };
};

const countBy = (items, keyOf) => {
  const groups = grouper();
  items.forEach((item) => {
    const raw = String(keyOf(item) || "").trim() || "Not set";
    // "poland" and "Poland" are one row
    const row = groups.get(raw.toLowerCase(), () => ({ key: raw.toLowerCase(), name: raw, count: 0 }));
    row.count += 1;
  });
  return groups
    .rows()
    .map((row) => ({ ...row, share: (row.count / items.length) * 100 }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
};

const invoiceClient = (invoice) => ({
  id: idOf(invoice.client) || invoice.billToCompany || "",
  name: invoice.client?.name || invoice.billToCompany || "No client",
});

// Active = sent a project in the last `days` days. Inactive = did not (or never
// sent one). Latest project first. `pending` is what the client still owes on
// issued invoices. Counted from today, whatever period the report shows.
export function clientActivity(clients, projects, invoices, days, now = new Date()) {
  const today = dayOf(now);

  const lastProject = new Map();
  projects.forEach((p) => {
    const id = idOf(p.client);
    const day = dayOf(projectDate(p));
    if (id && day > (lastProject.get(id) || "")) lastProject.set(id, day);
  });

  const byName = new Map(clients.map((c) => [String(c.name || "").trim().toLowerCase(), idOf(c)]));
  const owed = new Map();
  invoices.forEach((inv) => {
    // older invoices carry only the billing name
    const id = idOf(inv.client) || byName.get(String(inv.billToCompany || "").trim().toLowerCase());
    const { currency, outstanding } = invoiceMoney(inv);
    if (!id || !outstanding) return;
    const pending = owed.get(id) || {};
    pending[currency] = (pending[currency] || 0) + outstanding;
    owed.set(id, pending);
  });

  const all = clients
    .map((c) => {
      const last = lastProject.get(idOf(c)) || "";
      return {
        key: idOf(c),
        name: c.name,
        last,
        daysSince: last ? daysBetween(last, today) : null,
        pending: owed.get(idOf(c)) || {},
      };
    })
    .sort((a, b) => b.last.localeCompare(a.last) || String(a.name).localeCompare(String(b.name)));

  const isInactive = (r) => r.daysSince === null || r.daysSince >= days;
  return [
    { key: "active", name: "Active", clients: all.filter((r) => !isInactive(r)) },
    { key: "inactive", name: "Inactive", clients: all.filter(isInactive) },
  ].map((r) => ({ ...r, count: r.clients.length, share: all.length ? (r.clients.length / all.length) * 100 : 0 }));
}

export function clientReport(clients, projects, invoices, range, days, now = new Date()) {
  const added = clients.filter((c) => inRange(clientDate(c), range));
  const distinct = (ids) => new Set(ids.filter(Boolean)).size;
  return {
    totalClients: clients.length,
    added: added.map((c) => ({
      key: idOf(c),
      membershipCode: c.membershipCode,
      name: c.name,
      status: c.status,
      country: c.country,
      currency: c.currency,
      email: c.email,
      phone: c.phone,
      addedOn: dayOf(clientDate(c)),
    })),
    byCountry: countBy(added, (c) => c.country),
    withProjects: distinct(projects.filter((p) => inRange(projectDate(p), range)).map((p) => idOf(p.client))),
    withInvoices: distinct(
      invoices.filter((i) => i.status !== "Draft" && inRange(invoiceDate(i), range)).map((i) => invoiceClient(i).id)
    ),
    activity: clientActivity(clients, projects, invoices, days, now),
  };
}

// `projects` must already carry the workflow status (withClientStatus).
export function projectReport(projects, range, now = new Date()) {
  const today = dayOf(now);
  const isDone = (status) => CLIENT_DONE_STATUSES.includes(status);

  const rows = projects
    .filter((p) => inRange(projectDate(p), range))
    .map((p) => {
      const due = dayOf(p.dueDate || p.deadline);
      const overdue = Boolean(due) && due < today && !isDone(p.status);
      return {
        key: idOf(p),
        projectId: p.projectId,
        name: p.projectName,
        client: p.client?.name || "No client",
        status: p.status,
        received: dayOf(projectDate(p)),
        due,
        overdue,
        lateDays: overdue ? daysBetween(due, today) : 0,
        values: projectValues(p),
      };
    });

  // count per group, with one value for every currency found in it
  const group = (keyOf, nameOf) => {
    const groups = grouper();
    rows.forEach((p) => {
      const g = groups.get(keyOf(p), () => ({ name: nameOf(p), sort: keyOf(p), count: 0, values: {} }));
      g.count += 1;
      Object.entries(p.values).forEach(([c, v]) => (g.values[c] = (g.values[c] || 0) + v));
    });
    return groups.rows();
  };

  return {
    rows,
    open: rows.filter((p) => !isDone(p.status)).length,
    done: rows.filter((p) => isDone(p.status)).length,
    toInvoice: rows.filter((p) => [CLIENT_STATUS.DELIVERED, CLIENT_STATUS.TO_INVOICE].includes(p.status)).length,
    overdue: rows.filter((p) => p.overdue).length,
    byStatus: group((p) => p.status, (p) => p.status).sort((a, b) => b.count - a.count),
    byClient: group((p) => p.client, (p) => p.client).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
    byMonth: group((p) => p.received.slice(0, 7), (p) => monthLabel(p.received.slice(0, 7))).sort((a, b) =>
      b.sort.localeCompare(a.sort)
    ),
  };
}

export function invoiceReport(invoices, range) {
  const list = invoices.filter((i) => inRange(invoiceDate(i), range));
  const issued = list.filter((i) => i.status !== "Draft");

  const rows = list.map((i) => ({
    key: idOf(i),
    number: i.invoiceNumber,
    date: dayOf(invoiceDate(i)),
    client: invoiceClient(i).name,
    status: invoiceLabel(i.status),
    currency: currencyCode(i.currency),
    subtotal: Number(i.subtotal) || 0,
    tax: (Number(i.cgstAmount) || 0) + (Number(i.sgstAmount) || 0) + (Number(i.igstAmount) || 0),
    total: Number(i.totalAmount) || 0,
  }));

  const sums = ["billed", "received", "outstanding", "taxable", "cgst", "sgst", "igst"];
  const group = (items, keyOf, nameOf) => {
    const groups = grouper();
    items.forEach((inv) => {
      const money = invoiceMoney(inv);
      const key = `${keyOf(inv)}|${money.currency}`;
      const g = groups.get(key, () => ({
        key,
        sort: keyOf(inv),
        name: nameOf(inv),
        currency: money.currency,
        count: 0,
        ...Object.fromEntries(sums.map((s) => [s, 0])),
      }));
      g.count += 1;
      sums.forEach((s) => (g[s] += money[s]));
    });
    return groups.rows();
  };

  const monthOf = (i) => dayOf(invoiceDate(i)).slice(0, 7);

  // Drafts appear here (with their draft amount) but in no billed figure.
  const statusGroups = grouper();
  rows.forEach((r) => {
    const key = `${r.status}|${r.currency}`;
    const g = statusGroups.get(key, () => ({ key, name: r.status, currency: r.currency, count: 0, total: 0 }));
    g.count += 1;
    g.total += r.total;
  });

  return {
    rows,
    issued: issued.length,
    drafts: list.length - issued.length,
    totals: group(issued, () => "", () => "Total"),
    byStatus: statusGroups.rows().sort((a, b) => a.name.localeCompare(b.name) || a.currency.localeCompare(b.currency)),
    byMonth: group(issued, monthOf, (i) => monthLabel(monthOf(i))).sort(
      (a, b) => b.sort.localeCompare(a.sort) || a.currency.localeCompare(b.currency)
    ),
    byClient: group(issued, (i) => invoiceClient(i).id, (i) => invoiceClient(i).name).sort(
      (a, b) => a.currency.localeCompare(b.currency) || b.outstanding - a.outstanding || b.billed - a.billed
    ),
  };
}
