import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import crypto from "crypto";

// Readable IDs: no 0/O, 1/I/L to avoid mix-ups when read aloud or typed
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function generateUserCode() {
  const bytes = crypto.randomBytes(6);
  let code = "";
  for (const b of bytes) code += CODE_ALPHABET[b % CODE_ALPHABET.length];
  return `CS-${code}`;
}

// Accepts "cs-7k4q9p", "7K4Q9P", " CS 7K4Q9P " etc.
export function normalizeUserCode(input = "") {
  const raw = String(input).toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^CS/, "");
  return raw.length === 6 ? `CS-${raw}` : null;
}

const userSchema = new mongoose.Schema({
  // Shown to other people in chats and projects
  name: {
    type: String,
    trim: true,
    maxLength: [40, "Name must be 40 characters or fewer"],
  },

  // An account has an email, a phone number, or both (sparse: either may be missing)
  email: {
    type: String,
    unique: true,
    sparse: true,
    trim: true,
    lowercase: true,
    minLength: [6, "Email must be atleast 6 characters Long"],
    maxLength: [50, "Email must not be longer than 50 characters"],
  },
  emailVerified: { type: Boolean, default: false },

  // E.164 format, e.g. +919876543210
  phone: {
    type: String,
    unique: true,
    sparse: true,
    trim: true,
  },
  phoneVerified: { type: Boolean, default: false },

  password: {
    type: String,
    required: true, 
    select: false,
  },

  // Public ID that other people enter to send a chat request
  userCode: {
    type: String,
    unique: true,
    sparse: true,
    index: true,
  },
});

userSchema.pre("validate", function () {
  if (!this.email && !this.phone) {
    this.invalidate("email", "An email address or phone number is required");
  }
});

// Give every new user a unique code (retry on the rare collision)
userSchema.pre("save", async function () {
  if (!this.name) this.name = (this.email || "").split("@")[ 0 ] || "ChatSphere user";
  if (this.userCode) return;
  for (let i = 0; i < 5; i++) {
    const code = generateUserCode();
    const taken = await this.constructor.exists({ userCode: code });
    if (!taken) { this.userCode = code; return; }
  }
  throw new Error("Could not generate a unique ID, please try again");
});

// Existing accounts created before IDs existed get one on startup
userSchema.statics.backfillUserCodes = async function () {
  const missing = await this.find({ $or: [
    { userCode: { $exists: false } }, { userCode: null },
    { name: { $exists: false } }, { name: null },
  ] });
  for (const user of missing) {
    await user.save();
  }
  return missing.length;
};

userSchema.statics.hashPassword = async function (password) {
  return await bcrypt.hash(password, 10);
};

userSchema.methods.isValidPassword = async function (password) {
  return await bcrypt.compare(password, this.password);
};

userSchema.methods.generateJWT = async function () {
  return jwt.sign({ _id: this._id.toString(), email: this.email }, process.env.JWT_SECRET, {
    expiresIn: "24h",
  });
};

// What other people may see about a user
userSchema.methods.toPublic = function () {
  return { _id: String(this._id), name: this.name, email: this.email, phone: this.phone, userCode: this.userCode };
};

export const PUBLIC_FIELDS = "name email phone userCode";

const User = mongoose.model("user", userSchema);

export default User;
