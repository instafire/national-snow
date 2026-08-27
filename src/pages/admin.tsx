import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Bell,
  Building2,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  Copy,
  FileText,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  Plus,
  Send,
  ShieldCheck,
  Snowflake,
  Trash2,
  Truck,
  UserPlus,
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
import { fmtDate } from "@/lib/dates";
import { useDocumentHead } from "@/lib/head";


type Quote = {
  id: number; name: string | null; email: string; phone: string | null; address: string | null;
  city: string | null; property_type: string | null; service: string | null; message: string | null;
  status: QuoteStatus; admin_notes: string | null; created_at: string;
};
type Customer = {
  id: number; name: string; email: string; phone: string | null; created_at: string;
  properties: { id: number; label: string; address: string; city: string; property_type: string }[];
  contracts: { id: number; property_id: number; plan: string; season: string; trigger_cm: number; response_hrs: number; status: string; price_cents: number; start_date: string | null; end_date: string | null; property_address: string | null }[];
};
type Job = {
  id: number; service: string; status: JobStatus;
  crew: string | null; scheduled_for: string | null; cleared_at: string | null;
  photo_url: string | null; gps_note: string | null; created_at: string;
  customer_name: string; customer_email: string; label: string; address: string; city: string;
};
type AlertItem = { id: number; title: string; message: string; severity: string; created_at: string };
type PendingReset = { user_id: number; name: string; email: string; created_at: string; url: string };
type Overview = {
  stats: { customers: number; properties: number; activeContracts: number; jobsToday: number; newQuotes: number };
  recentVisits: (Job & { customer_name: string })[];
  recentQuotes: Quote[];
  pendingResets: PendingReset[];
};

const TABS = [
  { id: "overview", label: "Overview", icon: Building2 },
  { id: "quotes", label: "Quotes inbox", icon: Mail },
  { id: "customers", label: "Customers", icon: Users },
  { id: "jobs", label: "Dispatch & jobs", icon: Truck },
  { id: "alerts", label: "Alerts", icon: Bell },
] as const;

const PROOF_PHOTOS = ["/images/driveway-after.webp", "/images/work-1.webp", "/images/work-2.webp", "/images/work-3.webp", "/images/hero-day.webp"];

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

const PROPERTY_TYPES = ["residential", "commercial", "industrial", "institutional"] as const;

const BLANK_CUSTOMER = { name: "", email: "", phone: "", label: "Home", address: "", city: "", property_type: "residential" };
const BLANK_PROPERTY = { label: "Home", address: "", city: "", property_type: "residential", notes: "" };
const BLANK_CONTRACT = {
  property_id: "",
  plan: "Seasonal",
  season: "Nov–Apr",
  trigger_cm: "5",
  response_hrs: "2",
  price: "",
  status: "active",
  start_date: "",
  end_date: "",
};

/**
 * A one-time link the admin has to get into a customer's hands — the setup link for an
 * account created on their behalf, or a reset for someone locked out.
 *
 * Copy is the primary action because reading a 64-character token down a phone line is not a
 * plan. The warning is not decoration: this link sets a password without asking for the old
 * one, so the only thing standing between it and an account takeover is the admin checking
 * who they are talking to first.
 */
function LinkHandoff({ title, url, onDone }: { title: string; url: string; onDone: () => void }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard access needs a secure context and can be blocked outright. Selecting the
      // text is a worse experience but it is never a dead end.
      const el = document.getElementById("handoff-url") as HTMLInputElement | null;
      el?.select();
    }
  }

  return (
    <div className="rounded-2xl p-5 ring-1 ring-black/5" style={{ background: "#eef4fc" }}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <KeyRound className="mt-0.5 size-4 shrink-0" style={{ color: ICE }} />
          <div>
            <p className="text-sm font-semibold">{title}</p>
            <p className="mt-0.5 text-xs text-neutral-500">
              Confirm who you're talking to before you send this — it sets their password without
              asking for the old one. It works once, then it's dead.
            </p>
          </div>
        </div>
        <button type="button" onClick={onDone} aria-label="Dismiss link" className="-m-1 rounded-full p-1 text-neutral-400 hover:bg-black/5 hover:text-neutral-700">
          <X className="size-4" />
        </button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <input id="handoff-url" readOnly value={url} onFocus={(e) => e.target.select()} className={`${inputCls} font-mono2 min-w-0 flex-1 text-[11px]`} />
        <button
          type="button"
          onClick={copy}
          className="flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white"
          style={{ background: copied ? "#1b7a3d" : ICE }}
        >
          {copied ? <CheckCircle2 className="size-4" /> : <Copy className="size-4" />}
          {copied ? "Copied" : "Copy link"}
        </button>
      </div>
    </div>
  );
}

/** A create form that stays folded away until it is wanted, so the lists stay readable. */
function Disclosure({
  open,
  onToggle,
  label,
  icon: Icon,
  children,
}: {
  open: boolean;
  onToggle: () => void;
  label: string;
  icon: typeof Plus;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl bg-white ring-1 ring-black/5">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center gap-2.5 px-5 py-4 text-left text-sm font-semibold text-neutral-700 hover:text-neutral-900"
      >
        <Icon className="size-4" style={{ color: ICE }} />
        <span className="flex-1">{label}</span>
        <ChevronDown className={`size-4 text-neutral-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && <div className="border-t border-neutral-100 p-5">{children}</div>}
    </div>
  );
}

function SubmitRow({ busy, label }: { busy: boolean; label: string }) {
  return (
    <button
      type="submit"
      disabled={busy}
      className="mt-1 flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white disabled:opacity-60"
      style={{ background: ICE }}
    >
      {busy ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
      {label}
    </button>
  );
}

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

  /** The one-time setup/reset link a create or reset action just produced. */
  const [handoff, setHandoff] = useState<{ title: string; url: string } | null>(null);
  const [newCustomerOpen, setNewCustomerOpen] = useState(false);
  const [newCustomer, setNewCustomer] = useState(BLANK_CUSTOMER);
  const [newPropOpen, setNewPropOpen] = useState(false);
  const [newProp, setNewProp] = useState(BLANK_PROPERTY);
  const [newContractOpen, setNewContractOpen] = useState(false);
  const [newContract, setNewContract] = useState(BLANK_CONTRACT);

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
    // Fold the create forms away when switching customers, or a half-typed property would
    // silently be filed against whoever was clicked next.
    setNewPropOpen(false);
    setNewContractOpen(false);
    setNewProp(BLANK_PROPERTY);
    setNewContract(BLANK_CONTRACT);
    try {
      const d = await api<{ customer: Customer; visits: Job[] }>(`/api/admin/customers/${id}`);
      setSelectedCustomer({ ...d.customer, visits: d.visits });
    } catch (err) {
      setSelectedCustomer(null);
      setCustomerError({ id, message: errorMessage(err) });
    }
  }

  /** Refetch the selected customer without resetting the forms around it. */
  async function refreshCustomer(id: number) {
    const d = await api<{ customer: Customer; visits: Job[] }>(`/api/admin/customers/${id}`);
    setSelectedCustomer({ ...d.customer, visits: d.visits });
  }

  async function createCustomer(e: React.FormEvent) {
    e.preventDefault();
    await write(async () => {
      const res = await api<{ id: number; setupUrl: string }>("/api/admin/customers", {
        method: "POST",
        body: {
          name: newCustomer.name,
          email: newCustomer.email,
          phone: newCustomer.phone || null,
          // Address and city travel together — the server only files a property when it has both.
          label: newCustomer.label,
          address: newCustomer.address,
          city: newCustomer.city,
          property_type: newCustomer.property_type,
        },
      });
      setHandoff({ title: `Setup link for ${newCustomer.name}`, url: res.setupUrl });
      setNewCustomer(BLANK_CUSTOMER);
      setNewCustomerOpen(false);
      loadCustomers();
      loadOverview();
      await openCustomer(res.id);
    }, "Customer created");
  }

  async function createProperty(e: React.FormEvent) {
    e.preventDefault();
    const owner = selectedCustomer;
    if (!owner) return;
    await write(async () => {
      await api("/api/admin/properties", { method: "POST", body: { user_id: owner.id, ...newProp } });
      setNewProp(BLANK_PROPERTY);
      setNewPropOpen(false);
      await refreshCustomer(owner.id);
      loadCustomers();
      loadOverview();
    }, "Property added");
  }

  async function createContract(e: React.FormEvent) {
    e.preventDefault();
    const owner = selectedCustomer;
    if (!owner || !newContract.property_id) return;
    await write(async () => {
      await api("/api/admin/contracts", {
        method: "POST",
        body: {
          property_id: Number(newContract.property_id),
          plan: newContract.plan,
          season: newContract.season,
          trigger_cm: Number(newContract.trigger_cm),
          response_hrs: Number(newContract.response_hrs),
          // Dollars in the form, cents in the column. Blank means "price not agreed yet",
          // which is a real state on a contract that has been drawn up but not signed.
          price_cents: newContract.price === "" ? null : Math.round(Number(newContract.price) * 100),
          status: newContract.status,
          start_date: newContract.start_date || null,
          end_date: newContract.end_date || null,
        },
      });
      setNewContract(BLANK_CONTRACT);
      setNewContractOpen(false);
      await refreshCustomer(owner.id);
      loadCustomers();
      loadOverview();
    }, "Contract created");
  }

  async function sendResetLink(id: number, name: string) {
    await write(async () => {
      const res = await api<{ url: string }>(`/api/admin/customers/${id}/reset-link`, { method: "POST" });
      setHandoff({ title: `Password reset link for ${name}`, url: res.url });
      loadOverview();
    });
  }

  async function saveContract(contractId: number, patch: Record<string, unknown>) {
    await write(async () => {
      await api(`/api/admin/contracts/${contractId}`, { method: "PATCH", body: patch });
      // refreshCustomer, not openCustomer: this fires on blur, and openCustomer folds the create
      // forms away — tabbing out of a contract field would have wiped a half-typed new one.
      if (selectedCustomer) await refreshCustomer(selectedCustomer.id);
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

        {/*
          Sits above the tab content rather than inside one tab, because the two things that
          produce a link live on different tabs (create-a-customer on Customers, the reset
          queue on Overview) and it must not vanish if the admin switches tab mid-handoff.
        */}
        {handoff && (
          <div className="mb-6">
            <LinkHandoff title={handoff.title} url={handoff.url} onDone={() => setHandoff(null)} />
          </div>
        )}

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

            {/*
              Password-help queue. Rendered only when it isn't empty, so on a normal morning the
              overview looks exactly as it did — but a customer who asked for a reset can't sit
              unnoticed either, because handing the link over is a human step here. See the
              comment on /auth/forgot in src/server/api.ts.
            */}
            {ov.pendingResets.length > 0 && (
              <div className="rounded-2xl bg-white p-6 ring-1 ring-black/5">
                <div className="flex items-center gap-2.5">
                  <KeyRound className="size-4" style={{ color: ICE }} />
                  <p className="font-mono2 text-[10px] uppercase tracking-[0.22em] text-neutral-400">
                    Waiting on a password reset
                  </p>
                </div>
                <div className="mt-4 space-y-3">
                  {ov.pendingResets.map((r) => (
                    <div key={r.user_id} className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 pb-3 last:border-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{r.name}</p>
                        <p className="truncate text-xs text-neutral-400">{r.email} · asked {fmtDate(r.created_at, true)}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setHandoff({ title: `Password reset link for ${r.name}`, url: r.url })}
                        className="font-mono2 shrink-0 rounded-full px-3.5 py-2 text-[11px] uppercase tracking-[0.14em] text-white"
                        style={{ background: ICE }}
                      >
                        Get link
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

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

              {/*
                Someone who phoned in still needs an account, and until now the only way to get
                one was for the customer to sign up themselves — which meant the office either
                talked them through it or kept them on paper.
              */}
              <Disclosure
                open={newCustomerOpen}
                onToggle={() => setNewCustomerOpen(!newCustomerOpen)}
                label="Add a customer"
                icon={UserPlus}
              >
                <form onSubmit={createCustomer} className="space-y-3">
                  <Field label="Name">
                    <input className={inputCls} value={newCustomer.name} onChange={(e) => setNewCustomer({ ...newCustomer, name: e.target.value })} placeholder="Jordan Beaulieu" required />
                  </Field>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Email">
                      <input className={inputCls} type="email" value={newCustomer.email} onChange={(e) => setNewCustomer({ ...newCustomer, email: e.target.value })} placeholder="jordan@example.com" required />
                    </Field>
                    <Field label="Phone (optional)">
                      <input className={inputCls} type="tel" value={newCustomer.phone} onChange={(e) => setNewCustomer({ ...newCustomer, phone: e.target.value })} placeholder="(416) 555-0142" />
                    </Field>
                  </div>

                  {/*
                    The first property is optional here on purpose. It is almost always known on
                    the phone, so asking now saves a second trip through a different form — but a
                    caller who only wants an account on file shouldn't be blocked on an address.
                    The server files the property only when address and city both arrive.

                    The rule above it is doing real work: without a divider this heading read as
                    the label for the address field below rather than a section break, so the
                    "optional" looked like it applied to the street address alone.
                  */}
                  <p className="font-mono2 mt-5 border-t border-neutral-100 pt-4 text-[10px] uppercase tracking-[0.18em] text-neutral-400">
                    First property — optional
                  </p>
                  <Field label="Street address">
                    <input className={inputCls} value={newCustomer.address} onChange={(e) => setNewCustomer({ ...newCustomer, address: e.target.value })} placeholder="42 Maplewood Dr" />
                  </Field>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <Field label="City">
                      <input className={inputCls} value={newCustomer.city} onChange={(e) => setNewCustomer({ ...newCustomer, city: e.target.value })} placeholder="Etobicoke" />
                    </Field>
                    <Field label="Label">
                      <input className={inputCls} value={newCustomer.label} onChange={(e) => setNewCustomer({ ...newCustomer, label: e.target.value })} placeholder="Home" />
                    </Field>
                    <Field label="Type">
                      <select className={inputCls} value={newCustomer.property_type} onChange={(e) => setNewCustomer({ ...newCustomer, property_type: e.target.value })}>
                        {PROPERTY_TYPES.map((t) => <option key={t}>{t}</option>)}
                      </select>
                    </Field>
                  </div>

                  <p className="rounded-xl bg-neutral-50 px-3.5 py-2.5 text-xs leading-relaxed text-neutral-500">
                    No password is set here. You'll get a one-time setup link to pass on so they
                    choose their own.
                  </p>
                  <SubmitRow busy={busy} label="Create customer" />
                </form>
              </Disclosure>

              <LoadState
                loading={customersL.loading}
                error={customersL.error}
                data={customers}
                reload={customersL.reload}
                rows={3}
                isEmpty={(cs) => cs.length === 0}
                empty={<EmptyBlock title="No customers yet" hint="Accounts appear here as soon as someone signs up through the portal — or add one yourself with the form above." icon={Users} />}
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
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-lg font-semibold">{selectedCustomer.name}</p>
                        <p className="text-sm text-neutral-500">{selectedCustomer.email}{selectedCustomer.phone ? ` · ${selectedCustomer.phone}` : ""}</p>
                      </div>
                      {/*
                        For the call that starts "I can't get in." Deliberately not automatic:
                        minting a link is minting a password bypass, so it happens when a person
                        decides it should, and the copy on the panel says to verify who's asking.
                      */}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => sendResetLink(selectedCustomer.id, selectedCustomer.name)}
                        className="font-mono2 flex shrink-0 items-center gap-1.5 rounded-full border border-neutral-200 px-3.5 py-2 text-[11px] uppercase tracking-[0.14em] text-neutral-600 transition hover:border-neutral-400 hover:text-neutral-900 disabled:opacity-60"
                      >
                        <KeyRound className="size-3.5" /> Reset link
                      </button>
                    </div>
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

                  <Disclosure
                    open={newPropOpen}
                    onToggle={() => setNewPropOpen(!newPropOpen)}
                    label={`Add a property for ${selectedCustomer.name.split(" ")[0]}`}
                    icon={Building2}
                  >
                    <form onSubmit={createProperty} className="space-y-3">
                      <Field label="Street address">
                        <input className={inputCls} value={newProp.address} onChange={(e) => setNewProp({ ...newProp, address: e.target.value })} placeholder="1180 Lakeshore Plaza" required />
                      </Field>
                      <div className="grid gap-3 sm:grid-cols-3">
                        <Field label="City">
                          <input className={inputCls} value={newProp.city} onChange={(e) => setNewProp({ ...newProp, city: e.target.value })} placeholder="Mississauga" required />
                        </Field>
                        <Field label="Label">
                          <input className={inputCls} value={newProp.label} onChange={(e) => setNewProp({ ...newProp, label: e.target.value })} placeholder="Home" />
                        </Field>
                        <Field label="Type">
                          <select className={inputCls} value={newProp.property_type} onChange={(e) => setNewProp({ ...newProp, property_type: e.target.value })}>
                            {PROPERTY_TYPES.map((t) => <option key={t}>{t}</option>)}
                          </select>
                        </Field>
                      </div>
                      <Field label="Crew notes (optional)">
                        <input className={inputCls} value={newProp.notes} onChange={(e) => setNewProp({ ...newProp, notes: e.target.value })} placeholder="Corner lot — salt the side walkway too" />
                      </Field>
                      <SubmitRow busy={busy} label="Add property" />
                    </form>
                  </Disclosure>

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

                  <Disclosure
                    open={newContractOpen}
                    onToggle={() => setNewContractOpen(!newContractOpen)}
                    label="Draw up a contract"
                    icon={FileText}
                  >
                    {selectedCustomer.properties.length === 0 ? (
                      <p className="text-sm text-neutral-500">
                        A contract is attached to a property, so add one above first.
                      </p>
                    ) : (
                      <form onSubmit={createContract} className="space-y-3">
                        <Field label="Property">
                          <select
                            className={inputCls}
                            value={newContract.property_id}
                            onChange={(e) => setNewContract({ ...newContract, property_id: e.target.value })}
                            required
                          >
                            <option value="">Select a property…</option>
                            {/*
                              Only this customer's properties, and a property that already has a
                              live contract is shown but not selectable — the server rejects a
                              second active one, and a disabled option with the reason on it beats
                              an error toast after the form is filled in.
                            */}
                            {selectedCustomer.properties.map((p) => {
                              const taken = selectedCustomer.contracts.some(
                                (k) => k.status === "active" && k.property_id === p.id
                              );
                              return (
                                <option key={p.id} value={p.id} disabled={taken}>
                                  {p.label} — {p.address}, {p.city}
                                  {taken ? " (already under contract)" : ""}
                                </option>
                              );
                            })}
                          </select>
                        </Field>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <Field label="Plan">
                            <input className={inputCls} value={newContract.plan} onChange={(e) => setNewContract({ ...newContract, plan: e.target.value })} placeholder="Seasonal" />
                          </Field>
                          <Field label="Season">
                            <input className={inputCls} value={newContract.season} onChange={(e) => setNewContract({ ...newContract, season: e.target.value })} placeholder="Nov–Apr" />
                          </Field>
                          <Field label="Trigger (cm)">
                            <input className={inputCls} type="number" min={1} max={15} value={newContract.trigger_cm} onChange={(e) => setNewContract({ ...newContract, trigger_cm: e.target.value })} />
                          </Field>
                          <Field label="Response (hrs)">
                            <input className={inputCls} type="number" min={1} max={24} value={newContract.response_hrs} onChange={(e) => setNewContract({ ...newContract, response_hrs: e.target.value })} />
                          </Field>
                          <Field label="Season price ($ CAD)">
                            <input className={inputCls} type="number" min={0} step="0.01" value={newContract.price} onChange={(e) => setNewContract({ ...newContract, price: e.target.value })} placeholder="Leave blank if not agreed" />
                          </Field>
                          <Field label="Status">
                            <select className={inputCls} value={newContract.status} onChange={(e) => setNewContract({ ...newContract, status: e.target.value })}>
                              {CONTRACT_STATUSES.map((s) => <option key={s}>{s}</option>)}
                            </select>
                          </Field>
                          <Field label="Starts">
                            <input className={inputCls} type="date" value={newContract.start_date} onChange={(e) => setNewContract({ ...newContract, start_date: e.target.value })} />
                          </Field>
                          <Field label="Ends">
                            <input className={inputCls} type="date" value={newContract.end_date} onChange={(e) => setNewContract({ ...newContract, end_date: e.target.value })} />
                          </Field>
                        </div>
                        <SubmitRow busy={busy} label="Create contract" />
                      </form>
                    )}
                  </Disclosure>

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
