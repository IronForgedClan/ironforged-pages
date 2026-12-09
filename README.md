# Ironforged Pages

The community web platform for the Iron Forged Old School RuneScape clan, live at
[ironforged.dev](https://ironforged.dev).

A React + TypeScript single-page app deployed to Cloudflare Pages. It talks to the clan's API
(`ironforged-services`) for authentication and clan data, and integrates with Wise Old Man and the clan's event
calendar.

## Features

- **Home & clan info**: landing page, clan feed, Forge Heat, competitions and community links.
- **Events calendar**: upcoming clan events from the shared calendar service.
- **Boss / Skill of the Week**: live competition standings via Wise Old Man.
- **Member profiles**: per-player stats, ranks, points and progress.
- **Seasonal event**: sign-up, a how-to guide and the live Delve board.
- **Staff tools**: role-gated tooling for the events, seasonal and leadership teams (attendance,
  event parsing, drop review, user administration, site health).

Access to member- and staff-only areas is controlled by Discord sign-in and role-based
permissions resolved by the backend. The route-to-permission map is `src/lib/siteAccessPolicy.ts`.

## Tech stack

- React 18 + TypeScript + Vite
- Tailwind CSS with Radix UI primitives
- TanStack Query, React Router
- Three.js (forge scenes), Chart.js
- Vitest + Testing Library, Playwright
- Deployed on Cloudflare Pages

## Layout

```
src/
  App.tsx, main.tsx    router, route guards, app shell; entry point
  index.css            site stylesheet: imports styles/ in cascade order
  pages/               one file per routed page
    <page>/            parts of a large page, next to it (profile/, staff/users/, ...)
    seasonal/          seasonal event pages and the staff seasonal console (console/)
    staff/             staff pages, the events console (events/) and their parts
  components/          shared UI: if/ (site theme), staff/, seasonal/, brand/, forge3d/
  contexts/, hooks/    auth context, access and visibility hooks
  lib/                 API config and client, data helpers, parsers, access policy
  styles/              theme tokens (ironforged.css), layout/ and site/ area stylesheets
  data/                static data (homepage mock, Delve pets)
  test/                Vitest setup and the route manifest the route tests share
e2e/                   Playwright smoke and mobile specs
scripts/               OSRS icon fetch and manifest scripts, CI test/coverage summaries,
                       and the polygon tracer behind the Delve art
public/                static assets, fonts and OSRS icons
```

Archived features live in `archive/`, outside the build and every check; each has a README.

API base URLs live in `src/lib/api-config.ts`; every gateway call takes its headers (and the
staging 401 retry) from `src/lib/apiClient.ts`.

## Getting started

```bash
npm install
npm run dev
```

The dev server proxies API calls to the staging API (`api.ironforged.dev`), so no local
backend is required for most UI work.

Staging is behind Cloudflare Access, so the proxy needs the Access service token. With Doppler
access to `ironforged-services` / `stg`, run `npm run dev:doppler` instead of `npm run dev`; it
passes only `CF_ACCESS_CLIENT_ID` and `CF_ACCESS_CLIENT_SECRET` to the dev server.

## Scripts

| Command               | Description                                 |
| --------------------- | ------------------------------------------- |
| `npm run dev`         | Start the Vite dev server                   |
| `npm run dev:doppler` | Dev server with the staging Access token    |
| `npm run build`       | Type-check and build for production         |
| `npm run lint`        | Lint the source                             |
| `npm run format`      | Format with Prettier (`format:check` in CI) |
| `npm test`            | Run the unit tests                          |
| `npm run test:e2e`    | Run the Playwright specs                    |
| `npm run assets:osrs` | Fetch OSRS icons and rebuild their manifest |

## Configuration

Build-time `VITE_*` environment variables. No secrets: credentials live in the API, not the client.

| Variable              | Required | Default                                                 |
| --------------------- | -------- | ------------------------------------------------------- |
| `VITE_SESH_URL`       | yes      | none: the events lists stay empty until it is set       |
| `VITE_API_URL`        | no       | the API for the site host (see `src/lib/api-config.ts`) |
| `VITE_AUTH_URL`       | no       | the API for the site host                               |
| `VITE_ATTENDANCE_URL` | no       | the API for the site host                               |

`VITE_SESH_URL` is the base URL of the clan's Sesh calendar worker (`/events` is appended):
`VITE_SESH_URL=https://sesh.ironforged.dev`. The API
URLs only need setting to point a build at a different API; the host-based default covers
`ironforged.dev`, Pages previews and local dev.

## Deployment

Cloudflare Pages builds the repo on every push (Git integration): `main` publishes production
([ironforged.gg](https://ironforged.gg)) and `dev` publishes staging
([ironforged.dev](https://ironforged.dev)). The app self-heals from stale code-split chunks
after a deploy by detecting failed dynamic imports and reloading once.

Pages project settings (Workers & Pages → Create → Pages → Connect to Git):

| Setting                | Value                                                          |
| ---------------------- | -------------------------------------------------------------- |
| Repository             | `IronForgedClan/ironforged-pages`                              |
| Production branch      | `main`                                                         |
| Preview branches       | `dev` (or all non-production branches)                         |
| Framework preset       | None (or Vite)                                                 |
| Build command          | `npm run build`                                                |
| Build output directory | `dist`                                                         |
| Root directory         | `/` (repo root)                                                |
| Environment variables  | `NODE_VERSION=22`, `VITE_SESH_URL=https://sesh.ironforged.dev` |

Custom domains: `ironforged.dev` and `ironforged.gg` on the project.

Built with AI assistance (Claude Code).

## License

Copyright Iron Forged. All rights reserved. The source is public so the clan can see how the site works; reusing it needs the clan's permission.
