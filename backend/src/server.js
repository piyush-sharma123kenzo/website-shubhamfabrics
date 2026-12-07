import "dotenv/config";
import { createApp } from "./app.js";

const PORT = Number(process.env.PORT) || 5000;

if (!process.env.DATABASE_URL) {
  console.warn("DATABASE_URL is not set. Admin features will be unavailable until it is configured.");
}

createApp().listen(PORT, () => {
  console.log(`Shubham Fabrics API listening on http://localhost:${PORT}`);
});
