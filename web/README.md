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
`src/lib/scope.ts`.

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
- **Data layer.** `src/lib/api.ts` is the only file that knows URLs; it
  mirrors the Go structs in `src/lib/types.ts` (some fields are PascalCase
  because those Go structs have no JSON tags). `src/lib/queries.ts` wraps each
  endpoint in a TanStack Query hook keyed by everything that changes the answer.
- **Session.** `src/lib/session.ts`: signed out, a user (JWT + decoded
  claims), or demo (`/api/demo/*` + `X-Demo-Key`). Any 401 signs you out; day-old
  account tokens are refreshed automatically.
- **Local time.** The server buckets the listening clock by UTC; `src/lib/clock.ts`
  re-buckets it into the browser's time zone.

## Switching over

This replaced the old frontend, which is kept in `web-legacy/` for reference
until it's deleted. The production CORS origin in
`server/internal/server/server.go` stays the same as long as the deploy URL does.
