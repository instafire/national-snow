import { useCallback, useEffect, useMemo, useState } from "react";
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
import { api, useSession } from "@/lib/api";

const ICE = "#2e7ce6";
const NAVY = "#0b1a2c";

type Alert = { id: number; title: string; message: string; severity: string; created_at: string };
type Visit = {
  id: number;
  service: string;
  status: "requested" | "scheduled" | "en_route" | "cleared";
  crew: string | null;
  scheduled_for: string | null;
  cleared_at: string | null;
  photo_url: string | null;
  gps_note: string | null;
  notes: string | null;
};
type Property = { id: number; label: string; address: string; city: string; property_type: string };
type Contract = {
  plan: string; season: string; trigger_cm: number; response_hrs: number;
  status: string; price_cents: number; start_date: string | null; end_date: string | null;
};
type DashboardData = {
  property: Property | null;
  contract: Contract | null;
  visits: Visit[];
  alerts: Alert[];
};

const TABS = [
  { id: "overview", label: "Overview", icon: Home },
  { id: "tracking", label: "Live tracking", icon: Navigation },
  { id: "visits", label: "Visits & photo proof", icon: Camera },
  { id: "contract", label: "My contract", icon: FileSignature },
  { id: "alerts", label: "Alerts", icon: Bell },
] as const;

function fmtDate(d: string | null | undefined, withTime = false) {
  if (!d) return "—";
  return new Date(d).toLocaleString("en-CA", {
    month: "short",
    day: "numeric",
    ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}),
  });
}

function statusStyle(status: Visit["status"]) {
  switch (status) {
    case "cleared":
      return { bg: "#e8f5e9", fg: "#1b7a3d", label: "Cleared" };
    case "en_route":
      return { bg: "#e3f0ff", fg: ICE, label: "Crew en route" };
    case "scheduled":
      return { bg: "#fff6e0", fg: "#b07c00", label: "Scheduled" };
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

/** Stylized street map with an animated plow travelling the route and GPS breadcrumbs. */
function TrackingMap({ active }: { active: Visit | null }) {
  const crumbs = useMemo(
    () => [
      { x: 60, y: 250, t: "07:52", note: "Depot — Route 6" },
      { x: 190, y: 250, t: "08:04", note: "Bloor & Royal York" },
      { x: 190, y: 140, t: "08:11", note: "Royal York Rd" },
      { x: 330, y: 140, t: "08:17", note: "Turning onto Maplewood" },
      { x: 330, y: 60, t: "08:19", note: "ETA 3 min" },
    ],
    []
  );
  const enRoute = active?.status === "en_route";

  return (
    <div className="relative overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
      <svg viewBox="0 0 420 320" className="block w-full">
        <rect width="420" height="320" fill="#f3f7fd" />
        {Array.from({ length: 21 }, (_, i) => (
          <line key={"v" + i} x1={i * 20} y1="0" x2={i * 20} y2="320" stroke="#dce8f6" strokeWidth="1" />
        ))}
        {Array.from({ length: 17 }, (_, i) => (
          <line key={"h" + i} x1="0" y1={i * 20} x2="420" y2={i * 20} stroke="#dce8f6" strokeWidth="1" />
        ))}
        {/* streets */}
        <g stroke="#ffffff" strokeWidth="16" strokeLinecap="round">
          <line x1="0" y1="250" x2="420" y2="250" />
          <line x1="0" y1="140" x2="420" y2="140" />
          <line x1="0" y1="60" x2="420" y2="60" />
          <line x1="190" y1="0" x2="190" y2="320" />
          <line x1="330" y1="0" x2="330" y2="320" />
        </g>
        <g stroke="#b9cce3" strokeWidth="1.5" strokeDasharray="5 6" fill="none">
          <line x1="0" y1="250" x2="420" y2="250" />
          <line x1="0" y1="140" x2="420" y2="140" />
          <line x1="0" y1="60" x2="420" y2="60" />
          <line x1="190" y1="0" x2="190" y2="320" />
          <line x1="330" y1="0" x2="330" y2="320" />
        </g>
        {/* park */}
        <rect x="40" y="30" width="80" height="70" rx="10" fill="#d9ead3" />
        <text x="80" y="70" textAnchor="middle" fontSize="9" fill="#5f8354" fontFamily="'Space Mono', monospace" letterSpacing="1">PARK</text>
        {/* route */}
        <path d="M 60 250 L 190 250 L 190 140 L 330 140 L 330 60" fill="none" stroke={ICE} strokeWidth="3.5" strokeDasharray="1 9" strokeLinecap="round" opacity="0.9" />
        {/* breadcrumbs */}
        {crumbs.map((c, i) => (
          <g key={i}>
            <circle cx={c.x} cy={c.y} r="6.5" fill={ICE} opacity="0.18" />
            <circle cx={c.x} cy={c.y} r="3.4" fill={ICE} stroke="#fff" strokeWidth="1.4" />
          </g>
        ))}
        {/* home */}
        <g>
          <rect x="348" y="40" width="34" height="26" rx="4" fill="#ffffff" stroke={NAVY} strokeWidth="1.6" />
          <path d="M 344 42 L 365 26 L 386 42 Z" fill={NAVY} />
          <text x="365" y="82" textAnchor="middle" fontSize="9.5" fill={NAVY} fontWeight="700" fontFamily="Inter, sans-serif">Your home</text>
        </g>
        {/* plow */}
        {enRoute ? (
          <g>
            <circle r="10" fill={ICE} opacity="0.25">
              <animateMotion dur="14s" repeatCount="indefinite" path="M 60 250 L 190 250 L 190 140 L 330 140 L 330 60" />
            </circle>
            <circle r="5.5" fill={ICE} stroke="#fff" strokeWidth="2">
              <animateMotion dur="14s" repeatCount="indefinite" path="M 60 250 L 190 250 L 190 140 L 330 140 L 330 60" />
            </circle>
          </g>
        ) : (
          <g>
            <circle cx="60" cy="250" r="10" fill={active?.status === "cleared" ? "#1b7a3d" : "#8a93a5"} opacity="0.25" />
            <circle cx="60" cy="250" r="5.5" fill={active?.status === "cleared" ? "#1b7a3d" : "#8a93a5"} stroke="#fff" strokeWidth="2" />
          </g>
        )}
      </svg>

      <div className="border-t border-neutral-100 bg-white px-5 py-4">
        <p className="font-mono2 text-[10px] uppercase tracking-[0.22em] text-neutral-400">GPS breadcrumbs — Route 6</p>
        <ol className="mt-3 space-y-2.5">
          {crumbs.map((c, i) => (
            <li key={i} className="flex items-center gap-3 text-sm">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white" style={{ background: ICE }}>
                {i + 1}
              </span>
              <span className="font-mono2 w-11 text-xs text-neutral-400">{c.t}</span>
              <span className="text-neutral-700">{c.note}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { user, loading, logout } = useSession();
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("overview");
  const [data, setData] = useState<DashboardData | null>(null);
  const [dataError, setDataError] = useState<string | null>(null);
  const [requesting, setRequesting] = useState(false);
  const [requested, setRequested] = useState(false);

  useEffect(() => {
    if (!loading && !user) window.location.href = "/login";
  }, [loading, user]);

  const load = useCallback(async () => {
    try {
      setData(await api<DashboardData>("/api/dashboard"));
    } catch (e) {
      setDataError(e instanceof Error ? e.message : "Failed to load");
    }
  }, []);

  useEffect(() => {
    if (user) load();
  }, [user, load]);

  async function requestService() {
    setRequesting(true);
    try {
      await api("/api/dashboard/service-request", { method: "POST", body: { service: "Plow + shovel visit" } });
      setRequested(true);
      await load();
    } catch {
      /* ignore */
    } finally {
      setRequesting(false);
    }
  }

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f4f1ea]">
        <Loader2 className="size-8 animate-spin text-neutral-400" />
      </div>
    );
  }

  const active = data?.visits.find((v) => v.status === "en_route" || v.status === "scheduled") ?? null;
  const cleared = data?.visits.filter((v) => v.status === "cleared") ?? [];
  const firstName = user.name.split(" ")[0];

  return (
    <main className="min-h-screen bg-[#f4f1ea] text-neutral-900">
      {/* top bar */}
      <header className="sticky top-0 z-40 border-b border-black/5 bg-[#f4f1ea]/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <a href="/" className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-lg text-white" style={{ background: ICE }}>
              <Snowflake className="size-4" />
            </span>
            <span className="font-display text-lg font-semibold">National Snow</span>
            <span className="font-mono2 hidden rounded-full bg-white px-2.5 py-1 text-[9px] uppercase tracking-[0.2em] text-neutral-500 ring-1 ring-black/5 sm:inline">
              Customer portal
            </span>
          </a>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-neutral-500 sm:block">{user.email}</span>
            <button
              onClick={async () => { await logout(); window.location.href = "/"; }}
              className="font-mono2 flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-[11px] uppercase tracking-[0.16em] text-neutral-600 ring-1 ring-black/10 hover:text-neutral-900"
            >
              <LogOut className="size-3.5" /> Sign out
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {/* tabs */}
        <nav className="mb-8 flex gap-1.5 overflow-x-auto rounded-2xl bg-white p-1.5 ring-1 ring-black/5">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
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

        {dataError && <p className="mb-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600 ring-1 ring-red-100">{dataError}</p>}

        {tab === "overview" && (
          <div className="space-y-6">
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="rounded-3xl p-8 text-white sm:p-10" style={{ background: NAVY }}>
              <p className="font-mono2 text-[11px] uppercase tracking-[0.24em] text-white/60">Your service dashboard</p>
              <h1 className="font-display mt-2 text-3xl sm:text-4xl">
                {firstName}, your winter is <span className="font-script text-4xl sm:text-5xl" style={{ color: "#8cc2ff" }}>covered.</span>
              </h1>
              {data?.property && (
                <p className="mt-3 flex items-center gap-2 text-sm text-white/70">
                  <MapPin className="size-4" /> {data.property.label} — {data.property.address}, {data.property.city}
                </p>
              )}
              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  onClick={requestService}
                  disabled={requesting || requested}
                  className="flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-neutral-900 shadow transition hover:bg-neutral-100 disabled:opacity-70"
                >
                  {requesting ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
                  {requested ? "Visit requested ✓" : "Request a service visit"}
                </button>
                <a href="tel:18887007550" className="flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white ring-1 ring-white/30 transition hover:bg-white/10">
                  <Phone className="size-4" /> 24/7 Dispatch
                </a>
              </div>
            </motion.div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-2xl bg-white p-6 ring-1 ring-black/5">
                <Truck className="size-5" style={{ color: ICE }} />
                <p className="mt-3 text-sm font-semibold">Crew status</p>
                {active ? (
                  <>
                    <p className="mt-1 text-sm text-neutral-500">{active.crew ?? "Crew"} · {active.service}</p>
                    <div className="mt-3"><Chip status={active.status} /></div>
                  </>
                ) : (
                  <p className="mt-1 text-sm text-neutral-500">No crew on the way right now. We roll when snowfall hits {data?.contract?.trigger_cm ?? 5} cm.</p>
                )}
              </div>
              <div className="rounded-2xl bg-white p-6 ring-1 ring-black/5">
                <FileSignature className="size-5" style={{ color: ICE }} />
                <p className="mt-3 text-sm font-semibold">Contract</p>
                {data?.contract ? (
                  <>
                    <p className="mt-1 text-sm text-neutral-500">{data.contract.plan} · {data.contract.season}</p>
                    <p className="mt-1 text-sm font-semibold text-emerald-600">{data.contract.status}</p>
                  </>
                ) : (
                  <p className="mt-1 text-sm text-neutral-500">No active contract yet — book a free quote to get set up.</p>
                )}
              </div>
              <div className="rounded-2xl bg-white p-6 ring-1 ring-black/5">
                <Camera className="size-5" style={{ color: ICE }} />
                <p className="mt-3 text-sm font-semibold">Photo proof</p>
                <p className="mt-1 text-sm text-neutral-500">{cleared.length} cleared visit{cleared.length === 1 ? "" : "s"} with photos this season.</p>
                <button onClick={() => setTab("visits")} className="mt-2 text-sm font-semibold underline decoration-2 underline-offset-4" style={{ textDecorationColor: ICE }}>
                  View proof gallery
                </button>
              </div>
            </div>

            {data && data.alerts.length > 0 && (
              <div className="rounded-2xl bg-white p-6 ring-1 ring-black/5">
                <p className="font-mono2 text-[10px] uppercase tracking-[0.22em] text-neutral-400">Latest alert</p>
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
              {[["WSIB-insured crews", ShieldCheck], ["5 cm trigger", Snowflake], [`Under ${data?.contract?.response_hrs ?? 2}h response`, Zap], ["GTA-wide fleet", Truck]].map(([label, Icon]: any) => (
                <span key={label} className="font-mono2 flex items-center gap-2 rounded-full bg-white px-4 py-2 text-[11px] uppercase tracking-[0.14em] text-neutral-600 ring-1 ring-black/5">
                  <Icon className="size-3.5" style={{ color: ICE }} /> {label}
                </span>
              ))}
            </div>
          </div>
        )}

        {tab === "tracking" && (
          <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
            <TrackingMap active={active} />
            <div className="space-y-4">
              <div className="rounded-2xl bg-white p-6 ring-1 ring-black/5">
                <p className="font-mono2 text-[10px] uppercase tracking-[0.22em] text-neutral-400">Current dispatch</p>
                {active ? (
                  <div className="mt-3 space-y-2">
                    <p className="text-lg font-semibold">{active.service}</p>
                    <p className="text-sm text-neutral-500">{active.crew ?? "Crew"} · {data?.property?.city}</p>
                    <Chip status={active.status} />
                    {active.scheduled_for && (
                      <p className="flex items-center gap-2 pt-1 text-sm text-neutral-500">
                        <CalendarClock className="size-4" /> Scheduled {fmtDate(active.scheduled_for, true)}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="mt-3 text-sm text-neutral-500">
                    Nothing dispatched at this moment. When snow hits your {data?.contract?.trigger_cm ?? 5} cm trigger, a crew is auto-dispatched and their GPS trail appears here in real time.
                  </p>
                )}
              </div>
              <div className="rounded-2xl bg-white p-6 ring-1 ring-black/5">
                <p className="font-mono2 text-[10px] uppercase tracking-[0.22em] text-neutral-400">How it works</p>
                <ol className="mt-3 space-y-2.5 text-sm text-neutral-600">
                  <li className="flex gap-2.5"><Snowflake className="mt-0.5 size-4 shrink-0" style={{ color: ICE }} /> Snow crosses your trigger depth.</li>
                  <li className="flex gap-2.5"><Truck className="mt-0.5 size-4 shrink-0" style={{ color: ICE }} /> Nearest crew is auto-routed to your address.</li>
                  <li className="flex gap-2.5"><Navigation className="mt-0.5 size-4 shrink-0" style={{ color: ICE }} /> Watch live breadcrumbs as they approach.</li>
                  <li className="flex gap-2.5"><Camera className="mt-0.5 size-4 shrink-0" style={{ color: ICE }} /> Get photo proof the moment it's cleared.</li>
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
                <p className="mt-1 text-sm text-neutral-500">Every clear, photographed and logged.</p>
              </div>
              <span className="font-mono2 rounded-full bg-white px-3.5 py-1.5 text-[11px] uppercase tracking-[0.14em] text-neutral-500 ring-1 ring-black/5">
                {data?.visits.length ?? 0} total
              </span>
            </div>
            {(!data || data.visits.length === 0) && (
              <p className="rounded-2xl bg-white p-8 text-center text-sm text-neutral-500 ring-1 ring-black/5">No visits yet this season. They'll show up here after your first clear.</p>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              {data?.visits.map((v, i) => (
                <motion.div
                  key={v.id}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className="overflow-hidden rounded-2xl bg-white ring-1 ring-black/5"
                >
                  {v.photo_url && (
                    <div className="relative">
                      <img src={v.photo_url} alt="Cleared driveway proof" className="h-52 w-full object-cover" />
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
                      {v.cleared_at && (
                        <p className="flex items-center gap-2"><Clock className="size-4 text-neutral-400" /> Cleared {fmtDate(v.cleared_at, true)}</p>
                      )}
                      {v.gps_note && (
                        <p className="flex items-center gap-2"><MapPin className="size-4 text-neutral-400" /> {v.gps_note}</p>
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
            <div className="relative rounded-3xl bg-[#fdfaf3] p-8 shadow-xl ring-1 ring-black/10 sm:p-10" style={{ transform: "rotate(-0.4deg)" }}>
              <div className="pointer-events-none absolute -top-3 left-1/2 h-8 w-32 -translate-x-1/2 rotate-[-2deg] rounded-[2px] bg-neutral-300/50 shadow-sm" />
              <p className="font-mono2 text-[10px] uppercase tracking-[0.24em] text-neutral-400">Seasonal service agreement</p>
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
                      ["Season price", `$${(data.contract.price_cents / 100).toFixed(2)} CAD`],
                      ["Status", data.contract.status],
                    ].map(([k, v]) => (
                      <div key={k as string}>
                        <dt className="font-mono2 text-[10px] uppercase tracking-[0.18em] text-neutral-400">{k}</dt>
                        <dd className="mt-1 font-semibold">{v}</dd>
                      </div>
                    ))}
                  </dl>
                  <div className="mt-8 flex items-end justify-between border-t border-dashed border-neutral-300 pt-6">
                    <div>
                      <p className="font-script text-3xl text-neutral-800">Marc D.</p>
                      <p className="font-mono2 text-[10px] uppercase tracking-[0.18em] text-neutral-400">Dispatch manager — countersigned</p>
                    </div>
                    <span className="font-mono2 flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-emerald-700 ring-1 ring-emerald-200">
                      <CheckCircle2 className="size-3.5" /> {data.contract.status}
                    </span>
                  </div>
                </>
              ) : (
                <p className="mt-6 text-neutral-500">
                  No contract on file yet. <a href="/#quote" className="font-semibold underline decoration-2 underline-offset-4" style={{ textDecorationColor: ICE }}>Book a free quote</a> and our office will set up your seasonal agreement within one business day.
                </p>
              )}
            </div>
            <div className="space-y-4">
              <div className="rounded-2xl bg-white p-6 ring-1 ring-black/5">
                <p className="font-mono2 text-[10px] uppercase tracking-[0.22em] text-neutral-400">Need changes?</p>
                <p className="mt-2 text-sm text-neutral-600">Add a second property, switch plans or pause service — our office handles it same-day.</p>
                <a href="mailto:hello@nationalsnowremoval.ca" className="mt-4 flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white" style={{ background: ICE }}>
                  <Mail className="size-4" /> Email the office
                </a>
                <a href="tel:18887007550" className="mt-2 flex items-center gap-2 rounded-xl bg-neutral-900 px-4 py-3 text-sm font-semibold text-white">
                  <Phone className="size-4" /> 1 (888) 700-7550
                </a>
              </div>
              <div className="rounded-2xl bg-white p-6 ring-1 ring-black/5">
                <p className="font-mono2 text-[10px] uppercase tracking-[0.22em] text-neutral-400">Coverage includes</p>
                <ul className="mt-3 space-y-2 text-sm text-neutral-600">
                  {["Driveway plowing", "Sidewalk + walkway shoveling", "Eco de-ice after every clear", "Photo proof + GPS log", "Storm-day priority routing"].map((x) => (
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
              <p className="mt-1 text-sm text-neutral-500">Storm warnings and dispatch updates for your route.</p>
            </div>
            {(!data || data.alerts.length === 0) && (
              <p className="rounded-2xl bg-white p-8 text-center text-sm text-neutral-500 ring-1 ring-black/5">All clear — no active alerts right now.</p>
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
                    <span className="font-mono2 text-[10px] uppercase tracking-[0.14em] text-neutral-400">{fmtDate(a.created_at)}</span>
                  </div>
                  <p className="mt-1 text-sm text-neutral-600">{a.message}</p>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
