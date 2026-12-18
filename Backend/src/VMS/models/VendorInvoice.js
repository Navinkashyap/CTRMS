import mongoose from "mongoose";
import { payableStatus, payoutDueDate, holdLabel } from "../../utils/workflowStatus.js";

// Kept separate from the Admin's client-billing Invoice model (src/models/Invoice.js):
// that model bills a client on Perfectrans' own bank details (money coming in),
// while this one is a vendor billing Perfectrans for completed work (money going
// out) — different direction, different fields (vendor code/type, no CGST/SGST
// split, vendor's own payment details). Reusing one schema for both would force
// vendor data into fields that mean something else.
const particularSchema = new mongoose.Schema(
  {
    jobId: { type: String, trim: true, default: "" },
    po: { type: String, trim: true, default: "" },
    project: { type: String, trim: true, default: "" },
    cpc: { type: String, trim: true, default: "" },
    langPair: { type: String, trim: true, default: "" },
    task: { type: String, trim: true, default: "" },
    service: { type: String, trim: true, default: "" },
    text: { type: String, trim: true, default: "" },
    src: { type: String, trim: true, default: "" },
    trgt: { type: String, trim: true, default: "" },
    volume: { type: Number, default: 0 },
    unit: { type: String, trim: true, default: "" },
    rate: { type: Number, default: 0 },
    amount: { type: Number, default: 0 },
    certificate: { type: Boolean, default: false },
  },
  { _id: false, strict: false }
);

const vendorInvoiceSchema = new mongoose.Schema(
  {
    invoiceNo: { type: String, trim: true, required: true },
    date: { type: String, trim: true, default: "" },

    vendorCode: { type: String, trim: true, default: "", index: true },
    vendorName: { type: String, trim: true, default: "" },
    vendorType: { type: String, trim: true, default: "" },
    email: { type: String, trim: true, default: "" },
    contactNo: { type: String, trim: true, default: "" },

    // The job this invoice bills for, if created from a completed job. Kept
    // in sync with Job.invoiceId/paymentStatus (see vendorInvoiceRoutes.js).
    job: { type: mongoose.Schema.Types.ObjectId, ref: "Job", default: null },
    jobs: { type: [mongoose.Schema.Types.Mixed], default: [] },

    applyGst: { type: Boolean, default: true },
    paymentCountry: { type: String, trim: true, default: "US" },
    paymentMethod: { type: String, trim: true, default: "Bank Account (ACH)" },

    // Free-form: which keys are meaningful (accountNumber, ifscCode, upiId, ...)
    // depends on paymentMethod, which the vendor can change at any time — a
    // fixed set of columns would mean losing data on every method switch.
    // Card number is intentionally the only sensitive-payment field kept here;
    // CVV is never accepted from the client (see vendorInvoiceRoutes.js) and
    // must never be persisted.
    paymentDetails: { type: mongoose.Schema.Types.Mixed, default: {} },

    particulars: { type: [particularSchema], default: [] },
    subtotal: { type: Number, default: 0 },
    gstAmount: { type: Number, default: 0 },
    total: { type: Number, default: 0 },

    status: {
      type: String,
      enum: ["Pending", "Approved", "Paid", "Rejected", "Processing", "Overdue", "Draft", "Unpaid"],
      default: "Pending",
    },
    paymentReference: { type: String, trim: true, default: "" },
    // Admin's Pay Duration at the time of submission. Empty on older invoices.
    holdDuration: { type: Number },
    holdUnit: { type: String, enum: ["Days", "Months"] },
    approvedAt: { type: Date, default: null },
    payoutDueDate: { type: Date, default: null },
    paidAt: { type: Date, default: null },
    paidAmount: { type: Number, default: 0 },
    // How Accounts actually paid — separate from paymentMethod, which is the
    // vendor's own preference and must not be overwritten by the payout.
    paidVia: { type: String, trim: true, default: "" },
    rejectedAt: { type: Date, default: null },
    rejectionReason: { type: String, trim: true, default: "" },
    accountantNotes: { type: String, trim: true, default: "" },
    // Name/email of the Accounts user behind each decision (routes/vmsAccountsRoutes.js).
    approvedBy: { type: String, trim: true, default: "" },
    rejectedBy: { type: String, trim: true, default: "" },
    paidBy: { type: String, trim: true, default: "" },
  },
  { timestamps: true, id: false, toJSON: { virtuals: true } }
);

// What Accounts Payable shows: Due today / Unpaid / Paid (or Rejected).
vendorInvoiceSchema.virtual("payableStatus").get(function () {
  return payableStatus(this);
});
vendorInvoiceSchema.virtual("holdLabel").get(function () {
  return holdLabel(this);
});
vendorInvoiceSchema.virtual("dueDate").get(function () {
  return payoutDueDate(this);
});

export default mongoose.model("VendorInvoice", vendorInvoiceSchema);
