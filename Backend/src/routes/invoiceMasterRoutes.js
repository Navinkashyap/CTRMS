import express from "express";
import jwt from "jsonwebtoken";
import Admin from "../models/Admin.js";
import InvoiceMaster from "../models/InvoiceMaster.js";
import {
  DEFAULT_INVOICE_MASTER,
  INVOICE_MASTER_FIELDS,
  currentInvoiceMaster,
} from "../utils/invoiceMaster.js";

const router = express.Router();

const resolveOptionalUser = async (req) => {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;
    if (!token) return null;
    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET || "default_super_secret_key_123"
    );
    return await Admin.findById(decoded.id).lean();
  } catch {
    return null;
  }
};

router.get("/", async (_req, res, next) => {
  try {
    res.json(await currentInvoiceMaster());
  } catch (error) {
    next(error);
  }
});

const upsertInvoiceMaster = async (req, res, next) => {
  try {
    const user = await resolveOptionalUser(req);
    if (user?.role === "sales_manager") {
      return res.status(403).json({ message: "You do not have permission to change invoice master details." });
    }

    const existing = await currentInvoiceMaster();
    const nextValues = { ...existing };

    for (const field of INVOICE_MASTER_FIELDS) {
      if (req.body[field] !== undefined) {
        nextValues[field] = String(req.body[field] ?? "").trim();
      }
    }

    if (!nextValues.fromCompany) {
      return res.status(400).json({ message: "Company name under 'From' is required." });
    }

    const saved = await InvoiceMaster.findOneAndUpdate(
      { key: "default" },
      {
        key: "default",
        ...nextValues,
        updatedBy: user?.email || user?.name || "",
      },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    ).lean();

    const response = {};
    for (const field of INVOICE_MASTER_FIELDS) {
      response[field] = saved[field] !== undefined ? String(saved[field] ?? "") : DEFAULT_INVOICE_MASTER[field];
    }
    res.json(response);
  } catch (error) {
    next(error);
  }
};

router.put("/", upsertInvoiceMaster);
router.post("/", upsertInvoiceMaster);

export default router;
