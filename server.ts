import { serveStatic } from "hono/bun";
import config from "./zosite.json";
import { Hono } from "hono";
import api from "./src/server/api";
import { drainOutbox, mailEnabled } from "./src/server/mail";
import { db } from "./src/server/db";

// AI agents: read README.md for navigation and contribution guidance.
type Mode = "development" | "production";
const app = new Hono();

const mode: Mode = process.env.NODE_ENV === "production" ? "production" : "development";
if (mode === "production") {
  const admin = db.query("SELECT password_hash FROM users WHERE role='admin'").get() as {
    password_hash: string;
  } | null;
  if (!admin || Bun.password.verifySync("snow-admin-2026", admin.password_hash))
    throw Error("Set a private ADMIN_PASSWORD before launch and use a production database.");
  if (db.query("SELECT 1 FROM users WHERE email IN ('demo@example.com','fab@example.com')").get())
    throw Error("Use a separate database without development accounts.");
}
if (mailEnabled) setInterval(() => void drainOutbox(), 15000).unref();

app.use("*", async (c, next) => {
  await next();
  c.header("X-Content-Type-Options", "nosniff");
  c.header("Referrer-Policy", "no-referrer");
  c.header("X-Frame-Options", "SAMEORIGIN");
  if (c.req.path.startsWith("/api/")) c.header("Cache-Control", "private, no-store");
});
app.route("/api", api);
app.all("/api/*", (c) => c.json({ error: "Unknown endpoint" }, 404));

if (mode === "production" || process.env.NS_API_ONLY !== "true") {
  configureProduction(app);
}

/**
 * Determine port based on mode. In production, use the published_port if available.
 * In development, always use the local_port.
 * Ports are managed by the system and injected via the PORT environment variable.
 */
const port = process.env.PORT
  ? parseInt(process.env.PORT, 10)
  : mode === "production"
    ? (config.publish?.published_port ?? config.local_port)
    : config.local_port;

export default {
  fetch: app.fetch,
  port,
  hostname: process.env.HOST || (mode === "production" ? "0.0.0.0" : "127.0.0.1"),
  maxRequestBodySize: 8 * 1024 * 1024,
  idleTimeout: 255,
};

/**
 * Configure routing for production builds.
 *
 * - Streams prebuilt assets from `dist`.
 * - Static files from `public/` are copied to `dist/` by Vite and served at root paths.
 * - Falls back to `index.html` for any other GET so the SPA router can resolve the request.
 */
function configureProduction(app: Hono) {
  app.get("/favicon.ico", (c) => c.redirect("/favicon.svg", 302));
  app.use("*", serveStatic({ root: "./dist" }));
  app.get("*", async (c, next) => {
    if (c.req.path.includes(".")) return c.notFound();
    return serveStatic({ path: "./dist/index.html" })(c, next);
  });
}
