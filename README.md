# WorkForceQuarters

Online support planning for CareBright home care. Next.js App Router with Supabase Auth and database (project `rvpxavtdivnozgbwxofz`, region `eu-west-1`).

## Run locally

1. Copy `.env.example` to `.env.local`.
2. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` using the project's Supabase API settings.
3. Run `npm ci`.
4. Run `npm test` for the person-centred wording tests.
5. Run `npm run dev` and open http://localhost:3000.

## Repository structure

- `app/`: App Router root, login, protected layout, service-user and assessment routes.
- `components/`: client-side form and navigation components.
- `lib/supabase/`: browser and server Supabase clients.
- `lib/wording/`: pure TypeScript person-centred wording engine.
- `lib/forms/`: assessment form definitions.
- `tests/`: wording tests.

## Security and workflow

The browser and server Supabase clients use the Supabase publishable key; it is intended for client-side use and does not replace database security. Supabase Row Level Security remains the access-control boundary. The application must not bypass organisation scoping, assignment restrictions, assessment approval guards, or approved-record locking. No database schema or policy changes are part of this configuration fix.

## Current scope

Sign-in, service-user list and records, versioned Part 1 assessments, generated person-centred wording, autosave, submission and manager approval. Part 2, Manual Handling, Profile Bed, Environmental Risk and print/PDF remain to be completed.
