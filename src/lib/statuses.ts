/**
 * Single source of truth for the workflow vocabularies shared by the API and the
 * admin console.
 *
 * These used to be duplicated: `admin.tsx` shipped `["new","contacted","booked","closed"]`
 * while `api.ts` validated against `["new","contacted","quoted","won","lost"]`, so two of
 * the four status buttons in the quotes inbox 400'd and failed silently. Import from here
 * on both sides so the two can never drift again.
 *
 * Pure TypeScript — no Bun, DOM or React imports — so it is safe on the server and in the
 * browser bundle alike.
 */

export const QUOTE_STATUSES = ["new", "contacted", "quoted", "won", "lost"] as const;
export type QuoteStatus = (typeof QUOTE_STATUSES)[number];

export const JOB_STATUSES = ["requested", "scheduled", "en_route", "cleared", "cancelled"] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

export const CONTRACT_STATUSES = ["active", "pending", "paused", "ended"] as const;
export type ContractStatus = (typeof CONTRACT_STATUSES)[number];

/** Badge fill per quote status. Cool tones for open stages, green won, stone lost. */
export const QUOTE_STATUS_COLORS: Record<QuoteStatus, string> = {
  new: "#1b5eac",
  contacted: "#825807",
  quoted: "#0e7c86",
  won: "#1b7a3d",
  lost: "#6b6255",
};

export const JOB_STATUS_COLORS: Record<JobStatus, string> = {
  requested: "#6b6255",
  scheduled: "#825807",
  en_route: "#1b5eac",
  cleared: "#1b7a3d",
  cancelled: "#a32b32",
};

export const CONTRACT_STATUS_COLORS: Record<ContractStatus, string> = {
  active: "#1b7a3d",
  pending: "#825807",
  paused: "#0e7c86",
  ended: "#6b6255",
};

/** What each quote stage means, surfaced as button tooltips in the inbox. */
export const QUOTE_STATUS_HINTS: Record<QuoteStatus, string> = {
  new: "Just landed, nobody has called yet",
  contacted: "We have reached the customer",
  quoted: "A price has been sent, waiting on them",
  won: "Signed — turn it into a contract",
  lost: "Went elsewhere or dropped off",
};

export function isQuoteStatus(v: unknown): v is QuoteStatus {
  return typeof v === "string" && (QUOTE_STATUSES as readonly string[]).includes(v);
}

export function isJobStatus(v: unknown): v is JobStatus {
  return typeof v === "string" && (JOB_STATUSES as readonly string[]).includes(v);
}

export function isContractStatus(v: unknown): v is ContractStatus {
  return typeof v === "string" && (CONTRACT_STATUSES as readonly string[]).includes(v);
}
