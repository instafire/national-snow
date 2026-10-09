import { afterAll, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const previousDatabasePath = process.env.NATIONAL_SNOW_DB_PATH;
const previousNodeEnv = process.env.NODE_ENV;
const previousAdminPassword = process.env.ADMIN_PASSWORD;
const testDirectory = mkdtempSync(join(tmpdir(), "national-snow-seed-test-"));
process.env.NATIONAL_SNOW_DB_PATH = join(testDirectory, "test.db");

const { db, seedIfEmpty } = await import("../src/server/db");

function clearDatabase() {
  db.run("DELETE FROM password_resets");
  db.run("DELETE FROM sessions");
  db.run("DELETE FROM city_watches");
  db.run("DELETE FROM quotes");
  db.run("DELETE FROM reviews");
  db.run("DELETE FROM subscribers");
  db.run("DELETE FROM alerts");
  db.run("DELETE FROM users");
}

function count(table: string): number {
  return (db.query(`SELECT COUNT(*) AS c FROM ${table}`).get() as { c: number }).c;
}

afterAll(() => {
  db.close();
  rmSync(testDirectory, { recursive: true, force: true });

  if (previousDatabasePath === undefined) delete process.env.NATIONAL_SNOW_DB_PATH;
  else process.env.NATIONAL_SNOW_DB_PATH = previousDatabasePath;
  if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = previousNodeEnv;
  if (previousAdminPassword === undefined) delete process.env.ADMIN_PASSWORD;
  else process.env.ADMIN_PASSWORD = previousAdminPassword;
});

test("production requires a strong bootstrap secret while development fixtures remain available", async () => {
  clearDatabase();
  process.env.NODE_ENV = "production";
  delete process.env.ADMIN_PASSWORD;

  const originalConsoleError = console.error;
  console.error = () => {};
  try {
    seedIfEmpty();
  } finally {
    console.error = originalConsoleError;
  }
  expect(count("users")).toBe(0);
  expect(count("properties")).toBe(0);

  process.env.ADMIN_PASSWORD = "too-short";
  console.error = () => {};
  try {
    seedIfEmpty();
  } finally {
    console.error = originalConsoleError;
  }
  expect(count("users")).toBe(0);

  const productionPassword = "Production-Secret-For-Test-Only-2026";
  process.env.ADMIN_PASSWORD = productionPassword;
  seedIfEmpty();
  expect(count("users")).toBe(1);
  expect(count("properties")).toBe(0);
  expect(count("contracts")).toBe(0);
  expect(count("visits")).toBe(0);
  expect(count("quotes")).toBe(0);
  expect(count("alerts")).toBe(0);

  const admin = db.query("SELECT email, password_hash FROM users WHERE role = 'admin'").get() as {
    email: string;
    password_hash: string;
  };
  expect(admin.email).toBe("admin@nationalsnowremoval.ca");
  expect(await Bun.password.verify(productionPassword, admin.password_hash)).toBe(true);

  process.env.ADMIN_PASSWORD = "A-Different-Password-For-Test-2026";
  seedIfEmpty();
  expect(count("users")).toBe(1);
  expect(await Bun.password.verify(productionPassword, admin.password_hash)).toBe(true);

  clearDatabase();
  process.env.NODE_ENV = "development";
  delete process.env.ADMIN_PASSWORD;
  seedIfEmpty();
  expect(count("users")).toBe(3);
  expect(count("properties")).toBe(3);
  expect(count("contracts")).toBe(2);
  expect(count("visits")).toBe(6);
  expect(count("quotes")).toBe(4);
  expect(count("alerts")).toBe(2);

  const devAdmin = db.query("SELECT password_hash FROM users WHERE email = ?").get("admin@nationalsnowremoval.ca") as {
    password_hash: string;
  };
  const demo = db.query("SELECT password_hash FROM users WHERE email = ?").get("demo@example.com") as {
    password_hash: string;
  };
  expect(await Bun.password.verify("snow-admin-2026", devAdmin.password_hash)).toBe(true);
  expect(await Bun.password.verify("demo1234", demo.password_hash)).toBe(true);

  const { default: api } = await import("../src/server/api");
  const login = () => api.request("/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "admin@nationalsnowremoval.ca", password: "snow-admin-2026" }),
  });

  const developmentLogin = await login();
  expect(developmentLogin.status).toBe(200);
  expect(developmentLogin.headers.get("set-cookie")).not.toContain("Secure");

  process.env.NODE_ENV = "production";
  const productionLogin = await login();
  expect(productionLogin.status).toBe(200);
  expect(productionLogin.headers.get("set-cookie")).toContain("Secure");
});
