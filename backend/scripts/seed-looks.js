// Creates the 20 Look slots (all unpublished). Safe to run again: existing Looks are kept.
import "dotenv/config";
import { prisma } from "../src/lib/prisma.js";
import { seedLookSlots } from "../src/services/looks.js";

const created = await seedLookSlots();
console.log(`Created ${created} new Look slot(s). Existing Looks were left unchanged.`);
await prisma.$disconnect();
