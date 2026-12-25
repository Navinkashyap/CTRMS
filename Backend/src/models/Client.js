import mongoose from "mongoose";

const clientSchema = new mongoose.Schema(
  {
    domain: {
      type: String,
      trim: true,
      default: "",
    },
    status: {
      type: String,
      enum: ["Active", "Inactive", "Onboarding", "Client", "Prospect Warm", "Prospect Cold"],
      default: "Active",
    },
    membership: {
      type: [String],
      default: [],
    },
    membershipCode: {
      type: String,
      required: [true, "Membership code is required"],
      trim: true,
      unique: true,
    },
    name: {
      type: String,
      required: [true, "Client name is required"],
      trim: true,
    },
    website: {
      type: String,
      trim: true,
      default: "",
    },
    portal: {
      type: String,
      trim: true,
      default: "",
    },
    portalPassword: {
      type: String,
      trim: true,
      default: "",
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: "",
    },
    phone: {
      type: String,
      trim: true,
      default: "",
    },
    address: {
      type: String,
      trim: true,
      default: "",
    },
    city: {
      type: String,
      trim: true,
      default: "",
    },
    state: {
      type: String,
      trim: true,
      default: "",
    },
    zip: {
      type: String,
      trim: true,
      default: "",
    },
    country: {
      type: String,
      trim: true,
      default: "",
    },
    currency: {
      type: String,
      trim: true,
      default: "USD",
    },
    gstIn: {
      type: String,
      trim: true,
      default: "",
    },
    vat: {
      type: String,
      trim: true,
      default: "",
    },
    // Where invoices are sent. Empty: invoices use the client's main email.
    billingEmail: {
      type: String,
      trim: true,
      lowercase: true,
      default: "",
    },
    // Internal billing instructions, shown while an invoice is being created.
    billingNotes: {
      type: String,
      trim: true,
      default: "",
    },
    registrationDate: {
      type: Date,
      default: Date.now,
    },
    createdBy: {
      type: String,
      trim: true,
      default: "System Admin",
    },
    notes: {
      type: String,
      trim: true,
      default: "",
    },
    documents: [
      {
        name: { type: String, required: true },
        url: { type: String, required: true },
        description: { type: String, trim: true, default: "" },
      },
    ],
  },
  {
    timestamps: true,
  }
);

export default mongoose.model("Client", clientSchema);
