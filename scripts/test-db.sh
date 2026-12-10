#!/usr/bin/env bash
# Runs the migration + two-user RLS tests against a throwaway database.
# Needs DATABASE_URL pointing at a Postgres 15+ server where you may create databases.
set -euo pipefail
: "${DATABASE_URL:=postgres://postgres:postgres@localhost:5432/postgres}"
DB=mission30_test
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -c "drop database if exists $DB" -c "create database $DB"
TEST_URL="${DATABASE_URL%/*}/$DB"
psql "$TEST_URL" -q -v ON_ERROR_STOP=1 -f supabase/tests/auth_stub.sql
for f in supabase/migrations/*.sql; do psql "$TEST_URL" -q -v ON_ERROR_STOP=1 -f "$f"; done
psql "$TEST_URL" -q -v ON_ERROR_STOP=1 -f supabase/tests/rls.test.sql
psql "$TEST_URL" -q -v ON_ERROR_STOP=1 -f supabase/tests/sections.test.sql
# undo migrations newest-first
for f in $(ls supabase/rollback/*.down.sql | sort -r); do psql "$TEST_URL" -q -v ON_ERROR_STOP=1 -f "$f"; done
echo "Rollback (down) migration ran cleanly."
