/**
 * Brand palette — the single source of truth for National Snow's colours.
 *
 * These values used to be re-declared as local `const ICE = ...` at the top of nine
 * different files, and they had drifted: the marketing pages used `#2f78d4` / `#0d1726`
 * while the auth and dashboard pages used `#2e7ce6` / `#0b1a2c`, so signing in visibly
 * shifted the blue. The portal also sat on `#f4f1ea` where the marketing page uses
 * `#f4efe4`. Import from here instead of re-declaring.
 *
 * Kept as plain hex strings rather than Tailwind theme tokens because the design leans on
 * inline `style={{ background }}` for gradients, glass tints and per-element alpha, which
 * arbitrary Tailwind classes cannot express as cleanly.
 */

/** Primary brand blue. Buttons, links, active states, plow-route accents. */
export const ICE = "#2f78d4";
/** Deep blue used for body copy on paper and for dark card fills. */
export const INK = "#1a2740";
/** Near-black navy. Page-dark sections, headers, footers. */
export const NAVY = "#0d1726";
/** Warm off-white page background. */
export const PAPER = "#f4efe4";
/** Slightly lighter warm surface for insets and cards on paper. */
export const CREAM = "#fdfaf3";
/** Amber highlight — CTAs on photography, the "yard" marker, hand-drawn accents. */
export const TUNGSTEN = "#d4a04a";
/** Darker tungsten that clears WCAG AA as text on light backgrounds. */
export const TUNGSTEN_DEEP = "#a4761f";
/** Pale ice used for hairlines and quiet fills on dark sections. */
export const FROST = "#bfe0ff";

/** Semantic colours shared by both the marketing site and the portal. */
export const SUCCESS = "#1b7a3d";
export const WARNING = "#a4761f";
export const DANGER = "#b3261e";
export const MUTED = "#6b6255";

export const BRAND = {
  ICE,
  INK,
  NAVY,
  PAPER,
  CREAM,
  TUNGSTEN,
  TUNGSTEN_DEEP,
  FROST,
  SUCCESS,
  WARNING,
  DANGER,
  MUTED,
} as const;

/** Public contact details, so no page has to hardcode them. */
export const CONTACT = {
  phone: "1 (888) 707-8484",
  /** `tel:` target — digits only, with country code. */
  phoneHref: "tel:+18887078484",
  email: "info@nationalsnowremoval.ca",
  emailHref: "mailto:info@nationalsnowremoval.ca",
  yard: "30 Intermodal Dr, Unit 8",
  city: "Brampton",
  region: "ON",
  country: "CA",
  site: "https://nationalsnowremoval.ca",
} as const;
