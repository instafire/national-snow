import { Database } from "bun:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

const dbPath =
  process.env.NATIONAL_SNOW_DB_PATH ||
  (process.env.NODE_ENV === "production" ? "./data/national-snow.db" : "./data/development.db");
if (dirname(dbPath) !== ".") mkdirSync(dirname(dbPath), { recursive: true });

export const db = new Database(dbPath, { create: true });
db.run("PRAGMA journal_mode = WAL");
db.run("PRAGMA foreign_keys = ON");
db.run("PRAGMA busy_timeout = 5000");

db.run(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'customer',
  phone TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS quotes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT,
  email TEXT NOT NULL,
  phone TEXT,
  address TEXT,
  city TEXT,
  property_type TEXT,
  service TEXT,
  message TEXT,
  status TEXT NOT NULL DEFAULT 'new',
  admin_notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS properties (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  address TEXT NOT NULL,
  city TEXT NOT NULL,
  property_type TEXT NOT NULL DEFAULT 'residential',
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS contracts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  plan TEXT NOT NULL DEFAULT 'Seasonal',
  season TEXT NOT NULL DEFAULT 'Nov–Apr',
  trigger_cm INTEGER NOT NULL DEFAULT 5,
  response_hrs INTEGER NOT NULL DEFAULT 2,
  price_cents INTEGER,
  status TEXT NOT NULL DEFAULT 'active',
  start_date TEXT,
  end_date TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS visits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  crew TEXT NOT NULL DEFAULT 'Unit 07',
  service TEXT NOT NULL DEFAULT 'Full clear',
  status TEXT NOT NULL DEFAULT 'scheduled',
  scheduled_for TEXT,
  cleared_at TEXT,
  photo_url TEXT,
  gps_note TEXT,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS alerts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'info',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  city TEXT,
  rating INTEGER NOT NULL DEFAULT 5,
  body TEXT NOT NULL,
  approved INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS subscribers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  source TEXT NOT NULL DEFAULT 'footer',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS city_watches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  city TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (user_id, city)
);

/*
  Single-use tokens for "I forgot my password" and for the setup link an admin hands a
  customer whose account they created. One table for both because the redemption rules are
  identical; the origin column only changes the lifetime and how the office is told about it.

  A used_at stamp rather than deleting the row on redemption: a token that has been spent has
  to stay distinguishable from one that never existed, otherwise a reused link reports
  "invalid or expired" and a confused customer asks for another one.

  (No backticks in this comment on purpose — the whole schema is one template literal, so a
  backtick here closes it and the file stops parsing.)
*/
CREATE TABLE IF NOT EXISTS password_resets (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  origin TEXT NOT NULL DEFAULT 'customer',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT NOT NULL,
  used_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_password_resets_user ON password_resets(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_visits_property ON visits(property_id);
CREATE INDEX IF NOT EXISTS idx_visits_status ON visits(status);
CREATE INDEX IF NOT EXISTS idx_properties_user ON properties(user_id);
CREATE INDEX IF NOT EXISTS idx_quotes_status ON quotes(status);
CREATE INDEX IF NOT EXISTS idx_city_watches_user ON city_watches(user_id);
`);

// Additive migration. Keep existing operations and customer history intact.
db.transaction(() => {
  const add = (table: string, field: string, definition: string) => {
    const cols = db.query("PRAGMA table_info(" + table + ")").all() as { name: string }[];
    if (!cols.some((c) => c.name === field))
      db.run("ALTER TABLE " + table + " ADD COLUMN " + field + " " + definition);
  };
  add("quotes", "user_id", "INTEGER REFERENCES users(id) ON DELETE SET NULL");
  add("quotes", "price_cents", "INTEGER");
  add("alerts", "city", "TEXT");
  add("subscribers", "unsubscribe_token", "TEXT");
  db.run(`
    CREATE TABLE IF NOT EXISTS visit_photos (
      visit_id INTEGER PRIMARY KEY REFERENCES visits(id) ON DELETE CASCADE,
      photo BLOB NOT NULL
    );
    CREATE INDEX IF NOT EXISTS quotes_by_user ON quotes(user_id);
    CREATE UNIQUE INDEX IF NOT EXISTS unsubscribe_tokens ON subscribers(unsubscribe_token);
    CREATE TABLE IF NOT EXISTS mail_queue (
      id INTEGER PRIMARY KEY, recipient TEXT NOT NULL, subject TEXT NOT NULL, body TEXT NOT NULL,
      subscriber_id INTEGER REFERENCES subscribers(id) ON DELETE CASCADE,
      alert_id INTEGER REFERENCES alerts(id) ON DELETE CASCADE,
      attempts INTEGER NOT NULL DEFAULT 0, next_attempt TEXT DEFAULT (datetime('now')),
      created_at TEXT DEFAULT (datetime('now'))
    );
  `);
  for (const r of db.query("SELECT id FROM subscribers WHERE unsubscribe_token IS NULL").all() as {
    id: number;
  }[]) {
    db.run("UPDATE subscribers SET unsubscribe_token=? WHERE id=?", [crypto.randomUUID(), r.id]);
  }
})();

export function seedIfEmpty() {
  const userCount = db.query("SELECT COUNT(*) AS c FROM users").get() as { c: number };
  if (
    userCount.c > 0 &&
    (process.env.NODE_ENV !== "production" || db.query("SELECT 1 FROM users WHERE role='admin'").get())
  )
    return;

  const isProduction = process.env.NODE_ENV === "production";
  const configuredAdminPassword = process.env.ADMIN_PASSWORD;
  if (isProduction && (!configuredAdminPassword || configuredAdminPassword.trim().length < 16)) {
    console.error(
      "[seed] Production bootstrap skipped: set ADMIN_PASSWORD to at least 16 characters before first use.",
    );
    return;
  }

  const adminPass = isProduction ? configuredAdminPassword! : "snow-admin-2026";
  const adminEmail = isProduction
    ? process.env.ADMIN_EMAIL || "admin@nationalsnowremoval.ca"
    : "admin@nationalsnowremoval.ca";
  const adminHash = Bun.password.hashSync(adminPass);

  const insertUser = db.prepare(
    "INSERT INTO users (name, email, password_hash, role, phone) VALUES (?, ?, ?, ?, ?)",
  );
  const admin = insertUser.run("Trevor (Admin)", adminEmail, adminHash, "admin", "1 (888) 707-8484");
  if (isProduction) return;

  const demoHash = Bun.password.hashSync("demo1234");
  const demo = insertUser.run("Aamer Shaikh", "demo@example.com", demoHash, "customer", "(416) 555-0142");
  const demo2 = insertUser.run("Fab Los", "fab@example.com", demoHash, "customer", "(647) 555-0199");

  const insertProp = db.prepare(
    "INSERT INTO properties (user_id, label, address, city, property_type, notes) VALUES (?, ?, ?, ?, ?, ?)",
  );
  const p1 = insertProp.run(
    demo.lastInsertRowid,
    "Home",
    "42 Maplewood Dr",
    "Etobicoke",
    "residential",
    "Corner lot — salt the walkway to the side door too",
  );
  const p2 = insertProp.run(
    demo2.lastInsertRowid,
    "Plaza",
    "1180 Lakeshore Plaza",
    "Mississauga",
    "commercial",
    "Clear before 6 a.m. on school days",
  );
  insertProp.run(Number(admin.lastInsertRowid), "Depot", "9 Snowline Yard", "North York", "commercial", null);

  const insertContract = db.prepare(
    "INSERT INTO contracts (property_id, plan, season, trigger_cm, response_hrs, price_cents, status, start_date, end_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
  );
  insertContract.run(p1.lastInsertRowid, "Seasonal", "Nov–Apr", 5, 2, 44900, "active", "2026-11-01", "2027-04-30");
  insertContract.run(
    p2.lastInsertRowid,
    "Seasonal Commercial",
    "Nov–Apr",
    3,
    2,
    289900,
    "active",
    "2026-11-01",
    "2027-04-30",
  );

  const relativeTime = (minutes: number) =>
    new Date(Date.now() + minutes * 60000).toISOString().slice(0, 19).replace("T", " ");
  const insertVisit = db.prepare(
    "INSERT INTO visits (property_id, crew, service, status, scheduled_for, cleared_at, photo_url, gps_note, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', ?))",
  );
  insertVisit.run(
    p1.lastInsertRowid,
    "Unit 07",
    "Plow + walkway + salt",
    "cleared",
    null,
    "2026-01-18 11:12",
    "/images/work-1.webp",
    "Arrived 05:41 · cleared 06:12",
    "14 cm overnight — full clear before 7 a.m.",
    "-25 days",
  );
  insertVisit.run(
    p1.lastInsertRowid,
    "Unit 07",
    "Plow + salt",
    "cleared",
    null,
    "2026-01-09 10:58",
    "/images/driveway-after.webp",
    "Arrived 05:36 · cleared 05:58",
    null,
    "-34 days",
  );
  insertVisit.run(
    p1.lastInsertRowid,
    "Unit 04",
    "Walkway & steps",
    "cleared",
    null,
    "2025-12-28 12:20",
    "/images/work-2.webp",
    "Arrived 07:02 · cleared 07:20",
    "Ice melt on steps",
    "-46 days",
  );
  insertVisit.run(
    p1.lastInsertRowid,
    "Unit 07",
    "Full clear",
    "en_route",
    relativeTime(15),
    null,
    null,
    "On route — 4 stops away",
    "Storm watch: 12–15 cm expected Thu",
    "-1 days",
  );
  insertVisit.run(
    p2.lastInsertRowid,
    "Unit 12",
    "Lot plow + salt",
    "cleared",
    null,
    "2026-01-17 10:40",
    "/images/loc-plaza.webp",
    "Arrived 05:02 · cleared 05:40",
    null,
    "-26 days",
  );
  insertVisit.run(
    p2.lastInsertRowid,
    "Unit 12",
    "Lot plow",
    "scheduled",
    relativeTime(75),
    null,
    null,
    null,
    null,
    "-2 hours",
  );

  const insertQuote = db.prepare(
    "INSERT INTO quotes (name, email, phone, address, city, property_type, service, message, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', ?))",
  );
  insertQuote.run(
    "John S.",
    "johns@example.com",
    "(905) 555-0128",
    "200 Commerce Blvd",
    "Markham",
    "commercial",
    "Seasonal contract",
    "Two plazas, need 3cm trigger and before-6am service.",
    "new",
    "-2 days",
  );
  insertQuote.run(
    "Priya K.",
    "priya@example.com",
    "(416) 555-0177",
    "88 Birchmount Rd",
    "Scarborough",
    "residential",
    "Driveway + walkway",
    null,
    "contacted",
    "-1 days",
  );
  insertQuote.run(
    null,
    "info@example.com",
    null,
    null,
    "Toronto",
    "commercial",
    "Sidewalk clearing",
    "BIA asking for a quote on 1.2 km of storefront sidewalk.",
    "new",
    "-6 hours",
  );
  insertQuote.run(
    "Dana W.",
    "dana@example.com",
    "(647) 555-0113",
    "15 Queens Quay W",
    "Toronto",
    "residential",
    "Seasonal contract",
    "Townhouse with steep drive — can you handle it?",
    "quoted",
    "-4 days",
  );

  const insertAlert = db.prepare(
    "INSERT INTO alerts (title, message, severity, created_at) VALUES (?, ?, ?, datetime('now', ?))",
  );
  insertAlert.run(
    "Snowfall watch — Thu",
    "12–15 cm expected Thursday overnight. Check your contract for your snowfall trigger. Crews pre-salt Wednesday evening.",
    "warning",
    "-3 hours",
  );
  insertAlert.run(
    "Route update",
    "Etobicoke routes 4 & 7 have a new Unit 07 this week — same crew lead, same 6 a.m. target.",
    "info",
    "-2 days",
  );
}

/** Drop expired sessions on boot so the table does not grow without bound. */
function pruneSessions() {
  db.run("DELETE FROM sessions WHERE expires_at <= datetime('now')");
  // Spent and expired reset tokens are kept for a week so "that link has already been used"
  // stays answerable, then dropped.
  db.run(
    "DELETE FROM password_resets WHERE expires_at <= datetime('now','-7 days') OR used_at <= datetime('now','-7 days')",
  );
}

export function seed() {
  db.transaction(seedIfEmpty)();
  /*
   * Reviews are deliberately not seeded. This used to insert five invented five-star
   * testimonials (Priya K. / Scarborough, Dana W. / Toronto, Marc L. / Mississauga,
   * Grace T. / Vaughan, plus a duplicate John S.) with made-up quotes, back-dated
   * timestamps and approved = 1, so any deployment served them from /api/site/reviews as
   * genuine customer feedback. The owner confirmed on 2026-08-26 that the three
   * testimonials on the marketing page are the real ones and these were not. The table
   * stays so real reviews can be added; nothing is written to it automatically.
   */
  pruneSessions();
}
