/**
 * Live winter conditions strip, sitting directly under the hero.
 *
 * Data comes from `/api/conditions` (Open-Meteo via the server, 10-min cache)
 * for all 11 coverage cities. The status drives the colour and copy: off-season
 * reads as "booking", a watch/storm reads as "crews staged". While the feed is
 * loading — or if it is unreachable — this renders nothing rather than an
 * empty shell, so the page never looks broken because a weather API blipped.
 */
import { motion } from "motion/react";
import { CloudSnow, Snowflake, Thermometer, Wind, Clock } from "lucide-react";
import { useConditions } from "@/lib/site-data";
import { openQuote } from "@/components/quote-dialog";
import { ICE } from "@/lib/brand";


const STATUS_STYLE: Record<
  string,
  { dot: string; chip: string; label: string }
> = {
  storm: { dot: "#ff6b6b", chip: "rgba(255,107,107,0.12)", label: "Storm response active" },
  active: { dot: "#4a9eff", chip: "rgba(74,158,255,0.12)", label: "Crews rolling" },
  watch: { dot: "#f0a742", chip: "rgba(240,167,66,0.14)", label: "Snowfall watch" },
  clear: { dot: "#5bc99a", chip: "rgba(91,201,154,0.12)", label: "Roads clear" },
  offseason: { dot: "#8fa3bd", chip: "rgba(143,163,189,0.14)", label: "Booking now" },
};

function timeAgo(iso: string): string {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 1) return "just now";
  if (mins === 1) return "1 min ago";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  return hrs === 1 ? "1 hr ago" : `${hrs} hrs ago`;
}

export default function ConditionsBanner() {
  const data = useConditions();
  if (!data || !data.cities.length) return null;

  const { region, cities } = data;
  const style = STATUS_STYLE[region.status] ?? STATUS_STYLE.clear;
  const coldest = [...cities].sort((a, b) => a.tempC - b.tempC)[0];
  const windiest = [...cities].sort((a, b) => b.windKph - a.windKph)[0];

  return (
    <section
      aria-label="Live winter conditions across the coverage area"
      className="relative overflow-hidden border-y border-neutral-900/5 bg-white"
    >
      <div className="mx-auto max-w-6xl px-6 py-10 md:py-12">
        <div className="flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
          <div className="max-w-xl">
            <span
              className="font-mono2 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[10px] uppercase tracking-[0.2em] text-neutral-700"
              style={{ background: style.chip }}
            >
              <span className="relative flex size-2">
                <span
                  className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75"
                  style={{ background: style.dot }}
                />
                <span
                  className="relative inline-flex size-2 rounded-full"
                  style={{ background: style.dot }}
                />
              </span>
              {style.label}
            </span>

            <h2 className="font-display mt-4 text-2xl leading-tight tracking-tight text-neutral-900 md:text-[2rem]">
              {region.headline}
            </h2>
            <p className="font-ui mt-2.5 text-sm leading-relaxed text-neutral-500 text-pretty">
              {region.detail}
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2">
              <button
                onClick={() => openQuote("conditions")}
                className="rounded-full bg-neutral-900 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-neutral-700"
              >
                Lock in {region.seasonLabel}
              </button>
              <span className="font-mono2 flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em] text-neutral-400">
                <Clock className="size-3" />
                Updated {timeAgo(data.updatedAt)}
              </span>
            </div>
          </div>

          <dl className="grid shrink-0 grid-cols-2 gap-3 sm:grid-cols-4 md:max-w-md">
            {[
              {
                icon: CloudSnow,
                label: "Next 24 hrs",
                value: `${region.maxNext24Cm} cm`,
                sub: "peak forecast",
              },
              {
                icon: Thermometer,
                label: "Region avg",
                value: `${region.avgTempC}°C`,
                sub: `${coldest.city} ${coldest.tempC}°C`,
              },
              {
                icon: Snowflake,
                label: "Snowing in",
                value: `${region.citiesSnowing}/${cities.length}`,
                sub: "coverage cities",
              },
              {
                icon: Wind,
                label: "Top wind",
                value: `${Math.round(windiest.windKph)} km/h`,
                sub: windiest.city,
              },
            ].map(({ icon: Icon, label, value, sub }) => (
              <div
                key={label}
                className="rounded-2xl border border-neutral-200/80 bg-[#f4efe4] p-3.5"
              >
                <Icon className="size-4" style={{ color: ICE }} />
                <dt className="font-mono2 mt-2.5 text-[9px] uppercase tracking-[0.16em] text-neutral-400">
                  {label}
                </dt>
                <dd className="font-display mt-0.5 text-xl leading-none text-neutral-900">
                  {value}
                </dd>
                <p className="font-ui mt-1 text-[10px] text-neutral-400">{sub}</p>
              </div>
            ))}
          </dl>
        </div>

        {/* per-city rail — the actual live feed, one chip per coverage city */}
        <div className="mt-8 -mx-6 overflow-x-auto px-6 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <ul className="flex w-max items-stretch gap-2">
            {cities.map((c, i) => (
              <motion.li
                key={c.city}
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: Math.min(i * 0.035, 0.4), duration: 0.35 }}
                className="flex min-w-[9.5rem] flex-col justify-between rounded-xl border border-neutral-200/80 bg-white px-3.5 py-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono2 text-[10px] uppercase tracking-[0.14em] text-neutral-700">
                    {c.city}
                  </span>
                  {c.isSnowing && (
                    <Snowflake className="size-3 shrink-0" style={{ color: ICE }} />
                  )}
                </div>
                <div className="mt-2 flex items-baseline gap-1.5">
                  <span className="font-display text-lg leading-none text-neutral-900">
                    {c.tempC}°
                  </span>
                  <span className="font-ui text-[10px] text-neutral-400">{c.condition}</span>
                </div>
                <p className="font-ui mt-1.5 text-[10px] text-neutral-400">
                  {c.snowNext24Cm > 0 ? `${c.snowNext24Cm} cm next 24h` : "no snow forecast"}
                </p>
              </motion.li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
