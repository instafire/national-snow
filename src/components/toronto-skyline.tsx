import { memo, useRef, useState } from "react";
import { useInView } from "motion/react";
import { Pause, Play } from "lucide-react";
import { useReducedMotion } from "@/lib/site-data";

// Fixed coordinates keep the layers aligned as the edges of the city are cropped.
const towers = [
  [96, 148, 42],
  [143, 114, 28],
  [184, 171, 55],
  [265, 125, 36],
  [309, 92, 31],
  [347, 135, 55],
  [411, 111, 30],
  [447, 87, 43],
  [490, 147, 45],
  [548, 110, 24],
  [577, 139, 45],
  [622, 181, 36],
  [752, 132, 34],
  [791, 110, 42],
  [835, 84, 35],
  [871, 128, 25],
  [900, 105, 45],
  [955, 144, 47],
  [1006, 89, 33],
  [1044, 122, 48],
  [1098, 139, 27],
  [1129, 106, 34],
  [1190, 153, 44],
  [1250, 126, 30],
  [1296, 169, 60],
];
const houses = [
  [38, 1.1],
  [194, 0.86],
  [315, 1.12],
  [492, 0.78],
  [595, 0.68],
  [816, 0.83],
  [954, 1.04],
  [1114, 0.91],
  [1262, 1.14],
];
const pines = [
  [10, 1.57],
  [62, 1.1],
  [153, 1.35],
  [195, 0.79],
  [291, 1.53],
  [428, 1.16],
  [465, 1.4],
  [587, 0.92],
  [683, 0.64],
  [744, 0.93],
  [786, 1.22],
  [914, 0.91],
  [1096, 1.49],
  [1131, 1.1],
  [1228, 1.18],
  [1261, 0.88],
  [1388, 1.54],
  [1436, 1.19],
];

const City = memo(function City() {
  return (
    <svg className="city-art" viewBox="0 0 1440 370" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="to-sky" x2="0" y2="1">
          <stop stopColor="#eff5fa" />
          <stop offset=".26" stopColor="#c7dcf1" />
          <stop offset=".51" stopColor="#ffdbbb" />
          <stop offset=".74" stopColor="#ecaa86" />
        </linearGradient>
        <radialGradient id="to-sun">
          <stop offset=".18" stopColor="#fff8cc" />
          <stop offset="1" stopColor="#ffe5be" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="to-glass" x2="0" y2="1">
          <stop stopColor="#4b709a" />
          <stop offset="1" stopColor="#b8cadd" />
        </linearGradient>
        <linearGradient id="to-street" x2="0" y2="1">
          <stop stopColor="#446385" />
          <stop offset=".85" stopColor="#071a2e" />
        </linearGradient>
        <pattern id="to-windows" width="14" height="21" patternUnits="userSpaceOnUse">
          <path d="M1 1h4m3 0h4M1 8h4m3 0h4M1 15h4m3 0h4" stroke="#c6e0ed" strokeWidth="2" opacity=".54" />
          <path d="M8 1h4M1 15h4" stroke="#ffe1a8" strokeWidth="2" />
        </pattern>
        <g id="to-pine">
          <path d="M0 0v-64" stroke="currentColor" strokeWidth="6" />
          <path
            fill="currentColor"
            d="M0-100l-14 34 7-2-15 27 11-3-19 30 22-5-4 6 12-4 19 6-4-7 16 4-19-31 11 3-16-28 7 3Z"
          />
          <path
            fill="#cadef5"
            d="M0-100l-13 32 9-5 5 2 2-6 8 5ZM-8-66l-13 23 12-7 2 2 8-7-8 1 4-13ZM-13-41l-16 25 15-9 5 2 9-9-15 3 6-13ZM7-67l12 21-8-5-8-13ZM13-42l15 24-11-8-8-14Z"
          />
        </g>
        <g id="to-pane">
          <rect width="14" height="23" rx="1" fill="#fbc16d" stroke="#59779a" strokeWidth="2" />
          <path d="M7 0v23M0 9h14" stroke="#1c3556" strokeWidth="1.8" />
          <path d="M-2 24h18" stroke="#d9ecfa" strokeWidth="2" />
        </g>
        <g id="to-house">
          <path d="M10 0v-66h109V0" fill="#243f62" />
          <path d="M93-70v-34h13v34" fill="#335378" />
          <path d="M91-105h17" stroke="#f4fbff" strokeWidth="4" />
          <path d="M0-66l30-37h76l22 37Z" fill="#7c9cbb" />
          <path d="M0-70l30-37h76l20 34-30-5-23 4-15-4Z" fill="#f4f9ff" />
          <path d="M11 0v-69l28-36 29 36V0" fill="#35567f" />
          <path d="M3-65l36-46 38 47" stroke="#122944" strokeWidth="8" fill="none" />
          <path d="M2-69l37-46 39 48" stroke="white" strokeWidth="6" fill="none" strokeLinecap="round" />
          <circle cx="39" cy="-80" r="5" fill="#ffc169" />
          <use href="#to-pane" x="31" y="-65" />
          <use href="#to-pane" x="87" y="-61" />
          <use href="#to-pane" x="23" y="-26" />
          <use href="#to-pane" x="44" y="-26" />
          <path fill="#0b243e" d="M6-32h115v6H6Zm76 6h23V0H82Z" />
          <path d="M3-32h122l-15-6H19Z" fill="#e8f3fa" />
          <rect x="88" y="-23" width="11" height="12" fill="#ffca82" />
        </g>
        <g id="to-lamp">
          <path d="M0 0v-95q0-15 14-15h13" stroke="#102b48" fill="none" strokeWidth="4" />
          <path d="M16-104l5-8h13l6 8Z" fill="#17395d" />
          <path d="M19-103h18" stroke="#ffd684" strokeWidth="4" />
          <circle cx="28" cy="-104" r="29" fill="url(#to-sun)" opacity=".57" />
        </g>
      </defs>
      <path fill="url(#to-sky)" d="M0 0h1440v370H0z" />
      <circle cx="626" cy="151" r="202" fill="url(#to-sun)" />
      <circle cx="626" cy="151" r="61" fill="#fff4cd" />
      <g fill="#fff" opacity=".55">
        <path d="M60 92q73-7 122-6 40-13 74-5l140 5Zm990-22q81-3 97-7 36-11 65 0l82 5Z" />
        <path d="M290 119l94-5 24-5 96 5 156 7Zm483-24 95-7 67 2 91 6Z" />
      </g>
      <g fill="#8faac8" opacity=".67">
        {Array.from({ length: 53 }, (_, i) => (
          <rect key={i} x={i * 28} y={115 + ((i * 31) % 81)} width={22 + ((i * 13) % 18)} height="150" />
        ))}
      </g>
      {towers.map(([x, y, w], i) => (
        <g key={x} transform={"translate(" + x + " " + y + ")"}>
          {i % 3 === 1 && <path d="M7 0v-9h12v9m-6-9v-16" fill="#6c8ba8" stroke="#57769c" />}
          <rect width={w} height={270 - y} fill="url(#to-glass)" />
          <rect width={w} height={270 - y} fill="url(#to-windows)" opacity={i % 2 === 1 ? 0.82 : 0.53} />
          <path d={"M0 0h" + w + "v3H0z"} fill="#cedfee" />
          <rect x={x > 610 ? 0 : w - 6} width="6" height={270 - y} fill="#ffce9d" opacity=".52" />
        </g>
      ))}
      <g transform="translate(697 0)">
        <path d="M-15 250-4 95H4L16 250Z" fill="#314e72" />
        <path d="M-13 244 -3 98 0 98 -6 244Z" fill="#ffd5a5" />
        <path d="M0 94V14" stroke="#335681" strokeWidth="2" />
        <path d="M-1 36h2l3 53h-8" fill="#436284" />
        <path d="M-6 65h12v5H-6Z" fill="#26486d" />
        <path d="M-13 105l-4-10 3-6 8-4h12l8 4 3 6-4 10-9 4h-8Z" fill="#183b61" />
        <path d="M-15 93h30m-29 9h28" stroke="#ffbd79" strokeWidth="3" />
        <path d="M-17 97h34" stroke="#97b7d9" strokeWidth="2" />
        <circle cy="14" r="2" fill="#f69254" />
      </g>
      <path d="M501 235a93 48 0 0 1 186 0" fill="#bed8eb" stroke="#ecf7ff" strokeWidth="5" />
      <path d="M525 235q5-45 69-48-39 9-39 48m81 0q-3-42-42-48 65 4 70 48" fill="#819fbf" />
      <path d="M0 248Q286 201 582 229T1046 221T1440 232V317H0Z" fill="#6d8bac" />
      <g color="#486788">
        {Array.from({ length: 41 }, (_, i) => (
          <use
            key={i}
            href="#to-pine"
            transform={"translate(" + i * 37 + " 271) scale(" + (0.55 + (i % 7) * 0.069 + ")")}
          />
        ))}
      </g>
      <path d="M0 266q180-38 387-8t354-2 372-3 327-2v73H0Z" fill="#e2f0fa" />
      {houses.map(([x, s]) => (
        <use key={x} href="#to-house" transform={"translate(" + x + " 293) scale(" + s + ")"} />
      ))}
      {pines.map(([x, s], i) => (
        <use
          key={x}
          href="#to-pine"
          color={i % 2 === 0 ? "#112b48" : "#203e63"}
          transform={"translate(" + x + " 306) scale(" + s + ")"}
        />
      ))}
      <use href="#to-lamp" x="232" y="303" />
      <use href="#to-lamp" x="535" y="303" />
      <use href="#to-lamp" x="935" y="303" />
      <use href="#to-lamp" x="1195" y="303" />
      <path d="M0 283q75-30 180 1t165 1 160-1 171 1 130-2 200 3 200-4 234-5V329H0Z" fill="#edf7ff" />
      <path d="M0 288q91 19 183 4t146-3 190 2 173 2 216-5 201 5 203 0 128-1v34H0Z" fill="#a8c4e1" />
      <path d="M0 311h1440v59H0Z" fill="url(#to-street)" />
      <path d="M0 313h1440M0 319h1440" stroke="#82aac8" strokeWidth="2" />
      <path d="M0 327h1440" stroke="#95b4cb" strokeWidth="2" strokeDasharray="51 40" opacity=".5" />
      <path d="M0 355q93-20 180-4t190-2 214 4 253-3 221 2 206-3 176-2v23H0Z" fill="#071a2e" />
    </svg>
  );
});

function Plow() {
  return (
    <svg className="street-plow" aria-hidden="true" viewBox="0 0 224 96">
      <defs>
        <linearGradient id="to-body" x2="0" y2="1">
          <stop stopColor="#314e71" />
          <stop offset=".6" stopColor="#10263f" />
          <stop offset="1" stopColor="#041225" />
        </linearGradient>
        <linearGradient id="to-blade" x2="0" y2="1">
          <stop stopColor="#ffce62" />
          <stop offset="1" stopColor="#e77015" />
        </linearGradient>
        <linearGradient id="to-beam">
          <stop stopColor="#ffe8af" />
          <stop offset="1" stopColor="#ffe8af" stopOpacity="0" />
        </linearGradient>
      </defs>
      <ellipse cx="105" cy="89" rx="99" ry="5" fill="#041529" opacity=".74" />
      <path d="M10 60H185v16H10Z" fill="#020e22" />
      <path d="M17 47 7 18H65L59 47" fill="#e78d2b" stroke="#592b10" strokeWidth="2" />
      <path d="M6 18H66" stroke="#ffcf60" strokeWidth="6" />
      <path d="M19 21 25 41M35 21v20M53 21 49 41" stroke="#a7611f" strokeWidth="3" />
      <path
        d="M12 71 9 39H65l5-20 3-3H120l20 20 33 4 4 5v26Z"
        stroke="#071729"
        strokeWidth="3"
        fill="url(#to-body)"
      />
      <path d="M72 37l3-16H93v16ZM99 21h19l15 16H99Z" fill="#75a0c1" />
      <path d="M76 22h15L74 36ZM101 22h15l-15 13Z" fill="#d8ecfb" />
      <path d="M135 36 120 17H74M140 37l31 4M13 39h49" stroke="#eef8ff" strokeWidth="2" />
      <path d="M70 43v24H129V44M95 41v25" fill="none" stroke="#4c6680" />
      <path d="M74 45h7m20 0h7" stroke="#9bbad6" strokeWidth="2" />
      <path d="M14 61H174M71 72h53" stroke="#ef9d25" strokeWidth="2" />
      <path d="M10 45v10" stroke="#ff6b49" strokeWidth="5" />
      <path d="M177 48l57-14v44l-57-23Z" fill="url(#to-beam)" opacity=".85" />
      <path d="M170 48h8v9h-8Z" fill="#ffecac" />
      <path d="M8 68h13m148 0h14" stroke="#adc5d5" strokeWidth="6" />
      <path d="M84 15v-5h30v5" fill="#f09323" stroke="#061830" strokeWidth="2" />
      <g className="street-beacon">
        <path d="M86 11h26" stroke="#ffda5d" strokeWidth="4" />
        <ellipse cx="100" cy="11" rx="25" ry="10" fill="url(#to-sun)" opacity=".77" />
      </g>
      <path d="M112 49v13m-6-10 12 7m-12 0 12-7" stroke="#fff" strokeWidth="1.8" />
      {[45, 147].map((x) => (
        <g key={x} transform={"translate(" + x + " 73)"}>
          <path d="M-21 0a21 21 0 0 1 42 0" stroke="#55718a" fill="#030e1c" strokeWidth="3" />
          <circle r="17" fill="#081221" stroke="#020b14" strokeWidth="2" />
          <circle r="10" fill="#48617d" stroke="#a2b5c9" strokeWidth="2" />
          <g className="street-wheel" stroke="#bcd6e9" strokeWidth="2">
            <path d="M0-9V9m-8-13 16 8M-8 4l16-8" />
          </g>
          <circle r="4" fill="#1d3049" />
        </g>
      ))}
      <path d="M169 70l40 12m-22-8 5-31" stroke="#071325" strokeWidth="5" />
      <path d="M188 53h12q-1 22 19 31v5l-24-2Z" fill="url(#to-blade)" stroke="#532719" strokeWidth="2" />
      <path d="M187 51h14m-10-10V28" stroke="#f5ab30" strokeWidth="3" />
      <g fill="#e0f3ff">
        <path d="M218 88q-11-6-11-14 6 1 9 5 2-12 12-9l7 18Z" />
        {Array.from({ length: 12 }, (_, i) => (
          <circle
            key={i}
            cx="217"
            cy="81"
            r={1 + (i % 3)}
            className="street-spray"
            style={{ animationDelay: -i * 0.043 + "s" }}
          />
        ))}
      </g>
    </svg>
  );
}

export default function TorontoSkyline() {
  const skyline = useRef<HTMLDivElement>(null);
  const visible = useInView(skyline);
  const reduced = useReducedMotion();
  const [paused, setPaused] = useState(false);
  return (
    <div ref={skyline} className={"toronto-street" + (visible && !paused ? " driving" : "")}>
      <City />
      <Plow />
      {!reduced && (
        <button
          className="quiet-motion"
          aria-label={paused ? "Resume street scene" : "Pause street scene"}
          onClick={() => setPaused(!paused)}
        >
          {paused ? <Play size={15} /> : <Pause size={15} />}
        </button>
      )}
    </div>
  );
}
