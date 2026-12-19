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
    timeZone: value.length === 10 ? "UTC" : "America/Toronto",
    month: "short",
    year: "numeric",
    day: "numeric",
    ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}),
  });
}

/** Whole minutes since a timestamp, floored at zero so clock skew never reads "-3 min ago". */
export function minutesSince(value: string): number {
  return Math.max(0, Math.round((Date.now() - parse(value).getTime()) / 60000));
}
const eastern = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/Toronto",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
/** Toronto wall clock for datetime-local inputs regardless of operator location. */
export function localTime(value?: string | null) {
  if (!value) return "";
  const instant = parse(value);
  return isNaN(+instant) ? "" : eastern.format(instant).replace(" ", "T");
}
/** Round-trip both Eastern offsets. A skipped or ambiguous clock time needs correction. */
export function scheduleUtc(wall: string) {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(wall)) return null;
  const matches = ["-04:00", "-05:00"].map((s) => wall + s).filter((s) => localTime(s) === wall);
  return matches.length === 1 ? new Date(matches[0]).toISOString().slice(0, 19).replace("T", " ") : null;
}
export function todayInToronto() {
  return localTime(new Date().toISOString()).slice(0, 10);
}

// Preserve the office's chosen status and distinguish coverage outside the signed dates.
export function serviceStatus(
  contract: { status: string; start_date: string | null; end_date: string | null },
  day = todayInToronto(),
) {
  if (contract.status !== "active") return contract.status;
  if (contract.start_date && contract.start_date > day) return "upcoming";
  if (contract.end_date && contract.end_date < day) return "expired";
  return "active";
}
