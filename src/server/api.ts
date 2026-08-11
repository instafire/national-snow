import { Hono } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import type { Context } from "hono";
import { db, seed } from "./db";

seed();

const NSRSESSION_COOKIE = "ns_session";
const NSRSESSION_DAYS = 30;

type User = {
  id: number;
  name: string;
  email: string;
  role: string;
  phone: string | null;
  created_at: string;
};

function createSession(userId: number): string {
  const token = crypto.randomUUID() + crypto.randomUUID().replaceAll("-", "");
  db.run(
    "INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, datetime('now', ?))",
    [token, userId, `+${NSRSESSION_DAYS} days`]
  );
  return token;
}

function getSessionUser(c: Context): User | null {
  const token = getCookie(c, NSRSESSION_COOKIE);
  if (!token) return null;
  const row = db
    .query(
      `SELECT u.id, u.name, u.email, u.role, u.phone, u.created_at
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token = ? AND s.expires_at > datetime('now')`
    )
    .get(token) as User | null;
  return row ?? null;
}

function requireUser(c: Context): User | Response {
  const user = getSessionUser(c);
  if (!user) return c.json({ error: "Not signed in" }, 401);
  return user;
}

function requireAdmin(c: Context): User | Response {
  const user = getSessionUser(c);
  if (!user) return c.json({ error: "Not signed in" }, 401);
  if (user.role !== "admin") return c.json({ error: "Admin only" }, 403);
  return user;
}

function setSessionCookie(c: Context, token: string) {
  setCookie(c, NSRSESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "Lax",
    path: "/",
    maxAge: NSRSESSION_DAYS * 24 * 60 * 60,
  });
}

function bad(c: Context, msg: string, status: number = 400) {
  return new Response(JSON.stringify({ error: msg }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const api = new Hono();

/* ---------------------------------- auth ---------------------------------- */

api.get("/health", (c) => c.json({ ok: true }));

api.post("/auth/signup", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const name = String(body.name || "").trim();
  const email = String(body.email || "").trim().toLowerCase();
  const password = String(body.password || "");
  const phone = body.phone ? String(body.phone).trim() : null;
  if (!name || name.length < 2) return bad(c, "Please enter your name");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad(c, "Please enter a valid email");
  if (password.length < 6) return bad(c, "Password must be at least 6 characters");

  const existing = db.query("SELECT id FROM users WHERE email = ?").get(email);
  if (existing) return bad(c, "An account with this email already exists", 409);

  const hash = await Bun.password.hash(password);
  const res = db
    .query("INSERT INTO users (name, email, password_hash, role, phone) VALUES (?, ?, ?, 'customer', ?)")
    .run(name, email, hash, phone);
  const token = createSession(Number(res.lastInsertRowid));
  setSessionCookie(c, token);
  return c.json({ user: { id: res.lastInsertRowid, name, email, role: "customer" } });
});

api.post("/auth/login", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const email = String(body.email || "").trim().toLowerCase();
  const password = String(body.password || "");
  const user = db.query("SELECT * FROM users WHERE email = ?").get(email) as
    | (User & { password_hash: string })
    | null;
  if (!user || !(await Bun.password.verify(password, user.password_hash))) {
    return bad(c, "Invalid email or password", 401);
  }
  const token = createSession(user.id);
  setSessionCookie(c, token);
  return c.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});

api.post("/auth/logout", (c) => {
  const token = getCookie(c, NSRSESSION_COOKIE);
  if (token) db.run("DELETE FROM sessions WHERE token = ?", [token]);
  deleteCookie(c, NSRSESSION_COOKIE, { path: "/" });
  return c.json({ ok: true });
});

api.get("/auth/me", (c) => {
  const user = getSessionUser(c);
  if (!user) return c.json({ user: null });
  return c.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role, phone: user.phone } });
});

/* --------------------------------- quotes --------------------------------- */

api.post("/quotes", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const email = String(body.email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad(c, "Please enter a valid email");
  db.run(
    "INSERT INTO quotes (name, email, phone, address, city, property_type, service, message) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    [
      body.name ? String(body.name).trim() : null,
      email,
      body.phone ? String(body.phone).trim() : null,
      body.address ? String(body.address).trim() : null,
      body.city ? String(body.city).trim() : null,
      body.property_type ? String(body.property_type) : null,
      body.service ? String(body.service) : null,
      body.message ? String(body.message).trim() : null,
    ]
  );
  return c.json({ ok: true });
});

/* -------------------------------- dashboard -------------------------------- */

api.get("/dashboard", (c) => {
  const user = requireUser(c);
  if (user instanceof Response) return user;

  const properties = db
    .query("SELECT * FROM properties WHERE user_id = ? ORDER BY id")
    .all(user.id) as any[];

  const property = properties[0] ?? null;
  const contract = property
    ? (db.query("SELECT * FROM contracts WHERE property_id = ? ORDER BY id DESC LIMIT 1").get(property.id) as any) ?? null
    : null;
  const visits = property
    ? (db.query("SELECT * FROM visits WHERE property_id = ? ORDER BY COALESCE(cleared_at, scheduled_for) DESC, id DESC LIMIT 20").all(property.id) as any[])
    : [];
  const quotes = db.query("SELECT * FROM quotes WHERE email = ? ORDER BY id DESC LIMIT 5").all(user.email) as any[];
  const alerts = db.query("SELECT * FROM alerts ORDER BY id DESC LIMIT 10").all() as any[];
  return c.json({
    user: { id: user.id, name: user.name, email: user.email, role: user.role, phone: user.phone },
    property,
    contract,
    visits,
    quotes,
    alerts,
  });
});

api.post("/dashboard/service-request", async (c) => {
  const user = requireUser(c);
  if (user instanceof Response) return user;
  const body = await c.req.json().catch(() => ({}));
  const service = String(body.service || "Extra visit").slice(0, 120);
  const notes = body.notes ? String(body.notes).slice(0, 500) : null;
  const propertyId = body.property_id
    ? Number(body.property_id)
    : ((db.query("SELECT id FROM properties WHERE user_id = ? ORDER BY id LIMIT 1").get(user.id) as any)?.id ?? 0);
  const prop = db
    .query("SELECT * FROM properties WHERE id = ? AND user_id = ?")
    .get(propertyId, user.id) as any;
  if (!prop) return bad(c, "Property not found", 404);
  db.run(
    "INSERT INTO visits (property_id, crew, service, status, notes) VALUES (?, 'Dispatch', ?, 'requested', ?)",
    [propertyId, service, notes]
  );
  return c.json({ ok: true });
});

/* ---------------------------------- admin ---------------------------------- */

api.get("/admin/overview", (c) => {
  const user = requireAdmin(c);
  if (user instanceof Response) return user;
  const q = (sql: string) => (db.query(sql).get() as any).c as number;
  const counts = {
    customers: q("SELECT COUNT(*) AS c FROM users WHERE role = 'customer'"),
    properties: q("SELECT COUNT(*) AS c FROM properties"),
    activeContracts: q("SELECT COUNT(*) AS c FROM contracts WHERE status = 'active'"),
    newQuotes: q("SELECT COUNT(*) AS c FROM quotes WHERE status = 'new'"),
    requestedJobs: q("SELECT COUNT(*) AS c FROM visits WHERE status = 'requested'"),
    enRoute: q("SELECT COUNT(*) AS c FROM visits WHERE status = 'en_route'"),
    clearedTotal: q("SELECT COUNT(*) AS c FROM visits WHERE status = 'cleared'"),
    alerts: q("SELECT COUNT(*) AS c FROM alerts"),
    jobsToday: q("SELECT COUNT(*) AS c FROM visits WHERE date(COALESCE(scheduled_for, cleared_at, created_at)) = date('now','localtime')"),
  };
  const stats = {
    customers: counts.customers,
    properties: counts.properties,
    activeContracts: counts.activeContracts,
    jobsToday: counts.jobsToday,
    newQuotes: counts.newQuotes,
  };
  return c.json({
    counts,
    stats,
    recentVisits: db
      .query(
        `SELECT v.*, p.address, p.city, p.label, u.name AS customer_name
         FROM visits v JOIN properties p ON p.id = v.property_id JOIN users u ON u.id = p.user_id
         ORDER BY COALESCE(v.cleared_at, v.scheduled_for, v.created_at) DESC, v.id DESC LIMIT 8`
      )
      .all(),
    recentQuotes: db.query("SELECT * FROM quotes ORDER BY id DESC LIMIT 6").all(),
    activeJobs: db
      .query(
        `SELECT v.*, p.address, p.city, p.label, u.name AS customer_name
         FROM visits v JOIN properties p ON p.id = v.property_id JOIN users u ON u.id = p.user_id
         WHERE v.status IN ('requested','scheduled','en_route')
         ORDER BY CASE v.status WHEN 'requested' THEN 0 WHEN 'en_route' THEN 1 ELSE 2 END, v.id DESC LIMIT 12`
      )
      .all(),
    recentAlerts: db.query("SELECT * FROM alerts ORDER BY id DESC LIMIT 5").all(),
  });
});

api.get("/admin/quotes", (c) => {
  const user = requireAdmin(c);
  if (user instanceof Response) return user;
  return c.json({ quotes: db.query("SELECT * FROM quotes ORDER BY id DESC").all() });
});

api.patch("/admin/quotes/:id", async (c) => {
  const user = requireAdmin(c);
  if (user instanceof Response) return user;
  const id = Number(c.req.param("id"));
  const body = await c.req.json().catch(() => ({}));
  const status = String(body.status || "");
  const allowed = ["new", "contacted", "quoted", "won", "lost"];
  if (!allowed.includes(status)) return bad(c, "Invalid status");
  db.run("UPDATE quotes SET status = ?, admin_notes = COALESCE(?, admin_notes) WHERE id = ?", [
    status,
    body.admin_notes ? String(body.admin_notes) : null,
    id,
  ]);
  return c.json({ ok: true });
});

api.get("/admin/customers", (c) => {
  const user = requireAdmin(c);
  if (user instanceof Response) return user;
  const customers = db
    .query(
      `SELECT u.id, u.name, u.email, u.phone, u.created_at,
              (SELECT COUNT(*) FROM properties p WHERE p.user_id = u.id) AS property_count
       FROM users u WHERE u.role = 'customer' ORDER BY u.id DESC`
    )
    .all() as any[];
  const withProps = customers.map((u) => {
    const props = db.query("SELECT id, label, address, city, property_type FROM properties WHERE user_id = ?").all(u.id) as any[];
    const propIds = props.map((p) => p.id);
    const contracts = propIds.length
      ? (db.query(`SELECT c.*, p.address AS property_address FROM contracts c JOIN properties p ON p.id = c.property_id WHERE c.property_id IN (${propIds.map(() => "?").join(",")}) ORDER BY c.id`).all(...propIds) as any[])
      : [];
    return { ...u, properties: props, contracts };
  });
  return c.json({ customers: withProps });
});

api.patch("/admin/contracts/:id", async (c) => {
  const user = requireAdmin(c);
  if (user instanceof Response) return user;
  const id = Number(c.req.param("id"));
  const body = await c.req.json().catch(() => ({}));
  const cur = db.query("SELECT * FROM contracts WHERE id = ?").get(id) as any;
  if (!cur) return bad(c, "Contract not found", 404);
  const trigger = body.trigger_cm != null ? Math.max(1, Math.min(15, Number(body.trigger_cm))) : cur.trigger_cm;
  const response = body.response_hrs != null ? Math.max(1, Math.min(24, Number(body.response_hrs))) : cur.response_hrs;
  const status = ["active", "paused", "ended"].includes(String(body.status)) ? String(body.status) : cur.status;
  const price = body.price_cents != null ? Math.max(0, Math.round(Number(body.price_cents))) : cur.price_cents;
  db.run("UPDATE contracts SET trigger_cm = ?, response_hrs = ?, status = ?, price_cents = ? WHERE id = ?", [
    trigger, response, status, price, id,
  ]);
  return c.json({ ok: true });
});

api.get("/admin/customers/:id", (c) => {
  const user = requireAdmin(c);
  if (user instanceof Response) return user;
  const id = Number(c.req.param("id"));
  const customer = db.query("SELECT id, name, email, phone, created_at FROM users WHERE id = ? AND role = 'customer'").get(id) as any;
  if (!customer) return bad(c, "Customer not found", 404);
  const properties = db.query("SELECT id, label, address, city, property_type FROM properties WHERE user_id = ?").all(id) as any[];
  const propIds = properties.map((p) => p.id);
  const contracts = propIds.length
    ? (db.query(`SELECT c.*, p.address AS property_address FROM contracts c JOIN properties p ON p.id = c.property_id WHERE c.property_id IN (${propIds.map(() => "?").join(",")}) ORDER BY c.id`).all(...propIds) as any[])
    : [];
  const visits = propIds.length
    ? (db.query(`SELECT v.*, p.address AS property_address FROM visits v JOIN properties p ON p.id = v.property_id WHERE v.property_id IN (${propIds.map(() => "?").join(",")}) ORDER BY COALESCE(v.cleared_at, v.scheduled_for) DESC, v.id DESC LIMIT 30`).all(...propIds) as any[])
    : [];
  return c.json({ customer: { ...customer, properties, contracts }, visits });
});

api.get("/admin/jobs", (c) => {
  const user = requireAdmin(c);
  if (user instanceof Response) return user;
  return c.json({
    jobs: db
      .query(
        `SELECT v.*, p.address, p.city, p.label, u.name AS customer_name, u.email AS customer_email
         FROM visits v JOIN properties p ON p.id = v.property_id JOIN users u ON u.id = p.user_id
         ORDER BY CASE v.status WHEN 'en_route' THEN 0 WHEN 'requested' THEN 1 WHEN 'scheduled' THEN 2 ELSE 3 END,
                  COALESCE(v.cleared_at, v.scheduled_for) DESC, v.id DESC LIMIT 60`
      )
      .all(),
  });
});

api.post("/admin/jobs", async (c) => {
  const user = requireAdmin(c);
  if (user instanceof Response) return user;
  const body = await c.req.json().catch(() => ({}));
  const propertyId = Number(body.property_id);
  const prop = db.query("SELECT * FROM properties WHERE id = ?").get(propertyId) as any;
  if (!prop) return bad(c, "Property not found", 404);
  const service = String(body.service || "Full clear").slice(0, 120);
  const crew = String(body.crew || "Unit 07").slice(0, 40);
  const scheduled = body.scheduled_for ? String(body.scheduled_for).slice(0, 40) : null;
  const notes = body.notes ? String(body.notes).slice(0, 500) : null;
  const res = db.run(
    "INSERT INTO visits (property_id, crew, service, status, scheduled_for, notes) VALUES (?, ?, ?, 'scheduled', ?, ?)",
    [propertyId, crew, service, scheduled, notes]
  );
  return c.json({ ok: true, id: Number(res.lastInsertRowid) });
});

const JOB_FLOW = ["requested", "scheduled", "en_route", "cleared"] as const;

api.patch("/admin/jobs/:id", async (c) => {
  const user = requireAdmin(c);
  if (user instanceof Response) return user;
  const id = Number(c.req.param("id"));
  const body = await c.req.json().catch(() => ({}));
  const cur = db.query("SELECT * FROM visits WHERE id = ?").get(id) as any;
  if (!cur) return bad(c, "Job not found", 404);
  const status = JOB_FLOW.includes(body.status) ? body.status : cur.status;
  const photo = body.photo_url !== undefined ? String(body.photo_url).slice(0, 300) : cur.photo_url;
  const gps = body.gps_note !== undefined ? String(body.gps_note).slice(0, 200) : cur.gps_note;
  const clearedAt =
    status === "cleared" && cur.status !== "cleared" ? new Date().toISOString().slice(0, 16).replace("T", " ") : cur.cleared_at;
  db.run("UPDATE visits SET status = ?, photo_url = ?, gps_note = ?, cleared_at = ? WHERE id = ?", [
    status, photo, gps, clearedAt, id,
  ]);
  return c.json({ ok: true });
});

api.get("/admin/alerts", (c) => {
  const user = requireAdmin(c);
  if (user instanceof Response) return user;
  return c.json({ alerts: db.query("SELECT * FROM alerts ORDER BY id DESC LIMIT 30").all() });
});

api.post("/admin/alerts", async (c) => {
  const user = requireAdmin(c);
  if (user instanceof Response) return user;
  const body = await c.req.json().catch(() => ({}));
  const title = String(body.title || "").trim().slice(0, 120);
  const message = String(body.message || "").trim().slice(0, 600);
  const severity = ["info", "warning", "storm"].includes(body.severity) ? body.severity : "info";
  if (!title || !message) return bad(c, "Title and message are required");
  db.run("INSERT INTO alerts (title, message, severity) VALUES (?, ?, ?)", [title, message, severity]);
  return c.json({ ok: true });
});

api.delete("/admin/alerts/:id", (c) => {
  const user = requireAdmin(c);
  if (user instanceof Response) return user;
  db.run("DELETE FROM alerts WHERE id = ?", [Number(c.req.param("id"))]);
  return c.json({ ok: true });
});

export default api;
