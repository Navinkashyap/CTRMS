import express from "express";
import { createS3Uploader, uploadedFileUrl } from "../utils/s3Upload.js";

import Client from "../models/Client.js";

const router = express.Router();

// Exported so the Sales Portal's client routes (routes/salesRoutes.js) store
// client documents in the same place with the same rules.
export const upload = createS3Uploader({
  folder: "sadminperfectras_documents",
  allowedExtensions: [
    ".jpg", ".jpeg", ".png", ".pdf", ".doc", ".docx",
    ".xls", ".xlsx", ".csv", ".ppt", ".pptx", ".txt", ".zip",
  ],
  maxFileSize: 10 * 1024 * 1024, // 10 MB per file
});


// Optional display names and descriptions sent by the form, parallel to the uploaded files.
export const takeDocumentNames = (clientData) => {
  let names = [];
  try {
    names = JSON.parse(clientData.documentNames || "[]");
  } catch (_e) {
    names = [];
  }
  delete clientData.documentNames;
  return Array.isArray(names) ? names : [];
};

export const takeDocumentDescriptions = (clientData) => {
  let descriptions = [];
  try {
    descriptions = JSON.parse(clientData.documentDescriptions || "[]");
  } catch (_e) {
    descriptions = [];
  }
  delete clientData.documentDescriptions;
  return Array.isArray(descriptions) ? descriptions : [];
};

const formatClient = (client) => ({
  _id: client._id,
  domain: client.domain,
  status: client.status,
  membership: client.membership,
  membershipCode: client.membershipCode,
  name: client.name,
  website: client.website,
  portal: client.portal || "",
  portalPassword: client.portalPassword || "",
  email: client.email,
  phone: client.phone,
  address: client.address,
  city: client.city,
  state: client.state,
  zip: client.zip,
  country: client.country,
  currency: client.currency,
  gstIn: client.gstIn || "",
  vat: client.vat || "",
  billingEmail: client.billingEmail || "",
  billingNotes: client.billingNotes || "",
  registrationDate: client.registrationDate
    ? new Date(client.registrationDate).toISOString().split("T")[0]
    : "",
  createdBy: client.createdBy,
  notes: client.notes || "",
  documents: client.documents || [],
  createdAt: client.createdAt,
  updatedAt: client.updatedAt,
});

router.get("/", async (_req, res, next) => {
  try {
    const clients = await Client.find().sort({ createdAt: -1 });
    res.json(clients.map(formatClient));
  } catch (error) {
    next(error);
  }
});

router.get("/next-membership-code", async (_req, res, next) => {
  try {
    const latestClient = await Client.findOne({
      membershipCode: /^MEM-\d+$/,
    })
      .sort({ membershipCode: -1 })
      .lean();

    const currentNumber = latestClient?.membershipCode
      ? Number(latestClient.membershipCode.split("-")[1])
      : 0;

    res.json({
      membershipCode: `MEM-${String(currentNumber + 1).padStart(3, "0")}`,
    });
  } catch (error) {
    next(error);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    const client = await Client.findById(req.params.id);

    if (!client) {
      return res.status(404).json({ message: "Client not found" });
    }

    return res.json(formatClient(client));
  } catch (error) {
    return next(error);
  }
});

router.post("/", upload.array("documents"), async (req, res, next) => {
  try {
    const clientData = { ...req.body };
    const docNames = takeDocumentNames(clientData);
    const docDescriptions = takeDocumentDescriptions(clientData);
    if (req.files && req.files.length > 0) {
      clientData.documents = req.files.map((file, i) => ({
        name: (docNames[i] || "").trim() || file.originalname,
        url: uploadedFileUrl(file),
        description: (docDescriptions[i] || "").trim(),
      }));
    }
    const client = await Client.create(clientData);
    res.status(201).json(formatClient(client));
  } catch (error) {
    next(error);
  }
});

router.put("/:id", upload.array("documents"), async (req, res, next) => {
  try {
    const clientData = { ...req.body };
    const docNames = takeDocumentNames(clientData);
    const docDescriptions = takeDocumentDescriptions(clientData);

    // If the request body sends existing documents as string (e.g. JSON.stringify)
    if (typeof clientData.existingDocuments === 'string') {
      try {
        clientData.documents = JSON.parse(clientData.existingDocuments);
      } catch (e) {
        clientData.documents = [];
      }
      delete clientData.existingDocuments;
    } else if (Array.isArray(clientData.existingDocuments)) {
      clientData.documents = clientData.existingDocuments;
      delete clientData.existingDocuments;
    } else {
      clientData.documents = [];
    }

    if (req.files && req.files.length > 0) {
      const newDocs = req.files.map((file, i) => ({
        name: (docNames[i] || "").trim() || file.originalname,
        url: uploadedFileUrl(file),
        description: (docDescriptions[i] || "").trim(),
      }));
      clientData.documents = [...clientData.documents, ...newDocs];
    }

    const client = await Client.findByIdAndUpdate(req.params.id, clientData, {
      new: true,
      runValidators: true,
    });

    if (!client) {
      return res.status(404).json({ message: "Client not found" });
    }

    return res.json(formatClient(client));
  } catch (error) {
    return next(error);
  }
});

router.delete("/:id", async (req, res, next) => {
  try {
    const client = await Client.findByIdAndDelete(req.params.id);
    if (!client) {
      return res.status(404).json({ message: "Client not found" });
    }
    // Contacts/Projects use this collection directly (see routes/salesRoutes.js),
    // so a deleted client disappears from the Sales Portal automatically — no
    // separate cleanup needed there.
    return res.json({ message: "Client deleted successfully" });
  } catch (error) {
    return next(error);
  }
});

export default router;
