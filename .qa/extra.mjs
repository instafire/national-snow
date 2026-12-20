import { showPlace } from "./home.mjs";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const click = (p, name) => p.getByRole("button", { name, exact: true }).first().click();
const nav = (p, name) => p.locator("nav").getByRole("button", { name }).first().click();
const width = async (p) =>
  assert.ok(
    await p.evaluate(() => document.body.scrollWidth <= innerWidth),
    "Overflow on " + new URL(p.url()).pathname,
  );
const role = (p, name) => p.getByRole("button", { name, exact: true }).first();
const type = (p, label, value) => p.getByLabel(label, { exact: true }).fill(value);
const dialog = (p) => p.getByRole("dialog").last();
const assertCityCoverage = async (scene) => {
  const covered = await scene.getByRole("img").evaluate((img) => {
    const { left, top, right, bottom, width, height } = img.getBoundingClientRect();
    return (
      left <= 0.5 && top <= 0.5 && right >= innerWidth - 0.5 && bottom >= innerHeight - 0.5 &&
      Math.abs(width / height - img.naturalWidth / img.naturalHeight) < 0.002
    );
  });
  assert.ok(covered, "City artwork should fill the viewport without stretching");
};
const goto = async (p, path) => {
  await p.goto(path, { waitUntil: "domcontentloaded" });
  await p.locator("main").first().waitFor();
};
const issues = [];
let scans = 0;
async function scan(p, label) {
  await p.waitForTimeout(750);
  await width(p);
  if (!(await p.evaluate(() => !!window.axe))) await p.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
  const found = await p.evaluate(async () => {
    const report = await window.axe.run({
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
    });
    return report.violations.map((v) => [
      v.id,
      v.nodes.length,
      v.nodes[0].html.slice(0, 170),
      v.nodes[0].failureSummary.slice(0, 145),
    ]);
  });
  scans++;
  if (found.length) {
    issues.push([label, found]);
    console.log("Accessibility", label, found);
  }
}
export async function extended(browser, baseURL, admin) {
  const context = await browser.newContext({
    baseURL,
    reducedMotion: "reduce",
    viewport: { width: 1280, height: 860 },
  });
  const p = await context.newPage();
  const errors = [];
  function monitor(page) {
    page.setDefaultTimeout(7000);
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("response", (r) => {
      if (r.status() >= 400) errors.push([r.status(), new URL(r.url()).pathname]);
    });
  }
  monitor(p);
  const email = "signup" + Date.now() + "@example.com";
  const customer = "Test North";
  try {
    await admin.setViewportSize({ width: 1280, height: 900 });
    await goto(p, "/");
    await scan(p, "home");
    await click(p, "Open menu");
    await scan(p, "menu");
    await p.keyboard.press("Escape");
    await dialog(p).waitFor({ state: "hidden" });
    // Simulate a dropped connection, then retry with the same contact details.
    await click(p, "Get a Free Quote");
    await click(p, "Continue");
    await type(p, "Full name", "Retry customer");
    await type(p, "Email", "retry@example.com");
    await p.route("**/api/quotes", (r) => r.abort(), { times: 1 });
    await click(p, "Send my request");
    await dialog(p).getByRole("alert").waitFor();
    assert.equal(await p.getByLabel("Email", { exact: true }).inputValue(), "retry@example.com");
    await click(p, "Send my request");
    await click(p, "Done");
    await dialog(p).waitFor({ state: "hidden" });
    console.log("Interrupted quote and successful retry OK");
    for (const link of await p.locator("a[href^='#']").all()) {
      const hash = await link.getAttribute("href");
      assert.equal(await p.locator(hash).count(), 1, hash);
    }
    const sections = p.locator("#services button");
    assert.equal(await sections.count(), 6);
    const services = new Set();
    for (const s of await sections.all()) {
      await s.click();
      await click(p, "Continue");
      const chosen = await p.getByLabel("Service requested").inputValue();
      assert.ok(chosen);
      services.add(chosen);
      await p.keyboard.press("Escape");
      await dialog(p).waitFor({ state: "hidden" });
    }
    assert.equal(services.size, 6);
    assert.equal(await p.locator("#crew blockquote").count(), 3);
    assert.equal(await p.locator("#faq h3").count(), 4);
    await goto(p, "/?quote=1");
    await p.getByLabel("Get a free snow removal quote").waitFor();
    await p.keyboard.press("Escape");
    await dialog(p).waitFor({ state: "hidden" });
    console.log("Navigation, all six service prefills, customer quote link, reviews and FAQ OK");
    const cities = p.locator('#coverage button[data-kind="city"]');
    assert.equal(await cities.count(), 13);
    for (const city of await cities.all()) {
      const name = await city.getAttribute("aria-label");
      await showPlace(city);
      const scene = p.getByRole("dialog", { name: name + " service map", exact: true });
      await scene.waitFor();
      await scene.locator("img").evaluateAll((imgs) => Promise.all(imgs.map((i) => i.decode())));
      await assertCityCoverage(scene);
      if (name === "Toronto") {
        await scan(p, "service map");
        const viewport = scene.locator(".city-viewport");
        const start = await viewport.evaluate((el) => el.scrollLeft);
        await scene.getByRole("button", { name: "Pan right" }).click();
        assert.ok(await viewport.evaluate((el) => el.scrollLeft) > start);
        await p.keyboard.press("ArrowLeft");
        assert.ok(await viewport.evaluate((el) => el.scrollLeft) < start + 1);
        for (const [width, height] of [
          [320, 568],
          [667, 375],
          [768, 1024],
          [1280, 860],
        ]) {
          await p.setViewportSize({ width, height });
          await p.waitForTimeout(400);
          await assertCityCoverage(scene);
          for (const pin of await scene.locator("button.group").all()) {
            await pin.evaluate((el) => el.scrollIntoView({ block: "center", inline: "center", behavior: "instant" }));
            await pin.click({ trial: true, timeout: 2500 });
          }
        }
        await scene.locator("button.group").first().click();
        await click(p, "Get a quote for this");
        await scan(p, "quote options");
        await click(p, "Continue");
        assert.equal(await p.getByLabel("City", { exact: true }).inputValue(), name);
        await scan(p, "quote details");
        await p.keyboard.press("Escape");
        await p.getByLabel("Get a free snow removal quote").waitFor({ state: "hidden" });
      }
      await click(p, "Close city map");
      await scene.waitFor({ state: "hidden" });
    }
    console.log("13 full-screen city maps, panning, service markers and quote popup OK");
    await type(p, "Email address for storm alerts", email);
    await click(p, "Get storm alerts");
    await click(p, "Add another email");
    await nav(admin, "Subscribers");
    await type(admin, "Search emails", email);
    const [download] = await Promise.all([
      admin.waitForEvent("download", { timeout: 10000 }),
      admin.getByRole("button", { name: /Export 1 email/ }).click(),
    ]);
    assert.ok((await readFile(await download.path(), "utf8")).includes(email));
    admin.once("dialog", (d) => d.accept());
    await click(admin, "Remove " + email);
    await admin.getByText("No matching subscribers.").waitFor();
    await p.setViewportSize({ width: 320, height: 740 });
    for (const path of [
      "/privacy",
      "/unsubscribe",
      "/forgot-password",
      "/reset-password",
      "/missing",
      "/login",
      "/signup",
    ]) {
      await goto(p, path);
      await scan(p, path);
    }
    await p.getByPlaceholder("Full name").fill(customer);
    await p.getByPlaceholder("you@example.com").fill(email);
    await p.getByPlaceholder("Service address (optional)").fill("12 Sample Street");
    await p.getByPlaceholder("City").fill("Toronto");
    await p.getByPlaceholder("Password (10+ characters)").fill("snow-test-only");
    await click(p, "Create account");
    await role(p, "Request a service visit").waitFor();
    await scan(p, "new customer");
    console.log("Subscriber list, CSV, removal, account pages and mobile registration OK");
    await nav(admin, "Customers");
    await type(admin, "Search customers or addresses", email);
    await admin.getByText(customer, { exact: true }).first().click();
    const panel = admin.locator("#customer-details");
    await panel.getByText("Edit contact").click();
    await type(panel, "Phone", "4165550199");
    await click(panel, "Save contact");
    await panel
      .getByText(/4165550199/)
      .first()
      .waitFor();
    await panel.getByText("Edit property").click();
    await type(panel, "City", "Ajax");
    await type(panel, "Crew notes", "Private test note");
    await click(panel, "Save property");
    await panel
      .getByText(/12 Sample Street, Ajax/)
      .first()
      .waitFor();
    await click(panel, "Add a property for Test");
    await panel.getByPlaceholder("1180 Lakeshore Plaza").fill("17 Other Street");
    await panel.getByPlaceholder("Mississauga").fill("Toronto");
    await click(panel, "Add property");
    await panel
      .getByText(/17 Other Street, Toronto/)
      .first()
      .waitFor();
    await scan(admin, "customer records");
    await click(p, "Refresh updates");
    await p.locator("select option").filter({ hasText: "17 Other Street" }).waitFor({ state: "attached" });
    await p.getByLabel("Service property").selectOption({ index: 1 });
    await p.locator("main p").filter({ hasText: "17 Other Street" }).first().waitFor();
    assert.ok(!(await p.locator("main").innerText()).includes("Private test note"));
    await nav(admin, "Alerts");
    await admin.getByLabel("Audience").selectOption("Ajax");
    await type(admin, "Title", "Road check");
    await type(admin, "Message", "Testing Ajax routes");
    await click(admin, "Send alert");
    await admin.getByText("Testing Ajax routes").waitFor();
    await nav(p, "Alerts");
    await p.getByText("Testing Ajax routes").waitFor();
    admin.once("dialog", (d) => d.accept());
    await click(admin, "Delete alert Road check");
    await admin.getByText("Testing Ajax routes").waitFor({ state: "hidden" });
    await click(p, "Refresh updates");
    await p.getByText("Testing Ajax routes").waitFor({ state: "hidden" });
    console.log("Contact, property edits, multi-site account and regional alerts OK");
    const second = await context.newPage();
    monitor(second);
    await goto(second, "/dashboard");
    await second.getByText("Refresh updates").waitFor();
    await click(p, "Sign out");
    await p.waitForURL(baseURL + "/");
    await second.waitForURL("**/login");
    assert.ok(!(await second.locator("body").innerText()).includes("Sample Street"));
    await second.close();
    await goto(p, "/forgot-password");
    await p.getByPlaceholder("you@example.com").fill(email);
    await click(p, "Request a reset link");
    await p.getByText("Try a different email").waitFor();
    await nav(admin, "Overview");
    await click(admin, "Get link");
    const url = await admin.locator("#handoff-url").inputValue();
    await click(admin, "Dismiss link");
    await goto(p, url);
    const fields = p.locator("input[type=password]");
    await fields.first().fill("new-snow-test");
    await fields.last().fill("different-password");
    await click(p, "Save and sign in");
    await p.getByRole("alert").waitFor();
    await fields.last().fill("new-snow-test");
    await click(p, "Save and sign in");
    await p.waitForURL("**/dashboard");
    await goto(p, url);
    await p.getByText(/already been used/).waitFor();
    await goto(p, "/dashboard");
    for (const t of ["Overview", "Track my visit", "Visits & photo proof", "My contract", "Alerts"]) {
      await nav(p, t);
      await scan(p, "customer " + t);
    }
    await admin.setViewportSize({ width: 375, height: 812 });
    for (const t of ["Overview", "Quotes inbox", "Customers", "Dispatch & jobs", "Alerts", "Subscribers"]) {
      await nav(admin, t);
      await scan(admin, "office " + t);
    }
    await click(admin, "Sign out");
    await admin.waitForURL(baseURL + "/");
    await goto(admin, "/admin");
    await admin.waitForURL("**/login");
    console.log("Session changes, reset, mismatched passwords and single-use links OK");
    assert.deepEqual(errors, []);
    assert.deepEqual(issues, []);
    console.log(scans + " accessibility scans passed");
  } catch (e) {
    await p.screenshot({ path: ".qa/extra-visitor.jpg" });
    await admin.screenshot({ path: ".qa/extra-owner.jpg" });
    throw e;
  } finally {
    await context.close();
  }
}
