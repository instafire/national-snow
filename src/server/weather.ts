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

/** Nov–Apr is the operating season; outside it we show booking copy, not storm copy. */
export function seasonInfo() {
  const now = new Date();
  const month = now.getMonth();
  const inSeason = month >= 10 || month <= 3;
  const year = now.getFullYear();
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
        ? `Snow falling in ${citiesSnowing} ${citiesSnowing === 1 ? "city" : "cities"} — crews rolling`
        : status === "watch"
          ? `Snowfall watch — ${maxNext24Cm} cm expected in ${leader.city}`
          : status === "offseason"
            ? `Booking ${season.label} — routes filling now`
            : "Roads clear across the coverage area";

  const detail =
    status === "offseason"
      ? `${avgTempC}°C across the GTA right now. Lock in a seasonal contract before November and your route is set before the first flake.`
      : status === "clear"
        ? `${avgTempC}°C average across 11 cities. Seasonal routes trigger automatically the moment it starts.`
        : status === "watch"
          ? `${maxNext24Cm} cm forecast in the next 24 hours. Pre-salt crews are staged and seasonal routes trigger at your contract threshold.`
          : status === "active"
            ? `Live snowfall in ${cities.filter((x) => x.isSnowing).map((x) => x.city).slice(0, 4).join(", ")}. Trucks are on route now.`
            : `${maxNext24Cm} cm expected region-wide. Every seasonal route is pre-scheduled — commercial lots cleared before open.`;

  return { maxNext24Cm, avgTempC, citiesSnowing, status, headline, detail, seasonLabel: season.label };
}

/**
 * Snowfall (cm) over the next 24 hours from `now`.
 *
 * `times` are Open-Meteo hourly timestamps in local ISO form
 * ("YYYY-MM-DDTHH:00", America/Toronto) and `snowfall` is the parallel
 * array of hourly cm. The window starts at the current hour — not at
 * midnight — so a 6pm check does not count the morning's already-fallen
 * snow. Falls back to the first 24 hours when the timestamps are missing
 * or `now` is outside the forecast range.
 */
export function next24Snowfall(times: string[], snowfall: number[], now = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Toronto",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const currentHour = `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:00`;
  let start = times.findIndex((t) => t >= currentHour);
  if (start < 0) start = 0;
  return snowfall.slice(start, start + 24).reduce((a, b) => a + (Number(b) || 0), 0);
}

export async function getConditions(force = false): Promise<Conditions> {
  if (!force && cache && Date.now() - cache.at < TTL_MS) return cache.data;

  const lat = COVERAGE_CITIES.map((c) => c.lat).join(",");
  const lon = COVERAGE_CITIES.map((c) => c.lon).join(",");
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,snowfall,snow_depth` +
    `&hourly=snowfall&forecast_days=2&timezone=America%2FToronto`;

  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`open-meteo ${res.status}`);
    const json = await res.json();
    const rows: any[] = Array.isArray(json) ? json : [json];

    const cities: CityForecast[] = rows.map((row, i) => {
      const meta = COVERAGE_CITIES[i] ?? COVERAGE_CITIES[0];
      const cur = row?.current ?? {};
      const code = Number(cur.weather_code ?? 0);
      const hourly: number[] = row?.hourly?.snowfall ?? [];
      const next24 = next24Snowfall(row?.hourly?.time ?? [], hourly);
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
    if (cache) return cache.data;
    const data: Conditions = {
      updatedAt: new Date().toISOString(),
      cities: [],
      region: buildRegion([]),
    };
    return data;
  }
}
