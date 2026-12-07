import { API_BASE } from "../lib/api";

// API_BASE ends in /api. Admin paths already include /api, so only the origin is needed here.
const SERVER_ORIGIN = API_BASE.replace(/\/api\/?$/, "");

export const ADMIN_TOKEN_KEY = "sf_admin_token";

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function getStoredToken() {
  try {
    return sessionStorage.getItem(ADMIN_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function storeToken(token) {
  sessionStorage.setItem(ADMIN_TOKEN_KEY, token);
}

export function clearToken() {
  sessionStorage.removeItem(ADMIN_TOKEN_KEY);
}

// Calls the backend. Any 401 on an authenticated request signs the admin out everywhere in the app.
export async function adminRequest(path, { method = "GET", body, auth = true } = {}) {
  const headers = { "Content-Type": "application/json" };
  const token = auth ? getStoredToken() : null;
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${SERVER_ORIGIN}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError("Could not reach the server. Please check your connection and try again.", 0);
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401 && token) {
      clearToken();
      window.dispatchEvent(new Event("sf-admin-session-ended"));
    }
    throw new ApiError(data.message || "Something went wrong. Please try again.", response.status);
  }
  return data;
}
