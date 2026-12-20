import assert from "node:assert/strict";

// Pan the actual sticky map by scrolling the document, as a visitor would.
export async function showPlace(pin) {
  await pin.evaluate((el) => {
    const section = el.closest("#coverage");
    const plate = el.parentElement.parentElement;
    const travel = plate.offsetWidth - innerWidth;
    const centre = el.parentElement.offsetLeft - innerWidth / 2;
    const fraction = travel > 0 ? Math.min(1, Math.max(0, centre / travel)) : 0;
    window.scrollTo({
      top: section.offsetTop + (section.offsetHeight - innerHeight) * (0.02 + fraction * 0.96),
      behavior: "instant",
    });
  });
  await pin.click({ timeout: 7000 });
}

export async function checkFilms(page) {
  const clips = page.locator("video");
  const sources = await clips.evaluateAll((items) => items.map((video) => video.getAttribute("src")));
  assert.equal(new Set(sources).size, 6);
  await page
    .locator("#coverage img")
    .first()
    .evaluate((img) => img.decode());
  assert.ok(await page.locator("#coverage h1").evaluate((el) => el.getBoundingClientRect().top < innerHeight));
  const button = (name) => page.getByRole("button", { name, exact: true });
  const picker = page.getByRole("combobox", { name: "Choose your city" });
  assert.equal(await picker.locator("option").count(), 14);
  await picker.focus();
  await picker.selectOption("Brampton");
  await page.getByRole("dialog", { name: "Brampton service map" }).waitFor();
  await page.getByLabel("Close city map").click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  assert.ok(await picker.evaluate((el) => el === document.activeElement));
  await button("Scroll to explore").focus();
  await page.keyboard.press("Enter");
  const current = page.locator(".tour-card:not([inert])");
  const expectStop = async (name) => {
    await current.getByRole("heading", { name, exact: true }).waitFor();
    await page.waitForFunction(() => {
      const card = document.querySelector(".tour-card:not([inert])");
      return card && Number(getComputedStyle(card).opacity) > 0.98;
    });
  };
  await expectStop("Retail Plazas");
  await button("Next stop").click();
  await expectStop("Homes & Driveways");
  await button("Previous stop").click();
  await expectStop("Retail Plazas");
  await button("Map introduction").click();
  await page.waitForFunction(() => scrollY < 2 && !document.querySelector(".map-intro").inert);
  await page.getByRole("link", { name: "Watch our crew", exact: true }).click();
  await page.waitForFunction(() => Math.abs(document.querySelector("#hero").getBoundingClientRect().top) < 2);
  console.log("City picker and keyboard focus, next / previous stop and film shortcut OK");
  for (let i = 0; i < 6; i++) {
    if (i === 1) {
      await button("Snowplow").click();
    } else if (i === 0) {
      await page
        .locator("#hero")
        .evaluate(
          (el, pc) =>
            window.scrollTo({ top: el.offsetTop + (el.offsetHeight - innerHeight) * pc, behavior: "instant" }),
          0.07,
        );
    } else {
      await clips.nth(i).evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    }
    await page.waitForFunction((i) => {
      const v = document.querySelectorAll("video")[i];
      return !v.paused && v.currentTime > 0.15 && v.videoWidth > 0;
    }, i);
    if (i === 0) {
      await button("Pause videos and snow").click();
      await page.waitForFunction(() => document.querySelector("video").paused);
      assert.equal(
        await page
          .locator(".snowflake")
          .first()
          .evaluate((el) => getComputedStyle(el).animationPlayState),
        "paused",
      );
      await button("Play videos and snow").click();
      await page.waitForFunction(() => !document.querySelector("video").paused);
      await page.locator("#hero").getByRole("button", { name: "Get a Free Quote" }).click();
      await page.getByLabel("Get a free snow removal quote").waitFor();
      await page.keyboard.press("Escape");
      await page.getByLabel("Get a free snow removal quote").waitFor({ state: "hidden" });
    }
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForFunction(() => Array.from(document.querySelectorAll("video")).every((v) => v.paused));
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await page.waitForFunction(() => Array.from(document.querySelectorAll("video")).every((v) => v.paused));
  console.log("Map opening, six inline videos, hero quote, offscreen and reduced motion playback OK");
}

export async function checkCredentials(page) {
  const section = page.locator("#credentials");
  await section.scrollIntoViewIfNeeded();
  const marks = await section.locator("a img").evaluateAll(async (imgs) => {
    await Promise.all(imgs.map((img) => img.decode()));
    return imgs.map((img) => {
      const { width, height, top } = img.getBoundingClientRect();
      const cell = img.closest("li").getBoundingClientRect();
      return {
        name: img.alt,
        host: img.closest("a").hostname,
        center: top + height / 2 - cell.top,
        ratio: (width / height) * (img.naturalHeight / img.naturalWidth),
        fits: width > 0 && height > 0 && width <= cell.width,
      };
    });
  });
  assert.deepEqual(marks.map((m) => m.host), ["www.bbb.org", "landscapeontario.com", "www.sima.org", "www.wsib.ca"]);
  for (const m of marks) {
    assert.ok(m.name && m.fits && Math.abs(m.ratio - 1) < 0.02, "Bad credential size: " + m.name);
    assert.ok(Math.abs(m.center - marks[0].center) < 1, "Unaligned credential: " + m.name);
  }
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
}
