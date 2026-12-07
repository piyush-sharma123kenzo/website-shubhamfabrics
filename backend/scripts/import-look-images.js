// Development/ops helper: adds image files to a Look in the database that DATABASE_URL points at.
// Usage: node scripts/import-look-images.js <lookNumber> <file> [file ...]
// Files go through the same validation and processing as the Admin Console upload.
import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import { prisma } from "../src/lib/prisma.js";
import { addImages, slugForLook } from "../src/services/looks.js";

const MIME = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" };

const [lookArg, ...files] = process.argv.slice(2);
const lookNumber = Number(lookArg);
if (!lookNumber || files.length === 0) {
  console.error("Usage: node scripts/import-look-images.js <lookNumber> <file> [file ...]");
  process.exit(1);
}

const look = await prisma.look.findUnique({ where: { slug: slugForLook(lookNumber) } });
if (!look) {
  console.error(`Look ${lookNumber} does not exist. Run: npm run looks:seed`);
  process.exit(1);
}

const uploads = [];
for (const file of files) {
  const buffer = await fs.readFile(file);
  uploads.push({
    buffer,
    size: buffer.length,
    originalname: path.basename(file),
    mimetype: MIME[path.extname(file).toLowerCase()] || "application/octet-stream",
  });
}

const actor = { id: null };
const saved = await addImages(look.id, uploads, actor, null);
console.log(`Added ${saved.length} image(s) to Look ${lookNumber}. Cover: ${saved.some((i) => i.isCoverImage) ? "set" : "unchanged"}.`);
await prisma.$disconnect();
