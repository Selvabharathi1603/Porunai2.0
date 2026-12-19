# Porunai Club: Vercel deployment notes

How the project was deployed and what fixed the empty home page. No secrets are stored in this file.

## Live setup

| Part | Where | URL |
|---|---|---|
| Frontend (Next.js, `porunai-club/`) | Vercel project `porunai-club`, team `bi-b2` (BiB 2.O) | https://porunai-club-two.vercel.app |
| Backend (Express, `backend/`) | Vercel project `porunai-backend`, team `bi-b2` | https://porunai-backend.vercel.app |
| Database | Supabase project `porunai-club` (ap-south-1), account "mamba" | via the Supabase pooler |

Both Vercel projects run in the Mumbai region (`bom1`), next to the database.

## Why the home page was empty

The frontend shows grey loading boxes until the browser gets content from the backend (`/api/cms/global`). The backend reads that content from the database. Three problems stopped that:

1. **The database was empty.** The new Supabase database had no tables or content. The old data was only on the local computer.
2. **The database login lacked ownership.** The app logs in as the role `porunai_app`, which did not own the tables. The backend's startup code (`initDatabase` and `ensureSchema`) runs `ALTER TABLE`, which failed with "must be owner of table", so the default content was never created.
3. **The backend was far from the database.** Vercel ran it in the US (iad1) and the database is in Mumbai. Connections timed out after 5 seconds.

## What was changed

### Database (Supabase)
- Loaded `backend/src/db/schema.sql` and `porunai-club/schema.sql`.
- Created the login role `porunai_app` and made it the owner of all public tables and sequences.
- Ran the backend once locally against the new database, so it created the remaining tables and default content (43 tables in total).
- Inserted the two pool WhatsApp templates by hand, because the last seed statement in `ensureSchema` fails. It uses `ON CONFLICT (template_key)`, but `schema.sql` defines the unique key as `(service_slug, template_key)`. The failure is harmless and only logs a warning on each cold start.

### Backend code
- `backend/src/index.ts`: exports `app` (`export default app`) and only calls `listen` when not running on Vercel.
- `backend/src/db.ts`: `connectionTimeoutMillis` raised from 5000 to 15000.
- `backend/vercel.json` (new): `{ "regions": ["bom1"] }`.
- `backend/.vercelignore` (new): excludes `.env*`, `node_modules` and the stale compiled `src/**/*.js`.

### Frontend
- `porunai-club/vercel.json` (new): `{ "regions": ["bom1"] }`.

### Vercel environment variables (production)

| Project | Variable | Value |
|---|---|---|
| backend | `DATABASE_URL` | Supabase pooler URL for `porunai_app` (`aws-0-ap-south-1.pooler.supabase.com:6543`, `sslmode=no-verify`) |
| backend | `SUPER_ADMIN_KEY` | copied from `backend/.env` |
| backend | `CORS_ORIGIN` | `https://porunai-club-two.vercel.app` |
| backend | `NODE_ENV` | `production` |
| frontend | `DATABASE_URL` | same pooler URL |
| frontend | `NEXT_PUBLIC_API_URL` | `https://porunai-backend.vercel.app` |

Use the pooler URL (port 6543), not the direct connection, because Vercel cannot reach Supabase's IPv6-only direct host.

## How it was verified
- `GET /api/cms/global` returns 200 with the site content.
- The home page loads its hero text, facility cards and footer. `/api/auth/me` returns 401 when logged out, which is expected.

## Still to do
- Set `NEXT_PUBLIC_RAZORPAY_KEY_ID` on the frontend project and redeploy, because `NEXT_PUBLIC_` values are baked in at build time.
- Copy local data (bookings, edited CMS text, uploads) from the local Postgres to Supabase. Only default content exists so far.
- Commit and push the code changes above. The deployments were made from the local folder.
- `backend/.env` and `backend/.env.test` are committed to GitHub with the old local DB password and `SUPER_ADMIN_KEY`. Rotate them if the repo is public, and add `.env*` to `.gitignore`.
- Redeploy with `npx vercel deploy --prod --yes` from `backend/` or `porunai-club/` (signed in to BiB 2.O).
