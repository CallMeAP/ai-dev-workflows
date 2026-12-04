// One chat case as a new session on the demo agent: POST /api/agent-session {title, backofficeGroupId}, then every turn over
// SignalR long polling. A write card (ReceiveConfirmationRequest) ends the turn as "card"; the case's "decide" list answers the
// cards in order over REST (POST .../pending/{id}/decision), and the decision's finalText is recorded.
// Usage: node chat-case.mjs <cookie-jar> <case.json> <out.json>     env AGENT_URL, SELFTEST_TAG (title prefix), SELFTEST_RUN_ID ({{RUN}}),
//   SELFTEST_GROUP_<name> (repo fixtures' session.group)
// Case "turnGapSeconds": at least that many seconds between the end of a turn and the next message (long chats: stays under the
// Qwen prompts-per-minute cap). Each turn keeps its turnId and chip sources; at the end the session's stored messages are kept as
// "messages" (role, turnId, content length, inContext, chip sources; no text) for the long-chat notice check (D-1106).
// Never prints the cookie.
import { readFileSync, writeFileSync } from 'node:fs';
const [jar, caseFile, outFile] = process.argv.slice(2);
const base = process.env.AGENT_URL ?? 'http://localhost:6253';
const run = process.env.SELFTEST_RUN_ID ?? 'run';
const sub = s => (s ?? '').replaceAll('{{RUN}}', run);
const c = JSON.parse(readFileSync(caseFile, 'utf8'));
const line = readFileSync(jar, 'utf8').split('\n').find(l => l.includes('brokernet-auth-token'));
if (!line) { console.error('no auth cookie in jar'); process.exit(4); }
const f = line.split('\t'); const H = { cookie: `${f[5]}=${f[6]}` };
const RS = '\x1e'; const t0 = Date.now();
// group: the case's groupId, or a repo fixture's session.group name ("G1") resolved through env SELFTEST_GROUP_<name>
const gname = c.session?.group ?? null;
const groupId = c.groupId ?? (gname ? process.env[`SELFTEST_GROUP_${gname}`] ?? null : null);
const res = { id: c.id, suite: c.suite ?? null, startedAt: new Date().toISOString(), group: groupId, turns: [], cards: [], decisions: [] };
const save = () => writeFileSync(outFile, JSON.stringify(res, null, 1));
if (gname && !groupId) { res.error = `session.group ${gname}: set SELFTEST_GROUP_${gname} in selftest.env`; save(); process.exit(4); }
const s = await fetch(`${base}/api/agent-session`, { method: 'POST', headers: { ...H, 'content-type': 'application/json' },
  body: JSON.stringify({ title: `${process.env.SELFTEST_TAG ?? 'selftest'} ${c.id}`, backofficeGroupId: groupId }) });
const sbody = await s.text(); res.sessionStatus = s.status;
if (s.status !== 201 && s.status !== 200) { res.error = sbody.slice(0, 500); save(); process.exit(4); }
res.sessionId = JSON.parse(sbody).id;
const n = await (await fetch(`${base}/agent-hub/negotiate?negotiateVersion=1`, { method: 'POST', headers: H })).json();
const url = `${base}/agent-hub?id=${encodeURIComponent(n.connectionToken)}`;
await fetch(url, { method: 'POST', headers: H, body: JSON.stringify({ protocol: 'json', version: 1 }) + RS });
const END = ['ReceiveTurnDone', 'ReceiveTurnError', 'ReceiveError', 'ReceiveTurnReauthRequired', 'ReceiveCancelled', 'ReceiveConfirmationRequest'];
let pending = null; const events = [];
(async () => {
  for (;;) {
    const r = await fetch(url, { headers: H }); if (r.status !== 200) { events.push(['poll', r.status]); break; }
    for (const m of (await r.text()).split(RS).filter(Boolean)) {
      const o = JSON.parse(m);
      if (o.type !== 1 || o.target === 'ReceiveTurnToken') continue;
      events.push([((Date.now() - t0) / 1000).toFixed(1), o.target, JSON.stringify(o.arguments).slice(0, 600)]);
      if (o.target === 'ReceiveConfirmationRequest') res.cards.push(o.arguments[0]);
      if (END.includes(o.target) && pending) { const p = pending; pending = null; p({ target: o.target, arg: o.arguments[0] }); }
    }
  }
})();
// garbage suite: "chatTextRepeat": n sends chatText n times in one message (huge input)
const first = c.chatTextRepeat ? Array(c.chatTextRepeat).fill(c.chatText).join(' ') : c.chatText;
const texts = [first, ...(c.followUps ?? []).map(x => x.text)].map(sub);
const switches = [null, ...(c.followUps ?? []).map(x => x.switchTo ?? null)];
const decide = [...(c.decide ?? [])];
let inv = 1;
const sleep = ms => new Promise(r => setTimeout(r, ms));
// polls GET .../turns until the newest turn has a status other than "running" (max 10 s); returns the ms waited, -1 on timeout
async function waitTurnEnded() {
  const w0 = Date.now();
  while (Date.now() - w0 < 10000) {
    const r = await fetch(`${base}/api/agent-session/${res.sessionId}/turns`, { headers: H });
    const list = r.status === 200 ? await r.json() : [];
    const st = list.length ? list[list.length - 1].status : null;
    if (st && st !== 'running') return Date.now() - w0;
    await sleep(250);
  }
  return -1;
}
let lastEnd = 0;
for (const [k, text] of texts.entries()) {
  const gap = (c.turnGapSeconds ?? 0) * 1000 - (Date.now() - lastEnd);
  if (k > 0 && gap > 0) await sleep(gap);
  // model-switch suite: {"switchTo": {"provider": "openai-codex", "model": "gpt-6-astra"}} on a follow-up switches the session first
  // (PATCH /api/agent-session/{id}/provider, only on builds that have the mid-session switch)
  if (switches[k]) {
    const r = await fetch(`${base}/api/agent-session/${res.sessionId}/provider`, { method: 'PATCH', headers: { ...H, 'content-type': 'application/json' },
      body: JSON.stringify(switches[k]) });
    res.switches = [...(res.switches ?? []), { before: k, http: r.status, body: (await r.text()).slice(0, 300) }];
    if (r.status !== 200) break;
  }
  const ts = Date.now();
  const done = new Promise(r => { pending = r; });
  await fetch(url, { method: 'POST', headers: H, body: JSON.stringify({ type: 1, invocationId: String(inv++), target: 'SendMessage', arguments: [res.sessionId, text] }) + RS });
  const out = await Promise.race([done, new Promise(r => setTimeout(() => r({ target: 'TIMEOUT' }), 300000))]);
  const end = out.target === 'ReceiveConfirmationRequest' ? 'card' : out.target;
  res.turns.push({ text, end, finalText: out.arg?.finalText ?? null, pendingId: out.arg?.pendingId ?? null, turnId: out.arg?.turnId ?? null,
    options: (out.arg?.options ?? []).map(o => ({ source: o?.source ?? null, label: o?.label ?? null })),
    error: ['ReceiveTurnDone', 'ReceiveConfirmationRequest'].includes(out.target) ? null : JSON.stringify(out.arg ?? null).slice(0, 500), seconds: (Date.now() - ts) / 1000 });
  // answer every card of this turn that the case has a decision for; the continuation runs server-side and its text comes back in the body
  while (end === 'card' && decide.length && res.cards.length > res.decisions.length) {
    const card = res.cards[res.decisions.length]; const d = decide.shift();
    // the card event comes before the turn releases the session lease, so a decision sent at once got 409 session_busy (row 19);
    // wait (max 10 s) until the newest turn row has an end status, then retry a session_busy up to 5 times, 1 s apart
    const waitedMs = await waitTurnEnded();
    let r, body, j, attempts = 0;
    for (;;) {
      attempts++;
      r = await fetch(`${base}/api/agent-session/${res.sessionId}/pending/${card.pendingId}/decision`, { method: 'POST',
        headers: { ...H, 'content-type': 'application/json' }, body: JSON.stringify({ approved: !!d.approve, reason: d.reason ?? null }) });
      body = await r.text(); j = null; try { j = JSON.parse(body); } catch { /* not json */ }
      if (r.status !== 409 || j?.code !== 'session_busy' || attempts > 5) break;
      await sleep(1000);
    }
    res.decisions.push({ pendingId: card.pendingId, approve: !!d.approve, http: r.status, status: j?.status ?? null, finalText: j?.finalText ?? null,
      raw: j ? (r.status === 409 ? body.slice(0, 300) : null) : body.slice(0, 300), code: j?.code ?? null, attempts, waitedMs });
    await new Promise(r2 => setTimeout(r2, 1500));
  }
  lastEnd = Date.now();
  if (!['ReceiveTurnDone', 'ReceiveConfirmationRequest'].includes(out.target)) break;
}
try {
  const mr = await fetch(`${base}/api/agent-session/${res.sessionId}/messages?limit=100`, { headers: H });
  if (mr.status === 200) res.messages = (await mr.json()).map(m => ({ role: m.role, turnId: m.turnId ?? null, contentKind: m.contentKind,
    len: (m.content ?? '').length, inContext: m.inContext, sources: (m.options ?? []).map(o => o?.source ?? null) }));
  else res.messagesStatus = mr.status;
} catch (e) { res.messagesStatus = String(e).slice(0, 200); }
res.events = events; save();
await fetch(url, { method: 'DELETE', headers: H });
process.exit(0);
