import mongoose from "mongoose";
import { clientStatusOf, isPmDelivered } from "../utils/workflowStatus.js";

const TaskSchema = new mongoose.Schema({
  taskName: { type: String, trim: true },
  startDate: { type: Date },
  endDate: { type: Date },
  unit: { type: String, trim: true, default: "Words" },
  quantity: { type: Number, default: 0 },
  rate: { type: Number, default: 0 },
  currency: { type: String, trim: true },
  fees: { type: Number, default: 0 },
  status: { type: String, default: "Not Started" },
});

const TargetSchema = new mongoose.Schema({
  sourceLanguage: { type: mongoose.Schema.Types.ObjectId, ref: "Language" },
  targetLanguage: { type: mongoose.Schema.Types.ObjectId, ref: "Language" },
  service: { type: mongoose.Schema.Types.ObjectId, ref: "Service" },
  tasks: [TaskSchema],
});

const ProjectSchema = new mongoose.Schema(
  {
    // Common / AddProject Info
    projectName: { type: String, required: true, trim: true },
    projectCode: { type: String, trim: true },
    client: { type: mongoose.Schema.Types.ObjectId, ref: "Client" },
    service: { type: mongoose.Schema.Types.ObjectId, ref: "Service" },
    manager: { type: String, trim: true }, // Usually from Contacts or Admins
    budget: { type: String, trim: true },
    priority: { type: String, enum: ["High", "Medium", "Low"], default: "Medium" },
    deadline: { type: Date },
    progress: { type: Number, default: 0 },
    status: { type: String, default: "Not Started" },

    // ViewProject - Project Tab
    projectId: { type: String, unique: true }, // E.g. PT25260050
    jobType: { type: String, trim: true },
    projectManager: { type: mongoose.Schema.Types.ObjectId, ref: "Contact" },
    source: { type: String, enum: ["Inhouse", "Outsource"], default: "Outsource" },
    type: { type: String, enum: ["Extended", "Non Extended"], default: "Non Extended" },
    projectStatus: { type: String, default: "In Progress" },
    receivingDate: { type: Date },
    startDate: { type: Date },
    dueDate: { type: Date },
    dueTime: { type: String, trim: true },
    dueTimeZone: { type: String, enum: ["IST", "EST"], default: "IST" },
    dateOfDelivery: { type: Date },

    // ViewProject - Company Tab
    clientContact: { type: mongoose.Schema.Types.ObjectId, ref: "Contact" },
    clientPO: { type: String, trim: true },
    clientProjectCode: { type: String, trim: true },
    isProgramGroup: { type: Boolean, default: false },
    programName: { type: String, trim: true },
    amount: { type: String, trim: true },
    description: { type: String, trim: true },

    // ViewProject - Translations Tab
    translationTool: { type: String, trim: true },
    subjectMatter: { type: String, trim: true },
    deliverable: { type: String, trim: true },
    gstEnabled: { type: Boolean, default: false },
    igstSelected: { type: Boolean, default: null },
    cgstSelected: { type: Boolean, default: null },
    sgstSelected: { type: Boolean, default: null },
    cgstPercent: { type: Number, default: 9 },
    sgstPercent: { type: Number, default: 9 },
    igstPercent: { type: Number, default: 18 },
    gstPercent: { type: Number, default: 18 },
    otherCharges: { type: Number, default: 0 },
    otherChargesLabel: { type: String, trim: true, default: "None" },
    sourceLanguage: { type: mongoose.Schema.Types.ObjectId, ref: "Language" },
    targets: [TargetSchema],

    // Uploaded files, each { name, url }. Typed Mixed rather than a subdocument
    // so legacy rows — which stored a bare filename string — still hydrate
    // instead of throwing a CastError. normalizeProjectFiles() in the routes
    // coerces both shapes to the object form.
    referenceFiles: { type: [mongoose.Schema.Types.Mixed], default: [] },
    workingFiles: { type: [mongoose.Schema.Types.Mixed], default: [] },
    completedFiles: { type: [mongoose.Schema.Types.Mixed], default: [] },
    deliveredFiles: { type: [mongoose.Schema.Types.Mixed], default: [] },
    clientPOFiles: { type: [mongoose.Schema.Types.Mixed], default: [] },

    // ViewProject - Remark Tab
    remark: { type: String, trim: true },

    // Note from PM for Sales/Admin (from PMSales)
    pmNotes: { type: String, trim: true, default: "" },
    notesForSales: { type: String, trim: true, default: "" },

    // Set by the VMS backend when the assigned PM responds to this project in
    // their "My Projects" incoming queue (see VMS/routes/vmsProjectRoutes.js).
    // Pending = still sitting in the PM's incoming list, untouched.
    pmStatus: {
      type: String,
      enum: ["Pending", "Accepted", "Rejected"],
      default: "Pending",
    },
    pmStatusNote: { type: String, trim: true, default: "" },
    pmStatusAt: { type: Date, default: null },
    // When the PM handed the finished files over. The client-facing status only
    // moves on once Admin / Sales mark the project "Delivered to Client".
    pmDeliveredAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    // Every API response carries the workflow status, including for projects
    // saved with one of the older status values.
    toJSON: {
      transform: (_doc, ret) => withClientStatus(ret),
    },
  }
);

export function withClientStatus(project) {
  if (!("status" in project) && !("projectStatus" in project)) return project; // partial select
  const pmDelivered = isPmDelivered(project);
  project.status = project.projectStatus = clientStatusOf(project);
  project.pmDelivered = pmDelivered;
  return project;
}

ProjectSchema.pre("save", async function (next) {
  if (!this.projectId) {
    const lastProject = await mongoose
      .model("Project")
      .findOne({ projectId: { $regex: /^PT2526\d{4}$/ } })
      .sort({ projectId: -1 })
      .select("projectId")
      .lean();
    const lastNumber = lastProject ? parseInt(lastProject.projectId.slice(-4), 10) : 0;
    this.projectId = `PT2526${String(lastNumber + 1).padStart(4, "0")}`;
  }
  next();
});

export default mongoose.model("Project", ProjectSchema);
