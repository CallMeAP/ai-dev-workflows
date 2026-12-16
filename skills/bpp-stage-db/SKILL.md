---
name: bpp-stage-db
description: Use when a question needs data from the shared BPP development or staging database — phrases like "check in the staging db", "query dev db", "does this customer exist on staging", "what is in ui_configs on dev", "compare dev and staging rows", "run this SQL on staging". Read-only by default; writes only after the user's explicit go per statement. Not for the local DB (bpp-connect-local-db) and not for main.
---

# bpp-stage-db

Runs SQL on the shared **development** or **staging** bpp database (or `document-analysis`) from this VM.
Script: `~/.claude/skills/bpp-stage-db/db.sh`. Credentials come from `get_secret` in
`bpp-release-staging/lib/secret-env.sh` (`~/.bpp-release.env` or Keychain), never printed; psql output goes
through `redact_stream`.

## Rules (user decisions 2026-12-16)

| Action | Allowed |
|---|---|
| Read-only query on development or staging | Yes, without asking |
| Write (INSERT/UPDATE/DELETE/DDL) on development or staging | Only after the user's explicit go for **that** SQL. Show the SQL first. |
| main | Not configured (no connection). Never try other ways; ask the user. |
| Reading `~/.bpp-release.env` directly (cat, grep, Read) | Never. Only through this script. |

Prod-like data from staging stays in the terminal: report ids and counts, not names, e-mails or contents.

## Usage

```bash
D=~/.claude/skills/bpp-stage-db/db.sh
bash $D --check                                   # which stages have a connection (no values)
bash $D staging read - <<'SQL'
SELECT count(*) FROM ui_configs;
SQL
bash $D development read /path/query.sql          # file
bash $D staging read - document-analysis <<'SQL'  # other database
SELECT 1;
SQL
bash $D staging write /path/fix.sql               # ONLY after the user's go; file stays as a record
```

- `read` sets `default_transaction_read_only=on`: any write fails with "cannot execute … in a read-only transaction".
- Both modes: `statement_timeout=120s`, `lock_timeout=5s`, `idle_in_transaction_session_timeout=15min`.
- `write` runs the file as written: put `BEGIN; … COMMIT;` in it yourself, and check row counts in the same
  file before the `COMMIT`.

## Common mistakes

| Mistake | Fix |
|---|---|
| Guessing table/column names | First `SELECT … FROM information_schema.columns WHERE table_name = '…'` |
| `updated_at` as proof that nothing changed | Raw SQL updates often leave it alone; compare the content instead |
| Write "because it is only dev" | Still needs the go per statement |
| Stage SQL for the user in pgAdmin | Different job: follow the pgAdmin rules in the bpp CLAUDE.md |
