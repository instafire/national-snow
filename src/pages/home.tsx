import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react";
import {
  AnimatePresence,
  animate,
  motion,
  useInView,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
  useMotionValueEvent,
  type MotionValue,
} from "motion/react";
import {
  ArrowUpRight,
  Briefcase,
  Building2,
  AtSign,
  Castle,
  Check,
  Clock,
  Home,
  Globe,
  Hospital,
  School,
  ShieldCheck,
  CalendarCheck,
  Footprints,
  Snowflake,
  Send,
  Sparkles,
  Star,
  TrainFront,
  X,
  Zap,
  HardHat,
  Landmark,
  Phone,
  Plane,
  ShoppingBag,
  Waves,
  type LucideIcon,
} from "lucide-react";

import QuoteDialog, { openQuote } from "@/components/quote-dialog";
import MapPortal, { openMapPlace, openYardHome } from "@/components/map-portal";
import SubscribePill from "@/components/subscribe-pill";
import ConditionsBanner from "@/components/conditions-banner";
import { CONTACT, ICE, INK, NAVY, PAPER, TUNGSTEN } from "@/lib/brand";
import { COMPANY_STATS, REVIEW_COUNT, yearsRunning } from "@/lib/company";


/* ---------------------------------- utils --------------------------------- */

function Snowfall({ count = 42, className = "" }: { count?: number; className?: string }) {
  const flakes = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        id: i,
        left: Math.random() * 100,
        size: 2 + Math.random() * 4,
        duration: 9 + Math.random() * 14,
        delay: -Math.random() * 20,
        opacity: 0.35 + Math.random() * 0.6,
        sway: (Math.random() - 0.5) * 120,
        blur: Math.random() > 0.7,
      })),
    [count]
  );
  return (
    <div className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`} aria-hidden>
      {flakes.map((f) => (
        <span
          key={f.id}
          className="snowflake"
          style={
            {
              left: `${f.left}%`,
              width: f.size,
              height: f.size,
              opacity: f.opacity,
              animationDuration: `${f.duration}s`,
              animationDelay: `${f.delay}s`,
              filter: f.blur ? "blur(1.5px)" : undefined,
              "--sway": `${f.sway}px`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

function WordReveal({
  words,
  progress,
  range,
  className,
}: {
  words: string[];
  progress: MotionValue<number>;
  range: [number, number];
  className?: string;
}) {
  return (
    <span className={className}>
      {words.map((w, i) => (
        <Word
          key={i}
          word={w}
          progress={progress}
          range={[
            range[0] + ((range[1] - range[0]) * i) / words.length,
            range[0] + ((range[1] - range[0]) * (i + 1)) / words.length,
          ]}
        />
      ))}
    </span>
  );
}

function Word({
  word,
  progress,
  range,
}: {
  word: string;
  progress: MotionValue<number>;
  range: [number, number];
}) {
  const y = useTransform(progress, range, [60, 0]);
  const opacity = useTransform(progress, range, [0, 1]);
  return (
    <span className="inline-block overflow-hidden pb-2 -mb-2 align-bottom">
      <motion.span style={{ y, opacity }} className="inline-block">
        {word}&nbsp;
      </motion.span>
    </span>
  );
}

/* ---------------------------------- nav ----------------------------------- */

const SOCIALS = [
  { Icon: Globe, href: "https://nationalsnowremoval.ca", label: "Website" },
  { Icon: Send, href: CONTACT.phoneHref, label: "Call dispatch" },
  { Icon: AtSign, href: CONTACT.emailHref, label: "Email us" },
];

const MENU_LINKS = [
  { label: "Our Services", href: "#services" },
  { label: "Coverage Map", href: "#coverage" },
  { label: "Why Us", href: "#why-us" },
  { label: "Testimonials", href: "#crew" },
  { label: "FAQ", href: "#faq" },
  { label: "Contact", href: "#quote" },
];

/** Portal links live below the big anchors in the overlay menu. */
const MENU_PORTAL = [
  { label: "Customer sign in", href: "/login" },
  { label: "Create an account", href: "/signup" },
];

function FloatingNav() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <motion.nav
        initial={{ y: 80, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.15, type: "spring", stiffness: 140, damping: 18 }}
        className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2"
      >
        <div className="glass-light-strong flex items-center gap-2 rounded-full p-1.5 shadow-[0_18px_50px_-24px_oklch(0.2_0.04_250/0.55)]">
          <a
            href="#top"
            className="flex size-11 items-center justify-center rounded-full text-white shadow-inner"
            style={{ background: ICE }}
            aria-label="National Snow — back to top"
          >
            <Snowflake className="size-5" strokeWidth={2.4} />
          </a>
          <div className="hidden px-1 sm:block">
            <p className="font-display text-[15px] leading-none tracking-tight" style={{ color: INK }}>
              National Snow
            </p>
            <p className="font-mono2 mt-0.5 text-[9px] uppercase tracking-[0.18em] text-[oklch(0.4_0.03_250)]">
              Peel · GTA
            </p>
          </div>
          <button
            type="button"
            onClick={() => openQuote("nav")}
            className="whitespace-nowrap rounded-full px-4 py-3 text-sm font-medium text-[oklch(0.98_0.01_88)] transition-colors hover:brightness-110 sm:px-7"
            style={{ background: INK }}
          >
            Get a Free Quote
          </button>
          <button
            onClick={() => setOpen(true)}
            className="flex size-11 items-center justify-center rounded-full bg-white shadow-md transition-transform hover:scale-105"
            aria-label="Open menu"
          >
            <span className="flex flex-col gap-1.5">
              <span className="h-[2px] w-4 rounded" style={{ background: INK }} />
              <span className="h-[2px] w-4 rounded" style={{ background: INK }} />
            </span>
          </button>
        </div>
      </motion.nav>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="fixed inset-0 z-[60] flex flex-col items-center justify-center backdrop-blur-2xl"
            style={{ background: "rgba(11,26,44,0.92)" }}
          >
            <button
              onClick={() => setOpen(false)}
              className="absolute right-6 top-6 flex size-12 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
              aria-label="Close menu"
            >
              <X className="size-5" />
            </button>
            {MENU_LINKS.map((l, i) => (
              <motion.a
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                initial={{ y: 40, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.06 * i, type: "spring", stiffness: 100, damping: 16 }}
                className="font-display py-2 text-5xl text-white transition-colors hover:text-[#7ab8ff] md:text-6xl"
              >
                {l.label}
              </motion.a>
            ))}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.34 }}
              className="mt-8 flex flex-wrap items-center justify-center gap-3 px-6"
            >
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  openQuote("menu");
                }}
                className="rounded-full px-6 py-3 text-sm font-semibold text-white shadow-lg transition hover:brightness-110"
                style={{ background: ICE }}
              >
                Get a free quote
              </button>
              {MENU_PORTAL.map((l) => (
                <a
                  key={l.href}
                  href={l.href}
                  className="font-mono2 rounded-full border border-white/15 bg-white/5 px-5 py-3 text-[11px] uppercase tracking-[0.18em] text-white/70 transition-colors hover:text-white"
                >
                  {l.label}
                </a>
              ))}
            </motion.div>
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.4 }}
              className="font-mono2 mt-10 text-xs uppercase tracking-[0.25em] text-white/40"
            >
              Toronto · GTA · Southern Ontario
            </motion.p>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

/* ---------------------------------- hero ---------------------------------- */

function Hero() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const p = useSpring(scrollYProgress, { stiffness: 110, damping: 28, restDelta: 0.001 });

  const aOpacity = useTransform(p, [0.32, 0.52], [1, 0]);
  const aScale = useTransform(p, [0, 0.55], [1, 1.12]);
  const aY = useTransform(p, [0.2, 0.55], [0, -120]);

  const bOpacity = useTransform(p, [0.42, 0.6], [0, 1]);
  const bScale = useTransform(p, [0.35, 1], [1.18, 1]);
  const bParallax = useTransform(p, [0.6, 1], [0, -60]);

  const scrollPillOpacity = useTransform(p, [0, 0.15], [1, 0]);
  const deskVideoRef = useRef<HTMLVideoElement>(null);
  const roadVideoRef = useRef<HTMLVideoElement>(null);

  useMotionValueEvent(p, "change", (v) => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const desk = deskVideoRef.current;
    const road = roadVideoRef.current;
    if (reduce) {
      desk?.pause();
      road?.pause();
      return;
    }
    if (v < 0.52) desk?.play().catch(() => {});
    else desk?.pause();
    if (v >= 0.42) road?.play().catch(() => {});
    else road?.pause();
  });

  return (
    <section ref={ref} id="hero" className="relative h-[280vh]">
      <div className="sticky top-0 h-screen overflow-hidden">
        <div className="pointer-events-none absolute inset-x-0 top-0 z-30 hidden justify-center px-4 pt-4 md:flex">
          <div className="glass-light pointer-events-auto flex items-center gap-4 rounded-full px-4 py-2 text-[11px] text-[oklch(0.28_0.03_250)] shadow-sm">
            <span className="font-mono2 uppercase tracking-[0.18em] text-[oklch(0.45_0.03_250)]">
              Brampton yard
            </span>
            <span aria-hidden className="h-3 w-px bg-[oklch(0.27_0.04_250/0.12)]" />
            <span>30 Intermodal Dr, Unit 8</span>
            <span aria-hidden className="h-3 w-px bg-[oklch(0.27_0.04_250/0.12)]" />
            {/*
              -my-1.5 py-1.5: the text is 11px, so the anchor's own box was 17px tall — under the
              24px minimum for a tap target, and this is the one-tap "call us" on a site people
              open on a phone during a storm. The negative margin absorbs the padding so the pill
              doesn't grow.
            */}
            <a
              href={CONTACT.phoneHref}
              className="focus-visible:ring-ring/60 -my-1.5 inline-flex items-center gap-1.5 rounded-full py-1.5 font-medium hover:underline focus-visible:outline-none focus-visible:ring-2"
            >
              <Phone className="size-3" style={{ color: ICE }} />
              {CONTACT.phone}
            </a>
          </div>
        </div>
        {/* Scene A — worker clearing a walk with a snowblower, headline on top */}
        <motion.div style={{ opacity: aOpacity, scale: aScale }} className="absolute inset-0">
          <video
            ref={deskVideoRef}
            className="h-full w-full object-cover"
            src="/videos/hero-worker.mp4"
            poster="/images/hero-worker.jpg"
            muted
            loop
            playsInline
            preload="auto"
            autoPlay
            aria-label="National Snow worker clearing a snowy walkway with a snowblower at dusk, plow truck waiting behind"
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "linear-gradient(to bottom, oklch(0.16 0.04 250 / 0.45) 0%, oklch(0.16 0.04 250 / 0.62) 38%, oklch(0.16 0.04 250 / 0.55) 72%, oklch(0.16 0.04 250 / 0.4) 100%)",
            }}
          />
          <motion.div
            style={{ y: aY }}
            className="absolute inset-0 flex -translate-y-[1.5vh] flex-col items-center justify-center px-6 text-center"
          >
            <p className="font-mono2 mb-4 text-[10px] uppercase tracking-[0.2em] text-white/75">
              Booking winter 2026/27 · Homes & lots from Caledon to the lake
            </p>
            <h2
              className="font-display text-[7.2vw] leading-[0.92] tracking-tight text-balance text-white drop-shadow-[0_4px_24px_oklch(0.12_0.04_250/0.65)] sm:text-4xl md:text-5xl lg:text-[3.45rem]"
            >
              Cleared before
              <br />
              the coffee{" "}
              <span
                className="font-script inline-block -rotate-2 align-baseline text-[8.4vw] sm:text-[2.6rem] md:text-5xl lg:text-[3.4rem]"
                style={{ color: TUNGSTEN }}
              >
                cools.
              </span>
            </h2>
            <p className="font-ui mx-auto mt-4 max-w-[34ch] text-sm leading-relaxed text-white/85 text-pretty drop-shadow-[0_2px_12px_oklch(0.12_0.04_250/0.5)] md:text-[15px]">
              National Snow Removal runs overnight routes out of Brampton. Driveways,
              plazas, and hospital bays across Peel and the GTA, on trigger, every storm.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => openQuote("hero")}
                className="rounded-full px-7 py-3.5 text-sm font-medium text-[oklch(0.18_0.04_250)] shadow-lg transition-transform hover:scale-[1.03]"
                style={{ background: TUNGSTEN }}
              >
                Get a Free Quote
              </button>
              <a
                href={CONTACT.phoneHref}
                className="rounded-full border border-white/35 bg-white/12 px-7 py-3.5 text-sm font-medium text-white backdrop-blur-md"
              >
                Call {CONTACT.phone}
              </a>
            </div>
          </motion.div>
          <motion.div
            style={{ opacity: scrollPillOpacity }}
            className="absolute bottom-8 left-8"
          >
            <div className="font-mono2 flex items-center gap-2 rounded-full bg-neutral-950/40 px-4 py-1.5 text-[11px] uppercase tracking-[0.2em] text-white/90 backdrop-blur-md">
              <span className="size-1.5 animate-pulse rounded-full bg-white" />
              Scroll
            </div>
          </motion.div>
        </motion.div>

        {/* Scene B — branded plow truck on the road, "Plow. Shovel. Salt." on top */}
        <motion.div style={{ opacity: bOpacity }} className="absolute inset-0">
          <motion.div style={{ scale: bScale }} className="h-full w-full">
            <video
              ref={roadVideoRef}
              className="h-full w-full object-cover"
              src="/videos/hero-truck.mp4"
              poster="/images/hero-truck.jpg"
              muted
              loop
              playsInline
              preload="metadata"
              aria-label="National Snow plow truck clearing a residential street, camera pulling back over the neighbourhood to the Toronto skyline"
            />
          </motion.div>
          {/* The replacement clip is bright snow (the old one was a night scene), so the
              headline needs a scrim to stay legible over it. */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "linear-gradient(to bottom, oklch(0.16 0.04 250 / 0.34) 0%, oklch(0.16 0.04 250 / 0.58) 38%, oklch(0.16 0.04 250 / 0.54) 72%, oklch(0.16 0.04 250 / 0.38) 100%)",
            }}
          />
          <motion.div
            style={{ y: bParallax }}
            className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center"
          >
            <h2 className="font-display text-[13vw] leading-[0.92] tracking-tight text-[oklch(0.98_0.01_88)] drop-shadow-[0_4px_24px_oklch(0.18_0.04_250/0.55)] sm:text-7xl md:text-8xl">
              <WordReveal words={["Plow."]} progress={p} range={[0.5, 0.56]} />
              <br />
              <WordReveal words={["Shovel."]} progress={p} range={[0.56, 0.62]} />
              <br />
              <WordReveal words={["Salt."]} progress={p} range={[0.62, 0.68]} />
            </h2>
            <motion.p
              style={{
                opacity: useTransform(p, [0.7, 0.78], [0, 1]),
                y: useTransform(p, [0.7, 0.78], [30, 0]),
                color: TUNGSTEN,
              }}
              className="font-script mt-2 text-[8vw] drop-shadow-[0_2px_12px_oklch(0.18_0.04_250/0.5)] sm:text-5xl"
            >
              all in one call
            </motion.p>
          </motion.div>
          <motion.p
            style={{ opacity: useTransform(p, [0.72, 0.82], [0, 0.75]) }}
            className="font-mono2 absolute bottom-28 left-8 rounded-full bg-neutral-950/35 px-3.5 py-1.5 text-[11px] uppercase tracking-[0.22em] text-white/90 backdrop-blur-sm"
          >
            ❆ 24/7 Dispatch Line · {CONTACT.phone}
          </motion.p>
          <motion.p
            style={{ opacity: useTransform(p, [0.72, 0.82], [0, 0.75]) }}
            className="font-mono2 absolute bottom-28 right-8 hidden rounded-full bg-neutral-950/35 px-3.5 py-1.5 text-[11px] uppercase tracking-[0.22em] text-white/90 backdrop-blur-sm sm:block"
          >
            Winter-ready, stress-free
          </motion.p>
        </motion.div>

        <Snowfall count={36} className="z-10" />
      </div>
    </section>
  );
}

/* -------------------------------- services --------------------------------- */

/**
 * The hand-written line that introduces a section.
 *
 * Four sections hand-rolled this with the same copy-pasted animation props, and all four
 * ended up with the kicker sitting on top of the heading below it. Two reasons: Caveat's ink
 * reaches well outside the line box its font-size implies, and the line is rotated, so on a
 * long kicker the low end dips a further ~10px. The clearance lives here now — generous
 * leading, a real bottom margin, and a tilt that eases off as the line gets longer — so a
 * fifth section can't reintroduce the collision.
 */
function SectionKicker({
  children,
  opacity = 0.7,
  className = "",
}: {
  children: string;
  opacity?: number;
  className?: string;
}) {
  const tilt = children.length > 22 ? -2 : -4;
  return (
    <motion.p
      initial={{ opacity: 0, rotate: tilt - 2, y: 10 }}
      whileInView={{ opacity, rotate: tilt, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      /*
        pb-2 as well as mb-3, because the kicker and the heading under it are adjacent block
        siblings: the mb collapses into the heading's mt and only the larger survives, so on its
        own the mb guarantees nothing. Padding never collapses, so this is the floor.
      */
      className={`font-hand mb-3 block pb-2 text-2xl leading-[1.7] ${className}`}
    >
      {children}
    </motion.p>
  );
}

const SERVICES: [string, string, LucideIcon][] = [
  ["Residential Snow Removal", "Driveways, walkways, and stairs, cleared on schedule, every time.", Home],
  ["Commercial Snow Plowing", "Keep your lot safe and open for business, no matter the forecast.", Building2],
  ["Salting & De-Icing", "Eco-friendly salt applications that stop ice before it starts.", Sparkles],
  ["Sidewalk & Walkway Clearing", "Hand crews for the places plows can’t reach.", Footprints],
  ["24/7 Storm Response", "Overnight and emergency clearing when storms hit hard.", Zap],
  ["Seasonal Contracts", "Set-and-forget coverage with priority routing all winter.", CalendarCheck],
];

function Services() {
  return (
    <section id="services" className="relative py-28 md:py-40" style={{ background: PAPER }}>
      <div className="mx-auto max-w-5xl px-6">
        <div className="mb-14 grid items-end gap-8 md:mb-20 md:grid-cols-[minmax(0,1fr)_15.5rem]">
          <div>
            <SectionKicker className="text-[oklch(0.5_0.03_250)]">
              the work, by the route sheet
            </SectionKicker>
            <motion.h2
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ type: "spring", stiffness: 80, damping: 16 }}
              className="font-display text-5xl leading-[0.95] tracking-tight md:text-7xl"
              style={{ color: INK }}
            >
              What we clear
              <span className="font-script ml-3 inline-block -rotate-2 text-5xl md:text-7xl" style={{ color: ICE }}>
                overnight.
              </span>
            </motion.h2>
          </div>
          <p className="font-ui text-sm leading-relaxed text-[oklch(0.46_0.03_250)] text-pretty md:text-right">
            One seasonal contract. Plastic-edge blades, eco salt, photo proof. No 6 a.m. phone tag.
          </p>
        </div>

        <div>
          {SERVICES.map(([cat, detail], i) => (
            <motion.button
              key={cat}
              type="button"
              onClick={() => openQuote("services")}
              initial={{ opacity: 0, y: 28 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.5, delay: i * 0.04 }}
              className="group relative grid w-full gap-2 border-t border-[oklch(0.27_0.04_250/0.1)] py-7 text-left transition-colors last:border-b hover:bg-[oklch(0.99_0.01_88)] md:grid-cols-[4.5rem_1fr_auto] md:items-baseline md:gap-8 md:py-9"
            >
              <span className="font-mono2 text-[11px] tabular-nums tracking-[0.18em] text-[oklch(0.55_0.04_248)]">
                {String(i + 1).padStart(2, "0")}
              </span>
              <div>
                <h3 className="font-display text-3xl tracking-tight md:text-[2.15rem]" style={{ color: INK }}>
                  {cat}
                </h3>
                <p className="font-ui mt-1.5 max-w-xl text-[15px] leading-relaxed text-[oklch(0.48_0.03_250)] md:text-base">
                  {detail}
                </p>
              </div>
              <span className="hidden items-center gap-2 self-center md:flex">
                <span className="font-mono2 text-[10px] uppercase tracking-[0.2em] text-[oklch(0.55_0.03_250)] opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                  Get quote
                </span>
                <span
                  className="flex size-10 -translate-x-2 items-center justify-center rounded-full border border-[oklch(0.27_0.04_250/0.12)] opacity-0 transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100"
                  style={{ color: ICE }}
                >
                  <ArrowUpRight className="size-4" />
                </span>
              </span>
            </motion.button>
          ))}
        </div>

        <motion.p
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 0.7 }}
          viewport={{ once: true }}
          transition={{ delay: 0.3 }}
          className="font-hand mt-10 text-right text-2xl text-[oklch(0.5_0.03_250)]"
        >
          …and anywhere else the lake-effect lands&nbsp;&nbsp;↴
        </motion.p>
      </div>
    </section>
  );
}

/* --------------------------------- marquee --------------------------------- */

const MARQUEE_ITEMS = [
  "Winter-ready, stress-free.",
  "Brampton",
  "Mississauga",
  "Caledon",
  "Etobicoke",
  "Toronto",
  "Vaughan",
  "Woodbridge",
  "North York",
  "Markham",
  "Oakville",
  "Ajax",
];

function Marquee() {
  const row = [...MARQUEE_ITEMS, ...MARQUEE_ITEMS];
  return (
    <section aria-hidden className="relative z-20 -my-8 -rotate-1 select-none">
      <div className="overflow-hidden py-4 shadow-lg" style={{ background: ICE }}>
        <div className="marquee-track flex w-max items-center gap-8 whitespace-nowrap">
          {[0, 1].map((half) => (
            <div key={half} className="flex items-center gap-8">
              {row.map((t, i) => (
                <span
                  key={`${half}-${i}`}
                  className={`flex items-center gap-8 ${
                    i === 0 ? "font-display text-2xl font-semibold tracking-tight" : "font-script text-3xl"
                  } text-white`}
                >
                  {t}
                  <span className="text-xl text-white/70">✦</span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------- map section ------------------------------- */

type Location = {
  name: string;
  label: string;
  area: string;
  desc: string;
  chips: string[];
  icon: LucideIcon;
  img: string;
  accent: string;
  pin: { x: number; y: number };
};

/*
 * Order matters, and it has to run west → east.
 *
 * Each entry owns one sixth of the section's scroll (see MapPin's `range`), and during that
 * slice the map has panned to a specific place, so a pin has to sit inside its own slice's
 * window or it is simply not on screen when it fires.
 *
 * Measured on a 1440x900 viewport rather than estimated, because the estimate was wrong the
 * first time: the window shows ~44.8% of the image width, 1% of image width is 32.1 screen
 * px, and the pan moves ~1850px of image per 1.0 of scroll progress. A pin lights at
 * range[0] + 0.09 (see MapPin for why), by which point its slice has already panned ~166px.
 * The workable x for each slice, in order, is about 20 / 33 / 47 / 57 / 69 / 80.
 *
 * Two things bite here, and both were found by measuring rather than by eye:
 *
 * 1. A pin enters its slice from the right, and the location card owns x 980–1400 on desktop.
 *    So the binding constraint is not the slice centre, it is the card — see MapPin.
 *
 * 2. The painted features are not evenly spaced across the artwork, so "the right building"
 *    is sometimes outside its slice's usable range. The hospital block runs x 69–74 and the
 *    campus behind it to x 82; only its western end is reachable. Anchor to the reachable
 *    edge of the right feature rather than the centre of the wrong one.
 *
 * This was previously ordered Plazas → Homes → Schools → Estates → Hospitals → Offices,
 * which put the Estates pin at x=88 during a slice that only showed up to x≈84 — it
 * pointed at nothing, and Offices at x=49 fired when the window had already left it
 * behind. If you reorder these, re-measure; do not trust the arithmetic alone.
 */
const LOCATIONS: Location[] = [
  {
    name: "Retail Plazas",
    img: "/images/loc-plaza.webp",
    accent: "#4a9eff",
    label: "Shopping Plaza",
    area: "Mississauga · Square One",
    desc: "Full-lot clearing before doors open: scraped, salted and safe by 6 a.m.",
    chips: ["Front-End Loader", "Salt Spreader", "Sidewalk Crew"],
    icon: Building2,
    pin: { x: 20, y: 52 },
  },
  {
    name: "Homes & Driveways",
    img: "/images/loc-home.webp",
    accent: "#e08a3a",
    label: "Residential",
    area: "Brampton · Caledon",
    desc: "Your driveway, walkway and steps cleared before your coffee's ready.",
    chips: ["ATV Plow", "Snow Blower", "Ice Melt"],
    icon: Home,
    pin: { x: 33, y: 66 },
  },
  {
    name: "Offices & Campuses",
    img: "/images/loc-office.webp",
    accent: "#2ea3ab",
    label: "Corporate",
    area: "Markham · Hwy 7",
    desc: "Lots, docks and walkways cleared around shift changes, logged every visit.",
    chips: ["Wheel Loader", "Salt Bins", "Site Logs"],
    icon: Briefcase,
    pin: { x: 47, y: 60 },
  },
  {
    name: "Schools & Daycares",
    img: "/images/loc-school.webp",
    accent: "#7b6ad4",
    label: "Schools & Campuses",
    area: "North York · York U",
    desc: "Bus loops and playgrounds cleared on a 4 a.m. school-day trigger.",
    chips: ["Dump Truck", "Brine System", "Safety Crew"],
    icon: School,
    pin: { x: 57, y: 48 },
  },
  {
    name: "Hospitals & Clinics",
    img: "/images/loc-hospital.webp",
    accent: "#d45b5b",
    label: "Healthcare",
    area: "Downtown · Hospital Row",
    desc: "Zero-ice policy. Ambulance bays and ER entrances on 24/7 watch.",
    chips: ["24/7 Crew", "Brine Truck", "Priority Route"],
    icon: Hospital,
    // Was (72, 58), which was open highway interchange and rail — the pin pointed at nothing.
    // The painted hospital block (multi-storey slab with a covered drop-off canopy) runs
    // x 69–74, y 38–48. Anchored at its western edge on purpose: the card owns x 980–1400,
    // and at x 71+ this pin's label was still inside that even after the fade-in delay.
    pin: { x: 69, y: 47 },
  },
  {
    name: "Private Estates",
    img: "/images/loc-estate.webp",
    accent: TUNGSTEN,
    label: "Estates",
    area: "Bridle Path",
    desc: "Gated drives and motor courts with white-glove crews and heated-surface care.",
    chips: ["Skid Steer", "Heated Mats", "Concierge Line"],
    icon: Castle,
    pin: { x: 80, y: 64 },
  },
];

type MapLabel = {
  text: string;
  x: number;
  y: number;
  kind: "city" | "landmark" | "note" | "lake" | "rail" | "yard";
  icon?: LucideIcon;
};

/*
 * Percentages are of the map image, not the viewport, so they move with the artwork.
 *
 * Only y 17%–83% is ever on screen: the image renders at 150vh centred on a 100vh
 * sticky viewport, so the top and bottom sixths are always cropped. The floating nav eats
 * the bottom of that, so the usable band is y 19–74 — see note 1 below. Chips are centred
 * on their coordinate, so keep x under about 95 or the chip hangs off the right edge of
 * the image at the end of the pan.
 *
 * These are re-read against the daylight map (1935x813). Anything anchored to a painted
 * feature — the airport apron, the plaza strip, the CN Tower, the hospital helipad, the
 * plow yard — has to be re-measured if the artwork is ever swapped again; the city names
 * are decorative and only need to stay in the pale distance band.
 *
 * Two collisions to keep in mind, both found by screenshotting mid-pan:
 *
 * 1. The floating bottom nav sits over this section, roughly the centre 400px of the last
 *    70px of the viewport. In image terms that is below y≈75, and because labels drift
 *    horizontally with the pan, ANY label below y≈75 near mid-x will slide under the nav
 *    at some scroll position. "Lake Ontario" and the plows note were at y 79 and both got
 *    swallowed; they are at 73 now. The usable band is really y 19–74, not 19–81.
 *
 * 2. Landmark chips and MapPin chips share this coordinate space but are anchored
 *    differently — a pin is translated -118% so it floats ABOVE its own y, into the ~5%
 *    of image height above it. Keep landmarks at least 8% of image height away from any
 *    pin, or measure. There used to be a "York University" chip at (56, 43) which the
 *    Schools pin at (57, 48) landed directly on top of; it was also redundant, since that
 *    pin already writes "North York · York U" underneath itself. Removed rather than
 *    moved: the illustration has no second campus to anchor it to.
 */
const MAP_LABELS: MapLabel[] = [
  { text: "Caledon", x: 8, y: 22, kind: "city" },
  { text: "Brampton", x: 18, y: 20, kind: "city" },
  { text: "Vaughan", x: 50, y: 20, kind: "city" },
  { text: "Woodbridge", x: 40, y: 21, kind: "city" },
  { text: "Richmond Hill", x: 76, y: 20, kind: "city" },
  { text: "Oakville", x: 4, y: 33, kind: "city" },
  { text: "Mississauga", x: 16, y: 26, kind: "city" },
  { text: "Etobicoke", x: 30, y: 24, kind: "city" },
  { text: "Toronto", x: 48, y: 24, kind: "city" },
  { text: "North York", x: 69, y: 22, kind: "city" },
  { text: "Scarborough", x: 84, y: 22, kind: "city" },
  { text: "Markham", x: 92, y: 20, kind: "city" },
  { text: "Ajax", x: 95, y: 46, kind: "city" },
  { text: "Pearson YYZ", x: 10, y: 30, kind: "landmark", icon: Plane },
  { text: "Square One", x: 20, y: 42, kind: "landmark", icon: ShoppingBag },
  { text: "CN Tower · Downtown", x: 61, y: 20, kind: "landmark", icon: Building2 },
  { text: "Hospital Row", x: 77, y: 50, kind: "landmark", icon: Hospital },
  { text: "Bridle Path", x: 87, y: 57, kind: "landmark", icon: Castle },
  { text: "High Park", x: 35, y: 28, kind: "landmark", icon: Landmark },
  { text: "Scarborough Bluffs", x: 91, y: 76, kind: "landmark", icon: Waves },
  { text: "GO Lakeshore", x: 88, y: 39, kind: "rail", icon: TrainFront },
  { text: "Lake Ontario", x: 64, y: 73, kind: "lake", icon: Waves },
  { text: "Brampton Yard Home", x: 16, y: 65, kind: "yard" },
  { text: "our plows run all night", x: 46, y: 73, kind: "note" },
];

function MapLabelChip({ label }: { label: MapLabel }) {
  if (label.kind === "note") {
    return (
      <span className="font-hand text-xl text-[oklch(0.32_0.04_250)] drop-shadow-[0_1px_0_oklch(0.98_0.01_88)] rotate-[-2deg]">
        {label.text}
      </span>
    );
  }
  if (label.kind === "lake") {
    return (
      <span className="flex items-center gap-1.5 rounded-full bg-[oklch(0.42_0.08_236/0.88)] px-3 py-1.5 text-[oklch(0.97_0.01_220)] shadow-lg ring-1 ring-white/20">
        <Waves className="size-3" />
        <span className="font-mono2 text-[10px] font-semibold uppercase tracking-[0.18em]">{label.text}</span>
      </span>
    );
  }
  if (label.kind === "rail") {
    return (
      <span className="flex items-center gap-1.5 rounded-full bg-[#2f7a4b] px-2.5 py-1.5 text-white shadow-md ring-1 ring-white/25">
        <TrainFront className="size-3" />
        <span className="font-mono2 text-[10px] font-semibold uppercase tracking-[0.14em]">{label.text}</span>
      </span>
    );
  }
  if (label.kind === "yard") {
    return (
      <span className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[oklch(0.22_0.04_250)] shadow-lg ring-1 ring-[oklch(0.22_0.04_250/0.12)]" style={{ background: TUNGSTEN }}>
        <Home className="size-3" />
        <span className="font-mono2 text-[10px] font-semibold uppercase tracking-[0.14em]">{label.text}</span>
      </span>
    );
  }
  const Icon = label.icon;
  return (
    <span className="glass-light-strong flex items-center gap-1.5 rounded-full px-3 py-1.5 shadow-lg">
      {label.kind !== "city" && Icon && <Icon className="size-3" style={{ color: ICE }} />}
      <span
        className={
          label.kind === "city"
            ? "font-mono2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[oklch(0.26_0.04_250)]"
            : "text-[11px] font-medium text-[oklch(0.26_0.04_250)]"
        }
      >
        {label.text}
      </span>
    </span>
  );
}

function MapPin({
  pin,
  label,
  area,
  progress,
  range,
}: {
  pin: { x: number; y: number };
  label: string;
  area: string;
  progress: MotionValue<number>;
  range: [number, number];
}) {
  /*
   * The pin is lit for the middle of its slice, not the whole of it, and that is load-bearing.
   *
   * The location card is anchored `sm:right-10 max-w-[420px]`, so on a 1440px viewport it owns
   * x 980–1400. A pin enters its slice from the RIGHT — that is the direction the map pans —
   * so at the start of its own slice every pin is still inside the card's footprint, and the
   * card is glass rather than opaque, so a pin underneath it showed through as a half-legible
   * word sliced down the middle. Measured at slice start: Offices overlapped the card by 5px,
   * Schools 24px, Estates 66px and Hospitals 150px.
   *
   * Lighting at range[0] + 0.09 buys ~166px of leftward travel first, which clears all six.
   * It also sequences nicely against the card, which is fully opaque by range[0] + 0.078.
   * The fade-out is pushed to range[1] + 0.05 so a pin lingers until just before the next one
   * lights, instead of leaving a long stretch of map with nothing marked on it.
   *
   * If you widen the card, lengthen an `area` string, or move a pin east, re-measure — the
   * clearance is only ~20–50px on the eastern pins. Note this is a desktop concern only: on
   * mobile the card is `inset-x-4` and spans the full width, so pins pass behind it by design.
   */
  const act = useTransform(
    progress,
    [range[0] + 0.09, range[0] + 0.11, range[1] + 0.05, range[1] + 0.075],
    [0, 1, 1, 0]
  );
  return (
    <div
      className="pointer-events-none absolute z-10"
      style={{ left: `${pin.x}%`, top: `${pin.y}%`, transform: "translate(-50%, -118%)" }}
    >
      <motion.div style={{ opacity: act }} className="flex flex-col items-center">
        <span className="glass-dark-snow font-mono2 whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] uppercase tracking-[0.14em] text-white shadow-lg">
          {label}
        </span>
        {/* leading-tight, not leading-none: Caveat's descenders escaped a zero-leading box and
            landed on the location card's headline underneath.

            Dark ink on a light casing, not the reverse. This used to be white text with a navy
            glow, which worked over the night map but vanished over the daylight one — a fifth
            of that artwork is brighter than 82% gray, including patches of pure white snow.

            The casing is eight 1px offsets plus one soft blur, which is the cartographer's
            trick: it wraps every stroke in white so the ink is legible over ANY part of the
            map, not just the snow. It has to be one `text-shadow` — the map is mostly white,
            but the Retail Plazas note lands on a dark asphalt parking lot, where dark ink with
            only a soft glow was readable by halo alone. Note this is `[text-shadow:…]` and not
            two `drop-shadow-[…]` classes: those set the same CSS property, so Tailwind emits
            both and the loser is silently dropped. */}
        <span className="font-hand mt-1.5 whitespace-nowrap text-lg leading-tight text-[oklch(0.28_0.05_252)] [text-shadow:0_1px_0_#fff,1px_0_0_#fff,0_-1px_0_#fff,-1px_0_0_#fff,1px_1px_0_#fff,-1px_1px_0_#fff,1px_-1px_0_#fff,-1px_-1px_0_#fff,0_2px_7px_#fff]">
          {area}
        </span>
      </motion.div>
    </div>
  );
}

function LocationCard({
  loc,
  index,
  total,
  progress,
}: {
  loc: Location;
  index: number;
  total: number;
  progress: MotionValue<number>;
}) {
  const s = 1 / total;
  const enter = useTransform(progress, [index * s, index * s + s * 0.55], [0, 1]);
  const exit = useTransform(
    progress,
    [(index + 1) * s, (index + 1) * s + s * 0.45],
    [0, 1]
  );
  const y = useTransform<number, number>([enter, exit], ([e, x]) => (1 - e) * 180 - x * 56);
  const x = useTransform<number, number>([enter, exit], ([e, x]) => (1 - e) * 60 - x * 28);
  const scale = useTransform(exit, [0, 1], [1, 0.93]);
  const opacity = useTransform<number, number>([enter, exit], ([e, x]) =>
    Math.min(1, Math.max(0, (e - 0.35) / 0.5)) * Math.max(0, 1 - x * 2.2)
  );
  const Icon = loc.icon;

  return (
    <motion.article
      style={{ y, x, scale, opacity, zIndex: index + 1 }}
      className="glass-dark-snow absolute inset-x-4 top-1/2 mx-auto w-full max-w-[420px] -translate-y-1/2 overflow-hidden rounded-[1.75rem] shadow-2xl shadow-neutral-900/40 sm:right-10 sm:left-auto sm:mx-0"
    >
      <div className="relative h-40 w-full overflow-hidden md:h-44">
        <img
          src={loc.img}
          alt={loc.name}
          className="absolute inset-0 h-full w-full object-cover"
          loading="lazy"
        />
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(to top, oklch(0.19 0.035 255 / 0.92), oklch(0.19 0.035 255 / 0.15) 55%, transparent)`,
          }}
        />
        <div
          className="absolute inset-x-0 top-0 h-1"
          style={{ background: `linear-gradient(90deg, ${loc.accent}, transparent)` }}
        />
        <span
          className="absolute right-4 top-4 flex size-11 items-center justify-center rounded-xl text-white shadow-lg ring-1 ring-white/40"
          style={{ background: `linear-gradient(135deg, ${loc.accent}, ${ICE})` }}
        >
          <Icon className="size-5" strokeWidth={2.2} />
        </span>
        <p className="font-mono2 absolute bottom-3 left-5 text-[10px] uppercase tracking-[0.22em] text-white/75">
          {loc.label} <span style={{ color: loc.accent }}>·</span> {loc.area}
        </p>
      </div>
      <div className="p-6 pt-3 md:p-7 md:pt-3">
        <h3 className="font-display text-2xl tracking-tight" style={{ color: PAPER }}>
          {loc.name}
        </h3>
        <p className="font-display mt-2 text-lg leading-snug text-white/80">{loc.desc}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          {loc.chips.map((c) => (
            <span
              key={c}
              className="font-mono2 rounded-full border border-white/20 bg-[oklch(0.17_0.03_255/0.62)] px-3 py-1.5 text-[10px] uppercase tracking-[0.12em] text-white/90"
            >
              {c}
            </span>
          ))}
        </div>
      </div>
    </motion.article>
  );
}

function CoverageMap() {
  const ref = useRef<HTMLDivElement>(null);
  const imgWrapRef = useRef<HTMLDivElement>(null);
  const [pan, setPan] = useState(0);

  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const p = useSpring(scrollYProgress, { stiffness: 90, damping: 26, restDelta: 0.0005 });

  useEffect(() => {
    const measure = () => {
      const el = imgWrapRef.current;
      if (!el) return;
      setPan(Math.max(0, el.offsetWidth - window.innerWidth));
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  const x = useTransform(p, [0.02, 0.98], [0, -pan]);
  const headingOpacity = useTransform(p, [0, 0.06], [1, 0]);

  const n = LOCATIONS.length;

  /*
   * 760vh, not 640vh. The scroll length has to keep pace with how far the map has to
   * travel, and the daylight artwork is 2.38:1 where the old night one was 2.00:1.
   *
   * At 150vh tall on a 1440x900 viewport the image is now 3213px wide instead of 2700,
   * so the pan grew from 1260px to 1773px — 41% further. Left at 640vh the map whipped
   * past 41% faster. 760vh gives 660vh of travel, which lands the pan rate back within
   * 15% of the old one on desktop and, as it happens, exactly on it at 390x844.
   *
   * The bg only shows before the image paints, or on a viewport wider than 3.57:1 where
   * the artwork no longer spans it. Pale slate rather than the old navy so neither case
   * reads as a broken dark band against a near-white map.
   */
  return (
    <section ref={ref} id="coverage" className="relative h-[760vh] bg-[#b9c2cf]">
      <div className="sticky top-0 h-screen overflow-hidden">
        {/* panning map */}
        <motion.div
          ref={imgWrapRef}
          style={{ x, translateY: "-50%" }}
          className="absolute left-0 top-1/2 h-[150vh] w-max"
        >
          <img
            src="/images/snow-map.jpg"
            alt="Illustrated daytime winter map of the GTA seen from the air: plow yard and salt dome, retail plazas, snow-covered streets and homes, the downtown skyline and CN Tower, a hospital campus, gated estates, a GO train and the ice on Lake Ontario"
            className="h-full w-auto max-w-none"
            decoding="async"
            fetchPriority="low"
            onLoad={() => {
              const el = imgWrapRef.current;
              if (el) setPan(Math.max(0, el.offsetWidth - window.innerWidth));
            }}
          />
          {MAP_LABELS.map((l) => (
            <div
              key={l.text}
              className="absolute z-10"
              style={{ left: `${l.x}%`, top: `${l.y}%`, transform: "translate(-50%, -50%)" }}
            >
              <button
                type="button"
                onClick={(e) => {
                  if (l.kind === "yard") {
                    openYardHome();
                    return;
                  }
                  // zoom the city scene out of the chip the user actually clicked
                  const r = e.currentTarget.getBoundingClientRect();
                  openMapPlace(l.text, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
                }}
                className="cursor-pointer rounded-full transition hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <MapLabelChip label={l} />
              </button>
            </div>
          ))}
          {LOCATIONS.map((loc, i) => (
            <MapPin
              key={loc.name}
              pin={loc.pin}
              label={loc.name}
              area={loc.area}
              progress={p}
              range={[i / n, (i + 1) / n]}
            />
          ))}
        </motion.div>

        {/* heading chip — frosted glass so the map reads through it while the copy stays
            legible. Uses the -snow variant: the daylight map is bright enough that
            .glass-dark's 0.4 alpha drops the small mono lines to about 2:1. */}
        <motion.div
          style={{ opacity: headingOpacity }}
          className="glass-dark-snow absolute left-5 top-1/2 z-20 max-w-sm -translate-y-1/2 rounded-[1.6rem] p-6 shadow-2xl md:left-10"
        >
          <p className="font-mono2 mb-2 text-[11px] uppercase tracking-[0.22em] text-white/70">
            Coverage · Oakville to Ajax
          </p>
          <h1
            className="font-display text-3xl leading-[1.05] tracking-tight drop-shadow-[0_2px_10px_oklch(0.15_0.03_255/0.6)] md:text-[2.15rem]"
            style={{ color: PAPER }}
          >
            Homes, plazas & schools.{" "}
            <span className="font-script text-4xl md:text-[2.7rem]" style={{ color: "#bfe0ff" }}>
              If it snows,
            </span>{" "}
            we show up.
          </h1>
          <p className="font-hand mt-3 text-xl text-white/75">keep scrolling, we will drive ↴</p>
          <p className="font-mono2 mt-2 text-[10px] uppercase tracking-[0.18em] text-white/70">
            Tap a city to open its map
          </p>
          <p className="font-mono2 mt-3 border-t border-white/20 pt-3 text-[10px] uppercase tracking-[0.18em] text-white/70">
            13 cities · Lake Ontario north to Caledon
          </p>
        </motion.div>

        {/* stacked cards */}
        {LOCATIONS.map((loc, i) => (
          <LocationCard key={loc.name} loc={loc} index={i} total={n} progress={p} />
        ))}

        <Snowfall count={20} className="z-20" />
      </div>
    </section>
  );
}

/* -------------------------------- features --------------------------------- */

const STORM_SCRIM =
  "linear-gradient(100deg, oklch(0.15 0.03 255 / 0.88) 0%, oklch(0.15 0.03 255 / 0.72) 42%, oklch(0.15 0.03 255 / 0.5) 70%, oklch(0.15 0.03 255 / 0.62) 100%)";
const PROOF_SCRIM =
  "linear-gradient(260deg, oklch(0.15 0.03 255 / 0.88) 0%, oklch(0.15 0.03 255 / 0.7) 40%, oklch(0.15 0.03 255 / 0.48) 70%, oklch(0.15 0.03 255 / 0.58) 100%)";
const PET_SCRIM =
  "linear-gradient(100deg, oklch(0.14 0.03 255 / 0.93) 0%, oklch(0.14 0.03 255 / 0.82) 40%, oklch(0.16 0.03 80 / 0.62) 100%)";
const VERTICAL_VEIL =
  "linear-gradient(180deg, oklch(0.12 0.03 255 / 0.42) 0%, oklch(0.12 0.03 255 / 0.1) 38%, oklch(0.12 0.03 255 / 0.1) 68%, oklch(0.12 0.03 255 / 0.38) 100%)";

function VideoFeature({
  src,
  poster,
  label,
  eyebrow,
  headline,
  scriptWord,
  copy,
  note,
  flip,
  scrim,
  feature,
  children,
}: {
  src: string;
  poster: string;
  label: string;
  eyebrow: string;
  headline: string;
  scriptWord: string;
  copy: string;
  note: string;
  flip?: boolean;
  scrim: string;
  feature: string;
  children: React.ReactNode;
}) {
  return (
    <section data-feature={feature} className="relative isolate overflow-hidden">
      <InViewVideo
        src={src}
        poster={poster}
        label={label}
        className="absolute inset-0 h-full w-full object-cover"
      />
      <div aria-hidden className="absolute inset-0" style={{ background: scrim }} />
      <div aria-hidden className="absolute inset-0" style={{ background: VERTICAL_VEIL }} />
      <Snowfall count={18} className="opacity-50" />

      <div className="relative z-10 mx-auto grid min-h-0 max-w-6xl items-center gap-10 px-6 pt-24 pb-40 md:min-h-[90vh] md:grid-cols-2 md:gap-10 md:py-24">
        <div className={flip ? "md:order-2" : ""}>
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-100px" }}
            className="font-mono2 mb-4 text-[11px] uppercase tracking-[0.25em] text-white/70"
          >
            {eyebrow}
          </motion.p>
          <motion.h3
            initial={{ opacity: 0, y: 36 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-100px" }}
            transition={{ type: "spring", stiffness: 70, damping: 15 }}
            className="font-display text-4xl leading-[1.05] tracking-tight text-balance md:text-6xl"
            style={{ color: PAPER }}
          >
            {headline}{" "}
            <span className="font-script inline-block -rotate-2 text-5xl md:text-7xl" style={{ color: "#bfe0ff" }}>
              {scriptWord}
            </span>
          </motion.h3>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-100px" }}
            transition={{ delay: 0.15 }}
            className="font-display mt-5 max-w-md text-xl leading-snug text-pretty text-white/85"
          >
            {copy}
          </motion.p>
          <motion.p
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ delay: 0.35 }}
            className={`font-hand mt-6 inline-block text-2xl text-white/70 ${flip ? "-rotate-3" : "rotate-2"}`}
          >
            {flip ? `↱ ${note}` : `${note} ↴`}
          </motion.p>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 60, rotate: flip ? 2 : -2 }}
          whileInView={{ opacity: 1, y: 0, rotate: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          transition={{ type: "spring", stiffness: 60, damping: 16 }}
          className={`flex justify-center ${flip ? "md:order-1 md:justify-start" : "md:justify-end"}`}
        >
          {children}
        </motion.div>
      </div>
    </section>
  );
}

function DispatchCard() {
  return (
    <div className="w-full max-w-[340px] rounded-3xl bg-[#fdfaf3] p-6 shadow-2xl shadow-black/50 ring-1 ring-black/10">
      <div className="mb-4 flex items-center gap-3">
        <span
          className="flex size-11 items-center justify-center rounded-full text-white"
          style={{ background: `linear-gradient(135deg, ${ICE}, #7ab8ff)` }}
        >
          <Snowflake className="size-5" />
        </span>
        <div className="flex-1">
          <p className="font-display text-lg leading-tight text-neutral-900">Storm Dispatch</p>
          <p className="font-mono2 text-[10px] uppercase tracking-[0.18em] text-neutral-600">
            Trigger depth reached
          </p>
        </div>
        <span className="font-mono2 rounded-full bg-[#e8f2ff] px-2.5 py-1 text-[10px] uppercase tracking-wide text-[#1b5bb5]">
          6.2 cm
        </span>
      </div>
      <p className="font-display text-2xl leading-snug text-neutral-800">
        Nearest crew: <span style={{ color: ICE }}>4 min away.</span>
      </p>
      <div className="font-mono2 mt-4 space-y-2 text-[11px] uppercase tracking-[0.12em] text-neutral-700">
        <div className="flex items-center justify-between rounded-xl bg-neutral-50 px-3 py-2">
          <span>Unit 07 · Pickup + straight blade</span>
          <span className="text-[#1b5bb5]">En route</span>
        </div>
        <div className="flex items-center justify-between rounded-xl bg-neutral-50 px-3 py-2">
          <span>Unit 12 · ATV + blower</span>
          <span>Staged</span>
        </div>
      </div>
      <div className="mt-5 flex gap-2">
        <span className="flex-1 rounded-full bg-neutral-900 py-3 text-center text-sm font-medium text-white">
          Dispatch crew
        </span>
        <span className="rounded-full border border-neutral-200 px-4 py-3 text-sm text-neutral-500">
          Later
        </span>
      </div>
    </div>
  );
}

function TrackerCard() {
  return (
    <div className="w-full max-w-[340px] rounded-3xl bg-[#fdfaf3] p-6 shadow-2xl shadow-black/50 ring-1 ring-black/10">
      <div className="mb-4 flex items-center gap-3">
        <span
          className="font-display flex size-11 items-center justify-center rounded-full text-lg text-white"
          style={{ background: `linear-gradient(135deg, ${ICE}, #7ab8ff)` }}
        >
          MK
        </span>
        <div className="flex-1">
          <p className="font-display text-lg leading-tight text-neutral-900">Marcus K.</p>
          <p className="font-mono2 text-[10px] uppercase tracking-[0.18em] text-neutral-600">
            Plow Lead · Unit 07
          </p>
        </div>
        <span className="font-mono2 flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] uppercase tracking-wide text-emerald-600">
          <span className="size-1.5 animate-pulse rounded-full bg-emerald-500" />
          On your street
        </span>
      </div>
      <p className="font-mono2 mb-2 text-[10px] uppercase tracking-[0.2em] text-neutral-400">
        Route progress
      </p>
      <div className="mb-4 h-2 overflow-hidden rounded-full bg-neutral-100">
        <motion.div
          initial={{ width: "0%" }}
          whileInView={{ width: "82%" }}
          viewport={{ once: true }}
          transition={{ duration: 1.4, ease: "easeOut", delay: 0.3 }}
          className="h-full rounded-full"
          style={{ background: `linear-gradient(90deg, ${ICE}, #7ab8ff)` }}
        />
      </div>
      <div className="font-mono2 space-y-2 text-[11px] uppercase tracking-[0.12em] text-neutral-600">
        {[
          ["Driveway", "Cleared 6:41 a.m.", true],
          ["Walkway", "Cleared 6:52 a.m.", true],
          ["Front steps", "Cleared 6:58 a.m.", true],
          ["Salt & de-ice", "Spreading…", false],
        ].map(([label, status, done]) => (
          <div key={label as string} className="flex items-center justify-between border-b border-neutral-100 pb-2 last:border-0">
            <span className="flex items-center gap-2">
              {done ? (
                <Check className="size-3.5 text-emerald-500" />
              ) : (
                <Clock className="size-3.5" style={{ color: ICE }} />
              )}
              {label}
            </span>
            <span className={done ? "text-neutral-400" : "text-[#1b5bb5]"}>{status}</span>
          </div>
        ))}
      </div>
      <p className="font-mono2 mt-4 flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em] text-neutral-400">
        <ShieldCheck className="size-3.5" style={{ color: ICE }} />
        Photo proof attached to every visit
      </p>
    </div>
  );
}

function ContractCard() {
  return (
    <div className="w-full max-w-[340px] rounded-3xl bg-[#fdfaf3] p-6 text-center shadow-2xl shadow-black/50 ring-1 ring-black/10">
      <span
        className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full text-white"
        style={{ background: `linear-gradient(135deg, ${ICE}, #7ab8ff)` }}
      >
        <Check className="size-6" strokeWidth={3} />
      </span>
      <p className="font-mono2 mb-1 text-[10px] uppercase tracking-[0.2em] text-neutral-400">
        Season contract · 2026
      </p>
      <p className="font-display text-2xl leading-tight text-neutral-900">
        Winter Booked
        <br />
        Successfully!
      </p>
      <div className="mt-5 grid grid-cols-3 divide-x divide-neutral-100 rounded-2xl bg-neutral-50 py-4">
        {[
          ["Season", "Nov–Apr"],
          ["Trigger", "5 cm"],
          ["Response", "< 2 hr"],
        ].map(([k, v]) => (
          <div key={k}>
            <p className="font-mono2 text-[9px] uppercase tracking-[0.18em] text-neutral-400">{k}</p>
            <p className="font-display mt-1 text-lg text-neutral-900">{v}</p>
          </div>
        ))}
      </div>
      <div className="font-mono2 mt-4 space-y-1.5 text-left text-[10px] uppercase tracking-[0.12em] text-neutral-500">
        <div className="flex justify-between rounded-lg bg-[#f2f8ff] px-3 py-2">
          <span>Thu · Snowfall alert</span>
          <span style={{ color: ICE }}>12–15 cm</span>
        </div>
        <div className="flex justify-between rounded-lg px-3 py-2">
          <span>Sat · Flurries</span>
          <span>2–4 cm</span>
        </div>
      </div>
      <span className="mt-5 block w-full rounded-full bg-neutral-900 py-3 text-sm font-medium text-white">
        Add route to calendar
      </span>
    </div>
  );
}

const WHY_CHIPS = [
  "Priority residential & commercial services",
  "24/7 standby throughout winter",
  "Fully trained staff",
  "Easy payment plans",
  "Dedicated crews throughout winter",
];

function Features() {
  return (
    <section id="why-us" className="relative overflow-hidden" style={{ background: PAPER }}>
      <div className="mx-auto max-w-6xl px-6 pt-24 md:pt-32">
        <SectionKicker opacity={0.6} className="text-neutral-500">
          Why choose National Snow Removal?
        </SectionKicker>
        {/* Capped so five chips wrap 3 + 2 instead of stranding the fifth alone on its own row. */}
        <div className="mt-6 flex max-w-4xl flex-wrap gap-3">
          {WHY_CHIPS.map((chip, i) => (
            <motion.span
              key={chip}
              initial={{ opacity: 0, scale: 0.85, y: 12 }}
              whileInView={{ opacity: 1, scale: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ delay: i * 0.06, type: "spring", stiffness: 120, damping: 14 }}
              className="inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-white px-4 py-2.5 shadow-sm"
            >
              <span
                className="flex size-5 items-center justify-center rounded-full text-white"
                style={{ background: ICE }}
              >
                <Check className="size-3" strokeWidth={3} />
              </span>
              <span className="font-ui text-sm font-medium text-neutral-700">{chip}</span>
            </motion.span>
          ))}
        </div>
      </div>
      <StormFeature />

      <VideoFeature
        feature="proof"
        src="/videos/visit-proof.mp4"
        poster="/images/visit-proof.jpg"
        label="Technician photographing a just-cleared commercial lot as proof of the visit"
        eyebrow="GPS dispatch"
        headline="Know exactly when"
        scriptWord="we arrive"
        copy="Live GPS breadcrumbs, cleared timestamps and photo proof for every property you manage, from one driveway to forty storefronts. The crew photographs the visit before they leave."
        note="more plowing, less wondering"
        flip
        scrim={PROOF_SCRIM}
      >
        <TrackerCard />
      </VideoFeature>

      <VideoFeature
        feature="pets"
        src="/videos/pet-driveway.mp4"
        poster="/images/pet-driveway.jpg"
        label="Golden retriever walking a freshly cleared sidewalk after eco-friendly salt"
        eyebrow="Fully insured · eco-friendly salt"
        headline="Safe for pets, plants"
        scriptWord="& pavement"
        copy="Liability-free peace of mind, and eco-friendly salt that stops ice before it starts. One seasonal contract covers every storm through April: priority routing, unlimited visits."
        note="set it & forget it"
        scrim={PET_SCRIM}
      >
        <ContractCard />
      </VideoFeature>
    </section>
  );
}

/* --------------------------------- stats band -------------------------------- */

// Figures live in @/lib/company so the API can't contradict the page. Owner-confirmed.
const STATS: [number, string, string, LucideIcon][] = [
  [COMPANY_STATS.residentialProperties, "+", "Residential properties", Home],
  [COMPANY_STATS.commercialLocations, "+", "Commercial locations", Building2],
  [COMPANY_STATS.employees, "+", "Dedicated employees", HardHat],
  [yearsRunning(), "+", "Years of service", CalendarCheck],
];

function Counter({ value, suffix }: { value: number; suffix: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-80px" });
  const mv = useMotionValue(0);
  const rounded = useTransform(mv, (v) => Math.round(v).toString());
  const [display, setDisplay] = useState("0");

  useEffect(() => {
    if (inView) {
      const controls = animate(mv, value, { duration: 1.8, ease: [0.16, 1, 0.3, 1] });
      return controls.stop;
    }
  }, [inView, value, mv]);

  useEffect(() => rounded.on("change", (v) => setDisplay(v)), [rounded]);

  return (
    <span ref={ref} className="tabular-nums">
      {display}
      {suffix}
    </span>
  );
}

/**
 * A muted background video that only runs while it is on screen. These sit mid-page,
 * so autoplaying on load would spend bandwidth and battery on boxes many visitors
 * never reach. Under `prefers-reduced-motion` it stays on its poster and never starts.
 */
function InViewVideo({
  src,
  poster,
  label,
  className = "",
}: {
  src: string;
  poster: string;
  label: string;
  className?: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) el.play().catch(() => {});
        else el.pause();
      },
      { threshold: 0.25 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <video
      ref={ref}
      className={className}
      src={src}
      poster={poster}
      muted
      loop
      playsInline
      preload="metadata"
      aria-label={label}
    />
  );
}

/**
 * The "Storms don't wait" feature: full-bleed plow footage with the copy and the
 * dispatch card over it. The clip averages a luma of ~93/255, so the scrim below
 * is what keeps the light copy above AA.
 */
function StormFeature() {
  return (
    <VideoFeature
      feature="storm"
      src="/videos/storm-dispatch.mp4"
      poster="/images/storm-dispatch.jpg"
      label="Snowplow clearing a residential street during a storm"
      eyebrow="24/7 availability"
      headline="Storms don't wait,"
      scriptWord="and neither do we"
      copy="Overnight and emergency clearing when storms hit hard. The moment accumulation hits your trigger depth, the closest crew is routed to your property. No phone tag at 6 a.m."
      note="more clearing, less waiting"
      scrim={STORM_SCRIM}
    >
      <DispatchCard />
    </VideoFeature>
  );
}

function StatsBand() {
  return (
    <section className="relative overflow-hidden py-20 md:py-28" style={{ background: NAVY }}>
      <Snowfall count={22} className="opacity-40" />
      <div className="paper-grid-dark pointer-events-none absolute inset-0" />
      <div className="relative z-10 mx-auto max-w-6xl px-6">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <motion.p
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              className="font-mono2 text-[11px] uppercase tracking-[0.28em] text-[oklch(0.78_0.06_236/0.75)]"
            >
              Brampton yard · 30 Intermodal Dr, Unit 8
            </motion.p>
            <h2 className="font-display mt-3 text-4xl tracking-tight text-[oklch(0.97_0.01_88)] md:text-5xl">
              The board for
              <span className="font-script ml-3 inline-block -rotate-2 text-5xl md:text-6xl" style={{ color: TUNGSTEN }}>
                winter 26/27.
              </span>
            </h2>
          </div>
          <p className="font-ui max-w-[28ch] text-sm leading-relaxed text-[oklch(0.82_0.03_236/0.7)]">
            Booking now for homes in Peel and commercial lots across the GTA. Same crew all season.
          </p>
        </div>

        <div className="mt-12 grid gap-3 md:grid-cols-4">
          {STATS.map(([value, suffix, label], i) => (
            <motion.div
              key={label}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ delay: i * 0.08, type: "spring", stiffness: 70, damping: 16 }}
              className="rounded-2xl bg-white/[0.05] px-6 py-8 ring-1 ring-white/12"
            >
              <p className="font-mono2 text-[10px] uppercase tracking-[0.2em] text-[oklch(0.86_0.04_230/0.82)]">
                {label}
              </p>
              <p className="font-display mt-3 text-5xl tracking-tight text-[oklch(0.97_0.01_88)] md:text-6xl">
                <Counter value={value} suffix={suffix} />
              </p>
            </motion.div>
          ))}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 40, rotate: -1 }}
          whileInView={{ opacity: 1, y: 0, rotate: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          transition={{ type: "spring", stiffness: 55, damping: 16 }}
          className="mx-auto mt-14 max-w-3xl"
        >
          <InViewVideo
            src="/videos/yard-fleet.mp4"
            poster="/images/yard-fleet.jpg"
            label="Crews in hi-vis walking the line of National Snow plow trucks at the Brampton yard before dawn, checking blades and spreaders"
            className="w-full rounded-[2rem] shadow-2xl shadow-black/40 ring-1 ring-white/10"
          />
          <p className="font-hand mt-3 text-center text-2xl text-[oklch(0.82_0.03_236/0.45)]">
            pre-storm checks, 4 a.m. at the yard ↴
          </p>
        </motion.div>
      </div>
    </section>
  );
}

/* ------------------------------- testimonials ------------------------------- */

const REVIEWS: { name: string; when: string; text: string; initials: string }[] = [
  {
    name: "Aamer Shaikh",
    when: "January 2024 · Google review",
    text: "Trevor and his team at National Snow Removal are one of the best in the business. This is our first year with them and we are glad that we made the switch — on time, every storm.",
    initials: "AS",
  },
  {
    name: "Fab Los",
    when: "January 2024 · Google review",
    text: "Signed up for the service and haven't looked back since. They have a great team that is on time and fast, and out of there. Highly recommend, honestly.",
    initials: "FL",
  },
  {
    name: "John S.",
    when: "Commercial client · Google review",
    text: "They cleared our entire lot before 6AM — two storms in a row. Zero downtime for our tenants.",
    initials: "JS",
  },
];

function GoogleBadge() {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-white px-4 py-2 shadow-sm">
      <svg viewBox="0 0 24 24" className="size-4">
        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z"/>
        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"/>
        <path fill="#FBBC05" d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84z"/>
        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
      </svg>
      {/*
        The count was hardcoded at 54, which nobody could verify — and it isn't derivable,
        since our `reviews` table isn't synced from Google. Shown without a number until the
        real total (and the Google Business profile URL to link to) are confirmed.
      */}
      <span className="font-ui text-sm font-medium text-neutral-800">
        {REVIEW_COUNT === null ? "Google reviews" : `${REVIEW_COUNT} Google reviews`}
      </span>
      <span className="flex gap-0.5 text-sm" style={{ color: "#fbbc05" }}>
        {[...Array(5)].map((_, i) => (
          <Star key={i} className="size-3.5 fill-current" strokeWidth={0} />
        ))}
      </span>
    </span>
  );
}

function Testimonials() {
  const [featured, ...rest] = REVIEWS;
  return (
    <section id="crew" className="relative overflow-x-clip py-28 md:py-40" style={{ background: PAPER }}>
      <div className="mx-auto max-w-6xl px-6">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <SectionKicker className="text-[oklch(0.5_0.03_250)]">
              word on the street
            </SectionKicker>
            <motion.h2
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ type: "spring", stiffness: 80, damping: 16 }}
              /*
                mt-10, and it has to live here rather than on the kicker: these two are adjacent
                block siblings, so the kicker's mb-3 collapses into whatever margin this heading
                carries and the larger of the two wins. "property owners" is an inline-block of
                Pinyon Script at 4.5rem sitting in a 3.75rem line box, so its ascenders overshoot
                by ~16px — measured, not guessed — and reached up into the kicker.
              */
              className="font-display mt-10 text-4xl leading-[1.02] tracking-tight md:text-6xl"
              style={{ color: INK }}
            >
              What other{" "}
              <span className="font-script inline-block -rotate-2 text-5xl md:text-7xl" style={{ color: ICE }}>
                property owners
              </span>
              <br />
              are saying.
            </motion.h2>
          </div>
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ delay: 0.2 }}
          >
            <GoogleBadge />
          </motion.div>
        </div>

        <div className="mt-14 grid items-start gap-6 lg:grid-cols-[1.35fr_1fr]">
          <motion.figure
            initial={{ opacity: 0, y: 32 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            className="flex flex-col justify-between rounded-[2rem] px-8 py-10 md:px-12 md:py-12"
            style={{ background: INK }}
          >
            <div>
              <div className="flex gap-0.5" style={{ color: TUNGSTEN }}>
                {[...Array(5)].map((_, s) => (
                  <Star key={s} className="size-4 fill-current" strokeWidth={0} />
                ))}
              </div>
              <blockquote className="font-display mt-6 text-2xl leading-snug text-[oklch(0.96_0.012_88)] md:text-[2rem]">
                “{featured.text}”
              </blockquote>
            </div>
            <figcaption className="mt-10 flex items-center gap-3">
              <span
                className="flex size-11 items-center justify-center rounded-full font-mono2 text-xs font-semibold"
                style={{ background: TUNGSTEN, color: INK }}
              >
                {featured.initials}
              </span>
              <div>
                <p className="font-display text-lg text-[oklch(0.96_0.012_88)]">{featured.name}</p>
                <p className="font-mono2 text-[10px] uppercase tracking-[0.16em] text-[oklch(0.78_0.04_236/0.7)]">
                  {featured.when}
                </p>
              </div>
            </figcaption>
          </motion.figure>

          {/*
            The side cards used to be `flex-1` inside a stretched column, so two short quotes
            were padded out to match the featured card and each carried a visible dead band.
            They hug their content now, and `items-start` on the grid stops the column being
            stretched at all — a short second column reads as ordinary, a hole between two
            cards does not.
          */}
          <div className="flex flex-col gap-6">
            {rest.map((r, i) => (
              <motion.figure
                key={r.name}
                initial={{ opacity: 0, y: 28 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ delay: 0.08 * (i + 1) }}
                className="flex flex-col rounded-[1.6rem] border border-[oklch(0.27_0.04_250/0.08)] bg-[oklch(0.99_0.01_88)] p-7"
              >
                <div className="flex items-center gap-3">
                  <span
                    className="flex size-10 items-center justify-center rounded-full font-mono2 text-[11px] font-semibold text-[oklch(0.98_0.01_88)]"
                    style={{ background: ICE }}
                  >
                    {r.initials}
                  </span>
                  <div>
                    <figcaption className="font-display text-lg leading-tight" style={{ color: INK }}>
                      {r.name}
                    </figcaption>
                    <p className="font-mono2 text-[10px] uppercase tracking-[0.16em] text-[oklch(0.5_0.03_250)]">
                      {r.when}
                    </p>
                  </div>
                </div>
                <blockquote className="font-ui mt-4 text-[15px] leading-relaxed text-[oklch(0.4_0.03_250)]">
                  “{r.text}”
                </blockquote>
              </motion.figure>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ----------------------------------- faq ----------------------------------- */

const FAQS: [string, string][] = [
  [
    "What areas do you serve?",
    "Residential focus is Peel: Brampton, Mississauga, and Caledon. Commercial crews run the wider GTA, including Toronto, Etobicoke, Vaughan, Woodbridge, and North York.",
  ],
  [
    "How fast can you clear after a storm?",
    "We aim to begin service within 2 to 4 hours after snowfall ends, sooner for contract clients.",
  ],
  [
    "Will you damage my driveway or landscaping?",
    "No. We use plastic-edge blades, rubber paddles, and eco-friendly salt to protect your property.",
  ],
  [
    "How do I get a quote?",
    "Use the form below or call us. We will measure your property online and send a flat-rate quote within the hour.",
  ],
];

function Faq() {
  return (
    <section id="faq" className="relative py-24 md:py-36" style={{ background: PAPER }}>
      <div className="mx-auto max-w-4xl px-6">
        <SectionKicker opacity={0.6} className="text-neutral-500">
          Good to know
        </SectionKicker>
        <motion.h2
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ type: "spring", stiffness: 80, damping: 16 }}
          /*
            Same collapse as the testimonials heading above — the kicker's mb-3 is overridden by
            this mt, so the clearance has to be declared here. leading-[1.15] does the other half
            of the job: Tailwind's text-8xl ships line-height 1, which for Pinyon Script means the
            ink is guaranteed to spill out of its own box, so the "Q" was resting on "Good to know".
          */
          className="font-script mb-14 mt-10 text-6xl leading-[1.15] md:mb-16 md:text-8xl"
          style={{ color: ICE }}
        >
          Questions, answered
        </motion.h2>

        <div>
          {FAQS.map(([q, a], i) => (
            <motion.div
              key={q}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.5, delay: i * 0.05 }}
              className="border-t border-neutral-200 py-7 last:border-b"
            >
              <h3 className="font-display text-2xl tracking-tight text-neutral-900 md:text-3xl">{q}</h3>
              <p className="font-ui mt-2 max-w-2xl text-base leading-relaxed text-neutral-500">{a}</p>
            </motion.div>
          ))}
        </div>

        <motion.p
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 0.6 }}
          viewport={{ once: true }}
          transition={{ delay: 0.3 }}
          className="font-hand mt-8 text-right text-2xl text-neutral-500"
        >
          still curious? call {CONTACT.phone}&nbsp;&nbsp;↴
        </motion.p>
      </div>
    </section>
  );
}

/* --------------------------------- pricing --------------------------------- */

function MiniSnowflake({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className={className} style={style}>
      <path d="M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9L4.9 19.1M12 2l-2.5 3M12 2l2.5 3M12 22l-2.5-3M12 22l2.5-3M2 12l3-2.5M2 12l3 2.5M22 12l-3-2.5M22 12l-3 2.5" />
    </svg>
  );
}

function Pricing() {
  return (
    <section id="pricing" className="relative overflow-hidden py-32 text-center md:py-44" style={{ background: PAPER }}>
      {/* peeking side cards */}
      <motion.div
        initial={{ opacity: 0, x: -80, rotate: -14 }}
        whileInView={{ opacity: 1, x: 0, rotate: -10 }}
        viewport={{ once: true, margin: "-120px" }}
        transition={{ type: "spring", stiffness: 50, damping: 15 }}
        className="absolute -left-10 top-1/4 hidden w-56 rounded-2xl bg-white p-5 text-left shadow-xl shadow-neutral-900/10 lg:block"
      >
        <p className="font-mono2 text-[9px] uppercase tracking-[0.2em] text-neutral-400">Invoice · January</p>
        <p className="font-display mt-2 text-3xl text-neutral-900">$0.00 due</p>
        <p className="font-display mt-1 text-sm text-neutral-400">Covered by your season plan</p>
      </motion.div>
      <motion.div
        initial={{ opacity: 0, x: 80, rotate: 14 }}
        whileInView={{ opacity: 1, x: 0, rotate: 10 }}
        viewport={{ once: true, margin: "-120px" }}
        transition={{ type: "spring", stiffness: 50, damping: 15 }}
        className="absolute -right-10 bottom-1/4 hidden w-56 rounded-2xl bg-white p-5 text-left shadow-xl shadow-neutral-900/10 lg:block"
      >
        <p className="font-mono2 text-[9px] uppercase tracking-[0.2em] text-neutral-400">Review · John S., Commercial Client</p>
        <p className="mt-2 text-sm tracking-widest" style={{ color: ICE }}>★★★★★</p>
        <p className="font-display mt-1 text-sm text-neutral-500">“They cleared our entire lot before 6AM — two storms in a row. Zero downtime for our tenants.”</p>
      </motion.div>

      <motion.p
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-120px" }}
        className="font-display text-4xl tracking-tight text-neutral-900 md:text-6xl"
      >
        and you lift…
      </motion.p>

      <div className="relative mx-auto mt-2 w-fit">
        <motion.h3
          initial={{ scale: 0.75, opacity: 0, letterSpacing: "0.08em" }}
          whileInView={{ scale: 1, opacity: 1, letterSpacing: "-0.04em" }}
          viewport={{ once: true, margin: "-120px" }}
          transition={{ type: "spring", stiffness: 60, damping: 14 }}
          className="font-ui text-[17vw] font-extrabold leading-none md:text-[11rem]"
          style={{ color: ICE }}
        >
          nothing.
        </motion.h3>
        <motion.span
          initial={{ scale: 0, rotate: -30 }}
          whileInView={{ scale: 1, rotate: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.35, type: "spring", stiffness: 200, damping: 12 }}
          className="absolute -left-14 top-2 hidden md:block"
        >
          <MiniSnowflake className="size-10 text-[#9ec9f5]" />
        </motion.span>
        <motion.span
          initial={{ scale: 0, rotate: 30 }}
          whileInView={{ scale: 1, rotate: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.5, type: "spring", stiffness: 200, damping: 12 }}
          className="absolute -right-16 bottom-6 hidden md:block"
        >
          <MiniSnowflake className="size-8 text-[#9ec9f5]" />
        </motion.span>
      </div>

      <motion.p
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 0.7, y: 0 }}
        viewport={{ once: true }}
        transition={{ delay: 0.4 }}
        className="font-hand mt-4 text-3xl text-neutral-500"
      >
        …we bring the muscle.
      </motion.p>
      <motion.p
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true }}
        transition={{ delay: 0.55 }}
        className="font-mono2 mt-8 text-[11px] uppercase tracking-[0.25em] text-neutral-400"
      >
        Flat seasonal rates · No per-visit surprises
      </motion.p>
    </section>
  );
}

/* ---------------------------------- footer --------------------------------- */

function QuoteFooter() {
  return (
    <footer id="quote" className="relative overflow-hidden" style={{ background: NAVY }}>
      {/* page curl */}
      <motion.div
        initial={{ clipPath: "polygon(100% 0%, 100% 0%, 100% 0.01%)" }}
        whileInView={{ clipPath: "polygon(0% 0%, 100% 0%, 100% 100%)" }}
        viewport={{ once: true, margin: "-40px" }}
        transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
        className="absolute right-0 top-0 z-20 h-28 w-28 md:h-44 md:w-44"
        style={{
          background: "linear-gradient(225deg, #ffffff 0%, #eef3f9 46%, rgba(7,16,28,0.5) 50%, rgba(255,255,255,0) 54%)",
          filter: "drop-shadow(-4px 4px 6px rgba(0,0,0,0.35))",
        }}
      />
      <div className="paper-grid-dark absolute inset-0" />
      <Snowfall count={30} className="z-10 opacity-70" />

      {/* 78vh, not 92vh: centring the block in 92vh plus py-28 left a screen-quarter of empty
          navy between "routes filling fast" and the footer bar. */}
      <div className="relative z-10 mx-auto flex min-h-[78vh] max-w-4xl flex-col items-center justify-center px-6 py-24 text-center">
        <h2 className="font-display text-5xl leading-[1.02] tracking-tight text-white md:text-7xl">
          Ready for a{" "}
          <span className="font-script inline-block -rotate-2 text-6xl md:text-8xl" style={{ color: "#7ab8ff" }}>
            snow-free
          </span>{" "}
          winter?
        </h2>
        <p className="font-ui mt-6 max-w-md text-sm leading-relaxed text-[oklch(0.84_0.03_236/0.62)] md:text-base text-pretty">
          Free quote in minutes. Dispatch is at 30 Intermodal Drive, Unit 8, Brampton. Call if a storm is already on the radar.
        </p>

        <div className="mt-10 w-full max-w-md">
          <SubscribePill />
        </div>

        <p className="font-mono2 mt-8 text-[11px] uppercase tracking-[0.28em] text-white/40">
          Winter 2026 routes filling fast
        </p>

        {/*
          Marginalia, so it has to stay in the margin. These were `md:block` at `left-6` inside
          a max-w-4xl column, which put them *on top of* the headline — at 1440 the column
          starts at x=272, so left-6 landed at 296 and "Ready for a" starts at 358. Pushed
          outside the column and held back until xl, where there's actually room beside it.
        */}
        <p className="font-hand absolute -left-28 top-[28%] hidden -rotate-6 text-2xl text-white/35 xl:block">
          We want you to
          <br />
          stay warm&nbsp;↘
        </p>
        <p className="font-hand absolute -right-28 top-[28%] hidden rotate-3 text-2xl text-white/35 xl:block">
          ↙&nbsp;You relax,
          <br />
          we plow
        </p>
      </div>

      {/*
        pb-32: the quote pill is `fixed bottom-5` and ~56px tall, so it parked squarely on top
        of the copyright line and the yard address once you reached the end of the page.
      */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 px-6 pb-32 md:px-10 md:pb-28">
        <div className="flex flex-wrap items-center gap-3">
          <a
            href={CONTACT.emailHref}
            className="font-mono2 rounded-full border border-white/10 bg-white/5 px-4 py-2.5 text-xs tracking-wide text-white/70 backdrop-blur transition-colors hover:text-white"
          >
            {CONTACT.email}
          </a>
          <a
            href={CONTACT.phoneHref}
            className="font-mono2 rounded-full border border-white/10 bg-white/5 px-4 py-2.5 text-xs tracking-wide text-white/70 backdrop-blur transition-colors hover:text-white"
          >
            {CONTACT.phone}
          </a>
          <span className="font-mono2 px-1 text-[11px] uppercase tracking-[0.16em] text-white/40">
            © {new Date().getFullYear()} National Snow Removal Inc. · {CONTACT.yard}, {CONTACT.city}
          </span>
        </div>
        <div className="flex gap-3">
          {SOCIALS.map(({ Icon, href, label }) => (
            <a
              key={label}
              href={href}
              aria-label={label}
              className="flex size-10 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white/70 backdrop-blur transition-colors hover:text-white"
            >
              <Icon className="size-4" />
            </a>
          ))}
        </div>
      </div>
    </footer>
  );
}

/* ---------------------------------- page ----------------------------------- */

export default function HomePage() {
  return (
    <main className="font-ui antialiased" style={{ background: PAPER, color: INK }}>
      <span id="top" aria-hidden className="block h-0" />
      <FloatingNav />
      <CoverageMap />
      <Hero />
      <ConditionsBanner />
      <Services />
      <Marquee />
      <StatsBand />
      <Features />
      <Testimonials />
      <Faq />
      <Pricing />
      <QuoteFooter />
      <QuoteDialog />
      <MapPortal />
    </main>
  );
}
