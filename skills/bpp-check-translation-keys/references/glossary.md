# Glossary and tone for BPP texts

German is the source language, written in **Austrian German**. English is the translation. The readers of the
cockpit are insurance brokers; the readers of the Kundenportal, the app, push notifications and most mails are
their customers.

## Tone

- German addresses the reader with **Sie** (capitalised), never du. English uses a neutral "you".
- Short, factual UI language. Buttons are verbs or nouns without a full stop; messages are full sentences.
- Keep placeholders exactly: `{{name}}`, `{name}`, `{0}`. A placeholder may move inside the sentence, it never
  disappears or changes its name.

## Austrian German is correct

`Polizze` (not Police), `Jänner` (not Januar), `Schadensmeldung`, `Offert` (not Angebot, where the files use it),
`Prämie`, `Selbstbehalt`, `Kennzeichen`, `Lenker`, `Zulassungsschein`, `heuer`. Do not "correct" these.

## Terms

What the two JSON stores use today (counted on `development`, 2026-12-03: pairs whose German text contains the
term). A text that follows this table is not a finding.

| German | English | Use in the stores |
|---|---|---|
| Polizze | policy | 46 of 48 |
| Makler, Versicherungsmakler | broker, insurance broker | 167 of 169 |
| Kunde | customer | 316 of 322; not "client" |
| Vertrag | contract | 154 of 158; "policy" only where the German says Polizze |
| Selbstbehalt | deductible | 62 of 62 |
| Prämie | premium | 56 of 70 |
| Versicherungsnehmer | policyholder | 15 of 15 |
| Versicherer | insurer | 54 of 58 |
| Vollmacht | power of attorney | 4 of 4 |
| Unterschrift | signature | 97 of 98 |
| Jahresgespräch | annual review | 31 of 31 |
| Ansprechperson | contact person | 12 of 15 |
| Beratungsprotokoll | consultation protocol | 17 of 17 |
| Kundenportal | customer portal | 12 of 15; the product name may stay "Kundenportal" |
| Schaden | claim (the case), damage (the physical damage) | claim 60, damage 27: both are right, by meaning |
| Wünsche und Bedürfnisse | wishes and needs | German-only content is accepted there |

## Not settled (report, never fix automatically)

The files translate these in more than one way. A reader reports the inconsistency; which word is right is a
decision for the team, and until it is taken neither rendering is an error.

| German | Seen in the files |
|---|---|
| Offert | store A: "offer" 113, "quote" 16; store S: "quote" 3 |
| Sparte | "line" 40, "division" 8, "category" 8 |
| Maklervertrag | "broker contract" 22, "brokerage contract" 14, "brokerage agreement" 5, "broker agreement" 5 |

## Proper names stay as they are

Insurer names (`Wiener Städtische`, `Nürnberger`, `R+V Allgemeine Versicherung`), product names (`g&o`, `STELLA`,
`Callidus`, `VERA`, `cheggnet`), and Austrian institutions (`ID Austria`, `SVA`).
