// Read-only figures for the admin Report page.
//
//   GET /api/reports/clients?from&to&days
//   GET /api/reports/client-activity?days
//   GET /api/reports/projects?from&to
//   GET /api/reports/invoices?from&to
//
// from / to are "YYYY-MM-DD" and optional. days is how long without a project
// makes a client inactive (default 30).
import express from "express";
import Client from "../models/Client.js";
import Project, { withClientStatus } from "../models/Project.js";
import Invoice from "../models/Invoice.js";
import { clientActivity, clientReport, projectReport, invoiceReport } from "../utils/reports.js";

const router = express.Router();

const badRequest = (message) => Object.assign(new Error(message), { status: 400 });

const readDay = (value, name) => {
  if (value === undefined || value === "") return "";
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw badRequest(`${name} must be YYYY-MM-DD`);
  return value;
};
const readRange = ({ from, to }) => ({ from: readDay(from, "from"), to: readDay(to, "to") });

const readDays = ({ days = "30" }) => {
  const n = Number(days);
  if (!Number.isInteger(n) || n < 1) throw badRequest("days must be a whole number, 1 or more");
  return n;
};

const loadClients = () =>
  Client.find()
    .select("name membershipCode status country currency email phone registrationDate createdAt")
    .sort({ createdAt: -1 })
    .lean();

const loadProjects = async () => {
  const projects = await Project.find()
    .select(
      "projectId projectName client status projectStatus pmStatus pmDeliveredAt receivingDate createdAt dueDate deadline amount targets.tasks.fees targets.tasks.currency"
    )
    .populate("client", "name currency")
    .sort({ createdAt: -1 })
    .lean();
  return projects.map(withClientStatus);
};

const loadInvoices = () =>
  Invoice.find()
    .select("invoiceNumber invoiceDate createdAt client billToCompany status currency subtotal cgstAmount sgstAmount igstAmount totalAmount")
    .populate("client", "name")
    .sort({ createdAt: -1 })
    .lean();

// Express 4 does not catch a rejected handler by itself.
const report = (build) => async (req, res, next) => {
  try {
    res.json(await build(req.query));
  } catch (error) {
    next(error);
  }
};

router.get(
  "/clients",
  report(async (query) => {
    const range = readRange(query);
    const days = readDays(query);
    const [clients, projects, invoices] = await Promise.all([loadClients(), loadProjects(), loadInvoices()]);
    return clientReport(clients, projects, invoices, range, days);
  })
);

router.get(
  "/client-activity",
  report(async (query) => {
    const days = readDays(query);
    const [clients, projects, invoices] = await Promise.all([loadClients(), loadProjects(), loadInvoices()]);
    return { activity: clientActivity(clients, projects, invoices, days) };
  })
);

router.get(
  "/projects",
  report(async (query) => {
    const range = readRange(query);
    return projectReport(await loadProjects(), range);
  })
);

router.get(
  "/invoices",
  report(async (query) => {
    const range = readRange(query);
    return invoiceReport(await loadInvoices(), range);
  })
);

export default router;
