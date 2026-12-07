// Sets the Owner Admin password from environment variables and signs out all of its sessions.
// Usage: ADMIN_EMAIL=... ADMIN_PASSWORD='...' npm run admin:set-owner-password
import "dotenv/config";
import { prisma } from "../src/lib/prisma.js";
import { ROLES } from "../src/lib/roles.js";
import { hashPassword, normaliseEmail, passwordPolicyError } from "../src/lib/security.js";
import { logActivity } from "../src/lib/activity.js";

async function main() {
  const email = normaliseEmail(process.env.ADMIN_EMAIL);
  const password = process.env.ADMIN_PASSWORD || "";

  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set.");
  if (!email) throw new Error("ADMIN_EMAIL is missing.");
  const policyError = passwordPolicyError(password);
  if (policyError) throw new Error(`ADMIN_PASSWORD: ${policyError}`);

  const admin = await prisma.adminUser.findUnique({ where: { email }, include: { role: true } });
  if (!admin || admin.role.name !== ROLES.OWNER) {
    throw new Error("No Owner Admin account matches ADMIN_EMAIL.");
  }

  await prisma.$transaction([
    prisma.adminUser.update({
      where: { id: admin.id },
      data: {
        passwordHash: await hashPassword(password),
        passwordChangedAt: new Date(),
        failedLoginCount: 0,
        lockedUntil: null,
      },
    }),
    prisma.adminSession.updateMany({
      where: { adminId: admin.id, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);
  await logActivity({ adminId: admin.id, action: "admin.password_changed", module: "auth", summary: "Changed by server script" });

  console.log(`Password updated for ${email}. All existing sessions were signed out.`);
  console.log("Remove ADMIN_PASSWORD from .env now.");
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
