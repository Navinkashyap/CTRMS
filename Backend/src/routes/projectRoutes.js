import express from "express";
import mongoose from "mongoose";
import multer from "multer";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import Project, { withClientStatus } from "../models/Project.js";
import VMSProject from "../VMS/models/VMSProject.js";
import Job from "../models/Job.js";
import { calcGst, isClientSameState, resolveGstSelection } from "../utils/gst.js";
import { planClientStatus, initialClientStatus } from "../utils/clientStatusSync.js";
import { CLIENT_STATUS } from "../utils/workflowStatus.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const UPLOAD_DIR = path.join(__dirname, "../../uploads");

const router = express.Router();

// Project reference/working file uploads. Served back out at /uploads by server.js.
export const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
    filename: (_req, file, cb) => {
      const unique = Date.now() + "-" + Math.round(Math.random() * 1e9);
      cb(null, unique + path.extname(file.originalname));
    },
  }),
  // 200MB — SDL Trados (.sdlppx) and memoQ (.mqxliff) packages bundle TM/termbase
  // data alongside the source files and routinely exceed the old 25MB cap.
  limits: { fileSize: 200 * 1024 * 1024 },
});

export const FILE_FIELDS = ["referenceFiles", "workingFiles", "completedFiles", "deliveredFiles", "clientPOFiles"];

// Files are stored as { name, url }, but older rows hold a bare string (the
// browser's fake path from the previous non-uploading file input). Accept both.
function normalizeProjectFile(file) {
  if (!file) return null;
  if (typeof file === "string") {
    const name = file.split(/[\\/]/).pop().trim();
    return name ? { name, url: "" } : null;
  }
  const name = (file.name || "").trim();
  const url = (file.url || "").trim();
  if (!name && !url) return null;
  return { name: name || url.split("/").pop(), url };
}

export const normalizeProjectFiles = (files) =>
  (Array.isArray(files) ? files : []).map(normalizeProjectFile).filter(Boolean);

const OBJECT_ID_FIELDS = [
  "client",
  "service",
  "projectManager",
  "clientContact",
  "sourceLanguage",
];

export function sanitizeProjectBody(body) {
  const data = { ...body };
  for (const field of OBJECT_ID_FIELDS) {
    if (data[field] === "" || data[field] == null) {
      delete data[field];
    }
  }
  if (!data.isProgramGroup) {
    data.programName = "";
  }

  for (const field of FILE_FIELDS) {
    if (data[field] !== undefined) {
      data[field] = normalizeProjectFiles(data[field]);
    }
  }

  // Sanitize ObjectId / Date fields inside each target and its tasks
  if (Array.isArray(data.targets)) {
    data.targets = data.targets.map((target) => {
      const t = { ...target };
      for (const field of ["sourceLanguage", "targetLanguage", "service"]) {
        if (t[field] === "" || t[field] == null) {
          delete t[field];
        }
      }
      if (Array.isArray(t.tasks)) {
        t.tasks = t.tasks.map((task) => {
          const tk = { ...task };
          for (const field of ["startDate", "endDate"]) {
            if (tk[field] === "" || tk[field] == null) {
              delete tk[field];
            }
          }
          return tk;
        });
      }
      return t;
    });
  }

  return data;
}

// The VMS PM portal keeps its own copy of a project (VMSProject) in a flatter
// shape: language pairs carry plain language names rather than ObjectId refs,
// and files are { id, name } objects rather than plain strings. These helpers
// translate a Project into that shape so the PM sees the language pairs and
// files the admin actually entered.
const toFileRefs = (files) =>
  normalizeProjectFiles(files).map((f, i) => ({
    id: i + 1,
    name: f.name,
    url: f.url || "",
  }));

const calcTaskFees = (quantity, rate) =>
  (Number(quantity) || 0) * (Number(rate) || 0);

// GST split follows the same rule as the admin's own project form: a client in
// the company's own state is billed CGST + SGST, everyone else IGST (see
// utils/gst.js). Resolved here so the PM portal gets the effective percentage
// and the split without having to know the client's address.
function gstSplitFor(project) {
  const sameState = isClientSameState(project.client);
  const { taxPercent, sameState: effectiveSameState } = calcGst(0, project, sameState);
  const { igstSelected, cgstSelected, sgstSelected } = resolveGstSelection(project, sameState);
  return {
    gstSameState: !!project.gstEnabled && effectiveSameState,
    gstPercentage: taxPercent,
    cgstPercent: cgstSelected ? Number(project.cgstPercent) || 0 : 0,
    sgstPercent: sgstSelected ? Number(project.sgstPercent) || 0 : 0,
    igstPercent: igstSelected ? Number(project.igstPercent) || 0 : 0,
  };
}

export async function buildVmsPayload(projectId) {
  const project = await Project.findById(projectId)
    .populate("client", "name state country gstIn currency")
    .populate("clientContact", "firstName lastName")
    .populate("service", "name")
    .populate("sourceLanguage", "name")
    .populate("targets.sourceLanguage", "name")
    .populate("targets.targetLanguage", "name")
    .populate("targets.service", "name")
    .lean();
  if (!project) return null;

  const currency = project.client?.currency || "INR";
  const toDay = (d) => (d ? new Date(d).toISOString().slice(0, 10) : "");

  const targets = (project.targets || []).map((t, i) => ({
    id: i + 1,
    source: t.sourceLanguage?.name || project.sourceLanguage?.name || "",
    target: t.targetLanguage?.name || "",
    service: t.service?.name || "",
    tasks: (t.tasks || []).map((task) => ({
      taskName: task.taskName || "",
      unit: task.unit || "",
      quantity: Number(task.quantity) || 0,
      rate: Number(task.rate) || 0,
      currency: task.currency || currency,
      fees: task.fees ?? calcTaskFees(task.quantity, task.rate),
      status: task.status || "Not Started",
      startDate: toDay(task.startDate) || toDay(project.startDate),
      endDate: toDay(task.endDate) || toDay(project.deadline || project.dueDate),
    })),
  }));

  const sourceLang = project.sourceLanguage?.name || targets[0]?.source || "";
  const targetLang = targets[0]?.target || "";
  const contact = project.clientContact;

  return {
    projectId: project.projectId,
    name: project.projectName,
    client: project.client?.name || "",
    clientContact: contact
      ? `${contact.firstName || ""} ${contact.lastName || ""}`.trim()
      : "",
    clientPo: project.clientPO || "",
    clientProjectCode: project.clientProjectCode || "",
    projectType: project.service?.name || project.jobType || "Translation",
    priority: project.priority || "Normal",
    amount: project.amount || "",
    currency,
    startDate: project.startDate
      ? new Date(project.startDate).toISOString().slice(0, 10)
      : "",
    deadline: project.deadline
      ? new Date(project.deadline).toISOString().slice(0, 10)
      : "",
    dueTime: project.dueTime || "",
    dueTimeZone: project.dueTimeZone || "IST",
    description: project.description || "",
    instructions: project.description || "",
    isProgramGroup: !!project.isProgramGroup,
    programName: project.programName || "",
    translationTool: project.translationTool || "",
    subjectMatter: project.subjectMatter || "",
    deliverable: project.deliverable || "",
    gstEnabled: !!project.gstEnabled,
    ...gstSplitFor(project),
    otherCharges: Number(project.otherCharges) || 0,
    otherChargesLabel: project.otherChargesLabel || "None",
    sourceLang,
    targetLang,
    lang: sourceLang && targetLang ? `${sourceLang} → ${targetLang}` : "",
    targets,
    referenceFiles: toFileRefs(project.referenceFiles),
    workingFiles: toFileRefs(project.workingFiles),
    clientPOFiles: toFileRefs(project.clientPOFiles),
  };
}

// Push the current state of a project onto the PM's pending copy. Only while it
// is still Incoming — once the PM accepts it the project is theirs and admin
// edits must not clobber it. Best-effort: never fails the caller's request.
export async function syncVmsIncoming(projectId) {
  try {
    const payload = await buildVmsPayload(projectId);
    if (!payload) return;
    await VMSProject.findOneAndUpdate(
      { projectId: payload.projectId, status: "Incoming" },
      payload
    );
  } catch (error) {
    console.error("Failed to sync VMS incoming project:", error.message);
  }
}

// Get all projects
router.get("/", async (req, res) => {
  try {
    const projects = await Project.find()
      .populate("client", "name currency state country gstIn")
      .populate("service", "name")
      .populate("clientContact", "firstName lastName email")
      .populate("projectManager", "firstName lastName email")
      .populate("sourceLanguage", "name")
      .populate("targets.targetLanguage", "name")
      .populate("targets.service", "name")
      .sort({ createdAt: -1 });
    res.json(projects);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get single project
router.get("/:id", async (req, res) => {
  try {
    const isObjId = mongoose.isValidObjectId(req.params.id);
    const filter = isObjId
      ? { _id: req.params.id }
      : { $or: [{ projectId: req.params.id }, { projectCode: req.params.id }] };

    const project = await Project.findOne(filter)
      .populate("client", "name currency state country gstIn")
      .populate("service", "name")
      .populate("clientContact", "firstName lastName email")
      .populate("projectManager", "firstName lastName email")
      .populate("sourceLanguage", "name")
      .populate("targets.targetLanguage", "name")
      .populate("targets.service", "name");
    if (!project) return res.status(404).json({ message: "Project not found" });

    const data = withClientStatus(project.toObject());

    // Look up delivered/completed files from VMSProject
    const vmsConditions = [
      ...(data.projectId ? [{ projectId: data.projectId }, { projectCode: data.projectId }] : []),
      ...(data.projectCode ? [{ projectId: data.projectCode }, { projectCode: data.projectCode }, { name: data.projectCode }] : []),
      ...(data.projectName ? [{ name: data.projectName }, { projectCode: data.projectName }] : []),
    ];

    if (vmsConditions.length > 0) {
      const vmsProjs = await VMSProject.find({ $or: vmsConditions }).lean();
      const vmsDeliveredFiles = [];
      const seen = new Set();
      let vmsPmNote = data.pmNotes || data.notesForSales || "";

      for (const vmsProj of vmsProjs) {
        if (vmsProj.notesForPm || vmsProj.notes) {
          vmsPmNote = vmsProj.notesForPm || vmsProj.notes;
        }
        const rawFiles = [
          ...(Array.isArray(vmsProj.deliveredFiles) ? vmsProj.deliveredFiles : []),
          ...(Array.isArray(vmsProj.salesDeliveredFiles) ? vmsProj.salesDeliveredFiles : []),
          ...(Array.isArray(vmsProj.completedFiles) ? vmsProj.completedFiles : []),
          ...(vmsProj.deliveryFiles ? Object.values(typeof vmsProj.deliveryFiles === "object" ? vmsProj.deliveryFiles : {}).flat() : [])
        ];
        for (const f of rawFiles) {
          if (!f) continue;
          const name = f.name || (typeof f === "string" ? f.split("/").pop() : "");
          const url = f.url || (typeof f === "string" ? f : "");
          const key = `${name}_${url}`;
          if (!seen.has(key) && (name || url)) {
            seen.add(key);
            vmsDeliveredFiles.push({
              name: name || "Deliverable",
              url: url,
              size: f.size || "",
              uploadedAt: f.uploadedAt || new Date().toISOString(),
            });
          }
        }
      }

      const updateSet = {};

      if (vmsDeliveredFiles.length > 0) {
        const existingCompleted = Array.isArray(data.completedFiles) ? data.completedFiles : [];
        const existingDelivered = Array.isArray(data.deliveredFiles) ? data.deliveredFiles : [];
        const combined = [...existingCompleted, ...existingDelivered, ...vmsDeliveredFiles];
        const uniqueMerged = [];
        const seenKeys = new Set();
        for (const file of combined) {
          if (!file) continue;
          const name = file.name || (typeof file === "string" ? file.split("/").pop() : "");
          const url = file.url || (typeof file === "string" ? file : "");
          const key = `${name}_${url}`;
          if (!seenKeys.has(key) && (name || url)) {
            seenKeys.add(key);
            uniqueMerged.push({
              name: name || "Deliverable",
              url: url,
              size: file.size || "",
              uploadedAt: file.uploadedAt || new Date().toISOString(),
            });
          }
        }
        data.completedFiles = uniqueMerged;
        data.deliveredFiles = uniqueMerged;

        if (!project.completedFiles || project.completedFiles.length < uniqueMerged.length) {
          updateSet.completedFiles = uniqueMerged;
          updateSet.deliveredFiles = uniqueMerged;
        }
      }

      if (vmsPmNote) {
        data.pmNotes = vmsPmNote;
        data.notesForSales = vmsPmNote;
        if (!project.pmNotes || project.pmNotes !== vmsPmNote) {
          updateSet.pmNotes = vmsPmNote;
          updateSet.notesForSales = vmsPmNote;
        }
      }

      if (Object.keys(updateSet).length > 0) {
        Project.findByIdAndUpdate(project._id, { $set: updateSet })
          .catch(err => console.error("Error backfilling deliverables/notes onto Project:", err.message));
      }
    }

    res.json(data);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create project
router.post("/", async (req, res) => {
  const body = sanitizeProjectBody(req.body);
  body.status = body.projectStatus = initialClientStatus(body.projectStatus || body.status);
  const project = new Project(body);
  try {
    const newProject = await project.save();
    res.status(201).json(newProject);

    // Mirror into the VMS "incoming" queue so a PM sees this new project
    // in their My Projects list. Best-effort: never block/fail the admin
    // response if this secondary write has an issue.
    try {
      const payload = await buildVmsPayload(newProject._id);
      if (payload) {
        await VMSProject.create({ ...payload, status: "Incoming" });
      }
    } catch (mirrorError) {
      console.error("Failed to create VMS incoming project:", mirrorError.message);
    }
  } catch (error) {
    console.error("Create project error:", error.message, error.errors || "");
    res.status(400).json({ message: error.message });
  }
});

// Update project
router.put("/:id", async (req, res) => {
  try {
    const body = sanitizeProjectBody(req.body);

    // Status has its own rules (PM acceptance, invoices), so it never goes in as
    // a plain field. Set by the workflow only: the PM's response and delivery.
    const requestedStatus = body.projectStatus || body.status;
    for (const field of ["status", "projectStatus", "pmStatus", "pmStatusNote", "pmStatusAt", "pmDeliveredAt"]) {
      delete body[field];
    }
    let statusChange = null;
    if (requestedStatus) {
      const current = await Project.findById(req.params.id)
        .select("status projectStatus pmStatus dateOfDelivery")
        .lean();
      if (!current) return res.status(404).json({ message: "Project not found" });
      statusChange = await planClientStatus(current, requestedStatus);
      if (statusChange) {
        body.status = body.projectStatus = statusChange.status;
        if (statusChange.status === CLIENT_STATUS.DELIVERED && !body.dateOfDelivery && !current.dateOfDelivery) {
          body.dateOfDelivery = new Date();
        }
      }
    }

    // Project ID (e.g. PT25260050) is editable by Admin and Sales. It is the key
    // that links this project to its PM copy (VMSProject) and its vendor jobs,
    // so a change must be unique and must be carried across those records.
    let renamedFrom = null;
    if (body.projectId !== undefined) {
      const requested = String(body.projectId || "").trim();
      const current = await Project.findById(req.params.id).select("projectId").lean();
      if (!current) return res.status(404).json({ message: "Project not found" });

      if (!requested || requested === current.projectId) {
        delete body.projectId; // blank or unchanged: leave the stored ID alone
      } else {
        const clash = await Project.exists({ projectId: requested, _id: { $ne: req.params.id } });
        if (clash) {
          return res.status(409).json({ message: `Project ID ${requested} is already used by another project.` });
        }
        body.projectId = requested;
        renamedFrom = current.projectId;
      }
    }

    const project = await Project.findByIdAndUpdate(req.params.id, body, {
      new: true,
      runValidators: true,
    });
    if (!project) return res.status(404).json({ message: "Project not found" });

    if (renamedFrom && project.projectId !== renamedFrom) {
      try {
        await Promise.all([
          VMSProject.updateMany({ projectId: renamedFrom }, { projectId: project.projectId }),
          Job.updateMany({ projectId: renamedFrom }, { projectId: project.projectId }),
        ]);
      } catch (linkError) {
        console.error("Failed to carry Project ID change to PM/jobs:", linkError.message);
      }
    }
    await statusChange?.apply();
    res.json(project);

    // Language pairs and files are usually filled in after creation, so keep the
    // PM's pending copy in sync.
    await syncVmsIncoming(project._id);
  } catch (error) {
    if (res.headersSent) return console.error("After project update:", error.message);
    res.status(error.statusCode || 400).json({ message: error.message });
  }
});

// Upload reference / working files. Appends to whatever the project already has.
router.post(
  "/:id/files",
  upload.fields(FILE_FIELDS.map((name) => ({ name, maxCount: 20 }))),
  async (req, res) => {
    try {
      const project = await Project.findById(req.params.id);
      if (!project) return res.status(404).json({ message: "Project not found" });

      for (const field of FILE_FIELDS) {
        const uploaded = req.files?.[field] || [];
        if (!uploaded.length) continue;
        project[field] = [
          ...normalizeProjectFiles(project[field]),
          ...uploaded.map((f) => ({
            name: f.originalname,
            url: `/uploads/${f.filename}`,
          })),
        ];
      }

      await project.save();
      res.json(project);
      await syncVmsIncoming(project._id);
    } catch (error) {
      res.status(400).json({ message: error.message });
    }
  }
);

// Remove a single uploaded file from a project
router.delete("/:id/files/:field/:index", async (req, res) => {
  try {
    const { field, index } = req.params;
    if (!FILE_FIELDS.includes(field)) {
      return res.status(400).json({ message: "Unknown file field" });
    }

    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ message: "Project not found" });

    const files = normalizeProjectFiles(project[field]);
    const i = Number(index);
    if (!Number.isInteger(i) || i < 0 || i >= files.length) {
      return res.status(404).json({ message: "File not found" });
    }

    const [removed] = files.splice(i, 1);
    project[field] = files;
    await project.save();

    // Drop the file from disk too, but only if no other project still points at
    // it. Failing here must not fail the request — the record is already updated.
    if (removed.url?.startsWith("/uploads/")) {
      try {
        const stillUsed = await Project.exists({
          _id: { $ne: project._id },
          $or: FILE_FIELDS.map((f) => ({ [f]: { $elemMatch: { url: removed.url } } })),
        });
        if (!stillUsed) {
          fs.promises
            .unlink(path.join(UPLOAD_DIR, path.basename(removed.url)))
            .catch(() => {});
        }
      } catch (cleanupError) {
        console.error("File cleanup failed:", cleanupError.message);
      }
    }

    res.json(project);
    await syncVmsIncoming(project._id);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Delete project
router.delete("/:id", async (req, res) => {
  try {
    const project = await Project.findByIdAndDelete(req.params.id);
    if (!project) return res.status(404).json({ message: "Project not found" });
    res.json({ message: "Project deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
