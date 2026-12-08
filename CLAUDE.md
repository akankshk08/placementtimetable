# Project rules: MISSION 30 (React + Vite + TypeScript, Supabase Auth + Postgres with RLS)

Follow the production-web-builder standards. The owner is not a programmer: you are responsible for security and quality by default.

## Architecture
- No custom server. The browser talks to Supabase with the PUBLIC anon key only.
- Security lives in the database: every table has RLS `user_id = auth.uid()` (see supabase/migrations).
  Composite foreign keys `(user_id, x_id)` stop rows linking to another user's rows.
- All data access goes through `src/api/backend.ts` (`@backend` alias). `backend.fake.ts` is ONLY for `vite --mode e2e`.
- Reports/scores are computed by pure functions in `src/lib/metrics.ts` and `src/lib/weekly.ts` from real records. Never estimate or invent numbers.

## Security (never break)
- Never put the service_role key or any secret in the frontend or in VITE_* vars.
- Every new table: RLS enabled + owner-only policy + REVOKE from anon + a test in supabase/tests/rls.test.sql.
- Validate inputs with zod (src/lib/schemas.ts) AND with CHECK constraints in SQL.
- Never use dangerouslySetInnerHTML / innerHTML / eval with user content.
- Keep the CSP in vercel.json and public/_headers in sync.

## Code
- Feature folders in src/features/<feature>. Shared UI in src/components. Files ≤ 300 lines.
- Schema changes only via new files in supabase/migrations (+ matching rollback). Destructive changes: stop and explain.
- New npm package? Verify it is real and popular first.

## Workflow
- After changes run: `npm run lint && npm run typecheck && npm test && npm run test:db && npm run build`
  and the e2e test: `npm run dev:e2e -- --port 5199` then `node scripts/e2e.cjs`.
- Never weaken a test or remove a check to make an error go away.
