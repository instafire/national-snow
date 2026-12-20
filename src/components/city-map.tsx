import { useDialogFocus } from "@/hooks/use-dialog-focus";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Waves, TrainFront, Home, X, ArrowUpRight, Plus, ChevronLeft, ChevronRight } from "lucide-react";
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
  x,
  y,
  compact,
  reduced,
  onOpen,
}: {
  spot: CityHotspot;
  x: number;
  y: number;
  compact: boolean;
  reduced: boolean;
  onOpen: () => void;
}) {
  const info = SERVICE_CATALOG[spot.service];
  const Icon = info.icon;
  const flip = spot.side ? spot.side === "left" : spot.x > 66;

  return (
    <div className="absolute z-20" style={{ left: x, top: y }}>
      <button
        type="button"
        aria-label={compact ? `${spot.building} · ${info.name}` : undefined}
        onClick={onOpen}
        onFocus={(e) => {
          if (e.currentTarget.matches(":focus-visible")) {
            e.currentTarget.scrollIntoView({ behavior: "instant", block: "nearest", inline: "center" });
          }
        }}
        className="group city-marker absolute flex size-10 -translate-x-1/2 -translate-y-1/2 items-center rounded-full"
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
        {compact ? (
          <span className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-white text-slate-900 shadow-md">
            <Plus className="size-3" />
          </span>
        ) : (
          <span
            className={`city-caption glass-dark-snow absolute flex flex-col whitespace-nowrap rounded-xl px-3 py-2 text-left shadow-lg ${flip ? "right-12" : "left-12"}`}
          >
            <span className="font-mono2 text-[9px] uppercase tracking-[0.12em] text-white/85">
              {spot.building}
            </span>
            <span className="text-xs font-medium text-white">{info.name}</span>
          </span>
        )}
      </button>
    </div>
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

// Crop only the paper frame. Keep the paintings and their percentage coordinates
// in the same space, whichever dimension needs to extend past the viewport.
const topTrim: Record<string, number> = { brampton: 0.085, caledon: 0.145, toronto: 0.095, woodbridge: 0.095 };
const sideTrim = 0.02;
const bottomTrim = 0.05;

function cityLayout(map: CityMap, width: number, height: number) {
  const top = topTrim[map.slug] ?? 0.07;
  const imageWidth = Math.max(width / (1 - 2 * sideTrim), (height * PLATE_AR) / (1 - top - bottomTrim));
  const imageHeight = imageWidth / PLATE_AR;
  const left = imageWidth * sideTrim;
  const above = imageHeight * top;
  return {
    width: Math.round(imageWidth - 2 * left),
    height: Math.round(imageHeight * (1 - bottomTrim) - above),
    image: { left: -left, top: -above, width: imageWidth, height: imageHeight },
    x: (percent: number) => (percent / 100) * imageWidth - left,
    y: (percent: number) => (percent / 100) * imageHeight - above,
  };
}

export default function CityScene({
  map,
  city,
  onClose,
  children,
}: {
  map: CityMap;
  city: string;
  onClose: () => void;
  children?: React.ReactNode;
}) {
  const reduced = useReducedMotion();
  const scene = useDialogFocus();
  const boxRef = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLDivElement>(null);
  const footer = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const [edges, setEdges] = useState({ start: false, end: false });
  const [size, setSize] = useState({ w: innerWidth, h: innerHeight, header: 0, footer: 0 });
  const [openSpot, setOpenSpot] = useState<CityHotspot | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [preview, setPreview] = useState(false);
  const ready = preview || loaded;
  const layout = cityLayout(map, size.w, size.h);
  const vertical = layout.height > size.h;
  const travel = vertical ? layout.height - size.h : layout.width - size.w;
  const compact = size.w < 740 || size.h <= 500 || layout.width < 1340;

  function updateEdges(el: HTMLDivElement) {
    const offset = vertical ? el.scrollTop : el.scrollLeft;
    const start = offset <= 1;
    const end = offset >= travel - 1;
    setEdges((old) => (old.start === start && old.end === end ? old : { start, end }));
  }

  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const measure = () =>
      setSize({
        w: el.clientWidth,
        h: el.clientHeight,
        header: heading.current?.offsetHeight ?? 0,
        footer: footer.current?.offsetHeight ?? 0,
      });
    measure();
    const observer = new ResizeObserver(measure);
    for (const item of [el, heading.current, footer.current]) if (item) observer.observe(item);
    return () => observer.disconnect();
  }, []);

  // Establish the initial crop before the first frame. On a narrow phone the
  // middle of a painting can be empty, so bring the closest service into view.
  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const frame = cityLayout(map, size.w, size.h);
    const nearest = map.hotspots.reduce((a, b) => (Math.abs(a.x - 50) < Math.abs(b.x - 50) ? a : b));
    const x = frame.x(nearest.x);
    const start = Math.max(x - size.w * 0.35, Math.min(x + size.w * 0.35, frame.width / 2));
    el.scrollLeft = start - size.w / 2;
    el.scrollTop = (frame.height - size.h) / 2;
    updateEdges(el);
  }, [map, size.w, size.h]);

  // Fade annotations at the viewport edge instead of slicing words in half.
  // The actual pin stays keyboard accessible even when outside the crop.
  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const item of entries) {
          item.target.toggleAttribute("data-visible", item.intersectionRatio >= 0.99);
        }
      },
      { root: el, threshold: 0.99, rootMargin: "0px -4px" },
    );
    el.querySelectorAll(".city-marker, .city-caption").forEach((item) => observer.observe(item));
    return () => observer.disconnect();
  }, [map, compact]);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    function wheel(e: WheelEvent) {
      if (
        !el ||
        e.ctrlKey ||
        e.shiftKey ||
        el.scrollWidth <= el.clientWidth ||
        Math.abs(e.deltaX) >= Math.abs(e.deltaY)
      )
        return;
      e.preventDefault();
      el.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? el.clientWidth : 1);
    }
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, []);

  function pan(direction: number) {
    const el = boxRef.current;
    if (!el) return;
    const step = direction * 0.68;
    el.scrollBy({
      left: vertical ? 0 : el.clientWidth * step,
      top: vertical ? el.clientHeight * step : 0,
      behavior: reduced ? "instant" : "smooth",
    });
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || document.querySelector('[aria-label="Get a free snow removal quote"]')) return;
      if (openSpot) setOpenSpot(null);
      else onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [openSpot, onClose]);

  const fade = { duration: reduced ? 0 : 0.26 };
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduced ? 0 : 0.18 }}
      className="city-scene fixed inset-0 z-[80] overflow-hidden"
      ref={scene}
      role="dialog"
      aria-modal="true"
      aria-label={`${city} service map`}
      onKeyDown={(event) => {
        if (openSpot || event.altKey || event.ctrlKey || event.metaKey) return;
        const backward = event.key === "ArrowLeft" || (vertical && event.key === "ArrowUp");
        const forward = event.key === "ArrowRight" || (vertical && event.key === "ArrowDown");
        if (!backward && !forward) return;
        event.preventDefault();
        pan(backward ? -1 : 1);
      }}
    >
      <motion.div
        className="absolute inset-0"
        initial={false}
        animate={{ opacity: ready ? 1 : 0, scale: reduced || ready ? 1 : 1.035 }}
        transition={{ opacity: fade, scale: { duration: reduced ? 0 : 0.48, ease: [0.22, 1, 0.36, 1] } }}
      >
        <div
          ref={boxRef}
          className="city-viewport absolute inset-0 overflow-auto overscroll-contain select-none"
          onScroll={(e) => updateEdges(e.currentTarget)}
          onPointerDown={(e) => {
            if (e.pointerType !== "mouse" || e.button !== 0) return;
            const el = e.currentTarget;
            drag.current = { x: e.clientX, y: e.clientY, left: el.scrollLeft, top: el.scrollTop };
          }}
          onPointerMove={(e) => {
            const start = drag.current;
            if (!start || e.pointerType !== "mouse" || !(e.buttons & 1)) return;
            const el = e.currentTarget;
            // A click on a service label opens it. A drag over the same label pans the map.
            if (!el.hasPointerCapture(e.pointerId)) {
              if (Math.hypot(e.clientX - start.x, e.clientY - start.y) < 5) return;
              el.setPointerCapture(e.pointerId);
            }
            el.scrollTo(start.left + start.x - e.clientX, start.top + start.y - e.clientY);
          }}
          onPointerUp={() => {
            drag.current = null;
          }}
          onPointerCancel={() => {
            drag.current = null;
          }}
          onLostPointerCapture={() => {
            drag.current = null;
          }}
        >
          <div
            className="city-canvas relative overflow-hidden"
            style={{ width: layout.width, height: layout.height }}
          >
            <img
              src={cityCardSrc(map)}
              alt=""
              className="pointer-events-none absolute max-w-none"
              style={layout.image}
              onLoad={() => setPreview(true)}
            />
            <motion.img
              src={cityPlateSrc(map)}
              alt={map.alt}
              className="pointer-events-none absolute max-w-none"
              style={layout.image}
              fetchPriority="high"
              decoding="async"
              onLoad={() => setLoaded(true)}
              initial={{ opacity: 0 }}
              animate={{ opacity: loaded ? 1 : 0 }}
              transition={fade}
            />
            <motion.div
              className="absolute inset-0"
              initial={{ opacity: 0 }}
              animate={{ opacity: ready ? 1 : 0 }}
              transition={{ ...fade, delay: reduced ? 0 : 0.12 }}
            >
              {map.labels.map((l) => (
                <div
                  key={l.text}
                  className="city-caption pointer-events-none absolute z-10 whitespace-nowrap"
                  style={{
                    left: layout.x(l.x),
                    top: Math.max(size.header + 10, Math.min(layout.height - size.footer - 10, layout.y(l.y))),
                    transform: `translate(${l.x > 78 ? "-100%" : l.x < 14 ? "0%" : "-50%"}, -50%)`,
                  }}
                >
                  <CityMapChip label={l} />
                </div>
              ))}
              {map.hotspots.map((spot) => (
                <Hotspot
                  key={spot.building}
                  spot={spot}
                  x={layout.x(spot.x)}
                  y={Math.max(size.header + 21, Math.min(layout.height - size.footer - 21, layout.y(spot.y)))}
                  compact={compact}
                  reduced={reduced}
                  onOpen={() => setOpenSpot(spot)}
                />
              ))}
            </motion.div>
          </div>
        </div>
      </motion.div>

      <div
        ref={heading}
        className="map-heading pointer-events-none absolute inset-x-0 top-0 z-30 flex items-start justify-between gap-2"
      >
        <div className="city-title glass-dark-snow rounded-3xl text-white shadow-lg">
          <p className="font-mono2 text-[10px] uppercase tracking-[0.16em] text-white/90">{map.region}</p>
          <h2 className="font-display text-3xl leading-tight tracking-tight">{city}</h2>
        </div>
        <div className="pointer-events-auto flex shrink-0 items-center gap-2">
          {travel > 1 && (
            <div className="city-arrows flex rounded-full bg-white shadow-lg">
              <button
                aria-label={vertical ? "Pan up" : "Pan left"}
                aria-disabled={edges.start}
                onClick={() => pan(-1)}
                type="button"
              >
                <ChevronLeft size={20} className={vertical ? "rotate-90" : ""} />
              </button>
              <button
                aria-label={vertical ? "Pan down" : "Pan right"}
                aria-disabled={edges.end}
                onClick={() => pan(1)}
                type="button"
              >
                <ChevronRight size={20} className={vertical ? "rotate-90" : ""} />
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={onClose}
            className="city-close glass-dark-snow grid size-11 place-items-center rounded-full text-white shadow-lg"
            aria-label="Close city map"
          >
            <X size={21} />
          </button>
        </div>
      </div>

      {children && (
        <div ref={footer} className="map-bottom pointer-events-none absolute inset-x-0 bottom-0 z-30">
          <div className="glass-dark-snow pointer-events-auto mx-auto max-h-[38dvh] w-full max-w-4xl overflow-y-auto rounded-[1.4rem] px-4 py-3 shadow-2xl">
            {children}
          </div>
        </div>
      )}
      <AnimatePresence>
        {openSpot && <ServicePopup spot={openSpot} city={city} onClose={() => setOpenSpot(null)} />}
      </AnimatePresence>
    </motion.div>
  );
}
