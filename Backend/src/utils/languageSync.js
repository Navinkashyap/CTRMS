import Language from "../models/Language.js";
import MotherTongue from "../models/MotherTongue.js";

// Language and Mother Tongue are the same list maintained on two Master Data
// pages (same name, ISO / locale codes and status). They are kept in lock-step so
// a language added on either page is selectable in both (and in the Vendor
// Manager, Vendor and PM portals, which read from these masters).
//
// Matching is by name, case-insensitively. Failures never block the caller's
// own write — the sync is best-effort and is re-run in full on server start.

const CODE_FIELDS = ["iso639_1", "twoLetterCode", "threeLetterCode", "localeCode"];

const exact = (name) => ({
  name: { $regex: `^${String(name).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" },
});

const clean = (name) => String(name || "").trim();

// name + status + the code fields of a record, ready to copy onto its twin.
const shared = (record) => ({
  status: record.status || "Active",
  ...Object.fromEntries(CODE_FIELDS.map((f) => [f, clean(record[f])])),
});

// Copy onto an existing twin only what actually differs.
async function applyTo(twin, values) {
  let changed = false;
  for (const [key, value] of Object.entries(values)) {
    if ((twin[key] ?? "") !== value) {
      twin[key] = value;
      changed = true;
    }
  }
  if (changed) await twin.save();
}

// Mirror `record` (just created / updated) into `Target`. `previousName` is the
// name before an edit, so a rename carries across instead of leaving a stray twin.
async function mirror(Target, record, previousName) {
  const name = clean(record?.name);
  if (!name) return;
  const values = shared(record);
  const prev = clean(previousName);

  let twin = null;
  if (prev && prev.toLowerCase() !== name.toLowerCase()) {
    const old = await Target.findOne(exact(prev));
    if (old && !(await Target.exists(exact(name)))) {
      old.name = name;
      twin = old;
    }
  }
  twin = twin || (await Target.findOne(exact(name)));
  if (twin) return applyTo(twin, values);
  await Target.create({ name, ...values });
}

export async function syncLanguageToMotherTongue(language, previousName) {
  try {
    await mirror(MotherTongue, language, previousName);
  } catch (error) {
    console.error("Language → Mother Tongue sync failed:", error.message);
  }
}

export async function syncMotherTongueToLanguage(motherTongue, previousName) {
  try {
    await mirror(Language, motherTongue, previousName);
  } catch (error) {
    console.error("Mother Tongue → Language sync failed:", error.message);
  }
}

// Deleting a Language removes its Mother Tongue twin. The reverse is deliberately
// not done: Languages are referenced by projects and vendor rates, so removing a
// Mother Tongue must never delete a Language that live data may point at.
export async function removeMotherTongueFor(languageName) {
  try {
    const name = clean(languageName);
    if (name) await MotherTongue.deleteMany(exact(name));
  } catch (error) {
    console.error("Mother Tongue cleanup failed:", error.message);
  }
}

// Fill in whatever is missing on either side: absent rows are created, and a
// code that is blank on one side is filled from the other. Idempotent; it never
// overwrites a value that is already set.
export async function backfillLanguageMasters() {
  try {
    const [languages, tongues] = await Promise.all([Language.find(), MotherTongue.find()]);
    const key = (r) => clean(r.name).toLowerCase();
    const langByName = new Map(languages.map((l) => [key(l), l]));
    const tongueByName = new Map(tongues.map((t) => [key(t), t]));
    let created = 0;
    let filled = 0;

    const fillBlanks = async (target, source) => {
      let changed = false;
      for (const f of CODE_FIELDS) {
        if (!clean(target[f]) && clean(source[f])) {
          target[f] = clean(source[f]);
          changed = true;
        }
      }
      if (changed) {
        await target.save();
        filled += 1;
      }
    };

    for (const l of languages) {
      const twin = tongueByName.get(key(l));
      if (twin) await fillBlanks(twin, l);
      else {
        await MotherTongue.create({ name: clean(l.name), ...shared(l) });
        created += 1;
      }
    }
    for (const t of tongues) {
      const twin = langByName.get(key(t));
      if (twin) await fillBlanks(twin, t);
      else {
        await Language.create({ name: clean(t.name), ...shared(t) });
        created += 1;
      }
    }
    if (created || filled) {
      console.log(`Language/Mother Tongue sync: created ${created} missing row(s), filled codes on ${filled}.`);
    }
  } catch (error) {
    console.error("Language/Mother Tongue backfill failed:", error.message);
  }
}
