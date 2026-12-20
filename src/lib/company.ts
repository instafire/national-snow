/**
 * Owner-confirmed facts about the business.
 *
 * These numbers appear on the public marketing page, so they have exactly one home. Before
 * this file existed there were two contradictory sets: the homepage counters said 400+ / 20+ /
 * 30+ / 14+, while `/api/site/stats` served `Math.max(realCount, 500)` — 500 clients, 12,000
 * visits, 120 contracts, 11 cities — which dressed hardcoded marketing figures up as SQL
 * results. The owner confirmed the homepage set on 2026-08-26; the API floors are gone.
 *
 * Do not add a figure here that the owner hasn't confirmed. If a number is needed and unknown,
 * leave it out of the UI rather than approximating it.
 */

/**
 * Derived from the owner-confirmed "14+ years of service" as of 2026, so the count stays
 * current instead of going stale in copy. The exact founding year was not confirmed — correct
 * this if it's wrong and every "years running" figure follows.
 */
export const FOUNDED_YEAR = 2012;

export function yearsRunning(now: Date = new Date()): number {
  return Math.max(0, now.getFullYear() - FOUNDED_YEAR);
}

/** Headline figures for the marketing page. Owner-confirmed 2026-08-26. */
export const COMPANY_STATS = {
  residentialProperties: 400,
  commercialLocations: 20,
  employees: 30,
} as const;

/**
 * Not confirmed, so not shown as a number anywhere. The Google badge renders stars without a
 * count until the real total (and the Google Business profile URL) are supplied.
 */
export const REVIEW_COUNT: number | null = null;

// Keep the issuer artwork at its original aspect ratio. The Landscape Ontario wordmark
// is almost six times as wide as it is tall. Only BBB links to a business-specific profile.
export const CERTIFICATIONS = [
  {
    src: "/images/brand/cert-bbb.svg",
    alt: "Better Business Bureau Accredited Business",
    label: "A+ BBB rating",
    href: "https://www.bbb.org/ca/on/brampton/profile/snow-removal-services/national-snow-removal-inc-0107-1372618",
    width: 156,
  },
  {
    src: "/images/brand/cert-landscape-ontario.svg",
    alt: "Landscape Ontario Horticultural Trades Association",
    label: "LO member",
    href: "https://landscapeontario.com/",
    width: 250,
  },
  {
    src: "/images/brand/cert-sima.png",
    alt: "SIMA, Snow & Ice Management Association",
    label: "SIMA member",
    href: "https://www.sima.org/",
    width: 140,
  },
  {
    src: "/images/brand/cert-wsib.svg",
    alt: "WSIB Ontario",
    label: "WSIB coverage",
    href: "https://www.wsib.ca/en",
    width: 146,
  },
] as const;
