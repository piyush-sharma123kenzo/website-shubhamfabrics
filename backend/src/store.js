import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(here, "..", "data");
const dataFile = path.join(dataDir, "enquiries.json");

async function readAll() {
  try {
    return JSON.parse(await readFile(dataFile, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

// Saves every enquiry to data/enquiries.json so none are lost, even without email.
export async function appendEnquiry(enquiry) {
  await mkdir(dataDir, { recursive: true });
  const all = await readAll();
  all.push(enquiry);
  await writeFile(dataFile, JSON.stringify(all, null, 2), "utf8");
}

export async function listEnquiries() {
  return readAll();
}
