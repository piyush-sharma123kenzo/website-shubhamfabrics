import { Router } from "express";
import { createEnquiry } from "../services/enquiries.js";

const router = Router();

function clean(value, max) {
  return String(value ?? "").trim().slice(0, max);
}

router.post("/", async (req, res) => {
  const body = req.body || {};

  // Honeypot: real users never fill this hidden field. Pretend success for bots.
  if (typeof body.websiteUrl_hp === "string" && body.websiteUrl_hp.trim() !== "") {
    return res.json({ success: true, message: "Enquiry received." });
  }

  const input = {
    name: clean(body.name || body.customerName, 120),
    email: clean(body.email, 254),
    phone: clean(body.phone, 30),
    company: clean(body.company, 160),
    message: clean(body.message, 5000),
    interestItem: clean(body.interestItem, 200) || "General Showroom Inquiry",
    interestType: clean(body.interestType, 100) || "General",
    sourceUrl: clean(body.sourceUrl, 500),
  };

  if (!input.name || !input.phone || !input.email || !input.message) {
    return res.status(400).json({ success: false, message: "Please complete all required fields." });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)) {
    return res.status(400).json({ success: false, message: "Please enter a valid email address." });
  }

  try {
    const enquiry = await createEnquiry(input, req.ip || null);
    const destination = process.env.ENQUIRY_TO || "the showroom team";
    const message =
      enquiry.emailStatus === "SENT"
        ? `Your enquiry has been delivered to ${destination}.`
        : "Your enquiry has been received. Our team will contact you shortly.";
    return res.status(201).json({ success: true, message, reference: enquiry.id });
  } catch (error) {
    console.error("Failed to save enquiry:", error.message);
    return res.status(500).json({ success: false, message: "Failed to submit enquiry. Please try again." });
  }
});

export default router;
