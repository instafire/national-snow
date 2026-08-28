/**
 * Which city a clicked map place belongs to — the single source of truth.
 *
 * This used to be two tables that drifted apart: `LANDMARK_PLATE` in `city-maps.ts` decided
 * which painted city plate the scene opens, and `LANDMARK_CITY` in `server/api.ts` decided the
 * forecast, the city label the panel prints, the `city_watches` row a "Watch this city" click
 * writes, and the city prefilled into the quote dialog. They disagreed on two keys, so clicking
 * "Bridle Path" opened the North York plate while showing Toronto's weather and subscribing you
 * to Toronto, and the "our plows run all night" note opened Brampton while doing the same.
 * Both halves now read from here, so a mapping can only be wrong in one place.
 *
 * Two different questions live below and they must stay separate:
 *
 *   PLACE_CITY      — which city is this place in? Answers the plate, the label, the watch and
 *                     the quote prefill. A city chip is not listed; it is already its own city.
 *   FORECAST_STATION — whose weather do we show for that city? Only differs for the two cities
 *                     we sell in that have no station in `COVERAGE_CITIES`, and the panel says
 *                     which city the reading is from, so the borrow is disclosed rather than
 *                     hidden. Collapsing this back into PLACE_CITY is what caused the drift.
 */

/**
 * Landmark / rail / lake / yard / note chip label -> the city it sits in.
 * Keyed by the exact `text` in `MAP_LABELS` (`src/pages/home.tsx`), so renaming a chip means
 * renaming it here. Anything not listed falls through as its own name.
 *
 * The last five are not currently on the map — they were dropped when the artwork was swapped
 * because they had nowhere legal to sit (see the README's "Map framing and artwork swaps").
 * Their copy is still in `PLACE_COPY`, so the entries are kept as a matched pair rather than
 * half-deleted; putting a label back only needs the coordinate.
 */
export const PLACE_CITY: Record<string, string> = {
  "CN Tower · Downtown": "Toronto",
  "Bridle Path": "North York",
  "High Park": "Etobicoke",
  "GO Lakeshore": "Toronto",
  "Lake Ontario": "Toronto",
  "our plows run all night": "Brampton",

  // Not on the current artwork; retained so a returning label keeps its city and copy.
  "Pearson YYZ": "Mississauga",
  "Square One": "Mississauga",
  "York University": "North York",
  "Hospital Row": "Toronto",
  "Scarborough Bluffs": "Scarborough",
};

/**
 * City -> the neighbouring city whose weather station it borrows.
 *
 * Caledon and Woodbridge have their own painted plates and their own routes, but no entry in
 * `COVERAGE_CITIES` (`server/weather.ts`), so there is no forecast to look up. They borrow the
 * nearest yard's reading: Caledon crews stage out of Brampton, Woodbridge is on the Vaughan
 * loop. This is the *only* legitimate reason for the displayed city and the forecast city to
 * differ — if you find yourself adding a landmark here, it belongs in `PLACE_CITY`.
 */
export const FORECAST_STATION: Record<string, string> = {
  Caledon: "Brampton",
  Woodbridge: "Vaughan",
};

/** The city a clicked place belongs to. City chips resolve to themselves. */
export function cityForPlace(name: string): string {
  return PLACE_CITY[name] || name;
}

/** The city whose forecast to show for a given city — itself, unless it has no station. */
export function forecastCityFor(city: string): string {
  return FORECAST_STATION[city] || city;
}
