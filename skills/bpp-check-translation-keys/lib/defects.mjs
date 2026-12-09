// Defects that can be seen in the stores themselves, without looking at any usage.
import { placeholders } from './stores.mjs'

// German words that are not also English words (no "die", "was", "war", "in", "an", "hat", "so", "also").
const DE_WORDS = new Set(('der das und oder nicht für mit ist sind wird werden wurde wurden bitte kein keine keinen eine einen einem einer ' +
  'dem vom zum zur auf aus bei nach über unter zwischen durch ohne noch auch nur schon sehr mehr wenn dass weil aber sowie bzw ' +
  'ihr ihre ihren ihrem ihrer sie wir uns haben kann können muss müssen soll sollen neu neue neuer neuen ändern hinzufügen löschen ' +
  'speichern abbrechen bearbeiten anzeigen auswählen hochladen herunterladen fehler erfolgreich nachricht aufgabe vertrag ' +
  'schaden kunde kunden makler antrag angebot dokument dokumente unterschrift erinnerung bestätigen weiter zurück schließen ' +
  'öffnen suchen wählen eingeben prüfen senden erstellen aktualisieren hinterlegt erhalten liegt vor wurde heute gestern morgen ' +
  'jahr jahre monat monate tag tage woche wochen stunde stunden uhr zahlung betrag prämie summe gesamt alle keine jetzt hier ' +
  'ihres ihnen einstellungen übersicht verfügbar erforderlich ungültig vorhanden möglich bereits').split(/\s+/))

export function looksGerman(text) {
  const s = String(text)
  if (/[äöüÄÖÜß]/.test(s)) return true
  const words = s.toLowerCase().match(/[a-zäöüß]+/g) || []
  for (const w of words) {
    if (DE_WORDS.has(w)) return true
    if (w.length >= 7 && /(ung|ungen|keit|heit|schaft|ieren|lich|isch|icht|gung)$/.test(w)) return true
    if (/versicher|vertrag|schaden|kunden|makler|polizz|antrag|unterlag|bestätig|erforder|hinzuf|aktualis/.test(w)) return true
  }
  return false
}

// Longest strictly increasing subsequence over code-point order: members outside it are the ones to move.
function outOfOrder(keys) {
  const tails = []; const tailIdx = []; const prev = new Array(keys.length).fill(-1)
  for (let i = 0; i < keys.length; i++) {
    let lo = 0; let hi = tails.length
    while (lo < hi) { const mid = (lo + hi) >> 1; if (tails[mid] < keys[i]) lo = mid + 1; else hi = mid }
    tails[lo] = keys[i]; tailIdx[lo] = i
    prev[i] = lo > 0 ? tailIdx[lo - 1] : -1
  }
  const keep = new Set()
  for (let i = tailIdx[tails.length - 1]; i !== undefined && i >= 0; i = prev[i]) keep.add(i)
  return keys.map((k, i) => (keep.has(i) ? null : k)).filter(Boolean)
}

// store: { id, sorted, langs: { de: parsed, en: parsed } }; returns { findings, flags }
//   findings: [{class, store, key, lang, line, detail, fixable}]
//   flags:    Map key -> [flag]   (hints handed to the reading agents)
export function storeDefects(store) {
  const findings = []; const flags = new Map()
  const flag = (key, f) => { if (!flags.has(key)) flags.set(key, []); if (!flags.get(key).includes(f)) flags.get(key).push(f) }
  const add = (cls, key, lang, line, detail, fixable = 'no') => findings.push({ class: cls, store: store.id, key, lang, line, detail, fixable })
  const eff = {}
  for (const lang of ['de', 'en']) {
    const parsed = store.langs[lang]
    const map = new Map()
    for (const m of parsed.members) if (m.type === 'string') map.set(m.key, m)
    for (const l of parsed.leaves) map.set(l.key, { key: l.key, value: l.value, locked: true, line: 0 })
    eff[lang] = map

    for (const key of parsed.duplicates) {
      const occ = parsed.members.filter((m) => m.key === key)
      const differing = new Set(occ.map((m) => m.value)).size > 1
      add('duplicate-key', key, lang, occ[0].line,
        `defined ${occ.length} times (lines ${occ.map((m) => m.line).join(', ')})${differing ? ' with different values; parsers keep the last one' : ''}`, 'mechanical')
    }
    const lower = new Map()
    for (const key of map.keys()) { const l = key.toLowerCase(); if (!lower.has(l)) lower.set(l, []); lower.get(l).push(key) }
    for (const group of lower.values()) if (group.length > 1 && lang === 'de') add('case-twin', group[0], '', map.get(group[0]).line, `keys differ only in case: ${group.join(' / ')}`)

    for (const [key, m] of map) {
      if (m.value.trim() === '') add('empty-value', key, lang, m.line, 'empty text', m.locked ? 'no' : 'llm')
      else if (m.value !== m.value.trim()) add('edge-whitespace', key, lang, m.line, `leading or trailing space: ${JSON.stringify(m.value.slice(0, 60))}`)
      const last = key.split('.').pop()
      if (key.includes('.') && m.value === last && /[a-z][A-Z]/.test(last)) add('value-is-key-segment', key, lang, m.line, `text is the key's last segment "${last}"`, 'llm')
    }
    if (store.sorted) {
      const keys = parsed.members.map((m) => m.key)
      for (const key of outOfOrder(keys)) add('sort-order', key, lang, parsed.members.find((m) => m.key === key).line, 'out of code-point order', 'mechanical')
    }
  }

  for (const [key, d] of eff.de) {
    const e = eff.en.get(key)
    if (!e) { add('key-only-in-de', key, 'en', d.line, 'key exists in de but not in en', 'llm'); continue }
    const de = d.value; const en = e.value
    if (de.trim() === '' || en.trim() === '') { flag(key, 'empty'); continue }
    if (de === en) {
      if (looksGerman(de)) { add('en-german', key, 'en', e.line, `en is the German text: ${JSON.stringify(en.slice(0, 80))}`, 'llm'); flag(key, 'en-german') } else flag(key, 'identical')
    } else if (/[äöüÄÖÜß]/.test(en)) { add('en-mixed', key, 'en', e.line, `en contains German characters: ${JSON.stringify(en.slice(0, 80))}`, 'llm'); flag(key, 'en-mixed') }
    const pd = placeholders(de); const pe = placeholders(en)
    if (pd.join('|') !== pe.join('|')) { add('placeholder-mismatch', key, 'en', e.line, `de has [${pd.join(' ')}], en has [${pe.join(' ')}]`, 'llm'); flag(key, 'placeholder') }
    if (de.length >= 20) { const r = en.length / de.length; if (r < 0.4 || r > 2.5) flag(key, 'length') }
    const end = (s) => (/[.!?:…]$/.exec(s.trim()) || [''])[0]
    if (end(de) !== end(en)) flag(key, 'punctuation')
  }
  for (const [key, e] of eff.en) if (!eff.de.has(key)) add('key-only-in-en', key, 'de', e.line, 'key exists in en but not in de', 'llm')
  // keys that exist as a container (nested object, array): present, but not a text
  const containers = new Set()
  for (const lang of ['de', 'en']) for (const m of store.langs[lang].members) if (m.type !== 'string') containers.add(m.key)
  return { findings, flags, eff, containers }
}
