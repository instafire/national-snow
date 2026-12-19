import { useEffect, useState } from "react";
import { motion } from "motion/react";
import {
  Bell,
  CalendarClock,
  Camera,
  CheckCircle2,
  Clock,
  FileSignature,
  Home,
  Loader2,
  LogOut,
  Mail,
  MapPin,
  Navigation,
  Phone,
  Plus,
  ShieldCheck,
  Snowflake,
  Truck,
  Zap,
} from "lucide-react";
import { ApiError, api, errorMessage, useLoader, useSession } from "@/lib/api";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "@/components/states";
import { CONTACT, ICE, NAVY } from "@/lib/brand";
import { fmtDate } from "@/lib/dates";
import { useReducedMotion } from "@/lib/site-data";
import { useDocumentHead } from "@/lib/head";

type Alert = { id: number; title: string; message: string; severity: string; created_at: string };
type Visit = {
  id: number;
  service: string;
  status: "requested" | "scheduled" | "en_route" | "cleared" | "cancelled";
  crew: string | null;
  scheduled_for: string | null;
  cleared_at: string | null;
  photo_url: string | null;
  gps_note: string | null;
  notes: string | null;
};
type Property = { id: number; label: string; address: string; city: string; property_type: string };
type Contract = {
  plan: string;
  season: string;
  trigger_cm: number;
  response_hrs: number;
  status: string;
  price_cents: number | null;
  start_date: string | null;
  end_date: string | null;
};
type DashboardData = {
  properties: Property[];
  watches: { city: string }[];
  quotes: { id: number; service: string; status: string; price_cents: number | null; created_at: string }[];
  property: Property | null;
  contract: Contract | null;
  visits: Visit[];
  alerts: Alert[];
};

const TABS = [
  { id: "overview", label: "Overview", icon: Home },
  { id: "tracking", label: "Track my visit", icon: Navigation },
  { id: "visits", label: "Visits & photo proof", icon: Camera },
  { id: "contract", label: "My contract", icon: FileSignature },
  { id: "alerts", label: "Alerts", icon: Bell },
] as const;

function statusStyle(status: Visit["status"]) {
  switch (status) {
    case "cancelled":
      return { bg: "#fff0f0", fg: "#992422", label: "Cancelled" };
    case "cleared":
      return { bg: "#e8f5e9", fg: "#14612c", label: "Cleared" };
    case "en_route":
      return { bg: "#e3f0ff", fg: ICE, label: "Crew en route" };
    case "scheduled":
      return { bg: "#fff6e0", fg: "#825500", label: "Scheduled" };
    default:
      return { bg: "#f0ede6", fg: "#6b6255", label: "Requested" };
  }
}

function Chip({ status }: { status: Visit["status"] }) {
  const s = statusStyle(status);
  return (
    <span
      className="font-mono2 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em]"
      style={{ background: s.bg, color: s.fg }}
    >
      {status === "en_route" && <Truck className="size-3" />}
      {status === "cleared" && <CheckCircle2 className="size-3" />}
      {s.label}
    </span>
  );
}

/**
 * Dispatch diagram — deliberately *not* presented as a live GPS feed.
 *
 * This used to render five hardcoded breadcrumbs with invented timestamps and street names
 * ("08:04 Bloor & Royal York", "08:19 ETA 3 min", "Route 6") to every customer, whether or
 * not a crew was out and regardless of where they live. The schema has no coordinates, so a
 * real trail is not something we can draw. Instead the diagram is labelled as a diagram, the
 * marker reflects the job's actual status, and the panel underneath shows only facts that
 * come from the database: crew, scheduled time, cleared time and the crew's own note.
 */
const ROUTE_PATH = "M 56 214 L 168 214 L 168 118 L 300 118 L 300 62";

/**
 * City blocks, so the white gaps between them read as streets. Laid out off the street centre
 * lines (y 118/214, x 168/300) with a 20px road half-width and a 12px margin, so every block
 * sits inside the viewBox and the road widths stay even.
 */
const BLOCK_COLS: [number, number][] = [
  [12, 136],
  [188, 92],
  [320, 84],
];
const BLOCK_ROWS: [number, number][] = [
  [12, 86],
  [138, 56],
  [234, 42],
];
const BLOCKS = BLOCK_ROWS.flatMap(([y, h]) => BLOCK_COLS.map(([x, w]) => [x, y, w, h] as const));

function TrackingMap({ active, property }: { active: Visit | null; property: Property | null }) {
  const reduced = useReducedMotion();
  const enRoute = active?.status === "en_route";
  const cleared = active?.status === "cleared";
  const idleColor = "#94a3b8";

  return (
    <div className="relative overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
      <svg
        viewBox="0 0 416 288"
        className="block w-full"
        role="img"
        aria-label={`Diagram of a crew route from our yard to ${property ? property.label : "your property"}`}
      >
        <rect width="416" height="288" fill="#eaf1fa" />
        {/* blocks */}
        {BLOCKS.map(([x, y, w, h]) => (
          <rect key={`${x}-${y}`} x={x} y={y} width={w} height={h} rx="3" fill="#dbe6f4" />
        ))}
        {/* park, inset into its block */}
        <rect x="18" y="18" width="124" height="74" rx="4" fill="#d3e7cd" />
        <text
          x="80"
          y="59"
          textAnchor="middle"
          fontSize="9"
          fill="#5f8354"
          fontFamily="'Space Mono', monospace"
          letterSpacing="1.4"
        >
          PARK
        </text>
        {/* street centre lines */}
        <g stroke="#ffffff" strokeWidth="1.5" strokeDasharray="7 8" opacity="0.9">
          <line x1="0" y1="118" x2="416" y2="118" />
          <line x1="0" y1="214" x2="416" y2="214" />
          <line x1="168" y1="0" x2="168" y2="288" />
          <line x1="300" y1="0" x2="300" y2="288" />
        </g>
        {/* route — a soft casing under a solid line so it reads over the streets */}
        <path
          d={ROUTE_PATH}
          fill="none"
          stroke="#ffffff"
          strokeWidth="9"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={enRoute ? 0.95 : 0.55}
        />
        <path
          d={ROUTE_PATH}
          fill="none"
          stroke={enRoute ? ICE : idleColor}
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={enRoute ? undefined : "7 7"}
          opacity={enRoute ? 1 : 0.65}
        />
        {/* yard */}
        <g>
          <circle cx="56" cy="214" r="12" fill="#ffffff" stroke={NAVY} strokeWidth="1.8" />
          <path d="M 50 217 h 12 v -6 h -4 l -2 -3 h -6 z" fill={NAVY} />
          <text
            x="56"
            y="242"
            textAnchor="middle"
            fontSize="8.5"
            fill={NAVY}
            fontFamily="'Space Mono', monospace"
            letterSpacing="1.2"
          >
            YARD
          </text>
        </g>
        {/* destination */}
        <g>
          <rect x="286" y="50" width="28" height="22" rx="3" fill="#ffffff" stroke={NAVY} strokeWidth="1.8" />
          <path d="M 282 52 L 300 38 L 318 52 Z" fill={NAVY} />
          <rect x="296" y="60" width="8" height="12" fill={NAVY} opacity="0.25" />
          <text
            x="300"
            y="88"
            textAnchor="middle"
            fontSize="10"
            fill={NAVY}
            fontWeight="700"
            fontFamily="Inter, sans-serif"
          >
            {property ? property.label : "Your property"}
          </text>
        </g>
        {/* crew marker — its position reflects the visit's real status, nothing more */}
        {enRoute && !reduced ? (
          <g>
            <circle r="11" fill={ICE} opacity="0.28">
              <animateMotion dur="16s" repeatCount="indefinite" path={ROUTE_PATH} />
            </circle>
            <circle r="6" fill={ICE} stroke="#fff" strokeWidth="2.2">
              <animateMotion dur="16s" repeatCount="indefinite" path={ROUTE_PATH} />
            </circle>
          </g>
        ) : (
          <g>
            <circle
              cx={cleared ? 300 : 56}
              cy={cleared ? 62 : 214}
              r="11"
              fill={cleared ? "#1b7a3d" : idleColor}
              opacity="0.28"
            />
            <circle
              cx={cleared ? 300 : 56}
              cy={cleared ? 62 : 214}
              r="6"
              fill={cleared ? "#1b7a3d" : idleColor}
              stroke="#fff"
              strokeWidth="2.2"
            />
          </g>
        )}
      </svg>

      <div className="border-t border-neutral-100 bg-white px-5 py-3.5">
        <p className="text-xs text-neutral-500">
          Diagram of how a crew is routed from our yard to your property. The marker follows your visit&rsquo;s
          status &mdash; it is not live GPS.
        </p>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { user, loading, logout } = useSession();
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("overview");
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [tab]);
  useDocumentHead({ title: "Customer portal", path: "/dashboard", noindex: true });
  // Don't fire /api/dashboard until we know there's a session — it would 401 otherwise.
  const [propertyId, setPropertyId] = useState("");
  const [requestForm, setRequestForm] = useState(false);
  const [service, setService] = useState("Plow + shovel visit");
  const [notes, setNotes] = useState("");
  const dash = useLoader<DashboardData>(
    user ? "/api/dashboard" + (propertyId ? "?property_id=" + propertyId : "") : null,
  );
  const data = !propertyId || String(dash.data?.property?.id) === propertyId ? dash.data : null;
  const reload = dash.reload;
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") reload();
    }, 30000);
    return () => clearInterval(timer);
  }, [reload]);
  const [requesting, setRequesting] = useState(false);
  const [requested, setRequested] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) window.location.href = "/login";
  }, [loading, user]);

  async function requestService() {
    setRequesting(true);
    setRequestError(null);
    try {
      await api("/api/dashboard/service-request", {
        method: "POST",
        body: { service, notes, property_id: data?.property?.id },
      });
      setRequested(true);
      setRequestForm(false);
      setNotes("");
      dash.reload();
    } catch (err) {
      if (err instanceof ApiError && err.isAuth) {
        window.location.href = "/login";
        return;
      }
      // This used to be an empty catch, so a failed request looked exactly like a
      // successful one until the customer noticed no crew ever showed up.
      setRequestError(errorMessage(err));
    } finally {
      setRequesting(false);
    }
  }

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f4efe4]">
        <Loader2 className="size-8 animate-spin text-neutral-400" />
      </div>
    );
  }

  const active =
    data?.visits.find((v) => v.status === "en_route" || v.status === "scheduled" || v.status === "requested") ??
    null;
  const cleared = data?.visits.filter((v) => v.status === "cleared") ?? [];
  const photos = cleared.filter((v) => !!v.photo_url).length;
  const firstName = user.name.split(" ")[0];

  return (
    <main className="portal min-h-screen bg-[#f4efe4] text-neutral-900">
      {tab !== "overview" && <h1 className="sr-only">{TABS.find((t) => t.id === tab)?.label}</h1>}
      {/* top bar */}
      <header className="sticky top-0 z-40 border-b border-black/5 bg-[#0d1726] text-white backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <a href="/" className="flex items-center gap-2.5">
            <img src="/images/brand/logo-white.webp" alt="National Snow Removal" className="w-28" />
            <span className="font-mono2 hidden rounded-full bg-white px-2.5 py-1 text-[9px] uppercase tracking-[0.2em] text-neutral-500 ring-1 ring-black/5 sm:inline">
              Customer portal
            </span>
          </a>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-white/75 sm:block">{user.email}</span>
            <button
              onClick={async () => {
                if (await logout()) window.location.replace("/");
              }}
              className="font-mono2 flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-[11px] uppercase tracking-[0.16em] text-neutral-600 ring-1 ring-black/10 hover:text-neutral-900"
            >
              <LogOut className="size-3.5" /> Sign out
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        {/* tabs */}
        <nav className="mb-8 flex gap-1.5 overflow-x-auto rounded-2xl bg-white p-1.5 ring-1 ring-black/5">
          {TABS.map((t) => (
            <button
              key={t.id}
              aria-current={tab === t.id ? "page" : undefined}
              onClick={() => {
                setTab(t.id);
                reload();
              }}
              className={`flex items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-medium transition ${
                tab === t.id ? "text-white shadow" : "text-neutral-500 hover:bg-neutral-50 hover:text-neutral-900"
              }`}
              style={tab === t.id ? { background: ICE } : undefined}
            >
              <t.icon className="size-4" />
              {t.label}
              {t.id === "alerts" && data && data.alerts.length > 0 && (
                <span className="flex size-5 items-center justify-center rounded-full bg-white/25 text-[10px] font-bold">
                  {data.alerts.length}
                </span>
              )}
            </button>
          ))}
        </nav>

        {!!dash.data?.properties.length && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <label className="grid min-w-0 gap-1 text-xs font-semibold text-slate-700">
              Service property
              <select
                disabled={requesting}
                className="w-full min-w-0 rounded-xl bg-white px-4 py-3 text-sm shadow-sm"
                value={propertyId || dash.data.property?.id}
                onChange={(e) => {
                  setPropertyId(e.target.value);
                  setRequested(false);
                  setRequestForm(false);
                  setRequestError(null);
                  setNotes("");
                }}
              >
                {dash.data.properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label} · {p.address}, {p.city}
                  </option>
                ))}
              </select>
            </label>
            <button onClick={reload} className="text-sm text-blue-800">
              Refresh updates
            </button>
          </div>
        )}
        {dash.error && (
          <div className="mb-6">
            <ErrorBlock error={dash.error} onRetry={dash.reload} />
          </div>
        )}

        {requestError && (
          <div className="mb-6">
            <ErrorBlock error={requestError} />
          </div>
        )}

        {/*
          One gate for the whole panel area. Without it each tab fell back to placeholder
          numbers ("5 cm trigger", "0 total") while the request was still in flight, which
          read as real data.
        */}
        {dash.loading || !data ? (
          !dash.error && <LoadingBlock rows={3} label="Loading your dashboard…" />
        ) : (
          <>
            {tab === "overview" && (
              <div className="space-y-6">
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-3xl p-8 text-white sm:p-10"
                  style={{ background: NAVY }}
                >
                  <p className="font-mono2 text-[11px] uppercase tracking-[0.24em] text-white/60">
                    Your service dashboard
                  </p>
                  <h1 className="font-display mt-2 text-3xl sm:text-4xl">Welcome, {firstName}.</h1>
                  {data?.property && (
                    <p className="mt-3 flex items-center gap-2 text-sm text-white/70">
                      <MapPin className="size-4" /> {data.property.label} — {data.property.address},{" "}
                      {data.property.city}
                    </p>
                  )}
                  <div className="mt-6 flex flex-wrap gap-3">
                    {data.property ? (
                      <button
                        onClick={() => {
                          setRequestForm(!requestForm);
                          setRequested(false);
                          setRequestError(null);
                        }}
                        disabled={requesting}
                        className="flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-neutral-900"
                      >
                        <Plus size={17} />
                        {requestForm ? "Cancel request" : "Request a service visit"}
                      </button>
                    ) : (
                      <a className="rounded-xl bg-white px-5 py-3 font-semibold text-slate-900" href="/?quote=1">
                        Request a quote
                      </a>
                    )}
                    <a
                      href={CONTACT.phoneHref}
                      className="flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white ring-1 ring-white/30 transition hover:bg-white/10"
                    >
                      <Phone className="size-4" /> 24/7 Dispatch
                    </a>
                  </div>
                  {!data.property && (
                    <p className="mt-4 text-white/80">
                      No property on file yet. Request a quote or contact our office to add a service address.
                    </p>
                  )}
                  {requested && (
                    <p role="status" className="mt-4">
                      Visit requested. Dispatch will review your request.
                    </p>
                  )}
                  {requestForm && (
                    <form
                      className="mt-5 grid max-w-lg gap-3"
                      onSubmit={(e) => {
                        e.preventDefault();
                        void requestService();
                      }}
                    >
                      <label>
                        Service
                        <select
                          className="mt-1 w-full rounded-lg bg-white p-3 text-slate-900"
                          value={service}
                          onChange={(e) => setService(e.target.value)}
                        >
                          {[
                            "Plow + shovel visit",
                            "Sidewalk clearing",
                            "De-ice treatment",
                            "Emergency clearing",
                          ].map((v) => (
                            <option key={v}>{v}</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Instructions for dispatch
                        <textarea
                          className="mt-1 w-full rounded-lg bg-white p-3 text-slate-900"
                          value={notes}
                          maxLength={500}
                          onChange={(e) => setNotes(e.target.value)}
                        />
                      </label>
                      <button
                        disabled={requesting}
                        className="rounded-xl bg-amber-400 px-5 py-3 font-semibold text-slate-950"
                      >
                        Send visit request
                      </button>
                    </form>
                  )}
                </motion.div>
                {!!data.quotes.length && (
                  <section className="space-y-3 rounded-2xl bg-white p-6">
                    <h2 className="font-display text-xl">Quote requests</h2>
                    {data.quotes.map((q) => (
                      <p key={q.id} className="text-sm">
                        #{q.id} · {q.service} · {fmtDate(q.created_at)} · {q.status}
                        {q.price_cents != null && " · $" + (q.price_cents / 100).toFixed(2) + " CAD"}
                      </p>
                    ))}
                  </section>
                )}
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="rounded-2xl bg-white p-6 ring-1 ring-black/5">
                    <Truck className="size-5" style={{ color: ICE }} />
                    <p className="mt-3 text-sm font-semibold">Crew status</p>
                    {active ? (
                      <>
                        <p className="mt-1 text-sm text-neutral-500">
                          {active.crew ?? "Crew"} · {active.service}
                        </p>
                        <div className="mt-3">
                          <Chip status={active.status} />
                        </div>
                      </>
                    ) : (
                      <p className="mt-1 text-sm text-neutral-500">
                        No upcoming visits. New dispatch updates will appear here.
                      </p>
                    )}
                  </div>
                  <div className="rounded-2xl bg-white p-6 ring-1 ring-black/5">
                    <FileSignature className="size-5" style={{ color: ICE }} />
                    <p className="mt-3 text-sm font-semibold">Contract</p>
                    {data?.contract ? (
                      <>
                        <p className="mt-1 text-sm text-neutral-500">
                          {data.contract.plan} · {data.contract.season}
                        </p>
                        <p className="mt-1 text-sm font-semibold text-slate-700">{data.contract.status}</p>
                      </>
                    ) : (
                      <p className="mt-1 text-sm text-neutral-500">
                        No active contract yet — book a free quote to get set up.
                      </p>
                    )}
                  </div>
                  <div className="rounded-2xl bg-white p-6 ring-1 ring-black/5">
                    <Camera className="size-5" style={{ color: ICE }} />
                    <p className="mt-3 text-sm font-semibold">Photo proof</p>
                    <p className="mt-1 text-sm text-neutral-500">
                      {photos} of {cleared.length} completed visits have photos.
                    </p>
                    <button
                      onClick={() => setTab("visits")}
                      className="mt-2 text-sm font-semibold underline decoration-2 underline-offset-4"
                      style={{ textDecorationColor: ICE }}
                    >
                      View proof gallery
                    </button>
                  </div>
                </div>

                {data && data.alerts.length > 0 && (
                  <div className="rounded-2xl bg-white p-6 ring-1 ring-black/5">
                    <p className="font-mono2 text-[10px] uppercase tracking-[0.22em] text-neutral-400">
                      Latest alert
                    </p>
                    <div className="mt-2 flex items-start gap-3">
                      <Bell className="mt-0.5 size-5 shrink-0" style={{ color: ICE }} />
                      <div>
                        <p className="font-semibold">{data.alerts[0].title}</p>
                        <p className="mt-1 text-sm text-neutral-600">{data.alerts[0].message}</p>
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2.5">
                  {/* Only claim numbers that are actually on this customer's contract. */}
                  {(
                    [
                      ["WSIB-insured crews", ShieldCheck],
                      data?.contract?.status === "active"
                        ? [`${data.contract.trigger_cm} cm trigger`, Snowflake]
                        : null,
                      data?.contract?.status === "active"
                        ? [`Under ${data.contract.response_hrs}h response`, Zap]
                        : null,
                      ["GTA-wide fleet", Truck],
                    ].filter(Boolean) as [string, any][]
                  ).map(([label, Icon]) => (
                    <span
                      key={label}
                      className="font-mono2 flex items-center gap-2 rounded-full bg-white px-4 py-2 text-[11px] uppercase tracking-[0.14em] text-neutral-600 ring-1 ring-black/5"
                    >
                      <Icon className="size-3.5" style={{ color: ICE }} /> {label}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {tab === "tracking" && (
              <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
                <TrackingMap active={active} property={data?.property ?? null} />
                <div className="space-y-4">
                  <div className="rounded-2xl bg-white p-6 ring-1 ring-black/5">
                    <p className="font-mono2 text-[10px] uppercase tracking-[0.22em] text-neutral-400">
                      Current dispatch
                    </p>
                    {active ? (
                      <div className="mt-3 space-y-2">
                        <p className="text-lg font-semibold">{active.service}</p>
                        <p className="text-sm text-neutral-500">
                          {[active.crew, data?.property?.city].filter(Boolean).join(" · ") ||
                            "Awaiting crew assignment"}
                        </p>
                        <Chip status={active.status} />
                        {active.scheduled_for && (
                          <p className="flex items-center gap-2 pt-1 text-sm text-neutral-500">
                            <CalendarClock className="size-4" /> Scheduled {fmtDate(active.scheduled_for, true)}
                          </p>
                        )}
                        {active.cleared_at && (
                          <p className="flex items-center gap-2 text-sm text-neutral-500">
                            <CheckCircle2 className="size-4" /> Cleared {fmtDate(active.cleared_at, true)}
                          </p>
                        )}
                        {/* The crew's own note — the only positional information the schema holds. */}
                        {active.gps_note && (
                          <p className="mt-3 rounded-xl bg-neutral-50 px-3.5 py-2.5 text-sm text-neutral-600 ring-1 ring-black/5">
                            <span className="font-mono2 mr-2 text-[10px] uppercase tracking-[0.18em] text-neutral-400">
                              Last update
                            </span>
                            {active.gps_note}
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="mt-3 text-sm text-neutral-500">
                        Nothing dispatched at this moment.
                        {data?.contract?.status === "active"
                          ? ` When snow reaches your ${data.contract.trigger_cm} cm trigger, a crew is dispatched and this card shows their status and latest update.`
                          : " Once your seasonal agreement is active, dispatched crews show up here."}
                      </p>
                    )}
                  </div>
                  <div className="rounded-2xl bg-white p-6 ring-1 ring-black/5">
                    <p className="font-mono2 text-[10px] uppercase tracking-[0.22em] text-neutral-400">
                      How it works
                    </p>
                    <ol className="mt-3 space-y-2.5 text-sm text-neutral-600">
                      <li className="flex gap-2.5">
                        <Snowflake className="mt-0.5 size-4 shrink-0" style={{ color: ICE }} /> Snow crosses your
                        trigger depth.
                      </li>
                      <li className="flex gap-2.5">
                        <Truck className="mt-0.5 size-4 shrink-0" style={{ color: ICE }} /> Dispatch routes the
                        nearest crew to your address.
                      </li>
                      <li className="flex gap-2.5">
                        <Navigation className="mt-0.5 size-4 shrink-0" style={{ color: ICE }} /> Their status
                        updates here as they head over.
                      </li>
                      <li className="flex gap-2.5">
                        <Camera className="mt-0.5 size-4 shrink-0" style={{ color: ICE }} /> Review any photos
                        after the visit.
                      </li>
                    </ol>
                  </div>
                </div>
              </div>
            )}

            {tab === "visits" && (
              <div className="space-y-4">
                <div className="flex items-end justify-between">
                  <div>
                    <h2 className="font-display text-2xl">Visits & photo proof</h2>
                    <p className="mt-1 text-sm text-neutral-500">
                      Your requests, scheduled visits and completed work.
                    </p>
                  </div>
                  <span className="font-mono2 rounded-full bg-white px-3.5 py-1.5 text-[11px] uppercase tracking-[0.14em] text-neutral-500 ring-1 ring-black/5">
                    {data?.visits.length ?? 0} total
                  </span>
                </div>
                {data.visits.length === 0 && (
                  <EmptyBlock
                    title="No visits yet this season"
                    hint="Your visits and any photos from the crew will appear here."
                    icon={Camera}
                  />
                )}
                <div className="grid gap-4 sm:grid-cols-2">
                  {data?.visits.map((v, i) => (
                    <motion.div
                      key={v.id}
                      initial={{ y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: Math.min(i, 5) * 0.05 }}
                      className="overflow-hidden rounded-2xl bg-white ring-1 ring-black/5"
                    >
                      {v.photo_url && (
                        <div className="relative">
                          <a href={v.photo_url} target="_blank" rel="noreferrer">
                            <img
                              loading="lazy"
                              src={v.photo_url}
                              alt="Open full visit photo"
                              className="h-52 w-full object-cover"
                            />
                          </a>
                          <span className="absolute bottom-3 left-3 rounded-full bg-black/55 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-white backdrop-blur">
                            Photo proof
                          </span>
                        </div>
                      )}
                      <div className="p-5">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="font-semibold">{v.service}</p>
                            <p className="mt-0.5 text-sm text-neutral-500">{v.crew ?? "National Snow crew"}</p>
                          </div>
                          <Chip status={v.status} />
                        </div>
                        <div className="mt-3 space-y-1.5 text-sm text-neutral-600">
                          {v.scheduled_for && <p>Scheduled {fmtDate(v.scheduled_for, true)} ET</p>}
                          {v.cleared_at && (
                            <p className="flex items-center gap-2">
                              <Clock className="size-4 text-neutral-400" /> Cleared {fmtDate(v.cleared_at, true)}
                            </p>
                          )}
                          {v.gps_note && (
                            <p className="flex items-center gap-2">
                              <MapPin className="size-4 text-neutral-400" /> {v.gps_note}
                            </p>
                          )}
                          {v.notes && <p className="text-neutral-500">{v.notes}</p>}
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>
            )}

            {tab === "contract" && (
              <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
                <div className="relative rounded-3xl bg-[#fdfaf3] p-8 shadow-xl ring-1 ring-black/10 sm:p-10">
                  <p className="font-mono2 text-[10px] uppercase tracking-[0.24em] text-neutral-400">
                    Seasonal service agreement
                  </p>
                  <h2 className="font-display mt-2 text-2xl sm:text-3xl">National Snow Removal × {user.name}</h2>
                  {data?.contract && data.property ? (
                    <>
                      <dl className="mt-6 grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2">
                        {[
                          ["Plan", data.contract.plan],
                          ["Season", data.contract.season],
                          ["Property", `${data.property.address}, ${data.property.city}`],
                          ["Property type", data.property.property_type],
                          ["Snow trigger", `${data.contract.trigger_cm} cm`],
                          ["Response time", `Under ${data.contract.response_hrs} hours`],
                          ["Starts", fmtDate(data.contract.start_date)],
                          ["Ends", fmtDate(data.contract.end_date)],
                          [
                            "Season price",
                            data.contract.price_cents == null
                              ? "To be confirmed"
                              : `$${(data.contract.price_cents / 100).toFixed(2)} CAD`,
                          ],
                          ["Status", data.contract.status],
                        ].map(([k, v]) => (
                          <div key={k as string}>
                            <dt className="font-mono2 text-[10px] uppercase tracking-[0.18em] text-neutral-400">
                              {k}
                            </dt>
                            <dd className="mt-1 font-semibold">{v}</dd>
                          </div>
                        ))}
                      </dl>
                      <div className="mt-8 flex items-end justify-between border-t border-dashed border-neutral-300 pt-6">
                        <p className="font-display">National Snow Removal</p>
                        <span className="font-mono2 flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-emerald-700 ring-1 ring-emerald-200">
                          {data.contract.status === "active" && <CheckCircle2 className="size-3.5" />}{" "}
                          {data.contract.status}
                        </span>
                      </div>
                    </>
                  ) : (
                    <p className="mt-6 text-neutral-500">
                      No contract on file yet.{" "}
                      <a
                        href="/?quote=1"
                        className="font-semibold underline decoration-2 underline-offset-4"
                        style={{ textDecorationColor: ICE }}
                      >
                        Book a free quote
                      </a>{" "}
                      to discuss your options with the office.
                    </p>
                  )}
                </div>
                <div className="space-y-4">
                  <div className="rounded-2xl bg-white p-6 ring-1 ring-black/5">
                    <p className="font-mono2 text-[10px] uppercase tracking-[0.22em] text-neutral-400">
                      Need changes?
                    </p>
                    <p className="mt-2 text-sm text-neutral-600">
                      Add a second property, switch plans or pause service — contact our office to arrange a
                      change.
                    </p>
                    <a
                      href={CONTACT.emailHref}
                      className="mt-4 flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white"
                      style={{ background: ICE }}
                    >
                      <Mail className="size-4" /> Email the office
                    </a>
                    <a
                      href={CONTACT.phoneHref}
                      className="mt-2 flex items-center gap-2 rounded-xl bg-neutral-900 px-4 py-3 text-sm font-semibold text-white"
                    >
                      <Phone className="size-4" /> {CONTACT.phone}
                    </a>
                  </div>
                  <div className="rounded-2xl bg-white p-6 ring-1 ring-black/5">
                    {/*
                  Static description of what a crew does on a visit — not per-contract data, so it
                  is headed as a general statement. "GPS log" was dropped: the schema stores a crew
                  note, not coordinates, so the portal can't show a GPS log.
                */}
                    <p className="font-mono2 text-[10px] uppercase tracking-[0.22em] text-neutral-400">
                      Ask about these services
                    </p>
                    <ul className="mt-3 space-y-2 text-sm text-neutral-600">
                      {[
                        "Driveway plowing",
                        "Sidewalk + walkway shoveling",
                        "Salt & de-ice after every clear",
                        "Photo proof once it's cleared",
                        "Storm-day priority routing",
                      ].map((x) => (
                        <li key={x} className="flex items-center gap-2.5">
                          <CheckCircle2 className="size-4 shrink-0 text-emerald-600" /> {x}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}

            {tab === "alerts" && (
              <div className="space-y-4">
                <div>
                  <h2 className="font-display text-2xl">Snowfall alerts</h2>
                  <p className="mt-1 text-sm text-neutral-500">
                    Storm warnings and dispatch updates for your route.
                  </p>
                </div>
                <div className="rounded-xl bg-white p-4">
                  <p className="mb-2 text-sm">
                    Updates include your properties and{" "}
                    <a href="/#coverage" className="underline">
                      cities you watch
                    </a>
                    .
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {data.watches.map(({ city }) => (
                      <button
                        key={city}
                        className="rounded-full bg-blue-50 px-4 py-2 text-sm text-blue-900"
                        onClick={async () => {
                          try {
                            await api("/api/map/watch", { method: "DELETE", body: { city } });
                            reload();
                          } catch (err) {
                            setRequestError(errorMessage(err));
                          }
                        }}
                        aria-label={city + " × Stop watching"}
                      >
                        {city} ×
                      </button>
                    ))}
                  </div>
                </div>
                {data.alerts.length === 0 && (
                  <EmptyBlock
                    title="All clear"
                    hint="Storm warnings and dispatch updates for your route land here as soon as we send them."
                    icon={Bell}
                  />
                )}
                {data?.alerts.map((a, i) => (
                  <motion.div
                    key={a.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.06 }}
                    className="flex items-start gap-4 rounded-2xl bg-white p-6 ring-1 ring-black/5"
                  >
                    <span
                      className="flex size-10 shrink-0 items-center justify-center rounded-xl text-white"
                      style={{ background: a.severity === "warning" ? "#d97706" : ICE }}
                    >
                      {a.severity === "warning" ? <Bell className="size-5" /> : <Snowflake className="size-5" />}
                    </span>
                    <div className="flex-1">
                      <div className="flex items-center justify-between gap-3">
                        <p className="font-semibold">{a.title}</p>
                        <span className="font-mono2 text-[10px] uppercase tracking-[0.14em] text-neutral-400">
                          {fmtDate(a.created_at)}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-neutral-600">{a.message}</p>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
