import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Bell,
  Building2,
  CalendarClock,
  CheckCircle2,
  FileText,
  Loader2,
  LogOut,
  Mail,
  Plus,
  Send,
  ShieldCheck,
  Snowflake,
  Trash2,
  Truck,
  Users,
  X,
} from "lucide-react";
import { ApiError, api, errorMessage, useLoader, useSession } from "@/lib/api";
import { EmptyBlock, ErrorBlock, LoadState } from "@/components/states";
import {
  CONTRACT_STATUSES,
  CONTRACT_STATUS_COLORS,
  JOB_STATUSES,
  JOB_STATUS_COLORS,
  QUOTE_STATUSES,
  QUOTE_STATUS_COLORS,
  QUOTE_STATUS_HINTS,
  isContractStatus,
  type ContractStatus,
  type JobStatus,
  type QuoteStatus,
} from "@/lib/statuses";
import { ICE, NAVY } from "@/lib/brand";
import { useDocumentHead } from "@/lib/head";


type Quote = {
  id: number; name: string | null; email: string; phone: string | null; address: string | null;
  city: string | null; property_type: string | null; service: string | null; message: string | null;
  status: QuoteStatus; admin_notes: string | null; created_at: string;
};
type Customer = {
  id: number; name: string; email: string; phone: string | null; created_at: string;
  properties: { id: number; label: string; address: string; city: string; property_type: string }[];
  contracts: { id: number; plan: string; season: string; trigger_cm: number; response_hrs: number; status: string; price_cents: number; start_date: string | null; end_date: string | null; property_address: string | null }[];
};
type Job = {
  id: number; service: string; status: JobStatus;
  crew: string | null; scheduled_for: string | null; cleared_at: string | null;
  photo_url: string | null; gps_note: string | null; created_at: string;
  customer_name: string; customer_email: string; label: string; address: string; city: string;
};
type AlertItem = { id: number; title: string; message: string; severity: string; created_at: string };
type Overview = {
  stats: { customers: number; properties: number; activeContracts: number; jobsToday: number; newQuotes: number };
  recentVisits: (Job & { customer_name: string })[];
  recentQuotes: Quote[];
};

const TABS = [
  { id: "overview", label: "Overview", icon: Building2 },
  { id: "quotes", label: "Quotes inbox", icon: Mail },
  { id: "customers", label: "Customers", icon: Users },
  { id: "jobs", label: "Dispatch & jobs", icon: Truck },
  { id: "alerts", label: "Alerts", icon: Bell },
] as const;

const PROOF_PHOTOS = ["/images/driveway-after.webp", "/images/work-1.webp", "/images/work-2.webp", "/images/work-3.webp", "/images/hero-day.webp"];

function fmtDate(d: string | null | undefined, withTime = false) {
  if (!d) return "—";
  return new Date(d).toLocaleString("en-CA", { month: "short", day: "numeric", ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}) });
}

/** Quote forms only require an email, so `name` really can be empty. */
function quoteName(q: Quote) {
  return q.name?.trim() || q.email.split("@")[0] || "Unnamed request";
}

const quoteColors = QUOTE_STATUS_COLORS;
const jobColors = JOB_STATUS_COLORS;

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="font-mono2 text-[10px] uppercase tracking-[0.18em] text-neutral-400">{label}</span>
      <div className="mt-1">{children}</div>
    </label>
  );
}

const inputCls = "w-full rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-neutral-400";

export default function Admin() {
  const { user, loading, logout } = useSession();
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("overview");
  const isAdmin = !!user && user.role === "admin";
  useDocumentHead({ title: "Admin console", path: "/admin", noindex: true });

  // Only fetch once we know we're an authorised admin — otherwise every list would fire a
  // request that 401s before the session has even resolved.
  const gate = <T,>(path: string) => (isAdmin ? path : null) as string | null;
  const overviewL = useLoader<Overview>(gate("/api/admin/overview"));
  const quotesL = useLoader<{ quotes: Quote[] }>(gate("/api/admin/quotes"));
  const customersL = useLoader<{ customers: Customer[] }>(gate("/api/admin/customers"));
  const jobsL = useLoader<{ jobs: Job[] }>(gate("/api/admin/jobs"));
  const alertsL = useLoader<{ alerts: AlertItem[] }>(gate("/api/admin/alerts"));

  const overview = overviewL.data;
  const quotes = quotesL.data?.quotes ?? null;
  const customers = customersL.data?.customers ?? null;
  const jobs = jobsL.data?.jobs ?? null;
  const alerts = alertsL.data?.alerts ?? null;

  const [selectedCustomer, setSelectedCustomer] = useState<(Customer & { visits: Job[] }) | null>(null);
  /** Keeps the id so "Try again" can retry the customer that actually failed. */
  const [customerError, setCustomerError] = useState<{ id: number; message: string } | null>(null);

  const [jobForm, setJobForm] = useState({ property_id: "", service: "Plow + shovel visit", crew: "Route 6 — Marc's crew", scheduled_for: "" });
  const [alertForm, setAlertForm] = useState({ title: "", message: "", severity: "info" });
  const [closingJob, setClosingJob] = useState<number | null>(null);
  const [closeout, setCloseout] = useState({ photo: "", note: "" });
  const [busy, setBusy] = useState(false);
  /** Write failures used to be swallowed entirely; they now surface as a toast. */
  const [toast, setToast] = useState<{ kind: "error" | "ok"; text: string } | null>(null);

  useEffect(() => {
    if (!loading && !isAdmin) window.location.href = "/login";
  }, [loading, isAdmin]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  const loadOverview = overviewL.reload;
  const loadQuotes = quotesL.reload;
  const loadCustomers = customersL.reload;
  const loadJobs = jobsL.reload;
  const loadAlerts = alertsL.reload;

  if (loading || !isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f4efe4]">
        <Loader2 className="size-8 animate-spin text-neutral-400" />
      </div>
    );
  }

  /** Run a write, surface any failure instead of dropping it. */
  async function write(action: () => Promise<void>, okText?: string) {
    setBusy(true);
    try {
      await action();
      if (okText) setToast({ kind: "ok", text: okText });
    } catch (err) {
      if (err instanceof ApiError && err.isAuth) {
        window.location.href = "/login";
        return;
      }
      setToast({ kind: "error", text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  async function setQuoteStatus(id: number, status: QuoteStatus) {
    await write(async () => {
      await api(`/api/admin/quotes/${id}`, { method: "PATCH", body: { status } });
      loadQuotes(); loadOverview();
    });
  }

  async function openCustomer(id: number) {
    setCustomerError(null);
    try {
      const d = await api<{ customer: Customer; visits: Job[] }>(`/api/admin/customers/${id}`);
      setSelectedCustomer({ ...d.customer, visits: d.visits });
    } catch (err) {
      setSelectedCustomer(null);
      setCustomerError({ id, message: errorMessage(err) });
    }
  }

  async function saveContract(contractId: number, patch: Record<string, unknown>) {
    await write(async () => {
      await api(`/api/admin/contracts/${contractId}`, { method: "PATCH", body: patch });
      if (selectedCustomer) await openCustomer(selectedCustomer.id);
    }, "Contract saved");
  }

  async function createJob(e: React.FormEvent) {
    e.preventDefault();
    if (!jobForm.property_id) return;
    await write(async () => {
      await api("/api/admin/jobs", {
        method: "POST",
        body: { ...jobForm, property_id: Number(jobForm.property_id), scheduled_for: jobForm.scheduled_for || null },
      });
      setJobForm({ ...jobForm, scheduled_for: "" });
      loadJobs(); loadOverview();
    }, "Job created");
  }

  async function setJobStatus(id: number, status: JobStatus, extra?: { photo_url?: string | null; gps_note?: string | null }) {
    await write(async () => {
      await api(`/api/admin/jobs/${id}`, { method: "PATCH", body: { status, ...extra } });
      loadJobs(); loadOverview();
    });
  }

  /**
   * Clearing a job used to silently stamp on a stock photo and the words "GPS verified on
   * site" — a claim nobody had made. Dispatch now has to supply the real proof, and both
   * fields stay empty if they don't.
   */
  async function clearJob(id: number) {
    await write(async () => {
      await api(`/api/admin/jobs/${id}`, {
        method: "PATCH",
        body: {
          status: "cleared",
          photo_url: closeout.photo.trim() || null,
          gps_note: closeout.note.trim() || null,
        },
      });
      loadJobs(); loadOverview();
      setClosingJob(null);
      setCloseout({ photo: "", note: "" });
    }, "Visit closed out");
  }

  async function postAlert(e: React.FormEvent) {
    e.preventDefault();
    if (!alertForm.title.trim() || !alertForm.message.trim()) return;
    await write(async () => {
      await api("/api/admin/alerts", { method: "POST", body: alertForm });
      setAlertForm({ title: "", message: "", severity: "info" });
      loadAlerts();
    }, "Alert sent to all customers");
  }

  const allProperties = (customers ?? []).flatMap((c) =>
    c.properties.map((p) => ({ id: p.id, label: `${c.name} — ${p.address}, ${p.city}` }))
  );

  return (
    <main className="min-h-screen bg-[#f4efe4] text-neutral-900">
      <header className="sticky top-0 z-40 border-b border-black/5 bg-[#0d1726] text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
          <a href="/" className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-lg text-white" style={{ background: ICE }}>
              <Snowflake className="size-4" />
            </span>
            <span className="font-display text-lg font-semibold">National Snow</span>
            <span className="font-mono2 rounded-full bg-white/10 px-2.5 py-1 text-[9px] uppercase tracking-[0.2em] text-white/70 ring-1 ring-white/15">
              Admin console
            </span>
          </a>
          <div className="flex items-center gap-3">
            <span className="hidden items-center gap-1.5 text-sm text-white/60 sm:flex">
              <ShieldCheck className="size-4" style={{ color: "#8cc2ff" }} /> {user.name}
            </span>
            <button
              onClick={async () => { await logout(); window.location.href = "/"; }}
              className="font-mono2 flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-2 text-[11px] uppercase tracking-[0.16em] text-white/80 ring-1 ring-white/15 hover:bg-white/15"
            >
              <LogOut className="size-3.5" /> Sign out
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <nav className="mb-8 flex gap-1.5 overflow-x-auto rounded-2xl bg-white p-1.5 ring-1 ring-black/5">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-medium transition ${
                tab === t.id ? "text-white shadow" : "text-neutral-500 hover:bg-neutral-50 hover:text-neutral-900"
              }`}
              style={tab === t.id ? { background: NAVY } : undefined}
            >
              <t.icon className="size-4" />
              {t.label}
              {t.id === "quotes" && quotes && quotes.filter((q) => q.status === "new").length > 0 && (
                <span className="flex size-5 items-center justify-center rounded-full text-[10px] font-bold text-white" style={{ background: ICE }}>
                  {quotes.filter((q) => q.status === "new").length}
                </span>
              )}
            </button>
          ))}
        </nav>

        {tab === "overview" && (
          <LoadState
            loading={overviewL.loading}
            error={overviewL.error}
            data={overview}
            reload={overviewL.reload}
            loadingLabel="Loading today's numbers…"
          >
            {(ov) => (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {(
                [
                  ["Customers", ov.stats.customers, Users],
                  ["Properties", ov.stats.properties, Building2],
                  ["Active contracts", ov.stats.activeContracts, FileText],
                  ["Jobs today", ov.stats.jobsToday, Truck],
                  ["New quotes", ov.stats.newQuotes, Mail],
                ] as [string, number, typeof Users][]
              ).map(([label, value, Icon]) => (
                <div key={label} className="rounded-2xl bg-white p-5 ring-1 ring-black/5">
                  <Icon className="size-5" style={{ color: ICE }} />
                  <p className="font-display mt-3 text-3xl">{value}</p>
                  <p className="font-mono2 mt-1 text-[10px] uppercase tracking-[0.18em] text-neutral-400">{label}</p>
                </div>
              ))}
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-2xl bg-white p-6 ring-1 ring-black/5">
                <p className="font-mono2 text-[10px] uppercase tracking-[0.22em] text-neutral-400">Recent jobs</p>
                <div className="mt-4 space-y-3">
                  {ov.recentVisits.slice(0, 5).map((v) => (
                    <div key={v.id} className="flex items-center justify-between gap-3 border-b border-neutral-100 pb-3 last:border-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{v.service} — {v.customer_name}</p>
                        <p className="text-xs text-neutral-400">{v.address}, {v.city} · {fmtDate(v.scheduled_for ?? v.cleared_at ?? v.created_at, true)}</p>
                      </div>
                      <span className="font-mono2 shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-white" style={{ background: jobColors[v.status] }}>
                        {v.status.replace("_", " ")}
                      </span>
                    </div>
                  ))}
                  {ov.recentVisits.length === 0 && (
                    <p className="py-2 text-sm text-neutral-500">No jobs dispatched yet — create one from Dispatch &amp; jobs.</p>
                  )}
                </div>
              </div>
              <div className="rounded-2xl bg-white p-6 ring-1 ring-black/5">
                <p className="font-mono2 text-[10px] uppercase tracking-[0.22em] text-neutral-400">Latest quote requests</p>
                <div className="mt-4 space-y-3">
                  {ov.recentQuotes.slice(0, 5).map((q) => (
                    <div key={q.id} className="flex items-center justify-between gap-3 border-b border-neutral-100 pb-3 last:border-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          {quoteName(q)} — {q.service ?? "General"}
                        </p>
                        <p className="text-xs text-neutral-400">{q.city ?? "GTA"} · {fmtDate(q.created_at, true)}</p>
                      </div>
                      <span className="font-mono2 shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-white" style={{ background: quoteColors[q.status] }}>
                        {q.status}
                      </span>
                    </div>
                  ))}
                  {ov.recentQuotes.length === 0 && (
                    <p className="py-2 text-sm text-neutral-500">Nothing in the inbox yet.</p>
                  )}
                </div>
              </div>
            </div>
          </div>
            )}
          </LoadState>
        )}

        {tab === "quotes" && (
          <div className="space-y-4">
            <div className="flex items-end justify-between">
              <div>
                <h2 className="font-display text-2xl">Quotes inbox</h2>
                <p className="mt-1 text-sm text-neutral-500">Every landing-page quote request lands here.</p>
              </div>
              <span className="font-mono2 rounded-full bg-white px-3.5 py-1.5 text-[11px] uppercase tracking-[0.14em] text-neutral-500 ring-1 ring-black/5">
                {quotes?.filter((q) => q.status === "new").length ?? 0} new
              </span>
            </div>
            <LoadState
              loading={quotesL.loading}
              error={quotesL.error}
              data={quotes}
              reload={quotesL.reload}
              rows={3}
              isEmpty={(qs) => qs.length === 0}
              empty={<EmptyBlock title="Inbox zero. Nice." hint="New requests from the site land here the moment someone submits the quote form." icon={Mail} />}
            >
              {(qs) => (
                <div className="space-y-4">
            {qs.map((q) => (
              <div key={q.id} className="rounded-2xl bg-white p-6 ring-1 ring-black/5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-lg font-semibold">
                      {quoteName(q)}
                      {!q.name?.trim() && (
                        <span className="font-mono2 ml-2 align-middle text-[10px] font-medium uppercase tracking-[0.14em] text-neutral-400">
                          no name given
                        </span>
                      )}
                    </p>
                    <p className="text-sm text-neutral-500">
                      <a href={`mailto:${q.email}`} className="underline decoration-neutral-300 underline-offset-2 hover:decoration-neutral-500">
                        {q.email}
                      </a>
                      {q.phone ? (
                        <>
                          {" · "}
                          <a href={`tel:${q.phone.replace(/[^\d+]/g, "")}`} className="underline decoration-neutral-300 underline-offset-2 hover:decoration-neutral-500">
                            {q.phone}
                          </a>
                        </>
                      ) : null}
                    </p>
                    {(q.address || q.city) && (
                      <p className="mt-1 text-sm text-neutral-500">{q.address}{q.city ? `${q.address ? ", " : ""}${q.city}` : ""}</p>
                    )}
                  </div>
                  <span className="font-mono2 rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-white" style={{ background: quoteColors[q.status] }}>
                    {q.status}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {q.service && <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs text-neutral-600">{q.service}</span>}
                  {q.property_type && <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs text-neutral-600">{q.property_type}</span>}
                  <span className="font-mono2 rounded-full bg-neutral-100 px-3 py-1 text-[11px] text-neutral-400">{fmtDate(q.created_at, true)}</span>
                </div>
                {q.message && <p className="mt-3 rounded-xl bg-[#fdfaf3] p-4 text-sm text-neutral-700 ring-1 ring-black/5">{q.message}</p>}
                <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label={`Set status for ${quoteName(q)}`}>
                  {QUOTE_STATUSES.map((s) => (
                    <button
                      key={s}
                      onClick={() => setQuoteStatus(q.id, s)}
                      aria-pressed={q.status === s}
                      title={QUOTE_STATUS_HINTS[s]}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize transition focus-visible:outline-2 focus-visible:outline-offset-2 ${
                        q.status === s ? "text-white" : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"
                      }`}
                      style={q.status === s ? { background: quoteColors[s], outlineColor: quoteColors[s] } : { outlineColor: ICE }}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            ))}
                </div>
              )}
            </LoadState>
          </div>
        )}

        {tab === "customers" && (
          <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
            <div className="space-y-3">
              <h2 className="font-display text-2xl">Customers</h2>
              <LoadState
                loading={customersL.loading}
                error={customersL.error}
                data={customers}
                reload={customersL.reload}
                rows={3}
                isEmpty={(cs) => cs.length === 0}
                empty={<EmptyBlock title="No customers yet" hint="Accounts appear here as soon as someone signs up through the portal." icon={Users} />}
              >
                {(cs) => (
                  <div className="space-y-3">
              {cs.map((c) => (
                <button
                  key={c.id}
                  onClick={() => openCustomer(c.id)}
                  className={`w-full rounded-2xl bg-white p-5 text-left ring-1 transition hover:shadow-md ${
                    selectedCustomer?.id === c.id ? "ring-2" : "ring-black/5"
                  }`}
                  style={selectedCustomer?.id === c.id ? { boxShadow: `0 0 0 2px ${ICE}` } : undefined}
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-semibold">{c.name}</p>
                    <span className="font-mono2 text-[10px] uppercase tracking-[0.14em] text-neutral-400">
                      {c.contracts.filter((k) => k.status === "active").length > 0 ? "Active" : "No contract"}
                    </span>
                  </div>
                  <p className="mt-0.5 text-sm text-neutral-500">{c.email}</p>
                  <p className="mt-1 text-xs text-neutral-400">
                    {c.properties.length} propert{c.properties.length === 1 ? "y" : "ies"} · joined {fmtDate(c.created_at)}
                  </p>
                </button>
              ))}
                  </div>
                )}
              </LoadState>
            </div>

            <div>
              {customerError ? (
                <ErrorBlock error={customerError.message} onRetry={() => openCustomer(customerError.id)} />
              ) : !selectedCustomer ? (
                <div className="flex h-full min-h-64 items-center justify-center rounded-2xl bg-white/60 text-sm text-neutral-400 ring-1 ring-black/5">
                  Select a customer to manage their account
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="rounded-2xl bg-white p-6 ring-1 ring-black/5">
                    <p className="text-lg font-semibold">{selectedCustomer.name}</p>
                    <p className="text-sm text-neutral-500">{selectedCustomer.email}{selectedCustomer.phone ? ` · ${selectedCustomer.phone}` : ""}</p>
                    <div className="mt-4 space-y-2">
                      {selectedCustomer.properties.map((p) => (
                        <div key={p.id} className="flex items-center gap-3 rounded-xl bg-[#fdfaf3] px-4 py-3 ring-1 ring-black/5">
                          <Building2 className="size-4 shrink-0" style={{ color: ICE }} />
                          <div>
                            <p className="text-sm font-medium">{p.label}</p>
                            <p className="text-xs text-neutral-500">{p.address}, {p.city} · {p.property_type}</p>
                          </div>
                        </div>
                      ))}
                      {selectedCustomer.properties.length === 0 && <p className="text-sm text-neutral-400">No properties on file.</p>}
                    </div>
                  </div>

                  {selectedCustomer.contracts.map((k) => (
                    <div key={k.id} className="rounded-2xl bg-white p-6 ring-1 ring-black/5">
                      <div className="flex items-center justify-between">
                        <p className="font-mono2 text-[10px] uppercase tracking-[0.22em] text-neutral-400">Contract · {k.property_address}</p>
                        <span
                          className="font-mono2 rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-white"
                          style={{ background: isContractStatus(k.status) ? CONTRACT_STATUS_COLORS[k.status] : "#6b6255" }}
                        >
                          {k.status}
                        </span>
                      </div>
                      <div className="mt-4 grid grid-cols-2 gap-3">
                        <Field label="Plan">
                          <input className={inputCls} defaultValue={k.plan} onBlur={(e) => e.target.value !== k.plan && saveContract(k.id, { plan: e.target.value })} />
                        </Field>
                        <Field label="Season">
                          <input className={inputCls} defaultValue={k.season} onBlur={(e) => e.target.value !== k.season && saveContract(k.id, { season: e.target.value })} />
                        </Field>
                        <Field label="Trigger (cm)">
                          <input className={inputCls} type="number" defaultValue={k.trigger_cm} onBlur={(e) => Number(e.target.value) !== k.trigger_cm && saveContract(k.id, { trigger_cm: Number(e.target.value) })} />
                        </Field>
                        <Field label="Response (hrs)">
                          <input className={inputCls} type="number" defaultValue={k.response_hrs} onBlur={(e) => Number(e.target.value) !== k.response_hrs && saveContract(k.id, { response_hrs: Number(e.target.value) })} />
                        </Field>
                        <Field label="Season price ($ CAD)">
                          <input className={inputCls} type="number" defaultValue={k.price_cents / 100} onBlur={(e) => Number(e.target.value) * 100 !== k.price_cents && saveContract(k.id, { price_cents: Math.round(Number(e.target.value) * 100) })} />
                        </Field>
                        <Field label="Status">
                          <select className={inputCls} value={k.status} onChange={(e) => saveContract(k.id, { status: e.target.value })}>
                            {CONTRACT_STATUSES.map((s) => <option key={s}>{s}</option>)}
                          </select>
                        </Field>
                      </div>
                    </div>
                  ))}

                  <div className="rounded-2xl bg-white p-6 ring-1 ring-black/5">
                    <p className="font-mono2 text-[10px] uppercase tracking-[0.22em] text-neutral-400">Visit history</p>
                    <div className="mt-3 space-y-2">
                      {selectedCustomer.visits.map((v) => (
                        <div key={v.id} className="flex items-center justify-between gap-3 rounded-xl bg-neutral-50 px-4 py-2.5">
                          <div>
                            <p className="text-sm font-medium">{v.service}</p>
                            <p className="text-xs text-neutral-400">{fmtDate(v.scheduled_for ?? v.cleared_at ?? v.created_at, true)}</p>
                          </div>
                          <span className="font-mono2 rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-white" style={{ background: jobColors[v.status] }}>
                            {v.status.replace("_", " ")}
                          </span>
                        </div>
                      ))}
                      {selectedCustomer.visits.length === 0 && <p className="text-sm text-neutral-400">No visits yet.</p>}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {tab === "jobs" && (
          <div className="grid gap-6 lg:grid-cols-[1fr_1.6fr]">
            <form onSubmit={createJob} className="h-fit space-y-4 rounded-2xl bg-white p-6 ring-1 ring-black/5">
              <p className="font-mono2 text-[10px] uppercase tracking-[0.22em] text-neutral-400">Dispatch a crew</p>
              <Field label="Property">
                <select className={inputCls} value={jobForm.property_id} onChange={(e) => setJobForm({ ...jobForm, property_id: e.target.value })} required>
                  <option value="">Select a property…</option>
                  {allProperties.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                </select>
              </Field>
              <Field label="Service">
                <select className={inputCls} value={jobForm.service} onChange={(e) => setJobForm({ ...jobForm, service: e.target.value })}>
                  {["Plow + shovel visit", "Sidewalk clearing", "De-ice treatment", "Emergency clearing", "Contract check-in"].map((s) => <option key={s}>{s}</option>)}
                </select>
              </Field>
              <Field label="Crew">
                <select className={inputCls} value={jobForm.crew} onChange={(e) => setJobForm({ ...jobForm, crew: e.target.value })}>
                  {["Route 4 — Etobicoke crew", "Route 6 — Marc's crew", "Route 9 — North York crew", "Route 12 — East crew"].map((s) => <option key={s}>{s}</option>)}
                </select>
              </Field>
              <Field label="Scheduled for">
                <input className={inputCls} type="datetime-local" value={jobForm.scheduled_for} onChange={(e) => setJobForm({ ...jobForm, scheduled_for: e.target.value })} />
              </Field>
              <button type="submit" disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white disabled:opacity-60" style={{ background: ICE }}>
                {busy ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
                Create job
              </button>
            </form>

            <div className="space-y-3">
              <h2 className="font-display text-2xl">Job board</h2>
              <LoadState
                loading={jobsL.loading}
                error={jobsL.error}
                data={jobs}
                reload={jobsL.reload}
                rows={3}
                isEmpty={(js) => js.length === 0}
                empty={<EmptyBlock title="No jobs on the board" hint="Dispatch a crew using the form on the left and the visit will show up here." icon={Truck} />}
              >
                {(js) => (
                  <div className="space-y-3">
              {js.map((j) => (
                <div key={j.id} className="rounded-2xl bg-white p-5 ring-1 ring-black/5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold">{j.service}</p>
                      <p className="text-sm text-neutral-500">{j.customer_name} — {j.address}, {j.city}</p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-neutral-400">
                        <CalendarClock className="size-3.5" /> {fmtDate(j.scheduled_for ?? j.created_at, true)} · {j.crew ?? "Unassigned"}
                      </p>
                    </div>
                    <span className="font-mono2 rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-white" style={{ background: jobColors[j.status] }}>
                      {j.status.replace("_", " ")}
                    </span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={`Status for job ${j.id}`}>
                    {JOB_STATUSES.map((s) => (
                      <button
                        key={s}
                        onClick={() =>
                          s === "cleared"
                            ? (setClosingJob(j.id),
                              // Only carry over existing proof when re-editing an already
                              // cleared job. On an en-route job `gps_note` holds the crew's
                              // progress note ("4 stops away"), which is not proof of service.
                              setCloseout(
                                j.status === "cleared"
                                  ? { photo: j.photo_url ?? "", note: j.gps_note ?? "" }
                                  : { photo: "", note: "" }
                              ))
                            : setJobStatus(j.id, s)
                        }
                        aria-pressed={j.status === s}
                        className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize transition focus-visible:outline-2 focus-visible:outline-offset-2 ${
                          j.status === s ? "text-white" : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"
                        }`}
                        style={j.status === s ? { background: jobColors[s] } : undefined}
                      >
                        {s === "cleared" && <CheckCircle2 className="mr-1 inline size-3" />}
                        {s.replace("_", " ")}
                      </button>
                    ))}
                  </div>

                  {/* Proof of service, if dispatch attached any. */}
                  {(j.photo_url || j.gps_note) && closingJob !== j.id && (
                    <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl bg-[#fdfaf3] p-3 ring-1 ring-black/5">
                      {j.photo_url && (
                        <img src={j.photo_url} alt={`Proof of service at ${j.address}`} className="size-16 shrink-0 rounded-lg object-cover ring-1 ring-black/10" />
                      )}
                      <div className="min-w-0">
                        <p className="font-mono2 text-[10px] uppercase tracking-[0.18em] text-neutral-400">Proof of service</p>
                        <p className="text-sm text-neutral-600">{j.gps_note || "Photo attached, no location note."}</p>
                      </div>
                    </div>
                  )}

                  {closingJob === j.id && (
                    <div className="mt-3 space-y-3 rounded-xl bg-[#fdfaf3] p-4 ring-1 ring-black/5">
                      <p className="font-mono2 text-[10px] uppercase tracking-[0.22em] text-neutral-400">Close out the visit</p>
                      <div>
                        <span className="font-mono2 text-[10px] uppercase tracking-[0.18em] text-neutral-400">Proof photo</span>
                        <div className="mt-1.5 flex flex-wrap gap-2">
                          {PROOF_PHOTOS.map((p) => (
                            <button
                              key={p}
                              type="button"
                              onClick={() => setCloseout((c) => ({ ...c, photo: c.photo === p ? "" : p }))}
                              aria-pressed={closeout.photo === p}
                              aria-label={`Use ${p.split("/").pop()} as proof photo`}
                              className="rounded-lg ring-offset-2 transition focus-visible:outline-2 focus-visible:outline-offset-2"
                              style={{ boxShadow: closeout.photo === p ? `0 0 0 2px ${ICE}` : "0 0 0 1px rgba(0,0,0,.1)" }}
                            >
                              <img src={p} alt="" className="size-14 rounded-lg object-cover" />
                            </button>
                          ))}
                        </div>
                        <input
                          className={`${inputCls} mt-2`}
                          value={closeout.photo}
                          onChange={(e) => setCloseout((c) => ({ ...c, photo: e.target.value }))}
                          placeholder="…or paste a photo URL from the crew"
                        />
                      </div>
                      <Field label="Location note (optional)">
                        <input
                          className={inputCls}
                          value={closeout.note}
                          onChange={(e) => setCloseout((c) => ({ ...c, note: e.target.value }))}
                          placeholder="e.g. Crew GPS ping 06:12, driveway + walkway"
                        />
                      </Field>
                      <p className="text-xs text-neutral-500">
                        Leave both blank to close the job without proof — the customer will see the visit with no photo.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => clearJob(j.id)}
                          disabled={busy}
                          className="flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
                          style={{ background: jobColors.cleared }}
                        >
                          {busy ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
                          Mark cleared
                        </button>
                        <button
                          type="button"
                          onClick={() => setClosingJob(null)}
                          className="rounded-xl bg-neutral-100 px-4 py-2.5 text-sm font-semibold text-neutral-600 hover:bg-neutral-200"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
                  </div>
                )}
              </LoadState>
            </div>
          </div>
        )}

        {tab === "alerts" && (
          <div className="grid gap-6 lg:grid-cols-[1fr_1.6fr]">
            <form onSubmit={postAlert} className="h-fit space-y-4 rounded-2xl bg-white p-6 ring-1 ring-black/5">
              <p className="font-mono2 text-[10px] uppercase tracking-[0.22em] text-neutral-400">Broadcast to all customers</p>
              <Field label="Title">
                <input className={inputCls} value={alertForm.title} onChange={(e) => setAlertForm({ ...alertForm, title: e.target.value })} placeholder="Snowfall warning — Thu overnight" required />
              </Field>
              <Field label="Message">
                <textarea className={`${inputCls} min-h-28`} value={alertForm.message} onChange={(e) => setAlertForm({ ...alertForm, message: e.target.value })} placeholder="12–15 cm expected…" required />
              </Field>
              <Field label="Severity">
                <select className={inputCls} value={alertForm.severity} onChange={(e) => setAlertForm({ ...alertForm, severity: e.target.value })}>
                  <option value="info">Info</option>
                  <option value="warning">Warning</option>
                </select>
              </Field>
              <button type="submit" disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white disabled:opacity-60" style={{ background: NAVY }}>
                {busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                Send alert
              </button>
            </form>

            <div className="space-y-3">
              <h2 className="font-display text-2xl">Sent alerts</h2>
              <LoadState
                loading={alertsL.loading}
                error={alertsL.error}
                data={alerts}
                reload={alertsL.reload}
                rows={2}
                isEmpty={(as_) => as_.length === 0}
                empty={<EmptyBlock title="No alerts sent yet" hint="Broadcasts appear in every customer's portal under Alerts." icon={Bell} />}
              >
                {(as_) => (
                  <div className="space-y-3">
              {as_.map((a) => (
                <div key={a.id} className="flex items-start gap-4 rounded-2xl bg-white p-5 ring-1 ring-black/5">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl text-white" style={{ background: a.severity === "warning" ? "#d97706" : ICE }}>
                    <Bell className="size-5" />
                  </span>
                  <div className="flex-1">
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-semibold">{a.title}</p>
                      <div className="flex items-center gap-2">
                        <span className="font-mono2 text-[10px] uppercase tracking-[0.14em] text-neutral-400">{fmtDate(a.created_at)}</span>
                        <button
                          onClick={() =>
                            write(async () => {
                              await api(`/api/admin/alerts/${a.id}`, { method: "DELETE" });
                              loadAlerts();
                            }, "Alert deleted")
                          }
                          className="rounded-full p-1.5 text-neutral-400 hover:bg-red-50 hover:text-red-500"
                          title="Delete alert"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    </div>
                    <p className="mt-1 text-sm text-neutral-600">{a.message}</p>
                  </div>
                </div>
              ))}
                  </div>
                )}
              </LoadState>
            </div>
          </div>
        )}
      </div>

      {/*
        Every write in this console used to be fire-and-forget: a 400 or a dropped connection
        left the UI unchanged with no explanation. Results land here instead.
      */}
      {toast && (
        <div
          role={toast.kind === "error" ? "alert" : "status"}
          aria-live={toast.kind === "error" ? "assertive" : "polite"}
          className="fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-md items-start gap-3 rounded-2xl px-4 py-3.5 text-sm text-white shadow-2xl sm:right-6 sm:left-auto sm:mx-0"
          style={{ background: toast.kind === "error" ? "#b3261e" : "#1b7a3d" }}
        >
          {toast.kind === "error" ? (
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          ) : (
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
          )}
          <p className="flex-1">{toast.text}</p>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss"
            className="-m-1 rounded-full p-1 text-white/70 transition hover:bg-white/15 hover:text-white"
          >
            <X className="size-4" />
          </button>
        </div>
      )}
    </main>
  );
}
