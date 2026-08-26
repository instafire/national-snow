import { ArrowLeft, Phone, Snowflake } from "lucide-react";
import { CONTACT, ICE, NAVY } from "@/lib/brand";
import { useDocumentHead } from "@/lib/head";

/**
 * Catch-all route. Any unmatched URL used to render a completely blank white page —
 * React Router simply had nothing to match, so visitors from a stale link or a typo saw
 * nothing at all and no way back.
 */
export default function NotFound() {
  useDocumentHead({ title: "Page not found", noindex: true });

  return (
    <main
      className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-16 text-white"
      style={{
        background: `linear-gradient(${NAVY}e6, ${NAVY}f2), url("/images/hero-night.webp") center/cover`,
      }}
    >
      <div className="paper-grid-dark absolute inset-0 opacity-40" />

      <div className="relative w-full max-w-lg text-center">
        <span
          className="mx-auto flex size-14 items-center justify-center rounded-2xl shadow-lg"
          style={{ background: ICE }}
        >
          <Snowflake className="size-7" />
        </span>

        <p className="font-mono2 mt-8 text-[11px] uppercase tracking-[0.28em] text-white/50">Error 404</p>
        <h1 className="font-display mt-3 text-4xl leading-tight sm:text-5xl">This page got plowed under.</h1>
        <p className="mt-4 text-white/70">
          The link you followed doesn&rsquo;t exist — it may have moved, or the address has a typo. Everything
          else is still where you left it.
        </p>

        <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
          <a
            href="/"
            className="flex items-center gap-2 rounded-xl px-5 py-3.5 text-sm font-semibold shadow-lg transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2"
            style={{ background: ICE, boxShadow: `0 12px 30px -8px ${ICE}88` }}
          >
            <ArrowLeft className="size-4" /> Back to the homepage
          </a>
          <a
            href={CONTACT.phoneHref}
            className="flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3.5 text-sm font-semibold transition hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <Phone className="size-4" /> {CONTACT.phone}
          </a>
        </div>

        <nav aria-label="Other pages" className="mt-8 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm">
          {[
            { href: "/#services", label: "Services" },
            { href: "/#coverage", label: "Coverage area" },
            { href: "/#faq", label: "FAQ" },
            { href: "/login", label: "Customer portal" },
          ].map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="text-white/60 underline decoration-white/25 decoration-2 underline-offset-4 transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              {l.label}
            </a>
          ))}
        </nav>

        <p className="font-hand mt-10 rotate-[-1.5deg] text-2xl text-white/80">
          wrong turn — happens in a whiteout
        </p>
      </div>
    </main>
  );
}
