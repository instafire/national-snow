import { Hono } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import type { Context } from "hono";
import { db, seed } from "./db";
import { COMPANY_STATS, yearsRunning } from "../lib/company";
import { cityForPlace, forecastCityFor } from "../lib/map-places";
import { getConditions, seasonInfo } from "./weather";
import {
  CONTRACT_STATUSES,
  JOB_STATUSES,
  QUOTE_STATUSES,
  isContractStatus,
  isJobStatus,
  isQuoteStatus,
} from "../lib/statuses";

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
    secure: process.env.NODE_ENV === "production",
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
  const userId = Number(res.lastInsertRowid);
  const city = body.city ? String(body.city).trim().slice(0, 80) : "";
  const address = body.address ? String(body.address).trim().slice(0, 200) : "";
  if (city) {
    db.run(
      "INSERT INTO properties (user_id, label, address, city, property_type) VALUES (?, 'Home', ?, ?, 'residential')",
      [userId, address || "Address to confirm", city]
    );
    db.run("INSERT OR IGNORE INTO city_watches (user_id, city) VALUES (?, ?)", [userId, city]);
  }
  const token = createSession(userId);
  setSessionCookie(c, token);
  return c.json({ user: { id: userId, name, email, role: "customer" } });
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

/* ----------------------------- password resets ----------------------------- */

/**
 * Password reset, and the setup link for an admin-created account.
 *
 * There is no mail transport in this project — no SMTP config, no provider SDK, no API key
 * anywhere in the repo — so a page that says "check your email for a link" would be a lie.
 * The tokens are therefore real and the redemption is real, but delivery is a human step:
 * the request lands on the admin console's overview, the office confirms who it is on the
 * 24/7 line they already staff, and passes the link on. `deliverResetLink` below is the one
 * place to change when a transactional email provider is added.
 *
 * Two lifetimes, because they cover different situations: an unsolicited reset link is a
 * password bypass sitting in someone's messages, so it gets an hour, while a setup link for
 * a brand-new account has to survive until the customer next picks up their phone.
 */
const RESET_TTL = { customer: "+60 minutes", admin: "+7 days" } as const;
type ResetOrigin = keyof typeof RESET_TTL;

/** Absolute URL for a reset token, built from the request so it works on any host. */
function resetUrl(c: Context, token: string): string {
  return new URL(`/reset-password?token=${token}`, c.req.url).toString();
}

function createResetToken(userId: number, origin: ResetOrigin): string {
  const token = crypto.randomUUID().replaceAll("-", "") + crypto.randomUUID().replaceAll("-", "");
  // One live token per user per origin: otherwise every retry of the form leaves another
  // working password bypass behind, and only the newest one is ever used.
  db.run("UPDATE password_resets SET used_at = datetime('now') WHERE user_id = ? AND used_at IS NULL", [userId]);
  db.run(
    "INSERT INTO password_resets (token, user_id, origin, expires_at) VALUES (?, ?, ?, datetime('now', ?))",
    [token, userId, origin, RESET_TTL[origin]]
  );
  return token;
}

/**
 * Where an email would be sent, if there were anywhere to send it from.
 * The log records only who the link is for and a token prefix — never the
 * full URL. A live reset/setup link in server logs is a password bypass
 * sitting in plaintext; the full link already lives on the admin console's
 * overview (`GET /admin/overview` pendingResets), which is where the office
 * picks it up. This stays the one place to change when a transactional
 * email provider is added.
 */
function deliverResetLink(email: string, token: string, origin: ResetOrigin) {
  const ttl = origin === "admin" ? "7 days" : "60 minutes";
  console.log(
    `[password ${origin === "admin" ? "setup" : "reset"}] ${email} — link issued (token ${token.slice(0, 8)}…, expires ${ttl}); full link in admin console`
  );
}

api.post("/auth/forgot", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const email = String(body.email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad(c, "Please enter a valid email");

  const user = db.query("SELECT id, email FROM users WHERE email = ?").get(email) as
    | { id: number; email: string }
    | null;

  // Always the same answer whether or not the address is on file. Confirming which emails
  // have accounts is a free customer list for anyone who asks for it.
  if (user) {
    const recent = db
      .query(
        "SELECT COUNT(*) AS c FROM password_resets WHERE user_id = ? AND created_at > datetime('now','-1 hour')"
      )
      .get(user.id) as { c: number };
    if (recent.c < 3) {
      const token = createResetToken(user.id, "customer");
      deliverResetLink(user.email, token, "customer");
    }
  }
  return c.json({ ok: true });
});

/** Look up a token so the reset page can say "this link expired" before anyone types. */
api.get("/auth/reset/:token", (c) => {
  const row = db
    .query(
      `SELECT r.used_at, r.origin, r.expires_at <= datetime('now') AS expired, u.email, u.name
       FROM password_resets r JOIN users u ON u.id = r.user_id WHERE r.token = ?`
    )
    .get(c.req.param("token")) as
    | { used_at: string | null; origin: string; expired: number; email: string; name: string }
    | null;

  if (!row) return c.json({ valid: false, reason: "unknown" as const });
  if (row.used_at) return c.json({ valid: false, reason: "used" as const });
  if (row.expired) return c.json({ valid: false, reason: "expired" as const });
  return c.json({ valid: true, email: row.email, name: row.name, origin: row.origin });
});

api.post("/auth/reset", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const token = String(body.token || "");
  const password = String(body.password || "");
  if (password.length < 6) return bad(c, "Password must be at least 6 characters");

  const row = db
    .query(
      `SELECT r.user_id, r.used_at, r.expires_at <= datetime('now') AS expired, u.name, u.email, u.role
       FROM password_resets r JOIN users u ON u.id = r.user_id WHERE r.token = ?`
    )
    .get(token) as
    | { user_id: number; used_at: string | null; expired: number; name: string; email: string; role: string }
    | null;

  if (!row || row.used_at || row.expired) {
    return bad(c, "That link is no longer valid. Please request a new one.", 410);
  }

  const hash = await Bun.password.hash(password);
  db.run("UPDATE users SET password_hash = ? WHERE id = ?", [hash, row.user_id]);
  db.run("UPDATE password_resets SET used_at = datetime('now') WHERE token = ?", [token]);
  // Signing out everywhere is the whole point of a reset: if the account was taken over, the
  // intruder's 30-day session has to die with the old password.
  db.run("DELETE FROM sessions WHERE user_id = ?", [row.user_id]);

  const session = createSession(row.user_id);
  setSessionCookie(c, session);
  return c.json({ user: { id: row.user_id, name: row.name, email: row.email, role: row.role } });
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

const PLACE_COPY: Record<string, { title: string; body: string; service?: string }> = {
  Caledon: { title: "Caledon routes", body: "Hill lots and long rural drives. Crews stage out of the Brampton yard before dawn.", service: "Driveway + walkway" },
  Brampton: { title: "Brampton routes", body: "Our home yard. Residential and plaza routes roll from 30 Intermodal all night.", service: "Driveway + walkway" },
  Vaughan: { title: "Vaughan routes", body: "Woodbridge to Thornhill. Lots and driveways on a 5 cm trigger.", service: "Driveway + walkway" },
  Woodbridge: { title: "Woodbridge routes", body: "Covered on the Vaughan / Hwy 7 loop. Walkways and wide drives.", service: "Driveway + walkway" },
  "Richmond Hill": { title: "Richmond Hill routes", body: "North-east loop with Markham. Priority before school-bus hours.", service: "Driveway + walkway" },
  Oakville: { title: "Oakville routes", body: "Lakeshore west. We clear before the QEW commute starts.", service: "Driveway + walkway" },
  Mississauga: { title: "Mississauga routes", body: "Square One, plazas and homes. Lots scraped before 6 a.m.", service: "Commercial lot" },
  Etobicoke: { title: "Etobicoke routes", body: "West-end drives and High Park streets. Photo proof on every visit.", service: "Driveway + walkway" },
  Toronto: { title: "Toronto routes", body: "Downtown to the Bluffs. Hospital bays stay on 24/7 watch.", service: "Seasonal contract" },
  "North York": { title: "North York routes", body: "York U, school loops and condos. Bus loops first on school days.", service: "Driveway + walkway" },
  Scarborough: { title: "Scarborough routes", body: "East-end plazas and homes out to the Bluffs.", service: "Driveway + walkway" },
  Markham: { title: "Markham routes", body: "Hwy 7 campuses and lots. Shift-change clearing, logged every visit.", service: "Commercial lot" },
  Ajax: { title: "Ajax routes", body: "East lakeshore. Last stop on the overnight run.", service: "Driveway + walkway" },
  "Pearson YYZ": { title: "Pearson corridor", body: "Airport-west hotels, lots and shift parking. Priority when the 427 ices.", service: "Commercial lot" },
  "Square One": { title: "Square One plazas", body: "Full-lot scrape before doors open. Loaders and sidewalk crews.", service: "Commercial lot" },
  "CN Tower · Downtown": { title: "Downtown core", body: "Office walks, loading docks and Hospital Row. Zero-ice policy.", service: "Seasonal contract" },
  "York University": { title: "Campus & schools", body: "Bus loops and walks on a 4 a.m. school-day trigger.", service: "Sidewalk clearing" },
  "Hospital Row": { title: "Healthcare", body: "Ambulance bays and ER walks on 24/7 watch. We do not miss this route.", service: "Emergency / storm response" },
  "Bridle Path": { title: "Private estates", body: "Gated drives and motor courts. White-glove crews, heated-surface care.", service: "Seasonal contract" },
  "High Park": { title: "High Park streets", body: "West-end homes and side streets. Walkways and steps after every plow.", service: "Driveway + walkway" },
  "Scarborough Bluffs": { title: "The Bluffs", body: "East lakeshore drives. Ice off the walks before the morning GO.", service: "Driveway + walkway" },
  "GO Lakeshore": { title: "GO Lakeshore", body: "Station lots and the streets that feed them. Cleared before first train.", service: "Commercial lot" },
  "Lake Ontario": { title: "Lake Ontario", body: "The south edge of every route. Lake-effect watches start here.", service: "Emergency / storm response" },
  "our plows run all night": { title: "our plows run all night", body: "Overnight dispatch from the Brampton yard. Call the 24/7 line or send a storm request.", service: "Emergency / storm response" },
};

api.get("/map/place", async (c) => {
  const name = String(c.req.query("name") || "").trim();
  if (!name) return bad(c, "Missing place");
  const conditions = await getConditions();
  /* `city` is the real city this place is in — it is what the panel prints, what a "Watch this
     city" click stores, and what the quote dialog is prefilled with, so it has to be the city
     whose plate we just opened. `forecastCity` is only for the weather lookup and differs solely
     for Caledon and Woodbridge, which have no station of their own. Those were one value until
     they drifted; see `lib/map-places.ts`. */
  const city = cityForPlace(name);
  const forecastCity = forecastCityFor(city);
  const forecast = conditions.cities.find((x) => x.city.toLowerCase() === forecastCity.toLowerCase()) ?? null;
  const copy = PLACE_COPY[name] ?? {
    title: name,
    body: "This pin is on our overnight coverage. Ask for a quote and we will add it to a route.",
    service: "Seasonal contract",
  };
  const user = getSessionUser(c);
  let watched = false;
  let myProperty: { id: number; label: string; address: string; city: string } | null = null;
  if (user) {
    watched = Boolean(db.query("SELECT id FROM city_watches WHERE user_id = ? AND city = ?").get(user.id, city));
    myProperty =
      (db
        .query("SELECT id, label, address, city FROM properties WHERE user_id = ? AND city = ? COLLATE NOCASE ORDER BY id LIMIT 1")
        .get(user.id, city) as any) ??
      (db.query("SELECT id, label, address, city FROM properties WHERE user_id = ? ORDER BY id LIMIT 1").get(user.id) as any) ??
      null;
  }
  return c.json({
    name,
    city,
    forecast,
    region: conditions.region,
    copy,
    watched,
    myProperty,
    signedIn: Boolean(user),
  });
});

api.post("/map/watch", async (c) => {
  const user = requireUser(c);
  if (user instanceof Response) return user;
  const body = await c.req.json().catch(() => ({}));
  const city = String(body.city || "").trim();
  if (!city) return bad(c, "Missing city");
  db.run("INSERT OR IGNORE INTO city_watches (user_id, city) VALUES (?, ?)", [user.id, city]);
  return c.json({ ok: true, watched: true });
});

api.delete("/map/watch", async (c) => {
  const user = requireUser(c);
  if (user instanceof Response) return user;
  const body = await c.req.json().catch(() => ({}));
  const city = String(body.city || "").trim();
  db.run("DELETE FROM city_watches WHERE user_id = ? AND city = ?", [user.id, city]);
  return c.json({ ok: true, watched: false });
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
/**
 * Public: headline figures, plus live operational counts.
 *
 * This used to return `Math.max(realCount, 500)` and friends, so invented marketing numbers
 * (500 clients, 12,000 visits, 120 contracts, 11 cities, "since 2011") looked like query
 * results — and contradicted the homepage's own 400+/20+/30+/14+. The owner-confirmed figures
 * now come from the same constant the page reads; the DB counts are reported separately and
 * unpadded, so they can be trusted for what they are.
 */
api.get("/site/stats", (c) => {
  const one = (sql: string) => ((db.query(sql).get() as any)?.c as number) ?? 0;
  return c.json({
    stats: {
      residentialProperties: COMPANY_STATS.residentialProperties,
      commercialLocations: COMPANY_STATS.commercialLocations,
      employees: COMPANY_STATS.employees,
      yearsRunning: yearsRunning(),
    },
    live: {
      customers: one("SELECT COUNT(*) AS c FROM users WHERE role = 'customer'"),
      clearedVisits: one("SELECT COUNT(*) AS c FROM visits WHERE status = 'cleared'"),
      activeContracts: one("SELECT COUNT(*) AS c FROM contracts WHERE status = 'active'"),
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
      // Was `: 5` — an empty table reported a perfect 5.0 rating off zero reviews. Null means
      // "no rating yet" so callers render nothing rather than an invented score.
      average: agg?.avg ? Math.round(agg.avg * 10) / 10 : null,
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
    /*
      Customers who asked to reset their password and are waiting on someone to hand them the
      link — see the comment on /auth/forgot for why that step is human. Only 'customer'
      origin: an admin-minted link was handed over by the admin who minted it, so listing it
      back to them is noise.
    */
    pendingResets: (
      db
        .query(
          `SELECT r.token, r.created_at, u.id AS user_id, u.name, u.email
           FROM password_resets r JOIN users u ON u.id = r.user_id
           WHERE r.origin = 'customer' AND r.used_at IS NULL AND r.expires_at > datetime('now')
           ORDER BY r.created_at DESC LIMIT 10`
        )
        .all() as { token: string; created_at: string; user_id: number; name: string; email: string }[]
    ).map(({ token, ...rest }) => ({ ...rest, url: resetUrl(c, token) })),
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
  if (!isQuoteStatus(status)) {
    return bad(c, `Invalid status. Expected one of: ${QUOTE_STATUSES.join(", ")}`);
  }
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
  const status = isContractStatus(body.status) ? body.status : cur.status;
  const price = body.price_cents != null ? Math.max(0, Math.round(Number(body.price_cents))) : cur.price_cents;
  // plan / season / dates are free text the admin can correct — they were previously
  // accepted by the UI but dropped here, so edits silently did nothing.
  const plan = body.plan != null ? String(body.plan).trim().slice(0, 80) || cur.plan : cur.plan;
  const season = body.season != null ? String(body.season).trim().slice(0, 40) || cur.season : cur.season;
  const startDate = body.start_date !== undefined ? (body.start_date ? String(body.start_date).slice(0, 10) : null) : cur.start_date;
  const endDate = body.end_date !== undefined ? (body.end_date ? String(body.end_date).slice(0, 10) : null) : cur.end_date;
  db.run(
    "UPDATE contracts SET plan = ?, season = ?, trigger_cm = ?, response_hrs = ?, status = ?, price_cents = ?, start_date = ?, end_date = ? WHERE id = ?",
    [plan, season, trigger, response, status, price, startDate, endDate, id]
  );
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

/* --------------------- admin: creating records by hand --------------------- */

/**
 * Create a customer account on the customer's behalf — someone who phoned in rather than
 * signing up on the site.
 *
 * No password is set here and none is invented. The row gets a hash of random bytes that
 * nobody holds, and the response carries a setup link the admin passes on so the customer
 * chooses their own. Handing out a temporary password over the phone means it ends up
 * written down, reused, and never changed.
 */
api.post("/admin/customers", async (c) => {
  const admin = requireAdmin(c);
  if (admin instanceof Response) return admin;
  const body = await c.req.json().catch(() => ({}));
  const name = String(body.name || "").trim().slice(0, 120);
  const email = String(body.email || "").trim().toLowerCase();
  const phone = body.phone ? String(body.phone).trim().slice(0, 40) : null;
  if (name.length < 2) return bad(c, "Please enter the customer's name");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad(c, "Please enter a valid email");
  if (db.query("SELECT id FROM users WHERE email = ?").get(email)) {
    return bad(c, "An account with this email already exists", 409);
  }

  const unusable = await Bun.password.hash(crypto.randomUUID() + crypto.randomUUID());
  const res = db.run("INSERT INTO users (name, email, password_hash, role, phone) VALUES (?, ?, ?, 'customer', ?)", [
    name,
    email,
    unusable,
    phone,
  ]);
  const userId = Number(res.lastInsertRowid);

  // The first property is optional but almost always known on the phone, so offering it here
  // saves the admin a second trip through a different form.
  const address = body.address ? String(body.address).trim().slice(0, 200) : "";
  const city = body.city ? String(body.city).trim().slice(0, 80) : "";
  let propertyId: number | null = null;
  if (address && city) {
    const p = db.run(
      "INSERT INTO properties (user_id, label, address, city, property_type, notes) VALUES (?, ?, ?, ?, ?, ?)",
      [
        userId,
        String(body.label || "Home").trim().slice(0, 60) || "Home",
        address,
        city,
        PROPERTY_TYPES.includes(String(body.property_type)) ? String(body.property_type) : "residential",
        body.notes ? String(body.notes).trim().slice(0, 500) : null,
      ]
    );
    propertyId = Number(p.lastInsertRowid);
    db.run("INSERT OR IGNORE INTO city_watches (user_id, city) VALUES (?, ?)", [userId, city]);
  }

  const token = createResetToken(userId, "admin");
  const url = resetUrl(c, token);
  deliverResetLink(email, token, "admin");
  return c.json({ ok: true, id: userId, propertyId, setupUrl: url });
});

api.post("/admin/properties", async (c) => {
  const admin = requireAdmin(c);
  if (admin instanceof Response) return admin;
  const body = await c.req.json().catch(() => ({}));
  const userId = Number(body.user_id);
  if (!db.query("SELECT id FROM users WHERE id = ?").get(userId)) return bad(c, "Customer not found", 404);
  const label = String(body.label || "").trim().slice(0, 60) || "Property";
  const address = String(body.address || "").trim().slice(0, 200);
  const city = String(body.city || "").trim().slice(0, 80);
  if (!address) return bad(c, "Please enter a street address");
  if (!city) return bad(c, "Please enter a city");
  const type = PROPERTY_TYPES.includes(String(body.property_type)) ? String(body.property_type) : "residential";
  const res = db.run(
    "INSERT INTO properties (user_id, label, address, city, property_type, notes) VALUES (?, ?, ?, ?, ?, ?)",
    [userId, label, address, city, type, body.notes ? String(body.notes).trim().slice(0, 500) : null]
  );
  db.run("INSERT OR IGNORE INTO city_watches (user_id, city) VALUES (?, ?)", [userId, city]);
  return c.json({ ok: true, id: Number(res.lastInsertRowid) });
});

api.post("/admin/contracts", async (c) => {
  const admin = requireAdmin(c);
  if (admin instanceof Response) return admin;
  const body = await c.req.json().catch(() => ({}));
  const propertyId = Number(body.property_id);
  if (!db.query("SELECT id FROM properties WHERE id = ?").get(propertyId)) {
    return bad(c, "Property not found", 404);
  }
  // One live contract per property: two overlapping "active" rows and the dashboard silently
  // shows whichever has the higher id, which is not a decision anyone made on purpose.
  const clash = db.query("SELECT id FROM contracts WHERE property_id = ? AND status = 'active'").get(propertyId);
  if (clash && (body.status ?? "active") === "active") {
    return bad(c, "That property already has an active contract. Pause or end it first.", 409);
  }

  const plan = String(body.plan || "Seasonal").trim().slice(0, 80) || "Seasonal";
  const season = String(body.season || "Nov–Apr").trim().slice(0, 40) || "Nov–Apr";
  const trigger = body.trigger_cm != null ? Math.max(1, Math.min(15, Number(body.trigger_cm))) : 5;
  const response = body.response_hrs != null ? Math.max(1, Math.min(24, Number(body.response_hrs))) : 2;
  const status = isContractStatus(body.status) ? body.status : "active";
  const price = body.price_cents != null ? Math.max(0, Math.round(Number(body.price_cents))) : null;
  const res = db.run(
    `INSERT INTO contracts (property_id, plan, season, trigger_cm, response_hrs, price_cents, status, start_date, end_date)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      propertyId,
      plan,
      season,
      trigger,
      response,
      price,
      status,
      body.start_date ? String(body.start_date).slice(0, 10) : null,
      body.end_date ? String(body.end_date).slice(0, 10) : null,
    ]
  );
  return c.json({ ok: true, id: Number(res.lastInsertRowid) });
});

/** Mint a fresh setup/reset link for a customer who is locked out and has phoned in. */
api.post("/admin/customers/:id/reset-link", (c) => {
  const admin = requireAdmin(c);
  if (admin instanceof Response) return admin;
  const id = Number(c.req.param("id"));
  const customer = db.query("SELECT id, email FROM users WHERE id = ? AND role = 'customer'").get(id) as
    | { id: number; email: string }
    | null;
  if (!customer) return bad(c, "Customer not found", 404);
  const token = createResetToken(customer.id, "admin");
  const url = resetUrl(c, token);
  deliverResetLink(customer.email, token, "admin");
  return c.json({ ok: true, url });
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

api.patch("/admin/jobs/:id", async (c) => {
  const user = requireAdmin(c);
  if (user instanceof Response) return user;
  const id = Number(c.req.param("id"));
  const body = await c.req.json().catch(() => ({}));
  const cur = db.query("SELECT * FROM visits WHERE id = ?").get(id) as any;
  if (!cur) return bad(c, "Job not found", 404);
  const status = isJobStatus(body.status) ? body.status : cur.status;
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
