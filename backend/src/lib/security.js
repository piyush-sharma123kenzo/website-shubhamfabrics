import bcrypt from "bcryptjs";
import crypto from "node:crypto";

const BCRYPT_COST = 12;

export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;

export function hashPassword(password) {
  return bcrypt.hash(password, BCRYPT_COST);
}

export function verifyPassword(password, hash) {
  return bcrypt.compare(password, hash);
}

// Used when the email is unknown, so response time does not reveal which accounts exist.
let dummyHashPromise;
export function dummyVerify(password) {
  dummyHashPromise ??= bcrypt.hash("dummy-password-for-timing", BCRYPT_COST);
  return dummyHashPromise.then((hash) => bcrypt.compare(password, hash));
}

// Opaque random tokens. Only the SHA-256 hash is stored in the database.
export function generateToken() {
  return crypto.randomBytes(32).toString("base64url");
}

export function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function normaliseEmail(email) {
  return String(email || "").trim().toLowerCase();
}

export function isValidEmail(email) {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// Returns an error message, or null when the password is acceptable.
export function passwordPolicyError(password) {
  if (typeof password !== "string") return "Password is required.";
  if (password.length < PASSWORD_MIN_LENGTH) {
    return `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`;
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    return `Password must be at most ${PASSWORD_MAX_LENGTH} characters.`;
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return "Password must contain at least one letter and one number.";
  }
  return null;
}
