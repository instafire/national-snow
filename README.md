# National Snow Removal

A Toronto and Greater Toronto Area snow removal website with a public quote form, a customer portal and an office console. One Bun server runs the Hono API and serves the built React app. SQLite holds operational data and private visit photos.

## Run locally

Install Bun and Node.js. From the project root, run

```sh
bun install --frozen-lockfile
bun run dev
```

Open [the homepage](http://127.0.0.1:56550/) or [sign in](http://127.0.0.1:56550/login). The dev command starts Vite and a private API listener together. Use `bun run preview` to build and serve the bundled site with development data. Stop the server with Ctrl+C.

A new development database contains sample records. Keep it on your own computer and use sample customer information only.

| Local role | Email | Local password | Destination |
| --- | --- | --- | --- |
| Office | admin@nationalsnowremoval.ca | `snow-admin-2026` | [/admin](http://127.0.0.1:56550/admin) |
| Customer | demo@example.com | `demo1234` | [/dashboard](http://127.0.0.1:56550/dashboard) |

Use separate browser profiles or a private window to try both roles at once. A single browser profile shares its login across tabs. For a fresh demo, start with a new, unused development database path.

## Homepage map and videos

The homepage opens on the original illustrated GTA coverage map. Scrolling moves the map from Oakville to Ajax. The arrows on each property card let you visit the six stops in either direction. The gold line illustrates a route through the drawing. It does not show vehicle locations. The Brampton Yard Home button opens the account panel.

Select a city name to open its full-screen map. Swipe, drag, scroll or use the arrows to explore. Select a service marker for details and a quote. Close the map or press Escape to return to the same spot on the GTA map.

Select **Watch our crew** to jump to the snowblower and plow videos. Use the two labelled buttons to switch between them. The fleet, dispatch, visit and driveway clips follow as you scroll. Muted clips play only while visible. The floating bar keeps the quote form and playback control within reach. Pause stops both the footage and snowfall. Visitors who prefer reduced motion start with still posters.

### Credential logos

The four files in `public/images/brand/cert-*` are local copies of issuer artwork. Use these sources for updates instead of extracting the old composite JPEG.

| Organization | Original asset | Link on the site |
| --- | --- | --- |
| BBB | [Accredited Business seal](https://m.bbb.org/brand/seals/Accredited_Business_Seal_NoRating_RGB.svg) | [National Snow Removal Inc. profile and rating](https://www.bbb.org/ca/on/brampton/profile/snow-removal-services/national-snow-removal-inc-0107-1372618) |
| Landscape Ontario | [Association wordmark](https://landscapeontario.com/wp-content/uploads/2025/10/LO-Logo.svg) | [Landscape Ontario](https://landscapeontario.com/) |
| SIMA | [Black wordmark](https://www.sima.org/hubfs/SIMA%20Logos/SIMA_black_logo_small.png) | [Snow & Ice Management Association](https://www.sima.org/) |
| WSIB | [Shield and wordmark](https://www.wsib.ca/themes/custom/de_theme/logo.svg) | [WSIB Ontario](https://www.wsib.ca/en) |

The association and insurance links open the organizations’ homepages. The company’s membership and coverage details come from its supplied materials. Keep the labels in `src/lib/company.ts` current and retain the [WSIB trademark notice](https://www.wsib.ca/en/terms-use) in the footer.

## Working a storm

1. **Quotes inbox.** Search by name, service, phone or location. Record a CAD price and private office notes. Contact the lead and update the stage. Saving the price alone does not email the lead. Signed-in quote requests appear on that account. Guest quotes stay separate until the office sets up a customer.
2. **Customers.** Convert a new lead or add a phone customer. Confirm the recipient before sharing the single-use setup link privately. It expires in seven days. For existing accounts, open the correct customer and check the service address before adding a property. Property notes stay in the office.
3. **Contracts.** Set the plan, price, seasonal dates, snowfall trigger and response time for each property. Only one agreement may cover a given day at a property. An end date includes that entire Toronto day. Start a renewal after the previous end date or save it as pending. The customer sees current coverage first, followed by the nearest upcoming agreement when the current term ends.
4. **Dispatch & jobs.** Schedule an individual visit or assign a crew to an incoming service request. To schedule a storm run, enter the city, measured snow depth, crew and time, then review the selected sites. The server rechecks contract dates, status, snowfall trigger and conflicting work before creating the batch. All selected stops receive the same scheduled time. Filter by crew and day to export a CSV for the dispatcher. Keep this file private. The dispatcher decides route order and driving directions.
5. **Close out.** Mark work en route and cleared. Attach the completion photo and a customer-facing visit note if available. Uploaded photos are re-encoded and delivered only to the office or the property's account while the visit is cleared. Check the client view using a sample account before entering real records.
6. **Alerts.** Send a portal update to customers with a matching property or watched city, or publish to all customers. A region-wide update can also go to email subscribers when mail is configured and the office opts in for that message. The Subscribers tab shows the list and delivery queue. Unsubscribing removes pending subscriber mail.

Schedules use Toronto local time. The server stores each instant in UTC and rejects ambiguous or skipped clock times during daylight-saving changes. Contract start and end dates are calendar dates. The office controls the job status the customer sees. Live vehicle GPS, payment collection, automated routing and contract signing are outside this app.

## Deploying the site

Keep development and production settings separate. The [environment example](.env.example) describes the server settings. Configure production secrets through the host and keep them out of source control. Avoid pointing a dev server at production data or SMTP.

1. **Confirm public details.** Check the service area, phone and address, response targets, insurance and certification claims, testimonials, photo usage and privacy wording with the business. The year 2012 was inferred from the existing 14-year figure in 2026. Verify the appropriate Open-Meteo data plan for the deployed site.
2. **Prepare storage.** Use one application process with a persistent, writable local disk. Keep the database outside `dist` and `public`. The default paths are `data/development.db` for local work and `data/national-snow.db` for production. Set `NATIONAL_SNOW_DB_PATH` if the persistent volume lives elsewhere.
3. **Protect records.** Back up any existing database before starting this version. Use a SQLite-aware backup or stop the service and preserve the database and its WAL files together. Keep backups private and test a restore. Startup adds missing fields and tables. Review existing appointments for the correct Toronto time and verify any legacy external photo URLs before opening access. A database containing demo logins needs review before migration.
4. **Create the owner login.** Set `ADMIN_EMAIL` to a mailbox the owner controls and `ADMIN_PASSWORD` to a unique secret of at least 16 characters. Production creates only the administrator on an empty database. Once the account exists, changing the environment secret does not reset its password. Remove the bootstrap secret from the running configuration once setup is complete.
5. **Configure the public origin.** Set `PUBLIC_URL` to the exact HTTPS origin the browser uses. Redirect other hostnames to that origin. Use HTTPS at the reverse proxy and forward the original host. Production sessions require secure cookies. Protect the backend from direct internet access. The application rate limiter uses the immediate connection address, so apply per-client limits at your proxy if it combines client traffic.
6. **Start and verify.** Install with the lockfile and run `bun run prod` from the repository root. This builds `dist` and starts the server in production mode. For prebuilt releases, run `bun server.ts` with `NODE_ENV=production`. The default production port is 57731. Override `PORT` and `HOST` if needed. Check `/api/health`, then verify sign-in, a quote, a photo and a password reset on the target host.

### Pricing and mail

The office enters actual quotes in CAD. Public estimate ranges stay hidden unless `ENABLE_ESTIMATES=true`. Review `estimateSeasonCents` in `src/server/api.ts` before opting in. The existing formula is provisional.

Email is optional. Supply `SMTP_URL`, a verified `MAIL_FROM` and an HTTPS `PUBLIC_URL`. URL-encode credentials inside the SMTP connection string. Set `OFFICE_EMAIL` to receive new lead and service-request notices. It defaults to the public contact mailbox. Test with controlled addresses before sending subscriber updates.

Customer password resets expire after one hour. Without mail, the office can privately share pending customer links from Overview after verifying identity. Setup links for accounts created by the office are always handed over manually. With mail enabled, resets are sent immediately. Office and subscriber messages use the SQLite queue, with up to four delivery attempts ten minutes apart. Review the delivery status and provider logs for failures. Keep reset URLs, database contents and photo records out of logs and support screenshots.

## Verification

| Command | Coverage |
| --- | --- |
| `bun test` | Bootstrap, account separation, personal data, quote conversion, contracts, dispatch, photos, alerts, account recovery, local dates and forecast calculations |
| `bunx tsc --noEmit` | Strict TypeScript checks |
| `bun run build` | Bundled client and static media |
| `bun run qa` | Loopback SMTP test, production build and browser flows with separate owner and customer sessions |

Browser QA requires Node and installed Google Chrome. Set `BROWSER_CHANNEL=msedge` to use an installed Edge browser instead. The test starts its own loopback server with an in-memory database and external email disabled. It checks mobile navigation, video playback, the Toronto map, keyboard focus, quoting, customer setup, contracts, service requests, photo closeout, reduced motion and layout widths from 320 to 1920 pixels. The test exercises all six clips. The extended run checks all thirteen cities, account setup, multi-property editing, alert targeting, subscriber exports, cross-tab sign-out, password recovery and automated accessibility checks with axe-core. Use a manual keyboard and screen reader review as well. Screenshots stay in the ignored `.qa/*.jpg` paths.

## Code guide

- `src/pages/home.tsx` and `home.css` contain the public layout, snowfall, service section, interactive coverage map, scroll-driven videos and contact links. Public media lives under `public/images` and `public/videos`. Keep the six video filenames paired with their JPG posters.
- `src/components/city-map.tsx`, `map-portal.tsx`, `quote-dialog.tsx` and `conditions-banner.tsx` connect the public interactions to the API. `src/lib/city-maps.ts` and `map-places.ts` define service locations and nearby forecast stations.
- `src/lib/brand.ts` and `company.ts` hold business details. Keep the social metadata, structured business data and FAQ in `index.html` aligned with the public page.
- `src/pages/admin.tsx`, `src/components/office.tsx` and `storm-run.tsx` power the owner workflows. `dashboard.tsx`, `auth.tsx` and `info.tsx` cover customers, account access, privacy and unsubscribe.
- `server.ts` serves the API and frontend. `tools/dev.ts` starts Vite for local editing. `src/server` contains request validation, access checks, contract rules, weather fetching, email and database migrations. Shared workflow values and time conversion live in `src/lib/statuses.ts` and `dates.ts`.

Update this guide and the corresponding tests when changing business rules, configuration or workflows.
