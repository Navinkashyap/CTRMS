import express from "express";
import bcrypt from "bcryptjs";
import VMSUser from "../models/VMSUser.js";
import Vendor from "../../models/Vendor.js";
import VendorTranslationService from "../../models/VendorTranslationService.js";
import vmsAuth from "../middleware/vmsAuth.js";
import { generateNextVendorCode } from "../utils/vendorCode.js";

const router = express.Router();
router.use(vmsAuth);

const ALLOWED_TITLES = ["Mr.", "Mrs.", "Ms.", "Dr."];
const resolveNameParts = ({ name = "", title = "", firstName = "", lastName = "" }) => {
  const explicitTitle = ALLOWED_TITLES.includes(title) ? title : "";
  if (firstName || lastName) {
    return {
      title: explicitTitle,
      firstName: String(firstName).trim(),
      lastName: String(lastName).trim(),
    };
  }
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length && ALLOWED_TITLES.includes(parts[0])) {
    return {
      title: parts[0],
      firstName: parts[1] || "",
      lastName: parts.slice(2).join(" ") || "",
    };
  }
  return {
    title: explicitTitle,
    firstName: parts[0] || "",
    lastName: parts.slice(1).join(" ") || "",
  };
};

// GET /api/vms/users
router.get("/", async (req, res, next) => {
  try {
    // In a real app we might want pagination and filtering here.
    // For now, returning all users.
    const users = await VMSUser.find({}).sort({ createdAt: -1 });
    res.json(users);
  } catch (error) {
    next(error);
  }
});

// POST /api/vms/users
router.post("/", async (req, res, next) => {
  try {
    const { name, title, firstName, lastName, email, password, role, countryCode, contactNo, dob, address, gender, isActive } = req.body;
    
    // Use a default password if not provided
    const userPassword = password || "123456";
    const normalizedEmail = String(email || "").trim().toLowerCase();
    const isVendorRole = String(role || "").toLowerCase() === "vendor";

    const existingUser = await VMSUser.findOne({ email: normalizedEmail });
    const existingVendor = await Vendor.findOne({ email: normalizedEmail });
    if (existingUser || existingVendor) {
      return res.status(409).json({ message: "E-mail already exists" });
    }

    const newUser = new VMSUser({
      name,
      email: normalizedEmail,
      password: userPassword,
      role,
      countryCode,
      contactNo,
      dob,
      address,
      gender,
      isActive: isActive !== undefined ? isActive : true,
    });

    await newUser.save();

    // Every new vendor user also gets a blank Vendor profile (except the 4 creation fields)
    // so the Vendor Manager can complete Personal, Services & Languages, Expertise & Tools,
    // and Financial Details from the standard multi-tab profile page.
    let createdVendor = null;
    if (isVendorRole) {
      const resolved = resolveNameParts({ name, title, firstName, lastName });
      const vendorCode = await generateNextVendorCode("V-");
      createdVendor = await Vendor.create({
        code: vendorCode,
        name: [resolved.title, resolved.firstName, resolved.lastName].filter(Boolean).join(" ").trim() || String(name || "").trim(),
        title: resolved.title,
        firstName: resolved.firstName,
        lastName: resolved.lastName,
        email: normalizedEmail,
        password: userPassword,
        mobileCode: countryCode || "",
        mobile: contactNo || "",
        phoneCode: "",
        altPhoneCode: "",
        motherTongue: "",
        dob: dob || undefined,
        address: address || "",
        isActive: isActive !== undefined ? isActive : true,
      });
    }

    res.status(201).json({
      message: "User created successfully",
      user: newUser,
      vendorCode: createdVendor?.code || null,
    });
  } catch (error) {
    next(error);
  }
});

// PUT /api/vms/users/:id
router.put("/:id", async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, title, firstName, lastName, email, role, countryCode, contactNo, dob, address, gender, isActive } = req.body;

    const user = await VMSUser.findById(id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const oldEmail = user.email;
    const normalizedEmail = email !== undefined ? String(email).trim().toLowerCase() : undefined;
    if (normalizedEmail !== undefined && normalizedEmail !== oldEmail) {
      const duplicateUser = await VMSUser.findOne({ email: normalizedEmail, _id: { $ne: id } });
      const duplicateVendor = await Vendor.findOne({ email: normalizedEmail });
      if (duplicateUser || duplicateVendor) {
        return res.status(409).json({ message: "E-mail already exists" });
      }
    }

    if (name !== undefined) user.name = name;
    if (normalizedEmail !== undefined) user.email = normalizedEmail;
    if (role !== undefined) user.role = role;
    if (countryCode !== undefined) user.countryCode = countryCode;
    if (contactNo !== undefined) user.contactNo = contactNo;
    if (dob !== undefined) user.dob = dob;
    if (address !== undefined) user.address = address;
    if (gender !== undefined) user.gender = gender;
    if (isActive !== undefined) user.isActive = isActive;

    await user.save();

    if ((user.role || "").toLowerCase() === "vendor") {
      const linkedVendor = await Vendor.findOne({ email: oldEmail });
      if (linkedVendor) {
        if (name !== undefined || firstName !== undefined || lastName !== undefined || title !== undefined) {
          const resolved = resolveNameParts({
            name: name !== undefined ? name : linkedVendor.name,
            title: title !== undefined ? title : linkedVendor.title,
            firstName,
            lastName,
          });
          linkedVendor.title = resolved.title;
          linkedVendor.firstName = resolved.firstName;
          linkedVendor.lastName = resolved.lastName;
          linkedVendor.name = [resolved.title, resolved.firstName, resolved.lastName].filter(Boolean).join(" ").trim() || linkedVendor.name;
        }
        if (email !== undefined) linkedVendor.email = user.email;
        if (countryCode !== undefined) linkedVendor.mobileCode = countryCode;
        if (contactNo !== undefined) linkedVendor.mobile = contactNo;
        if (isActive !== undefined) linkedVendor.isActive = isActive;
        await linkedVendor.save();
      }
    }

    res.json({ message: "User updated successfully", user });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/vms/users/:id
router.delete("/:id", async (req, res, next) => {
  try {
    const { id } = req.params;
    const user = await VMSUser.findByIdAndDelete(id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    if ((user.role || "").toLowerCase() === "vendor" && user.email) {
      const matchingVendor = await Vendor.findOne({ email: user.email.toLowerCase() });
      const isSameVendor =
        matchingVendor &&
        !matchingVendor.legacyImport?.vendorId &&
        String(matchingVendor.name || "").trim().toLowerCase() === String(user.name || "").trim().toLowerCase();
      if (isSameVendor) {
        await Vendor.deleteOne({ _id: matchingVendor._id });
        if (matchingVendor.code) {
          await VendorTranslationService.deleteOne({ vendorCode: matchingVendor.code });
        }
      }
    }
    res.json({ message: "User deleted successfully" });
  } catch (error) {
    next(error);
  }
});

export default router;
