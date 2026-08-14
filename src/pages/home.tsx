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
import SubscribePill from "@/components/subscribe-pill";
import ConditionsBanner from "@/components/conditions-banner";
import { api } from "@/lib/api";

const ICE = "#2f78d4";
const INK = "#1a2740";
const NAVY = "#0d1726";
const PAPER = "#f4efe4";
const TUNGSTEN = "#d4a04a";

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
  { Icon: Send, href: "tel:+18887078484", label: "Call dispatch" },
  { Icon: AtSign, href: "mailto:info@nationalsnowremoval.ca", label: "Email us" },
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
        <div className="flex items-center gap-2 rounded-full border border-[oklch(0.27_0.04_250/0.1)] bg-[oklch(0.98_0.01_88/0.92)] p-1.5 shadow-[0_18px_50px_-24px_oklch(0.2_0.04_250/0.55)]">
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
            <p className="font-mono2 mt-0.5 text-[9px] uppercase tracking-[0.18em] text-[oklch(0.5_0.03_250)]">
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

  return (
    <section ref={ref} id="top" className="relative h-[280vh]">
      <div className="sticky top-0 h-screen overflow-hidden">
        <div className="pointer-events-none absolute inset-x-0 top-0 z-30 hidden justify-center px-4 pt-4 md:flex">
          <div className="pointer-events-auto flex items-center gap-4 rounded-full border border-[oklch(0.27_0.04_250/0.08)] bg-[oklch(0.98_0.012_88/0.9)] px-4 py-2 text-[11px] text-[oklch(0.32_0.03_250)] shadow-sm">
            <span className="font-mono2 uppercase tracking-[0.18em] text-[oklch(0.45_0.03_250)]">
              Brampton yard
            </span>
            <span aria-hidden className="h-3 w-px bg-[oklch(0.27_0.04_250/0.12)]" />
            <span>30 Intermodal Dr, Unit 8</span>
            <span aria-hidden className="h-3 w-px bg-[oklch(0.27_0.04_250/0.12)]" />
            <a href="tel:+18887078484" className="inline-flex items-center gap-1.5 font-medium">
              <Phone className="size-3" style={{ color: ICE }} />
              1 (888) 707-8484
            </a>
          </div>
        </div>
        {/* Scene A — the desk */}
        <motion.div style={{ opacity: aOpacity, scale: aScale }} className="absolute inset-0">
          <img
            src="/images/hero-desk.jpg"
            alt="Operations desk with a 416 tag, Toronto map card, and a blank sheet for the night's route"
            className="h-full w-full object-cover"
          />
          <motion.div
            style={{ y: aY }}
            className="absolute inset-0 flex -translate-y-[1.5vh] flex-col items-center justify-center px-6 text-center"
          >
            <p className="font-mono2 mb-4 text-[10px] uppercase tracking-[0.2em] text-[oklch(0.46_0.03_250)]">
              Booking winter 2026/27 · Homes & lots from Caledon to the lake
            </p>
            <h1
              className="font-display text-[7.2vw] leading-[0.92] tracking-tight text-balance sm:text-4xl md:text-5xl lg:text-[3.45rem]"
              style={{ color: INK }}
            >
              Cleared before
              <br />
              the coffee{" "}
              <span
                className="font-script inline-block -rotate-2 align-baseline text-[8.4vw] sm:text-[2.6rem] md:text-5xl lg:text-[3.4rem]"
                style={{ color: ICE }}
              >
                cools.
              </span>
            </h1>
            <p className="font-ui mx-auto mt-4 max-w-[34ch] text-sm leading-relaxed text-[oklch(0.46_0.03_250)] text-pretty md:text-[15px]">
              National Snow Removal runs overnight routes out of Brampton. Driveways,
              plazas, and hospital bays across Peel and the GTA, on trigger, every storm.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => openQuote("hero")}
                className="rounded-full px-7 py-3.5 text-sm font-medium text-[oklch(0.98_0.01_88)] shadow-lg transition-transform hover:scale-[1.03]"
                style={{ background: INK }}
              >
                Get a Free Quote
              </button>
              <a
                href="tel:+18887078484"
                className="rounded-full border border-[oklch(0.27_0.04_250/0.14)] bg-[oklch(0.99_0.01_88/0.86)] px-7 py-3.5 text-sm font-medium text-[oklch(0.28_0.04_250)]"
              >
                Call 1 (888) 707-8484
              </a>
            </div>
          </motion.div>
          <motion.div
            style={{ opacity: scrollPillOpacity }}
            className="absolute bottom-8 left-8"
          >
            <div className="font-mono2 flex items-center gap-2 rounded-full bg-white/50 px-4 py-1.5 text-[11px] uppercase tracking-[0.2em] text-neutral-700 backdrop-blur-md">
              <span className="size-1.5 animate-pulse rounded-full bg-neutral-700" />
              Scroll
            </div>
          </motion.div>
        </motion.div>

        {/* Scene B — the mat */}
        <motion.div style={{ opacity: bOpacity }} className="absolute inset-0">
          <motion.div style={{ scale: bScale }} className="h-full w-full">
            <img
              src="/images/mat-scene.webp"
              alt="Route planning mat with property stickers"
              className="h-full w-full object-cover"
            />
          </motion.div>
          <motion.div
            style={{ y: bParallax }}
            className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center"
          >
            <h1 className="font-display text-[13vw] leading-[0.92] tracking-tight text-[oklch(0.98_0.01_88)] drop-shadow-[0_4px_24px_oklch(0.18_0.04_250/0.55)] sm:text-7xl md:text-8xl">
              <WordReveal words={["Plow."]} progress={p} range={[0.5, 0.56]} />
              <br />
              <WordReveal words={["Shovel."]} progress={p} range={[0.56, 0.62]} />
              <br />
              <WordReveal words={["Salt."]} progress={p} range={[0.62, 0.68]} />
            </h1>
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
            ❆ 24/7 Dispatch Line · 1 (888) 707-8484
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
            <motion.p
              initial={{ opacity: 0, rotate: -6, y: 10 }}
              whileInView={{ opacity: 0.7, rotate: -4, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              className="font-hand text-2xl text-[oklch(0.5_0.03_250)]"
            >
              the work, by the route sheet
            </motion.p>
            <motion.h2
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ type: "spring", stiffness: 80, damping: 16 }}
              className="font-display mt-3 text-5xl leading-[0.95] tracking-tight md:text-7xl"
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
    pin: { x: 16, y: 52 },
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
    pin: { x: 40, y: 60 },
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
    pin: { x: 58, y: 44 },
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
    pin: { x: 88, y: 36 },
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
    pin: { x: 72, y: 58 },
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
    pin: { x: 34, y: 28 },
  },
];

type MapLabel = {
  text: string;
  x: number;
  y: number;
  kind: "city" | "hwy" | "landmark" | "note" | "lake" | "rail" | "yard";
  icon?: LucideIcon;
};

const MAP_LABELS: MapLabel[] = [
  { text: "Caledon", x: 9, y: 8, kind: "city" },
  { text: "Brampton", x: 21, y: 7, kind: "city" },
  { text: "Vaughan", x: 54, y: 7, kind: "city" },
  { text: "Woodbridge", x: 42, y: 6, kind: "city" },
  { text: "Richmond Hill", x: 70, y: 8, kind: "city" },
  { text: "Oakville", x: 5, y: 28, kind: "city" },
  { text: "Mississauga", x: 15, y: 22, kind: "city" },
  { text: "Etobicoke", x: 28, y: 18, kind: "city" },
  { text: "Toronto", x: 47, y: 20, kind: "city" },
  { text: "North York", x: 61, y: 18, kind: "city" },
  { text: "Scarborough", x: 78, y: 20, kind: "city" },
  { text: "Markham", x: 91, y: 15, kind: "city" },
  { text: "Ajax", x: 96, y: 56, kind: "city" },
  { text: "Pearson YYZ", x: 20, y: 13, kind: "landmark", icon: Plane },
  { text: "Square One", x: 18, y: 36, kind: "landmark", icon: ShoppingBag },
  { text: "CN Tower · Downtown", x: 50, y: 13, kind: "landmark", icon: Building2 },
  { text: "York University", x: 58, y: 16, kind: "landmark", icon: School },
  { text: "Hospital Row", x: 71, y: 49, kind: "landmark", icon: Hospital },
  { text: "Bridle Path", x: 87, y: 27, kind: "landmark", icon: Castle },
  { text: "High Park", x: 35, y: 70, kind: "landmark", icon: Landmark },
  { text: "Scarborough Bluffs", x: 90, y: 71, kind: "landmark", icon: Waves },
  { text: "QEW", x: 6, y: 84, kind: "hwy" },
  { text: "403", x: 17, y: 82, kind: "hwy" },
  { text: "427", x: 26, y: 80, kind: "hwy" },
  { text: "401", x: 40, y: 85, kind: "hwy" },
  { text: "400", x: 56, y: 83, kind: "hwy" },
  { text: "DVP", x: 65, y: 78, kind: "hwy" },
  { text: "404", x: 80, y: 80, kind: "hwy" },
  { text: "407", x: 68, y: 11, kind: "hwy" },
  { text: "GO Lakeshore", x: 84, y: 67, kind: "rail", icon: TrainFront },
  { text: "Lake Ontario", x: 48, y: 91, kind: "lake", icon: Waves },
  { text: "Brampton yard · 30 Intermodal", x: 12, y: 68, kind: "yard" },
  { text: "our plows run all night", x: 52, y: 96, kind: "note" },
];

const MAP_ROUTE = "M 16 52 C 24 58, 32 62, 40 60 S 50 52, 58 44 S 66 52, 72 58 S 80 48, 88 36";

function MapLabelChip({ label }: { label: MapLabel }) {
  if (label.kind === "hwy") {
    return (
      <span className="rounded-md px-2 py-0.5 font-mono2 text-[10px] font-bold tracking-wider text-[oklch(0.97_0.01_88)] shadow-md ring-1 ring-white/25" style={{ background: NAVY }}>
        {label.text}
      </span>
    );
  }
  if (label.kind === "note") {
    return (
      <span className="font-hand text-xl text-[oklch(0.32_0.04_250)] drop-shadow-[0_1px_0_oklch(0.98_0.01_88)] rotate-[-2deg]">
        {label.text}
      </span>
    );
  }
  if (label.kind === "lake") {
    return (
      <span className="flex items-center gap-1.5 rounded-full bg-[oklch(0.42_0.08_236/0.88)] px-3 py-1 text-[oklch(0.97_0.01_220)] shadow-lg ring-1 ring-white/20">
        <Waves className="size-3" />
        <span className="font-mono2 text-[10px] font-semibold uppercase tracking-[0.18em]">{label.text}</span>
      </span>
    );
  }
  if (label.kind === "rail") {
    return (
      <span className="flex items-center gap-1.5 rounded-full bg-[#2f7a4b] px-2.5 py-1 text-white shadow-md ring-1 ring-white/25">
        <TrainFront className="size-3" />
        <span className="font-mono2 text-[10px] font-semibold uppercase tracking-[0.14em]">{label.text}</span>
      </span>
    );
  }
  if (label.kind === "yard") {
    return (
      <span className="flex items-center gap-1.5 rounded-full px-3 py-1 text-[oklch(0.22_0.04_250)] shadow-lg ring-1 ring-[oklch(0.22_0.04_250/0.12)]" style={{ background: TUNGSTEN }}>
        <span className="size-1.5 rounded-full bg-[oklch(0.22_0.04_250)]" />
        <span className="font-mono2 text-[10px] font-semibold uppercase tracking-[0.14em]">{label.text}</span>
      </span>
    );
  }
  const Icon = label.icon;
  return (
    <span className="flex items-center gap-1.5 rounded-full bg-[oklch(0.99_0.01_88/0.96)] px-3 py-1.5 shadow-lg ring-1 ring-[oklch(0.22_0.04_250/0.08)]">
      {label.kind === "city" ? (
        <span className="size-1.5 rounded-full" style={{ background: ICE }} />
      ) : (
        Icon && <Icon className="size-3" style={{ color: ICE }} />
      )}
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
  const act = useTransform(progress, [range[0] - 0.03, range[0], range[1], range[1] + 0.03], [0, 1, 1, 0]);
  const scale = useTransform(act, [0, 1], [0.7, 1.2]);
  return (
    <div
      className="absolute z-10"
      style={{ left: `${pin.x}%`, top: `${pin.y}%`, transform: "translate(-50%, -100%)" }}
    >
      <div className="relative flex flex-col items-center">
        <motion.div style={{ opacity: act }} className="mb-1 whitespace-nowrap">
          <span className="font-mono2 rounded-full bg-white/85 px-2.5 py-1 text-[10px] uppercase tracking-[0.14em] text-neutral-800 shadow-lg backdrop-blur-sm">
            {label}
          </span>
        </motion.div>
        <motion.span style={{ scale }} className="relative flex size-4">
          <motion.span
            style={{ opacity: act }}
            className="absolute inline-flex h-full w-full animate-ping rounded-full"
          >
            <span className="h-full w-full rounded-full" style={{ background: ICE }} />
          </motion.span>
          <span
            className="relative inline-flex size-4 rounded-full border-2 border-white shadow-lg"
            style={{ background: ICE }}
          />
        </motion.span>
        <motion.span
          style={{ opacity: act }}
          className="font-hand mt-1.5 whitespace-nowrap text-lg leading-none text-neutral-700 drop-shadow-[0_1px_0_rgba(255,255,255,0.9)]"
        >
          {area}
        </motion.span>
      </div>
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
      className="absolute inset-x-4 top-1/2 mx-auto w-full max-w-[420px] -translate-y-1/2 overflow-hidden rounded-[1.75rem] bg-white/95 shadow-2xl shadow-neutral-900/20 backdrop-blur-md sm:right-10 sm:left-auto sm:mx-0"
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
            background: `linear-gradient(to top, rgba(255,255,255,0.98), rgba(255,255,255,0.18) 55%, transparent)`,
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
        <p className="font-mono2 absolute bottom-3 left-5 text-[10px] uppercase tracking-[0.22em] text-neutral-500">
          {loc.label} <span style={{ color: loc.accent }}>·</span> {loc.area}
        </p>
      </div>
      <div className="p-6 pt-3 md:p-7 md:pt-3">
        <h3 className="font-display text-2xl tracking-tight text-neutral-900">{loc.name}</h3>
        <p className="font-display mt-2 text-lg leading-snug text-neutral-600">{loc.desc}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          {loc.chips.map((c) => (
            <span
              key={c}
              className="font-mono2 rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-[10px] uppercase tracking-[0.12em] text-neutral-600"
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

  return (
    <section ref={ref} id="coverage" className="relative h-[640vh] bg-[#c9def0]">
      <div className="sticky top-0 h-screen overflow-hidden">
        {/* panning map */}
        <motion.div
          ref={imgWrapRef}
          style={{ x, translateY: "-50%" }}
          className="absolute left-0 top-1/2 h-[150vh] w-max"
        >
          <img
            src="/images/snow-map.jpg"
            alt="Illustrated winter map of the GTA: Lake Ontario, downtown Toronto skyline, plazas, homes, school, hospital and GO train"
            className="h-full w-auto max-w-none"
            onLoad={() => {
              const el = imgWrapRef.current;
              if (el) setPan(Math.max(0, el.offsetWidth - window.innerWidth));
            }}
          />
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 z-[8] h-full w-full"
            aria-hidden
          >
            <path
              d={MAP_ROUTE}
              fill="none"
              stroke={TUNGSTEN}
              strokeWidth="0.55"
              strokeDasharray="1.6 1.1"
              strokeLinecap="round"
              opacity="0.85"
            />
            {LOCATIONS.map((loc) => (
              <circle key={loc.name} cx={loc.pin.x} cy={loc.pin.y} r="0.7" fill={ICE} stroke="white" strokeWidth="0.25" />
            ))}
          </svg>
          {MAP_LABELS.map((l) => (
            <div
              key={l.text}
              className="pointer-events-none absolute z-10"
              style={{ left: `${l.x}%`, top: `${l.y}%`, transform: "translate(-50%, -50%)" }}
            >
              <MapLabelChip label={l} />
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

        {/* heading chip */}
        <motion.div
          style={{ opacity: headingOpacity }}
          className="absolute left-5 top-6 z-20 max-w-sm rounded-[1.6rem] bg-[oklch(0.99_0.01_88/0.86)] p-6 shadow-xl md:left-10 md:top-10"
        >
          <p className="font-mono2 mb-2 text-[11px] uppercase tracking-[0.22em] text-[oklch(0.48_0.03_250)]">
            Coverage · Oakville to Ajax
          </p>
          <h2 className="font-display text-3xl leading-[1.05] tracking-tight md:text-[2.15rem]" style={{ color: INK }}>
            Homes, plazas & schools.{" "}
            <span className="font-script text-4xl md:text-[2.7rem]" style={{ color: ICE }}>
              If it snows,
            </span>{" "}
            we show up.
          </h2>
          <p className="font-hand mt-3 text-xl text-[oklch(0.48_0.03_250)]">keep scrolling, we will drive ↴</p>
          <p className="font-mono2 mt-3 border-t border-[oklch(0.27_0.04_250/0.1)] pt-3 text-[10px] uppercase tracking-[0.18em] text-[oklch(0.48_0.03_250)]">
            13 cities · Lake Ontario north to Caledon
          </p>
        </motion.div>

        <div className="absolute bottom-8 left-5 z-20 hidden max-w-[16rem] rounded-2xl bg-[oklch(0.99_0.01_88/0.9)] p-3.5 shadow-lg md:block">
          <p className="font-mono2 mb-2 text-[9px] uppercase tracking-[0.2em] text-[oklch(0.48_0.03_250)]">Legend</p>
          <ul className="space-y-1.5 text-[11px] text-[oklch(0.3_0.04_250)]">
            <li className="flex items-center gap-2"><span className="size-1.5 rounded-full" style={{ background: ICE }} /> City on the route</li>
            <li className="flex items-center gap-2"><span className="h-3 w-6 rounded-sm" style={{ background: NAVY }} /> 400-series / QEW</li>
            <li className="flex items-center gap-2"><span className="h-2 w-6 border-t-2 border-dashed" style={{ borderColor: TUNGSTEN }} /> Overnight plow line</li>
            <li className="flex items-center gap-2"><span className="size-2.5 rounded-sm bg-[#2f7a4b]" /> GO Lakeshore</li>
            <li className="flex items-center gap-2"><span className="size-2.5 rounded-sm bg-[oklch(0.42_0.08_236)]" /> Lake Ontario</li>
          </ul>
        </div>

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

function ScribbleNote({ text, flip = false }: { text: string; flip?: boolean }) {
  return (
    <motion.p
      initial={{ opacity: 0 }}
      whileInView={{ opacity: 0.65 }}
      viewport={{ once: true }}
      transition={{ delay: 0.35 }}
      className={`font-hand mt-4 inline-block text-2xl text-neutral-500 ${
        flip ? "-rotate-3" : "rotate-2"
      }`}
    >
      {flip ? "↱ " : ""}
      {text}
      {flip ? "" : " ↴"}
    </motion.p>
  );
}

function FeatureBlock({
  eyebrow,
  headline,
  scriptWord,
  copy,
  note,
  flip,
  bg,
  children,
}: {
  eyebrow: string;
  headline: string;
  scriptWord: string;
  copy: string;
  note: string;
  flip?: boolean;
  bg: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto grid min-h-[90vh] max-w-6xl items-center gap-12 px-6 py-20 md:grid-cols-2 md:gap-8">
      <div className={flip ? "md:order-2" : ""}>
        <motion.p
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          className="font-mono2 mb-4 text-[11px] uppercase tracking-[0.25em] text-neutral-400"
        >
          {eyebrow}
        </motion.p>
        <motion.h3
          initial={{ opacity: 0, y: 36 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          transition={{ type: "spring", stiffness: 70, damping: 15 }}
          className="font-display text-4xl leading-[1.05] tracking-tight text-neutral-900 md:text-6xl"
        >
          {headline}{" "}
          <span className="font-script inline-block -rotate-2 text-5xl md:text-7xl" style={{ color: ICE }}>
            {scriptWord}
          </span>
        </motion.h3>
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          transition={{ delay: 0.15 }}
          className="font-display mt-5 max-w-md text-xl leading-snug text-neutral-500"
        >
          {copy}
        </motion.p>
        <br />
        <ScribbleNote text={note} flip={flip} />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 60, rotate: flip ? 2 : -2 }}
        whileInView={{ opacity: 1, y: 0, rotate: 0 }}
        viewport={{ once: true, margin: "-100px" }}
        transition={{ type: "spring", stiffness: 60, damping: 16 }}
        className={`relative overflow-hidden rounded-[2rem] shadow-2xl shadow-neutral-900/15 ${
          flip ? "md:order-1" : ""
        }`}
      >
        <img src={bg} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="relative flex min-h-[420px] items-center justify-center p-6 md:min-h-[520px]">
          {children}
        </div>
      </motion.div>
    </div>
  );
}

function DispatchCard() {
  return (
    <div className="w-full max-w-[340px] rounded-3xl bg-white/95 p-6 shadow-2xl backdrop-blur">
      <div className="mb-4 flex items-center gap-3">
        <span
          className="flex size-11 items-center justify-center rounded-full text-white"
          style={{ background: `linear-gradient(135deg, ${ICE}, #7ab8ff)` }}
        >
          <Snowflake className="size-5" />
        </span>
        <div className="flex-1">
          <p className="font-display text-lg leading-tight text-neutral-900">Storm Dispatch</p>
          <p className="font-mono2 text-[10px] uppercase tracking-[0.18em] text-neutral-400">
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
      <div className="font-mono2 mt-4 space-y-2 text-[11px] uppercase tracking-[0.12em] text-neutral-500">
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
    <div className="w-full max-w-[340px] rounded-3xl bg-white/95 p-6 shadow-2xl backdrop-blur">
      <div className="mb-4 flex items-center gap-3">
        <span
          className="font-display flex size-11 items-center justify-center rounded-full text-lg text-white"
          style={{ background: `linear-gradient(135deg, ${ICE}, #7ab8ff)` }}
        >
          MK
        </span>
        <div className="flex-1">
          <p className="font-display text-lg leading-tight text-neutral-900">Marcus K.</p>
          <p className="font-mono2 text-[10px] uppercase tracking-[0.18em] text-neutral-400">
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
    <div className="w-full max-w-[340px] rounded-3xl bg-white/95 p-6 text-center shadow-2xl backdrop-blur">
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
        <motion.p
          initial={{ opacity: 0, rotate: -6, y: 10 }}
          whileInView={{ opacity: 0.6, rotate: -4, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          className="font-hand text-2xl text-neutral-500"
        >
          Why choose National Snow Removal?
        </motion.p>
        <div className="mt-6 flex flex-wrap gap-3">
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
      <FeatureBlock
        eyebrow="24/7 availability"
        headline="Storms don’t wait,"
        scriptWord="and neither do we"
        copy="Overnight and emergency clearing when storms hit hard. The moment accumulation hits your trigger depth, the closest crew is routed to your property. No phone tag at 6 a.m."
        note="more clearing, less waiting"
        bg="/images/paint-night.jpg"
      >
        <DispatchCard />
      </FeatureBlock>

      <FeatureBlock
        eyebrow="GPS dispatch"
        headline="Know exactly when"
        scriptWord="we arrive"
        copy="Live GPS breadcrumbs, cleared timestamps and photo proof for every property you manage, from one driveway to forty storefronts."
        note="more plowing, less wondering"
        flip
        bg="/images/paint-dawn.webp"
      >
        <TrackerCard />
      </FeatureBlock>

      <FeatureBlock
        eyebrow="Fully insured · eco-friendly salt"
        headline="Safe for pets, plants"
        scriptWord="& pavement"
        copy="Liability-free peace of mind, and eco-friendly salt that stops ice before it starts. One seasonal contract covers every storm through April: priority routing, unlimited visits."
        note="set it & forget it"
        bg="/images/paint-field.webp"
      >
        <ContractCard />
      </FeatureBlock>
    </section>
  );
}

/* --------------------------------- stats band -------------------------------- */

const STATS: [number, string, string, LucideIcon][] = [
  [400, "+", "Residential properties", Home],
  [20, "+", "Commercial locations", Building2],
  [30, "+", "Dedicated employees", HardHat],
  [14, "+", "Years of service", CalendarCheck],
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
          <img
            src="/images/plow-truck.jpg"
            alt="Orange municipal plow on a 400-series highway at night, Toronto skyline on the horizon"
            className="w-full rounded-[2rem] shadow-2xl shadow-black/40 ring-1 ring-white/10"
          />
          <p className="font-hand mt-3 text-center text-2xl text-[oklch(0.82_0.03_236/0.45)]">
            unit 07, out since 4 a.m. ↴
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
      <span className="font-ui text-sm font-medium text-neutral-800">54 Google reviews</span>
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
            <motion.p
              initial={{ opacity: 0, rotate: -6, y: 10 }}
              whileInView={{ opacity: 0.7, rotate: -4, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              className="font-hand text-2xl text-[oklch(0.5_0.03_250)]"
            >
              word on the street
            </motion.p>
            <motion.h2
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ type: "spring", stiffness: 80, damping: 16 }}
              className="font-display mt-2 text-4xl leading-[1.02] tracking-tight md:text-6xl"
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

        <div className="mt-14 grid gap-6 lg:grid-cols-[1.35fr_1fr]">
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

          <div className="flex flex-col gap-6">
            {rest.map((r, i) => (
              <motion.figure
                key={r.name}
                initial={{ opacity: 0, y: 28 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ delay: 0.08 * (i + 1) }}
                className="flex flex-1 flex-col rounded-[1.6rem] border border-[oklch(0.27_0.04_250/0.08)] bg-[oklch(0.99_0.01_88)] p-7"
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
        <motion.p
          initial={{ opacity: 0, rotate: -6, y: 10 }}
          whileInView={{ opacity: 0.6, rotate: -4, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          className="font-hand text-2xl text-neutral-500"
        >
          Good to know
        </motion.p>
        <motion.h2
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ type: "spring", stiffness: 80, damping: 16 }}
          className="font-script mb-14 text-6xl md:mb-16 md:text-8xl"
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
          still curious? call 1 (888) 707-8484&nbsp;&nbsp;↴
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

      <div className="relative z-10 mx-auto flex min-h-[92vh] max-w-4xl flex-col items-center justify-center px-6 py-28 text-center">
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

        <p className="font-hand absolute left-6 top-1/3 hidden -rotate-6 text-2xl text-white/35 md:block">
          We want you to
          <br />
          stay warm&nbsp;↘
        </p>
        <p className="font-hand absolute right-6 top-1/3 hidden rotate-3 text-2xl text-white/35 md:block">
          ↙&nbsp;You relax,
          <br />
          we plow
        </p>
      </div>

      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 px-6 pb-8 md:px-10">
        <div className="flex flex-wrap items-center gap-3">
          <a
            href="mailto:info@nationalsnowremoval.ca"
            className="font-mono2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs tracking-wide text-white/70 backdrop-blur transition-colors hover:text-white"
          >
            info@nationalsnowremoval.ca
          </a>
          <a
            href="tel:+18887078484"
            className="font-mono2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs tracking-wide text-white/70 backdrop-blur transition-colors hover:text-white"
          >
            1 (888) 707-8484
          </a>
          <span className="font-mono2 px-1 text-[11px] uppercase tracking-[0.16em] text-white/30">
            © 2026 National Snow Removal Inc. · 30 Intermodal Dr, Brampton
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
      <FloatingNav />
      <Hero />
      <ConditionsBanner />
      <Services />
      <Marquee />
      <CoverageMap />
      <StatsBand />
      <Features />
      <Testimonials />
      <Faq />
      <Pricing />
      <QuoteFooter />
      <QuoteDialog />
      <a
        href="#coverage"
        className="fixed bottom-5 right-5 z-40 hidden size-11 items-center justify-center rounded-full border border-neutral-200 bg-white/80 shadow-lg backdrop-blur transition-transform hover:scale-105 lg:flex"
        aria-label="Jump to coverage map"
      >
        <ArrowUpRight className="size-4 text-neutral-700" />
      </a>
    </main>
  );
}
