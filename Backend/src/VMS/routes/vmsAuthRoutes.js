import express from "express";
import jwt from "jsonwebtoken";
import VMSUser from "../models/VMSUser.js";
import Vendor from "../../models/Vendor.js";
import vmsAuth from "../middleware/vmsAuth.js";
import { generateNextVendorCode } from "../utils/vendorCode.js";

const router = express.Router();

const JWT_SECRET = process.env.JWT_SECRET || "default_super_secret_key_123";
// A one-day token forced every PM, VM and vendor to sign in again daily. There is
// no refresh flow, so the lifetime itself is the session length.
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "7d";

// ─── Generate JWT Token ─────────────────────────────────────────────────────
const generateToken = (payload) => {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
};

// ─── POST /api/vms/auth/login ─── Unified login: VM, PM, Accounts & Vendor ───
router.post("/login", async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res
        .status(400)
        .json({ message: "Email and password are required" });
    }

    // Find user in VMSUser collection (Vendor Manager / Project Manager)
    const user = await VMSUser.findOne({ email: email.toLowerCase() });
    if (!user) {
      // Not a VM / PM / Accounts user — it may be a self-registered vendor.
      // One login page serves every role, so hand over to the vendor lookup
      // (which also answers 401 "Invalid email or password" when nothing matches).
      return vendorLogin(req, res, next);
    }

    if (!user.isActive) {
      return res
        .status(403)
        .json({ message: "Account is deactivated. Contact admin." });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const token = generateToken({
      id: user._id,
      email: user.email,
      role: user.role,
      type: "vms_user",
    });

    let linkedVendor = null;
    if ((user.role || "").toLowerCase() === "vendor") {
      linkedVendor = await Vendor.findOne({ email: user.email }).select("code profilePicture").lean();
    }

    return res.json({
      message: "Login successful",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        ...(linkedVendor?.code ? { code: linkedVendor.code } : {}),
        ...(linkedVendor?.profilePicture ? { profilePicture: linkedVendor.profilePicture } : {}),
      },
    });
  } catch (error) {
    next(error);
  }
});

// ─── POST /api/vms/auth/vendor/login ─── Vendor email+password login ────────
// Checks both: Vendor collection (self-registered) AND VMSUser collection (created by Vendor Manager)
async function vendorLogin(req, res, next) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res
        .status(400)
        .json({ message: "Email and password are required" });
    }

    // ── 1. Check self-registered Vendor collection first ──────────────────────
    const vendor = await Vendor.findOne({ email: email.toLowerCase() });
    if (vendor) {
      if (!vendor.isActive) {
        return res
          .status(403)
          .json({ message: "Account is deactivated. Contact admin." });
      }

      if (!vendor.password) {
        return res.status(401).json({
          message:
            "No password set for this account. Please login with Google or set a password.",
        });
      }

      const isMatch = await vendor.comparePassword(password);
      if (!isMatch) {
        return res.status(401).json({ message: "Invalid email or password" });
      }

      const token = generateToken({
        id: vendor._id,
        email: vendor.email,
        role: "vendor",
        type: "vendor",
      });

      return res.json({
        message: "Login successful",
        token,
        user: {
          id: vendor._id,
          name: vendor.name,
          email: vendor.email,
          role: "vendor",
          code: vendor.code,
          profilePicture: vendor.profilePicture,
        },
      });
    }

    // ── 2. Check VMSUser collection (vendors created by Vendor Manager) ───────
    const vmsUser = await VMSUser.findOne({ email: email.toLowerCase() });
    if (vmsUser) {
      if (!vmsUser.isActive) {
        return res
          .status(403)
          .json({ message: "Account is deactivated. Contact admin." });
      }

      const isMatch = await vmsUser.comparePassword(password);
      if (!isMatch) {
        return res.status(401).json({ message: "Invalid email or password" });
      }

      const token = generateToken({
        id: vmsUser._id,
        email: vmsUser.email,
        role: vmsUser.role,
        type: "vms_user",
      });

      let linkedVendor = null;
      if ((vmsUser.role || "").toLowerCase() === "vendor") {
        linkedVendor = await Vendor.findOne({ email: vmsUser.email }).select("code profilePicture").lean();
      }

      return res.json({
        message: "Login successful",
        token,
        user: {
          id: vmsUser._id,
          name: vmsUser.name,
          email: vmsUser.email,
          role: vmsUser.role,
          ...(linkedVendor?.code ? { code: linkedVendor.code } : {}),
          ...(linkedVendor?.profilePicture ? { profilePicture: linkedVendor.profilePicture } : {}),
        },
      });
    }

    // ── 3. Not found in either collection ─────────────────────────────────────
    return res.status(401).json({ message: "Invalid email or password" });
  } catch (error) {
    next(error);
  }
}
router.post("/vendor/login", vendorLogin);

// ─── POST /api/vms/auth/vendor/google ─── Vendor Google login ───────────────
router.post("/vendor/google", async (req, res, next) => {
  try {
    const { email, name, googleId, profilePicture } = req.body;

    if (!email || !googleId) {
      return res
        .status(400)
        .json({ message: "Email and Google ID are required" });
    }

    // Check if vendor exists by email or googleId
    let vendor = await Vendor.findOne({
      $or: [{ email: email.toLowerCase() }, { googleId }],
    });

    if (vendor) {
      // Update Google info if not already set
      if (!vendor.googleId) {
        vendor.googleId = googleId;
      }
      if (profilePicture && !vendor.profilePicture) {
        vendor.profilePicture = profilePicture;
      }
      await vendor.save();
    } else {
      // Create new vendor with Google account
      const vendorCode = await generateNextVendorCode("G-");
      const displayName = name || email.split("@")[0];
      const gNameParts = displayName.trim().split(/\s+/);
      const gFirstName = gNameParts[0] || "";
      const gLastName = gNameParts.slice(1).join(" ") || "";
      vendor = await Vendor.create({
        code: vendorCode,
        name: displayName,
        firstName: gFirstName,
        lastName: gLastName,
        email: email.toLowerCase(),
        googleId,
        profilePicture: profilePicture || "",
      });
    }

    if (!vendor.isActive) {
      return res
        .status(403)
        .json({ message: "Account is deactivated. Contact admin." });
    }

    const token = generateToken({
      id: vendor._id,
      email: vendor.email,
      role: "vendor",
      type: "vendor",
    });

    return res.json({
      message: "Login successful",
      token,
      user: {
        id: vendor._id,
        name: vendor.name,
        email: vendor.email,
        role: "vendor",
        code: vendor.code,
        profilePicture: vendor.profilePicture,
      },
    });
  } catch (error) {
    next(error);
  }
});

// ─── POST /api/vms/auth/vendor/register ─── Vendor manual registration ──────
router.post("/vendor/register", async (req, res, next) => {
  try {
    const {
      name,
      fullName,
      companyName,
      accountType,
      email,
      password,
      mobile,
      mobileCode,
      country,
    } = req.body;

    if (!name || !email || !password) {
      return res
        .status(400)
        .json({ message: "Name, email and password are required" });
    }

    if (password.length < 6) {
      return res
        .status(400)
        .json({ message: "Password must be at least 6 characters" });
    }

    // Check if vendor already exists
    const existingVendor = await Vendor.findOne({
      email: email.toLowerCase(),
    });
    if (existingVendor) {
      return res
        .status(409)
        .json({ message: "Email already registered. Please login." });
    }

    // Generate vendor code
    const vendorCode = await generateNextVendorCode("V-");

    // Split personal name into firstName and lastName so it shows in Personal Details
    const normalizedAccountType =
      accountType === "Company"
        ? "Company"
        : accountType === "Freelancer"
          ? "Freelancer"
          : "";
    const personalName = String(fullName || name).trim();
    const nameParts = personalName.split(/\s+/);
    const firstName = nameParts[0] || "";
    const lastName = nameParts.slice(1).join(" ") || "";

    const vendor = await Vendor.create({
      code: vendorCode,
      name,
      firstName,
      lastName,
      accountType: normalizedAccountType,
      companyName: normalizedAccountType === "Company" ? String(companyName || "").trim() : "",
      email: email.toLowerCase(),
      password,
      mobile: mobile || "",
      ...(mobileCode ? { mobileCode } : {}),
      country: country || "",
    });

    const token = generateToken({
      id: vendor._id,
      email: vendor.email,
      role: "vendor",
      type: "vendor",
    });

    return res.status(201).json({
      message: "Registration successful",
      token,
      user: {
        id: vendor._id,
        name: vendor.name,
        email: vendor.email,
        mobileCode: vendor.mobileCode,
        mobile: vendor.mobile,
        role: "vendor",
        code: vendor.code,
      },
    });
  } catch (error) {
    next(error);
  }
});

// ─── POST /api/vms/auth/forgot-password ─── Forgot password ─────────────────
router.post("/forgot-password", async (req, res, next) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ message: "Email is required" });
    }

    // Check in both VMSUser and Vendor collections
    const vmsUser = await VMSUser.findOne({ email: email.toLowerCase() });
    const vendor = await Vendor.findOne({ email: email.toLowerCase() });

    if (!vmsUser && !vendor) {
      // Return success anyway to prevent email enumeration
      return res.json({
        message: "If this email exists, a password reset link has been sent.",
      });
    }

    // TODO: Implement actual email sending with nodemailer
    // For now, return success response
    return res.json({
      message: "If this email exists, a password reset link has been sent.",
    });
  } catch (error) {
    next(error);
  }
});

// ─── POST /api/vms/auth/reset-password ─── Change own password ─────────────
// Signed-in users only, for their own account, and only with the current
// password — without those checks anyone could reset anyone's password.
router.post("/reset-password", vmsAuth, async (req, res, next) => {
  try {
    const { email, newPassword, currentPassword } = req.body;

    if (!email || !newPassword || !currentPassword) {
      return res.status(400).json({ message: "Email, current password and new password are required" });
    }

    if (String(req.vmsAuth.email || "").toLowerCase() !== String(email).toLowerCase()) {
      return res.status(403).json({ message: "You can only change your own password" });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters long" });
    }

    const user = await VMSUser.findOne({ email: email.toLowerCase() });
    if (!user) {
      const vendor = await Vendor.findOne({ email: email.toLowerCase() });
      if (vendor) {
        if (currentPassword) {
          const isMatch = await vendor.comparePassword(currentPassword);
          if (!isMatch) {
            return res.status(400).json({ message: "Current password does not match" });
          }
        }
        vendor.password = newPassword;
        await vendor.save();
        return res.json({ message: "Password updated successfully" });
      }
      return res.status(404).json({ message: "User account not found" });
    }

    if (currentPassword) {
      const isMatch = await user.comparePassword(currentPassword);
      if (!isMatch) {
        return res.status(400).json({ message: "Current password does not match" });
      }
    }

    user.password = newPassword;
    await user.save();

    return res.json({ message: "Password updated successfully" });
  } catch (error) {
    next(error);
  }
});

// ─── POST /api/vms/auth/logout ─── Logout ───────────────────────────────────
router.post("/logout", (_req, res) => {
  // JWT is stateless — client-side token removal handles logout
  res.json({ message: "Logged out successfully" });
});

export default router;
