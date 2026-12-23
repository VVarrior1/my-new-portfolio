# abdelrahmanm.dev

Personal site of Abdelrahman Mohamed: work, experience, writing, a gallery and public site stats.
Next.js 15 (App Router), TypeScript, Tailwind CSS v4, deployed on Vercel. Blog posts, gallery
images and analytics live in a Google Cloud Storage bucket.

## Run it

```bash
npm ci
cp .env.local.example .env.local   # fill in the GCS + admin values
npm run dev                        # http://localhost:3000
```

With no GCS credentials, set `CONTENT_SOURCE=local` to use the posts in `data/blogs.json`.

| Script | What it does |
|---|---|
| `npm run dev` | Dev server (Turbopack) |
| `npm run build` / `npm start` | Production build and server |
| `npm run lint` / `npm run typecheck` | ESLint, `tsc --noEmit` |
| `npm test` | Vitest unit tests |
| `npm run test:e2e` | Playwright tests (set `PW_CHROME` to an installed Chrome to skip the browser download) |
| `npm run ci` | All of the above, in order |

## Where things are

| Path | Contents |
|---|---|
| `lib/content.ts` | All profile content: intro, featured projects and their screenshots, experience, education, skills. Edit this to update the site. |
| `public/Abdelrahman_Mohamed_Resume.pdf` | The résumé every "Résumé" link points to. Replace the file, keep the name. |
| `app/page.tsx` | Home page, with `app/reel.css` and `components/reel/`. |
| `app/blogs`, `app/gallery`, `app/stats` | Writing, gallery, public stats |
| `app/admin` | Token-protected panel for publishing posts and uploading gallery images |
| `app/globals.css` | Design tokens (light and dark), shadcn token mapping, post typography |
| `lib/analytics-core.ts` | Pure analytics logic, unit tested |
| `lib/analytics.ts` | Analytics storage on GCS |
| `components/ui` | shadcn/ui primitives (generated, then themed) |

## Design

The home page is a scroll film. `app/page.tsx` renders all of it on the server, `app/reel.css` styles it, and
`components/reel/director.tsx` moves it as you scroll: four project pictures rise over the hero, five loose lines straighten into the
job timeline, and a wall of everything closes on the contact screen. Reduced motion turns moves into cuts.

The project pictures are Blender renders. To make them again, put the phone screens in a folder and run:

```
blender -b -P scripts/reel/scenes.py -- <cyd|dawnrank|groovi|games> <screens dir> <output dir> [samples]
```

Then save them as JPEGs in `public/reel/`. The blog, gallery and stats pages use the tokens in `app/globals.css`.
The rules are in `CLAUDE.md`.

## Analytics

First-party and cookie based, with no third-party scripts. `components/site-analytics.tsx`
sends a page view on every route change and an event when someone clicks a tracked link
(`data-track="..."`, external links, `mailto:` and the résumé).

`POST /api/analytics/track` drops bots, localhost and opted-out browsers, decides whether the
hit is a new visitor, a first view of that page, or a first visit today using three cookies
(`pf_vid`, `pf_seen`, `pf_day`), and then:

1. **Writes the hit to its own object** in `analytics/inbox/`. GCS allows only about one write
   per second to a single object, so hits never write the totals directly. The old version did,
   and lost counts whenever two visits landed close together.
2. **Folds the inbox into `analytics/index.json`** at most every 15 seconds, from the track
   route or the stats page. The write is conditional on the object's generation, so concurrent
   compactions can't overwrite each other. The index stores the last inbox key it folded (the
   cursor), so a retry never double counts.

`/stats` shows totals, the last 30 days, top pages and posts, referrers (including `?ref=` tags,
so a résumé link can be `.../?ref=resume`) and link clicks.

- **Who visited:** sign in at `/admin`. It lists each visitor's rough location, network, device, source and every page
  with its time. `lib/visits.ts` keeps this log encrypted, because the bucket is public; the key comes from
  `GCS_PRIVATE_KEY`, so changing that key makes older entries unreadable. No IP addresses are stored.
- **Likely bots:** visits from cloud servers stay out of the public totals. `/admin` hides them, and bursts of
  near-identical one-page visits, behind "Show likely bots". The rules are in `lib/visits-core.ts` (`labelBots`).
- **Stop counting your own visits:** signing in at `/admin` does it for that browser, and "This is me" hides any other.
  You can also open `/api/analytics/optout` once in each browser. Use
  `/api/analytics/optout?undo=1` to start counting again.
- **Testing without touching real numbers:** set `ANALYTICS_NAMESPACE=analytics-dev` to use a
  different prefix, and `ANALYTICS_COUNT_LOCALHOST=1` to count localhost.
- **Reset:** from the admin panel, or `POST /api/analytics/reset` with `x-admin-token`.

## Environment

| Variable | Used for |
|---|---|
| `ADMIN_TOKEN` | Admin panel and admin API routes |
| `GCS_BUCKET_NAME`, `GCS_SERVICE_ACCOUNT_EMAIL`, `GCS_PRIVATE_KEY` | Signed GCS writes (posts, gallery, analytics) |
| `NEXT_PUBLIC_GALLERY_HOST`, `NEXT_PUBLIC_GALLERY_PATH` | Allowed image host for `next/image` |
| `ANALYTICS_NAMESPACE`, `ANALYTICS_COUNT_LOCALHOST` | Optional, for testing analytics |

## Deploying

Pushing to `master` deploys to Vercel (project `abdelrahmanm`, team vvarrior1s-projects), and every other
branch gets a preview URL. Production is https://abdelrahmanm.dev; `www` 308-redirects to the apex. The domain is
registered at Namecheap with its nameservers pointed at Vercel (`ns1/ns2.vercel-dns.com`), so DNS is managed in Vercel.
Deploy through git pushes, not `vercel deploy`: CLI uploads ignore `.gitignore` (see `.vercelignore`).

The old address https://abdelrahmanmohamed1.netlify.app is printed on résumés that are already out, so the Netlify site
must stay up. It is redirect-only: `netlify.toml` publishes the one-page `netlify-redirect/` folder (no Next.js
build) and 301s every path, query string kept, to the same path on abdelrahmanm.dev. Netlify rebuilds only when
`netlify.toml` or that folder changes, so other pushes cost it nothing. Never delete that site. Keep `next` on a
patched 15.5.x release (CVE-2025-55182). To read a failed Netlify build's log:
`netlify logs -d <deploy-id> -s deploy --since <ISO time>`.
