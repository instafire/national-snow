/**
 * Footer storm-alert capture. Real: POSTs to `/api/site/subscribe`, which
 * upserts into the `subscribers` table. Shows server validation errors inline
 * rather than pretending every submission succeeded.
 */
import { useState, type FormEvent } from "react";
import { motion } from "motion/react";
import { Loader2 } from "lucide-react";
import { api, errorMessage } from "@/lib/api";

export default function SubscribePill({ source = "footer" }: { source?: string }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (state === "busy") return;
    setState("busy");
    setError(null);
    try {
      await api("/api/site/subscribe", { method: "POST", body: { email, source } });
      setState("done");
      // Don't leave the address in the field — the next person to use this (a household
      // signing up two inboxes) shouldn't have to clear it first.
      setEmail("");
    } catch (err) {
      setError(errorMessage(err));
      setState("idle");
    }
  }

  if (state === "done") {
    return (
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 160, damping: 14 }}
        role="status"
        aria-live="polite"
        className="rounded-[28px] border border-white/15 bg-white/5 px-8 py-5 text-center backdrop-blur"
      >
        <p className="font-hand text-2xl text-[#a8d4ff]">
          You&rsquo;re on the list ❆ We&rsquo;ll email before the first flake.
        </p>
        {/* Success used to be a dead end — the form never came back, so a second address
            meant reloading the page. */}
        <button
          type="button"
          onClick={() => setState("idle")}
          className="font-ui mt-2 text-xs text-white/55 underline decoration-white/30 underline-offset-4 transition-colors hover:text-white/85"
        >
          Add another email
        </button>
      </motion.div>
    );
  }

  return (
    <div>
      <form onSubmit={submit} className="flex items-center rounded-full bg-white p-1.5 shadow-2xl">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Your email"
          aria-label="Email address for storm alerts"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "subscribe-error" : undefined}
          className="font-ui w-full min-w-0 flex-1 bg-transparent px-5 py-3 text-sm text-neutral-900 outline-none placeholder:text-neutral-400"
        />
        <button
          type="submit"
          disabled={state === "busy"}
          className="flex shrink-0 items-center gap-2 rounded-full bg-neutral-900 px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-neutral-700 disabled:opacity-60"
        >
          {state === "busy" && <Loader2 className="size-3.5 animate-spin" />}
          Get storm alerts
        </button>
      </form>
      {error && (
        <p id="subscribe-error" role="alert" className="font-ui mt-2.5 text-xs text-[#ffb4b4]">
          {error}
        </p>
      )}
    </div>
  );
}
