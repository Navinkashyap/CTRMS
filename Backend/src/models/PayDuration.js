import mongoose from "mongoose";

// How long a vendor invoice is held before Accounts can pay it
// (Admin → Master → Pay Duration). There is only ever one record.
const payDurationSchema = new mongoose.Schema(
  {
    key: { type: String, default: "vendor", unique: true },
    unit: { type: String, enum: ["Days", "Months"], required: true },
    duration: { type: Number, required: true, min: 1 },
    updatedBy: { type: String, trim: true, default: "" },
  },
  { timestamps: true }
);

export default mongoose.model("PayDuration", payDurationSchema);
