/**
 * Turning a stored timestamp into something a person reads.
 *
 * The catch this exists for: SQLite's `datetime('now')` returns "2026-08-26 20:05:12" — a
 * space instead of a T and no zone marker — and the API writes `cleared_at` in the same
 * shape. Both are UTC. But `new Date("2026-08-26 20:05:12")` in V8 reads a bare string like
 * that as *local* time, so a visit cleared at 20:05 UTC rendered as "8:05 p.m." to a Toronto
 * customer whose crew had actually been there at 4:05 p.m. Every date in the dashboard, the
 * admin console and the map panel was off by the UTC offset — four hours in summer, five in
 * winter, and the error moved twice a year.
 *
 * So: normalise a bare timestamp to explicit UTC before parsing, and leave anything that
 * already carries a zone (a real ISO string from the weather endpoint) alone.
 */
function parse(value: string): Date {
  const bare = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2})?$/.test(value);
  return new Date(bare ? `${value.replace(" ", "T")}Z` : value);
}

/**
 * "Aug 26", or "Aug 26, 4:05 p.m." with `withTime`. Returns an em dash for a missing value,
 * which is common — `scheduled_for` and `cleared_at` are both nullable — and "Invalid date"
 * for a malformed one rather than the string "Invalid Date" leaking into the page.
 */
export function fmtDate(value: string | null | undefined, withTime = false): string {
  if (!value) return "—";
  const d = parse(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-CA", {
    month: "short",
    day: "numeric",
    ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}),
  });
}

/** Whole minutes since a timestamp, floored at zero so clock skew never reads "-3 min ago". */
export function minutesSince(value: string): number {
  return Math.max(0, Math.round((Date.now() - parse(value).getTime()) / 60000));
}
