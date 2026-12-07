import crypto from "node:crypto";
import { AppError } from "../lib/errors.js";

// Cloudinary stores the image files. Only metadata and Cloudinary references are stored in PostgreSQL.

export const MEDIA_FOLDERS = {
  HOMEPAGE: "shubham/homepage",
  ABOUT: "shubham/about",
  PRODUCTS: "shubham/products",
  GALLERY: "shubham/gallery",
  MANUFACTURING: "shubham/manufacturing",
  OTHER: "shubham/other",
};

export const ALLOWED_FORMATS = ["jpg", "jpeg", "png", "webp", "avif"];
export const MAX_BYTES = 10 * 1024 * 1024; // 10 MB

const API_BASE = (process.env.CLOUDINARY_API_BASE || "https://api.cloudinary.com").replace(/\/$/, "");

export function cloudinaryConfigured() {
  return Boolean(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET);
}

function requireCloudinary() {
  if (!cloudinaryConfigured()) {
    throw new AppError(503, "Image storage is not configured yet. Please contact the site administrator.");
  }
}

// Signature per Cloudinary's signed-upload rules: sort params, join as key=value&..., append the API secret, SHA-1.
export function signParams(params, apiSecret) {
  const payload = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join("&");
  return crypto.createHash("sha1").update(payload + apiSecret).digest("hex");
}

export function folderFor(key) {
  const folder = MEDIA_FOLDERS[key];
  if (!folder) throw new AppError(400, "Unknown media folder.");
  return folder;
}

export function createUploadSignature(folderKey, now = Date.now()) {
  requireCloudinary();
  const folder = folderFor(folderKey);
  const timestamp = Math.floor(now / 1000);
  const params = { folder, timestamp, allowed_formats: ALLOWED_FORMATS.join(",") };
  return {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
    timestamp,
    folder,
    allowedFormats: ALLOWED_FORMATS,
    maxBytes: MAX_BYTES,
    signature: signParams(params, process.env.CLOUDINARY_API_SECRET),
  };
}

function basicAuthHeader() {
  const token = Buffer.from(`${process.env.CLOUDINARY_API_KEY}:${process.env.CLOUDINARY_API_SECRET}`).toString("base64");
  return `Basic ${token}`;
}

// Confirms an upload with Cloudinary itself, so the browser cannot register arbitrary images.
export async function fetchResource(publicId) {
  requireCloudinary();
  const url = `${API_BASE}/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/resources/image/upload/${encodeURIComponent(publicId)}`;
  const response = await fetch(url, { headers: { Authorization: basicAuthHeader() } });
  if (response.status === 404) throw new AppError(404, "That image was not found in Cloudinary.");
  if (!response.ok) throw new AppError(502, "Could not confirm the upload with Cloudinary. Please try again.");
  return response.json();
}

export async function destroyResource(publicId) {
  requireCloudinary();
  const url = `${API_BASE}/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/resources/image/upload?public_ids[]=${encodeURIComponent(publicId)}`;
  const response = await fetch(url, { method: "DELETE", headers: { Authorization: basicAuthHeader() } });
  if (!response.ok) throw new AppError(502, "Could not delete the image from Cloudinary.");
}

export function validateResource(resource, folderKey) {
  const folder = folderFor(folderKey);
  if (!resource.public_id || !resource.public_id.startsWith(`${folder}/`)) {
    throw new AppError(400, "Image was uploaded to the wrong folder.");
  }
  if (!ALLOWED_FORMATS.includes(String(resource.format || "").toLowerCase())) {
    throw new AppError(400, "Only JPG, PNG, WebP and AVIF images are allowed.");
  }
  if (!Number.isFinite(resource.bytes) || resource.bytes > MAX_BYTES) {
    throw new AppError(400, "Images must be 10 MB or smaller.");
  }
  if (!resource.secure_url || !resource.secure_url.startsWith("https://")) {
    throw new AppError(400, "Invalid image URL returned by Cloudinary.");
  }
}
