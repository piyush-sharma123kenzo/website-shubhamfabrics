import { API_BASE } from "./api";

// Public Looks data. Everything comes from the backend database; nothing is hardcoded here.
const SERVER_ORIGIN = API_BASE.replace(/\/api\/?$/, "");

export function absoluteImageUrl(path) {
  if (!path) return "";
  return path.startsWith("http") ? path : `${SERVER_ORIGIN}${path}`;
}

export async function getJson(path) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`);
  } catch {
    throw new Error("We could not load the Looks right now. Please try again shortly.");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw Object.assign(new Error(data.message || "We could not load the Looks right now."), { status: response.status });
  }
  return data;
}

export async function fetchPublishedLooks() {
  return (await getJson("/looks")).looks;
}

export async function fetchFeaturedLooks() {
  return (await getJson("/looks/featured")).looks;
}

export async function fetchLookBySlug(slug) {
  return (await getJson(`/looks/${encodeURIComponent(slug)}`)).look;
}
