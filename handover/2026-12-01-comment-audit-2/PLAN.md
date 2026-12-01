# Comment audit round 2 — planned for tonight, WAIT FOR THE USER'S GO

Decided with the user on 2026-12-01 (AskUserQuestion). Start right after the user's "go".

## User request (verbatim)
code audit again · KISS · nicht krampfhaft ins englische · short and consice · bpp-file and bpp-auth als guideline ·
bpp-arag-connector als nicht guideline

Example — before:
`// (5) verworfene Deckung trotz OK: Status auf NOK setzen, damit nicht gebunden wird. Faengt //     Bedingungen der ARAG ab, die nicht dokumentiert sind (Beispiel: BAUHERR ohne 81, Vorgang //     261004mpqHLJ; heute schon in der Validierung ein 400).`
after:
`(05) Status auf nicht OK setzen, wenn nicht dokumentierte Bedingungen der ARAG den Antrag verwerfen würden`

## Rules
1. Keep each comment's language. German insurance terms stay German (Deckung, Antrag, Vorgang, Maklerhonorar,
   Sparte, …); English technical terms stay English (Retry, Token, Cache, Endpoint, Mapper, …). No literal
   translation either way.
2. KISS, short and concise: one line per step where possible; what happens, plus why only when the code doesn't show
   it. No history, no Vorgang/ticket ids, no examples, no "heute schon" in production code.
3. Tests: keep the evidence for a test case as ONE short ref (e.g. "(ARAG verwirft ohne 81, Vorgang 261004mpqHLJ)"),
   drop the rest.
4. Step numbering two digits `(01)`, `(02)` … per method, never `(00)`; sub-steps `(05b)`.
4b. XML docs (user, verbatim: "the xml comments should be plain an simple like in bpp-file or bpp-auth"):
   `<summary>` one plain line (two at most) saying what the member is/does, like bpp-file/bpp-auth (auth: 2618 of
   2844 production summaries are 1 line); `<param>`/`<returns>` short, no restating the type; no history, ids,
   examples or design essays (arag today: 103 production summaries of 5+ lines). Same language rule as above.
5. Guideline style: bpp-file, bpp-auth. Counter-example: bpp-arag-connector (~120 comment lines with
   Vorgang/ticket/example refs, 55 multi-line steps, summaries of 7-11+ lines).
6. Scope: all 22 BPP repos (same as 2026-11-30 round, see handovers/2026-11-30-session-pause/RESUME.md and
   handovers/2026-11-30-comment-audit/), comments/XML docs only; comment-only guard proves it — fix the guard for
   `$"""` raw strings first (PdfFixtures.cs case). Suspected bugs: list only.
7. Delivery: .NET + UI repos pushed straight to development; bpp-shared as MR (label work-ap); bpp-agent and
   bpp-agent-ui as MRs (label bpp-agent only, no push to agent development). Workflow agents never push; the main
   loop pushes.
8. Away mode on (Gmail status mails), questions mode OFF for the night; user reviews in the morning.
9. Snippet mails for phone review (user, verbatim: "pls have agent mail me some snippets of before and after xml
   comments so i can review on my phone quickly and give quick feedback"; answers: "Sample first, wait 30 min … but
   just continue straight away and react on the fly to feedback", "~10 per mail"):
   - Sample first: bpp-arag-connector, bpp-backend, bpp-stella. Then mail ~10 numbered before/after snippets in the
     away-mode status thread (phone-friendly: short, "Before:" / "After:" lines, file:line), mixing step comments,
     XML summaries, a German Fachbegriff case, an English tech-term case and a test with a kept Vorgang ref; the user
     answers like "3: too short".
   - Do NOT wait: continue with the remaining repos right away. Every away-mode tick checks the thread; feedback goes
     into the brief for repos not started yet, and repos already done get a follow-up pass for that rule (still
     comment-only, guard-checked). Confirm each applied feedback point in the thread.
   - Later repos: one snippet mail per batch of repos (~10 snippets each), so the user can keep steering.
10. Also fix the 52 NIT findings from handovers/2026-11-30-comment-audit/bugs.md (user: "can we add these to tonights
    planned comment audit fix safely so they get also fixed right away on dev?" → "Yes, as proposed"):
    - Per repo TWO commits: (a) the guarded comment-only commit (also covers the stale comment/doc nits and the
      missing step comments in backend read/delete methods); (b) a separate "chore: Nit-Bereinigung" commit for dead
      code, leftovers (console.log, [DEBUG] prefix, commented-out code/test, "pls add your API name here") and
      naming (misleading test names, "Fs", SoftDelete* → name that says hard delete, CLAUDE.md rule numbers).
    - (b) needs: build + unit tests green (integration tests where the repo runs them locally), an independent
      reviewer per repo; pushed only when green; a red (b) never blocks (a).
    - bpp-shared public members (unused consts, MaxMietwertInEur, …): remove only after checking every consumer on
      development; they go into the shared MR, never straight to development.
    - Interface methods throwing NotImplementedException (backend): remove only if no caller exists anywhere; else
      skip with reason.
    - SoftDelete* helpers doing a hard DELETE: rename + update callers, no behaviour change.
    - Morning report: one line per nit — fixed (commit sha) or skipped (reason). The 39 LOW findings stay out.
