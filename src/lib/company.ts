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

/**
 * Credential marks, from the logo strip the owner supplied on 2026-08-28.
 *
 * These are factual claims about the business in the same way the stats above are, so the same
 * rule applies: nothing here beyond what the supplied artwork actually shows. In particular
 * there are deliberately no membership numbers, no "accredited since" dates and no claim about
 * what any of them covers — none of that was provided, and a credential is exactly the kind of
 * thing a visitor may check.
 *
 * `href` is null for all four on purpose. Linking a trust mark to the issuer's own directory is
 * the convention and is worth doing, but it needs the real profile URLs; a guessed link that
 * 404s or lands on a different company is worse than no link. The component renders a plain
 * image when href is null and an anchor when it isn't, so filling these in is the only change
 * needed.
 *
 * `scale` balances the row optically. Equal pixel heights do not read as equal weight: all four
 * are two-line lockups, but WSIB's is the most compact and set in the heaviest face, so at a
 * common height it carries visibly more mass than the others. These multiply a single base
 * height in the component.
 */
export const CERTIFICATIONS: {
  src: string;
  alt: string;
  label: string;
  href: string | null;
  scale: number;
}[] = [
  {
    src: "/images/brand/cert-bbb.webp",
    alt: "Better Business Bureau Accredited Business, A+ rating",
    label: "BBB Accredited · A+",
    href: null,
    scale: 1,
  },
  {
    src: "/images/brand/cert-landscape-ontario.webp",
    alt: "Landscape Ontario Horticultural Trades Association member",
    label: "Landscape Ontario member",
    href: null,
    scale: 1.05,
  },
  {
    src: "/images/brand/cert-sima-ink.webp",
    alt: "SIMA — Snow & Ice Management Association member",
    label: "SIMA member",
    href: null,
    scale: 1,
  },
  {
    src: "/images/brand/cert-wsib.webp",
    alt: "WSIB Ontario coverage",
    label: "WSIB covered",
    href: null,
    scale: 0.86,
  },
];
