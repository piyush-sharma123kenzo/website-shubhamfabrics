import { getJson } from "./looksApi";

// Public website content (homepage sections, live banners, festival greeting) from the database.
// The server returns only what is published and within its dates.
export async function fetchHomepage() {
  return getJson("/cms/homepage");
}
