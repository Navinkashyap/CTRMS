import Vendor from "../../models/Vendor.js";

/**
 * Generate the next available vendor code for a given prefix (e.g. "V-", "G-").
 * Uses the highest existing numeric suffix so deleted vendors never cause collisions.
 */
export async function generateNextVendorCode(prefix = "V-") {
  const escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const matching = await Vendor.find({ code: { $regex: `^${escapedPrefix}\\d+$` } })
    .select("code")
    .lean();
  const maxNumber = matching.reduce((max, v) => {
    const n = parseInt(v.code.slice(prefix.length), 10);
    return Number.isFinite(n) && n > max ? n : max;
  }, 0);
  return `${prefix}${maxNumber + 1}`;
}
