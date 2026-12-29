import InvoiceMaster from "../models/InvoiceMaster.js";

export const DEFAULT_INVOICE_MASTER = {
  fromCompany: "Convaq Technologies Pvt. Ltd.",
  fromAddress: "B-11, Sector 65, Noida, IN 2001301",
  fromPhone: "+91-120-4280-274",
  fromEmail: "accounts@perfectrans.com",
  fromWebsite: "www.perfectrans.com",
  fromGSTIN: "09AAGCC0048P1ZD",
  panNo: "AAGCC0048P",
  accountHolderName: "CONVAQ TECHNOLOGIES PRIVATE LIMITED",
  accountNumber: "000705041421",
  bankName: "ICICI Bank",
  branchAddress: "9A Phelps, Connaught Place, New Delhi-110001",
  ifscCode: "ICIC0000007",
  swiftCode: "ICICINBBCTS",
  micrCode: "110229002",
  accountType: "Current",
  paypalEmail: "paypal@perfectrans.com",
  payoneerEmail: "",
};

export const INVOICE_MASTER_FIELDS = Object.keys(DEFAULT_INVOICE_MASTER);

export async function currentInvoiceMaster() {
  const doc = await InvoiceMaster.findOne({ key: "default" }).lean();
  if (!doc) return { ...DEFAULT_INVOICE_MASTER };
  const result = {};
  for (const field of INVOICE_MASTER_FIELDS) {
    result[field] = doc[field] !== undefined ? String(doc[field] ?? "") : DEFAULT_INVOICE_MASTER[field];
  }
  return result;
}
