// Sales Portal routes — used by the Sales Manager screens under src/Sales in
// the frontend. These read/write the exact same Client, Contact and Project
// collections the main admin app uses (so a client/project created here shows
// up in the admin's own Clients/Projects pages too), but are gated by JWT
// auth + per-account permission flags, unlike the existing /api/clients etc.
import express from "express";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import Client from "../models/Client.js";
import Contact from "../models/Contact.js";
import Project from "../models/Project.js";
import Invoice from "../models/Invoice.js";
import Admin from "../models/Admin.js";
import VMSProject from "../VMS/models/VMSProject.js";
import Language from "../models/Language.js";
import Tool from "../models/Tool.js";
import Specialization from "../models/Specialization.js";
import Unit from "../models/Unit.js";
import Service from "../models/Service.js";
import Type from "../models/Type.js";
import Membership from "../models/Membership.js";
import Currency from "../models/Currency.js";
import Country from "../models/Country.js";
import State from "../models/State.js";
import City from "../models/City.js";
import Department from "../models/Department.js";
import {
  buildVmsPayload,
  syncVmsIncoming,
  upload,
  FILE_FIELDS,
  normalizeProjectFiles,
  sanitizeProjectBody,
} from "./projectRoutes.js";
import {
  upload as clientDocumentUpload,
  takeDocumentNames,
  takeDocumentDescriptions,
} from "./clientRoutes.js";
import { uploadedFileUrl } from "../utils/s3Upload.js";
import { initialClientStatus } from "../utils/clientStatusSync.js";
import { requireAuth, requireRole, requirePermission } from "../middleware/auth.js";

const router = express.Router();

// Split a search box value into case-insensitive, regex-escaped word matchers.
// The text is user-typed (and now sent on every keystroke), so characters like
// "(" or "[" must never reach MongoDB as regex syntax.
const searchTerms = (value) =>
  String(value ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 6)
    .map((word) => new RegExp(word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"));

const sanitizeAdmin = (admin) => ({
  id: admin._id,
  name: admin.name,
  email: admin.email,
  mobile: admin.mobile,
  dob: admin.dob ? new Date(admin.dob).toISOString().split("T")[0] : "",
  gender: admin.gender,
  role: admin.role,
  status: admin.status,
  permissions: admin.permissions,
  createdAt: admin.createdAt,
});

/* ------------------------------------------------------------------ */
/*  Admin-only: manage Sales Manager accounts                          */
/* ------------------------------------------------------------------ */

router.get("/users", requireAuth, requireRole("superadmin"), async (_req, res, next) => {
  try {
    const users = await Admin.find({ role: "sales_manager" }).sort({ createdAt: -1 });
    res.json(users.map(sanitizeAdmin));
  } catch (error) {
    next(error);
  }
});

router.get("/users/:id", requireAuth, requireRole("superadmin"), async (req, res, next) => {
  try {
    const user = await Admin.findOne({ _id: req.params.id, role: "sales_manager" });
    if (!user) return res.status(404).json({ message: "Sales Manager not found" });
    res.json(sanitizeAdmin(user));
  } catch (error) {
    next(error);
  }
});

router.post("/users", requireAuth, requireRole("superadmin"), async (req, res, next) => {
  try {
    const { name, email, password, mobile, dob, gender, permissions } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: "Name, email and password are required" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await Admin.create({
      name,
      email: email.toLowerCase().trim(),
      password: hashedPassword,
      mobile,
      dob: dob || null,
      gender,
      role: "sales_manager",
      permissions,
    });

    res.status(201).json(sanitizeAdmin(user));
  } catch (error) {
    next(error);
  }
});

router.put("/users/:id", requireAuth, requireRole("superadmin"), async (req, res, next) => {
  try {
    const { name, mobile, dob, gender, status, permissions, password } = req.body;
    const user = await Admin.findOne({ _id: req.params.id, role: "sales_manager" });
    if (!user) return res.status(404).json({ message: "Sales Manager not found" });

    if (name !== undefined) user.name = name;
    if (mobile !== undefined) user.mobile = mobile;
    if (dob !== undefined) user.dob = dob || null;
    if (gender !== undefined) user.gender = gender;
    if (status !== undefined) user.status = status;
    if (permissions !== undefined) {
      user.permissions = { ...user.permissions.toObject(), ...permissions };
    }
    if (password) {
      user.password = await bcrypt.hash(password, 10);
    }

    await user.save();
    res.json(sanitizeAdmin(user));
  } catch (error) {
    next(error);
  }
});

router.delete("/users/:id", requireAuth, requireRole("superadmin"), async (req, res, next) => {
  try {
    const user = await Admin.findOneAndDelete({ _id: req.params.id, role: "sales_manager" });
    if (!user) return res.status(404).json({ message: "Sales Manager not found" });
    res.json({ message: "Sales Manager deleted" });
  } catch (error) {
    next(error);
  }
});

/* ------------------------------------------------------------------ */
/*  Clients — Add / View / Edit                                        */
/* ------------------------------------------------------------------ */

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Highest MEM-<n> in use + 1. Compared as numbers — sorting the strings would
// put MEM-99 after MEM-195.
const nextMembershipCode = async () => {
  const [latest] = await Client.aggregate([
    { $match: { membershipCode: /^MEM-\d+$/ } },
    { $project: { n: { $toInt: { $arrayElemAt: [{ $split: ["$membershipCode", "-"] }, 1] } } } },
    { $sort: { n: -1 } },
    { $limit: 1 },
  ]);
  return `MEM-${String((latest?.n || 0) + 1).padStart(3, "0")}`;
};

const clientNameTaken = (name, excludeId) =>
  Client.exists({
    name: { $regex: `^${escapeRegex(name.trim())}$`, $options: "i" },
    ...(excludeId ? { _id: { $ne: excludeId } } : {}),
  });

// The client form posts multipart (so it can carry documents), which means
// arrays arrive as JSON strings. A plain JSON body passes through unchanged.
const parseJsonField = (value, fallback) => {
  if (typeof value !== "string") return value ?? fallback;
  try {
    return JSON.parse(value);
  } catch (_e) {
    return value ? [value] : fallback;
  }
};

const uploadedDocuments = (files = [], names = [], descriptions = []) =>
  files.map((file, i) => ({
    name: (names[i] || "").trim() || file.originalname,
    url: uploadedFileUrl(file),
    description: (descriptions[i] || "").trim(),
  }));

router.get("/clients/next-code", requireAuth, requirePermission("clients", "add"), async (_req, res, next) => {
  try {
    res.json({ membershipCode: await nextMembershipCode() });
  } catch (error) {
    next(error);
  }
});

router.get("/clients", requireAuth, requirePermission("clients", "view"), async (req, res, next) => {
  try {
    const filter = {};
    const terms = searchTerms(req.query.search);
    if (terms.length) {
      filter.$and = terms.map((re) => ({
        $or: [{ name: re }, { membershipCode: re }, { email: re }],
      }));
    }
    const clients = await Client.find(filter).sort({ createdAt: -1 });
    res.json(clients);
  } catch (error) {
    next(error);
  }
});

router.get("/clients/:id", requireAuth, requirePermission("clients", "view"), async (req, res, next) => {
  try {
    const client = await Client.findById(req.params.id);
    if (!client) return res.status(404).json({ message: "Client not found" });
    res.json(client);
  } catch (error) {
    next(error);
  }
});

router.post(
  "/clients",
  requireAuth,
  requirePermission("clients", "add"),
  clientDocumentUpload.array("documents"),
  async (req, res, next) => {
    try {
      const data = { ...req.body };
      const docNames = takeDocumentNames(data);
      const docDescriptions = takeDocumentDescriptions(data);
      delete data.existingDocuments;

      if (!data.name?.trim()) return res.status(400).json({ message: "Client name is required" });
      if (await clientNameTaken(data.name)) {
        return res.status(409).json({ message: "A client with this name already exists." });
      }

      const client = await Client.create({
        ...data,
        membership: parseJsonField(data.membership, []),
        // Generated here rather than trusted from the form, so two people
        // adding clients at once can't both save the code they were shown.
        membershipCode: await nextMembershipCode(),
        createdBy: req.user.name || req.user.email,
        documents: uploadedDocuments(req.files, docNames, docDescriptions),
      });
      res.status(201).json(client);
    } catch (error) {
      next(error);
    }
  }
);

router.put(
  "/clients/:id",
  requireAuth,
  requirePermission("clients", "edit"),
  clientDocumentUpload.array("documents"),
  async (req, res, next) => {
    try {
      const client = await Client.findById(req.params.id);
      if (!client) return res.status(404).json({ message: "Client not found" });

      const data = { ...req.body };
      const docNames = takeDocumentNames(data);
      const docDescriptions = takeDocumentDescriptions(data);
      // The code and author are fixed once the client exists.
      delete data.membershipCode;
      delete data.createdBy;
      delete data._id;

      if (data.name !== undefined) {
        if (!data.name.trim()) return res.status(400).json({ message: "Client name is required" });
        if (await clientNameTaken(data.name, client._id)) {
          return res.status(409).json({ message: "A client with this name already exists." });
        }
      }
      if (data.membership !== undefined) data.membership = parseJsonField(data.membership, []);

      // existingDocuments is the list the user kept; when it isn't sent at all
      // the stored documents stay as they are.
      const keptDocuments =
        data.existingDocuments !== undefined
          ? parseJsonField(data.existingDocuments, [])
          : client.documents;
      delete data.existingDocuments;

      client.set({
        ...data,
        documents: [...keptDocuments, ...uploadedDocuments(req.files, docNames, docDescriptions)],
      });
      await client.save();
      res.json(client);
    } catch (error) {
      next(error);
    }
  }
);

// Deleting a client that projects or invoices still point at would leave those
// records without a client, so it is refused with the reason.
router.delete("/clients/:id", requireAuth, requirePermission("clients", "delete"), async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return res.status(404).json({ message: "Client not found" });

    const client = await Client.findById(id).select("name").lean();
    if (!client) return res.status(404).json({ message: "Client not found" });

    const [projects, invoices, contacts] = await Promise.all([
      Project.countDocuments({ client: id }),
      Invoice.countDocuments({ client: id }),
      Contact.countDocuments({ $or: [{ clientId: id }, { clientId: { $in: [null, ""] }, company: client.name }] }),
    ]);
    const blockers = [
      projects && `${projects} project${projects > 1 ? "s" : ""}`,
      invoices && `${invoices} invoice${invoices > 1 ? "s" : ""}`,
      contacts && `${contacts} contact${contacts > 1 ? "s" : ""}`,
    ].filter(Boolean);
    if (blockers.length) {
      return res.status(409).json({
        message: `"${client.name}" can't be deleted: it still has ${blockers.join(", ")}. Remove or move those first.`,
      });
    }

    await Client.findByIdAndDelete(id);
    res.json({ message: "Client deleted successfully" });
  } catch (error) {
    next(error);
  }
});

/* ------------------------------------------------------------------ */
/*  Client Contacts — Add / View / Edit / Delete                       */
/* ------------------------------------------------------------------ */

router.get("/contacts", requireAuth, requirePermission("contacts", "view"), async (req, res, next) => {
  try {
    const { clientId } = req.query;
    const filter = {};
    if (clientId) {
      // Contacts added from the admin portal used to store only the client's
      // name in `company` (no clientId), so match those by name as well.
      const client = /^[a-f\d]{24}$/i.test(clientId)
        ? await Client.findById(clientId).select("name").lean()
        : null;
      filter.$and = [{
        $or: [
          { clientId },
          ...(client ? [{ clientId: { $in: [null, ""] }, company: client.name }] : []),
        ],
      }];
    }
    // Every word must match somewhere, so "amit dey" finds first=Amit, last=Dey.
    const terms = searchTerms(req.query.search);
    if (terms.length) {
      filter.$and = [
        ...(filter.$and || []),
        ...terms.map((re) => ({
          $or: [{ firstName: re }, { lastName: re }, { email: re }, { company: re }, { phone: re }],
        })),
      ];
    }
    const contacts = await Contact.find(filter).sort({ createdAt: -1 });
    res.json(contacts);
  } catch (error) {
    next(error);
  }
});

router.get("/contacts/:id", requireAuth, requirePermission("contacts", "view"), async (req, res, next) => {
  try {
    const contact = await Contact.findById(req.params.id);
    if (!contact) return res.status(404).json({ message: "Contact not found" });
    res.json(contact);
  } catch (error) {
    next(error);
  }
});

router.post("/contacts", requireAuth, requirePermission("contacts", "add"), async (req, res, next) => {
  try {
    const contact = await Contact.create(req.body);
    res.status(201).json(contact);
  } catch (error) {
    next(error);
  }
});

router.put("/contacts/:id", requireAuth, requirePermission("contacts", "edit"), async (req, res, next) => {
  try {
    const contact = await Contact.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!contact) return res.status(404).json({ message: "Contact not found" });
    res.json(contact);
  } catch (error) {
    next(error);
  }
});

router.delete("/contacts/:id", requireAuth, requirePermission("contacts", "delete"), async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return res.status(404).json({ message: "Contact not found" });

    const contact = await Contact.findById(id).select("firstName lastName").lean();
    if (!contact) return res.status(404).json({ message: "Contact not found" });

    const used = await Project.countDocuments({ $or: [{ clientContact: id }, { projectManager: id }] });
    if (used) {
      return res.status(409).json({
        message: `This contact is used by ${used} project${used > 1 ? "s" : ""} and can't be deleted. Change the project's contact first.`,
      });
    }

    await Contact.findByIdAndDelete(id);
    res.json({ message: "Contact deleted successfully" });
  } catch (error) {
    next(error);
  }
});

/* ------------------------------------------------------------------ */
/*  Projects — Create / View                                           */
/* ------------------------------------------------------------------ */

router.get("/projects", requireAuth, requirePermission("projects", "view"), async (req, res, next) => {
  try {
    const { clientId, search } = req.query;
    const filter = {};
    if (clientId) filter.client = clientId;
    if (search) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const matchingClients = await Client.find({ name: { $regex: escaped, $options: "i" } }).select("_id");
      filter.$or = [
        { projectName: { $regex: escaped, $options: "i" } },
        { projectId: { $regex: escaped, $options: "i" } },
        { projectCode: { $regex: escaped, $options: "i" } },
        { client: { $in: matchingClients.map((c) => c._id) } },
      ];
    }
    const projects = await Project.find(filter)
      .populate("client", "name membershipCode")
      .populate("clientContact", "firstName lastName email")
      .sort({ createdAt: -1 });
    res.json(projects);
  } catch (error) {
    next(error);
  }
});

router.get("/projects/:id", requireAuth, requirePermission("projects", "view"), async (req, res, next) => {
  try {
    const project = await Project.findById(req.params.id)
      .populate("client", "name membershipCode")
      .populate("clientContact", "firstName lastName email");
    if (!project) return res.status(404).json({ message: "Project not found" });
    res.json(project);
  } catch (error) {
    next(error);
  }
});

router.post("/projects", requireAuth, requirePermission("projects", "create"), async (req, res, next) => {
  try {
    const status = initialClientStatus(req.body.projectStatus || req.body.status);
    const project = await Project.create({ ...sanitizeProjectBody(req.body), status, projectStatus: status });
    res.status(201).json(project);

    // Same as the admin's own create route: mirror into the VMS "incoming"
    // queue so a PM sees it in My Projects. Best-effort, never fails the request.
    try {
      const payload = await buildVmsPayload(project._id);
      if (payload) {
        await VMSProject.create({ ...payload, status: "Incoming" });
      }
    } catch (mirrorError) {
      console.error("Failed to create VMS incoming project:", mirrorError.message);
    }
  } catch (error) {
    next(error);
  }
});

// Reference / working files for a project the sales manager just created.
router.post(
  "/projects/:id/files",
  requireAuth,
  requirePermission("projects", "create"),
  upload.fields(FILE_FIELDS.map((name) => ({ name, maxCount: 20 }))),
  async (req, res, next) => {
    try {
      const project = await Project.findById(req.params.id);
      if (!project) return res.status(404).json({ message: "Project not found" });

      for (const field of FILE_FIELDS) {
        const uploaded = req.files?.[field] || [];
        if (!uploaded.length) continue;
        project[field] = [
          ...normalizeProjectFiles(project[field]),
          ...uploaded.map((f) => ({ name: f.originalname, url: `/uploads/${f.filename}` })),
        ];
      }

      await project.save();
      res.json(project);
      await syncVmsIncoming(project._id);
    } catch (error) {
      next(error);
    }
  }
);

router.delete("/projects/:id", requireAuth, requirePermission("projects", "view"), async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(404).json({ message: "Project not found" });
    }
    const project = await Project.findByIdAndDelete(id);
    if (!project) return res.status(404).json({ message: "Project not found" });
    res.json({ message: "Project deleted successfully" });
  } catch (error) {
    next(error);
  }
});

/* ------------------------------------------------------------------ */
/*  Masters — read-only lists the Create Project form needs            */
/* ------------------------------------------------------------------ */

const masterList = (Model, sort) => async (_req, res, next) => {
  try {
    res.json(await Model.find().sort(sort));
  } catch (error) {
    next(error);
  }
};

router.get("/masters/languages", requireAuth, masterList(Language, { name: 1 }));
router.get("/masters/tools", requireAuth, masterList(Tool, { name: 1 }));
router.get("/masters/specializations", requireAuth, masterList(Specialization, { name: 1 }));
router.get("/masters/units", requireAuth, masterList(Unit, { name: 1 }));
router.get("/masters/services", requireAuth, masterList(Service, { priority: 1, name: 1 }));

// Client / Contact form dropdowns
router.get("/masters/domains", requireAuth, masterList(Type, { type: 1 }));
router.get("/masters/memberships", requireAuth, masterList(Membership, { name: 1 }));
router.get("/masters/currencies", requireAuth, masterList(Currency, { name: 1 }));
router.get("/masters/countries", requireAuth, masterList(Country, { name: 1 }));
router.get("/masters/states", requireAuth, masterList(State, { name: 1 }));
router.get("/masters/cities", requireAuth, masterList(City, { name: 1 }));
router.get("/masters/departments", requireAuth, masterList(Department, { name: 1 }));

const zipLookupCache = new Map();
const normalizeLoc = (v) => String(v || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

const stateMatches = (officeState, targetState) => {
  const a = normalizeLoc(officeState);
  const b = normalizeLoc(targetState);
  if (!a || !b) return true;
  if (a === b || a.includes(b) || b.includes(a)) return true;
  return a.replace(/\band\b/g, "").trim() === b.replace(/\band\b/g, "").trim();
};

// Cached postal/ZIP code lookup for a City + State + Country when the static map has no entries.
router.get("/locations/zips", requireAuth, async (req, res) => {
  const country = String(req.query.country || "").trim();
  const state = String(req.query.state || "").trim();
  const city = String(req.query.city || "").trim();
  const countryCode = String(req.query.countryCode || "").trim();
  const stateCode = String(req.query.stateCode || "").trim();

  if (!city || !country) {
    return res.json({ zips: [] });
  }

  const cacheKey = `${normalizeLoc(country)}|${normalizeLoc(state)}|${normalizeLoc(city)}`;
  if (zipLookupCache.has(cacheKey)) {
    return res.json({ zips: zipLookupCache.get(cacheKey) });
  }

  const collected = new Set();

  try {
    const isIndia = countryCode.toUpperCase() === "IN" || normalizeLoc(country) === "india";
    if (isIndia) {
      try {
        const resp = await fetch(`https://api.postalpincode.in/postoffice/${encodeURIComponent(city)}`, {
          signal: AbortSignal.timeout(5000),
        });
        if (resp.ok) {
          const data = await resp.json();
          const offices = Array.isArray(data) ? data[0]?.PostOffice || [] : [];
          const stateFiltered = state ? offices.filter((o) => stateMatches(o.State, state)) : offices;
          const matching = stateFiltered.length
            ? stateFiltered
            : offices.filter((o) => normalizeLoc(o.District) === normalizeLoc(city));
          for (const office of matching) {
            if (office.Pincode) collected.add(String(office.Pincode).trim());
          }
        }
      } catch {
        // Continue to fallback providers.
      }
    }

    if (collected.size === 0 && countryCode && stateCode) {
      try {
        const zippoUrl = `https://api.zippopotam.us/${encodeURIComponent(countryCode.toLowerCase())}/${encodeURIComponent(stateCode.toLowerCase())}/${encodeURIComponent(city)}`;
        const resp = await fetch(zippoUrl, { signal: AbortSignal.timeout(4000) });
        if (resp.ok) {
          const data = await resp.json();
          for (const place of data?.places || []) {
            if (place["post code"]) collected.add(String(place["post code"]).trim());
          }
        }
      } catch {
        // Continue to fallback providers.
      }
    }

    if (collected.size === 0) {
      try {
        const query = [city, state, country].filter(Boolean).join(", ");
        const nomUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&addressdetails=1&limit=20`;
        const resp = await fetch(nomUrl, {
          headers: { "User-Agent": "Perfectrans-CTRMS/1.0" },
          signal: AbortSignal.timeout(4000),
        });
        if (resp.ok) {
          const items = await resp.json();
          for (const item of Array.isArray(items) ? items : []) {
            const code = item?.address?.postcode;
            if (code) collected.add(String(code).trim());
          }
        }
      } catch {
        // Leave collected empty so user can enter custom ZIP.
      }
    }
  } catch {
    // Return any partial results.
  }

  const zips = [...collected].filter(Boolean).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  if (zips.length > 0) {
    if (zipLookupCache.size >= 1000) {
      const oldestKey = zipLookupCache.keys().next().value;
      zipLookupCache.delete(oldestKey);
    }
    zipLookupCache.set(cacheKey, zips);
  }
  res.json({ zips });
});

/* ------------------------------------------------------------------ */
/*  Dashboard summary                                                   */
/* ------------------------------------------------------------------ */

router.get("/dashboard/summary", requireAuth, async (_req, res, next) => {
  try {
    const [clients, contacts, projects] = await Promise.all([
      Client.countDocuments(),
      Contact.countDocuments(),
      Project.countDocuments(),
    ]);
    res.json({ clients, contacts, projects });
  } catch (error) {
    next(error);
  }
});

export default router;
