# WorkForceQuarters

Online support planning for CareBright home care. Next.js 14 + Supabase (project `WorkForceQuarters`, eu-west-1).

## Run it
1. `cp .env.example .env.local` and paste the project's publishable (anon) key.
2. `npm install`, then `npm run dev` and open http://localhost:3000.
3. `npm test` checks the person-centred wording with sample service users.

## How it fits together
- `lib/wording/` turns an assessment's answers into person-centred text. It is pure TypeScript with no screen code, so the same wording is used on screen, when saved, and later in print/PDF.
- `lib/forms/part1.json` lists the Part 1 questions, taken from the v12 HTML form. Add or change a question here.
- Policy citations come from the `policies` table, so a revised policy is updated once.
- The database enforces access: staff see only their organisation, Home Support Workers only their assigned service users, only managers approve, and approved plans are locked.

## First admin
After you create your account at /login and confirm your email, ask for your account to be linked as CareBright's admin (one SQL insert into `staff_profiles`).

## Built so far
Sign-in, service-user list, versioned assessments, Part 1 (summary, communication, orientation, breathing, sleep, emotional wellbeing) with live wording, autosave, submit and approve.

## Next
Part 2, Manual Handling, Profile Bed and Environmental checklists, print/PDF.
