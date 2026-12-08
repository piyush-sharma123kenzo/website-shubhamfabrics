import { API_BASE } from "../../lib/api";
import { ApiError, getStoredToken, clearToken } from "../api";

const SERVER_ORIGIN = API_BASE.replace(/\/api\/?$/, "");

// Uploads to the Looks endpoints with progress reporting. Resolves only after the server confirms the save.
export function uploadWithProgress(path, formData, { method = "POST", onProgress } = {}) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, `${SERVER_ORIGIN}${path}`);
    const token = getStoredToken();
    if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onerror = () => reject(new ApiError("Could not reach the server. Please check your connection and try again.", 0));
    xhr.onload = () => {
      let data = {};
      try {
        data = JSON.parse(xhr.responseText || "{}");
      } catch {
        data = {};
      }
      if (xhr.status >= 200 && xhr.status < 300 && data.success) return resolve(data);
      if (xhr.status === 401 && token) {
        clearToken();
        window.dispatchEvent(new Event("sf-admin-session-ended"));
      }
      reject(new ApiError(data.message || "The upload did not finish. Please try again.", xhr.status));
    };
    xhr.send(formData);
  });
}

// Admin-only image bytes (drafts are not public). Fetched with the session token and shown through a blob URL.
export async function fetchAdminImageBlob(imageId, variant, basePath = "/api/admin/looks/images") {
  const token = getStoredToken();
  const response = await fetch(`${SERVER_ORIGIN}${basePath}/${imageId}/${variant}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!response.ok) throw new ApiError("Image unavailable", response.status);
  return response.blob();
}

export function formatBytes(bytes) {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// Image upload rules shared by the Look and product editors. The server enforces the same limits.
export const IMAGE_MAX_BYTES = 30 * 1024 * 1024;
export const IMAGE_MAX_LABEL = "30 MB";
export const IMAGE_FORMATS_LABEL = "JPG, JPEG, PNG, WEBP, GIF, AVIF, BMP";
export const IMAGE_ACCEPT = "image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.avif,.bmp";

// Returns an error message for a file that can be rejected before uploading, or null. There is no
// dimension rule: any width and height is accepted. The server still checks the real file contents.
export function checkImageFile(file) {
  if (file.size > IMAGE_MAX_BYTES) return `Image size must not exceed ${IMAGE_MAX_LABEL}.`;
  if (file.type && !file.type.startsWith("image/")) return "This image format is not supported.";
  return null;
}

// Splits picked files into ones to upload and ones rejected here, each rejected file with its reason.
export function tagImageFiles(fileList) {
  return fileList.map((file) => {
    const error = checkImageFile(file);
    return { file, error, previewUrl: error ? null : URL.createObjectURL(file) };
  });
}
