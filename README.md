# GreenHand Impact

PRD implementation for the Digital Heroes full-stack trainee assignment, prepared for Vercel + Supabase deployment.

## What is included

- Public landing page focused on impact-first storytelling
- Subscriber signup/login with seeded demo accounts
- Subscription status module with monthly/yearly plans
- Stableford score management with:
  - score range validation
  - one score per date
  - latest-five rolling retention
- Charity selection and contribution percentage management
- Monthly draw engine with:
  - random mode
  - weighted mode using score frequency
  - simulation and publish actions
  - 3, 4, and 5-match prize tiers
  - jackpot rollover handling
- Winner proof upload and admin verification/payment tracking
- Admin reporting overview
- Supabase Postgres-backed persistence for deployment
- Vercel API entrypoint with SPA rewrites

## Demo credentials

- Subscriber: `golfer@greenhand.test` / `demo123`
- Admin: `admin@greenhand.test` / `admin123`

## Environment

Copy `.env.example` to `.env` and fill in:

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `JWT_SECRET`

## Run locally

```bash
npm install
npm run dev
```

- Frontend: `http://localhost:5173`
- API server: `http://localhost:3001`

For a production-style local run:

```bash
npm run build
npm run start
```

## Supabase setup

- SQL migration and seed: `supabase/migrations/20260417_001_init.sql`
- The backend creates the `winner-proofs` storage bucket on first proof upload if it does not already exist.

## Deployment notes

- Vercel config lives in `vercel.json`.
- The Vite frontend builds to `dist`.
- The Express backend is exported through `api/index.js` for Vercel Functions.
- You still need a real Supabase project ref and service role key, plus a Vercel project linked to an account, to complete the public deployment.
