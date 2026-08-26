import { AlertTriangle, Inbox, Loader2, RefreshCw } from "lucide-react";
import { ICE } from "@/lib/brand";

/**
 * Shared loading / error / empty panels for the portal and admin console.
 *
 * Both pages used to render a bare `<Loader2 className="animate-spin" />` on load and
 * `.catch(() => {})` on failure, so a failed request left that spinner turning forever with
 * no message and no way to retry. These give every list the same three honest states.
 */

/** Spinner sized to sit inside a card or list slot. */
export function LoadingBlock({ label = "Loading…", rows }: { label?: string; rows?: number }) {
  // When we know roughly how tall the content will be, show skeleton rows instead of a
  // lone spinner so the layout doesn't jump once data lands.
  if (rows) {
    return (
      <div role="status" aria-live="polite" className="space-y-3">
        <span className="sr-only">{label}</span>
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="animate-pulse rounded-2xl bg-white/70 p-5 ring-1 ring-black/5">
            <div className="h-4 w-1/3 rounded bg-neutral-200" />
            <div className="mt-2.5 h-3 w-2/3 rounded bg-neutral-100" />
            <div className="mt-2 h-3 w-1/4 rounded bg-neutral-100" />
          </div>
        ))}
      </div>
    );
  }
  return (
    <div role="status" aria-live="polite" className="flex items-center justify-center gap-2.5 py-10 text-sm text-neutral-500">
      <Loader2 className="size-5 animate-spin text-neutral-400" />
      {label}
    </div>
  );
}

/** A failure the user can act on, with the real reason and a retry button. */
export function ErrorBlock({
  error,
  onRetry,
  className = "",
}: {
  error: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={`rounded-2xl bg-white p-6 text-center ring-1 ring-red-200/70 ${className}`}
    >
      <span className="mx-auto flex size-10 items-center justify-center rounded-xl bg-red-50 text-red-600">
        <AlertTriangle className="size-5" />
      </span>
      <p className="mt-3 font-semibold text-neutral-900">That didn&rsquo;t load</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-neutral-600">{error}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2"
          style={{ background: ICE }}
        >
          <RefreshCw className="size-4" /> Try again
        </button>
      )}
    </div>
  );
}

/** Nothing here *yet* — distinct from "failed to load". */
export function EmptyBlock({
  title,
  hint,
  icon: Icon = Inbox,
  action,
}: {
  title: string;
  hint?: string;
  icon?: typeof Inbox;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl bg-white p-10 text-center ring-1 ring-black/5">
      <span className="mx-auto flex size-11 items-center justify-center rounded-xl bg-neutral-100 text-neutral-400">
        <Icon className="size-5" />
      </span>
      <p className="mt-3.5 font-semibold text-neutral-900">{title}</p>
      {hint && <p className="mx-auto mt-1 max-w-sm text-sm text-neutral-500">{hint}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

/**
 * The three states in one place, for the common "load a list and render it" shape.
 * Renders `children(data)` only once data has actually arrived.
 */
export function LoadState<T>({
  loading,
  error,
  data,
  reload,
  rows,
  loadingLabel,
  empty,
  isEmpty,
  children,
}: {
  loading: boolean;
  error: string | null;
  data: T | null;
  reload?: () => void;
  rows?: number;
  loadingLabel?: string;
  empty?: React.ReactNode;
  isEmpty?: (data: T) => boolean;
  children: (data: T) => React.ReactNode;
}) {
  if (error) return <ErrorBlock error={error} onRetry={reload} />;
  if (loading || data === null) return <LoadingBlock rows={rows} label={loadingLabel} />;
  if (empty && isEmpty?.(data)) return <>{empty}</>;
  return <>{children(data)}</>;
}
