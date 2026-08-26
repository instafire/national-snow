import { Database } from "bun:sqlite";
import { mkdirSync } from "node:fs";

mkdirSync("./data", { recursive: true });

export const db = new Database("./data/national-snow.db", { create: true });
db.run("PRAGMA journal_mode = WAL");
db.run("PRAGMA foreign_keys = ON");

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

CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_visits_property ON visits(property_id);
CREATE INDEX IF NOT EXISTS idx_visits_status ON visits(status);
CREATE INDEX IF NOT EXISTS idx_properties_user ON properties(user_id);
CREATE INDEX IF NOT EXISTS idx_quotes_status ON quotes(status);
CREATE INDEX IF NOT EXISTS idx_city_watches_user ON city_watches(user_id);
`);

/** Reviews and subscribers seed independently of the main user seed. */
function seedReviews() {
  const { c } = db.query("SELECT COUNT(*) AS c FROM reviews").get() as { c: number };
  if (c > 0) return;
  const ins = db.prepare(
    "INSERT INTO reviews (name, city, rating, body, approved, created_at) VALUES (?, ?, ?, ?, 1, datetime('now', ?))"
  );
  ins.run(
    "John S.",
    "Markham",
    5,
    "They cleared our entire lot before 6 a.m. \u2014 two storms in a row. Zero downtime for our tenants.",
    "-40 days"
  );
  ins.run(
    "Priya K.",
    "Scarborough",
    5,
    "I stopped setting a 5 a.m. alarm. Driveway, walkway and steps were already done and salted.",
    "-52 days"
  );
  ins.run(
    "Dana W.",
    "Toronto",
    5,
    "Steep townhouse drive that two other companies turned down. National Snow handled it all winter.",
    "-66 days"
  );
  ins.run(
    "Marc L.",
    "Mississauga",
    5,
    "The photo after every visit is the part I did not expect. I always know it actually got done.",
    "-71 days"
  );
  ins.run(
    "Grace T.",
    "Vaughan",
    5,
    "Called during a 15 cm storm at 11 p.m. A truck was on my street inside the hour.",
    "-88 days"
  );
}

export function seedIfEmpty() {
  const userCount = db.query("SELECT COUNT(*) AS c FROM users").get() as { c: number };
  if (userCount.c > 0) return;

  const adminPass = process.env.ADMIN_PASSWORD || "snow-admin-2026";
  const adminHash = Bun.password.hashSync(adminPass);
  const demoHash = Bun.password.hashSync("demo1234");

  const insertUser = db.prepare(
    "INSERT INTO users (name, email, password_hash, role, phone) VALUES (?, ?, ?, ?, ?)"
  );
  const admin = insertUser.run("Trevor (Admin)", "admin@nationalsnowremoval.ca", adminHash, "admin", "1 (888) 707-8484");
  const demo = insertUser.run("Aamer Shaikh", "demo@example.com", demoHash, "customer", "(416) 555-0142");
  const demo2 = insertUser.run("Fab Los", "fab@example.com", demoHash, "customer", "(647) 555-0199");

  const insertProp = db.prepare(
    "INSERT INTO properties (user_id, label, address, city, property_type, notes) VALUES (?, ?, ?, ?, ?, ?)"
  );
  const p1 = insertProp.run(demo.lastInsertRowid, "Home", "42 Maplewood Dr", "Etobicoke", "residential", "Corner lot — salt the walkway to the side door too");
  const p2 = insertProp.run(demo2.lastInsertRowid, "Plaza", "1180 Lakeshore Plaza", "Mississauga", "commercial", "Clear before 6 a.m. on school days");
  insertProp.run(Number(admin.lastInsertRowid), "Depot", "9 Snowline Yard", "North York", "commercial", null);

  const insertContract = db.prepare(
    "INSERT INTO contracts (property_id, plan, season, trigger_cm, response_hrs, price_cents, status, start_date, end_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
  );
  insertContract.run(p1.lastInsertRowid, "Seasonal", "Nov–Apr", 5, 2, 44900, "active", "2026-11-01", "2027-04-30");
  insertContract.run(p2.lastInsertRowid, "Seasonal Commercial", "Nov–Apr", 3, 2, 289900, "active", "2026-11-01", "2027-04-30");

  const insertVisit = db.prepare(
    "INSERT INTO visits (property_id, crew, service, status, scheduled_for, cleared_at, photo_url, gps_note, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', ?))"
  );
  insertVisit.run(p1.lastInsertRowid, "Unit 07", "Plow + walkway + salt", "cleared", null, "2026-01-18 06:12", "/images/work-1.webp", "Arrived 05:41 · cleared 06:12", "14 cm overnight — full clear before 7 a.m.", "-25 days");
  insertVisit.run(p1.lastInsertRowid, "Unit 07", "Plow + salt", "cleared", null, "2026-01-09 05:58", "/images/driveway-after.webp", "Arrived 05:36 · cleared 05:58", null, "-34 days");
  insertVisit.run(p1.lastInsertRowid, "Unit 04", "Walkway & steps", "cleared", null, "2025-12-28 07:20", "/images/work-2.webp", "Arrived 07:02 · cleared 07:20", "Ice melt on steps", "-46 days");
  insertVisit.run(p1.lastInsertRowid, "Unit 07", "Full clear", "en_route", "2026-08-14 05:30", null, null, "On route — 4 stops away", "Storm watch: 12–15 cm expected Thu", "-1 days");
  insertVisit.run(p2.lastInsertRowid, "Unit 12", "Lot plow + salt", "cleared", null, "2026-01-17 05:40", "/images/loc-plaza.webp", "Arrived 05:02 · cleared 05:40", null, "-26 days");
  insertVisit.run(p2.lastInsertRowid, "Unit 12", "Lot plow", "scheduled", "2026-08-15 05:00", null, null, null, null, "-2 hours");

  const insertQuote = db.prepare(
    "INSERT INTO quotes (name, email, phone, address, city, property_type, service, message, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', ?))"
  );
  insertQuote.run("John S.", "johns@propertymgmt.ca", "(905) 555-0128", "200 Commerce Blvd", "Markham", "commercial", "Seasonal contract", "Two plazas, need 3cm trigger and before-6am service.", "new", "-2 days");
  insertQuote.run("Priya K.", "priya.k@gmail.com", "(416) 555-0177", "88 Birchmount Rd", "Scarborough", "residential", "Driveway + walkway", null, "contacted", "-1 days");
  insertQuote.run(null, "info@bloorwestvillage.ca", null, null, "Toronto", "commercial", "Sidewalk clearing", "BIA asking for a quote on 1.2 km of storefront sidewalk.", "new", "-6 hours");
  insertQuote.run("Dana W.", "dana.w@outlook.com", "(647) 555-0113", "15 Queens Quay W", "Toronto", "residential", "Seasonal contract", "Townhouse with steep drive — can you handle it?", "quoted", "-4 days");

  const insertAlert = db.prepare(
    "INSERT INTO alerts (title, message, severity, created_at) VALUES (?, ?, ?, datetime('now', ?))"
  );
  insertAlert.run("Snowfall watch — Thu", "12–15 cm expected Thursday overnight. All seasonal routes trigger automatically at 5 cm. Crews pre-salt Wednesday evening.", "warning", "-3 hours");
  insertAlert.run("Route update", "Etobicoke routes 4 & 7 have a new Unit 07 this week — same crew lead, same 6 a.m. target.", "info", "-2 days");
}

/** Drop expired sessions on boot so the table does not grow without bound. */
function pruneSessions() {
  db.run("DELETE FROM sessions WHERE expires_at <= datetime('now')");
}

export function seed() {
  seedIfEmpty();
  seedReviews();
  pruneSessions();
}
