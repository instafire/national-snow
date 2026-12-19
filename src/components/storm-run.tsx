import { useState } from "react";
import type { Customer, Job } from "@/pages/admin";
import { localTime } from "@/lib/dates";
import { api, errorMessage } from "@/lib/api";
import { field } from "./office";

export function StormRun({
  customers,
  busy,
  onScheduled,
}: {
  customers: Customer[];
  busy: boolean;
  onScheduled: (day: string, crew: string) => void;
}) {
  const [city, setCity] = useState("");
  const [depth, setDepth] = useState("");
  const [crew, setCrew] = useState("");
  const [start, setStart] = useState("");
  const [skip, setSkip] = useState<number[]>([]);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const day = start.slice(0, 10);
  const sites = customers.flatMap((c) =>
    c.properties.map((p) => ({
      ...p,
      name: c.name,
      contract: c.contracts.find((k) => k.property_id === p.id && k.status === "active"),
    })),
  );
  const eligible = sites.filter(
    ({ city: area, contract: k }) =>
      city === area &&
      day &&
      k &&
      k.trigger_cm <= Number(depth) &&
      (!k.start_date || k.start_date <= day) &&
      (!k.end_date || k.end_date >= day),
  );
  const selected = eligible.filter((p) => !skip.includes(p.id));
  async function schedule() {
    if (
      !selected.length ||
      !window.confirm("Schedule " + selected.length + " visits for " + crew + " in " + city + "?")
    )
      return;
    setSending(true);
    setError("");
    try {
      await api("/api/admin/storm-run", {
        method: "POST",
        body: { city, crew, scheduled_for: start, depth: Number(depth), property_ids: selected.map((p) => p.id) },
      });
      setSkip([]);
      setStart("");
      onScheduled(day, crew);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSending(false);
    }
  }
  return (
    <details className="mb-5 rounded-2xl bg-white p-5 ring-1 ring-black/5">
      <summary className="font-semibold">Schedule a storm route</summary>
      <p className="mt-2 text-sm text-slate-600">
        Enter the observed snow depth. Review active contracts at or below that trigger. All selected visits share
        the route start time.
      </p>
      <form
        className="mt-4 grid gap-3 text-sm"
        onSubmit={(e) => {
          e.preventDefault();
          void schedule();
        }}
      >
        <label>
          City
          <select
            className={field}
            required
            value={city}
            onChange={(e) => {
              setCity(e.target.value);
              setSkip([]);
            }}
          >
            <option value="">Choose a city</option>
            {Array.from(new Set(sites.map((p) => p.city)))
              .sort()
              .map((s) => (
                <option key={s}>{s}</option>
              ))}
          </select>
        </label>
        <label>
          Observed snow (cm)
          <input
            className={field}
            type="number"
            min={0}
            max={500}
            step={0.1}
            required
            value={depth}
            onChange={(e) => setDepth(e.target.value)}
          />
        </label>
        <label>
          Route start (Toronto)
          <input
            className={field}
            required
            type="datetime-local"
            value={start}
            onChange={(e) => setStart(e.target.value)}
          />
        </label>
        <label>
          Assigned crew
          <input
            className={field}
            list="crews"
            required
            value={crew}
            maxLength={80}
            onChange={(e) => setCrew(e.target.value)}
          />
        </label>
        {city && day && depth && (
          <div className="max-h-64 space-y-2 overflow-auto rounded-lg bg-slate-50 p-3">
            {!eligible.length && <p>No active contracts meet these conditions.</p>}
            {eligible.map((p) => (
              <label key={p.id} className="flex items-start gap-2">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={!skip.includes(p.id)}
                  onChange={(e) => setSkip(e.target.checked ? skip.filter((i) => i !== p.id) : [...skip, p.id])}
                />
                {p.name} · {p.address} · {p.contract?.trigger_cm} cm
              </label>
            ))}
          </div>
        )}
        {error && (
          <p role="alert" className="text-red-700">
            {error}
          </p>
        )}
        <button
          disabled={busy || sending || !selected.length}
          className="rounded-xl bg-slate-900 p-3 text-sm font-semibold text-white disabled:opacity-50"
        >
          Schedule {selected.length} visits
        </button>
      </form>
    </details>
  );
}

export function RouteExport({ rows }: { rows: Job[] }) {
  function download() {
    const fields = [
      [
        "Toronto time",
        "Status",
        "Crew",
        "Customer",
        "Address",
        "City",
        "Service",
        "Visit notes",
        "Crew instructions",
      ],
      ...rows.map((j) => [
        localTime(j.scheduled_for),
        j.status,
        j.crew,
        j.customer_name,
        j.address,
        j.city,
        j.service,
        j.notes,
        j.crew_notes,
      ]),
    ];
    const data = fields
      .map((row) =>
        row
          .map(
            (v) =>
              '"' +
              String(v ?? "")
                .replace(/^[\s]*[=+@-]/, "'$&")
                .replaceAll('"', '""') +
              '"',
          )
          .join(","),
      )
      .join("\r\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob(["\ufeff" + data], { type: "text/csv;charset=utf-8" }));
    link.download = "dispatch.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  }
  return (
    <button onClick={download} disabled={!rows.length} className="text-sm font-semibold text-blue-800">
      Export {rows.length} visits ↓
    </button>
  );
}
