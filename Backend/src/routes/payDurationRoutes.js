import express from "express";
import PayDuration from "../models/PayDuration.js";
import { requireAuth } from "../middleware/auth.js";
import { currentPayDuration } from "../utils/payDuration.js";

const router = express.Router();

const MAX = { Days: 365, Months: 12 };

router.get("/", async (_req, res, next) => {
  try {
    res.json(await currentPayDuration());
  } catch (error) {
    next(error);
  }
});

// This decides when vendors get paid, so it needs a login, and not a Sales one.
router.put("/", requireAuth, async (req, res, next) => {
  try {
    if (req.user.role === "sales_manager") {
      return res.status(403).json({ message: "You do not have permission to change the pay duration." });
    }
    const { unit } = req.body;
    const duration = Number(req.body.duration);
    if (!Object.hasOwn(MAX, unit)) {
      return res.status(400).json({ message: "Choose Days or Months." });
    }
    if (!Number.isInteger(duration) || duration < 1 || duration > MAX[unit]) {
      return res.status(400).json({ message: `Enter a whole number from 1 to ${MAX[unit]} ${unit.toLowerCase()}.` });
    }
    await PayDuration.findOneAndUpdate(
      { key: "vendor" },
      { unit, duration, updatedBy: req.user.email || req.user.name || "" },
      { upsert: true, runValidators: true }
    );
    res.json({ unit, duration });
  } catch (error) {
    next(error);
  }
});

export default router;
