import mongoose from "mongoose";

const motherTongueSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Mother tongue name is required"],
      trim: true,
      unique: true,
    },
    // Same code fields as the Language master (the two lists are kept in sync).
    iso639_1: { type: String, trim: true, default: "" },
    twoLetterCode: { type: String, trim: true, default: "" },
    threeLetterCode: { type: String, trim: true, default: "" },
    localeCode: { type: String, trim: true, default: "" },
    status: {
      type: String,
      enum: ["Active", "Inactive"],
      default: "Active",
    },
  },
  {
    timestamps: true,
  }
);

export default mongoose.model("MotherTongue", motherTongueSchema);
