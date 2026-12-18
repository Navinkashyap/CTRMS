import PayDuration from "../models/PayDuration.js";
import { DEFAULT_PAY_DURATION } from "./workflowStatus.js";

// The duration in force today; the default until Admin saves one.
export async function currentPayDuration() {
  const saved = await PayDuration.findOne({ key: "vendor" }).lean();
  return saved ? { unit: saved.unit, duration: saved.duration } : { ...DEFAULT_PAY_DURATION };
}
