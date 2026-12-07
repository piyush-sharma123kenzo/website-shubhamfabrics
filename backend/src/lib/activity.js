import { prisma } from "./prisma.js";

// Audit trail. Never pass passwords, tokens or other secrets as arguments here.
export async function logActivity({ adminId = null, action, module, recordId = null, summary = null, ipAddress = null }) {
  try {
    await prisma.activityLog.create({
      data: { adminId, action, module, recordId, summary, ipAddress },
    });
  } catch (error) {
    console.error("Failed to write activity log:", error.message);
  }
}
