# MISSION 30 – The Placement Comeback

**30 Days. No Excuses. One Comeback.**

A 30-day study planner and placement-prep tracker: dashboard, timetable, smart checklist, NO EXCUSES MODE, placement topic tracker, focus timer, honest daily reports (with PDF), weekly analytics and a 30-day challenge with badges.

- **Frontend:** React + TypeScript (Vite)
- **Backend:** Supabase (login, email verification, password reset, Postgres database)
- **Security:** every table uses Row-Level Security. The database itself refuses to show or change anyone else's data.

---

## Set it up (about 15 minutes)

### 1. Create the database (Supabase, free tier is fine)
1. Go to supabase.com → **New project**. Save the database password somewhere safe.
2. Open **SQL Editor** → **New query**. Paste the whole file `supabase/migrations/20261207000000_init.sql` and click **Run**.
3. **Authentication → Sign In / Providers → Email**:
   - **Confirm email: ON** (users must verify their email before logging in)
   - Minimum password length: **8**
4. **Authentication → URL Configuration**:
   - Site URL: your live address, e.g. `https://mission30.vercel.app`
   - Redirect URLs: add `https://YOUR-DOMAIN/login` and `https://YOUR-DOMAIN/reset-password`
     (and `http://localhost:5173/*` for local testing)
5. **Authentication → Emails → SMTP Settings**: connect a real email provider (Resend, Postmark or SendGrid). Supabase's built-in email only sends a few emails per hour and is for testing only.
6. **Project Settings → API**: copy the **Project URL** and the **anon public** key.
   ⚠️ Never copy the `service_role` key into this app. It is a master key.

### 2. Run it on your computer (optional)
```bash
npm install
```
```bash
cp .env.example .env
```
Put your Project URL and anon key into `.env`, then:
```bash
npm run dev
```

### 3. Put it online (Vercel)
1. Push this folder to a GitHub repository.
2. On vercel.com → **Add New Project** → pick the repository (Vite is detected automatically).
3. Under **Environment Variables** add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
4. Deploy. Security headers come from `vercel.json`. On Netlify they come from `public/_headers`.
5. Optional analytics: create a site on plausible.io and set `VITE_PLAUSIBLE_DOMAIN`.

### 4. Before real users
- Fill in the `[bracketed]` placeholders in `src/features/legal/Legal.tsx` (Privacy Policy and Terms). These are **templates, not legal advice**. Have them reviewed.
- Backups: the Supabase free plan has no point-in-time recovery. For important data, upgrade or export regularly (Settings → Export my data).

---

## How it works
1. You log in. Supabase checks your password, which is stored hashed and never in plain text.
2. The browser gets a login token. Every request carries it.
3. Postgres row-level security only returns rows where `user_id` = you. Other users' data is invisible, even to someone tampering with the app.
4. The app computes your scores from your **real** records:
   - **Tasks:** only ticked tasks count.
   - **Study time:** minutes you confirm on completed timetable sessions, plus time recorded by the focus timer. Time is never counted twice.
   - **Score (0–100):** task completion 50%, timetable adherence 30%, study hours vs. target 20%.
5. **Daily report:** made at your report time (default 10 PM) while the app is open. If the app was closed, the report is made the next time you open it and is clearly marked "generated after the deadline". Browser notifications tell you when a report is ready.
6. **Streaks:** a day counts if its score reaches your target (default 70). Missing a day resets the streak but never your overall progress.

**What can fail:** if you're offline, saves show a friendly error and nothing is lost. If the app was never opened on a day, that day's report is generated later from what was recorded (often zero). Email/push notifications while the app is fully closed are not included (see "Possible next steps").

## Tests
```bash
npm test
```
Score, streak, report and weekly-analysis logic.
```bash
DATABASE_URL=postgres://postgres:postgres@localhost:5432/postgres npm run test:db
```
Two-user database security tests: user B cannot read, change, delete or link to user A's data; logged-out visitors see nothing; account deletion removes only the caller.
```bash
npm run dev:e2e -- --port 5199
```
Then, in a second terminal, run the full browser test (uses a fake in-memory backend that is never part of the real build):
```bash
node scripts/e2e.cjs
```

## Possible next steps
- Report emails or push notifications while the app is closed (Supabase Edge Function + scheduled job).
- Error tracking (Sentry).
