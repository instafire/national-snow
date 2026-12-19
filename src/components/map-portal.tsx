import { useDialogFocus } from "@/hooks/use-dialog-focus";
import { useEffect, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Bell,
  CheckCircle2,
  Home,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Phone,
  Snowflake,
  Truck,
  User,
  X,
} from "lucide-react";
import { api, useSession, type SessionUser } from "@/lib/api";
import { openQuote } from "@/components/quote-dialog";
import CityScene from "@/components/city-map";
import { cityMapFor, plateCityFor } from "@/lib/city-maps";
import { ICE, INK, TUNGSTEN } from "@/lib/brand";
import { fmtDate } from "@/lib/dates";

export const YARD_EVENT = "ns:open-yard";
export const PLACE_EVENT = "ns:open-place";

export function openYardHome() {
  window.dispatchEvent(new CustomEvent(YARD_EVENT));
}

/**
 * Open a place from the coverage map. `origin` is the viewport point the user
 * clicked (the city chip) so the city scene can zoom out of that exact spot.
 */
export function openMapPlace(name: string, origin?: { x: number; y: number }) {
  window.dispatchEvent(new CustomEvent(PLACE_EVENT, { detail: { name, origin } }));
}

type Dash = {
  property: { id: number; label: string; address: string; city: string } | null;
  contract: { plan: string; season: string; trigger_cm: number; response_hrs: number; status: string } | null;
  visits: {
    id: number;
    service: string;
    status: string;
    crew: string | null;
    scheduled_for: string | null;
    cleared_at: string | null;
    gps_note: string | null;
  }[];
  alerts: { id: number; title: string; message: string; severity: string }[];
};

type PlaceData = {
  name: string;
  city: string;
  forecast: {
    city: string;
    tempC: number;
    snowNext24Cm: number;
    snowDepthCm: number;
    condition: string;
    isSnowing: boolean;
  } | null;
  region: { headline: string; status: string; seasonLabel: string };
  copy: { title: string; body: string; service?: string };
  watched: boolean;
  myProperty: { id: number; label: string; address: string; city: string } | null;
  signedIn: boolean;
};

function fmt(d: string | null | undefined) {
  return fmtDate(d, true);
}

export default function MapPortal() {
  const { user, loading, refresh, logout } = useSession();
  const [yardOpen, setYardOpen] = useState(false);
  const [placeName, setPlaceName] = useState<string | null>(null);
  const [origin, setOrigin] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const onYard = () => setYardOpen(true);
    const onPlace = (e: Event) => {
      const detail = (e as CustomEvent<{ name: string; origin?: { x: number; y: number } }>).detail;
      if (detail?.name) {
        setOrigin(detail.origin ?? null);
        setPlaceName(detail.name);
      }
    };
    window.addEventListener(YARD_EVENT, onYard);
    window.addEventListener(PLACE_EVENT, onPlace);
    return () => {
      window.removeEventListener(YARD_EVENT, onYard);
      window.removeEventListener(PLACE_EVENT, onPlace);
    };
  }, []);

  useEffect(() => {
    if (!yardOpen) return;
    const handle = (e: KeyboardEvent) => {
      if (e.key === "Escape") setYardOpen(false);
    };
    document.addEventListener("keydown", handle);
    return () => document.removeEventListener("keydown", handle);
  }, [yardOpen]);
  return (
    <>
      <AnimatePresence>
        {yardOpen && (
          <YardSheet
            user={user}
            loading={loading}
            onClose={() => setYardOpen(false)}
            onAuthed={refresh}
            onLogout={logout}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {placeName && (
          <PlaceSheet
            name={placeName}
            origin={origin}
            user={user}
            onClose={() => setPlaceName(null)}
            onNeedHome={() => {
              setPlaceName(null);
              setYardOpen(true);
            }}
          />
        )}
      </AnimatePresence>
    </>
  );
}

function Backdrop({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  const panel = useDialogFocus();
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[80] flex items-end justify-center bg-neutral-950/35 p-3 sm:items-center"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 28, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 16, opacity: 0 }}
        transition={{ type: "spring", stiffness: 280, damping: 28 }}
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label="National Snow service information"
        className="bg-white relative max-h-[88vh] w-full max-w-md overflow-y-auto rounded-[1.6rem] p-6 shadow-2xl sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 flex size-9 items-center justify-center rounded-full bg-white text-neutral-500 ring-1 ring-black/10 hover:text-neutral-900"
          aria-label="Close"
        >
          <X className="size-4" />
        </button>
        {children}
      </motion.div>
    </motion.div>
  );
}

function YardSheet({
  user,
  loading,
  onClose,
  onAuthed,
  onLogout,
}: {
  user: SessionUser | null;
  loading: boolean;
  onClose: () => void;
  onAuthed: () => Promise<void> | void;
  onLogout: () => Promise<boolean>;
}) {
  const [tab, setTab] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dash, setDash] = useState<Dash | null>(null);

  useEffect(() => {
    if (!user) {
      setDash(null);
      return;
    }
    api<Dash>("/api/dashboard")
      .then(setDash)
      .catch(() => setDash(null));
  }, [user]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api(tab === "register" ? "/api/auth/signup" : "/api/auth/login", {
        method: "POST",
        body: tab === "register" ? { name, email, phone, password, city, address } : { email, password },
      });
      await onAuthed();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Backdrop onClose={onClose}>
      <div className="mb-5 flex items-center gap-3 pr-8">
        <span
          className="flex size-11 items-center justify-center rounded-xl text-white shadow"
          style={{ background: TUNGSTEN }}
        >
          <Home className="size-5" />
        </span>
        <div>
          <p className="font-mono2 text-[10px] uppercase tracking-[0.18em] text-neutral-700">Brampton Yard Home</p>
          <p className="font-display text-xl text-neutral-900">Customer gate</p>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-10">
          <Loader2 className="size-6 animate-spin text-neutral-700" />
        </div>
      ) : user ? (
        <YardUpdates user={user} dash={dash} onLogout={onLogout} onClose={onClose} />
      ) : (
        <>
          <div className="mb-4 grid grid-cols-2 rounded-full bg-neutral-100 p-1">
            {(["login", "register"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setTab(t);
                  setError(null);
                }}
                className={`font-mono2 rounded-full py-2 text-[11px] uppercase tracking-[0.14em] ${
                  tab === t ? "bg-white text-neutral-900 shadow" : "text-neutral-500"
                }`}
              >
                {t === "login" ? "Log in" : "Register"}
              </button>
            ))}
          </div>
          <p className="mb-4 text-sm text-neutral-700">
            {tab === "register"
              ? "Create an account to track crews, photo proof and storm alerts for your property."
              : "Sign in to see live updates on your plows, visits and contract."}
          </p>
          <form onSubmit={submit} className="flex flex-col gap-2.5">
            {tab === "register" && (
              <label className="flex items-center gap-3 rounded-xl border border-neutral-200 bg-white px-4 py-3">
                <User className="size-4 text-neutral-700" />
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  aria-label="Full name"
                  autoComplete="name"
                  maxLength={120}
                  placeholder="Full name"
                  className="w-full bg-transparent text-sm outline-none placeholder:text-neutral-500"
                  required
                />
              </label>
            )}
            <label className="flex items-center gap-3 rounded-xl border border-neutral-200 bg-white px-4 py-3">
              <Mail className="size-4 text-neutral-700" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-label="Email"
                autoComplete="email"
                placeholder="you@example.com"
                className="w-full bg-transparent text-sm outline-none placeholder:text-neutral-500"
                required
              />
            </label>
            {tab === "register" && (
              <>
                <label className="flex items-center gap-3 rounded-xl border border-neutral-200 bg-white px-4 py-3">
                  <Phone className="size-4 text-neutral-700" />
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    aria-label="Phone"
                    autoComplete="tel"
                    type="tel"
                    maxLength={40}
                    placeholder="Phone (optional)"
                    className="w-full bg-transparent text-sm outline-none placeholder:text-neutral-500"
                  />
                </label>
                <label className="flex items-center gap-3 rounded-xl border border-neutral-200 bg-white px-4 py-3">
                  <Home className="size-4 text-neutral-700" />
                  <input
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    aria-label="Street address"
                    autoComplete="street-address"
                    required={!!city.trim()}
                    maxLength={200}
                    placeholder="Street address (optional)"
                    className="w-full bg-transparent text-sm outline-none placeholder:text-neutral-500"
                  />
                </label>
                <label className="flex items-center gap-3 rounded-xl border border-neutral-200 bg-white px-4 py-3">
                  <Snowflake className="size-4 text-neutral-700" />
                  <input
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    aria-label="City"
                    autoComplete="address-level2"
                    required={!!address.trim()}
                    maxLength={80}
                    placeholder="City on the map (e.g. Brampton)"
                    className="w-full bg-transparent text-sm outline-none placeholder:text-neutral-500"
                  />
                </label>
              </>
            )}
            <label className="flex items-center gap-3 rounded-xl border border-neutral-200 bg-white px-4 py-3">
              <Lock className="size-4 text-neutral-700" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-label="Password"
                autoComplete={tab === "register" ? "new-password" : "current-password"}
                placeholder={tab === "register" ? "Password (10+ characters)" : "Password"}
                minLength={tab === "register" ? 10 : 1}
                className="w-full bg-transparent text-sm outline-none placeholder:text-neutral-500"
                required
              />
            </label>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <button
              type="submit"
              disabled={busy}
              className="mt-1 flex items-center justify-center gap-2 rounded-full py-3.5 text-sm font-medium text-white disabled:opacity-60"
              style={{ background: INK }}
            >
              {busy && <Loader2 className="size-4 animate-spin" />}
              {tab === "register" ? "Create account" : "Sign in"}
            </button>
          </form>
          <p className="font-mono2 mt-3 text-[10px] uppercase tracking-[0.14em] text-neutral-700">
            <a href="/forgot-password" className="underline">
              Forgot your password?
            </a>
          </p>
        </>
      )}
    </Backdrop>
  );
}

function YardUpdates({
  user,
  dash,
  onLogout,
  onClose,
}: {
  user: SessionUser;
  dash: Dash | null;
  onLogout: () => Promise<boolean>;
  onClose: () => void;
}) {
  const latest = dash?.visits[0];
  return (
    <div>
      <p className="font-display text-2xl text-neutral-900">Hi, {user.name.split(" ")[0]}</p>
      <p className="mt-1 text-sm text-neutral-500">
        {dash?.property
          ? `${dash.property.label} · ${dash.property.address}, ${dash.property.city}`
          : "No property on file yet. Tap a city on the map to watch it."}
      </p>

      {dash?.contract && (
        <div className="mt-4 rounded-2xl bg-white p-4 ring-1 ring-black/5">
          <p className="font-mono2 text-[10px] uppercase tracking-[0.16em] text-neutral-700">Contract</p>
          <p className="font-display mt-1 text-lg text-neutral-900">
            {dash.contract.plan} · {dash.contract.season}
          </p>
          <p className="mt-1 text-sm text-neutral-500">
            {dash.contract.status === "active"
              ? `${dash.contract.trigger_cm} cm trigger · ${dash.contract.response_hrs}h response · active`
              : dash.contract.status}
          </p>
        </div>
      )}

      {latest && (
        <div className="mt-3 rounded-2xl bg-white p-4 ring-1 ring-black/5">
          <p className="font-mono2 text-[10px] uppercase tracking-[0.16em] text-neutral-700">Latest service</p>
          <p className="font-display mt-1 flex items-center gap-2 text-lg text-neutral-900">
            {latest.status === "en_route" ? (
              <Truck className="size-4" style={{ color: ICE }} />
            ) : (
              latest.status === "cleared" && <CheckCircle2 className="size-4 text-emerald-700" />
            )}
            {latest.service}
          </p>
          <p className="mt-1 text-sm text-neutral-500">
            {latest.status.replace("_", " ")} · {latest.crew} · {fmt(latest.cleared_at || latest.scheduled_for)}
          </p>
          {latest.gps_note && <p className="mt-1 text-sm text-neutral-500">{latest.gps_note}</p>}
        </div>
      )}

      {dash?.alerts && dash.alerts.length > 0 && (
        <div className="mt-3 rounded-2xl bg-white p-4 ring-1 ring-black/5">
          <p className="font-mono2 mb-2 flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em] text-neutral-700">
            <Bell className="size-3" /> Alerts
          </p>
          <ul className="space-y-2">
            {dash.alerts.slice(0, 3).map((a) => (
              <li key={a.id}>
                <p className="text-sm font-medium text-neutral-800">{a.title}</p>
                <p className="text-sm text-neutral-500">{a.message}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-5 flex flex-col gap-2">
        <a
          href={user.role === "admin" ? "/admin" : "/dashboard"}
          className="rounded-full py-3 text-center text-sm font-medium text-white"
          style={{ background: INK }}
        >
          Open full portal
        </a>
        <button
          type="button"
          onClick={async () => {
            if (await onLogout()) onClose();
          }}
          className="font-mono2 inline-flex items-center justify-center gap-2 rounded-full py-3 text-[11px] uppercase tracking-[0.14em] text-neutral-500"
        >
          <LogOut className="size-3.5" /> Sign out
        </button>
      </div>
    </div>
  );
}

function PlaceSheet({
  name,
  origin,
  user,
  onClose,
  onNeedHome,
}: {
  name: string;
  origin: { x: number; y: number } | null;
  user: SessionUser | null;
  onClose: () => void;
  onNeedHome: () => void;
}) {
  const [data, setData] = useState<PlaceData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Resolved from the clicked label alone, so the scene can open before the
  // forecast lands. A landmark opens the plate of the city it sits in (Bridle Path
  // -> North York); Caledon and Woodbridge keep their own plate even though they
  // borrow a neighbouring city's forecast. Both sides of that read the one table in
  // `lib/map-places.ts` — they were separate copies once and disagreed.
  const cityMap = cityMapFor(name);
  const cityMapTitle = plateCityFor(name);

  useEffect(() => {
    setData(null);
    setError(null);
    api<PlaceData>(`/api/map/place?name=${encodeURIComponent(name)}`)
      .then(setData)
      .catch((e) => setError(e instanceof Error ? e.message : "Could not load"));
  }, [name]);

  async function toggleWatch() {
    if (!user) {
      onNeedHome();
      return;
    }
    if (!data) return;
    setBusy(true);
    try {
      if (data.watched) {
        await api("/api/map/watch", { method: "DELETE", body: { city: data.city } });
        setData({ ...data, watched: false });
      } else {
        await api("/api/map/watch", { method: "POST", body: { city: data.city } });
        setData({ ...data, watched: true });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update watch");
    } finally {
      setBusy(false);
    }
  }

  const cityBar = (
    <>
      {!data && (
        <div className="flex items-center justify-center gap-5 py-2">
          {!error && (
            <Loader2 aria-label="Loading local conditions" className="size-5 animate-spin text-white/70" />
          )}
          <button
            type="button"
            className="rounded-full px-4 py-2.5 text-[13px] font-medium text-white ring-1 ring-white/20"
            onClick={() => {
              onClose();
              openQuote("map-" + name, { city: cityMapTitle ?? name });
            }}
          >
            Request service
          </button>
        </div>
      )}
      {error && <p className="text-sm text-red-200">{error}</p>}
      {data && (
        <div className="city-panel flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
          <p className="min-w-0 flex-1 text-[13px] leading-snug text-pretty text-white/80">{data.copy.body}</p>
          {data.forecast && (
            <div className="flex shrink-0 flex-col gap-1 rounded-xl bg-white/10 px-3 py-2 ring-1 ring-white/15">
              <div className="flex gap-4">
                <div>
                  <p className="font-mono2 text-[9px] uppercase tracking-[0.14em] text-white/55">Now</p>
                  <p className="font-display text-lg leading-tight text-white">{data.forecast.tempC}°</p>
                </div>
                <div>
                  <p className="font-mono2 text-[9px] uppercase tracking-[0.14em] text-white/55">24h</p>
                  <p className="font-display text-lg leading-tight text-white">{data.forecast.snowNext24Cm} cm</p>
                </div>
                <div>
                  <p className="font-mono2 text-[9px] uppercase tracking-[0.14em] text-white/55">Ground</p>
                  <p className="font-display text-lg leading-tight text-white">{data.forecast.snowDepthCm} cm</p>
                </div>
              </div>
              {/* Caledon and Woodbridge have no weather station of their own and borrow a
                  neighbour's (see `lib/map-places.ts`). Name whose it is: the heading above
                  now correctly reads "Caledon", so an unattributed number under it would be
                  read as a Caledon measurement. This line is the disclosure — it used to be
                  implicit in the heading itself saying "Brampton", which fixed the honesty
                  problem by mislabelling the place instead. */}
              {data.forecast.city.toLowerCase() !== data.city.toLowerCase() && (
                <p className="font-mono2 text-[9px] uppercase tracking-[0.14em] text-white/55">
                  {data.forecast.city} reading
                </p>
              )}
            </div>
          )}
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              onClick={toggleWatch}
              disabled={busy}
              className="rounded-full px-4 py-2.5 text-[13px] font-medium text-white disabled:opacity-60"
              style={{ background: INK }}
            >
              {!user ? "Sign in to watch" : data.watched ? "Watching" : "Watch this city"}
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                openQuote(`map-${data.name}`, { city: data.city });
              }}
              className="rounded-full px-4 py-2.5 text-[13px] font-medium text-white/90 ring-1 ring-white/20"
            >
              Request service
            </button>
          </div>
        </div>
      )}
    </>
  );

  if (cityMap) {
    return (
      <CityScene map={cityMap} city={cityMapTitle ?? name} origin={origin} onClose={onClose}>
        {cityBar}
      </CityScene>
    );
  }

  return (
    <Backdrop onClose={onClose}>
      {!data && !error && (
        <div className="flex justify-center py-10">
          <Loader2 className="size-6 animate-spin text-neutral-700" />
        </div>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
      {data && (
        <div>
          <p className="font-mono2 pr-8 text-[10px] uppercase tracking-[0.18em] text-neutral-700">{data.city}</p>
          <h2 className="font-display mt-0.5 text-xl text-neutral-900">{data.copy.title}</h2>
          <p className="mt-1 text-[13px] leading-relaxed text-neutral-700">{data.copy.body}</p>
          <button
            type="button"
            onClick={() => {
              onClose();
              openQuote(`map-${data.name}`, { city: data.city });
            }}
            className="mt-4 w-full rounded-full py-2.5 text-[13px] font-medium text-white"
            style={{ background: INK }}
          >
            Request service here
          </button>
        </div>
      )}
    </Backdrop>
  );
}
