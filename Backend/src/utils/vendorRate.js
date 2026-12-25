import Language from "../models/Language.js";
import VendorTranslationService from "../models/VendorTranslationService.js";

const norm = (v) => String(v ?? "").trim().toLowerCase();
// "Word(s)", "words" and "word" are the same unit.
const normUnit = (v) => norm(v).replace(/\(s\)/g, "").replace(/s$/, "").trim();

/**
 * A vendor may be offered work only when their rate card has an Approved rate for
 * every service / unit / language pair on the PO. A rate the vendor edits goes
 * back to Pending, so an updated rate blocks assignment until it is re-approved.
 * Returns the message to show the PM, or null when the vendor can be assigned.
 */
export async function unapprovedRateMessage(job) {
  if (!job.vendorCode) return null;

  const [card, languages] = await Promise.all([
    VendorTranslationService.findOne({ vendorCode: job.vendorCode }).lean(),
    Language.find().select("name localeCode").lean(),
  ]);
  // A language can be stored by master name ("Hindi") or locale code ("hi-IN").
  const aliases = (name) => {
    const wanted = norm(name);
    if (!wanted) return [];
    const match = languages.find((l) => norm(l.name) === wanted || norm(l.localeCode) === wanted);
    return [wanted, norm(match?.name), norm(match?.localeCode)].filter(Boolean);
  };

  const approved = (card?.languagePairs || []).filter((p) => p.status === "Approved" && parseFloat(p.rate) > 0);
  const source = aliases(job.sourceLanguage);
  const targets = String(job.targetLanguages || "").split(",").map((t) => t.trim()).filter(Boolean);
  const lines = job.poTasks?.length ? job.poTasks : [{}];

  for (const line of lines) {
    const service = line.type || job.serviceType || job.jobType || job.service || "Translation";
    const unit = normUnit(line.unit);
    for (const target of targets.length ? targets : [""]) {
      const wanted = aliases(target);
      const found = approved.some(
        (p) =>
          norm(p.service || "Translation") === norm(service) &&
          (!unit || normUnit(p.unit || "word") === unit) &&
          (!source.length || source.includes(norm(p.source))) &&
          (!wanted.length || [p.target].flat().some((t) => wanted.includes(norm(t))))
      );
      if (!found) {
        const pair = job.sourceLanguage && target ? ` for ${job.sourceLanguage} → ${target}` : "";
        return `${job.vendorName || job.vendorCode} has no approved ${service} rate${line.unit ? ` per ${line.unit}` : ""}${pair}. Ask the Vendor Manager to approve the vendor's rate, then assign again.`;
      }
    }
  }
  return null;
}
