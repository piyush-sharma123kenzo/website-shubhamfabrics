import { Router } from "express";
import { AppError } from "../lib/errors.js";
import { ROLES } from "../lib/roles.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { logActivity } from "../lib/activity.js";
import * as enquiries from "../services/enquiries.js";

const router = Router();
const allowed = requireRole(ROLES.OWNER, ROLES.ENQUIRY);

function parseDate(value, endOfDay) {
  if (!value) return undefined;
  const date = new Date(`${value}${endOfDay ? "T23:59:59.999" : "T00:00:00"}+05:30`); // IST
  return Number.isNaN(date.getTime()) ? undefined : date;
}

router.get("/enquiries", requireAuth, allowed, async (req, res, next) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const pageSize = Math.min(100, Math.max(1, Number.parseInt(req.query.pageSize, 10) || 25));
    const result = await enquiries.listEnquiries({
      page,
      pageSize,
      status: req.query.status,
      search: String(req.query.search || "").trim().slice(0, 100),
      from: parseDate(req.query.from, false),
      to: parseDate(req.query.to, true),
    });
    res.json({ success: true, page, pageSize, ...result });
  } catch (error) {
    next(error);
  }
});

router.get("/enquiries/:id", requireAuth, allowed, async (req, res, next) => {
  try {
    res.json({ success: true, enquiry: await enquiries.getEnquiry(req.params.id) });
  } catch (error) {
    next(error);
  }
});

router.patch("/enquiries/:id", requireAuth, allowed, async (req, res, next) => {
  try {
    const enquiry = await enquiries.setEnquiryStatus(req.params.id, req.body?.status);
    await logActivity({
      adminId: req.admin.id,
      action: "enquiry.status_changed",
      module: "enquiries",
      recordId: enquiry.id,
      summary: `Status set to ${enquiry.status}`,
      ipAddress: req.ip || null,
    });
    res.json({ success: true, enquiry });
  } catch (error) {
    next(error);
  }
});

router.post("/enquiries/:id/notes", requireAuth, allowed, async (req, res, next) => {
  try {
    const note = await enquiries.addEnquiryNote(req.params.id, req.body?.body, req.admin.id);
    await logActivity({
      adminId: req.admin.id,
      action: "enquiry.note_added",
      module: "enquiries",
      recordId: req.params.id,
      ipAddress: req.ip || null,
    });
    res.status(201).json({ success: true, note });
  } catch (error) {
    next(error);
  }
});

export default router;
