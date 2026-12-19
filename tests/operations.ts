import { seasonInfo } from "../src/server/weather";
import { expect, test } from "bun:test";
import { scheduleUtc, localTime, fmtDate } from "../src/lib/dates";
import type { Hono } from "hono";
import type { Database } from "bun:sqlite";

function client(api: Hono) {
  let cookie = "";
  return async (path: string, body?: unknown, method = body === undefined ? "GET" : "POST", status = 200) => {
    const response = await api.request(path, {
      method,
      headers: { cookie, ...(body !== undefined ? { "content-type": "application/json" } : {}) },
      body: JSON.stringify(body),
    });
    const data = response.headers.get("content-type")?.includes("image/")
      ? await response.arrayBuffer()
      : await response.json();
    expect(response.status, path + " " + JSON.stringify(data).slice(0, 180)).toBe(status);
    const update = response.headers.get("set-cookie");
    if (update) cookie = update.split(";")[0];
    return data as any;
  };
}

export function testOperations(open: () => Promise<{ api: Hono; db: Database }>) {
  async function sample() {
    const { api, db } = await open();
    const admin = client(api),
      customer = client(api);
    await admin("/auth/login", { email: "admin@nationalsnowremoval.ca", password: "snow-admin-2026" });
    await customer("/auth/signup", {
      name: "Brook Test",
      email: "brook@example.com",
      password: "sample-password",
      address: "11 Sample",
      city: "Toronto",
    });
    const property = (await customer("/dashboard")).property;
    return { admin, customer, property, api, db };
  }
  test("Winter season changes at midnight in Toronto, including UTC servers", () => {
    expect(seasonInfo(new Date("2026-11-01T03:59:00Z")).inSeason).toBe(false);
    expect(seasonInfo(new Date("2026-11-01T04:00:00Z")).inSeason).toBe(true);
    expect(seasonInfo(new Date("2027-05-01T03:59:00Z")).label).toBe("Winter 2026/2027");
    expect(seasonInfo(new Date("2027-05-01T04:00:00Z")).inSeason).toBe(false);
  });
  test("Expired and upcoming service are excluded from active counts", async () => {
    const { admin, customer, property } = await sample();
    const count = async () => (await admin("/admin/overview")).stats.activeContracts;
    const baseline = await count();
    const { id } = await admin("/admin/contracts", { property_id: property.id, end_date: "2001-01-01" });
    expect((await customer("/dashboard")).contract.status).toBe("expired");
    expect(await count()).toBe(baseline);
    await admin("/admin/contracts/" + id, { start_date: "2090-01-01", end_date: null }, "PATCH");
    expect((await customer("/dashboard")).contract.status).toBe("upcoming");
    expect(await count()).toBe(baseline);
    await admin("/admin/contracts/" + id, { start_date: null }, "PATCH");
    expect(await count()).toBe(baseline + 1);
  });
  test("Renewals accept distinct terms and reject overlaps on the boundary", async () => {
    const { admin, customer, property } = await sample();
    const term = { property_id: property.id, status: "active" };
    const path = "/admin/contracts";
    await admin(path, { ...term, plan: "Old", end_date: "2000-04-30" });
    await admin(path, { ...term, plan: "Current", start_date: "2000-04-30", end_date: "2090-04-30" }, "POST", 409);
    await admin(path, { ...term, plan: "Current", start_date: "2000-05-01", end_date: "2090-04-30" });
    await admin(path, { ...term, plan: "Next", start_date: "2090-11-01", trigger_cm: 9 });
    expect((await customer("/dashboard")).contract.plan).toBe("Current");
    const run = {
      city: "Toronto",
      crew: "Truck 5",
      scheduled_for: "2090-11-04T06:30",
      depth: 6,
      property_ids: [property.id],
    };
    await admin("/admin/storm-run", run, "POST", 409);
    expect((await admin("/admin/storm-run", { ...run, depth: 10 })).scheduled).toBe(1);
  });
  test("A moved site receives alerts for the new city, plus explicitly watched areas", async () => {
    const { admin, customer, property } = await sample();
    await admin("/admin/alerts", { title: "Toronto alert", city: "Toronto", message: "Test" });
    expect((await customer("/dashboard")).alerts[0].title).toBe("Toronto alert");
    await admin("/admin/properties/" + property.id, { ...property, city: "Ajax", notes: "private" }, "PATCH");
    expect((await customer("/dashboard")).alerts.some((a: any) => a.title === "Toronto alert")).toBe(false);
    await customer("/map/watch", { city: "Toronto" });
    expect((await customer("/dashboard")).alerts[0].title).toBe("Toronto alert");
    await customer("/map/watch", { city: "Toronto" }, "DELETE");
    expect((await customer("/dashboard")).watches).toHaveLength(0);
  });
  test("Duplicate visits, outdated status changes and blank requests are rejected", async () => {
    const { admin, customer, property } = await sample();
    const job = { property_id: property.id, service: "Salt", scheduled_for: "2027-02-01T07:00", crew: "Team A" };
    await customer("/dashboard/service-request", { service: "  ", property_id: property.id }, "POST", 400);
    const a = await admin("/admin/jobs", job);
    await admin("/admin/jobs", { ...job, service: " salt " }, "POST", 409);
    const b = await admin("/admin/jobs", { ...job, scheduled_for: "2027-02-01T09:00" });
    await admin("/admin/jobs/" + b.id, { scheduled_for: job.scheduled_for }, "PATCH", 409);
    await admin("/admin/jobs/" + a.id, { status: "cleared", expected_status: "scheduled" }, "PATCH");
    await admin("/admin/jobs/" + a.id, { status: "en_route", expected_status: "scheduled" }, "PATCH", 409);
    expect((await customer("/dashboard")).visits).toHaveLength(2);
  });
  test("Editing notes keeps quote stage and overly long announcements are refused", async () => {
    const { admin, customer } = await sample();
    const { id } = await customer("/quotes", {
      name: "Brook Test",
      email: "brook@example.com",
      property_type: "residential",
      service: "Seasonal contract",
    });
    await admin("/admin/quotes/" + id, { status: "quoted" }, "PATCH");
    await admin("/admin/quotes/" + id, { admin_notes: "internal" }, "PATCH");
    expect((await customer("/dashboard")).quotes[0].status).toBe("quoted");
    await admin("/admin/alerts", { title: "Test", message: "a".repeat(601) }, "POST", 400);
    await admin("/admin/alerts", { title: "Test", message: "A", email: "false" }, "POST", 400);
  });
  test("Account setup survives a forgot request. Redeeming either invalidates both.", async () => {
    const { admin, api } = await sample();
    const guest = client(api);
    const email = "link-check@example.com";
    const { setupUrl } = await admin("/admin/customers", { name: "Dana Test", email });
    const token = new URL(setupUrl).searchParams.get("token");
    await guest("/auth/forgot", { email });
    const pending = (await admin("/admin/overview")).pendingResets[0];
    const reset = new URL(pending.url).searchParams.get("token");
    expect((await guest("/auth/reset/" + reset)).valid).toBe(true);
    await guest("/auth/reset", { token, password: "new-password-01" });
    expect((await guest("/auth/reset/" + reset)).valid).toBe(false);
  });
  test("Toronto clock handles standard time, daylight time, gaps and contract dates", () => {
    expect(scheduleUtc("2026-12-15T07:30")).toBe("2026-12-15 12:30:00");
    expect(localTime("2026-07-15 10:30:00")).toBe("2026-07-15T06:30");
    expect(scheduleUtc("2026-03-08T02:30")).toBeNull();
    expect(scheduleUtc("2026-11-01T01:30")).toBeNull();
    expect(fmtDate("2026-11-01")).toContain("Nov 1");
  });
  test("Quote, contract, dispatch, private photo, alerts, subscription and account recovery", async () => {
    const { api, db } = await open();
    const admin = client(api),
      a = client(api),
      b = client(api),
      guest = client(api);
    await guest("/admin/jobs", undefined, "GET", 401);
    await admin("/auth/login", { email: "admin@nationalsnowremoval.ca", password: "snow-admin-2026" });
    const email = "owner-test@example.com";
    const password = "winter-test-only";
    const quote = {
      name: "Owner test",
      email,
      address: "1 Snow Way",
      city: "Toronto",
      service: "Commercial lot",
      property_type: "commercial",
    };
    const anon = await guest("/quotes", quote);
    expect((await guest("/quotes", quote)).id).toBe(anon.id);
    expect((await guest("/quotes", { ...quote, address: "2 Snow Way" })).id).not.toBe(anon.id);
    const { user } = await a("/auth/signup", { ...quote, password });
    await b("/auth/login", { email: "demo@example.com", password: "demo1234" });
    await a("/admin/quotes", undefined, "GET", 403);
    expect((await a("/dashboard")).quotes).toHaveLength(0);
    const mine = await a("/quotes", quote);
    await admin(
      "/admin/quotes/" + mine.id,
      { status: "quoted", price_cents: 15678, admin_notes: "office only" },
      "PATCH",
    );
    const dash = await a("/dashboard");
    expect(dash.quotes[0].price_cents).toBe(15678);
    expect(JSON.stringify(dash)).not.toContain("office only");
    const { id: site } = await admin("/admin/properties", {
      user_id: user.id,
      label: "Shop",
      address: "32 Second",
      city: "Vaughan",
      notes: "staff only",
    });
    const url = "/dashboard?property_id=" + site;
    expect((await a(url)).properties).toHaveLength(2);
    expect(JSON.stringify(await a(url))).not.toContain("staff only");
    await b(url, undefined, "GET", 404);
    const contract = { property_id: site, plan: "Parking", status: "active", price_cents: 45200 };
    const first = await admin("/admin/contracts", contract);
    await admin("/admin/contracts", contract, "POST", 409);
    const next = await admin("/admin/contracts", { ...contract, status: "pending" });
    await admin("/admin/contracts/" + next.id, { status: "active" }, "PATCH", 409);
    await admin(
      "/admin/contracts/" + first.id,
      { start_date: "2027-01-02", end_date: "2026-02-02" },
      "PATCH",
      400,
    );
    await admin("/admin/contracts/" + first.id, { price_cents: null }, "PATCH");
    expect((await a(url)).contract.price_cents).toBeNull();
    expect((await a(url)).contract.id).toBe(first.id);
    const run = {
      city: "Vaughan",
      crew: "Truck 42",
      scheduled_for: "2027-01-22T04:15",
      depth: 5,
      property_ids: [site, site],
    };
    await admin("/admin/storm-run", { ...run, depth: 3 }, "POST", 409);
    await admin("/admin/storm-run", { ...run, property_ids: [site, 99999] }, "POST", 409);
    await admin("/admin/contracts/" + first.id, { status: "paused" }, "PATCH");
    await admin("/admin/storm-run", run, "POST", 409);
    await admin("/admin/contracts/" + first.id, { status: "active", end_date: "2026-12-31" }, "PATCH");
    await admin("/admin/storm-run", run, "POST", 409);
    await admin("/admin/contracts/" + first.id, { end_date: null }, "PATCH");
    expect((await a(url)).visits).toHaveLength(0);
    expect((await admin("/admin/storm-run", run)).scheduled).toBe(1);
    await admin("/admin/storm-run", run, "POST", 409);
    const request = { property_id: site, service: "Snow", notes: "Back entrance" };
    await b("/dashboard/service-request", request, "POST", 404);
    await a("/dashboard/service-request", request);
    await a("/dashboard/service-request", request, "POST", 409);
    const job = (await a(url)).visits.find((j: any) => j.status === "requested");
    const path = "/admin/jobs/" + job.id;
    await admin(path, { status: "scheduled", scheduled_for: "2026-12-15T07:30", crew: "Team 5" }, "PATCH");
    expect((await a(url)).visits[0].scheduled_for).toBe("2026-12-15 12:30:00");
    await admin(path, { status: "en_route" }, "PATCH");
    await admin(path, { status: "cleared", photo: "abc" }, "PATCH", 400);
    const photo = Buffer.from(
      await Bun.file(new URL("../public/images/hero-worker.jpg", import.meta.url)).arrayBuffer(),
    ).toString("base64");
    await admin(path, { status: "cleared", photo, gps_note: null }, "PATCH");
    const visit = (await a(url)).visits.find((j: any) => j.id === job.id);
    expect(visit.gps_note).toBeNull();
    expect(visit.cleared_at).toBeTruthy();
    const link = visit.photo_url.slice(4);
    expect((await a(link)).byteLength).toBeGreaterThan(100);
    await guest(link, undefined, "GET", 401);
    await b(link, undefined, "GET", 404);
    await admin(path, { status: "cancelled" }, "PATCH");
    expect((await a(url)).visits.find((j: any) => j.id === job.id).cleared_at).toBeNull();
    await a(link, undefined, "GET", 404);
    await admin("/admin/alerts", { title: "Test city", message: "Ready", city: "Vaughan" });
    expect((await a(url)).alerts[0].title).toBe("Test city");
    expect((await b("/dashboard")).alerts[0].title).not.toBe("Test city");
    await b("/map/watch", { city: "Vaughan" });
    expect((await b("/dashboard")).alerts[0].title).toBe("Test city");
    await guest("/site/subscribe", { email });
    await guest("/site/subscribe", { email });
    expect((await admin("/admin/subscribers")).subscribers).toHaveLength(1);
    const row = db.query("SELECT unsubscribe_token token FROM subscribers").get();
    await guest("/site/unsubscribe", row);
    expect((await admin("/admin/subscribers")).subscribers).toHaveLength(0);
    const newLead = { ...quote, email: "convert@example.com" };
    const { id } = await guest("/quotes", newLead);
    const added = await admin("/admin/customers", { ...newLead, quote_id: id });
    const token = new URL(added.setupUrl).searchParams.get("token");
    await guest("/auth/reset", { token, password });
    expect((await guest("/dashboard")).quotes[0].status).toBe("won");
    await guest("/auth/reset", { token, password }, "POST", 410);
    await guest("/auth/forgot", { email: "admin@nationalsnowremoval.ca" });
    expect((await admin("/admin/overview")).pendingResets).toHaveLength(0);
    await guest("/auth/forgot", { email });
    const pending = (await admin("/admin/overview")).pendingResets;
    const t = new URL(pending[0].url).searchParams.get("token");
    await client(api)("/auth/reset", { token: t, password });
    await a("/dashboard", undefined, "GET", 401);
  });
}
