import express from "express";
import cors from "cors";
import helmet from "helmet";
import enquiryRouter from "./routes/enquiry.js";
import adminRouter from "./routes/admin.js";
import adminEnquiriesRouter from "./routes/adminEnquiries.js";
import adminMediaRouter from "./routes/adminMedia.js";
import looksRouter from "./routes/looks.js";
import adminLooksRouter from "./routes/adminLooks.js";
import catalogRouter from "./routes/catalog.js";
import adminCatalogRouter from "./routes/adminCatalog.js";
import mediaRouter from "./routes/media.js";
import cmsRouter from "./routes/cms.js";
import adminCmsRouter from "./routes/adminCms.js";
import { adminApiLimiter } from "./middleware/rateLimit.js";
import { AppError } from "./lib/errors.js";
import { prisma } from "./lib/prisma.js";

export function allowedOrigins() {
  return (process.env.CORS_ORIGIN || "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}

export function createApp() {
  const app = express();
  app.set("trust proxy", 1); // Render and Vercel sit in front of the API
  app.disable("x-powered-by");

  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
  const origins = allowedOrigins();
  app.use(
    cors({
      origin(origin, callback) {
        // No Origin header means a server-side or curl request, which is not a browser CORS case.
        if (!origin || origins.includes(origin)) return callback(null, true);
        return callback(null, false);
      },
      allowedHeaders: ["Content-Type", "Authorization"],
      methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
      maxAge: 600,
    }),
  );
  app.use(express.json({ limit: "100kb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ success: true, message: "Shubham Fabrics API is running." });
  });

  app.get("/api/health/db", async (_req, res, next) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ success: true, database: "connected" });
    } catch (error) {
      next(error);
    }
  });

  app.use("/api/enquiry", enquiryRouter);
  app.use("/api/admin", adminApiLimiter, adminRouter);
  app.use("/api/admin", adminApiLimiter, adminEnquiriesRouter);
  app.use("/api/admin", adminApiLimiter, adminMediaRouter);
  app.use("/api/looks", looksRouter);
  app.use("/api/admin/looks", adminApiLimiter, adminLooksRouter);
  app.use("/api/catalog", catalogRouter);
  app.use("/api/media", mediaRouter);
  app.use("/api/admin/catalog", adminApiLimiter, adminCatalogRouter);
  app.use("/api/cms", cmsRouter);
  app.use("/api/admin", adminApiLimiter, adminCmsRouter);

  app.use((_req, res) => {
    res.status(404).json({ success: false, message: "Not found." });
  });

  // Central error handler: never return stack traces or database details to clients.
  // eslint-disable-next-line no-unused-vars
  app.use((error, req, res, _next) => {
    if (error instanceof AppError) {
      return res.status(error.status).json({ success: false, message: error.message, ...(error.details ? { details: error.details } : {}) });
    }
    if (error?.type === "entity.parse.failed") {
      return res.status(400).json({ success: false, message: "Invalid request body." });
    }
    console.error("Unhandled error:", error?.message || error);
    return res.status(500).json({ success: false, message: "Something went wrong. Please try again." });
  });

  return app;
}
