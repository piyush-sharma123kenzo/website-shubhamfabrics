// Development helper: runs a local PostgreSQL server for testing the admin backend.
// Not used in production (production uses Neon).
import EmbeddedPostgres from "embedded-postgres";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.LOCAL_PG_PORT) || 5433;

const pg = new EmbeddedPostgres({
  databaseDir: path.join(here, "..", ".local-pg"),
  user: "postgres",
  password: "postgres",
  port,
  persistent: true,
  onLog: () => {},
  onError: (error) => console.error(error),
});

const fresh = !(await import("node:fs")).existsSync(path.join(here, "..", ".local-pg", "PG_VERSION"));
if (fresh) await pg.initialise();
await pg.start();
try {
  await pg.createDatabase("shubham");
  await pg.createDatabase("shubham_test");
} catch {
  // database already exists
}
console.log(`Local PostgreSQL running: postgresql://postgres:postgres@localhost:${port}/shubham`);
console.log("Press Ctrl+C to stop.");
process.on("SIGINT", async () => {
  await pg.stop();
  process.exit(0);
});
setInterval(() => {}, 1 << 30);
