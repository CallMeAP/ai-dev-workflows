---
name: bpp-stage-api
description: Use when a BPP API on development or staging must be called as a logged-in user — phrases like "get a login token for dev", "bpp token staging", "call the dev backend API", "what does GET … return on staging", "check the endpoint on dev with my user". Logs in via bpp-auth with the stored test login, caches the JWT, and does read-only GET requests. No POST/PUT/DELETE, no main.
---

# bpp-stage-api

Script: `~/.claude/skills/bpp-stage-api/api.sh`.

## Rules (user decisions 2026-12-16)

| Action | Allowed |
|---|---|
| Login (token) on development / staging | Yes, without asking |
| GET on hosts of that stage with the token | Yes, without asking |
| POST / PUT / PATCH / DELETE | No. The script refuses anything but GET. |
| main | No. |
| Printing the token, the password or the login file | Never |

Logins: `~/bpp-dev-login.env`, `~/bpp-staging-login.env` (`username: …`, `pwd: …`, mode 600; the script refuses
other modes). Token cache: `~/.claude/state/bpp-stage-api/<stage>.jwt` (600), reused until 1 min before expiry, so
repeated calls do not hit bpp-auth's rate limit. Response data of real customers stays in the terminal: report ids,
counts and status codes, not names or contents.

## Usage

```bash
A=~/.claude/skills/bpp-stage-api/api.sh
bash $A status                     # valid tokens per stage (no values)
bash $A login staging              # prints only "ok, valid until …"
bash $A get development https://bpp.dev.go-plattform.at/api/...   # body, then "HTTP <code>"
bash $A get development https://file.dev.go-plattform.at/api/minio-download/<fileId> 'X-Backoffice-Group-ID: <groupId>' > out   # extra headers; strip the last "HTTP <code>" line from binary output
```

Hosts (from brokernet-cockpit-ui `src/environments/environment.<stage>.ts`; `dev` / `staging` in the name):

| Service | Host |
|---|---|
| bpp-backend | `https://bpp.<dev\|staging>.go-plattform.at` |
| bpp-auth | `https://auth.<…>.go-plattform.at` (login: `POST /api/auth-go-user/login`, info: `GET /api/auth-go-user/info`) |
| bpp-stella / file / push / chat | `https://stella.<…>`, `file.<…>`, `push.<…>`, `chat.<…>` `.go-plattform.at` |
| bpp-document-analysis / agent | `https://analysis.<…>`, `agent.<…>` `.go-plattform.at` |
| connectors | `https://bpp.<name>-connector.<…>.go-plattform.at` (vera, ccc, fiab, cheggnet, external-mail) |

Routes are kebab-case (`/api/auth-go-user/...`), not the controller class name. Find a route in the cockpit's
generated client: `git -C ~/Entwicklung/bpp/brokernet-cockpit-ui grep -n "localVarPath = " origin/development -- src/app/api/`.

## Common mistakes

| Mistake | Fix |
|---|---|
| 404 on login | Path is `/api/auth-go-user/login`; dev/staging use `UseCookie=true`, the JWT comes as cookie (the script handles it) |
| Logging in for every call | `get` reuses the cached token |
| 403 `backofficeGroupHeaderMissing` | Cockpit endpoints need `X-Backoffice-Group-ID`: the login's group from `backoffice_groups_go_users` (bpp-stage-db); `customerNotInGroup` = the customer's `go_user_id` is not in that group |
| A write "just to test" | Not allowed with this skill; ask the user |
