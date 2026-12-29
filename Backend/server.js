import "dotenv/config";
import cors from "cors";
import express from "express";
import mongoose from "mongoose";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

import clientRoutes from "./src/routes/clientRoutes.js";
import vendorRoutes from "./src/routes/vendorRoutes.js";
import vendorTranslationServiceRoutes from "./src/routes/vendorTranslationServiceRoutes.js";
import projectManagerRoutes from "./src/routes/projectManagerRoutes.js";
import typeRoutes from "./src/routes/typeRoutes.js";
import membershipRoutes from "./src/routes/membershipRoutes.js";
import countryRoutes from "./src/routes/countryRoutes.js";
import stateRoutes from "./src/routes/stateRoutes.js";
import cityRoutes from "./src/routes/cityRoutes.js";
import serviceRoutes from "./src/routes/serviceRoutes.js";
import toolRoutes from "./src/routes/toolRoutes.js";
import currencyRoutes from "./src/routes/currencyRoutes.js";
import languageRoutes from "./src/routes/languageRoutes.js";
import motherTongueRoutes from "./src/routes/motherTongueRoutes.js";
import specializationRoutes from "./src/routes/specializationRoutes.js";
import qualityRoutes from "./src/routes/qualityRoutes.js";
import deadlineRoutes from "./src/routes/deadlineRoutes.js";
import departmentRoutes from "./src/routes/departmentRoutes.js";
import designationRoutes from "./src/routes/designationRoutes.js";
import payDurationRoutes from "./src/routes/payDurationRoutes.js";
import invoiceMasterRoutes from "./src/routes/invoiceMasterRoutes.js";
import contactRoutes from "./src/routes/contactRoutes.js";
import authRoutes from "./src/routes/authRoutes.js";
import projectRoutes from "./src/routes/projectRoutes.js";
import invoiceRoutes from "./src/routes/invoiceRoutes.js";
import unitRoutes from "./src/routes/unitRoutes.js";
import dashboardRoutes from "./src/routes/dashboardRoutes.js";
import evaluationRoutes from "./src/routes/evaluationRoutes.js";
import vmsAuthRoutes from "./src/VMS/routes/vmsAuthRoutes.js";
import vmsUserRoutes from "./src/VMS/routes/vmsUserRoutes.js";
import vmsRoleRoutes from "./src/VMS/routes/vmsRoleRoutes.js";
import vmsPMRoutes from "./src/VMS/routes/vmsPMRoutes.js";
import vmsProjectRoutes from "./src/VMS/routes/vmsProjectRoutes.js";
import vmsVendorRoutes from "./src/VMS/routes/vmsVendorRoutes.js";
import vmsVMRoutes from "./src/VMS/routes/vmsVMRoutes.js";
import vendorInvoiceRoutes from "./src/VMS/routes/vendorInvoiceRoutes.js";
import vmsAccountsRoutes from "./src/VMS/routes/vmsAccountsRoutes.js";
import jobRoutes from "./src/routes/jobRoutes.js";
import fileRoutes from "./src/routes/fileRoutes.js";
import salesRoutes from "./src/routes/salesRoutes.js";
import roleRoutes from "./src/routes/roleRoutes.js";
import actionRoutes from "./src/routes/actionRoutes.js";
import rolePermissionRoutes from "./src/routes/rolePermissionRoutes.js";
import systemUserRoutes from "./src/routes/systemUserRoutes.js";
import adminRoutes from "./src/routes/adminRoutes.js";
import reportRoutes from "./src/routes/reportRoutes.js";
import { backfillLanguageMasters } from "./src/utils/languageSync.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 5000;
const MONGODB_URI = process.env.MONGODB_URI;

// CORS is open to every origin. `origin: true` reflects the request's Origin
// header, which (unlike a literal "*") also works with credentials.
app.use(
  cors({
    origin: true,
    credentials: true,
  })
);
app.use(express.json());

const uploadDir = path.join(__dirname, "uploads");
try {
  fs.mkdirSync(uploadDir, { recursive: true });
} catch (error) {
  // Uploads go to S3; this folder only serves older files.
  console.error("Could not create uploads folder:", error.message);
}

app.use("/uploads", express.static(uploadDir));

// Why the database is unavailable, if it is. Only the error name is exposed
// publicly; the full error goes to the server log.
let dbError = null;
const isDbConnected = () => mongoose.connection.readyState === 1;

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    message: "Server is running",
    database: isDbConnected() ? "connected" : "disconnected",
    ...(isDbConnected() || !dbError ? {} : { databaseError: dbError }),
  });
});

// Answer clearly instead of letting requests hang while the database is down.
app.use("/api", (_req, res, next) => {
  if (isDbConnected()) return next();
  return res.status(503).json({ message: "Database is not connected. Please try again shortly." });
});

app.use("/api/files", fileRoutes);
app.use("/api/clients", clientRoutes);
app.use("/api/vendors", vendorRoutes);
app.use("/api/vendor-translation-services", vendorTranslationServiceRoutes);
app.use("/api/project-managers", projectManagerRoutes);
app.use("/api/types", typeRoutes);
app.use("/api/memberships", membershipRoutes);
app.use("/api/countries", countryRoutes);
app.use("/api/states", stateRoutes);
app.use("/api/cities", cityRoutes);
app.use("/api/services", serviceRoutes);
app.use("/api/tools", toolRoutes);
app.use("/api/currencies", currencyRoutes);
app.use("/api/languages", languageRoutes);
app.use("/api/mother-tongues", motherTongueRoutes);
app.use("/api/specializations", specializationRoutes);
app.use("/api/qualities", qualityRoutes);
app.use("/api/deadlines", deadlineRoutes);
app.use("/api/departments", departmentRoutes);
app.use("/api/designations", designationRoutes);
app.use("/api/pay-duration", payDurationRoutes);
app.use("/api/invoice-master", invoiceMasterRoutes);
app.use("/api/contacts", contactRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/invoices", invoiceRoutes);
app.use("/api/units", unitRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/evaluations", evaluationRoutes);
app.use("/api/jobs", jobRoutes);
app.use("/api/sales", salesRoutes);
app.use("/api/roles", roleRoutes);
app.use("/api/actions", actionRoutes);
app.use("/api/role-permissions", rolePermissionRoutes);
app.use("/api/users", systemUserRoutes);
app.use("/api/admins", adminRoutes);

// ─── VMS Routes ─────────────────────────────────────────────────────────────
app.use("/api/vms/auth", vmsAuthRoutes);
app.use("/api/vms/users", vmsUserRoutes);
app.use("/api/vms/roles", vmsRoleRoutes);
app.use("/api/vms/pm", vmsPMRoutes);
app.use("/api/vms/projects", vmsProjectRoutes);
app.use("/api/vms/vendor", vmsVendorRoutes);
app.use("/api/vms/vm", vmsVMRoutes);
app.use("/api/vms/vendor-invoices", vendorInvoiceRoutes);
app.use("/api/vms/accounts", vmsAccountsRoutes);

// ─── SiteAdmin (built React app) ───────────────────────────────────────────
const siteAdminDir = path.join(__dirname, "public");
app.use("/siteadmin", express.static(siteAdminDir));
app.get("/siteadmin/*", (_req, res) => {
  res.sendFile(path.join(siteAdminDir, "index.html"));
});
// Redirect bare root to /siteadmin for convenience
app.get("/", (_req, res) => {
  res.redirect("/siteadmin");
});

app.use((err, _req, res, _next) => {
  console.error(err);

  // Errors that already know their own status (e.g. a rejected upload) are
  // client mistakes, so report just the message rather than a 500 + stack.
  if (err?.code === "LIMIT_FILE_SIZE") {
    return res.status(400).json({ message: "File is too large (max 10 MB per file)." });
  }

  if (err?.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ message: err.message });
  }

  if (err instanceof mongoose.Error.ValidationError) {
    return res.status(400).json({
      message: "Validation failed",
      errors: Object.values(err.errors).map((error) => error.message),
    });
  }

  if (err?.code === 11000) {
    const duplicateField = Object.keys(err.keyPattern || {})[0] || "field";
    return res.status(409).json({
      message: `${duplicateField} already exists`,
    });
  }

  const isDev = process.env.NODE_ENV !== "production";
  return res.status(500).json({
    message: err.message || "Internal server error",
    ...(isDev ? { stack: err.stack } : {}),
  });
});

const DB_RETRY_MS = 5000;

const connectDatabase = async () => {
  try {
    await mongoose.connect(MONGODB_URI, {
      dbName: process.env.MONGODB_DB_NAME || "sadminperfectras",
    });
    dbError = null;
  } catch (error) {
    dbError = error.name;
    console.error(`Could not connect to MongoDB, retrying in ${DB_RETRY_MS / 1000}s:`, error);
    setTimeout(connectDatabase, DB_RETRY_MS);
    return;
  }

  // Keep Language and Mother Tongue masters in step (only ever adds missing rows).
  try {
    await backfillLanguageMasters();
  } catch (error) {
    console.error("Language master backfill failed:", error);
  }
};

// Monitor connection events
mongoose.connection.on("connecting", () => console.log("Connecting to MongoDB..."));
mongoose.connection.on("connected", () => console.log("MongoDB connected successfully"));
mongoose.connection.on("error", (err) => console.error("MongoDB connection error:", err));
mongoose.connection.on("disconnected", () => console.log("MongoDB disconnected"));

// Listen first, so a database problem never shows up as a 502 from the proxy.
const server = app.listen(PORT, () => {
  console.log(`Backend running on http://localhost:${PORT}`);
});

server.on("error", (error) => {
  console.error("Failed to start backend", error);
  process.exit(1);
});

if (MONGODB_URI) {
  connectDatabase();
} else {
  dbError = "MONGODB_URI missing";
  console.error("MONGODB_URI is missing in Backend/.env");
}
