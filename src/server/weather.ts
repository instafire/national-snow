/**
 * Live winter conditions for the coverage area.
 *
 * Uses Open-Meteo (no API key, no rate-limit signup) and caches for 10 minutes
 * so the homepage can hit it freely. Every city on the coverage map gets a real
 * forecast, which is what drives the "storm watch" banner, the map's live
 * condition chips, and the auto-generated dispatch alerts.
 */

export type CityForecast = {
  city: string;
  lat: number;
  lon: number;
  tempC: number;
  feelsLikeC: number;
  windKph: number;
  snowfallCm: number;
  snowNext24Cm: number;
  snowDepthCm: number;
  condition: string;
  isSnowing: boolean;
};

export type Conditions = {
  updatedAt: string;
  cities: CityForecast[];
  region: {
    maxNext24Cm: number;
    avgTempC: number;
    citiesSnowing: number;
    status: "offseason" | "clear" | "watch" | "active" | "storm";
    headline: string;
    detail: string;
    seasonLabel: string;
  };
};

export const COVERAGE_CITIES: { city: string; lat: number; lon: number }[] = [
  { city: "Toronto", lat: 43.6532, lon: -79.3832 },
  { city: "Mississauga", lat: 43.589, lon: -79.6441 },
  { city: "Brampton", lat: 43.7315, lon: -79.7624 },
  { city: "Etobicoke", lat: 43.6205, lon: -79.5132 },
  { city: "North York", lat: 43.7615, lon: -79.4111 },
  { city: "Scarborough", lat: 43.7764, lon: -79.2318 },
  { city: "Vaughan", lat: 43.8361, lon: -79.4983 },
  { city: "Markham", lat: 43.8561, lon: -79.337 },
  { city: "Richmond Hill", lat: 43.8828, lon: -79.4403 },
  { city: "Oakville", lat: 43.4675, lon: -79.6877 },
  { city: "Ajax", lat: 43.8509, lon: -79.0204 },
];

// WMO weather interpretation codes -> short label.
const WMO: Record<number, string> = {
  0: "Clear",
  1: "Mainly clear",
  2: "Partly cloudy",
  3: "Overcast",
  45: "Fog",
  48: "Freezing fog",
  51: "Light drizzle",
  53: "Drizzle",
  55: "Heavy drizzle",
  56: "Freezing drizzle",
  57: "Freezing drizzle",
  61: "Light rain",
  63: "Rain",
  65: "Heavy rain",
  66: "Freezing rain",
  67: "Freezing rain",
  71: "Light snow",
  73: "Snow",
  75: "Heavy snow",
  77: "Snow grains",
  80: "Rain showers",
  81: "Rain showers",
  82: "Heavy showers",
  85: "Snow showers",
  86: "Heavy snow showers",
  95: "Thunderstorm",
  96: "Thunderstorm w/ hail",
  99: "Thunderstorm w/ hail",
};

const SNOW_CODES = new Set([71, 73, 75, 77, 85, 86]);

let cache: { at: number; data: Conditions } | null = null;
const TTL_MS = 10 * 60 * 1000;

function round(n: number, dp = 1): number {
  const f = 10 ** dp;
  return Math.round((Number(n) || 0) * f) / f;
}

import { localTime } from "../lib/dates";

/** Nov–Apr is the operating season; outside it we show booking copy, not storm copy. */
export function seasonInfo(now = new Date()) {
  const [year, monthNumber] = localTime(now.toISOString()).slice(0, 7).split("-").map(Number);
  const month = monthNumber - 1;
  const inSeason = month >= 10 || month <= 3;

  const startYear = month <= 3 ? year - 1 : year;
  return { inSeason, label: `Winter ${startYear}/${startYear + 1}` };
}

function buildRegion(cities: CityForecast[]): Conditions["region"] {
  const season = seasonInfo();
  if (!cities.length) {
    return {
      maxNext24Cm: 0,
      avgTempC: 0,
      citiesSnowing: 0,
      status: "clear",
      headline: "Conditions unavailable",
      detail: "Live feed is temporarily unreachable — dispatch is still staffed 24/7.",
      seasonLabel: season.label,
    };
  }
  const maxNext24Cm = round(Math.max(...cities.map((x) => x.snowNext24Cm)));
  const avgTempC = round(cities.reduce((a, x) => a + x.tempC, 0) / cities.length);
  const citiesSnowing = cities.filter((x) => x.isSnowing).length;
  const fallingNow = round(Math.max(...cities.map((x) => x.snowfallCm)));

  let status: Conditions["region"]["status"] = "clear";
  if (citiesSnowing > 0 || fallingNow > 0.2) status = "active";
  if (maxNext24Cm >= 2) status = status === "active" ? "active" : "watch";
  if (maxNext24Cm >= 10 || citiesSnowing >= 5) status = "storm";
  if (!season.inSeason && status === "clear") status = "offseason";

  const leader = [...cities].sort((a, b) => b.snowNext24Cm - a.snowNext24Cm)[0];

  const headline =
    status === "storm"
      ? `Storm inbound — up to ${maxNext24Cm} cm in ${leader.city}`
      : status === "active"
        ? `Snow falling in ${citiesSnowing} ${citiesSnowing === 1 ? "city" : "cities"}`
        : status === "watch"
          ? `Snowfall watch — ${maxNext24Cm} cm expected in ${leader.city}`
          : status === "offseason"
            ? `Booking ${season.label} — routes filling now`
            : "No significant snowfall forecast";

  const detail =
    status === "offseason"
      ? `${avgTempC}°C across the GTA right now. Lock in a seasonal contract before November and your route is set before the first flake.`
      : status === "clear"
        ? `${avgTempC}°C average across 11 cities. See your contract for the snow depth that triggers a visit.`
        : status === "watch"
          ? `${maxNext24Cm} cm forecast in the next 24 hours. Check your portal for dispatch updates.`
          : status === "active"
            ? `Live snowfall in ${cities
                .filter((x) => x.isSnowing)
                .map((x) => x.city)
                .slice(0, 4)
                .join(", ")}. Visit your portal for crew status.`
            : `${maxNext24Cm} cm at the most affected station. Contact dispatch for urgent requests.`;

  return { maxNext24Cm, avgTempC, citiesSnowing, status, headline, detail, seasonLabel: season.label };
}

const HOUR_SECONDS = 3600;
const DAY_SECONDS = 24 * HOUR_SECONDS;

/**
 * Estimate snowfall over the next 24 elapsed hours. Open-Meteo attaches
 * each snowfall total to the END of the preceding hour, using UTC epoch
 * seconds here so Toronto's daylight-saving changes never skip or repeat
 * a timestamp. Prorate partial hours uniformly; hourly totals cannot
 * resolve snowfall within an hour.
 *
 * An incomplete forecast must not be interpreted as a dry 24-hour window.
 */
export function next24Snowfall(times: number[], snowfall: (number | null)[], now = new Date()): number {
  const start = now.getTime() / 1000;
  const end = start + DAY_SECONDS;
  let coveredUntil = start;
  let total = 0;

  for (const [i, hourEnd] of times.entries()) {
    const hourStart = hourEnd - HOUR_SECONDS;
    const overlapStart = Math.max(start, hourStart);
    const overlapEnd = Math.min(end, hourEnd);
    if (overlapEnd <= overlapStart) continue;

    const cm = snowfall[i];
    if (
      !Number.isFinite(hourEnd) ||
      overlapStart !== coveredUntil ||
      typeof cm !== "number" ||
      !Number.isFinite(cm) ||
      cm < 0
    ) {
      throw new Error("Incomplete hourly snowfall forecast");
    }
    total += (cm * (overlapEnd - overlapStart)) / HOUR_SECONDS;
    coveredUntil = overlapEnd;
    if (coveredUntil === end) return total;
  }

  throw new Error("Incomplete hourly snowfall forecast");
}

let pending: Promise<Conditions> | null = null;
export function getConditions(force = false) {
  if (!pending)
    pending = loadConditions(force).finally(() => {
      pending = null;
    });
  return pending;
}
async function loadConditions(force = false): Promise<Conditions> {
  if (!force && cache && Date.now() - cache.at < TTL_MS) return cache.data;

  const lat = COVERAGE_CITIES.map((c) => c.lat).join(",");
  const lon = COVERAGE_CITIES.map((c) => c.lon).join(",");
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,snowfall,snow_depth` +
    `&hourly=snowfall&forecast_days=3&timezone=GMT&timeformat=unixtime`;

  try {
    const forecastTime = new Date();
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`open-meteo ${res.status}`);
    const json = await res.json();
    const rows: any[] = Array.isArray(json) ? json : [json];

    const cities: CityForecast[] = rows.map((row, i) => {
      const meta = COVERAGE_CITIES[i] ?? COVERAGE_CITIES[0];
      const cur = row?.current ?? {};
      const code = Number(cur.weather_code ?? 0);
      const hourly: (number | null)[] = row?.hourly?.snowfall ?? [];
      const next24 = next24Snowfall(row?.hourly?.time ?? [], hourly, forecastTime);
      return {
        city: meta.city,
        lat: meta.lat,
        lon: meta.lon,
        tempC: round(cur.temperature_2m),
        feelsLikeC: round(cur.apparent_temperature),
        windKph: round(cur.wind_speed_10m),
        snowfallCm: round(cur.snowfall),
        snowNext24Cm: round(next24),
        snowDepthCm: round((Number(cur.snow_depth) || 0) * 100),
        condition: WMO[code] ?? "—",
        isSnowing: SNOW_CODES.has(code) || (Number(cur.snowfall) || 0) > 0.05,
      };
    });

    const data: Conditions = {
      updatedAt: new Date().toISOString(),
      cities,
      region: buildRegion(cities),
    };
    cache = { at: Date.now(), data };
    return data;
  } catch (err) {
    console.error("[weather] fetch failed:", err);
    if (cache && Date.now() - cache.at < 3600000) return cache.data;
    const data: Conditions = {
      updatedAt: new Date().toISOString(),
      cities: [],
      region: buildRegion([]),
    };
    return data;
  }
}
