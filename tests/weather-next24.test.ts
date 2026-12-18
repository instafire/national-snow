import { describe, expect, test } from "bun:test";
import { next24Snowfall } from "../src/server/weather";

const HOUR = 3600;

function timestamps(first: Date, hours = 48): number[] {
  return Array.from({ length: hours }, (_, i) => first.getTime() / 1000 + i * HOUR);
}

describe("next24Snowfall", () => {
  test("excludes the hour that just ended and includes the hour ending 24 hours later", () => {
    const first = new Date("2026-12-03T00:00:00-05:00");
    const times = timestamps(first);
    const snowfall = times.map((_, i) => (i === 18 ? 12 : i === 42 ? 4 : 0));

    expect(next24Snowfall(times, snowfall, new Date("2026-12-03T18:00:00-05:00"))).toBe(4);
  });

  test("at midnight the first timestamp represents the previous day", () => {
    const now = new Date("2026-12-03T00:00:00-05:00");
    const times = timestamps(now);
    const snowfall = times.map((_, i) => (i === 0 ? 12 : i === 24 ? 4 : 0));

    expect(next24Snowfall(times, snowfall, now)).toBe(4);
  });

  test("prorates the hour in progress and the last partial hour", () => {
    const first = new Date("2026-12-03T18:00:00-05:00");
    const times = timestamps(first);
    const snowfall = times.map((_, i) => (i === 1 ? 8 : i === 25 ? 4 : 0));

    expect(next24Snowfall(times, snowfall, new Date("2026-12-03T18:15:00-05:00"))).toBe(7);
  });

  test("counts 24 elapsed hours across Toronto's repeated fall hour", () => {
    const now = new Date("2026-11-01T00:00:00-04:00");
    const times = timestamps(now);
    const snowfall = times.map((_, i) => (i === 1 || i === 2 || i === 24 ? 1 : 0));

    expect(next24Snowfall(times, snowfall, now)).toBe(3);
  });

  test("returns zero for a complete dry forecast", () => {
    const now = new Date("2026-12-03T00:00:00-05:00");
    const times = timestamps(now);

    expect(next24Snowfall(times, times.map(() => 0), now)).toBe(0);
  });

  test("rejects missing data or gaps instead of reusing old snowfall", () => {
    const now = new Date("2026-12-03T00:00:00-05:00");
    const times = timestamps(now, 25);
    const snowfall = times.map(() => 1);

    expect(() => next24Snowfall([], [], now)).toThrow("Incomplete hourly snowfall forecast");
    expect(() => next24Snowfall(times, snowfall.slice(0, -1), now)).toThrow("Incomplete hourly snowfall forecast");
    expect(() => next24Snowfall(times.filter((_, i) => i !== 4), snowfall, now)).toThrow("Incomplete hourly snowfall forecast");
  });
});
