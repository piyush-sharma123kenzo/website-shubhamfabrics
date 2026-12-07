import { prisma } from "../src/lib/prisma.js";

// Tests must never run against the development or production database.
export function requireTestDatabase() {
  const url = process.env.DATABASE_URL || "";
  if (!/shubham_test/.test(url)) {
    throw new Error("Refusing to run tests: DATABASE_URL must point at the shubham_test database.");
  }
}

export async function resetDatabase() {
  await prisma.$executeRawUnsafe(
    'TRUNCATE "ActivityLog", "PasswordResetToken", "AdminSession", "AdminUser", "Role" RESTART IDENTITY CASCADE',
  );
}

export async function startServer(app) {
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const { port } = server.address();
  return {
    url: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

export async function call(baseUrl, path, { method = "GET", body, token, origin } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (origin) headers.Origin = origin;
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: response.status, json, text, headers: response.headers };
}
