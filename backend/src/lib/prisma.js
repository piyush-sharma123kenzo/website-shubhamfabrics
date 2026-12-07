import { PrismaClient } from "@prisma/client";

// One shared client per process.
export const prisma = new PrismaClient({
  log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
});
