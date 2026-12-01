# BRO-1345 follow-up: VERA advisor assignment only in the VERA dev dashboard — planned for tonight

Runs AFTER the comment-audit workflow (handovers/2026-12-01-comment-audit-2/PLAN.md), on the user's same "go".
Decided with the user on 2026-12-01 (AskUserQuestion).

## User request (verbatim)
"i also need an schuduled ultracode flow for bro 1345 changes which are already on dev - so here we need new MRs ->
the adviser ID matching we perform automated once per best effort matcher and cockpit changes get removed so an
normal makler does not set his/her VeraAdvisorId manually in code"
Answers: match by "Name, unique only" + "lets add an UI in vera dev dashboard for this where an go user with dev
permission can match the adviserIds from vera with the go user makler in tenant"; when: "lets only do it when an dev
has the dev vera dashboard open. also let the dev have the ability to maintain the zuordnung at any time or change
when for exmaple an wrong makler go user was linked with worng vera adviser id etc"; manual fix: developers via VERA
dev dashboard; on open: show as suggestions, dev confirms; scope: "Also all GoUsers of the tenant - here show an clear
symbol in GUI if this makler has no vera connection. pls also make sure the dashboard UI looks good on
desktop/tabled/mobile -- pls verify self via local self taken screenshots etc."

## Design
- VERA dev dashboard (bpp-vera-connector VeraDashboard, [VeraRequireDeveloper], vera-dashboard.html): new view
  "Betreuer-Zuordnung" per VERA tenant (tenants with all 5 VERA fields). Lists ALL GoUsers of the tenant; brokers
  without VERA connection get a clear symbol (and cannot be assigned until they have one — or decide during build and
  log it). Columns: GoUser, VERA connection, current advisor (name/number/id), suggestion.
- Matcher: runs only when the view is opened. For GoUsers without VeraAdvisorId: normalized first+last name (case,
  umlauts/ß, titles like Mag./Dr./DI stripped, whitespace) vs VERA advisorName of that office; suggestion only on a
  unique match in both directions. Nothing is written by opening the page.
- Dev actions: "Accept all suggestions", accept per row, set/change via VERA advisor search (existing lookup), clear.
  Uniqueness per tenant enforced (same rule as today, 422-style error in the dashboard), every change audited
  (go_user_settings_vera_updated or the closest existing reason), write via IBrokernetRepositoryWrapper.
- VeraAdvisorsController: developer-only, moved into VeraDashboard (route may stay).
- bpp-backend: remove veraAdvisorId from GoUser VERA settings GET/PUT DTOs + service logic + advisorTaken error key
  usage + tests; migration guide in bpp-endpoint-migration-guides.
- brokernet-cockpit-ui: remove the advisor dropdown, the VeraAdvisorsApiService usage, advisorTaken handling, specs;
  regenerated clients per repo rules.
- bpp-shared: no change expected (column stays); only if needed.
- Responsive: dashboard view must look good on desktop / tablet / mobile — verify with own headless screenshots
  (e.g. 1440, 820, 390 px wide) and look at them.
- Tests: matcher unit tests (normalization, unique both ways, ambiguous, no match), endpoint tests (developer-only,
  uniqueness, audit), backend/cockpit specs updated.
- Delivery: NEW MRs (branches off development) for backend, cockpit, vera with labels BRO-1345 + work-ap (UI MR:
  GitLabDuo only, no human reviewer); vera: vera !189 is still open — decide: stack on its branch or a new MR based on
  it (log the decision). Nothing merged. Workflow agents never push; main loop pushes.
- Questions mode OFF for the night (away mode): decisions logged in this file.
