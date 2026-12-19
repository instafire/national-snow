import { useEffect, useState, type FormEvent } from "react";
import { Search, Download, Trash2 } from "lucide-react";
import { fmtDate, localTime } from "@/lib/dates";
import { api, useLoader, errorMessage } from "@/lib/api";
import { CONTRACT_STATUSES } from "@/lib/statuses";
import type { Customer, Job, Quote } from "@/pages/admin";

export const field =
  "w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600";
const save = "rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50";
const price = (cents: number | null) => (cents == null ? "" : (cents / 100).toFixed(2));
const cents = (v: string) => (v === "" ? null : Math.round(Number(v) * 100));
const values = (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
};
type EditProps = { onSave: (changes: Record<string, unknown>) => void; busy: boolean };
function Input({
  label,
  name,
  value,
  type = "text",
  required = false,
  maxLength,
}: {
  label: string;
  name: string;
  value: string | number | null;
  type?: string;
  required?: boolean;
  maxLength?: number;
}) {
  return (
    <label className="block text-xs font-medium text-slate-600">
      {label}
      <input
        type={type}
        name={name}
        maxLength={maxLength}
        className={field + " mt-1"}
        required={required}
        defaultValue={value ?? ""}
        min={type === "number" ? (name === "price" ? 0 : 1) : undefined}
        max={name === "trigger_cm" ? 15 : name === "response_hrs" ? 24 : undefined}
        step={name === "price" ? "0.01" : undefined}
      />
    </label>
  );
}
export function ContractForm({ k, onSave, busy }: EditProps & { k: Customer["contracts"][number] }) {
  return (
    <form
      className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2"
      onSubmit={(e) => {
        const { price, trigger_cm, response_hrs, ...body } = values(e);
        onSave({
          ...body,
          trigger_cm: Number(trigger_cm),
          response_hrs: Number(response_hrs),
          price_cents: cents(price),
        });
      }}
    >
      <Input label="Plan" name="plan" required value={k.plan} />
      <Input label="Season" name="season" required value={k.season} />
      <Input label="Trigger (cm)" name="trigger_cm" required type="number" value={k.trigger_cm} />
      <Input label="Response (hrs)" name="response_hrs" type="number" required value={k.response_hrs} />
      <Input label="Starts" type="date" name="start_date" value={k.start_date} />
      <Input label="Ends" type="date" name="end_date" value={k.end_date} />
      <Input label="Season price ($ CAD)" name="price" type="number" value={price(k.price_cents)} />
      <label className="text-xs text-slate-600">
        Status
        <select name="status" className={field + " mt-1"} defaultValue={k.status}>
          {CONTRACT_STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      <button className={save} disabled={busy}>
        Save contract
      </button>
    </form>
  );
}

export function ContactForm({ customer, onSave, busy }: EditProps & { customer: Customer }) {
  return (
    <details className="mt-3 text-sm">
      <summary className="font-semibold text-blue-800">Edit contact</summary>
      <form className="mt-3 grid gap-3" onSubmit={(e) => onSave(values(e))}>
        <Input label="Name" name="name" required value={customer.name} />
        <Input label="Phone" name="phone" value={customer.phone} />
        <button className={save} disabled={busy}>
          Save contact
        </button>
      </form>
    </details>
  );
}

export function PropertyForm({ p, onSave, busy }: EditProps & { p: Customer["properties"][number] }) {
  return (
    <details className="mt-2 text-sm">
      <summary className="font-semibold text-blue-800">Edit property</summary>
      <form className="mt-3 grid gap-3" onSubmit={(e) => onSave(values(e))}>
        <Input label="Label" name="label" required value={p.label} />
        <Input label="Street address" name="address" required value={p.address} />
        <Input label="City" name="city" required value={p.city} />
        <label>
          Property type
          <select className={field} name="property_type" defaultValue={p.property_type}>
            {["residential", "commercial", "institutional", "industrial"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <Input label="Crew notes" name="notes" value={p.notes} maxLength={500} />
        <button className={save} disabled={busy}>
          Save property
        </button>
      </form>
    </details>
  );
}

export function QuoteForm({
  q,
  onSave,
  busy,
  onConvert,
  existing,
}: EditProps & { q: Quote; onConvert: () => void; existing: boolean }) {
  return (
    <details className="mt-4 text-sm">
      <summary className="font-semibold text-blue-800">
        #{q.id} · {q.price_cents == null ? "Set price" : "$" + price(q.price_cents) + " CAD"} &amp; office notes
      </summary>
      <form
        className="mt-3 grid gap-3 sm:grid-cols-[1fr_2fr]"
        onSubmit={(e) => {
          const data = values(e);
          onSave({ price_cents: cents(data.price), admin_notes: data.notes });
        }}
      >
        <Input type="number" label="Quoted price ($ CAD)" name="price" value={price(q.price_cents)} />
        <label className="text-xs text-slate-600">
          Private notes
          <textarea className={field + " mt-1"} name="notes" defaultValue={q.admin_notes || ""} maxLength={2500} />
        </label>
        <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
          <button disabled={busy} className={save}>
            Save quote
          </button>
          <a
            href={
              "mailto:" +
              encodeURIComponent(q.email) +
              "?subject=" +
              encodeURIComponent("National Snow Removal · Quote #" + q.id) +
              "&body=" +
              encodeURIComponent(
                "Hello " +
                  (q.name || "") +
                  ",\n\nThank you for your request for " +
                  (q.service || "snow removal") +
                  "." +
                  (q.price_cents == null ? "" : " Our quote is $" + price(q.price_cents) + " CAD.") +
                  "\n\nNational Snow Removal",
              )
            }
            className="underline"
          >
            Draft email
          </a>
          <button disabled={busy} className="font-semibold text-blue-800" type="button" onClick={onConvert}>
            {existing ? "Open customer" : "Set up customer"}
          </button>
        </div>
      </form>
    </details>
  );
}

export function JobForm({ job, onSave, busy }: EditProps & { job: Job }) {
  return (
    <details className="mt-4 text-sm">
      <summary className="font-semibold text-blue-800">Schedule or edit visit</summary>
      <form
        className="mt-3 grid gap-3 sm:grid-cols-2"
        onSubmit={(e) => {
          const data = values(e);
          onSave({
            ...data,
            scheduled_for: data.scheduled_for || null,
            expected_status: job.status,
            status: job.status === "requested" && data.scheduled_for ? "scheduled" : undefined,
          });
        }}
      >
        <Input label="Crew" name="crew" required value={job.crew} maxLength={80} />
        <Input
          label="Time in Toronto"
          name="scheduled_for"
          type="datetime-local"
          required={job.status === "scheduled"}
          value={localTime(job.scheduled_for)}
        />
        <Input label="Service" name="service" value={job.service} required maxLength={120} />
        <Input label="Visit notes visible to customer" name="notes" value={job.notes} maxLength={500} />
        <Input label="Progress update visible to customer" name="gps_note" value={job.gps_note} maxLength={200} />
        <button className={save + " self-end"} disabled={busy}>
          Save visit
        </button>
      </form>
    </details>
  );
}

export function FilterBar({
  search,
  setSearch,
  label,
  status,
  setStatus,
  options,
}: {
  search: string;
  setSearch: (s: string) => void;
  label: string;
  status?: string;
  setStatus?: (s: string) => void;
  options?: readonly string[];
}) {
  return (
    <div className="flex flex-wrap gap-3">
      <label className="relative min-w-36 flex-1">
        <Search size={16} className="absolute top-3 left-3 text-slate-500" />
        <input
          className={field + " pl-10"}
          aria-label={label}
          placeholder={label}
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>
      {setStatus && (
        <select
          aria-label="Status filter"
          className={field.replace("w-full", "w-auto") + " capitalize"}
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">All statuses</option>
          {options?.map((s) => (
            <option key={s} value={s}>
              {s.replace("_", " ")}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

type Subscriber = { id: number; email: string; created_at: string };
function exportEmails(rows: Subscriber[]) {
  const csv = [
    "Email,Joined (UTC)",
    ...rows.map((row) =>
      [row.email, row.created_at]
        .map((v) => '"' + v.replace(/^[=+@-]/, "'$&").replaceAll('"', '""') + '"')
        .join(","),
    ),
  ].join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  link.download = "storm-subscribers.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}

export function Subscribers() {
  const { data, error, reload } = useLoader<{
    subscribers: Subscriber[];
    queue: { pending: number; failed: number };
    mailEnabled: boolean;
  }>("/api/admin/subscribers");
  useEffect(() => {
    const timer = setInterval(() => {
      if (!document.hidden) reload();
    }, 30000);
    return () => clearInterval(timer);
  }, [reload]);
  const [failure, setFailure] = useState("");
  const [search, setSearch] = useState("");
  const rows = data?.subscribers.filter((s) => s.email.includes(search.trim().toLowerCase())) || [];
  return (
    <section className="space-y-5 rounded-2xl bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="font-display text-2xl">Storm alert list</h2>
        <button className={save} onClick={() => exportEmails(rows)} disabled={!rows.length}>
          <Download size={15} className="mr-2 inline" />
          Export {rows.length} emails
        </button>
      </div>
      {data && (
        <p className="text-sm text-slate-600">
          {data.mailEnabled
            ? "Email configured · " + data.queue.pending + " unsent, including " + data.queue.failed + " failures."
            : "Email delivery is off. Configure SMTP to send regional alerts. Portal alerts still work."}
        </p>
      )}
      {(error || failure) && (
        <p role="alert" className="text-red-800">
          {error || failure}
        </p>
      )}
      <FilterBar label="Search emails" search={search} setSearch={setSearch} />
      {data && !rows.length && <p>No matching subscribers.</p>}
      {rows.map((s) => (
        <div
          key={s.id}
          className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-sm"
        >
          <span>
            {s.email} · {fmtDate(s.created_at)}
          </span>
          <button
            aria-label={"Remove " + s.email}
            onClick={async () => {
              if (!confirm("Remove " + s.email + " from storm emails?")) return;
              try {
                await api("/api/admin/subscribers/" + s.id, { method: "DELETE" });
                setFailure("");
                reload();
              } catch (e) {
                setFailure(errorMessage(e));
              }
            }}
          >
            <Trash2 size={18} />
          </button>
        </div>
      ))}
      <button className="text-sm text-blue-800" onClick={reload}>
        Refresh list
      </button>
    </section>
  );
}
