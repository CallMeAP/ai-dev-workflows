# bewegte-schule

Ein Claude-Code-Mod (Skin) für das Gütesiegel „Bewegte Schule Österreich“. Er zeigt über dem Prompt
eine Szene aus dem Schultag, im Desktop-Client dieselbe Szene hinter dem Chat (in den Markenfarben
Blau, Grün, Gelb, Rot, Magenta), in der Statuszeile den Countdown des laufenden Vergabezyklus und
auf Befehl die aktuellen Einreichungszahlen.

## Befehle

| Befehl | Wirkung |
|---|---|
| `/gs-skin` | Ein- und ausschalten (Umschalter): an, wenn er aus ist, sonst aus |
| `/gs-skin on` | Skin für diese Sitzung einschalten (Claim, Design, Szene nach Stundenplan) |
| `/gs-skin off` | Ausschalten; gibt den Claim frei und setzt das Design zurück |
| `/gs-skin next` | Nächste Szene (geht der Reihe nach durch alle 13), bleibt für die Sitzung |
| `/gs-skin list` | Alle Szenen, die aktuelle markiert |
| `/gs-skin preview <szene>` | Eine bestimmte Szene zeigen, z. B. `/gs-skin preview verleihung` |
| `/gs-skin stats` | Einreichungen einmal von der Gütesiegel-API abrufen (siehe Datenschutz) |
| `/gs-skin status` | Zustand, Szene, Zyklus, letzte Statistik |

`/gs-skin on` kehrt nach `next` oder `preview` zum Stundenplan zurück.

## Stundenplan (Wiener Zeit)

Schultage (Mo–Fr außerhalb der Ferien):

| Zeit | Szene |
|---|---|
| 06:30–07:45 | schulweg |
| 07:45–08:40 | klassenzimmer |
| 08:40–09:35 | bewegtes-lernen (Apr–Jun, Sep–Okt), sonst tanzpause |
| 09:35–09:55 | pausenhof |
| 09:55–10:50 | klassenzimmer |
| 10:50–11:45 | turnsaal; dienstags schwimmen; Jan–Mär mittwochs wintersportwoche |
| 11:45–12:00 | gesunde-jause |
| 12:00–13:00 | klassenzimmer |
| 13:00–15:00 | sportfest im Juni, wandertag im Mai/Sep/Okt, sonst turnsaal |
| 15:00–17:00 | schulweg |
| 17:00–06:30 | lehrerzimmer-nacht |

Wochenenden und Ferien: von 06:30 bis 18:00 alle 30 Minuten abwechselnd sportfest, wandertag,
schwimmen, wintersportwoche (nur Dez–Mär) und pausenhof; ab 18:00 bis 06:30 lehrerzimmer-nacht.

Die Ferien sind **nur ungefähr**: 24.12. bis 6.1. sowie Juli und August. Semester-, Oster- und
Herbstferien sowie Feiertage und die Unterschiede zwischen den Bundesländern sind nicht abgebildet.

`verleihung` erscheint 3 Minuten lang, wenn `/gs-skin stats` mehr Einreichungen im aktuellen Zyklus
findet als beim vorigen Abruf. Sie ist auch über `list` und `preview` erreichbar.

## Statuszeile

Nur solange dieser Skin den Claim hält, zum Beispiel:

```
Gütesiegel GSV NÖ/Wien 2026 · noch 0 T 8 Std 59 Min · seit 02.11.2026, Tag 40 · Stats 15:00: 4 eingereicht (2 heute), 1 pausiert
```

Nach dem Ende: `beendet am 11.12.2026 23:59`. Der Teil `Stats …` erscheint erst nach dem ersten
`/gs-skin stats`.

Der Zyklus ist in `hooks/cycle.ts` fest hinterlegt („4. GSV NÖ 2026, 1. GSV Wien 2026“,
02.11.2026 00:00 bis 11.12.2026 23:59:59). Für einen neuen Zyklus kann
`~/.claude/state/bewegte-schule/cycle.json` ihn überschreiben:

```json
{ "name": "5. GSV NÖ 2027", "short": "GSV NÖ 2027", "validFrom": "2027-03-01T00:00:00", "validTo": "2027-04-30T23:59:59" }
```

`name` muss exakt dem Namen des Vergabezyklus in der Datenbank entsprechen, sonst zählt die
Statistik nichts als „aktueller Zyklus“.

## Statistik und Datenschutz

- `/gs-skin stats` ruft **nur auf diesen Befehl** einmal
  `GET …/submissions?getOnlyFromCurrentVergabezyklus=true` auf der Gütesiegel-API auf (anonym,
  20 s Timeout). Nie beim Start, nie per Timer, nie ein anderer Endpunkt, nie ein POST.
- Die API liefert alle Anträge aller Zyklen mit Schuldaten. Der Mod zählt sie sofort im Speicher
  und behält **nur Zahlen**: eingereicht im aktuellen Zyklus, heute eingereicht (Wiener Datum),
  pausiert im aktuellen Zyklus, eingereicht in allen Zyklen, mit Plakette im aktuellen Zyklus und
  den Abrufzeitpunkt. Diese Zahlen liegen in `$.state` und `$.store`.
- Keine Zeilen, Schulnamen, Adressen, Mailadressen, GUIDs oder Fortsetzungslinks landen auf der
  Platte, im Store, im Log, in einem Toast oder in einer Szene.
- Tests verwenden ein gemocktes `$.http` mit erfundenen Daten.

## Laden

Den Ordner in `~/.claude/settings.json` unter `env.CLAUDE_CODE_PLUGIN_DIRS` ergänzen
(mehrere Ordner mit Doppelpunkt getrennt), zum Beispiel:

```json
{ "env": { "CLAUDE_CODE_PLUGIN_DIRS": "/home/alex/.claude/mods/seasons:/home/alex/.claude/mods/bewegte-schule" } }
```

Danach eine neue Sitzung starten und `/gs-skin` eingeben (noch einmal `/gs-skin` schaltet ihn aus). Zum Ausprobieren in nur einer
Sitzung geht auch `claude --plugin-dir /home/alex/.claude/mods/bewegte-schule`.

Prüfen:

```
claude plugin validate /home/alex/.claude/mods/bewegte-schule
claude plugin test /home/alex/.claude/mods/bewegte-schule
```

## Szenen bauen

Jede Szene hat ihren eigenen Ordner `hooks/scenes/<id>/` mit `band.tsx` (Terminal), `backdrop.ts`
(Desktop, mit `alt`) und `band.test.tsx`. Bis eine Szene gebaut ist, zeigt sie einen Platzhalter.
`hooks/scenes/types.ts`, `cells.ts` und `check.ts` sind gemeinsam und bleiben unverändert;
`registry.ts` muss für eine neue Szene nicht geändert werden.

## Weitere Skin-Mods / other sessions

Mehrere Skins und mehrere Claude-Sitzungen laufen nebeneinander nach den Regeln in
[`/home/alex/.claude/mods/SKINS.md`](/home/alex/.claude/mods/SKINS.md). Kurz:

1. Jeder Skin hat seinen eigenen Ordner unter `~/.claude/mods/<name>/`; fremde Ordner (auch
   `seasons`) werden nie geändert, nur kopiert, nie über Ordnergrenzen importiert. Eigene Dateien
   liegen unter `~/.claude/state/<name>/`.
2. Plugin-Name, Befehl, Statuszeilen-Präfix und State-Ordner sind eindeutig und in der Tabelle in
   SKINS.md eingetragen (hier: `bewegte-schule`, `/gs-skin`, `Gütesiegel`, `~/.claude/state/bewegte-schule/`).
3. Pro Sitzung gibt es eine Claim-Datei `~/.claude/state/skins/<sessionId>.json` mit
   `{ "skin": "<name>" | null, "since": <ms> }`. Ohne Datei oder mit `null` zeichnet nur der
   Standard-Skin `seasons`. Einschalten (nur auf Befehl): Claim schreiben, `$.theme.set`, zeichnen.
   Ausschalten (nur auf Befehl): eigenen Claim auf `null` setzen, `$.theme.clear()`. Beim
   Sitzungsstart oder Reload wird der Claim nur gelesen, nie gelöscht.
4. Nennt der Claim einen anderen Skin, gibt dieser Skin nach: keine Zeile über dem Prompt, kein
   `$.theme.set`, keine Statuszeile (einmal geleert); Befehle antworten weiter. Gelesen wird beim
   Start, bei jedem `/…`-Befehl und mindestens alle 30 s. Solange dieser Skin den Claim hält,
   blendet ein `AbovePromptList`-Hook die Zeile von `seasons` aus.
5. GNOME-Hintergrundbild und dessen Timer gehören `seasons`. Produktivsysteme nur lesend, nur auf
   ausdrücklichen Befehl, keine Hintergrundabfragen, keine Zugangs- oder Personendaten speichern.
6. Neue Skins tragen eine Zeile in die Registry-Tabelle ein und ändern keine andere.

Weil jede Sitzung ihre eigene Claim-Datei hat, kann eine Sitzung `bewegte-schule` und eine andere
gleichzeitig `seasons` zeigen.
