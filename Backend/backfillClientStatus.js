// One-time: moves projects saved with the older status values ("Completed",
// "Not Started", "Project being created", ...) onto the client workflow in
// src/utils/workflowStatus.js, and lines them up with invoices already raised.
// The portals already show the right label for old values; this stores it.
//
// Usage: node backfillClientStatus.js          (dry run — prints only)
//        node backfillClientStatus.js --apply  (writes the changes)
import "dotenv/config";
import mongoose from "mongoose";
import Project from "./src/models/Project.js";
import Invoice from "./src/models/Invoice.js";
import { clientStatusOf, isPmDelivered } from "./src/utils/workflowStatus.js";
import { invoiceProjectIds, statusFromInvoices } from "./src/utils/clientStatusSync.js";

const apply = process.argv.includes("--apply");

const run = async () => {
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is missing in Backend/.env");
  await mongoose.connect(process.env.MONGODB_URI, {
    dbName: process.env.MONGODB_DB_NAME || "sadminperfectras",
  });

  const invoices = await Invoice.find().select("status project items.project").lean();
  const projects = await Project.find()
    .select("projectId status projectStatus pmStatus pmDeliveredAt updatedAt")
    .lean();
  let changed = 0;

  for (const p of projects) {
    const own = invoices.filter((inv) => invoiceProjectIds(inv).includes(String(p._id)));
    const status = statusFromInvoices(clientStatusOf(p), own);
    const update = {};
    if (p.status !== status || p.projectStatus !== status) Object.assign(update, { status, projectStatus: status });
    if (isPmDelivered(p) && !p.pmDeliveredAt) update.pmDeliveredAt = p.updatedAt;
    if (!Object.keys(update).length) continue;

    console.log(`${p.projectId}: "${p.projectStatus}" / "${p.status}" -> "${status}"`);
    if (apply) await Project.updateOne({ _id: p._id }, update, { timestamps: false });
    changed += 1;
  }

  console.log(
    apply ? `Updated ${changed} project(s).` : `${changed} project(s) would be updated. Re-run with --apply to write.`
  );
  await mongoose.disconnect();
};

run().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
