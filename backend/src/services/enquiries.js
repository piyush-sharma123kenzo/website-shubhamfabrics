import { prisma } from "../lib/prisma.js";
import { AppError } from "../lib/errors.js";
import { sendEnquiryNotification } from "../mailer.js";

export const ENQUIRY_STATUSES = ["NEW", "IN_PROGRESS", "CONTACTED", "RESOLVED"];

// Saves the enquiry first. Email is attempted afterwards and its outcome is stored, so a
// failed email never loses the enquiry.
export async function createEnquiry(input, ipAddress) {
  const enquiry = await prisma.customerEnquiry.create({
    data: {
      name: input.name,
      email: input.email,
      phone: input.phone,
      company: input.company || null,
      interestItem: input.interestItem,
      interestType: input.interestType,
      message: input.message,
      sourceUrl: input.sourceUrl || null,
      ipAddress,
    },
  });

  const result = await sendEnquiryNotification(enquiry);
  return prisma.customerEnquiry.update({
    where: { id: enquiry.id },
    data: { emailStatus: result.status, emailError: result.error },
  });
}

export async function listEnquiries({ page, pageSize, status, search, from, to }) {
  const where = {};
  if (status && ENQUIRY_STATUSES.includes(status)) where.status = status;
  if (search) {
    where.OR = [
      { name: { contains: search, mode: "insensitive" } },
      { email: { contains: search, mode: "insensitive" } },
      { phone: { contains: search } },
      { interestItem: { contains: search, mode: "insensitive" } },
    ];
  }
  if (from || to) {
    where.submittedAt = {};
    if (from) where.submittedAt.gte = from;
    if (to) where.submittedAt.lte = to;
  }
  const [total, items] = await Promise.all([
    prisma.customerEnquiry.count({ where }),
    prisma.customerEnquiry.findMany({
      where,
      skip: (page - 1) * pageSize,
      take: pageSize,
      orderBy: { submittedAt: "desc" },
    }),
  ]);
  return { total, items };
}

export async function getEnquiry(id) {
  const enquiry = await prisma.customerEnquiry.findUnique({
    where: { id },
    include: {
      notes: {
        orderBy: { createdAt: "desc" },
        include: { admin: { select: { email: true, name: true } } },
      },
    },
  });
  if (!enquiry) throw new AppError(404, "Enquiry not found.");
  return enquiry;
}

export async function setEnquiryStatus(id, status) {
  if (!ENQUIRY_STATUSES.includes(status)) throw new AppError(400, "Unknown enquiry status.");
  await getEnquiry(id);
  return prisma.customerEnquiry.update({ where: { id }, data: { status } });
}

export async function addEnquiryNote(id, body, adminId) {
  const text = String(body || "").trim();
  if (!text) throw new AppError(400, "Note cannot be empty.");
  if (text.length > 2000) throw new AppError(400, "Note must be 2000 characters or fewer.");
  await getEnquiry(id);
  return prisma.enquiryNote.create({ data: { enquiryId: id, body: text, adminId } });
}
