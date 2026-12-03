import { describe, expect, test } from "bun:test";
import { next24Snowfall } from "../src/server/weather";

/** 48 hourly timestamps from 2026-12-03T00:00 (America/Toronto), 1h apart. */
function hourlyTimes(): string[] {
  const out: string[] = [];
  for (let i = 0; i < 48; i++) {
    const day = 3 + Math.floor(i / 24);
    const hour = String(i % 24).padStart(2, "0");
    out.push(`2026-12-${String(day).padStart(2, "0")}T${hour}:00`);
  }
  return out;
}

describe("next24Snowfall", () => {
  test("counts the next 24 hours from now, not today's calendar day", () => {
    const times = hourlyTimes();
    // No snow until 18:00, then 2 cm every hour.
    const snowfall = times.map((_, i) => (i < 18 ? 0 : 2));
    // 2026-12-03 is EST (UTC-5): 18:00 Toronto == 23:00 UTC.
    const now = new Date("2026-12-03T18:00:00-05:00");
    // Hours 18:00 Dec 3 -> 17:00 Dec 4: 24 hours x 2 cm.
    expect(next24Snowfall(times, snowfall, now)).toBe(48);
  });

  test("at midnight the window is the first 24 hours", () => {
    const times = hourlyTimes();
    const snowfall = times.map(() => 1);
    expect(next24Snowfall(times, snowfall, new Date("2026-12-03T00:00:00-05:00"))).toBe(24);
  });

  test("an hour with no snow ahead sums only what falls in the window", () => {
    const times = hourlyTimes();
    // 1 cm at 10:00 only, the rest dry.
    const snowfall = times.map((_, i) => (i === 10 ? 1 : 0));
    expect(next24Snowfall(times, snowfall, new Date("2026-12-03T11:00:00-05:00"))).toBe(0);
    expect(next24Snowfall(times, snowfall, new Date("2026-12-03T09:00:00-05:00"))).toBe(1);
  });

  test("missing timestamps fall back to the first 24 hours", () => {
    expect(next24Snowfall([], [1, 1, 1], new Date("2026-12-03T18:00:00-05:00"))).toBe(3);
    expect(next24Snowfall([], [], new Date())).toBe(0);
  });
});
