# shellcheck shell=bash
# Builds throwaway git repos with an origin/development ref, one known case per rule of the collector.
# The fixtures live inside this script and are written at run time; none of them contains a skill placeholder.
# Usage: . fixtures.sh; build_fixtures <root>

_commit() { # <repo dir>
  git -C "$1" add -A >/dev/null
  git -C "$1" -c user.name=t -c user.email=t@example.invalid commit -q -m fixture --allow-empty
  git -C "$1" update-ref refs/remotes/origin/development HEAD
}
_repo() { mkdir -p "$1"; git -C "$1" init -q 2>/dev/null; git -C "$1" symbolic-ref HEAD refs/heads/development; }
_w() { mkdir -p "$(dirname "$1")"; cat > "$1"; }

build_fixtures() {
  local R=$1 d
  for d in brokernet-cockpit-ui brokernet-onboarding-ui callidus-bvs-ui bpp-stella-ui brokernet-document-cms bpp-backend \
           bpp-shared bpp-auth bpp-file bpp-stella bpp-push bpp-mail bpp-cypress; do _repo "$R/$d"; echo "$d" > "$R/$d/README.md"; done

  # ---- store A: BOM, a duplicate with two values, a nested object ------------------------------------------------
  local A="$R/bpp-backend/BPP.Backend.NET/BPP.Backend.NET.App/wwwroot/i18n"; mkdir -p "$A"
  { printf '\xef\xbb\xbf'; cat <<'JSON'
{
  "shared.save": "Speichern",
  "shared.cancel": "Abbrechen",
  "shared.ok": "OK",
  "person.name": "Name",
  "person.first": "Vorname",
  "person.last": "Nachname",
  "dup.key": "Erster Wert",
  "claim.empty": "",
  "claim.german": "Schaden wurde gemeldet",
  "claim.amount": "Betrag {{ amount }}",
  "claim.space": "Schaden ",
  "insuranceCompany.wiener": "Wiener Städtische",
  "wishesAndNeeds.title": "Wünsche und Bedürfnisse",
  "boatType.segelboot": "Segelboot",
  "boatType.kanu": "Kanu",
  "deadType.one": "Eins",
  "fam.a.x": "FX",
  "fam.a.y": "FY",
  "tpl.one.title": "T1",
  "tpl.two.title": "T2",
  "cst.forOne": "C1",
  "cst.stand.a": "CA",
  "error.contract.locked": "Vertrag gesperrt",
  "error.unreferenced": "Nie benutzt",
  "enum.pinned": "Gepinnt",
  "pdf.title": "PDF Titel",
  "test.only": "Nur im Test",
  "stella.only": "Nur Stella",
  "dead.key": "Tot",
  "header.title": "Kopf",
  "toast.saved": "Gespeichert",
  "tern.yes": "Ja",
  "tern.no": "Nein",
  "split.key": "Geteilt",
  "call.key": "Aufruf",
  "UNDOTTED": "Ohne Punkt",
  "Case.Twin": "A",
  "case.twin": "B",
  "notification.title": "Titel",
  "primeng": {
    "dayNames": {
      "0": "So",
      "1": "Mo"
    }
  },
  "dup.key": "Zweiter Wert"
}
JSON
  } > "$A/de.json"
  { printf '\xef\xbb\xbf'; cat <<'JSON'
{
  "shared.save": "Save",
  "shared.cancel": "Cancel",
  "shared.ok": "OK",
  "person.name": "Name",
  "person.first": "First name",
  "person.last": "Last name",
  "dup.key": "First value",
  "claim.empty": "Empty claim",
  "claim.german": "Schaden wurde gemeldet",
  "claim.amount": "Amount",
  "claim.space": "Claim",
  "insuranceCompany.wiener": "Wiener Städtische",
  "wishesAndNeeds.title": "Wünsche und Bedürfnisse",
  "boatType.segelboot": "Sailing boat",
  "boatType.kanu": "Canoe",
  "deadType.one": "One",
  "fam.a.x": "FX",
  "fam.a.y": "FY",
  "tpl.one.title": "T1",
  "tpl.two.title": "T2",
  "cst.forOne": "C1",
  "cst.stand.a": "CA",
  "error.contract.locked": "Contract locked",
  "error.unreferenced": "Never used",
  "enum.pinned": "Pinned",
  "pdf.title": "PDF title",
  "test.only": "Only in a test",
  "stella.only": "Stella only",
  "dead.key": "Dead",
  "header.title": "Header",
  "toast.saved": "Saved",
  "tern.yes": "Yes",
  "tern.no": "No",
  "split.key": "Split",
  "call.key": "Call",
  "UNDOTTED": "No dot",
  "Case.Twin": "A",
  "case.twin": "B",
  "notification.title": "Title",
  "primeng": {
    "dayNames": {
      "0": "Su",
      "1": "Mo"
    }
  },
  "dup.key": "Second value"
}
JSON
  } > "$A/en.json"

  # ---- bpp-backend C#: key class (nested), a log-key file, an enum with pinned keys, prose, mail commands --------
  _w "$R/bpp-backend/Common/Consts/CommonBackendErrorKeys.cs" <<'CS'
namespace X;
public static class CommonBackendErrorKeys
{
    #region Contract
    public static class Contract
    {
        public const string Locked        = "error.contract.locked";
        public const string Unreferenced  = "error.unreferenced";
    }
    #endregion
}
CS
  _w "$R/bpp-backend/Common/Consts/LogKeys.cs" <<'CS'
public static class LogKeys
{
    public const string ContractId = "bpp.contract.id";
    public const string Query = "db.query.text";
    public const string Url = "url.full";
}
CS
  _w "$R/bpp-backend/Contract/ContractService.cs" <<'CS'
public class ContractService
{
    public void A() { throw new BrokerException(CommonBackendErrorKeys.Contract.Locked); }
    public void B() { throw new BrokerException("Das ist ein Satz für den Benutzer."); }
    public void C() { throw new BrokernetServiceException("Interner Text ohne Wirkung."); }
    public void D()
    {
        SendDueEmailCommand command = new()
        {
            MailTo = to,
            Locale = isGerman
                ? SendDueEmailCommandLocale.De
                : SendDueEmailCommandLocale.En,
            MailSubject = subject,
        };
        var fixedCommand = new SendFixedEmailCommand { MailTo = to, Locale = SendFixedEmailCommandLocale.De, MailSubject = "Fix" };
    }
}
public sealed record Dto([Range(1900, 2100, ErrorMessage = "Das Jahr muss zwischen 1900 und 2100 liegen.")] int Year);
CS
  _w "$R/bpp-backend/Common/Enums/PinnedEnum.cs" <<'CS'
public enum PinnedEnum
{
    [TranslocoKey("enum.pinned")]
    One,
    [TranslocoKey("enum.absent")]
    Two
}
CS
  _w "$R/bpp-backend/Common/Enums/BoatType.cs" <<'CS'
public enum BoatType
{
    Segelboot,
    Kanu,
    #region later
    Neu,
    #endregion
    Zille
}
CS

  # ---- cockpit ---------------------------------------------------------------------------------------------------
  local C="$R/brokernet-cockpit-ui/src/app"
  _w "$C/a.component.html" <<'HTML'
<h1>{{ 'shared.save' | transloco }}</h1>
<p>{{ 'split.key'
   | transloco }}</p>
<span>{{ (flag ? 'tern.yes' : 'tern.no') | transloco }}</span>
<app-page-header title="header.title"></app-page-header>
<app-page-header [title]="'person.first'"></app-page-header>
<div [title]="notification.title"></div>
<p>Fest verdrahteter Text</p>
<button aria-label="Menü öffnen"></button>
<p>{{ 'cockpit.missingPipe' | transloco }}</p>
@if (count > 0) { <b>{{ 'shared.ok' | transloco }}</b> }
<!-- A comment With Capital Words is not text -->
HTML
  _w "$C/page-header.component.ts" <<'TS'
import { Component, input, InputSignal } from '@angular/core';
@Component({
  selector: 'app-page-header',
  templateUrl: './page-header.component.html',
})
export class PageHeaderComponent {
  public readonly title: InputSignal<string> = input.required<string>();
}
TS
  _w "$C/page-header.component.html" <<'HTML'
<h1>{{ title() | transloco }}</h1>
HTML
  _w "$C/a.component.ts" <<'TS'
const OPTIONS = [{ labelKey: 'person.name' }, { titleKey: 'person.missingOne' }];
const STORAGE_KEY = 'person.lastHint';
export class AComponent {
  public run(suffix: string, kind: string, s: string, x: BoatType): void {
    this.translocoService.translate('call.key');
    this.notify('toast.saved');
    const fam = 'fam.a.' + suffix;
    const t = `tpl.${kind}.title`;
    const a = `${KEY}.forOne`;
    const b = `${KEY}.stand.${s}`;
    this.notificationService.showError('raw.key.shown');
    this.notificationService.showError('Kein Kunde ausgewählt');
    const m = BoatTypeTranslocoMap[x];
    this.translocoService.selectTranslateObject('primeng');
  }
  private notify(key: string): void {
    this.toast.show(this.translocoService.translate(key));
  }
}
const KEY = 'cst';
TS
  _w "$C/a.component.spec.ts" <<'TS'
it('pins', () => { expect(text).toBe('test.only'); });
TS
  _w "$C/wishes-and-needs/wn.component.html" <<'HTML'
<p>Deutscher Text im Fragebogen</p>
HTML
  mkdir -p "$C/api/backend/model"
  printf 'export enum BoatType {\r\n  Segelboot = %s,\r\n  Kanu = %s,\r\n  Neu = %s\r\n}\r\n\r\n    export const BoatTypeTranslocoMap: Record<BoatType, string> = {\r\n    [BoatType.Segelboot]: %s,\r\n    [BoatType.Kanu]: %s,\r\n    [BoatType.Neu]: %s\r\n};\r\n' \
    "'Segelboot'" "'Kanu'" "'Neu'" "'boatType.segelboot'" "'boatType.kanu'" "'boatType.neu'" > "$C/api/backend/model/boat-type.model.ts"
  _w "$C/api/backend/model/dead-type.model.ts" <<'TS'
export enum DeadType { One = 'One' }
    export const DeadTypeTranslocoMap: Record<DeadType, string> = {
    [DeadType.One]: 'deadType.one'
};
TS

  # ---- store S (sorted, one inversion, an array leaf) and the stella frontends -------------------------------------
  local S="$R/bpp-stella-ui/projects/bpp-stella-common/src/lib/i18n"
  _w "$S/de.json" <<'JSON'
{
  "app.title": "Titel",
  "app.zeta": "Zeta",
  "app.alpha": "Alpha",
  "gender.male": "Männlich",
  "primeng.dayNames": [
    "So",
    "Mo"
  ],
  "stella.error.known": "Bekannt"
}
JSON
  _w "$S/en.json" <<'JSON'
{
  "app.title": "Title",
  "app.zeta": "Zeta",
  "app.alpha": "Alpha",
  "gender.male": "Male",
  "primeng.dayNames": [
    "Su",
    "Mo"
  ],
  "stella.error.known": "Known"
}
JSON
  _w "$R/bpp-stella-ui/projects/bpp-stella-common/src/api/stella/model/gender.model.ts" <<'TS'
export enum Gender { Male = 'Male' }
    export const GenderTranslocoMap: Record<Gender, string> = /* @__PURE__ */ (() => ({
    [Gender.Male]: 'gender.male',
}))();
TS
  _w "$R/bpp-stella-ui/projects/bpp-stella-app/src/app/y.component.ts" <<'TS'
export class Y {
  public async run(g: Gender): Promise<void> {
    await this.toastService.presentToastAsync('app.title');
    await this.toastService.presentToastAsync('Hallo Welt', false);
    const label = GenderTranslocoMap[g];
    this.transloco.selectTranslateObject('primeng');
  }
}
TS
  _w "$R/bpp-stella-ui/projects/bpp-stella-web/src/app/x.component.html" <<'HTML'
<p>{{ 'stella.only' | transloco }}</p>
<p>{{ 'app.zeta' | transloco }} {{ 'app.alpha' | transloco }}</p>
HTML

  # ---- bpp-stella C#: a struct of key consts ---------------------------------------------------------------------
  _w "$R/bpp-stella/API/Consts/StellaConsts.cs" <<'CS'
public struct StellaConsts
{
    public const string KnownKey = "stella.error.known";
    public const string MissingKey = "stella.error.missing";
}
CS
  _w "$R/bpp-stella/API/Services/S.cs" <<'CS'
public class S { void A() { throw new BrokerException(StellaConsts.KnownKey); } void B() { throw new BrokerException(StellaConsts.MissingKey); } }
CS

  # ---- store P: resx and its key consts ----------------------------------------------------------------------------
  local P="$R/bpp-push/BPP.Push.NET/BPP.Push.NET.API"
  for l in de en; do
    { printf '\xef\xbb\xbf<?xml version="1.0" encoding="utf-8"?>\n<root>\n'
      printf '  <data name="notification.chat.title" xml:space="preserve">\n    <value>Neue Chatnachricht</value>\n  </data>\n'
      if [ $l = de ]; then printf '  <data name="notification.x.title" xml:space="preserve">\n    <value>Hallo {0} &amp; Co</value>\n  </data>\n'
      else printf '  <data name="notification.x.title" xml:space="preserve">\n    <value>Hello {0} &amp; Co</value>\n  </data>\n'; fi
      printf '</root>\n'; } > "$R/tmp.resx"
    mkdir -p "$P/Resources"; mv "$R/tmp.resx" "$P/Resources/Messages.$l.resx"
  done
  _w "$P/Constants/TranslationKeys.cs" <<'CS'
public static class TranslationKeys
{
    public const string ChatTitleKey = "notification.chat.title";
    public const string XTitleKey = "notification.x.title";
}
CS
  _w "$P/Services/Builder.cs" <<'CS'
public class Builder { string T(string l) => _loc.GetValue(TranslationKeys.ChatTitleKey, l); }
CS
  _w "$R/bpp-push/BPP.Push.NET/BPP.Push.NET.API.TESTS/Services/LocalizationServiceTest.cs" <<'CS'
public class LocalizationServiceTest
{
    [Test]
    public void German()
    {
        var t = _s.GetValue(TranslationKeys.ChatTitleKey, "de");
        t.Should().Be("Neue Chatnachricht");
    }

    [Test]
    public void English()
    {
        var t = _s.GetValue(TranslationKeys.ChatTitleKey, "en");
        t.Should().Be("Neue Chatnachricht");
    }
}
CS

  # ---- PDF templates, mails ----------------------------------------------------------------------------------------
  _w "$R/brokernet-document-cms/data/x/main/content.handlebars" <<'HB'
<h1>{{getTranslation localization 'pdf.title'}}</h1><p>{{getTranslation localization 'pdf.absent'}}</p>
HB
  local M="$R/bpp-mail/src/main"
  for t in broker/due_de broker/fixed_de broker/pair_de broker/pair_en root/rootMailWishesAndNeeds_de; do
    _w "$M/resources/templates/$t.html" <<'HTML'
<div><p th:text="${firstname}">x</p><a th:href="@{${url}}">Link</a><p>Guten Tag</p></div>
HTML
  done
  _w "$M/java/at/bpp/mail/service/DueEmailService.java" <<'JAVA'
public class DueEmailService { public void sendEmail(SendDueEmailCommand command) { t.renderAndSendEmail(ROOT, "broker/due", a, b, command); } }
JAVA
  _w "$M/java/at/bpp/mail/service/FixedEmailService.java" <<'JAVA'
public class FixedEmailService { public void sendEmail(SendFixedEmailCommand command) { t.renderAndSendEmail(ROOT, "broker/fixed", a, b, command); } }
JAVA

  # ---- e2e suite: texts pinned in another repo ----------------------------------------------------------------------
  _w "$R/bpp-cypress/cypress/e2e/a.cy.ts" <<'TS'
it('saves', () => {
  cy.contains('Speichern').click();
  cy.contains('Vertrag gesperrt und mehr');
});
TS

  for d in "$R"/*/; do _commit "${d%/}"; done
}
