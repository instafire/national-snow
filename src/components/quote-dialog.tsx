import { quoteReturnTarget } from "@/hooks/use-dialog-focus";
/**
 * The site's one real conversion surface.
 *
 * Everything here talks to the backend: `/api/quote-options` for the select
 * contents, `/api/estimate` for the live seasonal range as the user changes
 * property/size/visits, and `/api/quotes` on submit (which re-computes the
 * estimate server-side and stores it on the quote row for the admin inbox).
 *
 * Opened from anywhere via `openQuote()` / the `ns:open-quote` event so every
 * "Get a Free Quote" button on the page shares one implementation.
 */
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  Building2,
  Check,
  Factory,
  Home as HomeIcon,
  Landmark,
  Loader2,
  Phone,
  Snowflake,
  X,
} from "lucide-react";
import { CONTACT, ICE } from "@/lib/brand";

export const QUOTE_EVENT = "ns:open-quote";

/** Open the quote dialog from anywhere (nav, hero, pricing, cards, city maps). */
export function openQuote(source = "cta", prefill?: { service?: string; city?: string }) {
  window.dispatchEvent(new CustomEvent(QUOTE_EVENT, { detail: { source, ...prefill } }));
}

type PropertyType = "residential" | "commercial" | "industrial" | "institutional";

const PROPERTY_OPTIONS: { value: PropertyType; label: string; icon: typeof HomeIcon }[] = [
  { value: "residential", label: "Home", icon: HomeIcon },
  { value: "commercial", label: "Commercial", icon: Building2 },
  { value: "industrial", label: "Industrial", icon: Factory },
  { value: "institutional", label: "School / Civic", icon: Landmark },
];

const SIZE_OPTIONS = [
  { value: "small", label: "Small", hint: "1–2 cars / walkway" },
  { value: "medium", label: "Medium", hint: "3–4 cars / small lot" },
  { value: "large", label: "Large", hint: "Big lot / multi-unit" },
];

const VISIT_OPTIONS = [
  { value: "standard", label: "Standard", hint: "Every 5 cm" },
  { value: "priority", label: "Priority", hint: "Every 3 cm, before 6 a.m." },
  { value: "unlimited", label: "Unlimited", hint: "Every snowfall, no trigger" },
];

/**
 * Fallback only. The real list comes from `/api/quote-options`, which serves the same
 * constant the estimator and the admin inbox use — keeping a second copy here meant the
 * dialog could offer a service the server didn't recognise. These values are used until
 * that request lands, and if it fails.
 */
const SERVICE_OPTIONS = [
  "Driveway + walkway",
  "Seasonal contract",
  "Commercial lot",
  "Sidewalk clearing",
  "Salting & de-icing",
  "Emergency / storm response",
  "Other",
];

/** Elements inside the panel that can hold focus, for the Tab trap. */
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function money(cents: number) {
  return `$${Math.round(cents / 100).toLocaleString("en-CA")}`;
}

export default function QuoteDialog() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);
  const [done, setDone] = useState<{ id: number; low: number; high: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sending = useRef(false);
  const panelRef = useRef<HTMLDivElement>(null);

  const [propertyType, setPropertyType] = useState<PropertyType>("residential");
  const [size, setSize] = useState("small");
  const [visits, setVisits] = useState("standard");
  const [salting, setSalting] = useState(true);
  const [service, setService] = useState(SERVICE_OPTIONS[0]);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [message, setMessage] = useState("");

  const [estimate, setEstimate] = useState<{ low: number; high: number } | null>(null);
  const [serviceOptions, setServiceOptions] = useState<string[]>(SERVICE_OPTIONS);
  // Where focus was before we opened, so we can hand it back on close.
  const returnFocusRef = useRef<HTMLElement | null>(null);

  // Options come from the server so the dialog and the estimator can't drift apart.
  useEffect(() => {
    if (!open) return;
    let alive = true;
    fetch("/api/quote-options", { headers: { Accept: "application/json" } })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!alive || !Array.isArray(d?.services) || d.services.length === 0) return;
        setServiceOptions(d.services);
        // Keep the current pick only if the server still offers it.
        setService((cur) => (d.services.includes(cur) ? cur : d.services[0]));
      })
      .catch(() => {
        /* the static list above is a perfectly good fallback */
      });
    return () => {
      alive = false;
    };
  }, [open]);

  useEffect(() => {
    const onOpen = (e: Event) => {
      const detail = (e as CustomEvent<{ source?: string; service?: string; city?: string }>).detail;
      setService(detail?.service || SERVICE_OPTIONS[0]);
      setCity(detail?.city || "");
      setPropertyType(detail?.service === "Commercial lot" ? "commercial" : "residential");
      setSize("small");
      setVisits("standard");
      setSalting(true);
      setName("");
      setAddress("");
      setEmail("");
      setPhone("");
      setMessage("");
      setEstimate(null);
      returnFocusRef.current = quoteReturnTarget();
      setOpen(true);
      setStep(1);
      setDone(null);
      setError(null);
    };
    window.addEventListener(QUOTE_EVENT, onOpen as EventListener);
    return () => window.removeEventListener(QUOTE_EVENT, onOpen as EventListener);
  }, []);

  /**
   * Modal keyboard behaviour. `panelRef` was wired up but nothing ever focused it, so opening
   * the dialog left focus on the page behind: a keyboard or screen-reader user tabbed through
   * the whole marketing page before reaching the form, and Tab could escape the modal entirely.
   */
  useEffect(() => {
    if (!open) return;

    const panel = panelRef.current;
    // Move focus into the panel — the first real field, or the panel itself.
    const first = panel?.querySelector<HTMLElement>(FOCUSABLE);
    (first ?? panel)?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !sending.current) {
        setOpen(false);
        return;
      }
      if (e.key !== "Tab" || !panel) return;
      const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => el.offsetParent !== null || el === document.activeElement,
      );
      if (items.length === 0) return;
      const firstItem = items[0];
      const lastItem = items[items.length - 1];
      // Wrap at the ends so Tab never lands on the page behind the overlay.
      if (e.shiftKey && document.activeElement === firstItem) {
        e.preventDefault();
        lastItem.focus();
      } else if (!e.shiftKey && document.activeElement === lastItem) {
        e.preventDefault();
        firstItem.focus();
      }
    };

    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  // Hand focus back to whatever opened the dialog.
  useEffect(() => {
    if (open) return;
    const el = returnFocusRef.current;
    returnFocusRef.current = null;
    el?.focus?.();
  }, [open]);

  useEffect(() => {
    if (open) {
      panelRef.current?.scrollTo(0, 0);
      if (done) panelRef.current?.focus();
      else if (step === 2) panelRef.current?.querySelector<HTMLInputElement>("input")?.focus();
    }
  }, [step, done, open]);

  // Live estimate from the server whenever the configuration changes.
  useEffect(() => {
    if (!open) return;
    setEstimate(null);
    let cancelled = false;
    const run = async () => {
      try {
        const res = await fetch("/api/estimate", {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ property_type: propertyType, size, visits, salting, service }),
        });
        const data = await res.json();
        if (!cancelled && data?.estimate) setEstimate(data.estimate);
      } catch {
        /* estimate is a nicety — never block the form on it */
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [open, propertyType, size, visits, salting, service]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (sending.current || step !== 2) return;
    sending.current = true;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/quotes", {
        signal: AbortSignal.timeout(20000),
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          name,
          email,
          phone,
          address,
          city,
          property_type: propertyType,
          service,
          size,
          visits,
          salting,
          message,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Could not send your request");
      setDone({
        id: data.id ?? 0,
        low: data.estimate?.low ?? estimate?.low ?? 0,
        high: data.estimate?.high ?? estimate?.high ?? 0,
      });
    } catch (err) {
      setError(
        err instanceof TypeError ||
          err instanceof SyntaxError ||
          (err instanceof DOMException && err.name === "TimeoutError")
          ? "We couldn’t confirm your request. Check your connection or call our office."
          : err instanceof Error
            ? err.message
            : "Something went wrong",
      );
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !busy && setOpen(false)}
            className="absolute inset-0 bg-neutral-950/45 backdrop-blur-[2px]"
          />

          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label="Get a free snow removal quote"
            tabIndex={-1}
            initial={{ y: 40, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 24, opacity: 0, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 180, damping: 22 }}
            className="bg-[#f4f8fc] relative z-10 max-h-[92svh] w-full max-w-lg overflow-y-auto rounded-t-[28px] shadow-2xl sm:rounded-[28px]"
          >
            <button
              disabled={busy}
              onClick={() => setOpen(false)}
              aria-label="Close"
              className="absolute right-4 top-4 z-10 flex size-9 items-center justify-center rounded-full bg-neutral-900/5 text-neutral-500 transition-colors hover:bg-neutral-900/10 hover:text-neutral-900"
            >
              <X className="size-4" />
            </button>

            {done ? (
              <div className="px-7 py-12 text-center sm:px-10">
                <motion.span
                  initial={{ scale: 0, rotate: -40 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ type: "spring", stiffness: 200, damping: 13 }}
                  className="mx-auto flex size-16 items-center justify-center rounded-2xl text-white shadow-lg"
                  style={{ background: ICE, boxShadow: `0 16px 40px -12px ${ICE}aa` }}
                >
                  <Check className="size-8" strokeWidth={2.5} />
                </motion.span>
                <h3 className="font-display mt-6 text-3xl text-neutral-900">Quote request received.</h3>
                <p className="font-ui mx-auto mt-3 max-w-sm text-sm leading-relaxed text-neutral-700">
                  Request <span className="font-mono2">#{String(done.id).padStart(4, "0")}</span> is in our office
                  inbox. We’ll contact you to confirm the service and price. For urgent clearing, call dispatch.
                </p>
                {done.high > 0 && (
                  <div className="mx-auto mt-6 w-fit rounded-2xl border border-neutral-200 bg-white px-6 py-4">
                    <p className="font-mono2 text-[10px] uppercase tracking-[0.2em] text-neutral-700">
                      Ballpark for this setup
                    </p>
                    <p className="font-display mt-1 text-2xl text-neutral-900">
                      {money(done.low)} – {money(done.high)}
                      <span className="font-ui text-sm text-neutral-700"> / season</span>
                    </p>
                  </div>
                )}
                <p className="font-hand mt-6 text-2xl text-neutral-700">Thanks for getting in touch.</p>
                <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                  <a
                    href={CONTACT.phoneHref}
                    className="font-ui inline-flex items-center gap-2 rounded-full border border-neutral-300 bg-white px-5 py-3 text-sm font-medium text-neutral-800"
                  >
                    <Phone className="size-4" /> {CONTACT.phone}
                  </a>
                  <button
                    onClick={() => setOpen(false)}
                    className="font-ui rounded-full bg-neutral-900 px-6 py-3 text-sm font-medium text-white"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={submit} className="px-6 pb-8 pt-9 sm:px-9">
                <div className="flex items-center gap-3">
                  <span
                    className="flex size-10 items-center justify-center rounded-xl text-white shadow-lg"
                    style={{ background: ICE }}
                  >
                    <Snowflake className="size-5" />
                  </span>
                  <div>
                    <p className="font-mono2 text-[10px] uppercase tracking-[0.2em] text-neutral-700">
                      Free quote · No obligation
                    </p>
                    <h3 className="font-display pr-5 text-xl leading-tight text-neutral-900">
                      {step === 1 ? "What are we clearing?" : "Where do we send it?"}
                    </h3>
                  </div>
                </div>

                {/* step rail */}
                <div className="mt-6 flex items-center gap-2">
                  {[1, 2].map((n) => (
                    <span key={n} className="h-1 flex-1 overflow-hidden rounded-full bg-neutral-200">
                      <motion.span
                        className="block h-full rounded-full"
                        style={{ background: ICE }}
                        initial={false}
                        animate={{ width: step >= n ? "100%" : "0%" }}
                        transition={{ duration: 0.35 }}
                      />
                    </span>
                  ))}
                </div>

                {step === 1 ? (
                  <div className="mt-5">
                    <fieldset>
                      <legend className="font-mono2 mb-2.5 text-[10px] uppercase tracking-[0.18em] text-neutral-700">
                        Property type
                      </legend>
                      <div className="grid grid-cols-2 min-[380px]:grid-cols-4 gap-1.5">
                        {PROPERTY_OPTIONS.map((o) => {
                          const Icon = o.icon;
                          const active = propertyType === o.value;
                          return (
                            <button
                              key={o.value}
                              type="button"
                              onClick={() => {
                                setPropertyType(o.value);
                                if (service === "Driveway + walkway" || service === "Commercial lot")
                                  setService(o.value === "residential" ? "Driveway + walkway" : "Commercial lot");
                              }}
                              aria-pressed={active}
                              className="flex flex-col items-center gap-1.5 rounded-xl border bg-white px-0.5 py-3 text-center transition-colors"
                              style={{
                                borderColor: active ? ICE : "#e5e5e5",
                                boxShadow: active ? `0 0 0 3px ${ICE}22` : "none",
                              }}
                            >
                              <Icon className="size-5" style={{ color: active ? ICE : "#a3a3a3" }} />
                              <span className="font-ui text-[10px] font-medium leading-tight text-neutral-700">
                                {o.label}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </fieldset>

                    <fieldset className="mt-5">
                      <legend className="font-mono2 mb-2.5 text-[10px] uppercase tracking-[0.18em] text-neutral-700">
                        Size
                      </legend>
                      <div className="grid grid-cols-3 gap-2.5">
                        {SIZE_OPTIONS.map((o) => {
                          const active = size === o.value;
                          return (
                            <button
                              key={o.value}
                              type="button"
                              onClick={() => setSize(o.value)}
                              aria-pressed={active}
                              className="rounded-xl border bg-white px-3 py-2.5 text-left transition-colors"
                              style={{
                                borderColor: active ? ICE : "#e5e5e5",
                                boxShadow: active ? `0 0 0 3px ${ICE}22` : "none",
                              }}
                            >
                              <span className="font-ui block text-xs font-semibold text-neutral-800">
                                {o.label}
                              </span>
                              <span className="font-ui block text-[10px] leading-tight text-neutral-700">
                                {o.hint}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </fieldset>

                    <fieldset className="mt-5">
                      <legend className="font-mono2 mb-2.5 text-[10px] uppercase tracking-[0.18em] text-neutral-700">
                        Service level
                      </legend>
                      <div className="flex flex-col gap-2">
                        {VISIT_OPTIONS.map((o) => {
                          const active = visits === o.value;
                          return (
                            <button
                              key={o.value}
                              type="button"
                              onClick={() => setVisits(o.value)}
                              aria-pressed={active}
                              className="flex items-center justify-between rounded-xl border bg-white px-4 py-3 text-left transition-colors"
                              style={{
                                borderColor: active ? ICE : "#e5e5e5",
                                boxShadow: active ? `0 0 0 3px ${ICE}22` : "none",
                              }}
                            >
                              <span>
                                <span className="font-ui block text-sm font-semibold text-neutral-800">
                                  {o.label}
                                </span>
                                <span className="font-ui block text-[11px] text-neutral-700">{o.hint}</span>
                              </span>
                              <span
                                className="flex size-5 items-center justify-center rounded-full border-2"
                                style={{
                                  borderColor: active ? ICE : "#d4d4d4",
                                  background: active ? ICE : "transparent",
                                }}
                              >
                                {active && <Check className="size-3 text-white" strokeWidth={3} />}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </fieldset>

                    <label className="mt-4 flex items-center justify-between rounded-xl border border-neutral-200 bg-white px-4 py-3">
                      <span>
                        <span className="font-ui block text-sm font-semibold text-neutral-800">
                          Add salting & de-icing
                        </span>
                        <span className="font-ui block text-[11px] text-neutral-700">
                          Ice-melt on walkways and steps after every clear
                        </span>
                      </span>
                      <button
                        type="button"
                        role="switch"
                        aria-label="Add salting and de-icing"
                        aria-checked={salting}
                        onClick={() => setSalting((v) => !v)}
                        className="relative h-6 w-11 shrink-0 rounded-full transition-colors"
                        style={{ background: salting ? ICE : "#d4d4d4" }}
                      >
                        <motion.span
                          layout
                          transition={{ type: "spring", stiffness: 500, damping: 32 }}
                          className="absolute top-0.5 size-5 rounded-full bg-white shadow"
                          style={{ left: salting ? 22 : 2 }}
                        />
                      </button>
                    </label>

                    {estimate && (
                      <p className="mt-4 rounded-xl bg-slate-900 p-4 text-sm text-white">
                        Estimated season rate · {money(estimate.low)} – {money(estimate.high)} CAD. Final price
                        after site review.
                      </p>
                    )}
                    {service === "Emergency / storm response" && (
                      <a className="block mt-4 text-blue-800 underline" href={CONTACT.phoneHref}>
                        Urgent? Call 24/7 dispatch now.
                      </a>
                    )}

                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="font-ui mt-5 flex w-full items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold text-white shadow-lg transition hover:brightness-110"
                      style={{ background: "#2569bd", boxShadow: `0 14px 32px -10px ${ICE}99` }}
                    >
                      Continue <ArrowRight className="size-4" />
                    </button>
                  </div>
                ) : (
                  <div className="mt-7 flex flex-col gap-3">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <input
                        maxLength={120}
                        autoComplete="name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        aria-label="Full name"
                        placeholder="Full name"
                        required
                        className="font-ui min-w-0 rounded-xl border border-neutral-200 bg-white px-4 py-3 text-sm text-neutral-900 outline-none placeholder:text-neutral-500 focus:border-neutral-400"
                      />
                      <input
                        type="tel"
                        maxLength={40}
                        autoComplete="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        aria-label="Phone"
                        placeholder="Phone"
                        className="font-ui min-w-0 rounded-xl border border-neutral-200 bg-white px-4 py-3 text-sm text-neutral-900 outline-none placeholder:text-neutral-500 focus:border-neutral-400"
                      />
                    </div>
                    <input
                      type="email"
                      maxLength={254}
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      aria-label="Email"
                      placeholder="you@example.com"
                      required
                      className="font-ui rounded-xl border border-neutral-200 bg-white px-4 py-3 text-sm text-neutral-900 outline-none placeholder:text-neutral-500 focus:border-neutral-400"
                    />
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1.6fr_1fr]">
                      <input
                        maxLength={200}
                        autoComplete="street-address"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        aria-label="Street address"
                        placeholder="Street address"
                        className="font-ui min-w-0 rounded-xl border border-neutral-200 bg-white px-4 py-3 text-sm text-neutral-900 outline-none placeholder:text-neutral-500 focus:border-neutral-400"
                      />
                      <input
                        maxLength={80}
                        autoComplete="address-level2"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        aria-label="City"
                        placeholder="City"
                        className="font-ui min-w-0 rounded-xl border border-neutral-200 bg-white px-4 py-3 text-sm text-neutral-900 outline-none placeholder:text-neutral-500 focus:border-neutral-400"
                      />
                    </div>
                    <select
                      aria-label="Service requested"
                      value={service}
                      onChange={(e) => setService(e.target.value)}
                      className="font-ui rounded-xl border border-neutral-200 bg-white px-4 py-3 text-sm text-neutral-900 outline-none focus:border-neutral-400"
                    >
                      {serviceOptions.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                    <textarea
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      rows={3}
                      aria-label="Property notes"
                      placeholder="Anything we should know? Steep drive, corner lot…"
                      maxLength={1000}
                      className="font-ui resize-none rounded-xl border border-neutral-200 bg-white px-4 py-3 text-sm text-neutral-900 outline-none placeholder:text-neutral-500 focus:border-neutral-400"
                    />

                    {estimate && (
                      <p className="font-mono2 text-[10px] uppercase tracking-[0.16em] text-neutral-700">
                        Attached estimate · {money(estimate.low)}–{money(estimate.high)} / season
                      </p>
                    )}

                    {error && (
                      <p
                        role="alert"
                        className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600 ring-1 ring-red-100"
                      >
                        {error}
                      </p>
                    )}

                    <div className="mt-1 flex items-center gap-3">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setStep(1)}
                        className="font-ui rounded-full border border-neutral-300 bg-white px-5 py-3.5 text-sm font-medium text-neutral-700"
                      >
                        Back
                      </button>
                      <button
                        type="submit"
                        disabled={busy}
                        className="font-ui flex flex-1 items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold text-white shadow-lg transition hover:brightness-110 disabled:opacity-60"
                        style={{ background: ICE, boxShadow: `0 14px 32px -10px ${ICE}99` }}
                      >
                        {busy ? <Loader2 className="size-4 animate-spin" /> : <ArrowRight className="size-4" />}
                        Send my request
                      </button>
                    </div>
                    <p className="font-ui text-center text-[11px] text-neutral-700">
                      We use your details to handle this request.{" "}
                      <a href="/privacy" target="_blank" rel="noreferrer" className="underline">
                        Privacy
                      </a>
                    </p>
                  </div>
                )}
              </form>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
