import {
  Anchor,
  Building2,
  CalendarCheck,
  FerrisWheel,
  Footprints,
  Home,
  Landmark,
  Mountain,
  Plane,
  Sparkles,
  TrainFront,
  Trees,
  Truck,
  Waves,
  Zap,
  type LucideIcon,
} from "lucide-react";

/**
 * Per-city painted maps (public/images/cities/*.webp, 2400x1008).
 *
 * These open in the map portal when a city or landmark is clicked on the main
 * coverage map. `labels` are positioned in percentages of the city plate, so they
 * scale with whatever box the plate is rendered into.
 */
export type CityMapLabel = {
  text: string;
  x: number;
  y: number;
  kind: "landmark" | "lake" | "rail" | "road" | "yard";
  icon?: LucideIcon;
};

/** The six services we sell, as shown on the home page. */
export type ServiceKey =
  | "residential"
  | "commercial"
  | "salting"
  | "sidewalk"
  | "storm"
  | "seasonal";

export type ServiceInfo = {
  name: string;
  /** Matches a value in the quote dialog's SERVICE_OPTIONS so the form can prefill. */
  quote: string;
  blurb: string;
  bullets: [string, string, string];
  icon: LucideIcon;
  accent: string;
};

export const SERVICE_CATALOG: Record<ServiceKey, ServiceInfo> = {
  residential: {
    name: "Residential Snow Removal",
    quote: "Driveway + walkway",
    blurb: "Driveways, walkways and stairs, cleared on schedule, every time.",
    bullets: [
      "ATV plow and blower crews sized to your driveway",
      "Cleared before 6 a.m. on a 5 cm trigger",
      "Photo proof of every visit in your dashboard",
    ],
    icon: Home,
    accent: "#e08a3a",
  },
  commercial: {
    name: "Commercial Snow Plowing",
    quote: "Commercial lot",
    blurb: "Keep your lot safe and open for business, no matter the forecast.",
    bullets: [
      "Loaders and pickups scaled to the lot",
      "Scraped and stacked before doors open",
      "Site logs and slip-and-fall documentation",
    ],
    icon: Building2,
    accent: "#4a9eff",
  },
  salting: {
    name: "Salting & De-Icing",
    quote: "Salting & de-icing",
    blurb: "Eco-friendly salt and brine that stop ice before it starts.",
    bullets: [
      "Pre-treat brine ahead of freezing rain",
      "Pet- and plant-safe melt on walkways",
      "Refills from our own salt domes mid-storm",
    ],
    icon: Sparkles,
    accent: "#2ea3ab",
  },
  sidewalk: {
    name: "Sidewalk & Walkway Clearing",
    quote: "Sidewalk clearing",
    blurb: "Hand crews for the places a plow cannot reach.",
    bullets: [
      "Shovel and blower crews on foot",
      "Steps, ramps and entrances down to bare surface",
      "Civic pavers cleared without corrosive salt",
    ],
    icon: Footprints,
    accent: "#7b6ad4",
  },
  storm: {
    name: "24/7 Storm Response",
    quote: "Emergency / storm response",
    blurb: "Overnight and emergency clearing when storms hit hard.",
    bullets: [
      "Dispatch from the Brampton yard, all night",
      "Ambulance bays and fire routes kept open",
      "Nearest crew routed the moment your trigger hits",
    ],
    icon: Zap,
    accent: "#d45b5b",
  },
  seasonal: {
    name: "Seasonal Contracts",
    quote: "Seasonal contract",
    blurb: "Set-and-forget coverage with priority routing all winter.",
    bullets: [
      "One price from first flake through April",
      "Priority position on the overnight route",
      "Unlimited visits, no per-storm invoices",
    ],
    icon: CalendarCheck,
    accent: "#d4a04a",
  },
};

/**
 * A service pinned to a building on a city plate. `x`/`y` are percentages of the
 * plate and should land on the building the service is sold against.
 */
export type CityHotspot = {
  service: ServiceKey;
  /** The building or site on the painting this hotspot sits on. */
  building: string;
  x: number;
  y: number;
  /** One city-specific line about how we run this service here. */
  note: string;
  /** Which way the label opens. Defaults to right, or left past 66% across. */
  side?: "left" | "right";
};

export type CityMap = {
  slug: string;
  region: string;
  alt: string;
  labels: CityMapLabel[];
  hotspots: CityHotspot[];
};

export const CITY_MAPS: Record<string, CityMap> = {
  Oakville: {
    slug: "oakville",
    region: "Halton · Lakeshore west",
    alt: "Painted winter map of Oakville: harbour lighthouse, old-town main street, snowy ravine and the QEW",
    labels: [
      { text: "Lake Ontario", x: 34, y: 92, kind: "lake", icon: Waves },
      { text: "Oakville Harbour", x: 20, y: 74, kind: "landmark", icon: Anchor },
    ],
    hotspots: [
      { service: "residential", building: "Old-town homes", x: 24, y: 30, note: "Deep lakeshore driveways and side-door walks, done before the QEW fills up." },
      { service: "sidewalk", building: "Trafalgar school", x: 13, y: 18, note: "Bus loop, ramps and yard paths on a 4 a.m. school-day trigger." },
      { service: "commercial", building: "Lakeshore Rd shops", x: 31, y: 46, note: "Angled parking and storefront walks scraped before the shops open." },
      { service: "salting", building: "Oakville depot", x: 84, y: 80, note: "Brine loaded here first — lake-effect ice hits Halton before anywhere else." },
    ],
  },
  Mississauga: {
    slug: "mississauga",
    region: "Peel · Square One",
    alt: "Painted winter map of Mississauga: Absolute World towers, Square One, Port Credit lighthouse and a plane on approach to Pearson",
    labels: [
      { text: "Pearson YYZ", x: 9, y: 14, kind: "landmark", icon: Plane },
      { text: "Lake Ontario", x: 36, y: 92, kind: "lake", icon: Waves },
    ],
    hotspots: [
      { service: "commercial", building: "Square One lot", x: 84, y: 16, note: "Full-lot scrape and stack overnight, ring road salted before doors open." },
      { service: "seasonal", building: "Absolute World towers", x: 47, y: 36, note: "Condo ramps, visitor parking and podium walks on one winter contract." },
      { service: "sidewalk", building: "Civic Centre", x: 58, y: 42, note: "Clock-tower plaza and library walks cleared by hand, no salt on the pavers." },
      { service: "residential", building: "Port Credit homes", x: 27, y: 58, note: "Village drives and steps, plus the laneways the plow trucks cannot fit." },
    ],
  },
  Brampton: {
    slug: "brampton",
    region: "Peel · Home yard",
    alt: "Painted winter map of Brampton: four-corners clock tower, park ponds and the National Snow plow yard",
    labels: [
      { text: "Brampton Yard Home", x: 88, y: 22, kind: "yard", icon: Truck },
      { text: "Chinguacousy Park", x: 38, y: 20, kind: "landmark", icon: Trees },
    ],
    hotspots: [
      { service: "storm", building: "Our plow yard", x: 88, y: 44, note: "Every truck, blower and salt load in this book leaves from this yard." },
      { service: "sidewalk", building: "Garden Square", x: 51, y: 44, note: "Four-corners walks, patios and the stage deck cleared by hand crews." },
      { service: "commercial", building: "Queen St offices", x: 14, y: 22, note: "Staff lots and dock aprons timed around shift change, logged every visit." },
      { service: "residential", building: "Downtown homes", x: 24, y: 36, note: "Driveways, walks and steps on the same route sheet since 2012." },
    ],
  },
  Caledon: {
    slug: "caledon",
    region: "Peel · Rural north",
    alt: "Painted winter map of Caledon: quarry hills, the Credit River, escarpment cliffs and long rural laneways",
    labels: [
      { text: "Niagara Escarpment", x: 78, y: 20, kind: "landmark", icon: Mountain },
    ],
    hotspots: [
      { service: "residential", building: "Village homes", x: 41, y: 24, note: "Long rural laneways staked in November so nothing gets clipped in a whiteout." },
      { service: "salting", building: "Caledon salt dome", x: 34, y: 80, note: "North-yard salt and sand — hill grades get extra traction mix." },
      { service: "seasonal", building: "Escarpment farms", x: 62, y: 84, note: "Barn lanes and yard aprons on one flat-rate winter contract." },
      { service: "commercial", building: "Quarry haul road", x: 17, y: 52, note: "Scale-house lots and haul roads kept open through the night for aggregate runs." },
    ],
  },
  Etobicoke: {
    slug: "etobicoke",
    region: "Toronto west",
    alt: "Painted winter map of Etobicoke: Islington Ave storefronts, Humber ravine skaters, Woodbine racetrack and Hwy 427",
    labels: [
      { text: "High Park", x: 44, y: 22, kind: "landmark", icon: Trees },
      { text: "Woodbine Racetrack", x: 86, y: 12, kind: "landmark", icon: Landmark },
      { text: "Hwy 427", x: 64, y: 50, kind: "road" },
    ],
    hotspots: [
      { service: "commercial", building: "Islington condo", x: 50, y: 44, note: "Underground ramp, visitor lot and loading dock cleared before the morning rush." },
      { service: "sidewalk", building: "Islington Ave shops", x: 30, y: 46, note: "Narrow storefront walks done on foot, salt kept off the brick." },
      { service: "residential", building: "West-end homes", x: 13, y: 32, note: "Semis and walk-ups with tight drives — blower crews, not plows." },
      { service: "salting", building: "427 truck yards", x: 79, y: 42, note: "Freezing-rain pre-treat on yard aprons before the 427 ramps ice." },
    ],
  },
  Woodbridge: {
    slug: "woodbridge",
    region: "Vaughan · Hwy 7",
    alt: "Painted winter map of Woodbridge: Market Lane clock tower, snowy golf course and the Hwy 7 truck yards",
    labels: [
      { text: "Hwy 7", x: 66, y: 52, kind: "road" },
      { text: "GO Barrie line", x: 86, y: 66, kind: "rail", icon: TrainFront },
    ],
    hotspots: [
      { service: "sidewalk", building: "Market Lane", x: 50, y: 46, note: "Village storefront walks and the municipal lot behind them, cleared by hand." },
      { service: "commercial", building: "Hwy 7 offices", x: 15, y: 22, note: "Staff lots and dock aprons scraped before the first shift arrives." },
      { service: "residential", building: "Woodbridge homes", x: 19, y: 34, note: "Wide double drives — plowed, then blown out at the garage door." },
      { service: "salting", building: "Rail-side yards", x: 82, y: 62, note: "Transport yards salted where trailers turn, before the corridor ices." },
    ],
  },
  Vaughan: {
    slug: "vaughan",
    region: "York · Kleinburg to VMC",
    alt: "Painted winter map of Vaughan: Canada's Wonderland coasters under snow, VMC towers, new subdivisions and Hwy 400",
    labels: [
      { text: "Canada's Wonderland", x: 43, y: 8, kind: "landmark", icon: FerrisWheel },
      { text: "Hwy 400", x: 23, y: 46, kind: "road" },
    ],
    hotspots: [
      { service: "commercial", building: "Wonderland lots", x: 44, y: 22, note: "Acres of event parking and service roads — loader work on a wide-open site." },
      { service: "residential", building: "New subdivisions", x: 56, y: 48, note: "Whole streets of double drives done in one pass per storm." },
      { service: "seasonal", building: "VMC towers", x: 78, y: 24, note: "Subway-side ramps and podium walks on one contract through April." },
      { service: "salting", building: "Big-box plaza", x: 68, y: 72, note: "Cart corrals and crosswalks brined before the doors unlock." },
      { service: "sidewalk", building: "Kleinburg estates", x: 12, y: 16, note: "Heated-surface care and motor courts finished by hand, white-glove crews." },
    ],
  },
  Toronto: {
    slug: "toronto",
    region: "Downtown core",
    alt: "Painted winter map of downtown Toronto: CN Tower, financial district, Nathan Phillips Square rink, rail corridor and the harbour islands",
    labels: [
      { text: "Lake Ontario", x: 27, y: 11, kind: "lake", icon: Waves },
      { text: "CN Tower", x: 50, y: 18, kind: "landmark", icon: Building2 },
      { text: "GO Lakeshore", x: 87, y: 62, kind: "rail", icon: TrainFront },
    ],
    hotspots: [
      { service: "storm", building: "Hospital Row", x: 80, y: 54, note: "Ambulance bays and ER walks on 24/7 watch. We do not miss this route." },
      { service: "commercial", building: "Financial district", x: 63, y: 42, note: "Tower forecourts, loading docks and ramps between shift changes.", side: "right" },
      { service: "sidewalk", building: "Nathan Phillips Square", x: 13, y: 50, note: "Civic pavers and the rink edge cleared by hand — no corrosive salt." },
      { service: "residential", building: "Brick row houses", x: 30, y: 62, note: "Front steps, laneways and shared walks where no truck fits." },
      { service: "salting", building: "Rail corridor lots", x: 84, y: 72, note: "Station lots and platform ramps pre-treated before the first train." },
    ],
  },
  "North York": {
    slug: "north-york",
    region: "Toronto north",
    alt: "Painted winter map of North York: York University campus, Yonge Street towers, a cross-shaped hospital and the 401",
    labels: [
      { text: "Hwy 401", x: 52, y: 58, kind: "road" },
    ],
    hotspots: [
      { service: "sidewalk", building: "York University", x: 40, y: 22, note: "Campus walks and bus loops on a 4 a.m. school-day trigger." },
      { service: "storm", building: "Cross-shaped hospital", x: 62, y: 52, note: "Emergency entrances and fire routes kept open through the whole storm." },
      { service: "commercial", building: "Yonge St towers", x: 82, y: 16, note: "Condo ramps and office drop-offs cleared before the morning rush." },
      { service: "seasonal", building: "Bridle Path ravine", x: 16, y: 74, note: "Gated drives and ravine laneways on a full-season white-glove contract." },
    ],
  },
  "Richmond Hill": {
    slug: "richmond-hill",
    region: "York · North-east loop",
    alt: "Painted winter map of Richmond Hill: David Dunlap Observatory dome, Yonge Street blocks, industrial lots and the 404",
    labels: [
      { text: "Yonge Street", x: 42, y: 20, kind: "road" },
      { text: "Hwy 404", x: 87, y: 74, kind: "road" },
    ],
    hotspots: [
      { service: "commercial", building: "Yonge St offices", x: 28, y: 44, note: "Medical and office lots cleared before the 8 a.m. appointments." },
      { service: "seasonal", building: "Dunlap Observatory", x: 62, y: 56, note: "Long heritage approach road, one price for the whole winter." },
      { service: "sidewalk", building: "Main St shops", x: 52, y: 38, note: "Storefront walks and crosswalk ramps done on foot each pass." },
      { service: "salting", building: "Industrial lots", x: 13, y: 42, note: "Trailer aprons and dock ramps brined before freezing rain sets in." },
    ],
  },
  Markham: {
    slug: "markham",
    region: "York · Hwy 7 campuses",
    alt: "Painted winter map of Markham: civic clock tower, Unionville main street, tech office campuses and a GO train",
    labels: [
      { text: "Hwy 407", x: 84, y: 10, kind: "road" },
    ],
    hotspots: [
      { service: "commercial", building: "Tech campuses", x: 22, y: 50, note: "Lots, docks and walkways cleared around shift changes, logged every visit." },
      { service: "sidewalk", building: "Civic Centre", x: 60, y: 32, note: "Clock-tower plaza, ramps and council entrance cleared by hand." },
      { service: "residential", building: "Unionville homes", x: 54, y: 82, note: "Heritage lanes too narrow for a plow — blower crews only." },
      { service: "salting", building: "GO station lot", x: 88, y: 54, note: "Kiss-and-ride lanes and platform stairs pre-treated before first train." },
    ],
  },
  Scarborough: {
    slug: "scarborough",
    region: "Toronto east",
    alt: "Painted winter map of Scarborough: the Bluffs under snow, town centre tower, hospital campus, Pan Am pool and a GO sign",
    labels: [
      { text: "Scarborough Bluffs", x: 13, y: 66, kind: "landmark", icon: Waves },
      { text: "GO Lakeshore East", x: 89, y: 38, kind: "rail", icon: TrainFront },
    ],
    hotspots: [
      { service: "storm", building: "Hospital campus", x: 20, y: 42, note: "ER entrances and ambulance bays on 24/7 watch through the whole storm." },
      { service: "commercial", building: "Town Centre lot", x: 55, y: 46, note: "Mall ring road and bus loops scraped before doors open." },
      { service: "seasonal", building: "Pan Am Centre", x: 79, y: 22, note: "Pool and arena lots on one contract, no per-storm invoices." },
      { service: "residential", building: "Bluffs-side homes", x: 84, y: 74, note: "East-end drives and steps, with the walk salted to the side door." },
    ],
  },
  Ajax: {
    slug: "ajax",
    region: "Durham · East end",
    alt: "Painted winter map of Ajax: Lakeridge Health, downtown clock tower, new subdivisions and the GO station",
    labels: [
      { text: "Lake Ontario", x: 44, y: 12, kind: "lake", icon: Waves },
    ],
    hotspots: [
      { service: "storm", building: "Lakeridge Health", x: 11, y: 28, note: "Ambulance bays and ER walks first on the east run, every storm." },
      { service: "sidewalk", building: "Downtown Ajax", x: 61, y: 36, note: "Harwood storefront walks, civic ramps and the library entrance." },
      { service: "residential", building: "New subdivisions", x: 78, y: 20, note: "Whole crescents of drives cleared in one pass before school buses run." },
      { service: "commercial", building: "Ajax GO lot", x: 88, y: 48, note: "Station parking and platform walks cleared before the first train east." },
    ],
  },
};

/**
 * Landmark chips on the main coverage map open the plate of the city they sit in.
 * Keyed by the exact chip label in `MAP_LABELS`.
 */
const LANDMARK_PLATE: Record<string, string> = {
  "Pearson YYZ": "Mississauga",
  "Square One": "Mississauga",
  "CN Tower · Downtown": "Toronto",
  "York University": "North York",
  "Hospital Row": "Toronto",
  "Bridle Path": "North York",
  "High Park": "Etobicoke",
  "Scarborough Bluffs": "Scarborough",
  "GO Lakeshore": "Toronto",
  "Lake Ontario": "Toronto",
  "our plows run all night": "Brampton",
};

/** The city whose plate a clicked map label should open. */
export function plateCityFor(name: string | undefined | null): string | null {
  if (!name) return null;
  if (CITY_MAPS[name]) return name;
  const parent = LANDMARK_PLATE[name];
  return parent && CITY_MAPS[parent] ? parent : null;
}

export function cityMapFor(city: string | undefined | null): CityMap | null {
  const key = plateCityFor(city);
  return key ? CITY_MAPS[key] : null;
}

export function cityPlateSrc(map: CityMap): string {
  return `/images/cities/${map.slug}.webp`;
}

/** Small (840px) render of the same plate, used as an instant placeholder. */
export function cityCardSrc(map: CityMap): string {
  return `/images/cities/${map.slug}-card.webp`;
}
