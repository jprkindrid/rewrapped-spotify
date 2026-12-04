# ReWrapped: web

The ReWrapped frontend: a from-scratch rewrite against the Go API in `server/`.
The previous UI is in `web-legacy/`.

```bash
cd web
bun install
cp .env.example .env.local   # fill in VITE_DEMO_KEY to enable the demo button
bun run dev                  # http://127.0.0.1:5173, proxies /api and /auth to :8080
```

`bun run build` (type-check + production build) and `bun run lint` work the same as in `web-legacy/`.

## The idea

Wrapped shows one year, once a year. The pitch here is **all of it**: every play,
sliced however you like. That drives the structure:

| Route            | What it answers                                           |
| ---------------- | --------------------------------------------------------- |
| `/`              | What is this, and how do I start (guest, demo, sign in)   |
| `/upload`        | Bring your history (starts a guest session if needed)     |
| `/you`           | Overview: one headline number, stat tiles, top 5s         |
| `/you/top`       | Full rankings, plus "where does X rank?" search           |
| `/you/trends`    | Top-10 rank changes, time listened, variety               |
| `/you/habits`    | Your week by hour (local time), streaks, calendar         |
| `/you/discovery` | When you first heard each artist                          |
| `/account`       | Name, password, email, save guest data, delete everything |
| `/auth/verify`   | Where emailed links land                                  |

**One scope for everything.** The time range and "rank by plays/time" live in
the URL (`/you/trends?from=2024-01-01&to=2024-12-31&by=time`) and apply to every
page. Back/forward, refresh and shared links all keep your view. See
`src/state/scope.ts`.

## Where things live

A file's folder says what it is:

```
src/
  main.tsx, router.tsx   entry point and route table
  api/                   talking to the server
    request.ts             request(), ApiError, Caller: the only code that calls fetch
    auth.ts                sign in/up, guest, email links   (import * as authApi)
    account.ts             account changes, token first     (import * as accountApi)
    data.ts                analytics endpoints, caller first (import * as dataApi)
    upload.ts              file upload with progress (XHR)
    queries.ts             TanStack Query hooks, one per endpoint
    types.ts               response shapes, mirroring the Go structs
  state/                 app-wide state: scope (URL filters), session, theme
  app/                   the shell around pages: providers, header, /you layout, ScopeBar
  pages/                 one per route; a big page is a folder:
    Focus/                 index.tsx is the page, one file per section,
                           shared.ts for helpers used by several sections
  components/            reusable widgets used by more than one page
  charts/                plain-SVG charts
  lib/                   pure helpers with no app state (formatting, dates, hooks like useDebounced)
```

To follow a feature: page (`pages/Trends/`) → hook (`api/queries.ts`) →
endpoint (`api/data.ts`) → shape (`api/types.ts`). Filters come from `state/scope.ts`.

## How it's built

- **No component or chart libraries.** Charts are plain SVG
  (`src/charts/`), which roughly halves the bundle compared with `web-legacy/` and gives
  full control over the look. Each chart has hover tooltips and a "View as table"
  fallback.
- **Chart rules** come from a data-viz checklist: one y-axis per chart (variety
  is two small charts, not a dual axis), hairline grids, one-hue heatmaps, and
  categorical colors validated for color-blindness in both themes. The bump
  chart keeps everything gray until you hover or pin (max 3), so a color always
  means the same item.
- **Tokens, not colors.** Every color is a CSS variable in `src/index.css`
  that flips with `<html data-theme>`. Components use roles (`bg-surface`,
  `text-ink-2`), never hex values.
- **Data layer.** The endpoint modules in `src/api/` (`auth`, `account`,
  `data`, `upload`) are the only files that know URLs, and all but upload go
  through `request()` in `src/api/request.ts`. They are plain exported
  functions, imported as a namespace (`import * as dataApi from "@/api/data"`),
  with the token or caller passed first. Their types mirror the Go structs in
  `src/api/types.ts` (some fields are PascalCase
  because those Go structs have no JSON tags). `src/api/queries.ts` wraps each
  endpoint in a TanStack Query hook keyed by everything that changes the answer.
- **Session.** `src/state/session.ts`: signed out, a user (JWT + decoded
  claims), or demo (`/api/demo/*` + `X-Demo-Key`). Any 401 signs you out; day-old
  account tokens are refreshed automatically.
- **Local time.** The server buckets the listening clock by UTC; `src/lib/clock.ts`
  re-buckets it into the browser's time zone.

## Switching over

This replaced the old frontend, which is kept in `web-legacy/` for reference
until it's deleted. The production CORS origin in
`server/internal/server/server.go` stays the same as long as the deploy URL does.
