import { useDialogFocus } from "@/hooks/use-dialog-focus";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Waves, TrainFront, Home, X, ArrowUpRight, Plus } from "lucide-react";
import {
  SERVICE_CATALOG,
  cityCardSrc,
  cityPlateSrc,
  type CityHotspot,
  type CityMap,
  type CityMapLabel,
} from "@/lib/city-maps";
import { useReducedMotion } from "@/lib/site-data";
import { openQuote } from "@/components/quote-dialog";
import { ICE, INK, TUNGSTEN } from "@/lib/brand";

const PLATE_AR = 2400 / 1008;

/** A landmark label painted onto a city plate. */
function CityMapChip({ label }: { label: CityMapLabel }) {
  if (label.kind === "road") {
    return (
      <span className="font-mono2 rounded-[0.3rem] bg-[oklch(0.27_0.05_250/0.82)] px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-white/90 shadow-sm ring-1 ring-white/25">
        {label.text}
      </span>
    );
  }
  if (label.kind === "lake") {
    return (
      <span className="flex items-center gap-1 rounded-full bg-[oklch(0.42_0.08_236/0.88)] px-2 py-0.5 text-[oklch(0.97_0.01_220)] shadow-md ring-1 ring-white/20">
        <Waves className="size-2.5" />
        <span className="font-mono2 text-[9px] font-semibold uppercase tracking-[0.16em]">{label.text}</span>
      </span>
    );
  }
  if (label.kind === "rail") {
    return (
      <span className="flex items-center gap-1 rounded-full bg-[#2f7a4b] px-2 py-0.5 text-white shadow-md ring-1 ring-white/25">
        <TrainFront className="size-2.5" />
        <span className="font-mono2 text-[9px] font-semibold uppercase tracking-[0.14em]">{label.text}</span>
      </span>
    );
  }
  if (label.kind === "yard") {
    return (
      <span
        className="flex items-center gap-1 rounded-full px-2 py-0.5 text-[oklch(0.22_0.04_250)] shadow-md ring-1 ring-[oklch(0.22_0.04_250/0.12)]"
        style={{ background: TUNGSTEN }}
      >
        <Home className="size-2.5" />
        <span className="font-mono2 text-[9px] font-semibold uppercase tracking-[0.14em]">{label.text}</span>
      </span>
    );
  }
  const Icon = label.icon;
  return (
    <span className="glass-light-strong flex items-center gap-1 rounded-full px-2 py-0.5 shadow-md">
      {Icon && <Icon className="size-2.5" style={{ color: ICE }} />}
      <span className="text-[10px] font-medium text-[oklch(0.26_0.04_250)]">{label.text}</span>
    </span>
  );
}

/** A service pinned to a building: pulsing dot plus the service name. */
function Hotspot({
  spot,
  index,
  compact,
  reduced,
  onOpen,
}: {
  spot: CityHotspot;
  index: number;
  compact: boolean;
  reduced: boolean;
  onOpen: () => void;
}) {
  const info = SERVICE_CATALOG[spot.service];
  const Icon = info.icon;
  const flip = spot.side ? spot.side === "left" : spot.x > 66;

  return (
    <motion.div
      className="absolute z-20"
      style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
      initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.6 }}
      animate={reduced ? { opacity: 1 } : { opacity: 1, scale: 1 }}
      transition={{
        delay: reduced ? 0.15 : 0.75 + index * 0.12,
        type: reduced ? "tween" : "spring",
        stiffness: 320,
        damping: 20,
        duration: reduced ? 0.2 : undefined,
      }}
    >
      <button
        type="button"
        onClick={onOpen}
        className={`group absolute flex -translate-y-1/2 items-center gap-2 ${
          flip ? "right-0 flex-row-reverse" : "left-0"
        }`}
      >
        <span className="relative flex size-10 shrink-0 items-center justify-center">
          {!reduced && (
            <span
              className="absolute inset-0 animate-ping rounded-full opacity-60"
              style={{ background: info.accent }}
            />
          )}
          <span
            className="relative flex size-7 items-center justify-center rounded-full text-white shadow-lg ring-2 ring-white/80 transition group-hover:scale-110"
            style={{ background: info.accent }}
          >
            <Icon className="size-3.5" strokeWidth={2.4} />
          </span>
        </span>
        <span className={compact ? "sr-only" : "hidden"}>
          {spot.building} {info.name}
        </span>
        <span
          className={
            compact
              ? "hidden"
              : "glass-dark-strong flex flex-col items-start whitespace-nowrap rounded-lg px-2.5 py-1 text-left shadow-lg"
          }
        >
          {/*
            text-white/80, not /60: glass-dark-strong is only 62% opaque, so on the bright snowy
            plates underneath it the building name was washing out to roughly 3:1 — and it's
            9px small-caps with wide tracking, the least forgiving type on the page.
          */}
          <span className="font-mono2 text-[9px] uppercase tracking-[0.16em] text-white/80">{spot.building}</span>
          <span className="text-[11px] font-medium leading-tight text-white">{info.name}</span>
        </span>
        <span
          className={
            compact
              ? "absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-white text-slate-900 shadow-md"
              : "hidden"
          }
        >
          <Plus className="size-3" />
        </span>
      </button>
    </motion.div>
  );
}

/** The service popup that opens when a hotspot is clicked. */
function ServicePopup({ spot, city, onClose }: { spot: CityHotspot; city: string; onClose: () => void }) {
  const info = SERVICE_CATALOG[spot.service];
  const Icon = info.icon;
  const popup = useDialogFocus();

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="absolute inset-0 z-40 flex items-end justify-center bg-neutral-950/55 p-3 sm:items-center"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 24, opacity: 0, scale: 0.97 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: 12, opacity: 0 }}
        transition={{ type: "spring", stiffness: 300, damping: 26 }}
        className="relative max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-[1.5rem] bg-[#fdfaf3] shadow-2xl ring-1 ring-black/10"
        onClick={(e) => e.stopPropagation()}
        ref={popup}
        role="dialog"
        aria-modal="true"
        aria-label={`${info.name} in ${city}`}
      >
        <div className="h-1.5 w-full" style={{ background: `linear-gradient(90deg, ${info.accent}, ${ICE})` }} />
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-4 flex size-8 items-center justify-center rounded-full bg-white text-neutral-500 ring-1 ring-black/10 hover:text-neutral-900"
          aria-label="Close"
        >
          <X className="size-4" />
        </button>

        <div className="p-6 sm:p-7">
          <div className="flex items-center gap-3">
            <span
              className="flex size-11 items-center justify-center rounded-xl text-white shadow-md"
              style={{ background: `linear-gradient(135deg, ${info.accent}, ${ICE})` }}
            >
              <Icon className="size-5" strokeWidth={2.2} />
            </span>
            <div className="min-w-0 pr-8">
              <p className="font-mono2 text-[10px] uppercase tracking-[0.18em] text-neutral-700">
                {city} · {spot.building}
              </p>
              <h3 className="font-display text-xl leading-tight text-neutral-900">{info.name}</h3>
            </div>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-neutral-700">{info.blurb}</p>
          <p className="font-display mt-3 text-lg leading-snug text-neutral-800">{spot.note}</p>

          <ul className="mt-4 space-y-2">
            {info.bullets.map((b) => (
              <li key={b} className="flex gap-2 text-sm text-neutral-700">
                <span
                  aria-hidden
                  className="mt-1.5 size-1.5 shrink-0 rounded-full"
                  style={{ background: info.accent }}
                />
                {b}
              </li>
            ))}
          </ul>

          <button
            type="button"
            onClick={() => {
              onClose();
              openQuote(`city-${city}-${spot.service}`, { service: info.quote, city });
            }}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-medium text-white"
            style={{ background: INK }}
          >
            Get a quote for this
            <ArrowUpRight className="size-4" />
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

/**
 * Full-screen city scene. The whole painted plate is fitted inside the
 * viewport (nothing cropped), then chrome sits on top.
 */
export default function CityScene({
  map,
  city,
  origin,
  onClose,
  children,
}: {
  map: CityMap;
  city: string;
  origin: { x: number; y: number } | null;
  onClose: () => void;
  children?: React.ReactNode;
}) {
  const reduced = useReducedMotion();
  const scene = useDialogFocus();
  const boxRef = useRef<HTMLDivElement>(null);
  const [rect, setRect] = useState({ w: 0, h: 0, left: 0, top: 0, ox: "50%", oy: "50%" });
  const [openSpot, setOpenSpot] = useState<CityHotspot | null>(null);

  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const measure = () => {
      const padX = 16;
      const short = el.clientHeight <= 500;
      const padT = short ? 60 : el.clientWidth < 640 ? 114 : 135;
      const padB = short ? 80 : el.clientWidth < 640 ? Math.min(238, el.clientHeight * 0.38 + 20) : 140;
      const vw = el.clientWidth;
      const availW = Math.max(160, vw - padX * 2);
      const availH = Math.max(120, el.clientHeight - padT - padB);
      let w = availW;
      let h = w / PLATE_AR;
      if (h > availH) {
        h = availH;
        w = h * PLATE_AR;
      }
      // Phones: a width-fitted plate is a thin strip. Grow it to a readable
      // height and pan sideways so pins stay usable.
      const minH = Math.min(availH, Math.max(255, el.clientHeight * 0.4));
      if (h < minH) {
        h = minH;
        w = h * PLATE_AR;
      }
      const left = w <= vw ? (vw - w) / 2 : 0;
      const top = padT + (availH - h) / 2;
      const box = el.getBoundingClientRect();
      el.scrollLeft = w > vw ? (w - vw) / 2 : 0;
      setRect({
        w,
        h,
        left,
        top,
        ox: origin ? `${origin.x - box.left - left + el.scrollLeft}px` : "50%",
        oy: origin ? `${origin.y - box.top - top}px` : "50%",
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [origin]);

  useLayoutEffect(() => {
    if (boxRef.current) boxRef.current.scrollLeft = Math.max(0, (rect.w - boxRef.current.clientWidth) / 2);
  }, [rect.w]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || document.querySelector('[aria-label="Get a free snow removal quote"]')) return;
      if (openSpot) setOpenSpot(null);
      else onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [openSpot, onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduced ? 0.15 : 0.28 }}
      className="city-scene fixed inset-0 z-[80] bg-[#1c2838]"
      ref={scene}
      role="dialog"
      aria-modal="true"
      aria-label={`${city} service map`}
    >
      <img
        src={cityCardSrc(map)}
        alt=""
        aria-hidden
        className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-40 blur-2xl"
      />

      <div
        ref={boxRef}
        className="absolute inset-0 overflow-x-auto overflow-y-hidden [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <div className="relative h-full" style={{ width: Math.max(rect.w + rect.left * 2, 1) }}>
          <motion.div
            className="absolute overflow-hidden"
            style={{
              left: rect.left,
              top: rect.top,
              width: rect.w,
              height: rect.h,
              transformOrigin: `${rect.ox} ${rect.oy}`,
            }}
            initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.4 }}
            animate={reduced ? { opacity: 1 } : { opacity: 1, scale: 1 }}
            transition={{ duration: reduced ? 0.2 : 0.75, ease: [0.22, 1, 0.36, 1] }}
          >
            <img
              src={cityCardSrc(map)}
              alt=""
              aria-hidden
              className="absolute inset-0 h-full w-full object-fill"
            />
            <motion.img
              src={cityPlateSrc(map)}
              alt={map.alt}
              className="absolute inset-0 h-full w-full object-fill select-none"
              initial={reduced ? { opacity: 0 } : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: reduced ? 0.2 : 0.6 }}
              decoding="async"
              draggable={false}
            />

            {rect.w >= 620 &&
              map.labels.map((l, i) => (
                <div
                  key={l.text}
                  className="absolute z-10 whitespace-nowrap"
                  style={{
                    left: `${l.x}%`,
                    top: `${l.y}%`,
                    transform: `translate(${l.x > 78 ? "-100%" : l.x < 14 ? "0%" : "-50%"}, -50%)`,
                  }}
                >
                  <motion.div
                    initial={reduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
                    animate={reduced ? { opacity: 0.9 } : { opacity: 0.9, y: 0 }}
                    transition={{ delay: reduced ? 0.1 : 0.4 + i * 0.06, duration: 0.35 }}
                  >
                    <CityMapChip label={l} />
                  </motion.div>
                </div>
              ))}

            {map.hotspots.map((spot, i) => (
              <Hotspot
                key={`${spot.service}-${spot.building}`}
                spot={spot}
                index={i}
                compact={rect.w < 1000}
                reduced={reduced}
                onOpen={() => setOpenSpot(spot)}
              />
            ))}
          </motion.div>
        </div>
      </div>

      <motion.div
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: reduced ? 0.05 : 0.3, duration: 0.4 }}
        className="map-heading pointer-events-none absolute inset-x-0 top-0 z-30 flex items-start justify-between gap-3 p-4 sm:p-6"
      >
        <div className="glass-dark pointer-events-auto max-w-sm rounded-[1.6rem] px-5 py-4 shadow-2xl">
          <p className="font-mono2 text-[10px] uppercase tracking-[0.22em] text-white/70">{map.region}</p>
          <h2
            className="font-display text-3xl leading-[1.05] tracking-tight md:text-[2.15rem]"
            style={{ color: "#f4efe4" }}
          >
            {city}
          </h2>
          <p className="font-hand mt-1 text-xl text-white/75">
            {rect.left === 0 ? "Swipe to explore →" : "what we clear here ↴"}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="glass-dark pointer-events-auto flex size-11 items-center justify-center rounded-full text-white/80 shadow-xl transition hover:text-white"
          aria-label="Close city map"
        >
          <X className="size-5" />
        </button>
      </motion.div>

      {children && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: reduced ? 0.05 : 0.45, duration: 0.4 }}
          className="map-bottom pointer-events-none absolute inset-x-0 bottom-0 z-30 p-4"
        >
          <div className="glass-dark-snow pointer-events-auto mx-auto w-full max-w-4xl max-h-[38dvh] overflow-y-auto rounded-[1.4rem] px-4 py-3 shadow-2xl">
            {children}
          </div>
        </motion.div>
      )}

      <AnimatePresence>
        {openSpot && <ServicePopup spot={openSpot} city={city} onClose={() => setOpenSpot(null)} />}
      </AnimatePresence>
    </motion.div>
  );
}
