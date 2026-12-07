// Creates the single Owner Admin account from environment variables.
// Usage: ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='...' npm run admin:create-owner
// Safe to re-run: if an Owner Admin already exists, nothing is changed.
import "dotenv/config";
import { prisma } from "../src/lib/prisma.js";
import { ROLES } from "../src/lib/roles.js";
import { ensureRoles } from "../src/services/auth.js";
import { hashPassword, isValidEmail, normaliseEmail, passwordPolicyError } from "../src/lib/security.js";

async function main() {
  const email = normaliseEmail(process.env.ADMIN_EMAIL);
  const password = process.env.ADMIN_PASSWORD || "";
  const name = (process.env.ADMIN_NAME || "Owner").trim();

  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set.");
  if (!isValidEmail(email)) throw new Error("ADMIN_EMAIL is missing or invalid.");
  const policyError = passwordPolicyError(password);
  if (policyError) throw new Error(`ADMIN_PASSWORD: ${policyError}`);

  await ensureRoles();

  const existingOwner = await prisma.adminUser.findFirst({
    where: { role: { name: ROLES.OWNER } },
  });
  if (existingOwner) {
    console.log(`An Owner Admin already exists (${existingOwner.email}). No changes made.`);
    return;
  }

  const ownerRole = await prisma.role.findUniqueOrThrow({ where: { name: ROLES.OWNER } });
  const passwordHash = await hashPassword(password);
  const admin = await prisma.adminUser.create({
    data: { email, name, passwordHash, roleId: ownerRole.id, passwordChangedAt: new Date() },
  });
  console.log(`Owner Admin created: ${admin.email}`);
  console.log("Remove ADMIN_PASSWORD from your environment and .env now.");
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
