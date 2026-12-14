#!/usr/bin/env python3
"""Gütesiegel prod maintenance window, end to end.

Usage:
  window.py check <plan.json> [--local DB]     read-only: download a live copy (API keeps running) and check the plan
  window.py run   <plan.json> --go             the real window: stop, download, write, audit, upload, start, verify
  window.py run   <plan.json> --go --local DB  same steps against a local file instead of Azure (for testing)

Plan file:
  {
    "ticket": "#122",
    "changes": [
      {"table": "Schuldaten", "key": "SchuldatenId", "id": "C667BF26-...",
       "expect": {"SQM": "Elisabeth Schwondra, Med"},
       "set":    {"SQM": "Eva Hiegesberger, BEd"}}
    ]
  }

"key" must be the table's primary key (e.g. SchuldatenId, never a Kennzahl), and every change
must match exactly one row whose "expect" values hold before the write. Afterwards only the
listed rows and columns may differ from the downloaded copy.
Invoice numbers are never written by hand. Voiding an invoice sets IsPlaketteAusgewaehlt 0 and
both PlaketteRechnung and PlaketteRechnungLaufendeNummer to null in the same change, and only
if a higher number of that year stays in use (else the next submission would reuse it).
Minting an invoice needs the local API (see SKILL.md) and is not done here.

Exit codes: 0 done, 1 stopped before upload (live DB untouched), 2 upload failed (API stopped,
live DB may be damaged), 3 /health not 200 after start, 4 re-download md5 differs,
5 error after upload. Codes 2 to 5 print the rollback file.
"""
import hashlib
import json
import os
import shutil
import sqlite3
import subprocess
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime

APP = "guetesiegel-bewegteschule-api"
RG = "My_Integration_Environments"
SCM = "guetesiegel-bewegteschule-api-fgdyakcbaed8emh2.scm.westeurope-01.azurewebsites.net"
HEALTH = "https://guetesiegel-bewegteschule-api-fgdyakcbaed8emh2.westeurope-01.azurewebsites.net/health"
VFS = f"https://{SCM}/api/vfs/site/wwwroot/"
DB = "Guetesiegel.db"
INVOICE_COLUMNS = {"PlaketteRechnung", "PlaketteRechnungLaufendeNummer"}


class Stop(Exception):
    """A check failed; nothing has been uploaded."""


def log(msg):
    line = f"{datetime.now():%H:%M:%S} {msg}"
    print(line, flush=True)
    with open(LOG, "a") as f:
        f.write(line + "\n")


def md5(path):
    h = hashlib.md5()
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def quote(name):
    return '"' + name.replace('"', '""') + '"'


# ---------- plan ----------

def load_plan(path):
    plan = json.load(open(path))
    changes = plan.get("changes") or []
    if not plan.get("ticket") or not changes:
        raise Stop("plan needs a ticket and at least one change")
    seen = set()
    for i, c in enumerate(changes):
        for field in ("table", "key", "id", "set"):
            if not c.get(field):
                raise Stop(f"change {i}: missing {field}")
        c.setdefault("expect", {})
        for col, val in c["set"].items():
            if col in INVOICE_COLUMNS and val is not None:
                raise Stop(f"change {i}: {col} may only be set to null; invoices are minted by the API")
            if col == c["key"]:
                raise Stop(f"change {i}: the key column cannot be changed")
        if INVOICE_COLUMNS & set(c["set"]):
            if not (all(c["set"].get(k, "missing") is None for k in INVOICE_COLUMNS)
                    and c["set"].get("IsPlaketteAusgewaehlt") == 0):
                raise Stop(f"change {i}: a void sets IsPlaketteAusgewaehlt 0 and both invoice columns to null together")
        if (c["table"], c["id"]) in seen:
            raise Stop(f"change {i}: the same row appears twice")
        seen.add((c["table"], c["id"]))
    return plan


def check_plan(db, plan):
    """Every change hits exactly one row and its expected values hold. Read-only."""
    c = sqlite3.connect(f"file:{db}?mode=ro", uri=True)
    try:
        for i, ch in enumerate(plan["changes"]):
            info = c.execute(f"PRAGMA table_info({quote(ch['table'])})").fetchall()
            cols = {r[1] for r in info}
            if not cols:
                raise Stop(f"change {i}: no table {ch['table']}")
            pk = [r[1] for r in info if r[5]]
            if pk != [ch["key"]]:
                raise Stop(f"change {i}: key must be the primary key of {ch['table']} ({', '.join(pk) or 'none'}), not {ch['key']}")
            for col in [ch["key"], *ch["set"], *ch["expect"]]:
                if col not in cols:
                    raise Stop(f"change {i}: no column {ch['table']}.{col}")
            rows = c.execute(f"SELECT * FROM {quote(ch['table'])} WHERE {quote(ch['key'])} = ?", (ch["id"],))
            names = [d[0] for d in rows.description]
            rows = rows.fetchall()
            if len(rows) != 1:
                raise Stop(f"change {i}: {len(rows)} rows for {ch['key']} = {ch['id']}, expected 1")
            row = dict(zip(names, rows[0]))
            for col, want in ch["expect"].items():
                if row[col] != want:
                    raise Stop(f"change {i}: {ch['table']}.{col} is {row[col]!r}, plan expects {want!r}")
            log(f"check ok: {ch['table']} {ch['id']}: " + ", ".join(f"{k} {row[k]!r} -> {v!r}" for k, v in ch["set"].items()))
        reuse_guard(c, plan)
    finally:
        c.close()


def reuse_guard(c, plan):
    """The next number is MAX + 1 per year, so a freed number must not be the highest one left."""
    freed = {}
    for ch in plan["changes"]:
        if ch["table"] == "Schuldaten" and "PlaketteRechnungLaufendeNummer" in ch["set"]:
            r = c.execute("""SELECT s.PlaketteRechnungLaufendeNummer, strftime('%Y', sub.SubmissionDate)
                             FROM Schuldaten s JOIN Submissions sub ON sub.SchuldatenId = s.SchuldatenId
                             WHERE s.SchuldatenId = ? AND sub.SubmissionDate IS NOT NULL""", (ch["id"],)).fetchone()
            if r and r[0] is not None:
                freed.setdefault(r[1], []).append(r[0])
    for year, nums in freed.items():
        rest = c.execute(f"""SELECT MAX(s.PlaketteRechnungLaufendeNummer)
                             FROM Schuldaten s JOIN Submissions sub ON sub.SchuldatenId = s.SchuldatenId
                             WHERE s.PlaketteRechnungLaufendeNummer IS NOT NULL
                               AND s.PlaketteRechnungLaufendeNummer NOT IN ({','.join('?' * len(nums))})
                               AND strftime('%Y', sub.SubmissionDate) = ?""", (*nums, year)).fetchone()[0]
        if rest is None or rest <= max(nums):
            raise Stop(f"reuse guard: voiding {sorted(nums)} in {year} frees the highest number "
                       f"(highest left: {rest}); the next submission would reuse it. Wait until the year is over.")
        log(f"reuse guard ok: {year} frees {sorted(nums)}, highest left {rest}")


INVOICE_Q = """SELECT s.SchuldatenId, s.IsPlaketteAusgewaehlt, s.PlaketteRechnung, s.PlaketteRechnungLaufendeNummer, k.Kennzahl,
    (SELECT MIN(strftime('%Y', sub.SubmissionDate)) FROM Submissions sub
     WHERE sub.SchuldatenId = s.SchuldatenId AND sub.SubmissionDate IS NOT NULL)
    FROM Schuldaten s LEFT JOIN Schulkennzahlen k ON k.SchulkennzahlId = s.SchulkennzahlId
    WHERE s.PlaketteRechnung IS NOT NULL OR s.PlaketteRechnungLaufendeNummer IS NOT NULL"""


def invoice_problems(c):
    """Rows whose invoice is half set, has flag 0, or whose filename does not match year, number and
    Kennzahl; plus numbers used twice in one year."""
    bad, seen = set(), {}
    for sid, flag, name, nr, kz, year in c.execute(INVOICE_Q):
        if not (name and nr is not None and flag == 1 and year and name == f"{year[2:]}_ERG_{nr:03d}_{kz}.pdf"):
            bad.add(("row", sid))
        if nr is not None and year:
            seen.setdefault((year, nr), []).append(sid)
    bad |= {("duplicate", y, n) for (y, n), ids in seen.items() if len(ids) > 1}
    return bad


def apply_plan(db, plan):
    c = sqlite3.connect(db, isolation_level=None)
    try:
        for i, ch in enumerate(plan["changes"]):
            sets = ", ".join(f"{quote(k)} = ?" for k in ch["set"])
            c.execute("BEGIN")
            n = c.execute(f"UPDATE {quote(ch['table'])} SET {sets} WHERE {quote(ch['key'])} = ?",
                          (*ch["set"].values(), ch["id"])).rowcount
            if n != 1:
                c.execute("ROLLBACK")
                raise Stop(f"change {i}: UPDATE hit {n} rows, rolled back")
            c.execute("COMMIT")
            log(f"write ok: change {i}")
    finally:
        c.close()


def audit(before, after, plan):
    """Only the planned rows and columns differ, the values are the planned ones, and the file is sound."""
    a = sqlite3.connect(f"file:{before}?mode=ro", uri=True)
    b = sqlite3.connect(after)
    try:
        planned = {(ch["table"], ch["id"]): ch for ch in plan["changes"]}
        tables = [r[0] for r in a.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")]
        for t in tables:
            cols = [r[1] for r in a.execute(f"PRAGMA table_info({quote(t)})")]
            q = f"SELECT rowid, * FROM {quote(t)}"
            old = {r[0]: dict(zip(cols, r[1:])) for r in a.execute(q)}
            new = {r[0]: dict(zip(cols, r[1:])) for r in b.execute(q)}
            if old.keys() != new.keys():
                raise Stop(f"audit: rows added or removed in {t}")
            for rid in old:
                if old[rid] == new[rid]:
                    continue
                hit = next((ch for (tt, _), ch in planned.items() if tt == t and str(old[rid][ch["key"]]) == str(ch["id"])), None)
                if hit is None:
                    raise Stop(f"audit: unplanned change in {t} rowid {rid}")
                changed = {k for k in cols if old[rid][k] != new[rid][k]}
                if not changed <= set(hit["set"]):
                    raise Stop(f"audit: unplanned columns changed in {t} {hit['id']}: {sorted(changed - set(hit['set']))}")
                for k, v in hit["set"].items():
                    if new[rid][k] != v:
                        raise Stop(f"audit: {t}.{k} is {new[rid][k]!r}, plan says {v!r}")
        new_problems = invoice_problems(b) - invoice_problems(a)
        if new_problems:
            raise Stop(f"audit: invoice data inconsistent after the write: {sorted(new_problems)[:5]}")
        integrity = b.execute("PRAGMA integrity_check").fetchall()
        if integrity != [("ok",)]:
            raise Stop(f"audit: integrity_check {integrity}")
        fk = b.execute("PRAGMA foreign_key_check").fetchall()
        if fk:
            raise Stop(f"audit: foreign_key_check {fk[:5]}")
        b.execute("PRAGMA wal_checkpoint(TRUNCATE)")
        log("audit ok: only the planned rows and columns changed; integrity ok; no foreign key errors")
    finally:
        a.close()
        b.close()
    for side in ("-wal", "-shm"):
        if os.path.exists(after + side):
            os.remove(after + side)


# ---------- Azure, or a local stand-in ----------

class Azure:
    def __init__(self):
        self._token = None

    def token(self):
        if self._token is None:
            self._token = subprocess.run(
                ["az", "account", "get-access-token", "--resource", "https://management.azure.com",
                 "--query", "accessToken", "-o", "tsv"],
                check=True, capture_output=True, text=True).stdout.strip()
        return self._token

    def _req(self, method, name="", body=None, headers=None):
        h = {"Authorization": f"Bearer {self.token()}", **(headers or {})}
        req = urllib.request.Request(VFS + name, data=body, method=method, headers=h)
        try:
            with urllib.request.urlopen(req, timeout=300) as r:
                return r.status, r.read()
        except urllib.error.HTTPError as e:
            return e.code, e.read()

    def listing(self):
        status, body = self._req("GET")
        if status != 200:
            raise Stop(f"listing wwwroot: HTTP {status}")
        return {f["name"]: f.get("size", 0) for f in json.loads(body)}

    def download(self, dest, name=DB):
        status, body = self._req("GET", name)
        if status != 200:
            raise Stop(f"download {name}: HTTP {status}")
        with open(dest, "wb") as f:
            f.write(body)

    def delete(self, name):
        status, _ = self._req("DELETE", name, headers={"If-Match": "*"})
        if status not in (200, 204):
            raise Stop(f"delete {name}: HTTP {status}")

    def upload(self, src):
        with open(src, "rb") as f:
            status, _ = self._req("PUT", DB, body=f.read(), headers={"If-Match": "*"})
        if status not in (200, 201, 204):
            raise RuntimeError(f"upload: HTTP {status}")

    def state(self, action):
        subprocess.run(["az", "webapp", action, "-n", APP, "-g", RG], check=True, capture_output=True)
        log(f"az webapp {action}: done")

    def down(self, tries=24):
        """True once /health stops answering 200 after a stop."""
        for _ in range(tries):
            try:
                with urllib.request.urlopen(HEALTH, timeout=20) as r:
                    if r.status != 200:
                        return True
            except Exception:
                return True
            time.sleep(5)
        return False

    def healthy(self, tries=36):
        for _ in range(tries):
            try:
                with urllib.request.urlopen(HEALTH, timeout=20) as r:
                    if r.status == 200:
                        return True
            except Exception:
                pass
            time.sleep(5)
        return False


class Local:
    """Stands in for Azure: the 'live' DB is a local file, stop/start do nothing."""

    def __init__(self, path):
        self.path = os.path.abspath(path)

    def listing(self):
        d = os.path.dirname(self.path)
        base = os.path.basename(self.path)
        return {DB + n[len(base):]: os.path.getsize(os.path.join(d, n))
                for n in os.listdir(d) if n.startswith(base)}

    def download(self, dest, name=DB):
        shutil.copyfile(self.path + name[len(DB):], dest)

    def delete(self, name):
        os.remove(self.path + name[len(DB):])

    def upload(self, src):
        shutil.copyfile(src, self.path)

    def state(self, action):
        log(f"(local) {action}: nothing to do")

    def healthy(self, tries=0):
        return True

    def down(self, tries=0):
        return True


# ---------- the window ----------

def fetch(target, dest, running=False):
    """Download the DB. With the API stopped a non-empty -wal means an unclean stop: refuse.
    With the API running (check mode) the -wal is normal, so take it along for a read-only look."""
    files = target.listing()
    if DB not in files:
        raise Stop("no Guetesiegel.db in wwwroot")
    if files.get(DB + "-wal", 0) > 0:
        if not running:
            raise Stop("Guetesiegel.db-wal is not empty: the copy would be incomplete")
        target.download(dest + "-wal", DB + "-wal")
        log("API is running: took the -wal along for this read-only copy")
    target.download(dest)
    if os.path.getsize(dest) != files[DB]:
        raise Stop(f"download is {os.path.getsize(dest)} bytes, listing says {files[DB]}")
    log(f"downloaded {dest} md5 {md5(dest)}")
    return files


def run(plan_path, local):
    plan = load_plan(plan_path)
    target = Local(local) if local else Azure()
    log(f"window for {plan['ticket']}: {len(plan['changes'])} change(s), target {'local ' + local if local else APP}")

    download = os.path.join(WORK, "download.db")
    backup = os.path.join(WORK, "pre-writes.db")
    upload = os.path.join(WORK, "upload.db")

    stopped = False
    try:
        target.state("stop")
        stopped = True
        if not target.down():
            raise Stop("/health still answers 200 after the stop")
        files = fetch(target, download)
        shutil.copyfile(download, backup)
        os.chmod(backup, 0o444)
        check_plan(download, plan)
        shutil.copyfile(download, upload)
        apply_plan(upload, plan)
        audit(backup, upload, plan)
    except BaseException as e:  # also Ctrl+C: never leave the site stopped silently
        log(f"STOP before upload: {type(e).__name__}: {e}")
        if stopped:
            try:
                target.state("start")
                log("API started again with its original database" + ("" if target.healthy() else "; /health is NOT 200, check now"))
            except BaseException as e2:
                log(f"RESTART FAILED: {type(e2).__name__}: {e2}. The site is STOPPED; start it by hand. Live DB is untouched.")
        return 1

    # From here on the live file is being replaced.
    sent = md5(upload)
    try:
        for side in ("-wal", "-shm"):
            if DB + side in files:
                target.delete(DB + side)
                log(f"deleted stale {DB}{side}")
        target.upload(upload)
        log(f"uploaded md5 {sent}")
    except BaseException as e:
        log(f"UPLOAD FAILED: {type(e).__name__}: {e}. The API is still STOPPED and the live DB may be "
            f"damaged (sidecars already deleted). Upload the rollback file before any start: {backup} (md5 {md5(backup)})")
        return 2

    try:
        target.state("start")
        if not target.healthy():
            log("/health is NOT 200 after start. Check now; rollback file: " + backup)
            return 3
        log("/health 200")
        check = os.path.join(WORK, "re-download.db")
        target.download(check)
        got = md5(check)
        if got != sent:
            log(f"RE-DOWNLOAD MISMATCH: live md5 {got}, uploaded {sent}. Check now; rollback file: {backup}")
            return 4
    except BaseException as e:
        log(f"ERROR AFTER UPLOAD: {type(e).__name__}: {e}. The new DB is live but not confirmed, and the site "
            f"may still be stopped. Check now; rollback file: {backup}")
        return 5
    log(f"re-download md5 {got} matches the upload. Window done.")
    return 0


def check(plan_path, local):
    plan = load_plan(plan_path)
    dest = os.path.join(WORK, "check-copy.db")
    fetch(Local(local) if local else Azure(), dest, running=True)
    check_plan(dest, plan)
    log("plan checks out against a live copy (taken while the API was running)")
    return 0


if __name__ == "__main__":
    args = sys.argv[1:]
    if len(args) < 2 or args[0] not in ("check", "run"):
        sys.exit(__doc__)
    mode, plan_path = args[0], os.path.abspath(args[1])
    local = args[args.index("--local") + 1] if "--local" in args else None
    if mode == "run" and "--go" not in args:
        sys.exit("run needs --go: the user's go for this ticket")
    WORK = os.path.join(os.path.dirname(plan_path), f"window-{datetime.now():%Y-%m-%d-%H%M%S-%f}")
    os.makedirs(WORK)
    LOG = os.path.join(WORK, "window.log")
    try:
        sys.exit(check(plan_path, local) if mode == "check" else run(plan_path, local))
    except Stop as e:
        log(f"STOP: {e}")
        sys.exit(1)
