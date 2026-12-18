import mongoose from "mongoose";
import { pmTaskStatus, vendorTaskStatus } from "../utils/workflowStatus.js";

const jobTaskSchema = new mongoose.Schema(
  {
    type: { type: String, trim: true, default: "" },
    quantity: { type: String, trim: true, default: "" },
    unit: { type: String, trim: true, default: "word" },
    rate: { type: String, trim: true, default: "" },
    currency: { type: String, trim: true, default: "USD" },
    fee: { type: String, trim: true, default: "" },
  },
  { _id: false }
);

const deliveredFileSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true, default: "" },
    url: { type: String, trim: true, default: "" },
    size: { type: String, trim: true, default: "" },
  },
  { _id: false }
);

// The admin's reference/working files for the project this PO covers, copied
// in at PO-creation time so the vendor has something real to download instead
// of the placeholder files the admin/PM see on the project itself.
const jobFileSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true, default: "" },
    url: { type: String, trim: true, default: "" },
  },
  { _id: false }
);

const jobSchema = new mongoose.Schema(
  {
    po: { type: String, required: [true, "PO number is required"], trim: true, unique: true },
    // One project task can be offered to several vendors at once — one PO each,
    // numbered `<basePo>-<vendorCode>`. basePo/taskId/targetId tie those sibling
    // offers together so the first vendor to accept closes the others.
    basePo: { type: String, trim: true, default: "", index: true },
    taskId: { type: String, trim: true, default: "" },
    targetId: { type: String, trim: true, default: "" },
    taskIndex: { type: Number, default: 0 },
    isFirstTask: { type: Boolean, default: true },
    isWaitingForPrevious: { type: Boolean, default: false },
    previousTaskName: { type: String, trim: true, default: "" },
    // The task's own ID as vendors see it, e.g. PT25260010/#1/I. `projectId`
    // stays the plain project number, which queries and invoices match on.
    taskCode: { type: String, trim: true, default: "" },

    project: { type: mongoose.Schema.Types.ObjectId, ref: "VMSProject", default: null },
    projectId: { type: String, trim: true, default: "" },
    projectName: { type: String, trim: true, default: "" },

    vendorCode: { type: String, trim: true, default: "", index: true },
    vendorName: { type: String, trim: true, default: "" },
    pm: { type: String, trim: true, default: "" },

    service: { type: String, trim: true, default: "Translation" },
    jobType: { type: String, trim: true, default: "" },
    documentType: { type: String, trim: true, default: "" },
    serviceType: { type: String, trim: true, default: "" },
    lang: { type: String, trim: true, default: "" },
    sourceLanguage: { type: String, trim: true, default: "" },
    targetLanguages: { type: String, trim: true, default: "" },

    quantity: { type: String, trim: true, default: "" },
    weightedQuantity: { type: String, trim: true, default: "" },
    volumeOfWork: { type: String, trim: true, default: "" },
    priority: { type: String, trim: true, default: "Normal" },

    description: { type: String, trim: true, default: "" },
    instructions: { type: String, trim: true, default: "" },

    startDate: { type: String, trim: true, default: "" },
    deadline: { type: String, trim: true, default: "" },

    poFrom: { type: String, trim: true, default: "" },
    poDate: { type: String, trim: true, default: "" },
    poCurrency: { type: String, trim: true, default: "USD" },
    poPaymentTerms: { type: String, trim: true, default: "Net 30" },
    poNotes: { type: String, trim: true, default: "" },
    poTasks: { type: [jobTaskSchema], default: [] },
    totalAmount: { type: String, trim: true, default: "" },
    unitPrice: { type: String, trim: true, default: "" },

    clientName: { type: String, trim: true, default: "" },
    clientEmail: { type: String, trim: true, default: "" },
    clientPhone: { type: String, trim: true, default: "" },
    contactPerson: { type: String, trim: true, default: "" },

    // PO's own financial/issuance lifecycle (PM-facing, independent of the vendor's response).
    status: {
      type: String,
      enum: ["Not Issued", "Pending", "Issued", "Paid", "Cancelled"],
      default: "Not Issued",
    },

    // Vendor-facing job/offer lifecycle. Empty until a vendor is assigned.
    // Pending: offer sent, awaiting vendor accept/reject.
    // Rejected: vendor declined.
    // On Hold: vendor accepted a dependent task (Proofreading, Editing, ...)
    //   before the previous task delivered; no working files yet.
    // In Progress: vendor accepted, work underway.
    // Completed: vendor submitted deliverables, awaiting PM review.
    // Accepted: PM approved the submission.
    // Rejected (after a submission): PM sent the work back — see reviewStatus.
    // Changes Requested: PM asked for revisions.
    // Cancelled: another vendor accepted the same task first.
    vendorStatus: {
      type: String,
      enum: ["", "Pending", "Rejected", "On Hold", "In Progress", "Completed", "Accepted", "Changes Requested", "Cancelled"],
      default: "",
    },
    // "Rejected" on its own can't tell a declined offer from rejected work, so
    // the PM's verdict on a submission is recorded separately.
    reviewStatus: { type: String, enum: ["", "Accepted", "Rejected", "Changes Requested"], default: "" },
    pmFeedback: { type: String, trim: true, default: "" },
    submittedAt: { type: Date, default: null },
    reviewedAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
    // When the vendor most recently rejected this offer. Cleared whenever the
    // PM reassigns/republishes it. Lets the PM see *that* and *when* a vendor
    // said no instead of the rejection being silently invisible.
    rejectedAt: { type: Date, default: null },
    // Set when the vendor takes the offer, so a task cancelled later can still
    // be shown to them (offers closed because someone else accepted are not).
    acceptedAt: { type: Date, default: null },

    // The PM signing off what the vendor may be paid. Accounts can't pay without it.
    feesApprovedAt: { type: Date, default: null },
    feesApprovedBy: { type: String, trim: true, default: "" },

    // Reference/working files the vendor can download for this job. Copied
    // from the project at PO-creation time (see poRoutes/PMPO) rather than
    // resolved on the fly, since a job can outlive edits to the project.
    referenceFiles: { type: [jobFileSchema], default: [] },
    workingFiles: { type: [jobFileSchema], default: [] },

    deliveredFiles: { type: [deliveredFileSchema], default: [] },
    deliveredLinks: { type: [String], default: [] },

    invoiceId: { type: mongoose.Schema.Types.Mixed, default: null },
    paymentStatus: { type: String, enum: ["Not Invoiced", "Invoiced", "Paid"], default: "Not Invoiced" },
  },
  { timestamps: true, id: false, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

// The same record, worded for each portal.
jobSchema.virtual("pmTaskStatus").get(function () {
  return pmTaskStatus(this);
});
jobSchema.virtual("vendorTaskStatus").get(function () {
  return vendorTaskStatus(this);
});

// A dependent task can be accepted at any time, but it must never read
// "In Progress" until the previous task's output files have reached it.
// Enforced here so every path (vendor accept, file transfer, PM edits) agrees.
jobSchema.pre("save", function (next) {
  if (this.isFirstTask) return next();
  const hasInputFiles = this.workingFiles.length > 0;
  this.isWaitingForPrevious = !hasInputFiles;
  if (this.vendorStatus === "In Progress" && !hasInputFiles) this.vendorStatus = "On Hold";
  else if (this.vendorStatus === "On Hold" && hasInputFiles) this.vendorStatus = "In Progress";
  next();
});

export default mongoose.model("Job", jobSchema);
