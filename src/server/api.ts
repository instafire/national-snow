import { Hono } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import type { Context } from "hono";
import { db, seed } from "./db";
import { COMPANY_STATS, yearsRunning } from "../lib/company";
import { cityForPlace, forecastCityFor } from "../lib/map-places";
import { getConditions, seasonInfo } from "./weather";
import { JOB_STATUSES, QUOTE_STATUSES, isQuoteStatus } from "../lib/statuses";

import { z } from "zod";
import sharp from "sharp";
import { bodyLimit } from "hono/body-limit";
import { getConnInfo } from "hono/bun";
import { scheduleUtc, todayInToronto, serviceStatus } from "../lib/dates";
import { publicOrigin, notifyOffice, sendReset, mailEnabled, queueAlert } from "./mail";
import { validateContract } from "./contracts";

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
  db.run("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, datetime('now', ?))", [
    token,
    userId,
    `+${NSRSESSION_DAYS} days`,
  ]);
  return token;
}

function getSessionUser(c: Context): User | null {
  const token = getCookie(c, NSRSESSION_COOKIE);
  if (!token) return null;
  const row = db
    .query(
      `SELECT u.id, u.name, u.email, u.role, u.phone, u.created_at
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token = ? AND s.expires_at > datetime('now')`,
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
api.onError((err, c) => {
  if (err instanceof SyntaxError) return bad(c, "Invalid request", 400);
  console.error("[api] Could not complete request", err.name);
  return bad(c, "Could not complete request", 500);
});
const attempts = new Map<string, { count: number; until: number }>();
api.use("*", bodyLimit({ maxSize: 8 * 1024 * 1024, onError: (c) => bad(c, "File too large", 413) }));
api.use("*", async (c, next) => {
  if (!["GET", "HEAD"].includes(c.req.method)) {
    const origin = c.req.header("origin");
    if (origin && origin !== (publicOrigin || new URL(c.req.url).origin))
      return bad(c, "Invalid request origin", 403);
    if (c.req.header("sec-fetch-site") === "cross-site") return bad(c, "Cross-site request blocked", 403);
    if (!c.req.path.includes("/admin/jobs/") && Number(c.req.header("content-length")) > 32768)
      return bad(c, "Request too large", 413);
    if (
      !c.req.header("content-type") &&
      !c.req.path.endsWith("/logout") &&
      !c.req.path.endsWith("/reset-link") &&
      c.req.method !== "DELETE"
    )
      return bad(c, "Send JSON", 415);
    if (c.req.header("content-type")) {
      if (!c.req.header("content-type")?.startsWith("application/json")) return bad(c, "JSON required", 415);
      const b = await c.req.json().catch(() => null);
      if (!b || typeof b !== "object" || Array.isArray(b)) return bad(c, "Invalid request");
    }
    if (/\/(auth\/(login|signup|forgot|reset)|quotes|site\/subscribe)$/.test(c.req.path)) {
      let ip = "local";
      try {
        ip = getConnInfo(c).remote.address || ip;
      } catch {
        /* Hono test requests */
      }
      const key = ip + ":" + c.req.path;
      const now = Date.now();
      if (attempts.size > 1000) for (const [k, v] of attempts) if (v.until <= now) attempts.delete(k);
      const old = attempts.get(key);
      const bucket = old && old.until > now ? old : { count: 0, until: now + 60000 };
      attempts.set(key, bucket);
      if (++bucket.count > 20) return bad(c, "Please wait a minute before trying again.", 429);
    }
  }
  return next();
});

/* ---------------------------------- auth ---------------------------------- */

api.get("/health", (c) => c.json({ ok: true }));

function reservedEmail(email: string) {
  return (
    email === (process.env.ADMIN_EMAIL || "admin@nationalsnowremoval.ca").toLowerCase() ||
    (process.env.NODE_ENV === "production" && ["demo@example.com", "fab@example.com"].includes(email))
  );
}

api.post("/auth/signup", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const name = String(body.name || "").trim();
  const email = String(body.email || "")
    .trim()
    .toLowerCase();
  const password = String(body.password || "");
  const phone = body.phone ? String(body.phone).trim() : null;
  if (reservedEmail(email)) return bad(c, "This address is reserved.", 409);
  if (!!String(body.city || "").trim() !== !!String(body.address || "").trim())
    return bad(c, "Enter both address and city or leave both blank.");
  if (!name || name.length < 2 || name.length > 120 || (phone?.length || 0) > 40)
    return bad(c, "Please enter your name");
  if (email.length > 254 || !z.email().safeParse(email).success) return bad(c, "Please enter a valid email");
  if (password.length < 10 || password.length > 256) return bad(c, "Use a password with 10 to 256 characters");

  const existing = db.query("SELECT id FROM users WHERE email = ?").get(email);
  if (existing) return bad(c, "An account with this email already exists", 409);

  const hash = await Bun.password.hash(password);
  if (db.query("SELECT 1 FROM users WHERE email=?").get(email))
    return bad(c, "An account with this email already exists", 409);
  const res = db
    .query("INSERT INTO users (name, email, password_hash, role, phone) VALUES (?, ?, ?, 'customer', ?)")
    .run(name, email, hash, phone);
  const userId = Number(res.lastInsertRowid);
  const city = body.city ? String(body.city).trim().slice(0, 80) : "";
  const address = body.address ? String(body.address).trim().slice(0, 200) : "";
  if (city) {
    db.run(
      "INSERT INTO properties (user_id, label, address, city, property_type) VALUES (?, 'Home', ?, ?, 'residential')",
      [userId, address || "Address to confirm", city],
    );
  }
  const token = createSession(userId);
  setSessionCookie(c, token);
  return c.json({ user: { id: userId, name, email, role: "customer" } });
});

api.post("/auth/login", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const email = String(body.email || "")
    .trim()
    .toLowerCase();
  const password = String(body.password || "");
  const user = db.query("SELECT * FROM users WHERE email = ?").get(email) as
    (User & { password_hash: string }) | null;
  if (!user || !(await Bun.password.verify(password, user.password_hash))) {
    return bad(c, "Invalid email or password", 401);
  }
  if (!db.query("SELECT 1 FROM users WHERE id=? AND password_hash=?").get(user.id, user.password_hash))
    return bad(c, "Please sign in again.", 401);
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
 * Configured deployments email password resets. The office can also confirm identity
 * and hand over a link when mail isn't available.
 *
 * Two lifetimes, because they cover different situations: an unsolicited reset link is a
 * password bypass sitting in someone's messages, so it gets an hour, while a setup link for
 * a brand-new account has to survive until the customer next picks up their phone.
 */
const RESET_TTL = { customer: "+60 minutes", admin: "+7 days" } as const;
type ResetOrigin = keyof typeof RESET_TTL;

/** Absolute URL for a reset token, built from the request so it works on any host. */
function resetUrl(c: Context, token: string): string {
  return new URL(`/reset-password?token=${token}`, publicOrigin || c.req.url).toString();
}

function createResetToken(userId: number, origin: ResetOrigin): string {
  const token = crypto.randomUUID().replaceAll("-", "") + crypto.randomUUID().replaceAll("-", "");
  // A public reset request must not cancel a setup link being handed over by the office.
  db.run(
    "UPDATE password_resets SET used_at = datetime('now') WHERE user_id = ? AND used_at IS NULL AND (origin='customer' OR ?='admin')",
    [userId, origin],
  );
  db.run("INSERT INTO password_resets (token, user_id, origin, expires_at) VALUES (?, ?, ?, datetime('now', ?))", [
    token,
    userId,
    origin,
    RESET_TTL[origin],
  ]);
  return token;
}

/**
 * Record that a reset or setup link was issued without logging recipient
 * details, URLs or any part of the token. The office retrieves the link
 * from the admin console when a customer needs help.
 */
function recordResetLinkIssued(origin: ResetOrigin) {
  const ttl = origin === "admin" ? "7 days" : "60 minutes";
  console.log(
    `[password ${origin === "admin" ? "setup" : "reset"}] link issued (expires ${ttl}); available in admin console`,
  );
}

api.post("/auth/forgot", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const email = String(body.email || "")
    .trim()
    .toLowerCase();
  if (email.length > 254 || !z.email().safeParse(email).success) return bad(c, "Please enter a valid email");

  const user = db.query("SELECT id, email FROM users WHERE email = ?").get(email) as {
    id: number;
    email: string;
  } | null;

  // Always the same answer whether or not the address is on file. Confirming which emails
  // have accounts is a free customer list for anyone who asks for it.
  if (user) {
    const recent = db
      .query(
        "SELECT COUNT(*) AS c FROM password_resets WHERE user_id = ? AND created_at > datetime('now','-1 hour')",
      )
      .get(user.id) as { c: number };
    if (recent.c < 3) {
      const token = createResetToken(user.id, "customer");
      if (mailEnabled) void sendReset(user.email, resetUrl(c, token));
      recordResetLinkIssued("customer");
    }
  }
  return c.json({ ok: true, emailEnabled: mailEnabled });
});

/** Look up a token so the reset page can say "this link expired" before anyone types. */
api.get("/auth/reset/:token", (c) => {
  const row = db
    .query(
      `SELECT r.used_at, r.origin, r.expires_at <= datetime('now') AS expired, u.email, u.name, u.role
       FROM password_resets r JOIN users u ON u.id = r.user_id WHERE r.token = ?`,
    )
    .get(c.req.param("token")) as {
    used_at: string | null;
    origin: string;
    role: string;
    expired: number;
    email: string;
    name: string;
  } | null;

  if (!row) return c.json({ valid: false, reason: "unknown" as const });
  if (row.used_at) return c.json({ valid: false, reason: "used" as const });
  if (row.expired) return c.json({ valid: false, reason: "expired" as const });
  return c.json({
    valid: true,
    email: row.email,
    name: row.name,
    origin: row.origin,
    minimum: row.role === "admin" ? 16 : 10,
  });
});

api.post("/auth/reset", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const token = String(body.token || "");
  const password = String(body.password || "");
  if (password.length < 10 || password.length > 256) return bad(c, "Use a password with 10 to 256 characters");

  const row = db
    .query(
      `SELECT r.user_id, r.used_at, r.expires_at <= datetime('now') AS expired, u.name, u.email, u.role
       FROM password_resets r JOIN users u ON u.id = r.user_id WHERE r.token = ?`,
    )
    .get(token) as {
    user_id: number;
    used_at: string | null;
    expired: number;
    name: string;
    email: string;
    role: string;
  } | null;

  if (!row || row.used_at || row.expired) {
    return bad(c, "That link is no longer valid. Please request a new one.", 410);
  }

  if (row.role === "admin" && password.length < 16)
    return bad(c, "Use at least 16 characters for the office account.");
  const hash = await Bun.password.hash(password);
  const session = db.transaction(() => {
    const used = db.run(
      "UPDATE password_resets SET used_at=datetime('now') WHERE token=? AND used_at IS NULL AND expires_at>datetime('now')",
      [token],
    );
    if (!used.changes) return null;
    db.run("UPDATE password_resets SET used_at=datetime('now') WHERE user_id=? AND used_at IS NULL", [
      row.user_id,
    ]);
    db.run("UPDATE users SET password_hash=? WHERE id=?", [hash, row.user_id]);
    db.run("DELETE FROM sessions WHERE user_id=?", [row.user_id]);
    return createSession(row.user_id);
  })();
  if (!session) return bad(c, "That link is no longer valid.", 410);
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
  Caledon: {
    title: "Caledon routes",
    body: "Hill lots and long rural drives. Crews stage out of the Brampton yard before dawn.",
    service: "Driveway + walkway",
  },
  Brampton: {
    title: "Brampton routes",
    body: "Our home yard. Residential and plaza routes roll from 30 Intermodal all night.",
    service: "Driveway + walkway",
  },
  Vaughan: {
    title: "Vaughan routes",
    body: "Woodbridge to Thornhill. Lots and driveways on a 5 cm trigger.",
    service: "Driveway + walkway",
  },
  Woodbridge: {
    title: "Woodbridge routes",
    body: "Covered on the Vaughan / Hwy 7 loop. Walkways and wide drives.",
    service: "Driveway + walkway",
  },
  "Richmond Hill": {
    title: "Richmond Hill routes",
    body: "North-east loop with Markham. Priority before school-bus hours.",
    service: "Driveway + walkway",
  },
  Oakville: {
    title: "Oakville routes",
    body: "Lakeshore west. We clear before the QEW commute starts.",
    service: "Driveway + walkway",
  },
  Mississauga: {
    title: "Mississauga routes",
    body: "Square One, plazas and homes. Lots scraped before 6 a.m.",
    service: "Commercial lot",
  },
  Etobicoke: {
    title: "Etobicoke routes",
    body: "West-end drives and High Park streets. Photo proof on every visit.",
    service: "Driveway + walkway",
  },
  Toronto: {
    title: "Toronto routes",
    body: "Downtown to the Bluffs. Hospital bays stay on 24/7 watch.",
    service: "Seasonal contract",
  },
  "North York": {
    title: "North York routes",
    body: "York U, school loops and condos. Bus loops first on school days.",
    service: "Driveway + walkway",
  },
  Scarborough: {
    title: "Scarborough routes",
    body: "East-end plazas and homes out to the Bluffs.",
    service: "Driveway + walkway",
  },
  Markham: {
    title: "Markham routes",
    body: "Hwy 7 campuses and lots. Shift-change clearing, logged every visit.",
    service: "Commercial lot",
  },
  Ajax: {
    title: "Ajax routes",
    body: "East lakeshore. Last stop on the overnight run.",
    service: "Driveway + walkway",
  },
  "Pearson YYZ": {
    title: "Pearson corridor",
    body: "Airport-west hotels, lots and shift parking. Priority when the 427 ices.",
    service: "Commercial lot",
  },
  "Square One": {
    title: "Square One plazas",
    body: "Full-lot scrape before doors open. Loaders and sidewalk crews.",
    service: "Commercial lot",
  },
  "CN Tower · Downtown": {
    title: "Downtown core",
    body: "Office walks, loading docks and Hospital Row. Zero-ice policy.",
    service: "Seasonal contract",
  },
  "York University": {
    title: "Campus & schools",
    body: "Bus loops and walks on a 4 a.m. school-day trigger.",
    service: "Sidewalk clearing",
  },
  "Hospital Row": {
    title: "Healthcare",
    body: "Ambulance bays and ER walks on 24/7 watch. We do not miss this route.",
    service: "Emergency / storm response",
  },
  "Bridle Path": {
    title: "Private estates",
    body: "Gated drives and motor courts. White-glove crews, heated-surface care.",
    service: "Seasonal contract",
  },
  "High Park": {
    title: "High Park streets",
    body: "West-end homes and side streets. Walkways and steps after every plow.",
    service: "Driveway + walkway",
  },
  "Scarborough Bluffs": {
    title: "The Bluffs",
    body: "East lakeshore drives. Ice off the walks before the morning GO.",
    service: "Driveway + walkway",
  },
  "GO Lakeshore": {
    title: "GO Lakeshore",
    body: "Station lots and the streets that feed them. Cleared before first train.",
    service: "Commercial lot",
  },
  "Lake Ontario": {
    title: "Lake Ontario",
    body: "The south edge of every route. Lake-effect watches start here.",
    service: "Emergency / storm response",
  },
  "our plows run all night": {
    title: "our plows run all night",
    body: "Overnight dispatch from the Brampton yard. Call the 24/7 line or send a storm request.",
    service: "Emergency / storm response",
  },
};

api.get("/map/place", async (c) => {
  const name = String(c.req.query("name") || "").trim();
  if (!Object.hasOwn(PLACE_COPY, name)) return bad(c, "Unknown place", 404);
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
        .query(
          "SELECT id, label, address, city FROM properties WHERE user_id = ? AND city = ? COLLATE NOCASE ORDER BY id LIMIT 1",
        )
        .get(user.id, city) as any) ??
      (db
        .query("SELECT id, label, address, city FROM properties WHERE user_id = ? ORDER BY id LIMIT 1")
        .get(user.id) as any) ??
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
  if (!Object.hasOwn(PLACE_COPY, city) || cityForPlace(city) !== city) return bad(c, "Choose a coverage city");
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
  c.json({ propertyTypes: PROPERTY_TYPES, services: SERVICES, season: seasonInfo() }),
);

const showEstimate = (service: string) =>
  process.env.ENABLE_ESTIMATES === "true" && service !== "Emergency / storm response";
api.post("/estimate", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  return c.json({
    estimate: !showEstimate(body.service)
      ? null
      : estimateSeasonCents({
          property_type: body.property_type,
          size: body.size,
          visits: body.visits,
          salting: Boolean(body.salting),
        }),
  });
});

api.post("/quotes", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const email = String(body.email || "")
    .trim()
    .toLowerCase();
  if (email.length > 254 || !z.email().safeParse(email).success) return bad(c, "Please enter a valid email");

  const name = body.name ? String(body.name).trim().slice(0, 120) : null;
  const phone = body.phone ? String(body.phone).trim().slice(0, 40) : null;
  if (phone && phone.replace(/\D/g, "").length < 10) return bad(c, "Please enter a valid phone number");

  const propertyType = PROPERTY_TYPES.includes(String(body.property_type)) ? String(body.property_type) : null;
  const service = body.service ? String(body.service).slice(0, 120) : null;

  if (!name || name.length < 2 || !service || !SERVICES.includes(service) || !propertyType)
    return bad(c, "Please enter your name and select a service and property type.");
  const user = getSessionUser(c);
  const owner = user?.role === "customer" && user.email.toLowerCase() === email ? user.id : null;
  const address =
    String(body.address || "")
      .trim()
      .slice(0, 200) || null;
  const city =
    String(body.city || "")
      .trim()
      .slice(0, 80) || null;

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
  if (showEstimate(service))
    extras.push(`est $${Math.round(est.low / 100)}–$${Math.round(est.high / 100)}/season`);
  const message = [
    body.message ? String(body.message).trim().slice(0, 1000) : null,
    extras.length ? `[${extras.join(" · ")}]` : null,
  ]
    .filter(Boolean)
    .join("\n\n");

  const fields = [name, email, phone, address, city, propertyType, service, message, owner];
  const dupe = db
    .query(
      `SELECT id FROM quotes WHERE name=? AND email=? AND phone IS ? AND address IS ?
    AND city IS ? AND property_type=? AND service=? AND message=? AND user_id IS ?
    AND created_at>datetime('now','-60 seconds')`,
    )
    .get(...fields) as { id: number } | null;
  const id =
    dupe?.id ??
    Number(
      db.run(
        "INSERT INTO quotes (name,email,phone,address,city,property_type,service,message,user_id) VALUES (?,?,?,?,?,?,?,?,?)",
        fields,
      ).lastInsertRowid,
    );
  if (!dupe) notifyOffice("New quote request #" + id);
  return c.json({ ok: true, id, estimate: showEstimate(service) ? est : null });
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
function activeContractCount() {
  const day = todayInToronto();
  return (
    db
      .query(
        "SELECT count(*) n FROM contracts WHERE status='active' AND (start_date IS NULL OR start_date<=?) AND (end_date IS NULL OR end_date>=?)",
      )
      .get(day, day) as { n: number }
  ).n;
}

api.get("/site/stats", (c) => {
  const one = (sql: string) => ((db.query(sql).get() as any)?.c as number) ?? 0;
  return c.json({
    stats: {
      residentialProperties: COMPANY_STATS.residentialProperties,
      commercialLocations: COMPANY_STATS.commercialLocations,
      employees: COMPANY_STATS.employees,
      yearsRunning: yearsRunning(),
    },
    live:
      getSessionUser(c)?.role === "admin"
        ? {
            customers: one("SELECT COUNT(*) AS c FROM users WHERE role = 'customer'"),
            clearedVisits: one("SELECT COUNT(*) AS c FROM visits WHERE status = 'cleared'"),
            activeContracts: activeContractCount(),
          }
        : undefined,
    season: seasonInfo(),
  });
});

/** Public: approved reviews for the testimonials rail. */
api.get("/site/reviews", (c) => {
  const reviews = db
    .query(
      "SELECT id, name, city, rating, body, created_at FROM reviews WHERE approved = 1 ORDER BY id DESC LIMIT 12",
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
  const email = String(body.email || "")
    .trim()
    .toLowerCase();
  if (email.length > 254 || !z.email().safeParse(email).success) return bad(c, "Please enter a valid email");
  db.run(
    "INSERT INTO subscribers (email, source, unsubscribe_token) VALUES (?, ?, ?) ON CONFLICT(email) DO NOTHING",
    [email, String(body.source || "footer").slice(0, 40), crypto.randomUUID()],
  );
  return c.json({ ok: true });
});

/* -------------------------------- dashboard -------------------------------- */

api.get("/dashboard", (c) => {
  const user = requireUser(c);
  if (user instanceof Response) return user;

  const properties = db
    .query("SELECT id,label,address,city,property_type FROM properties WHERE user_id=? ORDER BY id")
    .all(user.id) as { id: number }[];
  const selected = c.req.query("property_id");
  const property = selected ? properties.find((p) => p.id === Number(selected)) : (properties[0] ?? null);
  if (selected && !property) return bad(c, "Property not found", 404);
  const contractDate = todayInToronto();
  const contract = property
    ? (db
        .query(
          `SELECT * FROM contracts WHERE property_id=? ORDER BY
          CASE WHEN status='active' AND (start_date IS NULL OR start_date<=?) AND (end_date IS NULL OR end_date>=?) THEN 0
               WHEN status='active' AND start_date>? THEN 1 ELSE 2 END,
          CASE WHEN status='active' AND start_date>? THEN start_date END,id DESC LIMIT 1`,
        )
        .get(property.id, contractDate, contractDate, contractDate, contractDate) as {
        status: string;
        start_date: string | null;
        end_date: string | null;
      } | null)
    : null;
  const visits = property
    ? db
        .query(
          `SELECT * FROM visits WHERE property_id=? ORDER BY
    CASE status WHEN 'en_route' THEN 0 WHEN 'scheduled' THEN 1 WHEN 'requested' THEN 2 ELSE 3 END,
    CASE WHEN status='scheduled' THEN scheduled_for END ASC,COALESCE(cleared_at,created_at) DESC,id DESC`,
        )
        .all(property.id)
    : [];
  const quotes = db
    .query("SELECT id,service,city,status,price_cents,created_at FROM quotes WHERE user_id=? ORDER BY id DESC")
    .all(user.id);
  const watches = db.query("SELECT city FROM city_watches WHERE user_id=? ORDER BY city").all(user.id);
  const alerts = db
    .query(
      `SELECT * FROM alerts WHERE city IS NULL OR city COLLATE NOCASE IN
   (SELECT city FROM city_watches WHERE user_id=? UNION SELECT city FROM properties WHERE user_id=?)
   ORDER BY id DESC LIMIT 30`,
    )
    .all(user.id, user.id);
  return c.json({
    user: { id: user.id, name: user.name, email: user.email, role: user.role, phone: user.phone },
    properties,
    watches,
    property,
    contract: contract ? { ...contract, status: serviceStatus(contract, contractDate) } : null,
    visits,
    quotes,
    alerts,
  });
});

api.post("/dashboard/service-request", async (c) => {
  const user = requireUser(c);
  if (user instanceof Response) return user;
  const body = await c.req.json().catch(() => ({}));
  const requested = z
    .object({
      service: z.string().trim().min(1).max(120).default("Extra visit"),
      notes: z.string().trim().max(500).nullish(),
    })
    .safeParse(body);
  if (!requested.success) return bad(c, "Choose a service and keep your instructions under 500 characters.");
  const { service } = requested.data;
  const notes = requested.data.notes || null;
  const propertyId = body.property_id
    ? Number(body.property_id)
    : ((db.query("SELECT id FROM properties WHERE user_id = ? ORDER BY id LIMIT 1").get(user.id) as any)?.id ?? 0);
  const prop = db.query("SELECT * FROM properties WHERE id = ? AND user_id = ?").get(propertyId, user.id) as any;
  if (!prop) return bad(c, "Property not found", 404);
  const pending = db
    .query("SELECT id FROM visits WHERE property_id=? AND status='requested' AND service=? COLLATE NOCASE")
    .get(propertyId, service);
  if (pending) return bad(c, "This service is already awaiting dispatch.", 409);
  db.run(
    "INSERT INTO visits (property_id, crew, service, status, notes) VALUES (?, 'Dispatch', ?, 'requested', ?)",
    [propertyId, service, notes],
  );
  notifyOffice("New visit request for dispatch");
  return c.json({ ok: true });
});

/* ---------------------------------- admin ---------------------------------- */

api.get("/admin/overview", (c) => {
  const user = requireAdmin(c);
  if (user instanceof Response) return user;
  const q = (sql: string) => (db.query(sql).get() as any).c as number;
  const today = todayInToronto();
  const tomorrow = new Date(Date.parse(today) + 86400000).toISOString().slice(0, 10);
  const counts = {
    customers: q("SELECT COUNT(*) AS c FROM users WHERE role = 'customer'"),
    properties: q("SELECT COUNT(*) AS c FROM properties p JOIN users u ON u.id=p.user_id WHERE u.role='customer'"),
    activeContracts: activeContractCount(),
    newQuotes: q("SELECT COUNT(*) AS c FROM quotes WHERE status = 'new'"),
    requestedJobs: q("SELECT COUNT(*) AS c FROM visits WHERE status = 'requested'"),
    enRoute: q("SELECT COUNT(*) AS c FROM visits WHERE status = 'en_route'"),
    clearedTotal: q("SELECT COUNT(*) AS c FROM visits WHERE status = 'cleared'"),
    alerts: q("SELECT COUNT(*) AS c FROM alerts"),
    jobsToday: (
      db
        .query(
          `SELECT COUNT(*) AS n FROM visits WHERE status!='cancelled'
      AND datetime(COALESCE(cleared_at, scheduled_for, created_at)) >= ?
      AND datetime(COALESCE(cleared_at, scheduled_for, created_at)) < ?`,
        )
        .get(scheduleUtc(today + "T00:00"), scheduleUtc(tomorrow + "T00:00")) as { n: number }
    ).n,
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
    mailEnabled,
    recentVisits: db
      .query(
        `SELECT v.*, p.address, p.city, p.label, u.name AS customer_name
         FROM visits v JOIN properties p ON p.id = v.property_id JOIN users u ON u.id = p.user_id
         ORDER BY COALESCE(v.cleared_at, v.scheduled_for, v.created_at) DESC, v.id DESC LIMIT 8`,
      )
      .all(),
    recentQuotes: db.query("SELECT * FROM quotes ORDER BY id DESC LIMIT 6").all(),
    activeJobs: db
      .query(
        `SELECT v.*, p.address, p.city, p.label, u.name AS customer_name
         FROM visits v JOIN properties p ON p.id = v.property_id JOIN users u ON u.id = p.user_id
         WHERE v.status IN ('requested','scheduled','en_route')
         ORDER BY CASE v.status WHEN 'requested' THEN 0 WHEN 'en_route' THEN 1 ELSE 2 END, v.id DESC LIMIT 12`,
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
           WHERE u.role = 'customer' AND r.origin = 'customer' AND r.used_at IS NULL AND r.expires_at > datetime('now')
           ORDER BY r.created_at DESC LIMIT 10`,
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
  const status = body.status;
  if (status !== undefined && !isQuoteStatus(status)) {
    return bad(c, `Invalid status. Expected one of: ${QUOTE_STATUSES.join(", ")}`);
  }
  const cur = db.query("SELECT * FROM quotes WHERE id=?").get(id) as any;
  if (!cur) return bad(c, "Quote not found", 404);
  const price = body.price_cents === undefined ? cur.price_cents : body.price_cents;
  if (price !== null && (!Number.isSafeInteger(price) || price < 0)) return bad(c, "Enter a valid price");
  const notes =
    body.admin_notes === undefined
      ? cur.admin_notes
      : String(body.admin_notes || "")
          .trim()
          .slice(0, 2500) || null;
  db.run("UPDATE quotes SET status=?,admin_notes=?,price_cents=? WHERE id=?", [
    status ?? cur.status,
    notes,
    price,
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
       FROM users u WHERE u.role = 'customer' ORDER BY u.id DESC`,
    )
    .all() as any[];
  const withProps = customers.map((u) => {
    const props = db
      .query("SELECT id, label, address, city, property_type, notes FROM properties WHERE user_id = ?")
      .all(u.id) as any[];
    const propIds = props.map((p) => p.id);
    const contracts = propIds.length
      ? (db
          .query(
            `SELECT c.*, p.address AS property_address FROM contracts c JOIN properties p ON p.id = c.property_id WHERE c.property_id IN (${propIds.map(() => "?").join(",")}) ORDER BY c.id`,
          )
          .all(...propIds) as any[])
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
  const result = validateContract(cur.property_id, { ...cur, ...body }, id);
  if (!result.values) return bad(c, result.error, "conflict" in result ? 409 : 400);
  db.run(
    "UPDATE contracts SET plan=?,season=?,trigger_cm=?,response_hrs=?,status=?,price_cents=?,start_date=?,end_date=? WHERE id=?",
    [...result.values, id],
  );
  return c.json({ ok: true });
});

api.get("/admin/customers/:id", (c) => {
  const user = requireAdmin(c);
  if (user instanceof Response) return user;
  const id = Number(c.req.param("id"));
  const customer = db
    .query("SELECT id, name, email, phone, created_at FROM users WHERE id = ? AND role = 'customer'")
    .get(id) as any;
  if (!customer) return bad(c, "Customer not found", 404);
  const properties = db
    .query("SELECT id, label, address, city, property_type, notes FROM properties WHERE user_id = ?")
    .all(id) as any[];
  const propIds = properties.map((p) => p.id);
  const contracts = propIds.length
    ? (db
        .query(
          `SELECT c.*, p.address AS property_address FROM contracts c JOIN properties p ON p.id = c.property_id WHERE c.property_id IN (${propIds.map(() => "?").join(",")}) ORDER BY c.id`,
        )
        .all(...propIds) as any[])
    : [];
  const visits = propIds.length
    ? (db
        .query(
          `SELECT v.*, p.address AS property_address FROM visits v JOIN properties p ON p.id = v.property_id WHERE v.property_id IN (${propIds.map(() => "?").join(",")}) ORDER BY COALESCE(v.cleared_at, v.scheduled_for) DESC, v.id DESC LIMIT 30`,
        )
        .all(...propIds) as any[])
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
  const name = String(body.name || "")
    .trim()
    .slice(0, 120);
  const email = String(body.email || "")
    .trim()
    .toLowerCase();
  const phone = body.phone ? String(body.phone).trim().slice(0, 40) : null;
  if (reservedEmail(email)) return bad(c, "This address is reserved.", 409);
  if (name.length < 2) return bad(c, "Please enter the customer's name");
  if (email.length > 254 || !z.email().safeParse(email).success) return bad(c, "Please enter a valid email");
  if (db.query("SELECT id FROM users WHERE email = ?").get(email)) {
    return bad(c, "An account with this email already exists", 409);
  }

  if (!!String(body.address || "").trim() !== !!String(body.city || "").trim())
    return bad(c, "Enter both street and city or leave both blank.");
  const unusable = await Bun.password.hash(crypto.randomUUID() + crypto.randomUUID());
  return db.transaction(() => {
    if (db.query("SELECT id FROM users WHERE email=?").get(email)) return bad(c, "Account already exists.", 409);
    const quote = body.quote_id
      ? (db
          .query("SELECT id FROM quotes WHERE id=? AND email=? COLLATE NOCASE AND user_id IS NULL")
          .get(Number(body.quote_id), email) as { id: number } | null)
      : null;
    if (body.quote_id && !quote) return bad(c, "Check the quote and email address.", 409);
    const res = db.run(
      "INSERT INTO users (name, email, password_hash, role, phone) VALUES (?, ?, ?, 'customer', ?)",
      [name, email, unusable, phone],
    );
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
          String(body.label || "Home")
            .trim()
            .slice(0, 60) || "Home",
          address,
          city,
          PROPERTY_TYPES.includes(String(body.property_type)) ? String(body.property_type) : "residential",
          body.notes ? String(body.notes).trim().slice(0, 500) : null,
        ],
      );
      propertyId = Number(p.lastInsertRowid);
    }

    if (quote) db.run("UPDATE quotes SET status='won',user_id=? WHERE id=?", [userId, quote.id]);
    const token = createResetToken(userId, "admin");
    const url = resetUrl(c, token);
    recordResetLinkIssued("admin");
    return c.json({ ok: true, id: userId, propertyId, setupUrl: url });
  })();
});

api.patch("/admin/customers/:id", async (c) => {
  const admin = requireAdmin(c);
  if (admin instanceof Response) return admin;
  const result = z
    .object({ name: z.string().trim().min(2).max(120), phone: z.string().trim().max(40) })
    .safeParse(await c.req.json());
  if (!result.success) return bad(c, "Enter a name and a valid phone number.");
  const res = db.run("UPDATE users SET name=?,phone=? WHERE id=? AND role='customer'", [
    result.data.name,
    result.data.phone || null,
    Number(c.req.param("id")),
  ]);
  return res.changes ? c.json({ ok: true }) : bad(c, "Customer not found", 404);
});

api.patch("/admin/properties/:id", async (c) => {
  const admin = requireAdmin(c);
  if (admin instanceof Response) return admin;
  const result = z
    .object({
      label: z.string().trim().min(1).max(60),
      address: z.string().trim().min(1).max(200),
      city: z.string().trim().min(1).max(80),
      property_type: z.enum(PROPERTY_TYPES),
      notes: z.string().trim().max(500),
    })
    .safeParse(await c.req.json());
  if (!result.success) return bad(c, "Check the address, label, city and notes.");
  const p = result.data;
  const res = db.run("UPDATE properties SET label=?,address=?,city=?,property_type=?,notes=? WHERE id=?", [
    p.label,
    p.address,
    p.city,
    p.property_type,
    p.notes || null,
    Number(c.req.param("id")),
  ]);
  return res.changes ? c.json({ ok: true }) : bad(c, "Property not found", 404);
});

api.post("/admin/properties", async (c) => {
  const admin = requireAdmin(c);
  if (admin instanceof Response) return admin;
  const body = await c.req.json().catch(() => ({}));
  const userId = Number(body.user_id);
  if (!db.query("SELECT id FROM users WHERE id = ? AND role='customer'").get(userId))
    return bad(c, "Customer not found", 404);
  const label =
    String(body.label || "")
      .trim()
      .slice(0, 60) || "Property";
  const address = String(body.address || "")
    .trim()
    .slice(0, 200);
  const city = String(body.city || "")
    .trim()
    .slice(0, 80);
  if (!address) return bad(c, "Please enter a street address");
  if (!city) return bad(c, "Please enter a city");
  const type = PROPERTY_TYPES.includes(String(body.property_type)) ? String(body.property_type) : "residential";
  const res = db.run(
    "INSERT INTO properties (user_id, label, address, city, property_type, notes) VALUES (?, ?, ?, ?, ?, ?)",
    [userId, label, address, city, type, body.notes ? String(body.notes).trim().slice(0, 500) : null],
  );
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
  const result = validateContract(propertyId, body);
  if (!result.values) return bad(c, result.error, "conflict" in result ? 409 : 400);
  const res = db.run(
    "INSERT INTO contracts(property_id,plan,season,trigger_cm,response_hrs,status,price_cents,start_date,end_date) VALUES(?,?,?,?,?,?,?,?,?)",
    [propertyId, ...result.values],
  );
  return c.json({ ok: true, id: Number(res.lastInsertRowid) });
});

/** Mint a fresh setup/reset link for a customer who is locked out and has phoned in. */
api.post("/admin/customers/:id/reset-link", (c) => {
  const admin = requireAdmin(c);
  if (admin instanceof Response) return admin;
  const id = Number(c.req.param("id"));
  const customer = db.query("SELECT id, email FROM users WHERE id = ? AND role = 'customer'").get(id) as {
    id: number;
    email: string;
  } | null;
  if (!customer) return bad(c, "Customer not found", 404);
  const token = createResetToken(customer.id, "admin");
  const url = resetUrl(c, token);
  recordResetLinkIssued("admin");
  return c.json({ ok: true, url });
});

api.get("/admin/jobs", (c) => {
  const user = requireAdmin(c);
  if (user instanceof Response) return user;
  return c.json({
    jobs: db
      .query(
        `SELECT v.*, p.address, p.city, p.label, u.name AS customer_name, u.email AS customer_email, p.notes AS crew_notes, u.phone AS customer_phone
         FROM visits v JOIN properties p ON p.id = v.property_id JOIN users u ON u.id = p.user_id
         ORDER BY CASE v.status WHEN 'en_route' THEN 0 WHEN 'requested' THEN 1 WHEN 'scheduled' THEN 2 ELSE 3 END,
                  CASE WHEN v.status='scheduled' THEN v.scheduled_for END,COALESCE(v.cleared_at,v.created_at) DESC, v.id DESC`,
      )
      .all(),
  });
});

api.post("/admin/storm-run", async (c) => {
  const admin = requireAdmin(c);
  if (admin instanceof Response) return admin;
  const result = z
    .object({
      city: z.string().trim().min(1).max(80),
      crew: z.string().trim().min(1).max(80),
      scheduled_for: z.string(),
      depth: z.number().min(0).max(500),
      property_ids: z.array(z.number().int().positive()).min(1).max(1000),
    })
    .safeParse(await c.req.json());
  if (!result.success) return bad(c, "Check the route, crew and snow depth.");
  const { city, crew, depth, scheduled_for, property_ids } = result.data;
  const start = scheduleUtc(scheduled_for);
  if (!start) return bad(c, "Choose an unambiguous Toronto date and time.");
  const day = scheduled_for.slice(0, 10);
  const ids = [...new Set(property_ids)];
  return db
    .transaction(() => {
      const find = db.query(`SELECT p.address FROM properties p JOIN contracts k ON k.property_id=p.id
    JOIN users u ON u.id=p.user_id WHERE p.id=? AND p.city=? COLLATE NOCASE AND u.role='customer'
    AND k.status='active' AND k.trigger_cm<=? AND (k.start_date IS NULL OR k.start_date<=?)
    AND (k.end_date IS NULL OR k.end_date>=?)`);
      const clash = db.query(`SELECT 1 FROM visits WHERE property_id=? AND
     (status IN ('requested','en_route') OR (scheduled_for=? AND status!='cancelled'))`);
      for (const id of ids) {
        const site = find.get(id, city, depth, day, day) as { address: string } | null;
        if (!site) return bad(c, "A contract changed. Refresh the page and review the route.", 409);
        if (clash.get(id, start))
          return bad(
            c,
            site.address + " already has a request, crew or matching visit. Deselect it or update its job first.",
            409,
          );
      }
      const insert = db.query(
        "INSERT INTO visits(property_id,service,crew,scheduled_for,status) VALUES(?,'Contract snow clearing',?,?,'scheduled')",
      );
      for (const id of ids) insert.run(id, crew, start);
      return c.json({ ok: true, scheduled: ids.length });
    })
    .immediate();
});

const jobFields = z.object({
  crew: z.string().trim().min(1).max(80),
  service: z.string().trim().min(1).max(120),
  scheduled_for: z.string().nullable(),
  notes: z.string().trim().max(500).nullable(),
});

function duplicateVisit(propertyId: number, time: string, service: string, ignoreId = 0) {
  return db
    .query(
      `SELECT id FROM visits WHERE property_id=? AND datetime(scheduled_for)=datetime(?)
   AND service=? COLLATE NOCASE AND id!=? AND status!='cancelled'`,
    )
    .get(propertyId, time, service, ignoreId);
}
const duplicateMessage =
  "This service is already booked for the property at that time. Edit the existing visit or choose another time.";

api.post("/admin/jobs", async (c) => {
  const user = requireAdmin(c);
  if (user instanceof Response) return user;
  const body = await c.req.json();
  const result = jobFields
    .extend({ property_id: z.number().int().positive(), notes: jobFields.shape.notes.default(null) })
    .safeParse(body);
  if (!result.success) return bad(c, "Select a property, service, crew and time.");
  const { property_id, crew, service, scheduled_for, notes } = result.data;
  if (!db.query("SELECT id FROM properties WHERE id=?").get(property_id)) return bad(c, "Property not found", 404);
  const time = scheduled_for && scheduleUtc(scheduled_for);
  if (!time) return bad(c, "Choose an unambiguous Toronto date and time.");
  if (duplicateVisit(property_id, time, service)) return bad(c, duplicateMessage, 409);
  const res = db.run(
    "INSERT INTO visits(property_id,crew,service,scheduled_for,notes,status) VALUES(?,?,?,?,?,'scheduled')",
    [property_id, crew, service, time, notes || null],
  );
  return c.json({ ok: true, id: Number(res.lastInsertRowid) });
});

api.get("/visits/:id/photo", (c) => {
  const user = requireUser(c);
  if (user instanceof Response) return user;
  const row = db
    .query(
      `SELECT f.photo FROM visit_photos f JOIN visits v ON v.id=f.visit_id JOIN properties p ON p.id=v.property_id
 WHERE v.id=? AND (p.user_id=? OR ?='admin') AND v.status='cleared'`,
    )
    .get(Number(c.req.param("id")), user.id, user.role) as { photo: Uint8Array } | null;
  if (!row) return bad(c, "Photo not found", 404);
  return new Response(new Uint8Array(row.photo), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, no-store" },
  });
});

const editJob = jobFields
  .partial()
  .extend({
    status: z.enum(JOB_STATUSES).optional(),
    expected_status: z.enum(JOB_STATUSES).optional(),
    gps_note: z.string().trim().max(200).nullable().optional(),
    photo: z.string().max(7300000).nullable().optional(),
  })
  .strict();

api.patch("/admin/jobs/:id", async (c) => {
  const user = requireAdmin(c);
  if (user instanceof Response) return user;
  const id = Number(c.req.param("id"));
  const parsed = editJob.safeParse(await c.req.json());
  if (!parsed.success) return bad(c, "Check the crew, status and visit details.");
  const patch = parsed.data;
  let image: Buffer | undefined;
  if (patch.photo != null) {
    try {
      const input = Buffer.from(patch.photo, "base64");
      if (input.length > 5 * 1024 * 1024) return bad(c, "Select a photo under 5 MB.");
      const pixels = sharp(input, { limitInputPixels: 40_000_000 });
      const { format } = await pixels.metadata();
      if (!["jpeg", "png", "webp"].includes(format)) return bad(c, "Use JPEG, PNG or WebP.");
      image = await pixels
        .rotate()
        .resize({ width: 1800, height: 1800, fit: "inside", withoutEnlargement: true })
        .jpeg({ quality: 84 })
        .toBuffer();
    } catch {
      return bad(c, "Could not read this photo. Use a JPEG, PNG or WebP image under 5 MB.");
    }
  }
  const cur = db.query("SELECT * FROM visits WHERE id=?").get(id) as any;
  if (!cur) return bad(c, "Job not found", 404);
  if (patch.expected_status && patch.expected_status !== cur.status)
    return bad(c, "Dispatch changed this visit. Refresh and review it before saving.", 409);
  const status = patch.status ?? cur.status;
  const time =
    patch.scheduled_for === undefined
      ? cur.scheduled_for
      : patch.scheduled_for && scheduleUtc(patch.scheduled_for);
  if ((patch.scheduled_for && !time) || (status === "scheduled" && !time))
    return bad(c, "Choose an unambiguous Toronto date and time before scheduling.");
  if (image && status !== "cleared") return bad(c, "Photos belong to completed visits.");
  if (
    status !== "cancelled" &&
    time &&
    (time !== cur.scheduled_for ||
      (patch.service && patch.service !== cur.service) ||
      cur.status === "cancelled") &&
    duplicateVisit(cur.property_id, time, patch.service ?? cur.service, id)
  )
    return bad(c, duplicateMessage, 409);
  const reopen = cur.status === "cleared" && status !== "cleared";
  const clearedAt =
    status === "cleared" ? cur.cleared_at || new Date().toISOString().slice(0, 19).replace("T", " ") : null;
  const gps = reopen ? null : patch.gps_note === undefined ? cur.gps_note : patch.gps_note || null;
  const photoUrl = reopen || patch.photo === null ? null : image ? `/api/visits/${id}/photo` : cur.photo_url;
  db.transaction(() => {
    if (image) db.run("INSERT OR REPLACE INTO visit_photos(visit_id,photo) VALUES(?,?)", [id, image]);
    else if (patch.photo === null || reopen) db.run("DELETE FROM visit_photos WHERE visit_id=?", [id]);
    db.run(
      "UPDATE visits SET status=?,crew=?,service=?,scheduled_for=?,notes=?,gps_note=?,photo_url=?,cleared_at=? WHERE id=?",
      [
        status,
        patch.crew ?? cur.crew,
        patch.service ?? cur.service,
        time,
        patch.notes === undefined ? cur.notes : patch.notes || null,
        gps,
        photoUrl,
        clearedAt,
        id,
      ],
    );
  })();
  return c.json({ ok: true });
});

api.get("/admin/subscribers", (c) => {
  const admin = requireAdmin(c);
  if (admin instanceof Response) return admin;
  const subscribers = db.query("SELECT id,email,created_at FROM subscribers ORDER BY id DESC").all();
  const queue = db.query("SELECT COUNT(*) pending, COALESCE(SUM(attempts>=4),0) failed FROM mail_queue").get();
  return c.json({ subscribers, queue, mailEnabled });
});
api.delete("/admin/subscribers/:id", (c) => {
  const admin = requireAdmin(c);
  if (admin instanceof Response) return admin;
  db.run("DELETE FROM subscribers WHERE id=?", [Number(c.req.param("id"))]);
  return c.json({ ok: true });
});
api.post("/site/unsubscribe", async (c) => {
  const { token } = await c.req.json();
  if (typeof token !== "string" || token.length < 30) return bad(c, "Invalid unsubscribe link.");
  db.run("DELETE FROM subscribers WHERE unsubscribe_token=?", [token]);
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
  const title = String(body.title || "").trim();
  const message = String(body.message || "").trim();
  if (title.length > 120 || message.length > 600)
    return bad(c, "Use up to 120 characters for the title and 600 for the message.");
  const severity = ["info", "warning", "storm"].includes(body.severity) ? body.severity : "info";
  if (!title || !message) return bad(c, "Title and message are required");
  const city = body.city ? String(body.city).trim() : null;
  if (body.email !== undefined && typeof body.email !== "boolean")
    return bad(c, "Select a valid email delivery setting.");
  if (city && (!Object.hasOwn(PLACE_COPY, city) || cityForPlace(city) !== city))
    return bad(c, "Choose a service area.");
  if (body.email && (!mailEnabled || city))
    return bad(c, "Email is only available for region-wide alerts with SMTP configured.");
  const queued = db.transaction(() => {
    const result = db.run("INSERT INTO alerts(title,message,severity,city) VALUES(?,?,?,?)", [
      title,
      message,
      severity,
      city,
    ]);
    return body.email ? queueAlert(Number(result.lastInsertRowid), title, message) : 0;
  })();
  return c.json({ ok: true, queued });
});

api.delete("/admin/alerts/:id", (c) => {
  const user = requireAdmin(c);
  if (user instanceof Response) return user;
  db.run("DELETE FROM alerts WHERE id = ?", [Number(c.req.param("id"))]);
  return c.json({ ok: true });
});

export default api;
