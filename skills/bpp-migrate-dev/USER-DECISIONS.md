# bpp-migrate-dev — user decisions (2026-12-01, AskUserQuestion; these override DESIGN.md/DECISIONS.md)
- Dev apply: AUTO-APPLY WHEN GREEN — no per-run go. If review gate + all safety checks + local test are green, apply
  to dev right away; ping the user only on ABORT (and report the result).
- Review gate: commits authored by apittrich, or part of a merged MR approved or merged by apittrich. Anything else
  on bpp-shared development since the last run → ABORT + ping.
- Local test: on the user's LOCAL `bpp` DB itself (not a throwaway copy), incl. a Down/Up round trip.
- bpp-release-staging: call its lib as-is, no edits there (Henry's mirror); unify later together with Henry.
- 2026-12-01 round 2 (AskUserQuestion): polish first, then the first real run. dotnet-ef: the USER updates the global
  tool (skill prints `! dotnet tool update -g dotnet-ef --version 10.0.13` on ABORT-ENV; it never installs tools).
  Fixes: (1) an MR authored by apittrich counts as reviewed even when a colleague merged/squashed it; (2) migrator
  changes (Program.cs/appsettings/csproj/Directory.Build.*) authored by apittrich do not abort, colleagues' still do;
  (3) collect all review + pre-check ABORT lines in one pass; acked commits stay acked (persist with the reviewed
  sha); (4) docs in sync (DESIGN.md, exit table), local password not on argv, redacted failure tails.
- 2026-12-01 (user, verbatim: "if newest shared is not yet in bpp fleet we can also run /bpp-bump-shared-version
  instead"): after a green dev apply, if the newest published BPP.Shared.NET package already contains the applied
  migrations and is newer than the consumers' pins, run bpp-bump-shared-version directly (no force release).
  bpp-force-shared-release only when no such package exists. Polish task: make the NEXT line say which one.
