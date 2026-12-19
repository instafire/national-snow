import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { motion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Phone,
  Snowflake,
  User,
  MapPin,
} from "lucide-react";
import { api, errorMessage, useSession } from "@/lib/api";
import { CONTACT, ICE, NAVY } from "@/lib/brand";
import { useDocumentHead } from "@/lib/head";

export type AuthMode = "login" | "signup" | "forgot" | "reset";

/**
 * Per-screen text, kept together so the four screens can't drift apart in tone the way they
 * would if each carried its own inline strings.
 */
const COPY: Record<AuthMode, { title: string; head: string; blurb: string; note: string; path: string }> = {
  login: {
    title: "Sign in",
    head: "Welcome back",
    blurb: "Sign in to track your crew, alerts and photo proof.",
    note: "your driveway, on autopilot",
    path: "/login",
  },
  signup: {
    title: "Create your account",
    head: "Create your account",
    blurb: "Sign up to request service, track your crew and review visit photos.",
    note: "takes less time than scraping your windshield",
    path: "/signup",
  },
  forgot: {
    title: "Reset your password",
    head: "Forgot your password?",
    blurb: "Give us the email on your account and we'll get you a reset link.",
    note: "happens to everyone, mid-January",
    path: "/forgot-password",
  },
  reset: {
    title: "Choose a new password",
    head: "Choose a new password",
    blurb: "Pick something you'll remember at 5 a.m. This signs you out everywhere else.",
    note: "one more thing off the list",
    path: "/reset-password",
  },
};

const fieldCls =
  "flex items-center gap-3 rounded-xl border border-neutral-200 bg-white px-4 py-3 focus-within:border-neutral-400";
const inputCls = "w-full bg-transparent text-sm text-neutral-900 outline-none placeholder:text-neutral-500";

/** Icon + input, the shape every field on these four screens takes. */
function Field({ icon: Icon, ...props }: { icon: typeof Mail } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className={fieldCls}>
      <Icon className="size-4 shrink-0 text-neutral-400" />
      <input className={inputCls} aria-label={props.placeholder} {...props} />
    </label>
  );
}

function Submit({ busy, icon: Icon, children }: { busy: boolean; icon: typeof ArrowRight; children: string }) {
  return (
    <button
      type="submit"
      disabled={busy}
      className="mt-1 flex items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-sm font-semibold text-white shadow-lg transition hover:brightness-110 disabled:opacity-60"
      style={{ background: ICE, boxShadow: `0 12px 30px -8px ${ICE}88` }}
    >
      {busy ? <Loader2 className="size-4 animate-spin" /> : <Icon className="size-4" />}
      {children}
    </button>
  );
}

function ErrorNote({ children }: { children: string }) {
  return (
    <p role="alert" className="rounded-lg bg-red-50 px-3.5 py-2.5 text-sm text-red-800 ring-1 ring-red-100">
      {children}
    </p>
  );
}

/** The card, the letterhead and the night-street backdrop shared by all four screens. */
function AuthShell({ mode, children }: { mode: AuthMode; children: React.ReactNode }) {
  const copy = COPY[mode];
  return (
    <main
      className="font-ui relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-16"
      style={{
        background: `linear-gradient(${NAVY}e0, ${NAVY}f0), url("/images/toronto-plow.webp") center/cover`,
      }}
    >
      <div className="paper-grid-dark absolute inset-0 opacity-40" />

      <motion.div
        initial={{ opacity: 0, y: 24, rotate: -0.6 }}
        animate={{ opacity: 1, y: 0, rotate: 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="relative w-full max-w-md"
      >
        {/*
          There used to be a "masking tape" strip pinned above this card. Nothing else on the
          site uses that motif — the analog feel comes from the paper palette, the grid texture
          and the `font-hand` note below — so on a 26px-radius card it just rendered as a grey
          slab overhanging the corners. Removed; the card's own shadow lifts it fine.
        */}
        <div className="rounded-[26px] bg-white p-8 shadow-2xl ring-1 ring-black/10 sm:p-10">
          <a
            href="/"
            className="font-mono2 mb-8 inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-neutral-500 hover:text-neutral-800"
          >
            <ArrowLeft className="size-3.5" /> Back to site
          </a>

          <div className="flex items-center gap-3">
            <span
              className="flex size-11 items-center justify-center rounded-xl text-white shadow-lg"
              style={{ background: ICE }}
            >
              <img className="size-6" alt="" src="/images/brand/logo-mark.webp" />
            </span>
            <div>
              <p className="font-display text-xl font-semibold text-neutral-900">National Snow Removal</p>
              <p className="font-mono2 text-[10px] uppercase tracking-[0.22em] text-neutral-500">
                Client & office sign in
              </p>
            </div>
          </div>

          <h1 className="font-display mt-7 text-3xl text-neutral-900">{copy.head}</h1>
          <p className="mt-1.5 text-sm text-neutral-500">{copy.blurb}</p>

          {children}
        </div>

        <p className="font-hand mt-6 rotate-[-1.5deg] text-center text-2xl leading-snug text-white/85">
          {copy.note}
        </p>
      </motion.div>
    </main>
  );
}

/* --------------------------------- sign in --------------------------------- */

function Credentials({ mode }: { mode: "login" | "signup" }) {
  const isSignup = mode === "signup";
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const data = await api<{ user: { role: string } }>(`/api/auth/${isSignup ? "signup" : "login"}`, {
        method: "POST",
        body: isSignup ? { name, email, phone, password, address, city } : { email, password },
      });
      window.location.href = data.user.role === "admin" ? "/admin" : "/dashboard";
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <>
      <form onSubmit={submit} className="mt-7 flex flex-col gap-3.5">
        {isSignup && (
          <Field
            icon={User}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Full name"
            autoComplete="name"
            required
          />
        )}
        <Field
          icon={Mail}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          autoComplete="email"
          required
        />
        {isSignup && (
          <Field
            icon={Phone}
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Phone (optional)"
            autoComplete="tel"
          />
        )}
        {isSignup && (
          <>
            <Field
              icon={MapPin}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              required={!!city}
              placeholder="Service address (optional)"
              autoComplete="street-address"
            />
            <Field
              icon={MapPin}
              value={city}
              onChange={(e) => setCity(e.target.value)}
              required={!!address}
              placeholder="City"
              autoComplete="address-level2"
            />
          </>
        )}
        <Field
          icon={Lock}
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={isSignup ? "Password (10+ characters)" : "Password"}
          autoComplete={isSignup ? "new-password" : "current-password"}
          minLength={isSignup ? 10 : undefined}
          maxLength={isSignup ? 256 : undefined}
          required
        />

        {!isSignup && (
          <p className="-mt-1 text-right">
            <a
              href="/forgot-password"
              className="text-xs font-medium text-neutral-500 underline decoration-neutral-300 underline-offset-4 hover:text-neutral-800"
            >
              Forgot your password?
            </a>
          </p>
        )}

        {error && <ErrorNote>{error}</ErrorNote>}

        <Submit busy={busy} icon={ArrowRight}>
          {isSignup ? "Create account" : "Sign in"}
        </Submit>
      </form>

      <p className="mt-6 text-center text-sm text-neutral-500">
        {isSignup ? "Already have an account? " : "New here? "}
        <a
          href={isSignup ? "/login" : "/signup"}
          className="font-semibold text-neutral-900 underline decoration-2 underline-offset-4"
          style={{ textDecorationColor: ICE }}
        >
          {isSignup ? "Sign in" : "Create one"}
        </a>
      </p>
    </>
  );
}

/* ----------------------------- forgot password ----------------------------- */

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [emailEnabled, setEmailEnabled] = useState(false);
  const [sent, setSent] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result = await api("/api/auth/forgot", { method: "POST", body: { email } });
      setEmailEnabled(!!result.emailEnabled);
      setSent(email.trim());
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div className="mt-7">
        <div className="flex items-start gap-3 rounded-xl bg-[#eef7ee] p-4 ring-1 ring-green-100">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#1b7a3d]" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-neutral-900">Request received</p>

            <p className="mt-1 text-sm leading-relaxed text-neutral-600">
              If <span className="font-medium text-neutral-800">{sent}</span> is on an account,{" "}
              {emailEnabled ? "check your inbox for a reset link. If it doesn’t arrive, call" : "call"}{" "}
              <a
                href={CONTACT.phoneHref}
                className="font-semibold whitespace-nowrap text-neutral-900 underline underline-offset-2"
              >
                {CONTACT.phone}
              </a>{" "}
              to confirm your identity and get a link. Links expire after one hour.
            </p>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setSent(null);
              setEmail("");
            }}
            className="text-sm font-medium text-neutral-500 underline decoration-neutral-300 underline-offset-4 hover:text-neutral-800"
          >
            Try a different email
          </button>
          <a
            href="/login"
            className="text-sm font-semibold text-neutral-900 underline decoration-2 underline-offset-4"
            style={{ textDecorationColor: ICE }}
          >
            Back to sign in
          </a>
        </div>
      </div>
    );
  }

  return (
    <>
      <form onSubmit={submit} className="mt-7 flex flex-col gap-3.5">
        <Field
          icon={Mail}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          autoComplete="email"
          required
        />
        {error && <ErrorNote>{error}</ErrorNote>}
        <Submit busy={busy} icon={KeyRound}>
          Request a reset link
        </Submit>
      </form>
      <p className="mt-6 text-center text-sm text-neutral-500">
        Remembered it?{" "}
        <a
          href="/login"
          className="font-semibold text-neutral-900 underline decoration-2 underline-offset-4"
          style={{ textDecorationColor: ICE }}
        >
          Sign in
        </a>
      </p>
    </>
  );
}

/* ------------------------------ reset password ------------------------------ */

type TokenCheck =
  | { state: "checking" }
  | { state: "valid"; email: string; origin: string; minimum: number }
  | { state: "invalid"; reason: InvalidReason };

type InvalidReason = "unknown" | "used" | "expired" | "missing";

const INVALID_COPY: Record<InvalidReason, string> = {
  missing: "This page needs a reset link to work. Ask for one and we'll get you a fresh link.",
  unknown: "We don't recognise that link. It may have been mistyped, or replaced by a newer one.",
  used: "That link has already been used. If that wasn't you, call us right away.",
  expired: "That link has expired. Ask for a fresh link to continue.",
};

function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";

  const [check, setCheck] = useState<TokenCheck>({ state: "checking" });
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setCheck({ state: "invalid", reason: "missing" });
      return;
    }
    let live = true;
    // Checked up front so an expired link says so before anyone picks a password and types it
    // twice, which is the whole reason /auth/reset/:token exists as a GET.
    api<{ valid: boolean; reason?: InvalidReason; email?: string; origin?: string; minimum?: number }>(
      `/api/auth/reset/${encodeURIComponent(token)}`,
    )
      .then((d) => {
        if (!live) return;
        setCheck(
          d.valid
            ? { state: "valid", email: d.email ?? "", origin: d.origin ?? "customer", minimum: d.minimum ?? 10 }
            : { state: "invalid", reason: d.reason ?? "unknown" },
        );
      })
      .catch(() => {
        if (live) setCheck({ state: "invalid", reason: "unknown" });
      });
    return () => {
      live = false;
    };
  }, [token]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) {
      setError("Those two passwords don't match.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const data = await api<{ user: { role: string } }>("/api/auth/reset", {
        method: "POST",
        body: { token, password },
      });
      window.location.href = data.user.role === "admin" ? "/admin" : "/dashboard";
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  if (check.state === "checking") {
    return (
      <div className="mt-8 flex items-center gap-3 text-sm text-neutral-500">
        <Loader2 className="size-4 animate-spin" /> Checking your link…
      </div>
    );
  }

  if (check.state === "invalid") {
    return (
      <div className="mt-7">
        <ErrorNote>{INVALID_COPY[check.reason]}</ErrorNote>
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2">
          <a
            href="/forgot-password"
            className="text-sm font-semibold text-neutral-900 underline decoration-2 underline-offset-4"
            style={{ textDecorationColor: ICE }}
          >
            Request a new link
          </a>
          <a
            href={CONTACT.phoneHref}
            className="text-sm font-medium text-neutral-500 underline decoration-neutral-300 underline-offset-4 hover:text-neutral-800"
          >
            Call {CONTACT.phone}
          </a>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mt-7 flex flex-col gap-3.5">
      <p className="font-mono2 rounded-lg bg-neutral-100 px-3.5 py-2.5 text-[11px] uppercase tracking-[0.14em] text-neutral-500">
        {check.email}
      </p>
      <Field
        icon={Lock}
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder={`New password (${check.minimum}+ characters)`}
        autoComplete="new-password"
        minLength={check.minimum}
        required
      />
      <Field
        icon={Lock}
        type="password"
        value={confirm}
        onChange={(e) => setConfirm(e.target.value)}
        placeholder="Confirm new password"
        autoComplete="new-password"
        required
      />
      {error && <ErrorNote>{error}</ErrorNote>}
      <Submit busy={busy} icon={KeyRound}>
        Save and sign in
      </Submit>
    </form>
  );
}

/* ---------------------------------- page ---------------------------------- */

export default function AuthPage({ mode }: { mode: AuthMode }) {
  const { user, loading: sessionLoading } = useSession();
  const copy = COPY[mode];

  useDocumentHead({
    title: copy.title,
    description:
      mode === "signup"
        ? "Create a National Snow Removal account to track visits, view photo proof and manage your seasonal contract."
        : mode === "login"
          ? "Sign in to your National Snow Removal customer portal."
          : "Reset the password on your National Snow Removal customer portal account.",
    path: copy.path,
    noindex: true,
  });

  useEffect(() => {
    // Only bounce an already-signed-in visitor away from the two doors they don't need. A
    // signed-in person following a reset link is doing it on purpose — often because someone
    // else is in the account — so throwing them at the dashboard would be the wrong move.
    if (sessionLoading || !user) return;
    if (mode !== "login" && mode !== "signup") return;
    window.location.href = user.role === "admin" ? "/admin" : "/dashboard";
  }, [sessionLoading, user, mode]);

  return (
    <AuthShell mode={mode}>
      {mode === "forgot" ? <ForgotPassword /> : mode === "reset" ? <ResetPassword /> : <Credentials mode={mode} />}
    </AuthShell>
  );
}
