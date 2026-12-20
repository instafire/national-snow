import { useRef, useLayoutEffect } from "react";
import { motion, useMotionValue, useTransform, type MotionValue } from "motion/react";
import { ArrowDown, ChevronDown, MapPin, Play } from "lucide-react";
import { openMapPlace } from "./map-portal";
import { CITY_MAPS } from "@/lib/city-maps";

const cityNames = Object.keys(CITY_MAPS).sort();

// Follow the painted roads in snow-map.jpg, from the depot apron, across the
// overpass and around the park. This is an illustration, not a dispatch feed.
const road =
  "M594 679 Q614 682 639 674 " +
  "C747 630 881 608 998 556 Q1235 483 1480 365 L1561 328 " +
  "Q1599 312 1631 328 L1740 373 Q1784 391 1763 413 " +
  "L1690 463 Q1656 492 1695 510 Q1711 516 1735 504";

export function PaintedRoute({ progress }: { progress: MotionValue<number> }) {
  const line = useRef<SVGPathElement>(null);
  const fraction = useTransform(progress, [0, 0.98], [0.145, 1]);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  useLayoutEffect(() => {
    const path = line.current;
    if (!path) return;
    const length = path.getTotalLength();
    function move(value: number) {
      const point = path!.getPointAtLength(length * value);
      x.set(point.x);
      y.set(point.y);
    }
    move(fraction.get());
    return fraction.on("change", move);
  }, [fraction, x, y]);

  return (
    <svg viewBox="0 0 2200 945" preserveAspectRatio="none" className="painted-route" aria-hidden="true">
      <g strokeLinecap="round" fill="none">
        <path ref={line} d={road} stroke="#ffecb0" strokeWidth="3" strokeDasharray="2 10" opacity=".9" />
        <motion.path d={road} style={{ pathLength: fraction }} stroke="#263850" strokeWidth="7" opacity=".82" />
        <motion.path d={road} style={{ pathLength: fraction }} stroke="#ffc161" strokeWidth="3.6" />
      </g>
      <motion.g style={{ x, y }}>
        <circle r="16" fill="#ffbd54" opacity=".28" />
        <circle r="9" fill="#15304b" stroke="#fff9e9" strokeWidth="2.3" />
        <circle r="4.3" fill="#ffc15b" />
      </motion.g>
    </svg>
  );
}

export function MapIntro({ start }: { start: () => void }) {
  return (
    <>
      <p className="tour-eyebrow font-mono2">
        <img src="/images/brand/logo-mark.webp" width="22" height="22" alt="" />
        National Snow Removal
      </p>
      <h1 className="font-display">
        <span className="font-script">If it snows,</span> we show up.
      </h1>
      <p className="map-deck">Overnight snow removal for homes and businesses across Toronto and the GTA.</p>
      <div className="city-picker">
        <MapPin size={18} strokeWidth={1.8} />
        <span>Choose your city</span>
        <span className="picker-count font-mono2">{cityNames.length} cities</span>
        <ChevronDown size={17} />
        <select
          aria-label="Choose your city"
          value=""
          onChange={(e) => {
            const city = e.currentTarget.value;
            if (city) openMapPlace(city);
          }}
        >
          <option value="" disabled>
            Choose your city
          </option>
          {cityNames.map((city) => (
            <option key={city}>{city}</option>
          ))}
        </select>
      </div>
      <div className="tour-shortcuts">
        <button type="button" onClick={start}>
          <ArrowDown size={16} />
          Scroll to explore
        </button>
        <a href="#hero">
          <Play size={13} fill="currentColor" />
          Watch our crew
        </a>
      </div>
    </>
  );
}
