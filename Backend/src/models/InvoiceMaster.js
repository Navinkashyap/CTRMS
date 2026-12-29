import mongoose from "mongoose";

// Singleton master settings for default "From" and "Bank info" details on new invoices
// (Admin -> Master -> Invoice Master).
const invoiceMasterSchema = new mongoose.Schema(
  {
    key: { type: String, default: "default", unique: true },

    // From (Company Info)
    fromCompany: { type: String, trim: true, default: "Convaq Technologies Pvt. Ltd." },
    fromAddress: { type: String, trim: true, default: "B-11, Sector 65, Noida, IN 2001301" },
    fromPhone: { type: String, trim: true, default: "+91-120-4280-274" },
    fromEmail: { type: String, trim: true, default: "accounts@perfectrans.com" },
    fromWebsite: { type: String, trim: true, default: "www.perfectrans.com" },
    fromGSTIN: { type: String, trim: true, default: "09AAGCC0048P1ZD" },

    // Bank Info
    panNo: { type: String, trim: true, default: "AAGCC0048P" },
    accountHolderName: { type: String, trim: true, default: "CONVAQ TECHNOLOGIES PRIVATE LIMITED" },
    accountNumber: { type: String, trim: true, default: "000705041421" },
    bankName: { type: String, trim: true, default: "ICICI Bank" },
    branchAddress: { type: String, trim: true, default: "9A Phelps, Connaught Place, New Delhi-110001" },
    ifscCode: { type: String, trim: true, default: "ICIC0000007" },
    swiftCode: { type: String, trim: true, default: "ICICINBBCTS" },
    micrCode: { type: String, trim: true, default: "110229002" },
    accountType: { type: String, trim: true, default: "Current" },
    paypalEmail: { type: String, trim: true, default: "paypal@perfectrans.com" },
    payoneerEmail: { type: String, trim: true, default: "" },

    updatedBy: { type: String, trim: true, default: "" },
  },
  { timestamps: true }
);

export default mongoose.model("InvoiceMaster", invoiceMasterSchema);
