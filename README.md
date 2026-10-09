This file provides guidance when working with code in this repository. The README.md should ALWAYS serve as an accurate, comprehensive piece of documentation for this project. It should describe the broader goals and purpose of this repository along with the technical implementation details. If any aspect of the project changes, the README.md should be updated to reflect that.

# National Snow — Project Notes

A snow-removal marketing site styled as a direct homage to zero.university's design language: photoreal desk-scene hero with serif + script typography, floating pill nav, scroll-driven horizontal aerial service map, painterly feature sections, a "...zero surprises" pricing moment, and a dark blueprint footer with a page-curl corner.

## Key files
- `src/pages/home.tsx` — the public marketing page (all sections + scroll animations via `motion/react`)
- `src/pages/dashboard.tsx`, `src/pages/admin.tsx`, `src/pages/auth.tsx` — the signed-in half of
  the site: customer portal, office console, and the four auth screens. See
  "The application half" below.
- `src/server/api.ts`, `src/server/db.ts` — Hono API routes and the SQLite schema
- `src/styles.css` — fonts, snowfall keyframes, paper/blueprint textures, glass surfaces
- `public/images/`, `public/videos/` — everything the site actually serves
- `media-archive/` — assets that were superseded (old hero videos, replaced stills, unused
  format variants). Kept on disk but outside `public/`, so they are not shipped: moving
  them out cut `dist/` from 67.7 MB to 25.6 MB. `powershell -File tools/audit-media.ps1`
  re-reports which files under `public/` no runtime code references (it understands the
  dynamically built `/images/cities/${slug}.webp` paths); run it with `NS_ARCHIVE=1` to move
  the unreferenced ones. To restore a file, move it back into the matching `public/` folder.
- `public/images/` — live stills and posters. City plates live in `public/images/cities/`. Painted feature backdrops (`paint-dawn.webp`, `paint-field.webp`) were replaced by video and sit in `media-archive/`.

## Fonts (Google, via index.html)
- Display serif: Playfair Display - Script accent: Pinyon Script - Handwritten annotations: Caveat - Mono labels: Space Mono - Body: Inter

## Scroll architecture
- Hero: pinned 280vh scene that sits *after* the coverage map. Two scroll-driven video
  scenes cross-fade, each its own full 10s take: scene A (`/videos/hero-worker.mp4`, worker
  with a snowblower, plow truck behind) carries the main headline, scene B
  (`/videos/hero-truck.mp4`, branded plow truck pulling back over the neighbourhood to the
  skyline) carries "Plow. Shovel. Salt." Each player is played/paused from the scroll
  progress and pauses entirely under `prefers-reduced-motion`. Regenerate every clip and
  poster with `powershell -File tools/build-site-videos.ps1` (sources live in `vids/`;
  strips audio, faststart). `NS_CLIP=storm-dispatch` rebuilds one file. Both hero scenes
  carry a dark gradient scrim — the footage is bright snow and the white headlines drop
  below AA without it.
- Stats band: the box under the counters plays `/videos/yard-fleet.mp4` (crews checking
  the fleet at the yard) via `InViewVideo`. It renders in a 768px box so it ships at
  720p, and an `IntersectionObserver` starts it only once it is 25% on screen — it sits
  mid-page, so autoplaying on load would cost bandwidth for a box many visitors never
  reach. Under `prefers-reduced-motion` it stays on its poster frame.
- Services: `WordReveal` (per-word opacity) heading over a paper-grid section.
- Coverage map: pinned 480vh section; a 2200px-wide illustrated map pans horizontally with scroll; 6 service cards (plazas, homes, offices, schools, estates, hospitals — ordered west to east to match the pan) are pinned to map positions and slide up in sequence. Neither the 480vh nor the wrapper's 122vh is a matter of taste — both are derived from the artwork's aspect ratio and the framing, and every label coordinate is solved against them. Read "Map framing and artwork swaps" below before changing either.
- Features (`#why-us`): three full-bleed `VideoFeature` panels, each with its own 10s loop:
  `StormFeature` (`/videos/storm-dispatch.mp4`, plow on a residential street, luma ~93/255),
  GPS/proof (`/videos/visit-proof.mp4`, technician photographing the visit; source is
  letterboxed 1920×864 so the build crops the bars), and pets/plants
  (`/videos/pet-driveway.mp4`, retriever on a just-cleared walk). Each carries a diagonal
  scrim so the light copy stays above AA; the floating cards stay opaque because their
  dense 10–11px rows cannot hold contrast over moving footage. `InViewVideo` plays them
  only while on screen. The section opens straight onto the first panel — it used to be
  introduced by a "Why choose National Snow Removal?" kicker over five white pills, removed
  2026-08-28; see "Why-us pills moved into the reviews grid" below.
- `InViewVideo` is the shared player (stats band + the three feature panels): muted,
  looping, `preload="metadata"`, started by an `IntersectionObserver` at 25% visibility and
  paused when it leaves, and never started under `prefers-reduced-motion`.
- Footer: email capture pill, page-curl spring in the top-right corner.

Copy is original (the client's Figma file is private); section copy lives inline in `home.tsx` under clearly named section components for easy swap-in.

---

# Documentation

This is a **Zo Site** - a web application running on a user's Zo computer that combines:
- **Backend**: Bun + Hono server with API routes
- **Frontend**: React + Vite with client-side routing, shadcn/ui components, and Tailwind CSS 4
- **Single Process**: Vite runs in middleware mode (no separate dev server)

## Architecture

### File Structure

```
.
├── server.ts              # Main server (Hono + Vite middleware); mounts app.route("/api", api)
├── index.tsx              # Zo entrypoint — one line: export { default } from "./server"
├── index.html             # HTML entry point for React (browser entry is /src/main.tsx)
├── vite.config.ts         # Vite configuration
├── package.json           # Dependencies and scripts
├── zosite.json            # Zo deployment config (ports, env vars)
├── data/                  # SQLite database file (created on first boot, gitignored)
├── public/                # Static assets — everything the site actually serves
│   ├── favicon.svg
│   ├── robots.txt         # Disallows the portal, admin, /_design and /api/
│   ├── sitemap.xml        # The public page only
│   ├── images/            # Stills, posters, og-cover.jpg; city plates in images/cities/
│   │                      #   and the logo + credential marks in images/brand/
│   └── videos/            # The six site clips (see "Scroll architecture")
├── backend-lib/
│   └── zo-api.ts          # Helper for calling Zo API
├── tools/                 # Asset pipelines: PowerShell for video/city plates, Python for the
│                          #   brand marks (extract-brand-marks, analyze-brand-source)
├── media-archive/         # Superseded assets and raw brand sources, deliberately outside public/
└── src/
    ├── main.tsx           # React entry point
    ├── App.tsx            # Router setup (9 routes — see "The application half")
    ├── styles.css         # Global styles
    ├── server/            # api.ts (routes), db.ts (schema + seed), weather.ts (Open-Meteo)
    ├── lib/               # api, brand, city-maps, company, dates, head, site-data,
    │                      #   statuses, utils, zo-theme
    ├── components/        # city-map, conditions-banner, map-portal, quote-dialog, states,
    │                      #   subscribe-pill, theme-provider, kit/, ui/ (shadcn)
    └── pages/             # home, dashboard, admin, auth, not-found, _design
```

### Development vs Production

**Development Mode** (`bun run dev`):
- Single Bun process running `server.ts`
- Vite in middleware mode transforms files on-the-fly
- API routes: `/api/*` handled by Hono
- React app: served via Vite transforms (HMR disabled, use `bun --hot` for server restart)
- Client-side routing: any non-API, non-file route falls back to `index.html`
- **Environment**: Site runs at an internal authenticated URL accessible only to you (private site on your Zo computer)

**Production Mode** (`bun run prod`):
- Builds React app to `dist/` using Vite
- Bun serves static files from `dist/` via `hono/bun` serveStatic
- API routes still handled by Hono
- SPA fallback: all non-API routes serve `dist/index.html`
- **Environment**: Site is published and accessible to anyone on the internet at a public URL

NEVER use the scripts `bun run dev` or `bun run prod`. The Zo system handles running the site in the correct mode based on context. All process management of the server is handled by Zo. Never restart or stop the server manually.

## Viewing, Verification, and Debugging (agent-browser)

The `agent-browser` CLI tool lets you preview, navigate, and debug the site running at `http://localhost:$PORT` (PORT is set by Zo). Use it to verify UI changes, debug routing, or capture screenshots.

Core workflow:
1. Navigate to the site:
   ```bash
   agent-browser open http://localhost:$PORT
   ```
2. Snapshot the page to get interactive element refs:
   ```bash
   agent-browser snapshot -i
   ```
3. Interact with elements:
   ```bash
   agent-browser click @e1
   agent-browser fill @e2 "text"
   agent-browser hover @e3
   agent-browser get text @e1
   ```
4. Re-snapshot after page changes to get updated refs.

Taking screenshots:
```bash
agent-browser screenshot
agent-browser screenshot --full-page
agent-browser screenshot --filename debug.png
```

For the full list of commands and options, run:
```bash
agent-browser --help
```

Note: Do not tell the user to visit localhost; they already have access via the Zo preview iframe.

## Key Technologies

### ⚠️ IMPORTANT: This is BUN + HONO (NOT Node.js + Express)

This application uses:
- **Bun** as the runtime (NOT Node.js)
- **Hono** as the web framework (NOT Express)

Do not use Express patterns. Use Hono equivalents. For file system operations, see the section below.

### Bun Runtime
- JavaScript runtime (NOT Node.js or Deno)
- Use `bun add <package>` to install dependencies
- Built-in TypeScript support
- Built-in SQLite via `import { Database } from "bun:sqlite"`
- Process spawning: `Bun.spawn()` for running commands

### File System Operations

Bun has native APIs for file I/O but uses Node.js APIs for directory operations. Use the correct API for each operation:

| Operation | API | Example |
|-----------|-----|---------|
| Read file | `Bun.file()` | `await Bun.file("data.json").text()` |
| Write file | `Bun.write()` | `await Bun.write("out.txt", content)` |
| File exists | `Bun.file().exists()` | `await Bun.file("x.txt").exists()` |
| Read directory | `node:fs/promises` | `await readdir("./posts")` |
| Create directory | `node:fs/promises` | `await mkdir("dir", { recursive: true })` |
| Glob files | `Bun Glob` | `new Glob("**/*.md").scan(".")` |

**⚠️ Common Mistakes to Avoid:**

```ts
// ❌ WRONG - These do NOT exist:
Bun.readdir()        // No such API
Bun.readdirSync()    // No such API
Bun.mkdir()          // No such API
fs.readFileSync()    // Works but slower than Bun.file()

// ✅ CORRECT patterns:
import { readdir, mkdir } from "node:fs/promises";

// Reading a file
const content = await Bun.file("config.json").json();

// Writing a file
await Bun.write("output.txt", "Hello");

// Listing directory contents
const files = await readdir("./posts");

// Creating a directory
await mkdir("./uploads", { recursive: true });

// Finding files by pattern
import { Glob } from "bun";
const glob = new Glob("**/*.md");
for await (const file of glob.scan("./posts")) {
  console.log(file);
}
```

### Hono Framework
- Lightweight web framework designed for Bun
- Documentation: https://honojs.dev/llms-small.txt
- Import from `hono` for core, `hono/bun` for Bun-specific features like `serveStatic`

**Serving Static Files (Bun-specific):**

```ts
import { serveStatic } from 'hono/bun'

app.use('/static/*', serveStatic({ root: './' }))
app.use('/favicon.ico', serveStatic({ path: './favicon.ico' }))
app.get('*', serveStatic({ path: './static/fallback.txt' }))

// You can reach outside the project root to files in the user's workspace
app.get('/workspace-file', serveStatic({ path: '../some/dir/file.txt' }))
app.get('/absolute-file', serveStatic({ path: '/home/user/file.txt' }))

// Custom MIME types
app.get('/media/*', serveStatic({
  mimes: {
    m3u8: 'application/vnd.apple.mpegurl',
    ts: 'video/mp2t',
  },
}))
```

**Hono Routing:**

```ts
// REST API endpoints
app.get('/', (c) => c.json({ items: [] }))
app.post('/', (c) => c.json({ created: true }, 201))
app.get('/:id', (c) => c.json({ id: c.req.param('id') }))

// Middleware
import { basicAuth } from 'hono/basic-auth'
app.use('/admin/*', basicAuth({ username: 'admin', password: 'secret' }))

// Multiple middlewares are processed in order
app.use(logger())
app.use('/posts/*', cors())
app.post('/posts/*', basicAuth())
```

### React + Vite
- React for UI components
- Vite handles bundling and transforms
- Dependencies installed via `bun add` (NOT CDN imports) - all packages bundled by Vite
- React Router for client-side routing
- **Styling**: Tailwind CSS 4 configured with `@tailwindcss/vite` plugin
- **UI Components**: shadcn/ui on **Base UI** primitives (`@base-ui/react`, the `base-nova` style) already set up and configured - components can be added via `bunx shadcn@latest add <component-name>`. Base UI uses a `render` prop for composition, NOT Radix's `asChild` (e.g. `<DropdownMenuTrigger render={<Button variant="outline" />} />`); a trigger given a non-`<button>` element via `render` also needs `nativeButton={false}`. In Tailwind selectors prefer the `data-open:`/`data-closed:`/`data-checked:` variants (they match both Base UI and Radix state attributes) over `data-[state=...]`.
- **Icons**: Lucide React icons included and ready to use
- **React Compiler enabled** (via `babel-plugin-react-compiler` in `vite.config.ts`): components are auto-memoized, so do NOT add `useMemo`/`useCallback`/`React.memo` for performance. Follow the Rules of React strictly — no setState during render, no ref reads/writes during render, no `Date.now()`/`Math.random()` in render (derive them in event handlers or effects) — or the compiler skips the component.

## UI Quality

Rules for building interfaces that feel polished:

- **No state-driven layout shift.** When a hover/active/selected state changes an element's size (bold text, revealed actions), reserve the largest variant's space so neighbors don't reflow: keep revealed affordances mounted and toggle `opacity` (with `pointer-events-none`), and for text that bolds when active, stack an invisible bold copy in the same grid cell to hold the width.
- **Never nest `fixed`/`absolute` overlays inside blurred or transformed chrome.** An ancestor with `backdrop-filter`, `filter`, `transform`, or `contain: paint` becomes the containing block for `fixed`/`absolute` descendants, clamping drawers/menus to that ancestor's box. Render overlays as a sibling of the blurred/transformed element.
- **Don't hand-add `cursor-pointer`.** A base rule in `src/styles.css` gives every enabled interactive element the pointer cursor app-wide. A component needing a different cursor still wins with a `cursor-*` utility.
- **Semantic theme tokens only.** Use `bg-background`, `text-foreground`, `text-muted-foreground`, `border`, `bg-card`, etc. — never hard-coded colors like `text-zinc-500`. The palette lives in `src/theme.json` (source of truth) which generates the CSS variables in `src/styles.css`.
- **Keep the browser console clean** — zero errors AND zero warnings (hydration mismatches, React key warnings, failed fetches). Treat a warning as a bug. Verify with agent-browser after substantive UI changes.
- **Modern text wrapping**: `text-balance` on headings, `text-pretty` on body copy, and respect `prefers-reduced-motion` when adding animation.

## Site Kit (`src/components/kit/`)

Opinionated, reusable components layered on the `ui/` primitives. **See them all rendered live at `/_design`** — keep that page updated when you add or change a kit component. Prefer composing with these over hand-rolling one-offs:

- `Tooltip` — wrap any element to label it: `<Tooltip label="Copy"><Button …/></Tooltip>`. Never use the native `title` attribute.
- `Menu` / `MenuItem` / `MenuSection` / `MenuSeparator` / `MenuButton` / `ContextMenuTrigger` — popup + right-click menus with full keyboard support (react-aria-components). Items take `icon` (Lucide), `shortcut`, `selected`, and `variant="destructive"`. IMPORTANT: the click-menu trigger must be `<MenuTrigger><MenuButton>…</MenuButton><Menu>…</Menu></MenuTrigger>` — react-aria only wires open/close onto its own button, so the plain `ui/button` will not open the menu.
- `List` / `ListItem` / `ListSection` — keyboard-navigable interactive lists (arrows, type-ahead, Home/End). NOT for static nav links — use plain `<a>`/`<ul>` for navigation; a listbox is the wrong semantics there.
- `SegmentedControl` — the mode-switcher pill, always one selected, arrow-key navigable.
- `EmptyState` — the standard "nothing here yet" placeholder (icon chip, title, description, optional action). Use it for every empty list/panel.
- `Spinner` — font-drawn Braille loading glyph, colored by `currentColor`; drops into buttons and status text.
- `KeyHint` — keyboard shortcuts as key chips, e.g. `<KeyHint display="⌘K" />`.
- `ArrowLink` / `ProseLink` — standalone directional links (arrow nudges on hover) vs. links inside running text.
- `ThemedSurface` — re-theme a subtree by overriding semantic tokens (`{ background: …, foreground: … }`); children keep using `bg-background` etc.
- `Favicon` — third-party brand marks by domain with a globe fallback.

The kit is also published as the `@zo` shadcn registry (wired into this
project's `components.json`). Re-fetch a component after upstream fixes with
`bunx shadcn@latest add @zo/<name> --overwrite` (e.g. `@zo/menu`), or refresh
the whole kit with `bunx shadcn@latest add @zo/site-kit --overwrite`. The
catalog lives at https://zo.computer/r/registry.json. `--overwrite` replaces
the local file — if a kit component has been customized in this project, port
the upstream fix by hand instead of overwriting.

## Common Tasks

### Adding API Routes

Add routes in `server.ts` before the Vite middleware:

```ts
app.get("/api/example", async (c) => {
  return c.json({ data: "example" });
});
```

### Adding React Components

Create components in `src/`:

```tsx
// src/components/MyComponent.tsx
import React from "react";

export default function MyComponent() {
  return <div>Hello</div>;
}
```

Add routes in `src/App.tsx`:

```tsx
import MyPage from "./pages/MyPage";

<Routes>
  <Route path="/my-page" element={<MyPage />} />
</Routes>
```

### Calling Zo API from Backend

Use the helper in `backend-lib/zo-api.ts`:

```ts
import { callZo } from "./backend-lib/zo-api";

app.post("/api/ask-zo", async (c) => {
  const { question } = await c.req.json();

  const result = await callZo(question, {
    outputFormat: {
      type: "object",
      properties: { answer: { type: "string" } },
      required: ["answer"]
    }
  });

  return c.json(result);
});
```

### Static Assets

There are two ways to include static assets like images, fonts, or JSON data:

#### Option 1: The `public/` Folder (Recommended for Most Cases)

Place files in the `public/` directory. They're served at the root URL path and work identically in dev and production.

```
public/
├── favicon.svg
├── images/
│   ├── logo.png
│   └── hero.jpg
├── fonts/
│   └── custom.woff2
└── og-image.jpg
```

Reference them with absolute paths:

```tsx
<img src="/images/logo.png" alt="Logo" />
<link rel="icon" href="/favicon.svg" />
```

In production, Vite copies the `public/` folder contents to `dist/` automatically.

**Use `public/` for**: favicons, Open Graph images, downloadable files, fonts, any asset that needs a stable/predictable URL.

#### Option 2: Import in Components (Bundled Assets)

Import assets directly in your React components. Vite handles bundling, optimization, and cache-busting via content hashes.

```tsx
// Images
import heroImage from '@/assets/hero.png';

function Hero() {
  return <img src={heroImage} alt="Hero" />;
}

// JSON data
import config from '@/data/config.json';

function Settings() {
  return <div>App version: {config.version}</div>;
}

// SVG as component (with ?react suffix)
import Logo from '@/assets/logo.svg?react';

function Header() {
  return <Logo className="h-8 w-8" />;
}
```

Place imported assets in `src/assets/` or alongside components:

```
src/
├── assets/
│   ├── hero.png
│   └── logo.svg
├── data/
│   └── config.json
└── components/
    └── Header.tsx
```

**Use imports for**: component-specific images, icons used in JSX, JSON configuration, any asset that benefits from bundling/tree-shaking.

#### Serving Files from the Workspace

For files outside the project (e.g., user's workspace files), create an API route:

```ts
app.get("/myfile", async (c) => {
  const file = Bun.file("/path/to/file");
  return new Response(file);
});
```

### Database

This application is database-agnostic and doesn't include a database by default. For most use cases, SQLite is recommended.

**Using Bun's Built-in SQLite:**

```ts
import { Database } from "bun:sqlite";

// Create/open database
const db = new Database("mydb.sqlite");

// Create table
db.run(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE
  )
`);

// Insert data
const insert = db.prepare("INSERT INTO users (name, email) VALUES (?, ?)");
insert.run("John Doe", "john@example.com");

// Query data
const query = db.query("SELECT * FROM users WHERE name = ?");
const users = query.all("John Doe");

// Close when done
db.close();
```

**In a Hono route:**

```ts
app.get("/api/users", (c) => {
  const db = new Database("mydb.sqlite");
  const users = db.query("SELECT * FROM users").all();
  db.close();
  return c.json({ users });
});

app.post("/api/users", async (c) => {
  const { name, email } = await c.req.json();
  const db = new Database("mydb.sqlite");

  try {
    const insert = db.prepare("INSERT INTO users (name, email) VALUES (?, ?)");
    insert.run(name, email);
    db.close();
    return c.json({ success: true }, 201);
  } catch (error) {
    db.close();
    return c.json({ error: "Failed to create user" }, 400);
  }
});
```

## Scripts

- `bunx tsc --noEmit` - Type check. On installs where `bunx` is not on `PATH`, `bun x tsc
  --noEmit` is the same thing. Note that `noUnusedLocals` is off in `tsconfig.json`, so this
  will **not** flag an unused import — dead imports have to be caught by eye.

## Important Notes

### Server-Side vs Client-Side

- **Server code**: `server.ts`, `backend-lib/` - runs on Bun
- **Client code**: `src/` - runs in browser, bundled by Vite
- Install ALL dependencies via `bun add` (React, etc.) - Vite bundles them

### Environment Variables

- `NODE_ENV=production` switches to production mode
- `ZO_CLIENT_IDENTITY_TOKEN` required for calling Zo API
- `ADMIN_PASSWORD` — required for a first production seed; keep it in the private deployment environment, not in tracked files
- Access server vars via `process.env.VAR_NAME` in server code
- Access client vars prefixed with `VITE_` via `import.meta.env.VITE_VAR_NAME` in React code

### File System Access

The server runs on the user's Zo computer and can:
- Read/write any file on the system
- Execute commands via `Bun.spawn()`
- Access local databases

### Configuration

`zosite.json` defines:
```json
{
  "name": "My Site",
  "local_port": 12345,
  "entrypoint": "bun run dev",
  "publish": {
    "label": "My Site",
    "type": "http",
    "entrypoint": "bun run prod",
    "published_port": 12346,
    "env": {
      "NODE_ENV": "production",
      "ZO_CLIENT_IDENTITY_TOKEN": "none"
    }
  }
}
```

- Top-level `env`: Environment variables for **development mode**
- `publish.env`: Environment variables for **production mode**
- Variables prefixed with `VITE_` are exposed to client-side code via Vite
- `PORT` environment variable is automatically set to match `local_port` (or `published_port` in production)

### ⚠️ IMPORTANT: Do Not Edit `zosite.json` System Fields

**The `zosite.json` file is auto-generated by Zo. Most fields should not be manually edited.**

- `local_port` and `published_port` are assigned by the system when the site is created
- Ports are chosen using a hash-based algorithm to avoid conflicts
- The Zo system manages process lifecycle, tunneling, and URL routing based on these ports
- Editing ports or entrypoints will break the site's preview URL and publish functionality

**Safe to edit:**
- `name` - The display name for the site
- `env` and `publish.env` - Add or modify environment variables as needed

**Never edit:**
- `local_port`, `published_port` - System-assigned ports
- `entrypoint`, `publish.entrypoint` - Managed startup commands
- `label`, `type` - Service configuration

**Private vs Public Access:**
- **Private (default)**: Sites run in dev mode behind authentication. Only you can access them via the preview iframe in Zo. This is the normal development experience.
- **Public (published)**: Publishing creates a shareable URL that anyone on the internet can access without authentication.

To publish your site publicly, use the **Publish button** in the Zo UI or explicitly ask Zo to publish it (e.g., "publish this site", "make it public").

## Deployment

The site exports `{ fetch, port }` from `server.ts` for Zo's deployment system. The same code runs in both dev and production - mode is controlled by `NODE_ENV`.

## Glass popups (2026-08-25)

Every floating panel on the marketing site is frosted glass so the map or artwork
behind it stays visible. Four classes in `src/styles.css` carry the whole system —
change the alpha there, not per component:

| class | alpha | text | used by |
| --- | --- | --- | --- |
| `.glass-dark` | 0.40 | light | city-scene info panel, close button, service bar |
| `.glass-dark-strong` | 0.62 | light | city-plate hotspot labels |
| `.glass-dark-snow` | 0.80 | light | coverage heading panel, coverage location cards, map pin labels |
| `.glass-light` | 0.50 | dark | hero yard chip |
| `.glass-light-strong` | 0.68 | dark | floating nav, map city chips, city-scene nameplate / info panel, service popup, map portal sheet, quote dialog |

Rules that keep this readable:

- **Pick the variant from what is behind the panel, not from the palette.** Over the
  painted city plates a light panel washes out to a mid grey and dark text collapses
  (measured 2.18:1) — dark glass with light text there.
- **Alpha is measured against a specific backdrop, so it does not survive an art swap.**
  `.glass-dark` at 0.40 was measured against the old night coverage map (mean 34% gray).
  The snow map that replaced it is mean 59% gray, standard deviation 24%, with 23.9% of it
  above 82% and patches of pure white, which drops white 10px text on that same panel to
  roughly 2:1. Hence `.glass-dark-snow` at 0.80 for anything floating directly on the map
  artwork. Those figures are a fresh histogram of the artwork currently in the repo, not the
  previous one's carried forward — the map has been swapped twice now and 0.80 happened to
  hold both times. Re-measure rather than assuming.
- **Small text needs `text-neutral-700`** on a light glass panel; `-500`/`-600` fall
  under 4.5:1 once the surface is translucent. Chips that sit on glass need their own
  tint (`bg-[oklch(0.17_0.03_255/0.62)]`), not `bg-white/10`.
- **Form controls stay opaque.** The quote dialog and yard sheet are glass panels, but
  their inputs and option cards keep solid fills so values stay easy to read.
- Verified by sampling composited pixels: for each text node the glyphs are hidden,
  the pixels directly behind them are sampled on a grid, and the worst-case cell is
  scored against the text colour. All surfaces above clear WCAG AA (4.5:1 body,
  3:1 large) at their tightest measured point.

## Map rework (2026-08-12)

- Coverage map uses `public/images/snow-map.jpg`. A previous hand-drawn `gta-map.svg` was
  tried and reverted — do not bring it back; the illustrated raster map is the keeper.
- Real GTA labels are HTML overlay chips (`MAP_LABELS` in `src/pages/home.tsx`)
  rendered inside the panning `motion.div`, positioned in % of the image so they
  pan with the map. Kinds: `city` (light pill), `landmark` (light pill + lucide icon),
  `rail` (GO green), `lake` (blue), `yard` (tungsten, opens the yard sheet) and `note`
  (handwritten, no pill).
- Location pins in `LOCATIONS` anchor to painted features rather than to round numbers;
  see "Map framing and artwork swaps" below for the constraint that sets their x values.

## Map framing and artwork swaps (2026-08-28)

The coverage artwork has been replaced twice (night → daylight → the current cool-blue twilight
panorama) and **re-framed once, on 2026-08-28**. Previous files are kept at
`media-archive/images/snow-map-night-1408x704.jpg` and
`media-archive/images/snow-map-daylight-1935x813.jpg` — that directory is gitignored, so they
exist on the working machine only and will not come down with a clone. Seven things move with
the artwork, and they are the same seven that will need moving next time. **None of the numbers
below is a matter of taste — every one was measured, and all three rounds that went wrong went
wrong by estimating instead.**

**The re-framing, because it explains why the label coordinates look nothing like the artwork.**
The panning wrapper used to be `h-[150vh] top-1/2 -translate-y-1/2`, i.e. 150vh tall centred on a
100vh viewport, which threw away a third of the painting: only image y 16.67–83.33 could ever be
seen. The CN Tower's antenna tip is at image y 0.7%, its sky pod at 2.8% and its main observation
pod at 5.7–7.2%, so the whole recognisable top of the tower — plus the horizon, the distant ridge
and the tops of every condo tower — sat inside the cropped band. The chip labelled "CN Tower ·
Downtown" pointed at a bare stretch of shaft. It is now `h-[122vh] top-[-1.5vh]`:

    top crop    = 1.5/122  =  1.23%   visible from image y 1.23%
    bottom crop = 20.5/122 = 16.80%   visible to   image y 83.20%

The bottom crop is deliberately within a tenth of a percent of the old 16.67%. **Bias the window
upward rather than just making it taller** — the bottom third of this painting holds the depot,
the salt dome, the plow line, the estates and the pack ice, while the top third held sky, so
trading sky for sky costs nothing and a symmetric 122vh window would have cut into all of it.

1. **Dimensions and pan length.** 1408x704 (2.00:1) → 1935x813 (2.38:1) → **2200x945
   (2.328:1)**, produced with
   `convert "$SRC" -resize 2200x -strip -interlace Plane -sampling-factor 4:4:4 -quality 82`.
   The image renders at `h-[122vh] w-auto`, so the aspect ratio and that height together set the
   pan length, which means **the section height is derived, not chosen**: hold the established
   rate of 2.333px of pan per vh and 1116/2.333 gives **480vh**. Measured at 1440x900 the map
   renders 2556px wide for a 1116px pan; at 390x844, 2397px for a 2007px pan. Left at the old
   730vh the map would crawl at 1.53px per vh — half speed, for 250vh, on the section a visitor
   meets first. The arithmetic is in a comment on the `<section>`.
2. **The coordinate system everything else is written in.** `MAP_LABELS` and `LOCATIONS` are
   percentages of the *image*, so all 30 coordinates move when the painting does — or when the
   framing does. A label at image y% now lands at `screenY(vh) = y% × 1.22 − 1.5`; it used to be
   `y% × 1.5 − 25`. Useful scale factors: on desktop 1% of image width is 25.6 screen px and 1%
   of height is 11.0px; on mobile 1% of height is 10.3px. Re-read every coordinate off a
   magnified 1%-grid crop of the new art — the painted features do not land where the old ones
   did.

   **When only the framing changes, solve for screen position, not image position.** Every chip
   was moved with `newY = (1.5 × oldY − 23.5) / 1.22`, the transform that holds a chip at the
   exact screen y it already had. That carried every previously-measured clearance across
   untouched, and the sweep confirmed it in one run. Pin y values were deliberately *not*
   transformed: a pin is attached to a painted building, and the buildings did not move.
3. **The location card sweeps screen y 233–746 of 900, which is wider than where it rests.** This
   is the constraint that broke two rounds of label placement, and it is stated in screen space on
   purpose — the card is positioned against the sticky viewport, not the image, so this is the one
   number the framing does not change. At rest its box is screen y 257–710 on desktop and 240–664
   of 844 on mobile. But it also *translates while it fades*, and it counts as on screen from
   opacity 0.05, so the band it can occupy is wider than the band it sits in. In the current
   framing that screen band is image y 22.4–68.7; under the old one it was 33.9–71.9. Chips are
   ~26px tall, i.e. ±1.2% of image height.

   **The card's entry rise was cut from 180px to 56px, and that is what makes a legal band
   below it exist at all.** At 180px the card was still 112px below its resting place at the
   moment it became visible, so its box swept the entire strip between the resting card and the
   nav, and past the nav at that. Every chip anchored down there was crossed by an almost
   invisible card, and because every `MAP_LABELS` chip is a `<button>`, that card silently ate
   the click as well. It looked cosmetic and was functional.

   A chip has **no fade timing**, so unlike a pin it cannot be retimed or nudged sideways out
   of a collision — it drifts horizontally with the pan and eventually passes through every
   fixed screen x. Vertical separation is the only fix. Do not lean on "the card is only on the
   right half": "Brampton Yard Home" at image x 9 passed desktop and failed mobile, where the
   card is `inset-x-4` and spans the full width.
4. **The nav is the floor, so there are exactly two usable bands.** The floating bottom nav's top
   edge is screen y 824 of 900, and a chip is ±13px, so with item 3 the legal bands are
   **image y below 22.4 above the card and 68.7–72.5 below it** — and chips are 4–8% of image
   width, so two sharing a row need ~7% of x between them. Four labels have been dropped across
   the two swaps for having nowhere legal to go ("Pearson YYZ", "Square One", "Hospital Row",
   "Scarborough Bluffs"); the ones that were moved carry their reason inline next to the
   coordinate.

   **The re-framing shrank the *ground* available above the card, which is the cost of the zoom
   out.** Ground begins at image y ~16, so the above-card band used to be 233px of solid ground
   and is now 162px of sky and ridge plus 71px of ground. Three landmark chips consequently
   annotate from above rather than sitting on their feature: High Park floats above the rink oval
   (y 35–43), and GO Lakeshore above the viaduct (y 27–41), because neither feature has a legal
   row any more. Accept that, or move the card — do not put a chip in the swept band.
5. **Pin anchoring, slice windows, and the west → east order.** `LOCATIONS` must run west →
   east: each entry owns one sixth of the scroll and the visible window is only ~56% of the
   image wide, so a pin whose x sits outside its own slice points at empty air. Computed from
   the current pan and the card's screen x 980–1400, the permissible x window per slice is
   roughly 9–40, 17–48, 24–55, 31–62, 39–70 and 44–77; the sweep, not this table, is the
   authority, and it clears the current six. Pins are `translate(-50%, -118%)`, so they float
   into the ~6% of image height above their own y — keep landmark chips 8% clear of one.
   **The order changed with this painting:** Hospitals moved from 5th to 6th, swapping with
   Private Estates, because here the hospital with the helipad is at x 76 while the mansion run
   is at x 64. Current anchors, in order: Retail Plazas (25,42), Homes & Driveways (35,49),
   Offices & Campuses (43,34), Schools & Daycares (57,61), Private Estates (64,53), Hospitals &
   Clinics (76,48) — each with a comment naming the painted feature it points at, so the next
   swap can hunt for the same building instead of reusing the same number. Hospitals at x 76 is
   the tightest of the six against its slice's upper bound; re-check it first if the card widens.
6. **Pin fade timing vs. the card.** The card is `sm:right-10 max-w-[420px]`, so it owns
   x 980–1400 on a 1440px viewport. Pins pan in from the right, so at the start of its own
   slice every pin was still under the card — and the card is glass, so the label showed
   through sliced down the middle. Measured overlap at slice start on the previous artwork:
   Offices 5px, Schools 24px, Estates 66px, Hospitals 150px. Pins light at `range[0] + 0.09`,
   which buys ~166px of travel first. This is the one lever chips do not have, and it is why
   pins may pass behind the card on mobile by design while chips never may.
7. **Glass alpha and ink, both backdrop-specific.** See the glass table above: re-measured
   against this artwork (mean 59% gray, sd 24%, 23.9% above 82%), 0.80 still clears AA, so
   `.glass-dark-snow` is unchanged — but that was checked, not assumed. The handwritten labels
   are dark ink in a **white casing** (`[text-shadow:…]`, eight 1px offsets plus a soft blur),
   and it must be one `text-shadow`: two `drop-shadow-[…]` classes set the same property and
   Tailwind silently drops one. The handwritten note needed this too and did not have it — it
   was still carrying a single 1px cream drop-shadow tuned for a backdrop that no longer
   exists, and at image x 40 / y 74 it now sits on plowed asphalt, where the halo was the only
   visible part and the note read as an empty outline. **No geometry test can catch that**; see
   the verification note below.

The section background went navy → pale slate (`#b9c2cf`) → `#a3abb8`, tracking the cooler,
darker sky of each successive painting. It is only visible before the image paints, or on a
viewport wider than the artwork's aspect ratio times the wrapper height, where the painting no
longer spans it; a background that does not match the art reads as a broken band in both cases.
**Re-framing tightened that bound from 3.49:1 to 2.84:1**, so a 32:9 display now lands there
where before only a synthetic viewport would.

The artwork feathers into a cream paper margin over its outermost ~20px, with no hard edge
to crop to — the fade is deliberate and is left in place. Do not "fix" it by cropping: it
would cut into feathered painting for under 1% of width and force a re-transform of all 30
coordinates.

**Verification.** The harness is a Playwright pass over 46 desktop and 23 mobile scroll
positions that multiplies effective opacity up the whole ancestor chain, unions only leaf
spans that actually carry text, classifies each label as pin or chip from its inline transform
(`-118%` means pin), and then asserts three things: no chip touches the card or the nav, no
label touches another label, and — the useful one — it prints the tightest chip-to-card
vertical clearance, so a pass can still be read as fragile. That last readout is what caught
"GO Lakeshore" passing with 10px of daylight. After the re-framing the tightest margins are
35px (High Park), 35px (GO Lakeshore) and 53px (Ajax) on desktop, and 24px on mobile.

Three things this section has now taught twice, so they are worth stating plainly. **Assertions
and vision catch different bug classes and both are needed** — the sweep found every geometry
collision and none of the contrast problems, while the screenshots found the illegible note and
would never have found a 5px overlap. On the re-framing round the sweep returned a clean PASS
while a screenshot showed the "Lake Ontario" pill broken onto two lines: its wrapper is
`left: 95%` inside the panning container, so its available width is whatever remains to that
container's right edge — 157px at 3143px wide, 128px at 2556px, which is under the label's
max-content width. Fixed with `whitespace-nowrap`, which the rail and yard chips already had.
And **do not diagnose a rendering bug from a screenshot taken at a fade-ramp boundary**: a pin's
ramp completes at `range[0] + 0.11`, and because `progress` is a spring still catching up after a
scroll jump, sampling exactly there photographs a fully working pin as a 17% ghost. Shoot at
`+0.15` with a 2.2s settle.

## Why-us pills moved into the reviews grid (2026-08-28)

The `Features` section used to open with a "Why choose National Snow Removal?" script kicker over
five white outlined pills. It looked wrong for a structural reason, not a styling one: it was an
unbounded band of `PAPER` wedged between the navy stats band and the storm video, holding a short
kicker and five chips that wrapped 3+2, with no container, no image and no heading weight to
justify the vertical space it took. Nothing about it was fixable by restyling the pills.

The five points now live in `WHY_POINTS` and render as one card at the bottom of the reviews
column, and the pill row is gone entirely. `#why-us` stays on the `Features` section, which now
opens directly on the storm panel — those three panels are the real answer to "why us", so the menu
anchor still lands somewhere that earns it. The section keeps `background: PAPER` as a paint
fallback only; the panels are full-bleed and butt against each other.

The new card **inverts the review cards rather than matching them** — `INK` fill against their
near-white, a mono kicker where a review has an avatar and a name, and no quotation marks — because
it shares a column with two testimonials and must not be read as a third.

**It does not level the two columns off, and that was checked rather than assumed.** Measured at
1440x900 the right column was ~110px shorter than the featured navy quote before; the card adds
~244px, so it now runs ~134px past it. Five points in one column cannot be compressed to 110px,
and both alternatives are worse: dropping `items-start` so the featured quote stretches to match
reopens the gap between its blockquote and its caption that `items-start` was added to close, and
laying the five out in a full-width row underneath rebuilds the pill strip this change removed.
The stagger is the point — a dark block bottom-right against the dark quote top-left is what
balances the grid.

Two wording edits came with the move, both to cut repetition rather than change a claim:
"…services" → "…service", and "Dedicated crews throughout winter" → "…all season", since that and
"24/7 standby throughout winter" ended in the same three words. All five are service promises and
so are the owner's to edit; see the note on `CERTIFICATIONS` for the same rule.

## Logo and credential marks (2026-08-28)

The owner supplied two files, now at `media-archive/brand-source/{Logo,Certification}.jpg` —
gitignored like the rest of media-archive, so **keep your own copy; they cannot be recovered from
a clone**. The six `.webp` files built from them in `public/images/brand/` *are* tracked.

Both arrived as **JPEG with the transparency checkerboard baked in as real pixels**, so there was
no alpha channel to recover and the checkerboard had to be keyed out. `tools/analyze-brand-source.py`
measures the sources and `tools/extract-brand-marks.py` does the extraction; the thresholds in it
are measured, not chosen. The rule is "how far is this pixel from the neutral background band",
taken as the larger of a luminance case and a chroma case, and **both need a deadband rather than
just a start point** — that was the whole first-pass bug. The certification JPEG subsamples
chroma, so every hard checkerboard edge carries 5–12 units of false colour; a chroma ramp starting
at 0 turned that ringing into alpha 0.2 and printed a ghost of the checkerboard into the output.
The real marks sit at chroma 130+, so a knee at 20 costs nothing.

Check the result by assertion, not by eye: each output is trimmed to its own artwork bounds plus a
10px pad, so **any alpha above 0.06 in that pad is leftover background**. That check caught three
things a contact sheet did not — a crop line through the snowflake's right-hand spur, a crop line
through the descender of the "p" in *cspaat*, and a clipped artefact bar hanging above the WSIB
lockup that had to be masked out rather than cropped around, because a crop through a shape just
leaves that shape touching the edge of the file.

Two deliberate departures from the source strip. A 122px grey blob floating left of the SIMA "S"
is compression damage and is dropped. SIMA is re-inked to `INK` because, measured over its own
mask, its kept pixels have mean chroma 0.7 — it is a one-colour knockout, and the other three
credentials are built for white, so without a dark variant SIMA would be the only mark needing its
own background.

**The credential artwork is a degraded reproduction and should be replaced.** "ACCREDITED" in the
BBB mark is smeared past legibility, "landscape ontario" has a blur band through it, and the
source's "ONTARIO" under WSIB is half-drawn (it keys out on its own, being grey-on-grey under both
knees). At the shipped 42px it mostly reads, and at 2x it does not. Official files from each of
the four organisations are the fix; drop them in under the same names and nothing else changes.

Placement, and the reasoning, since "where" was the actual question:

- **Credentials** get their own section between `Pricing` and `QuoteFooter`, not a block appended
  to Pricing — Pricing positions two peeking cards at `top-1/4`/`bottom-1/4` of its own box and is
  `overflow-hidden`, so growing it slides both and changes how much of each is clipped. Last on
  the light half of the page, so the marks are the final thing read before the navy CTA asks for
  an email. White tiles on the warm PAPER because three of the four are drawn for white (BBB
  brings its own white box, which floats oddly on a warm ground) and a tile per mark gives four
  differently-proportioned lockups a shared silhouette.
- **The nav pill's ice-blue chip** takes `logo-mark.webp` in place of lucide's `Snowflake`. The two
  are not interchangeable: the company glyph has square terminals and a stepped, plotted geometry
  where lucide's is a six-spoke asterisk.
- **The footer and the menu overlay** take `logo-white.webp`. The footer had no logo at all before
  — the company name appeared only inside the copyright line, in the same small mono as the yard
  address, so the page ended on fine print.
- **Still unbranded:** `auth.tsx`, `dashboard.tsx` and `admin.tsx` each draw a lucide `Snowflake`
  in an ICE chip plus a re-typed name. Swapping in `logo-mark.webp` is the same one-line change as
  the nav; run `BRAND_EXTRAS=1` first if a lockup on a light background is wanted there.
- `CERTIFICATIONS` lives in `src/lib/company.ts` under the same rule as the stats: nothing beyond
  what the supplied artwork shows. No membership numbers, no "accredited since" dates, no claim
  about what any of them covers, and `href` is null on all four — a guessed issuer URL that 404s
  or lands on another company is worse than no link. The component renders an anchor when `href`
  is set and a plain tile when it is not, so filling them in is the only change needed.

Two layout traps, both caught by screenshot:

- **`w-auto` does not survive a column flex parent.** The footer lockup is a flex item in a
  `flex-col`, where the default `align-items: stretch` sets the cross axis — the width — and beats
  `w-auto`. It rendered as an 845x30px smear until `self-start` was added.
- As a wrapping flex row the four credential tiles broke 2-and-2 with each row sized to its own
  content, leaving the block ragged down both edges on mobile. A 2-column grid with `w-full` tiles
  below `sm` makes all four identical.

## Per-city painted maps (2026-08-25)

Clicking a city or landmark chip on the main coverage map opens that city's painted
map as a **full-screen scene** that zooms out of the chip you clicked. The main map
itself is unchanged. Each scene carries the services we sell in that city, pinned to
the buildings they are sold against; clicking a pin opens a service popup with a
prefilled quote CTA.

- **Assets**: `public/images/cities/<slug>.webp` — 13 painted city panoramas at
  2400x1008 (Oakville, Mississauga, Brampton, Caledon, Etobicoke, Woodbridge,
  Vaughan, Toronto, North York, Richmond Hill, Markham, Scarborough, Ajax), plus
  `<slug>-card.webp` at 840x353 used as the instant placeholder and the blurred
  full-screen backdrop. Sources are the full-size originals in `pics/`; regenerate
  both sizes with `powershell -File tools/build-city-images.ps1` (needs ffmpeg with
  libwebp). Note `pics/Vaughn.jpg` ships as the correctly spelled `vaughan.webp`.
- **Data**: `src/lib/city-maps.ts`
  - `SERVICE_CATALOG` — the six services (`residential`, `commercial`, `salting`,
    `sidewalk`, `storm`, `seasonal`) with blurb, three bullets, icon, accent, and the
    `quote` string that matches the quote dialog's `SERVICE_OPTIONS` for prefill.
  - `CITY_MAPS` — per city: slug, region label, alt text, decorative `labels`
    (lake / rail / road / yard / landmark chips) and `hotspots`. A hotspot is a
    service + the `building` it sits on + a city-specific `note`.
  - All `x`/`y` are percentages **of the city plate**, so they scale with whatever
    box the plate is rendered into. Chips within 14% of an edge anchor to that edge;
    hotspot labels open left past 66% across (override with `side`).
  - `plateCityFor()` / `cityMapFor()` resolve a clicked chip to a plate, including
    landmark chips (Bridle Path → North York). The chip → city table lives in
    `src/lib/map-places.ts` and is read by **both** the client and `/api/map/place`.
    It used to be two copies — `LANDMARK_PLATE` on the client and `LANDMARK_CITY` on the
    server — and they drifted: "Bridle Path" was North York on one side and Toronto on the
    other, so clicking it opened the North York plate while printing Toronto's weather,
    prefilling Toronto into the quote and subscribing you to Toronto. Keep it one table.
  - Caledon and Woodbridge keep their own plates, labels and watch rows while borrowing a
    neighbour's forecast, because neither has an entry in `COVERAGE_CITIES`
    (`server/weather.ts`). That borrow is a **separate** table (`FORECAST_STATION`) for a
    reason: folding it back into the chip → city map is what made the server answer
    "Brampton" for a Caledon click in the first place. The stat box names the station it
    borrowed ("Brampton reading") — before, the disclosure was the panel calling the whole
    place Brampton, which fixed the honesty problem by mislabelling the place.
- **Scene**: `src/components/city-map.tsx` (`CityScene`)
  - Entrance: the plate scales up from `transform-origin` set to the clicked chip's
    viewport point, image settles from 1.1x, then landmark chips and hotspots arrive
    in sequence. `prefers-reduced-motion` gets a plain cross-fade.
  - The plate is **fitted, never cropped**, so hotspots always land on their
    building. It sits between the nameplate and the info panel; when the screen is
    too narrow the plate keeps a minimum height and the scene pans horizontally
    (starting centred) instead of hiding pins.
  - `ServicePopup` shows the service, the building, the city-specific note and the
    bullets, and its CTA calls `openQuote(source, { service, city })`.
  - Esc closes the popup first, then the scene; background scroll is locked.
- **Wiring**: `openMapPlace(name, origin)` carries the clicked chip's centre point;
  `map-portal.tsx` renders `CityScene` whenever the clicked label resolves to a
  plate and falls back to the small sheet otherwise (the yard note, unmapped pins).
  The forecast/watch/quote block renders inside the scene's bottom panel.

## The application half (2026-08-26)

The README above documents the marketing page. There is also a working application behind
it — a customer portal and an office console — which had never been written up. Everything
in this section is live code, not a plan.

### Client routes (`src/App.tsx`)

`/` marketing page · `/login` · `/signup` · `/forgot-password` · `/reset-password` ·
`/dashboard` customer portal · `/admin` office console · `/_design` component kit ·
`*` → `not-found.tsx`. Every route except `/` sets `noindex, nofollow` through
`useDocumentHead` and is disallowed in `robots.txt`.

### What the two consoles hold

**Customer portal** (`src/pages/dashboard.tsx`) — five tabs: Overview, Track my visit,
Visits & photo proof, My contract, Alerts. Everything on it comes from one `GET /dashboard`
payload (user, properties, contracts, visits, alerts); the only write is
`POST /dashboard/service-request`.

**Office console** (`src/pages/admin.tsx`) — five tabs: Overview, Quotes inbox, Customers,
Dispatch & jobs, Alerts. Overview carries the pending password-reset queue. Customers is
where records get created by hand — customer, property and contract each behind a
`Disclosure` so the tab does not open as a wall of forms — and where a setup or reset link is
minted. A link is handed over through `LinkHandoff`, which sits **above** the tab content on
purpose: the two places that mint a link live on different tabs, and the panel must not vanish
if the admin switches tab mid-handoff.

### Data (`src/server/db.ts`)

`bun:sqlite` at `./data/national-snow.db` (gitignored), `journal_mode = WAL`,
`foreign_keys = ON`. Eleven tables: `users`, `sessions`, `password_resets`, `quotes`,
`properties`, `contracts`, `visits`, `alerts`, `reviews`, `subscribers`, `city_watches`,
plus seven indexes.

**Migrations are one `db.run()` of `CREATE TABLE IF NOT EXISTS` statements executed at
import time.** Additive changes go into that same string. Two traps live there:

- The whole schema is a **single template literal**, so a backtick anywhere inside it —
  including inside a SQL comment — terminates the literal and the file stops parsing. This
  has already cost one debugging session; there is a comment in the file saying so.
- There is no down-migration and no version table. Changing an existing column means writing
  the `ALTER TABLE` by hand.

`seedIfEmpty()` runs only against an empty `users` table. Development keeps the documented
admin fallback (`snow-admin-2026`) and demo accounts (`demo@example.com` / `fab@example.com`,
both `demo1234`) with sample properties, contracts, visits, quotes and alerts. **These are
development fixtures, not production credentials or customer data.**

In production, a first seed requires `ADMIN_PASSWORD` with at least 16 characters. If it is
missing or too short, bootstrap skips account creation and logs a warning rather than creating
a known credential; when configured, production seeds only the admin account and no demo
fixtures. Set the value through the private deployment environment and never commit it in
`zosite.json`. Seeding does not alter a populated database, so rotate any existing admin
password and remove old demo records before publishing a database created under the previous
behavior. **`reviews` is deliberately not seeded** — see "Numbers and reviews" below.
`pruneSessions()` then drops expired sessions and reset tokens older than a week.

### Regression tests

Run `bun test` to verify the environment-specific seed behavior. The tests use
`NATIONAL_SNOW_DB_PATH` to create a temporary SQLite database and do not touch
`./data/national-snow.db`.

### Auth

`ns_session` httpOnly cookie, 30-day expiry, `Secure` in production, `sessions` joined to
`users` on every guarded request. Passwords go through `Bun.password.hash` / `.verify`.
`useSession()` in
`src/lib/api.ts` is the client half. `/dashboard` bounces anyone not signed in to `/login`;
`/admin` bounces anyone whose role is not `admin`. `/login` and `/signup` bounce an
already-signed-in visitor to their console — but `/forgot-password` and `/reset-password`
deliberately do not, because someone following a reset link while signed in is usually doing it
because another person is in the account.

`src/pages/auth.tsx` serves all four screens off one `AuthMode` union, sharing `AuthShell`
so they cannot drift apart in tone.

### Password reset — and the missing mail transport

**This project has no mail transport of any kind.** No SMTP config, no provider SDK, no API
key. That constraint shapes the entire flow, and the flow is honest about it rather than
pretending otherwise:

1. A customer asks for a link at `/forgot-password`. `POST /auth/forgot` always answers
   `{ ok: true }` whether or not the address exists — no user enumeration — and the
   confirmation copy never claims an email was sent.
2. The token appears on the admin console's **Overview** tab under pending resets.
3. The office confirms who they are talking to on the phone and reads or copies the link over.

`deliverResetLink()` in `src/server/api.ts` is the **single seam to change** when a mail
provider is added; it currently logs `[password reset] <email> -> <url>`. Wire a provider
there and the rest of the flow needs no changes.

Rules baked into the tokens: single use, marked with `used_at` rather than deleted (so "already
used" stays distinguishable from "never existed"); minting one spends any other live token for
that user; redeeming one deletes **all** of that user's sessions; three requests per user per
hour; 60-minute lifetime for a customer request, 7 days for the setup link an admin hands a new
customer. `GET /auth/reset/:token` is checked before the form renders, so a dead link says so
before anyone picks a password and types it twice.

The same "no transport" caveat applies to **photo proof**: `visits.photo_url` is a real column
the dashboard renders, but there is no file upload, so the admin picks from five site stills
(`PROOF_PHOTOS` in `src/pages/admin.tsx`) when marking a visit cleared. Real uploads need a
storage seam the same way mail needs a provider.

### API (`src/server/api.ts`, 36 routes)

Public: `/health`, `/conditions`, `/quote-options`, `POST /estimate`, `POST /quotes`,
`/site/stats`, `/site/reviews`, `POST /site/subscribe`, `/map/place`,
`POST|DELETE /map/watch`.
Auth: `POST /auth/signup|login|logout|forgot|reset`, `GET /auth/me`,
`GET /auth/reset/:token`.
Customer: `GET /dashboard`, `POST /dashboard/service-request`.
Admin: `GET /admin/overview|quotes|customers|customers/:id|jobs|alerts`,
`PATCH /admin/quotes/:id|contracts/:id|jobs/:id`,
`POST /admin/customers|customers/:id/reset-link|properties|contracts|jobs|alerts`,
`DELETE /admin/alerts/:id`.

`POST /admin/contracts` refuses a second `active` contract on the same property — the
dashboard would otherwise silently render whichever had the higher id. The admin UI surfaces
this as a disabled `<option>` reading "(already under contract)" so the constraint is visible
before the form is filled rather than as an error toast after.

Admin-created customers get an **unusable** password hash (two random UUIDs) plus a setup
link, so no employee ever knows a password the customer did not choose.

### Timestamps — read this before formatting a date

SQLite's `datetime('now')` returns `2026-08-26 20:05:12`: a space instead of a `T`, no zone
marker, UTC. `new Date()` on a bare string of that shape parses it as **local** time, so every
date in the portal, the console and the map panel was off by the UTC offset — four hours in
summer, five in winter, and the error moved twice a year. A visit cleared at 4:05 p.m. read as
8:05 p.m.

**Always format through `src/lib/dates.ts`.** `fmtDate(value, withTime?)` normalises a bare
timestamp to explicit UTC before parsing and leaves zone-carrying ISO strings alone;
`minutesSince(value)` is floored at zero so clock skew never prints "-3 min ago". Do not write
a local `fmtDate` — there were three copies before this file existed, and one of them was
wrong.

### Shared client conventions

- `src/lib/api.ts` — `api()` fetch wrapper, `ApiError`, `errorMessage()`, `useLoader()`,
  `useSession()`.
- `src/components/states.tsx` — `LoadingBlock`, `ErrorBlock`, `EmptyBlock` and the `LoadState`
  wrapper. Every list in the app routes through these; an empty list gets a real explanation,
  never a bare blank panel.
- `src/lib/statuses.ts` — the single source for quote, job and contract status values, their
  colours, their hints and their type guards. Server and client both read from it, so a status
  string cannot drift between them.
- `src/lib/head.ts` — `useDocumentHead({ title, description, path, noindex })` sets title,
  description, canonical, robots and Open Graph tags per route.
- Colours come from `src/lib/brand.ts` with hex-alpha suffixes (`${ICE}88`, `${NAVY}e0`)
  rather than an `rgba()` helper.
- **The React Compiler is enabled.** Do not add `useMemo`, `useCallback` or `React.memo` for
  performance, and keep `Date.now()` / `Math.random()` out of render.

### Numbers and reviews — do not invent business facts

`src/lib/company.ts` is the only home for owner-confirmed figures: 400+ residential, 20+
commercial, 30+ employees, and `yearsRunning()` derived from `FOUNDED_YEAR`. Before it existed,
the homepage counters and `/api/site/stats` disagreed, and the API dressed hardcoded marketing
numbers up as SQL results via `Math.max(realCount, 500)`. That floor is gone —
`/site/stats` now returns the confirmed figures under `stats` and genuine `COUNT(*)` results
under `live`, unpadded, so each can be trusted for what it is.

Two things in that file are flagged as unconfirmed and should be corrected rather than
worked around:

- `FOUNDED_YEAR = 2012` is inferred from the confirmed "14+ years as of 2026". If the real
  year differs, fix it there and every "years running" figure follows.
- `REVIEW_COUNT` is `null`, so the Google badge renders stars without a count. Supply the real
  total and the Google Business profile URL and it appears.

Five invented five-star testimonials were removed from the seed on 2026-08-26. The `reviews`
table stays so real ones can be added, and `/site/reviews` returns
`average: null` on an empty table — it used to return a perfect `5`. The three testimonials on
the homepage are the owner's real reviews, held inline in `home.tsx`.

**The rule: never add a price, response time, coverage city, review count or address that the
owner has not confirmed. Leave it out of the UI instead.**
