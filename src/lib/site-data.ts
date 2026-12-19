import { useEffect, useState } from "react";
import { api } from "./api";

export type CityForecast = {
  city: string;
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

/**
 * Owner-confirmed headline figures, mirrored from `@/lib/company` by `/api/site/stats`.
 * `live` holds real, unpadded database counts — useful for an internal dashboard, but not
 * the same thing as the marketing figures, so the two are kept apart.
 */
export type SiteStats = {
  residentialProperties: number;
  commercialLocations: number;
  employees: number;
  yearsRunning: number;
};

export type LiveCounts = {
  customers: number;
  clearedVisits: number;
  activeContracts: number;
};

export type Review = {
  id: number;
  name: string;
  city: string | null;
  rating: number;
  body: string;
  created_at: string;
};

/**
 * Live winter conditions. Returns `null` while loading (and if the feed is
 * unreachable) so callers can render a static fallback rather than a spinner —
 * the marketing page must never look broken because a weather API blipped.
 */
export function useConditions() {
  const [data, setData] = useState<Conditions | null>(null);

  useEffect(() => {
    let alive = true;
    api<Conditions>("/api/conditions")
      .then((d) => {
        if (alive) setData(d);
      })
      .catch(() => {});
    const t = setInterval(
      () => {
        api<Conditions>("/api/conditions")
          .then((d) => {
            if (alive) setData(d);
          })
          .catch(() => {});
      },
      5 * 60 * 1000,
    );
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  return data;
}

export function useSiteStats() {
  const [stats, setStats] = useState<SiteStats | null>(null);
  useEffect(() => {
    let alive = true;
    api<{ stats: SiteStats }>("/api/site/stats")
      .then((d) => {
        if (alive) setStats(d.stats);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  return stats;
}

export function useReviews() {
  const [data, setData] = useState<{
    reviews: Review[];
    summary: { count: number; average: number | null };
  } | null>(null);
  useEffect(() => {
    let alive = true;
    api<{ reviews: Review[]; summary: { count: number; average: number | null } }>("/api/site/reviews")
      .then((d) => {
        if (alive) setData(d);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  return data;
}

/** Respect the OS "reduce motion" setting for scroll-driven and looping animation. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const on = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return reduced;
}

export function money(cents: number): string {
  return `$${Math.round(cents / 100).toLocaleString("en-CA")}`;
}
