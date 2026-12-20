import { showPlace, checkFilms, checkCredentials } from "./home.mjs";
import { extended } from "./extra.mjs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { join, delimiter } from "node:path";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:net";

// Only the ephemeral app below receives fixture data. Never point this at an existing site.
const portProbe = createServer();
portProbe.listen(0, "127.0.0.1");
await once(portProbe, "listening");
const port = portProbe.address().port;
portProbe.close();
const baseURL = "http://127.0.0.1:" + port;
const password = randomUUID();
const emailAdmin = "office@example.com";
const binary =
  process.env.PATH.split(delimiter)
    .flatMap((dir) => [join(dir, "bun.exe"), join(dir, "node_modules/bun/bin/bun.exe")])
    .find(existsSync) || "bun";
const server = spawn(binary, ["server.ts"], {
  env: {
    ...process.env,
    PORT: String(port),
    HOST: "127.0.0.1",
    NODE_ENV: "production",
    NATIONAL_SNOW_DB_PATH: ":memory:",
    ADMIN_PASSWORD: password,
    ADMIN_EMAIL: emailAdmin,
    SMTP_URL: "",
    PUBLIC_URL: "",
    ENABLE_ESTIMATES: "false",
  },
  stdio: "inherit",
  windowsHide: true,
});
process.on("exit", () => server.kill());
for (let i = 0; i < 80; i++) {
  if (server.exitCode != null) throw Error("Test server exited");
  try {
    if ((await fetch(baseURL + "/api/health")).ok) break;
  } catch {}
  await new Promise((resolve) => setTimeout(resolve, 125));
}
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || "chrome", headless: true });
const c = await browser.newContext({
  baseURL,
  viewport: { width: 1440, height: 900 },
  timezoneId: "America/Vancouver",
});
const a = await browser.newContext({ baseURL, viewport: { width: 1280, height: 850 } });
const page = await c.newPage(),
  admin = await a.newPage();
const errs = [];
for (const p of [page, admin]) {
  p.setDefaultTimeout(9000);
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("console", (m) => {
    if (["warning", "error"].includes(m.type())) errs.push(m.text().slice(0, 240));
  });
  p.on("response", (r) => {
    if (r.status() >= 400) errs.push([r.status(), r.url()]);
  });
}
const shot = async (p, n) => {
  await p.waitForTimeout(450);
  await p.screenshot({ path: ".qa/" + n + ".jpg", quality: 86 });
  const delta = await p.evaluate(() => document.body.scrollWidth - innerWidth);
  assert.ok(delta <= 0, "Horizontal overflow on " + n);
};
const btn = (p, name) => p.getByRole("button", { name, exact: true });
const click = async (p, n) => await btn(p, n).first().click();
const nav = (p, name) => p.locator("nav").getByRole("button", { name }).first().click();
const addr = Date.now() + " QA Lane";
const email = "qa" + Date.now() + "@example.com";
const field = (p, n, v) => p.getByLabel(n, { exact: true }).fill(v);
const local = async (p, route) => {
  await p.goto(route, { waitUntil: "domcontentloaded" });
  await p.locator("main").first().waitFor();
};
try {
  await local(page, "/");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await checkFilms(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await click(page, "Open menu");
  await page.getByRole("link", { name: "Coverage Map" }).click();
  await page.getByRole("dialog", { name: "Main menu" }).waitFor({ state: "hidden" });
  const toronto = btn(page, "Toronto");
  await showPlace(toronto);
  await btn(page, "Request service").waitFor({ timeout: 12000 });
  await page.waitForTimeout(1200);
  await shot(page, "city");
  assert.ok(await page.getByLabel("Close city map").evaluate((el) => el === document.activeElement));
  await click(page, "Request service");
  await shot(page, "quote1");
  await click(page, "Continue");
  await shot(page, "quote2");
  assert.equal(await page.getByLabel("City", { exact: true }).inputValue(), "Toronto");
  await field(page, "Full name", "Office Test");
  await field(page, "Email", email);
  await field(page, "Street address", addr);
  await click(page, "Send my request");
  await page.getByText("Quote request received.").waitFor();
  await click(page, "Done");
  await page.waitForTimeout(500);
  assert.notEqual(await page.evaluate(() => document.body.style.overflow), "hidden");
  assert.ok(await toronto.evaluate((el) => el === document.activeElement));
  console.log("Video, map, quote and keyboard focus OK");
  await local(admin, "/login");
  await admin.getByPlaceholder("you@example.com").fill(emailAdmin);
  await admin.getByPlaceholder("Password", { exact: true }).fill(password);
  await click(admin, "Sign in");
  await nav(admin, "Quotes inbox");
  await admin.getByLabel("Search name, number, address or service").fill(email);
  await admin.getByText("office notes", { exact: false }).first().click();
  await field(admin, "Private notes", "Test note");
  await field(admin, "Quoted price ($ CAD)", "770.45");
  await click(admin, "Save quote");
  await admin.getByText(/770.45 CAD/).waitFor();
  await click(admin, "Set up customer");
  await click(admin, "Create customer");
  const url = await admin.locator("#handoff-url").inputValue();
  await admin.getByText("Draw up a contract").first().waitFor();
  await click(admin, "Dismiss link");
  await click(admin, "Draw up a contract");
  await admin.locator("form select:visible").first().selectOption({ index: 1 });
  await click(admin, "Create contract");
  await btn(admin, "Save contract").waitFor();
  console.log("Admin quote conversion and contract OK");
  await local(page, url);
  const passwords = page.locator("input[type=password]");
  await passwords.nth(0).fill("demo-testing-123");
  await passwords.nth(1).fill("demo-testing-123");
  await page.locator("button[type=submit]").first().click();
  await btn(page, "Request a service visit").waitFor();
  await shot(page, "dashmobile");
  await click(page, "Request a service visit");
  await page.getByLabel("Instructions for dispatch").fill("Side door");
  await click(page, "Send visit request");
  await page.getByText("Visit requested.", { exact: false }).waitFor();
  console.log("Customer setup, portal and request OK");
  await admin.reload();
  await nav(admin, "Dispatch & jobs");
  await admin.getByLabel("Search crews, sites or customers").fill(addr);
  await admin.getByText("Schedule or edit visit").first().click();
  await admin.locator("input[name=crew]").first().fill("Unit 28");
  await admin.locator("input[name=scheduled_for]").first().fill("2026-12-30T06:30");
  await click(admin, "Save visit");
  await admin
    .getByText(/· Unit 28/)
    .first()
    .waitFor();
  await shot(admin, "jobs");
  await admin
    .getByRole("button", { name: /en route/i })
    .first()
    .click();
  await admin.waitForTimeout(450);
  await admin
    .getByRole("button", { name: /^cleared$/i })
    .first()
    .click();
  await admin.locator("input[type=file]").setInputFiles("public/images/hero-worker.jpg");
  await click(admin, "Mark cleared");
  await admin.getByText("Visit closed out").waitFor();
  await click(page, "Refresh updates");
  await nav(page, "Visits & photo");
  await page.getByAltText("Open full visit photo").waitFor();
  await shot(page, "proofmobile");
  assert.ok(await page.getByAltText("Open full visit photo").evaluate((el) => el.naturalWidth > 0));
  console.log("Visit assignment, closeout and photo retrieval OK");
  await admin.getByText("Schedule a storm route").click();
  const route = admin.locator("details").filter({ hasText: "Schedule a storm route" }).first();
  await route.locator("select").first().selectOption("Toronto");
  await route.getByLabel("Observed snow (cm)").fill("9");
  await route.getByLabel("Route start (Toronto)").fill("2027-01-24T04:15");
  await route.getByLabel("Assigned crew").fill("Truck 29");
  admin.once("dialog", (dialog) => dialog.accept());
  await route.getByRole("button", { name: /Schedule 1 visit/ }).click();
  await admin
    .getByText(/· Truck 29/)
    .first()
    .waitFor();
  const download = admin.waitForEvent("download", { timeout: 5000 });
  await admin
    .getByRole("button", { name: /Export 1 visit/ })
    .first()
    .click();
  const csv = await download;
  assert.equal(csv.suggestedFilename(), "dispatch.csv");
  assert.ok((await import("node:fs")).readFileSync(await csv.path(), "utf8").includes(addr));
  console.log("Storm scheduling and dispatch CSV OK");
  await admin.setViewportSize({ width: 375, height: 812 });
  for (const t of ["Overview", "Quotes inbox", "Customers", "Dispatch & jobs", "Alerts", "Subscribers"]) {
    await nav(admin, t);
    await shot(admin, "adm" + t.split(" ")[0]);
  }
  await page.setViewportSize({ width: 1366, height: 850 });
  await nav(page, "Overview");
  await shot(page, "portal");
  await local(page, "/");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.locator(".snowflake").first().waitFor({ state: "attached" });
  await page.waitForFunction(
    () => getComputedStyle(document.querySelector(".snowflake")).animationName === "none",
  );
  await page.locator("#hero").evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
  await page.waitForTimeout(500);
  assert.ok(await page.locator("video").evaluateAll((videos) => videos.every((v) => v.paused)));
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  for (const w of [320, 360, 390, 768, 1024, 1100, 1280, 1920]) {
    await page.setViewportSize({ width: w, height: w < 1200 ? 800 : 950 });
    await shot(page, "width" + w);
    await checkCredentials(page);
  }
  console.log("Layout and four credential logos at eight widths OK");
  await extended(browser, baseURL, admin);
} catch (e) {
  console.log(e.stack.slice(0, 1250));
  process.exitCode = 1;
  await shot(page, "pfail");
  await shot(admin, "afail");
} finally {
  await browser.close();
  server.kill();
  assert.deepEqual(errs, []);
}
