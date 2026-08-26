import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { ArrowLeft, ArrowRight, Loader2, Lock, Mail, Phone, Snowflake, User } from "lucide-react";
import { api, useSession } from "@/lib/api";
import { ICE, NAVY } from "@/lib/brand";
import { useDocumentHead } from "@/lib/head";


export default function AuthPage({ mode }: { mode: "login" | "signup" }) {
  const isSignup = mode === "signup";
  const { user, loading: sessionLoading } = useSession();

  useDocumentHead({
    title: isSignup ? "Create your account" : "Sign in",
    description: isSignup
      ? "Create a National Snow Removal account to track visits, view photo proof and manage your seasonal contract."
      : "Sign in to your National Snow Removal customer portal.",
    path: isSignup ? "/signup" : "/login",
    noindex: true,
  });

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!sessionLoading && user) {
      window.location.href = user.role === "admin" ? "/admin" : "/dashboard";
    }
  }, [sessionLoading, user]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const data = await api<{ user: { role: string } }>(`/api/auth/${isSignup ? "signup" : "login"}`, {
        method: "POST",
        body: isSignup ? { name, email, phone, password } : { email, password },
      });
      window.location.href = data.user.role === "admin" ? "/admin" : "/dashboard";
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setBusy(false);
    }
  }

  return (
    <main
      className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-16"
      style={{
        background: `linear-gradient(${NAVY}e0, ${NAVY}f0), url("/images/hero-night.webp") center/cover`,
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
        <div className="rounded-[26px] bg-[#fdfaf3] p-8 shadow-2xl ring-1 ring-black/10 sm:p-10">
          <a href="/" className="font-mono2 mb-8 inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-neutral-500 hover:text-neutral-800">
            <ArrowLeft className="size-3.5" /> Back to site
          </a>

          <div className="flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-xl text-white shadow-lg" style={{ background: ICE }}>
              <Snowflake className="size-5" />
            </span>
            <div>
              <p className="font-display text-xl font-semibold text-neutral-900">National Snow Removal</p>
              <p className="font-mono2 text-[10px] uppercase tracking-[0.22em] text-neutral-500">Customer portal</p>
            </div>
          </div>

          <h1 className="font-display mt-7 text-3xl text-neutral-900">
            {isSignup ? "Create your account" : "Welcome back"}
          </h1>
          <p className="mt-1.5 text-sm text-neutral-500">
            {isSignup
              ? "Sign up to request service, track your crew and see photo proof after every clear."
              : "Sign in to track your crew, alerts and photo proof."}
          </p>

          <form onSubmit={submit} className="mt-7 flex flex-col gap-3.5">
            {isSignup && (
              <label className="flex items-center gap-3 rounded-xl border border-neutral-200 bg-white px-4 py-3">
                <User className="size-4 text-neutral-400" />
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Full name"
                  className="w-full bg-transparent text-sm text-neutral-900 outline-none placeholder:text-neutral-400"
                  required
                />
              </label>
            )}
            <label className="flex items-center gap-3 rounded-xl border border-neutral-200 bg-white px-4 py-3">
              <Mail className="size-4 text-neutral-400" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full bg-transparent text-sm text-neutral-900 outline-none placeholder:text-neutral-400"
                required
              />
            </label>
            {isSignup && (
              <label className="flex items-center gap-3 rounded-xl border border-neutral-200 bg-white px-4 py-3">
                <Phone className="size-4 text-neutral-400" />
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Phone (optional)"
                  className="w-full bg-transparent text-sm text-neutral-900 outline-none placeholder:text-neutral-400"
                />
              </label>
            )}
            <label className="flex items-center gap-3 rounded-xl border border-neutral-200 bg-white px-4 py-3">
              <Lock className="size-4 text-neutral-400" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isSignup ? "Password (6+ characters)" : "Password"}
                className="w-full bg-transparent text-sm text-neutral-900 outline-none placeholder:text-neutral-400"
                required
              />
            </label>

            {error && (
              <p className="rounded-lg bg-red-50 px-3.5 py-2.5 text-sm text-red-600 ring-1 ring-red-100">{error}</p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="mt-1 flex items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-sm font-semibold text-white shadow-lg transition hover:brightness-110 disabled:opacity-60"
              style={{ background: ICE, boxShadow: `0 12px 30px -8px ${ICE}88` }}
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : <ArrowRight className="size-4" />}
              {isSignup ? "Create account" : "Sign in"}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-neutral-500">
            {isSignup ? "Already have an account? " : "New here? "}
            <a href={isSignup ? "/login" : "/signup"} className="font-semibold text-neutral-900 underline decoration-2 underline-offset-4" style={{ textDecorationColor: ICE }}>
              {isSignup ? "Sign in" : "Create one"}
            </a>
          </p>
        </div>

        <p className="font-hand mt-6 rotate-[-1.5deg] text-center text-2xl text-white/85">
          {isSignup ? "takes less time than scraping your windshield" : "your driveway, on autopilot"}
        </p>
      </motion.div>
    </main>
  );
}
