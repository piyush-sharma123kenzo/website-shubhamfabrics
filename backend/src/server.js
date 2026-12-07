import "dotenv/config";
import express from "express";
import cors from "cors";
import { appendEnquiry } from "./store.js";
import { sendEnquiryEmail } from "./mailer.js";

const app = express();
const PORT = Number(process.env.PORT) || 5000;
const allowedOrigins = (process.env.CORS_ORIGIN || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      // Allow requests without an Origin header (curl, server-to-server).
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      return callback(null, false);
    },
  }),
);
app.use(express.json({ limit: "100kb" }));

app.get("/api/health", (_req, res) => {
  res.json({ success: true, message: "Shubham Fabrics API is running." });
});

app.post("/api/enquiry", async (req, res) => {
  const body = req.body || {};

  // Honeypot: real users never fill this hidden field. Pretend success for bots.
  if (typeof body.websiteUrl_hp === "string" && body.websiteUrl_hp.trim() !== "") {
    return res.json({ success: true, message: "Enquiry received." });
  }

  const name = String(body.name || body.customerName || "").trim();
  const phone = String(body.phone || "").trim();
  const email = String(body.email || "").trim();
  const message = String(body.message || "").trim();

  if (!name || !phone || !email || !message) {
    return res
      .status(400)
      .json({ success: false, message: "Please complete all required fields." });
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res
      .status(400)
      .json({ success: false, message: "Please enter a valid email address." });
  }

  const enquiry = {
    id: Date.now().toString(36),
    receivedAt: new Date().toISOString(),
    name,
    phone,
    email,
    message,
    interestItem: String(body.interestItem || "General Showroom Inquiry"),
    interestType: String(body.interestType || "General"),
    sourceUrl: String(body.sourceUrl || ""),
    submittedAt: String(body.submittedAt || ""),
  };

  try {
    await appendEnquiry(enquiry);
    const emailed = await sendEnquiryEmail(enquiry);
    const destination = process.env.ENQUIRY_TO || "the showroom team";
    return res.status(201).json({
      success: true,
      message: emailed
        ? `Your enquiry has been delivered directly to ${destination}.`
        : `Your enquiry has been saved and will be delivered to ${destination}.`,
    });
  } catch (error) {
    console.error("Failed to save enquiry:", error);
    return res
      .status(500)
      .json({ success: false, message: "Failed to submit enquiry. Please try again." });
  }
});

app.use((_req, res) => {
  res.status(404).json({ success: false, message: "Not found." });
});

app.use((error, _req, res, _next) => {
  console.error(error.message);
  res.status(500).json({ success: false, message: error.message });
});

app.listen(PORT, () => {
  console.log(`Shubham Fabrics API listening on http://localhost:${PORT}`);
});
