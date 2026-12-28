import express from "express";
import mongoose from "mongoose";
import { createS3Uploader, uploadedFileUrl } from "../utils/s3Upload.js";

import Job from "../models/Job.js";
import VMSProject from "../VMS/models/VMSProject.js";
import vmsAuth from "../VMS/middleware/vmsAuth.js";
import { withTaskCode, withTaskCodes } from "../utils/taskCode.js";
import { unapprovedRateMessage } from "../utils/vendorRate.js";
import { transferDeliverablesToNextTask, getSequentialTaskContext } from "../utils/sequentialFileTransfer.js";

const router = express.Router();

// A vendor finishing their PO no longer completes the project: one project now
// carries several tasks/vendors, and the PM closes it explicitly by delivering
// to sales (PMSales → PUT /api/vms/projects/:id {status: "Completed"}), which
// is also what syncs the admin's Project.

const PO_STATUSES = Job.schema.path("status").enumValues;

// The PM review screen sends the label it shows ("Approved"); the vendor
// portal reads the same verdict as "Accepted". Store the one both understand.
const VENDOR_STATUS_ALIASES = { Approved: "Accepted" };
const REVIEW_VERDICTS = ["Accepted", "Rejected", "Changes Requested"];
// Statuses from which the vendor may (re)submit deliverables.
const SUBMITTABLE = ["In Progress", "Rejected", "Changes Requested"];

// Set only by their own flows — vendor invoices, Accounts' payment and the PM's
// fee approval below — never through a general PO save.
const WORKFLOW_FIELDS = ["taskCode", "invoiceId", "paymentStatus", "feesApprovedAt", "feesApprovedBy", "acceptedAt"];
const stripWorkflowFields = (data) => WORKFLOW_FIELDS.forEach((field) => delete data[field]);

const priceChanged = (job, updates) =>
  ["totalAmount", "unitPrice"].some(
    (k) => updates[k] !== undefined && (parseFloat(updates[k]) || 0) !== (parseFloat(job[k]) || 0)
  ) || (updates.poCurrency !== undefined && updates.poCurrency !== job.poCurrency);

const hasSubmitted = (job) => Boolean(job.submittedAt) || job.vendorStatus === "Completed";

// A Proofreading/Editing vendor may accept the offer early, but can't hand in
// work until the previous task's deliverables have been transferred to them.
const isWaitingOnPrevious = (job) =>
  Boolean(job.isWaitingForPrevious) && !(job.workingFiles && job.workingFiles.length);
const waitingMessage = (job) =>
  `This task can't be submitted until ${job.previousTaskName || "the previous task"} is completed and its files are transferred.`;

// PO numbers for a multi-vendor task are `<basePo>-<vendorCode>`.
const deriveBasePo = (po, vendorCode) =>
  vendorCode && po.endsWith(`-${vendorCode}`) ? po.slice(0, -(vendorCode.length + 1)) : po;

// Once one vendor accepts a task, the other pending offers for that same task
// are closed so nobody else starts on it. Best-effort; never throws.
async function cancelSiblingOffers(job) {
  try {
    const basePo = job.basePo || deriveBasePo(job.po, job.vendorCode);
    const conditions = [];

    if (job.taskId) {
      const c = { taskId: String(job.taskId) };
      if (job.targetId) c.targetId = String(job.targetId);
      if (job.project) c.project = job.project;
      else if (job.projectId) c.projectId = job.projectId;
      conditions.push(c);
    }

    if (basePo && basePo !== job.po) {
      const c = { basePo: basePo };
      if (job.targetId) c.targetId = String(job.targetId);
      if (job.project) c.project = job.project;
      else if (job.projectId) c.projectId = job.projectId;
      conditions.push(c);
    }

    if (!conditions.length) return;

    await Job.updateMany(
      { _id: { $ne: job._id }, vendorStatus: "Pending", $or: conditions },
      { vendorStatus: "Cancelled", status: "Cancelled", cancelledAt: new Date() }
    );
  } catch (error) {
    console.error("Failed to cancel competing offers:", error.message);
  }
}

// Keep VMSProject.targets[].tasks[].assignedVendors in sync when a vendor accepts or rejects
async function syncProjectVendorStatus(job, action) {
  try {
    const query = [];
    if (job.project && mongoose.Types.ObjectId.isValid(job.project)) {
      query.push({ _id: job.project });
    }
    if (job.projectId) {
      query.push({ projectId: job.projectId });
    }
    if (!query.length) return;

    const project = await VMSProject.findOne({ $or: query });
    if (!project || !Array.isArray(project.targets)) return;

    let modified = false;
    for (const target of project.targets) {
      if (job.targetId && String(target.id) !== String(job.targetId)) {
        continue;
      }
      if (!Array.isArray(target.tasks)) continue;

      for (const task of target.tasks) {
        const isTaskMatch = (job.taskId && String(task.id) === String(job.taskId)) ||
          (job.basePo && (task.basePo === job.basePo || task.po === job.basePo)) ||
          (task.po === job.po);

        if (!isTaskMatch) continue;

        if (Array.isArray(task.assignedVendors)) {
          task.assignedVendors.forEach(v => {
            const isVendorMatch = (job.vendorCode && v.code === job.vendorCode) ||
              (job.po && v.po === job.po) ||
              (job.vendorName && v.name === job.vendorName);

            if (isVendorMatch) {
              if (action === "accept") {
                // "On Hold" when a dependent task is accepted before its input files exist.
                v.status = job.vendorStatus;
              } else if (action === "reject") {
                v.status = "Rejected";
              } else if (action === "sync") {
                v.status = job.vendorStatus;
              }
              modified = true;
            } else if (action === "accept" && (v.status === "Pending" || !v.status)) {
              v.status = "Cancelled";
              modified = true;
            }
          });
        }

        if (action === "accept") {
          task.vendor = job.vendorName || job.vendor || task.vendor;
          task.vendorCode = job.vendorCode || task.vendorCode;
          task.po = job.po;
          task.status = job.vendorStatus;
          modified = true;
        }
      }
    }

    if (modified) {
      project.markModified("targets");
      await project.save();
    }
  } catch (err) {
    console.error("Failed to sync project vendor status:", err.message);
  }
}

// Shared by PUT /:id and PUT /:id/complete: the vendor hands in their work.
function markSubmitted(job, submittedAt) {
  job.vendorStatus = "Completed";
  job.submittedAt = submittedAt ? new Date(submittedAt) : new Date();
  // A resubmission starts a fresh review.
  job.reviewStatus = "";
  job.reviewedAt = null;
}

// A project keeps one project number but can carry several purchase orders —
// one per vendor/task — so PO numbers have to differ within the same project.
// Callers that don't name one (the PM assigning a vendor from the project Edit
// page) get the next free `<projectNumber>-PO<n>`.
const escapeRegExp = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const poBaseFor = (projectId) =>
  String(projectId || "").split(" / ")[0].trim() || "PO";

async function nextPoNumber(projectId) {
  const base = poBaseFor(projectId);
  const taken = await Job.find({ po: new RegExp(`^${escapeRegExp(base)}-PO\\d+$`) })
    .select("po")
    .lean();
  const highest = taken.reduce((max, job) => {
    const n = parseInt(job.po.slice(base.length + 3), 10);
    return Number.isFinite(n) && n > max ? n : max;
  }, 0);
  return `${base}-PO${highest + 1}`;
}

const upload = createS3Uploader({ folder: "sadminperfectras_deliverables" });

// POST /api/jobs/uploads — single-file upload for the per-task Working File /
// Reference File pickers on the project Edit page. Runs before a PO exists
// (or before the task is even assigned to a vendor), so it just stores the
// file and hands back {name, url} for the caller to carry on the PO payload.
router.post("/uploads", upload.single("file"), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "file is required" });
    }
    res.status(201).json({ name: req.file.originalname, url: uploadedFileUrl(req.file) });
  } catch (error) {
    next(error);
  }
});

// GET /api/jobs?vendorCode=&status=&vendorStatus=&projectId=&projectMongoId=&taskId=&basePo=
router.get("/", async (req, res, next) => {
  try {
    const { vendorCode, status, vendorStatus, projectId, projectMongoId, taskId, basePo } = req.query;
    const filter = {};
    if (vendorCode) filter.vendorCode = vendorCode;
    if (status) filter.status = status;
    if (vendorStatus !== undefined) filter.vendorStatus = vendorStatus;
    if (projectId) filter.projectId = projectId;
    if (projectMongoId !== undefined) {
      // An unknown filter used to be ignored, which returned every job in the
      // system to a caller that asked for one project's.
      if (!mongoose.Types.ObjectId.isValid(projectMongoId)) return res.json([]);
      filter.project = projectMongoId;
    }
    if (taskId) filter.taskId = taskId;
    if (basePo) filter.basePo = basePo;

    const jobs = await Job.find(filter).sort({ createdAt: -1 });
    res.json(await withTaskCodes(jobs));
  } catch (error) {
    next(error);
  }
});

// GET /api/jobs/po/:po
router.get("/po/:po", async (req, res, next) => {
  try {
    const job = await Job.findOne({ po: req.params.po });
    if (!job) {
      return res.status(404).json({ message: "Purchase order not found" });
    }
    res.json(await withTaskCode(job));
  } catch (error) {
    next(error);
  }
});

// GET /api/jobs/:id
router.get("/:id", async (req, res, next) => {
  try {
    const job = await Job.findById(req.params.id);
    if (!job) {
      return res.status(404).json({ message: "Job not found" });
    }
    res.json(await withTaskCode(job));
  } catch (error) {
    next(error);
  }
});

// POST /api/jobs — PM creates a purchase order (optionally already assigned to a vendor)
router.post("/", async (req, res, next) => {
  try {
    const data = { ...req.body };
    if (data.vendorCode && !data.vendorStatus) {
      data.vendorStatus = "Pending";
    }

    if (data.status && !PO_STATUSES.includes(data.status)) delete data.status;

    // Apply sequential workflow rules:
    // Only the first task receives original files; subsequent tasks only receive deliverables from previous vendor
    try {
      const seqContext = await getSequentialTaskContext(
        data.project || data.projectId,
        data.targetId,
        data.taskId,
        data.serviceType || data.jobType || data.service,
        data.sourceLanguage,
        data.targetLanguages || data.targetLanguage
      );
      if (data.isFirstTask === undefined) data.isFirstTask = seqContext.isFirstTask;
      if (data.taskIndex === undefined) data.taskIndex = seqContext.taskIndex;
      if (data.isWaitingForPrevious === undefined) data.isWaitingForPrevious = seqContext.isWaitingForPrevious;
      if (!data.previousTaskName && seqContext.previousTaskName) data.previousTaskName = seqContext.previousTaskName;

      if (!seqContext.isFirstTask) {
        // Subsequent task (Proofreading, Editing, ...): the server decides, not
        // the caller — no original files, and locked until the previous task delivers.
        data.isFirstTask = false;
        data.taskIndex = seqContext.taskIndex;
        data.isWaitingForPrevious = seqContext.isWaitingForPrevious;
        data.workingFiles = seqContext.workingFiles;
      }
    } catch (e) {
      console.warn("Could not determine sequential task context in POST /api/jobs:", e.message);
    }

    const autoNumbered = !data.po;
    if (autoNumbered) {
      data.po = await nextPoNumber(data.projectId);
    }
    if (!data.basePo) data.basePo = deriveBasePo(data.po, data.vendorCode);

    const rateError = await unapprovedRateMessage(data);
    if (rateError) return res.status(409).json({ message: rateError });

    stripWorkflowFields(data);
    data.taskCode = (await withTaskCode(data)).taskCode;

    // Two PMs assigning vendors at the same moment can mint the same number;
    // the unique index catches it, so just take the next one and retry.
    for (let attempt = 0; ; attempt++) {
      try {
        const job = await Job.create(data);
        return res.status(201).json(job);
      } catch (error) {
        if (error.code !== 11000) throw error;
        if (!autoNumbered) {
          return res
            .status(409)
            .json({ message: `Purchase order ${data.po} already exists.` });
        }
        if (attempt >= 4) throw error;
        data.po = await nextPoNumber(data.projectId);
        data.basePo = data.po;
      }
    }
  } catch (error) {
    next(error);
  }
});

// PUT /api/jobs/:id — PM edits PO details or assigns/reassigns a vendor
router.put("/:id", async (req, res, next) => {
  try {
    const updates = { ...req.body };
    const job = await Job.findById(req.params.id);
    if (!job) {
      return res.status(404).json({ message: "Job not found" });
    }

    stripWorkflowFields(updates);

    if (updates.vendorStatus) {
      updates.vendorStatus = VENDOR_STATUS_ALIASES[updates.vendorStatus] || updates.vendorStatus;
    }
    const isInvoiced = Boolean(job.invoiceId) || job.paymentStatus !== "Not Invoiced";
    if (isInvoiced && updates.vendorStatus && updates.vendorStatus !== job.vendorStatus) {
      return res.status(409).json({
        message: `${job.po} is already ${job.paymentStatus === "Paid" ? "paid" : "invoiced"}, so its status can't be changed.`,
      });
    }
    if (job.paymentStatus === "Paid" && priceChanged(job, updates)) {
      return res.status(409).json({ message: `${job.po} is already paid, so its rate and quantity can't be changed.` });
    }
    // Approved fees stand only for the work and the price the PM approved.
    if (
      job.feesApprovedAt &&
      (priceChanged(job, updates) || (updates.vendorStatus && updates.vendorStatus !== "Accepted"))
    ) {
      updates.feesApprovedAt = null;
      updates.feesApprovedBy = "";
    }
    // Several screens mirror the vendor-facing status into `status` too
    // ("Completed", "Approved", "Rejected"). `status` is the PO's own lifecycle,
    // so anything that isn't a PO status is dropped rather than failing the save.
    if (updates.status && !PO_STATUSES.includes(updates.status)) delete updates.status;

    // Vendor submits their deliverables.
    if (updates.vendorStatus === "Completed" && job.vendorStatus !== "Completed") {
      if (isWaitingOnPrevious(job)) {
        return res.status(409).json({ message: waitingMessage(job) });
      }
      if (!SUBMITTABLE.includes(job.vendorStatus)) {
        return res.status(409).json({ message: `A job that is "${job.vendorStatus || "not offered"}" can't be submitted` });
      }
      markSubmitted(job, updates.submittedAt);
      delete updates.vendorStatus;
      delete updates.submittedAt;
    }

    // PM's verdict on submitted work.
    if (REVIEW_VERDICTS.includes(updates.vendorStatus) && hasSubmitted(job)) {
      updates.reviewStatus = updates.vendorStatus;
      updates.reviewedAt = new Date();
    }

    if (updates.vendorStatus === "Cancelled" && job.vendorStatus !== "Cancelled") {
      updates.cancelledAt = new Date();
      if (!updates.status) updates.status = "Cancelled";
    }

    // Republishing the offer (to the same or a new vendor) starts it over.
    if (updates.vendorStatus === "Pending" && job.vendorStatus && job.vendorStatus !== "Pending") {
      Object.assign(updates, {
        submittedAt: null,
        reviewStatus: "",
        reviewedAt: null,
        cancelledAt: null,
        acceptedAt: null,
        feesApprovedAt: null,
        feesApprovedBy: "",
        rejectionReason: "",
        deliveredFiles: updates.deliveredFiles ?? [],
        deliveredLinks: updates.deliveredLinks ?? [],
        pmFeedback: updates.pmFeedback ?? "",
      });
      if (!updates.status && job.status === "Cancelled") updates.status = "Issued";
    }

    // Offering the work (to a new vendor, or again) needs an approved rate. Other
    // edits to a PO the vendor already has are left alone.
    const offering =
      (updates.vendorCode && (updates.vendorCode !== job.vendorCode || !job.vendorStatus)) ||
      (updates.vendorStatus === "Pending" && job.vendorStatus && job.vendorStatus !== "Pending");
    if (offering) {
      const rateError = await unapprovedRateMessage({ ...job.toObject(), ...updates });
      if (rateError) return res.status(409).json({ message: rateError });
    }

    // Assigning a vendor to a PO that hasn't been offered yet publishes it as a pending offer.
    if (updates.vendorCode && !job.vendorStatus && !updates.vendorStatus) {
      updates.vendorStatus = "Pending";
      if (!updates.status) updates.status = "Issued";
    }

    // Republishing/reassigning after a rejection — clear the rejection marker
    // so the PM's UI stops flagging it once it's back in play.
    if (updates.vendorStatus && updates.vendorStatus !== "Rejected") {
      updates.rejectedAt = null;
    }

    // Moved to another task: the old ID no longer applies.
    const moved = ["taskId", "targetId"].some((k) => updates[k] !== undefined && String(updates[k]) !== String(job[k]));
    Object.assign(job, updates);
    if (moved) job.taskCode = "";
    if (!job.taskCode) job.taskCode = (await withTaskCode(job)).taskCode || "";
    await job.save();

    // Trigger sequential file transfer if task is completed or approved
    if (job.vendorStatus === "Completed" || updates.vendorStatus === "Completed" || updates.vendorStatus === "Accepted" || updates.vendorStatus === "Approved" || updates.deliveredFiles) {
      await transferDeliverablesToNextTask(job, updates.deliveredFiles);
    }

    if (updates.vendorStatus) {
      await syncProjectVendorStatus(job, "sync");
    }

    res.json(job);
  } catch (error) {
    next(error);
  }
});

// DELETE /api/jobs/:id
router.delete("/:id", async (req, res, next) => {
  try {
    const job = await Job.findByIdAndDelete(req.params.id);
    if (!job) {
      return res.status(404).json({ message: "Job not found" });
    }
    res.json({ message: "Job deleted successfully" });
  } catch (error) {
    next(error);
  }
});

// POST /api/jobs/:id/approve-fees — the PM signs off the vendor's fee for accepted work
router.post("/:id/approve-fees", vmsAuth, async (req, res, next) => {
  try {
    if (String(req.vmsAuth?.role || "").toLowerCase() !== "project_manager") {
      return res.status(403).json({ message: "Only a Project Manager can approve fees." });
    }
    const job = await Job.findById(req.params.id);
    if (!job) return res.status(404).json({ message: "Job not found" });
    if (job.vendorStatus !== "Accepted") {
      return res.status(409).json({ message: "Accept the vendor's delivery before approving the fees." });
    }
    if (!(parseFloat(job.totalAmount) > 0)) {
      return res.status(409).json({ message: "The vendor's rate is not set. Enter the rate first, then approve the fees." });
    }
    if (!job.feesApprovedAt) {
      job.feesApprovedAt = new Date();
      job.feesApprovedBy = req.vmsAuth.name || req.vmsAuth.email || "Project Manager";
      await job.save();
    }
    res.json(job);
  } catch (error) {
    next(error);
  }
});

// PUT /api/jobs/:id/respond — vendor accepts or rejects a pending offer
router.put("/:id/respond", async (req, res, next) => {
  try {
    const { action } = req.body;
    if (!["accept", "reject"].includes(action)) {
      return res.status(400).json({ message: "action must be 'accept' or 'reject'" });
    }

    const job = await Job.findById(req.params.id);
    if (!job) {
      return res.status(404).json({ message: "Job not found" });
    }
    if (job.vendorStatus !== "Pending") {
      return res.status(409).json({ message: "This offer has already been responded to" });
    }

    if (action === "accept") {
      job.vendorStatus = "In Progress";
      job.startDate = new Date().toISOString().split("T")[0];
      job.acceptedAt = new Date();
    } else {
      job.vendorStatus = "Rejected";
      job.rejectedAt = new Date();
    }
    await job.save();
    if (action === "accept") await cancelSiblingOffers(job);
    await syncProjectVendorStatus(job, action);
    res.json(job);
  } catch (error) {
    next(error);
  }
});

// POST /api/jobs/:id/deliverables — vendor uploads deliverable files
router.post("/:id/deliverables", upload.array("files"), async (req, res, next) => {
  try {
    const job = await Job.findById(req.params.id);
    if (!job) {
      return res.status(404).json({ message: "Job not found" });
    }
    if (isWaitingOnPrevious(job)) {
      return res.status(409).json({ message: waitingMessage(job) });
    }

    if (req.files && req.files.length > 0) {
      const newFiles = req.files.map((file) => ({
        name: file.originalname,
        url: uploadedFileUrl(file),
        size: `${(file.size / 1024 / 1024).toFixed(2)} MB`,
      }));
      job.deliveredFiles.push(...newFiles);
      await job.save();

      // If job is already completed/accepted, automatically transfer new deliverables to next task
      if (job.vendorStatus === "Completed" || job.vendorStatus === "Accepted") {
        await transferDeliverablesToNextTask(job);
      }
    }

    res.status(201).json(job);
  } catch (error) {
    next(error);
  }
});

// PUT /api/jobs/:id/links — vendor adds a deliverable link
router.put("/:id/links", async (req, res, next) => {
  try {
    const { link } = req.body;
    if (!link || !link.trim()) {
      return res.status(400).json({ message: "link is required" });
    }

    const job = await Job.findByIdAndUpdate(
      req.params.id,
      { $push: { deliveredLinks: link.trim() } },
      { new: true }
    );
    if (!job) {
      return res.status(404).json({ message: "Job not found" });
    }
    res.json(job);
  } catch (error) {
    next(error);
  }
});

// PUT /api/jobs/:id/complete — vendor marks the job as completed
router.put("/:id/complete", async (req, res, next) => {
  try {
    const job = await Job.findById(req.params.id);
    if (!job) {
      return res.status(404).json({ message: "Job not found" });
    }
    // The vendor portal fires this right after its own PUT {vendorStatus:
    // "Completed"}, so an already-submitted job is a no-op, not a conflict.
    if (job.vendorStatus === "Completed") {
      await transferDeliverablesToNextTask(job);
      return res.json(job);
    }
    if (isWaitingOnPrevious(job)) {
      return res.status(409).json({ message: waitingMessage(job) });
    }
    if (!SUBMITTABLE.includes(job.vendorStatus)) {
      return res.status(409).json({ message: "Only jobs in progress or sent back for changes can be submitted" });
    }
    markSubmitted(job);
    await job.save();
    await transferDeliverablesToNextTask(job);
    res.json(job);
  } catch (error) {
    next(error);
  }
});

export default router;
