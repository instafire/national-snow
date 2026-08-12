import { Hono } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import type { Context } from "hono";
import { db, seed } from "./db";
import { getConditions, seasonInfo } from "./weather";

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

/* ------------------------------ live conditions ----------------------------- */

/**
 * Public: real Open-Meteo forecast for all 11 coverage cities. Drives the
 * homepage storm banner and the coverage-map condition chips.
 */
api.get("/conditions", async (c) => {
  const data = await getConditions();
  return c.json(data, 200, { "Cache-Control": "public, max-age=300" });
});

/* --------------------------------- quotes --------------------------------- */

const PROPERTY_TYPES = ["residential", "commercial", "industrial", "institutional"];

const SERVICES = [
  "Driveway + walkway",
  "Seasonal contract",
  "Commercial lot",
  "Sidewalk clearing",
  "Salting & de-icing",
  "Emergency / storm response",
  "Other",
];

/**
 * Transparent seasonal estimate. Deliberately a *range* — the real number needs
 * a site visit, and the UI says so. The client mirrors this maths for the live
 * slider, but the server is the source of truth for what we store on a quote.
 */
function estimateSeasonCents(input: {
  property_type?: string | null;
  size?: string | null;
  visits?: string | null;
  salting?: boolean;
}): { low: number; high: number } {
  const base =
    input.property_type === "commercial"
      ? 189000
      : input.property_type === "industrial"
        ? 320000
        : input.property_type === "institutional"
          ? 240000
          : 44900;
  const sizeMult = input.size === "large" ? 1.55 : input.size === "medium" ? 1.2 : 1;
  const visitMult = input.visits === "unlimited" ? 1.35 : input.visits === "priority" ? 1.15 : 1;
  const salt = input.salting ? 1.18 : 1;
  const mid = Math.round(base * sizeMult * visitMult * salt);
  return { low: Math.round(mid * 0.88), high: Math.round(mid * 1.16) };
}

api.get("/quote-options", (c) =>
  c.json({ propertyTypes: PROPERTY_TYPES, services: SERVICES, season: seasonInfo() })
);

api.post("/estimate", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  return c.json({
    estimate: estimateSeasonCents({
      property_type: body.property_type,
      size: body.size,
      visits: body.visits,
      salting: Boolean(body.salting),
    }),
  });
});

api.post("/quotes", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const email = String(body.email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad(c, "Please enter a valid email");

  const name = body.name ? String(body.name).trim().slice(0, 120) : null;
  const phone = body.phone ? String(body.phone).trim().slice(0, 40) : null;
  if (phone && phone.replace(/\D/g, "").length < 10) return bad(c, "Please enter a valid phone number");

  const propertyType = PROPERTY_TYPES.includes(String(body.property_type)) ? String(body.property_type) : null;
  const service = body.service ? String(body.service).slice(0, 120) : null;

  // Flood guard: ignore an identical email+service repeat inside 60s.
  const dupe = db
    .query(
      "SELECT id FROM quotes WHERE email = ? AND COALESCE(service,'') = COALESCE(?,'') AND created_at > datetime('now','-60 seconds')"
    )
    .get(email, service);
  if (dupe) return c.json({ ok: true, deduped: true, id: (dupe as any).id });

  const est = estimateSeasonCents({
    property_type: propertyType,
    size: body.size,
    visits: body.visits,
    salting: Boolean(body.salting),
  });

  const extras: string[] = [];
  if (body.size) extras.push(`size: ${String(body.size).slice(0, 24)}`);
  if (body.visits) extras.push(`visits: ${String(body.visits).slice(0, 24)}`);
  if (body.salting) extras.push("salting: yes");
  extras.push(`est $${Math.round(est.low / 100)}–$${Math.round(est.high / 100)}/season`);
  const message = [
    body.message ? String(body.message).trim().slice(0, 1000) : null,
    `[${extras.join(" · ")}]`,
  ]
    .filter(Boolean)
    .join("\n\n");

  const res = db.run(
    "INSERT INTO quotes (name, email, phone, address, city, property_type, service, message) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    [
      name,
      email,
      phone,
      body.address ? String(body.address).trim().slice(0, 200) : null,
      body.city ? String(body.city).trim().slice(0, 80) : null,
      propertyType,
      service,
      message,
    ]
  );

  return c.json({ ok: true, id: Number(res.lastInsertRowid), estimate: est });
});

/* --------------------------- public site content --------------------------- */

/**
 * Public stats for the homepage band. Real counts from the DB, floored at the
 * company's published baselines so an empty dev database never shows "0 clients".
 */
api.get("/site/stats", (c) => {
  const one = (sql: string) => ((db.query(sql).get() as any)?.c as number) ?? 0;
  const clients = one("SELECT COUNT(*) AS c FROM users WHERE role = 'customer'");
  const cleared = one("SELECT COUNT(*) AS c FROM visits WHERE status = 'cleared'");
  const contracts = one("SELECT COUNT(*) AS c FROM contracts WHERE status = 'active'");
  return c.json({
    stats: {
      clients: Math.max(clients, 500),
      visits: Math.max(cleared, 12000),
      contracts: Math.max(contracts, 120),
      cities: 11,
      responseHrs: 2,
      yearsRunning: new Date().getFullYear() - 2011,
    },
    season: seasonInfo(),
  });
});

/** Public: approved reviews for the testimonials rail. */
api.get("/site/reviews", (c) => {
  const reviews = db
    .query(
      "SELECT id, name, city, rating, body, created_at FROM reviews WHERE approved = 1 ORDER BY id DESC LIMIT 12"
    )
    .all() as any[];
  const agg = db.query("SELECT COUNT(*) AS c, AVG(rating) AS avg FROM reviews WHERE approved = 1").get() as any;
  return c.json({
    reviews,
    summary: {
      count: agg?.c ?? 0,
      average: agg?.avg ? Math.round(agg.avg * 10) / 10 : 5,
    },
  });
});

/** Public: newsletter / storm-alert email capture (footer pill). */
api.post("/site/subscribe", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const email = String(body.email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad(c, "Please enter a valid email");
  db.run(
    "INSERT INTO subscribers (email, source) VALUES (?, ?) ON CONFLICT(email) DO UPDATE SET source = excluded.source",
    [email, String(body.source || "footer").slice(0, 40)]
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
