import express from "express";
import Invoice, { nextInvoiceNumber } from "../models/Invoice.js";
import Client from "../models/Client.js";
import { isSameState, calcGst } from "../utils/gst.js";
import { invoiceProjectIds, syncProjectsFromInvoices } from "../utils/clientStatusSync.js";
import { currentInvoiceMaster, INVOICE_MASTER_FIELDS } from "../utils/invoiceMaster.js";

const router = express.Router();

const OBJECT_ID_FIELDS = ["client", "project"];

function sanitizeInvoiceBody(body) {
  const data = { ...body };
  for (const field of OBJECT_ID_FIELDS) {
    if (data[field] === "" || data[field] == null) {
      delete data[field];
    }
  }
  // When every line says which project it bills (or null), the lines decide, so
  // removing a project's line also takes the project off the invoice.
  if (Array.isArray(data.items) && data.items.every((item) => "project" in item)) {
    data.project = data.items.map((item) => item.project).filter(Boolean).pop() || null;
  }
  return data;
}

// Totals are always recomputed here from the line items, so a stale or tampered
// client can't save the wrong tax head: same-state client -> CGST + SGST,
// anyone else -> IGST (see utils/gst.js). `existing` fills in fields a partial
// update leaves out. Status-only updates (no items) keep the stored totals.
async function applyGstSplit(data, existing = {}) {
  if (!Array.isArray(data.items)) return data;
  const merged = { ...existing, ...data };

  let client = null;
  if (merged.client) {
    client = await Client.findById(merged.client).select("state gstIn country").lean();
  }

  const sameState = isSameState({
    supplierGstin: merged.fromGSTIN,
    gstin: merged.billToGSTIN || client?.gstIn,
    state: client?.state,
    country: client?.country,
  });

  const subtotal = data.items.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  const gst = calcGst(subtotal, merged, sameState);

  return {
    ...data,
    subtotal,
    cgstAmount: gst.cgstAmount,
    sgstAmount: gst.sgstAmount,
    igstAmount: gst.igstAmount,
    totalAmount: subtotal + gst.taxAmount,
  };
}

const isDuplicateNumber = (error) =>
  error?.code === 11000 && Boolean(error.keyPattern?.invoiceNumber);

const duplicateNumberMessage = (number) =>
  `Invoice # ${number} already exists. Please use a different number.`;

// Get next invoice number (for frontend preview)
router.get("/next-number", async (_req, res) => {
  try {
    res.json({ invoiceNumber: await nextInvoiceNumber() });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get all invoices
router.get("/", async (_req, res) => {
  try {
    const invoices = await Invoice.find()
      .populate("client", "name email phone address state currency gstIn")
      .populate("project", "projectName projectCode projectId")
      .sort({ createdAt: -1 });
    res.json(invoices);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get single invoice
router.get("/:id", async (req, res) => {
  try {
    const invoice = await Invoice.findById(req.params.id)
      .populate("client", "name email phone address state currency gstIn")
      .populate("project", "projectName projectCode projectId");
    if (!invoice)
      return res.status(404).json({ message: "Invoice not found" });
    res.json(invoice);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create invoice
router.post("/", async (req, res) => {
  try {
    const rawBody = sanitizeInvoiceBody(req.body);
    const master = await currentInvoiceMaster();
    for (const field of INVOICE_MASTER_FIELDS) {
      if (rawBody[field] === undefined) {
        rawBody[field] = master[field];
      }
    }
    if (rawBody.bankGSTIN === undefined && master.fromGSTIN !== undefined) {
      rawBody.bankGSTIN = master.fromGSTIN;
    }

    const body = await applyGstSplit(rawBody);

    // A number typed by the user is kept as it is. Without one, the next serial
    // is issued here: a number previewed on the client may be stale by now.
    const typedNumber = String(body.invoiceNumber || "").trim();
    if (typedNumber) body.invoiceNumber = typedNumber;
    else delete body.invoiceNumber;

    // Two invoices created at the same moment can be handed the same serial;
    // the unique index rejects the second, so take the next number and retry.
    let lastError;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      try {
        const newInvoice = await new Invoice(body).save();
        await syncProjectsFromInvoices(invoiceProjectIds(newInvoice));
        return res.status(201).json(newInvoice);
      } catch (error) {
        if (!isDuplicateNumber(error)) throw error;
        if (typedNumber) return res.status(409).json({ message: duplicateNumberMessage(typedNumber) });
        lastError = error;
      }
    }
    throw lastError;
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Update invoice
router.put("/:id", async (req, res) => {
  try {
    const body = sanitizeInvoiceBody(req.body);
    // A blank number leaves the saved one unchanged.
    const typedNumber = String(body.invoiceNumber || "").trim();
    if (typedNumber) body.invoiceNumber = typedNumber;
    else delete body.invoiceNumber;
    const existing = await Invoice.findById(req.params.id).lean();
    const invoice = await Invoice.findByIdAndUpdate(
      req.params.id,
      await applyGstSplit(body, existing || {}),
      { new: true, runValidators: true }
    );
    if (!invoice)
      return res.status(404).json({ message: "Invoice not found" });
    // Both the projects it billed before and the ones it bills now.
    await syncProjectsFromInvoices([...invoiceProjectIds(existing), ...invoiceProjectIds(invoice)]);
    res.json(invoice);
  } catch (error) {
    if (isDuplicateNumber(error)) {
      return res.status(409).json({ message: duplicateNumberMessage(String(req.body.invoiceNumber).trim()) });
    }
    res.status(400).json({ message: error.message });
  }
});

// Delete invoice
router.delete("/:id", async (req, res) => {
  try {
    const invoice = await Invoice.findByIdAndDelete(req.params.id);
    if (!invoice)
      return res.status(404).json({ message: "Invoice not found" });
    await syncProjectsFromInvoices(invoiceProjectIds(invoice));
    res.json({ message: "Invoice deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
