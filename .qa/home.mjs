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
  for (let i = 0; i < 6; i++) {
    if (i < 2) {
      await page
        .locator("#hero")
        .evaluate(
          (el, pc) =>
            window.scrollTo({ top: el.offsetTop + (el.offsetHeight - innerHeight) * pc, behavior: "instant" }),
          i === 0 ? 0.07 : 0.9,
        );
    } else {
      await clips.nth(i).evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    }
    await page.waitForFunction((i) => {
      const v = document.querySelectorAll("video")[i];
      return !v.paused && v.currentTime > 0.15 && v.videoWidth > 0;
    }, i);
    if (i === 0) {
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
