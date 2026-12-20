import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  ArrowLeft,
  CalendarCheck,
  CheckCircle,
  Clock3,
  MapPin,
  Menu,
  Minus,
  MoonStar,
  Sunrise,
  Phone,
  Play,
  Plus,
  ShieldCheck,
  Snowflake,
  UserRound,
  X,
  Pause,
} from "lucide-react";
import { motion, useInView } from "motion/react";
import QuoteDialog, { openQuote } from "@/components/quote-dialog";
import MapPortal, { openMapPlace, openYardHome } from "@/components/map-portal";
import SubscribePill from "@/components/subscribe-pill";
import ConditionsBanner from "@/components/conditions-banner";
import { CONTACT } from "@/lib/brand";
import { COMPANY_STATS, yearsRunning, CERTIFICATIONS } from "@/lib/company";
import { CITY_MAPS, SERVICE_CATALOG } from "@/lib/city-maps";
import { useReducedMotion } from "@/lib/site-data";
import TorontoSkyline from "@/components/toronto-skyline";
import WinterScene from "@/components/winter-scene";
import "./home.css";
import "./winter.css";

const links = [
  ["Services", "services"],
  ["Service areas", "coverage"],
  ["Why us", "why-us"],
  ["Reviews", "crew"],
  ["FAQ", "faq"],
];
function Logo() {
  return (
    <a href="#top" className="shrink-0">
      <img src="/images/brand/logo-white.webp" alt="National Snow Removal" width="152" height="56" />
    </a>
  );
}
function Header() {
  const [compact, setCompact] = useState(false);
  const menu = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const update = () => setCompact(window.scrollY > 45);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  return (
    <>
      <header className={"mast " + (compact ? "mast-solid" : "")}>
        <div className="wrap">
          <Logo />
          <nav className="desktop-links">
            {links.map(([label, id]) => (
              <a key={id} href={"#" + id}>
                {label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-3 lg:gap-6">
            {compact ? (
              <button className="cta small" onClick={() => openQuote("header")}>
                Free quote <ArrowUpRight size={17} />
              </button>
            ) : (
              <a className="phone-link" href={CONTACT.phoneHref} aria-label={"Call " + CONTACT.phone}>
                <Phone size={17} /> <span>{CONTACT.phone}</span>
              </a>
            )}
            <a className="login-link" href="/login">
              <UserRound size={17} />
              Client portal
            </a>
            <button className="menu-link" aria-label="Open menu" onClick={() => menu.current?.showModal()}>
              <Menu />
            </button>
          </div>
        </div>
      </header>
      <dialog className="ns-menu" ref={menu} aria-label="Main menu">
        <button className="round-control ml-auto" aria-label="Close menu" onClick={() => menu.current?.close()}>
          <X />
        </button>
        <nav>
          {[...links, ["Contact", "quote"], ["Client portal", "/login"]].map(([label, id]) => (
            <a key={id} onClick={() => menu.current?.close()} href={id.startsWith("/") ? id : "#" + id}>
              {label}
              <ArrowUpRight />
            </a>
          ))}
        </nav>
        <button
          className="cta mt-8"
          onClick={() => {
            menu.current?.close();
            openQuote("menu");
          }}
        >
          Get a free quote <ArrowUpRight size={19} />
        </button>
      </dialog>
    </>
  );
}

const films = [
  ["storm-dispatch", "Storm response"],
  ["hero-worker", "Walkway clearing"],
  ["hero-truck", "Residential plowing"],
  ["yard-fleet", "At the yard"],
  ["visit-proof", "Visit records"],
  ["pet-driveway", "After the clear"],
];
function CrewFilms() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const [clip, title] = films[index];
  return (
    <>
      <button
        className="film-start"
        onClick={() => {
          setIndex(0);
          setOpen(true);
          dialog.current?.showModal();
        }}
      >
        <span>
          <Play size={16} fill="currentColor" />
        </span>
        See us in action
      </button>
      <dialog className="film" aria-label="Our crews in action" ref={dialog} onClose={() => setOpen(false)}>
        <div className="flex items-center justify-between gap-2 p-4">
          <p className="font-semibold" aria-live="polite">
            {title}
          </p>
          <button aria-label="Close video" className="round-control" onClick={() => dialog.current?.close()}>
            <X />
          </button>
        </div>
        {open && (
          <video
            key={clip}
            className="aspect-video w-full bg-black object-contain"
            aria-label={title}
            src={"/videos/" + clip + ".mp4"}
            poster={"/images/" + clip + ".jpg"}
            controls
            autoPlay
            playsInline
            muted
          />
        )}
        <div className="flex items-center justify-between p-4">
          <button
            className="round-control"
            aria-label="Previous clip"
            onClick={() => setIndex((index + films.length - 1) % films.length)}
          >
            <ArrowLeft />
          </button>
          <span className="font-mono2 text-xs">
            {index + 1} / {films.length}
          </span>
          <button
            className="round-control"
            aria-label="Next clip"
            onClick={() => setIndex((index + 1) % films.length)}
          >
            <ArrowRight />
          </button>
        </div>
      </dialog>
    </>
  );
}

function Hero() {
  const ref = useRef<HTMLElement>(null);
  const visible = useInView(ref);
  const [paused, setPaused] = useState(false);
  const [day, setDay] = useState(false);
  const [morningReady, setMorningReady] = useState(false);
  const reduced = useReducedMotion();
  return (
    <section className={"snow-hero" + (day ? " first-light" : "")} ref={ref} id="top">
      <img
        className="hero-art"
        src="/images/toronto-plow.webp"
        fetchPriority="high"
        alt={day ? "" : "A snowplow clearing a Toronto street below the CN Tower"}
      />
      <div className="morning-reveal">
        <img
          className="hero-art"
          src="/images/toronto-morning.webp"
          fetchPriority="low"
          decoding="async"
          onLoad={() => setMorningReady(true)}
          alt={day ? "The cleared street at sunrise with the Toronto skyline in the distance" : ""}
        />
      </div>
      <div className="hero-shade" />
      {!reduced && <WinterScene day={day} running={visible && !paused} />}
      <div className="wrap hero-center">
        <div className="hero-copy">
          <p className="overline">
            <span />
            Serving Toronto &amp; the GTA
          </p>
          <h1>
            Snow removal
            <br />
            <em>
              done{" "}
              <span className="hero-accent">
                right.
                <svg viewBox="0 0 240 26" aria-hidden="true">
                  <path pathLength="1" d="M4 19Q109 -1 235 9" />
                  <path pathLength="1" d="M40 21Q140 7 215 11" />
                </svg>
              </span>
            </em>
          </h1>
          <p className="hero-text">
            Overnight plowing, shovelling and salting for homes and businesses across Toronto and Peel Region.
          </p>
          <div className="hero-actions">
            <button className="cta" onClick={() => openQuote("hero")}>
              Get a free quote <ArrowUpRight size={21} />
            </button>
            <CrewFilms />
          </div>
        </div>
      </div>
      <div className="hero-edge wrap">
        <div className="trust-row">
          <span>
            <Clock3 />
            24/7 dispatch
          </span>
          <span>
            <ShieldCheck />
            Fully insured
          </span>
          <span>
            <CalendarCheck />
            {yearsRunning()}+ years of service
          </span>
        </div>
        <div className="scene-controls">
          {morningReady && (
            <div className="time-picker" role="group" aria-label="Street view">
              <button aria-pressed={!day} onClick={() => setDay(false)}>
                <MoonStar size={16} />
                Night shift
              </button>
              <button aria-pressed={day} onClick={() => setDay(true)}>
                <Sunrise size={17} />
                First light
              </button>
            </div>
          )}
          {!reduced && (
            <button
              className="quiet-motion"
              aria-label={paused ? "Resume animation" : "Pause animation"}
              onClick={() => setPaused(!paused)}
            >
              {paused ? <Play size={14} /> : <Pause size={14} />}
            </button>
          )}
          <a href="#services" className="down-link" aria-label="Explore services">
            <ArrowDown size={18} />
          </a>
        </div>
      </div>
    </section>
  );
}
function Reveal({ children, className = "" }: { children: ReactNode; className?: string }) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduced ? false : { opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.48, ease: [0.2, 0.6, 0.2, 1] }}
    >
      {children}
    </motion.div>
  );
}

const serviceImages = [
  "hero-day.webp",
  "work-1.webp",
  "pet-driveway.jpg",
  "hero-worker.jpg",
  "storm-dispatch.jpg",
  "yard-fleet.jpg",
];
function Services() {
  const [active, setActive] = useState(0);
  const [expanded, setExpanded] = useState(true);
  const services = Object.values(SERVICE_CATALOG);
  const service = services[active];
  return (
    <section className="wrap band" id="services">
      <Reveal>
        <p className="overline">
          <span />
          Our services
        </p>
        <h2>
          Snow &amp; ice <em>management.</em>
        </h2>
      </Reveal>
      <div className="split mt-12">
        <div className="service-picker">
          {services.map((s, i) => (
            <div key={s.name}>
              <button
                aria-expanded={expanded && active === i}
                onClick={() => {
                  setExpanded(i !== active || !expanded);
                  setActive(i);
                }}
              >
                <s.icon size={23} />
                {s.name}
                <span className="ml-auto">{expanded && active === i ? <Minus /> : <Plus />}</span>
              </button>
              {expanded && active === i && (
                <div className="service-detail">
                  <p>{s.blurb}</p>
                  <button className="inline-action" onClick={() => openQuote("services", { service: s.quote })}>
                    Request a quote <ArrowUpRight size={17} />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
        <figure className="service-image">
          <img key={active} loading="lazy" src={"/images/" + serviceImages[active]} alt={service.name} />
          <figcaption>
            <span>0{active + 1}</span> / 06
          </figcaption>
        </figure>
      </div>
    </section>
  );
}

const pins: Record<string, [number, number]> = {
  Oakville: [7, 43],
  Caledon: [11, 13],
  Mississauga: [20, 31],
  Brampton: [26, 10],
  Etobicoke: [35, 47],
  Woodbridge: [39, 19],
  Vaughan: [51, 10],
  Toronto: [61, 35],
  "Richmond Hill": [72, 12],
  "North York": [70, 56],
  Scarborough: [84, 38],
  Markham: [89, 16],
  Ajax: [94, 54],
};
function MapRoute({ target, visible }: { target: string; visible: boolean }) {
  const [x, y] = pins[target];
  // The pins and illustrated roads use the same 1000 by 430 coordinate system.
  const end = x * 10 + " " + y * 4.3;
  const d =
    x < 30
      ? "M210 301 C128 265 282 230 " + end
      : x < 45
        ? "M210 301 C300 325 269 237 " + end
        : "M210 301 C300 325 332 275 421 264 S" + (x * 10 - 85) + " " + (y * 4.3 + 60) + " " + end;
  return (
    <svg className="map-route" aria-hidden="true" viewBox="0 0 1000 430" preserveAspectRatio="none">
      {visible && (
        <g key={target} fill="none" strokeLinecap="round">
          <path d={d} pathLength="1" stroke="#0b2e51" strokeWidth="7" />
          <path d={d} pathLength="1" stroke="#ffbc3e" strokeWidth="4" />
        </g>
      )}
    </svg>
  );
}
function Coverage() {
  const map = useRef<HTMLDivElement>(null);
  const [target, setTarget] = useState("Toronto");
  const visible = useInView(map, { once: true, amount: 0.18 });
  const reduced = useReducedMotion();
  const pan = (dir: number) =>
    map.current?.scrollBy({ left: dir * map.current.clientWidth * 0.7, behavior: reduced ? "instant" : "smooth" });
  return (
    <section className="area" id="coverage">
      <div className="wrap band">
        <Reveal className="section-pair">
          <div>
            <p className="overline">
              <span />
              Service areas
            </p>
            <h2>
              From Peel to <em>Toronto.</em>
            </h2>
          </div>
          <p>
            Our crews leave from Brampton. Choose a city to explore local services, see the forecast or request a
            quote.
          </p>
        </Reveal>
        <div className="map-scroll" ref={map}>
          <div className="map-art">
            <img
              loading="lazy"
              src="/images/snow-map.jpg"
              alt="Illustrated map of our service area from Oakville to Ajax"
            />
            <MapRoute target={target} visible={visible} />
            {Object.entries(pins).map(([name, [x, y]]) => (
              <button
                className="city-pin"
                onPointerEnter={(event) => {
                  if (event.pointerType !== "touch") setTarget(name);
                }}
                onFocus={() => setTarget(name)}
                key={name}
                style={{ left: x + "%", top: y + "%" }}
                onClick={(event) => {
                  const r = event.currentTarget.getBoundingClientRect();
                  openMapPlace(name, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
                }}
              >
                <MapPin size={14} />
                {name}
              </button>
            ))}
            <button className="city-pin yard-pin" onClick={openYardHome}>
              <Snowflake size={15} />
              Brampton yard
            </button>
          </div>
        </div>
        <div className="city-jump">
          <button className="round-control" aria-label="Pan west" onClick={() => pan(-1)}>
            <ArrowLeft />
          </button>
          <select aria-label="Choose a service area" value="" onChange={(e) => openMapPlace(e.target.value)}>
            <option value="" disabled>
              Choose a city
            </option>
            {Object.keys(CITY_MAPS)
              .sort()
              .map((city) => (
                <option key={city}>{city}</option>
              ))}
          </select>
          <button className="round-control" aria-label="Pan east" onClick={() => pan(1)}>
            <ArrowRight />
          </button>
        </div>
      </div>
    </section>
  );
}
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
    "We use plastic-edge blades, rubber paddles, and eco-friendly salt to protect your property.",
  ],
  [
    "How do I get a quote?",
    "Use the quote form or call our office. We review your address and service needs before confirming a price.",
  ],
];

function Why() {
  return (
    <section className="why" id="why-us">
      <div className="wrap band">
        <div className="split">
          <img
            className="why-photo"
            loading="lazy"
            src="/images/yard-fleet.jpg"
            alt="Snowplow crews preparing for their routes at the Brampton yard"
          />
          <Reveal>
            <p className="overline">
              <span />
              Why National Snow
            </p>
            <h2>
              Ready before <em>the storm.</em>
            </h2>
            <ul>
              {[
                [
                  "A plan for your property",
                  "We agree on the areas to clear, the snow depth that triggers a visit and where to put the snow.",
                ],
                [
                  "A direct line to dispatch",
                  "Call our 24/7 line during a storm or request an extra visit in your portal.",
                ],
                [
                  "A record of each visit",
                  "Check crew updates, completion times and photos from your phone, even if you manage several properties.",
                ],
              ].map(([title, body]) => (
                <li key={title}>
                  <CheckCircle />
                  <div>
                    <h3>{title}</h3>
                    <p>{body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
        <dl className="numbers">
          {[
            [COMPANY_STATS.residentialProperties, "Residential properties"],
            [COMPANY_STATS.commercialLocations, "Commercial locations"],
            [COMPANY_STATS.employees, "Team members"],
            [yearsRunning(), "Years of service"],
          ].map(([n, l]) => (
            <div key={l}>
              <dt>{l}</dt>
              <dd>
                {n}
                <span>+</span>
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
function Testimonials() {
  const [i, set] = useState(0);
  const review = REVIEWS[i];
  return (
    <section className="wrap band reviews" id="crew">
      <div className="overline">
        <span />
        Customer reviews
      </div>
      <figure key={i} aria-live="polite">
        <blockquote>“{review.text}”</blockquote>
        <figcaption>
          <strong>{review.name}</strong> &nbsp; {review.when}
        </figcaption>
      </figure>
      <div className="flex items-center justify-center gap-5">
        <button
          className="round-control"
          aria-label="Previous review"
          onClick={() => set((i + REVIEWS.length - 1) % REVIEWS.length)}
        >
          <ArrowLeft />
        </button>
        <span className="font-mono2 text-xs">
          {i + 1} / {REVIEWS.length}
        </span>
        <button className="round-control" aria-label="Next review" onClick={() => set((i + 1) % REVIEWS.length)}>
          <ArrowRight />
        </button>
      </div>
      <div className="credentials">
        {CERTIFICATIONS.map((mark) => (
          <img loading="lazy" key={mark.label} src={mark.src} alt={mark.alt} style={{ height: mark.scale * 48 }} />
        ))}
      </div>
    </section>
  );
}
function FAQ() {
  return (
    <section id="faq" className="area">
      <div className="wrap band split">
        <Reveal>
          <p className="overline">
            <span />
            FAQ
          </p>
          <h2>
            Before the <em>first flake.</em>
          </h2>
          <a className="inline-action mt-6" href={CONTACT.phoneHref}>
            <Phone size={17} />
            {CONTACT.phone}
          </a>
        </Reveal>
        <div>
          {FAQS.map(([q, a]) => (
            <details key={q}>
              <summary>
                {q}
                <Plus />
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
function Footer() {
  return (
    <footer id="quote">
      <TorontoSkyline />
      <div className="wrap band">
        <div className="section-pair">
          <h2>
            Ready for <em>winter?</em>
          </h2>
          <button className="cta" onClick={() => openQuote("footer")}>
            Get a free quote <ArrowUpRight size={20} />
          </button>
        </div>
        <div className="foot-columns">
          <div>
            <Logo />
            <p>
              {CONTACT.yard}
              <br />
              {CONTACT.city}, {CONTACT.region}
            </p>
            <a href={CONTACT.phoneHref}>{CONTACT.phone}</a>
            <a href={CONTACT.emailHref}>{CONTACT.email}</a>
          </div>
          <div>
            <h3>My account</h3>
            <a href="/login">Client portal</a>
            <a href="/signup">Create an account</a>
            <a href="/admin">Office sign in</a>
            <a href="#top">Back to top ↑</a>
          </div>
          <div>
            <h3>Storm alerts</h3>
            <p>Join the email list for winter weather updates from our office.</p>
            <SubscribePill />
          </div>
        </div>
        <div className="flex flex-wrap justify-between gap-4 text-sm text-white/70">
          <span>© {new Date().getFullYear()} National Snow Removal Inc.</span>
          <a href="/privacy">Privacy &amp; contact</a>
        </div>
      </div>
    </footer>
  );
}

export default function HomePage() {
  useEffect(() => {
    const id = location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView({ behavior: "instant" });
    if (new URLSearchParams(location.search).has("quote")) openQuote("portal");
  }, []);
  return (
    <main className="ns-site font-ui">
      <Header />
      <Hero />
      <Services />
      <Coverage />
      <ConditionsBanner />
      <Why />
      <Testimonials />
      <FAQ />
      <Footer />
      <MapPortal />
      <QuoteDialog />
    </main>
  );
}
