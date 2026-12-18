import mongoose from "mongoose";
import VMSProject from "../VMS/models/VMSProject.js";

// Every project task has its own ID: <projectId>/#<language pair>/<task in roman>,
// e.g. PT25260010/#2/III is the third task of the second language pair.
// PMReview.jsx builds the same ID for tasks that have no PO yet.

const ROMAN = [[100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];

const toRoman = (n) =>
  ROMAN.reduce((out, [value, numeral]) => {
    while (n >= value) {
      out += numeral;
      n -= value;
    }
    return out;
  }, "");

export function buildTaskCode(project, job) {
  const base = String(project?.projectId || "").split(" / ")[0].trim();
  // POs raised outside a project task (e.g. by hand) have no task ID.
  if (!base || !job?.taskId) return "";

  const targets = project.targets || [];
  const targetIdOf = (t, i) => String(t.id ?? t._id ?? i + 1);
  let pair = targets.findIndex((t, i) => targetIdOf(t, i) === String(job.targetId));
  if (pair === -1) {
    if (targets.length > 1) return "";
    pair = 0;
  }

  const tasks = targets[pair]?.tasks || [];
  let task = tasks.findIndex((tk) => String(tk.id) === String(job.taskId));
  if (task === -1) task = Number(job.taskIndex) || 0;

  return `${base}/#${pair + 1}/${toRoman(task + 1)}`;
}

// Returns the jobs as plain objects with `taskCode` filled in. A code already
// saved on the PO wins, so it stays put if the PM later reorders tasks.
export async function withTaskCodes(jobs) {
  const plain = jobs.map((j) => (typeof j.toObject === "function" ? j.toObject() : { ...j }));
  const missing = plain.filter((j) => !j.taskCode && j.taskId);
  if (!missing.length) return plain;

  try {
    const ids = missing.map((j) => String(j.project || "")).filter((id) => mongoose.Types.ObjectId.isValid(id));
    const codes = missing.map((j) => String(j.projectId || "").split(" / ")[0].trim()).filter(Boolean);
    const projects = await VMSProject.find({ $or: [{ _id: { $in: ids } }, { projectId: { $in: codes } }] })
      .select("projectId targets")
      .lean();

    for (const job of missing) {
      const project =
        projects.find((p) => String(p._id) === String(job.project)) ||
        projects.find((p) => p.projectId && p.projectId === String(job.projectId || "").split(" / ")[0].trim());
      job.taskCode = buildTaskCode(project, job);
    }
  } catch (error) {
    // The ID is for display; never fail a PO request over it.
    console.error("Failed to build task IDs:", error.message);
  }
  return plain;
}

export const withTaskCode = async (job) => (await withTaskCodes([job]))[0];
