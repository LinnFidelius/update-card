<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/logo/banner-dark.svg">
    <img src="assets/logo/banner.svg" alt="Update Card" width="520">
  </picture>
</p>

# Update Card

Eine Home-Assistant-Karte für die Updates deiner Dashboard-Karten und Integrationen aus dem Marketplace: Kacheln mit Symbol, Version und Status, dazu Knöpfe zum Prüfen, Aktualisieren und Neustarten von Home Assistant. Alle Updates lassen sich mit einem Tipp einspielen, statt jede Karte einzeln im Marketplace zu öffnen. Optional zeigt sie auch selbst gehostete Apps mit an und aktualisiert sie mit.

<img src="docs/vorschau.png" width="48%" alt="Vorschau hell"> <img src="docs/vorschau-dunkel.png" width="48%" alt="Vorschau dunkel">


## Funktionen

- Eine Kachel je Karte: Symbol, Name und installierte Version (bei Update „alt → neu“); ein dezenter Farbstreifen zeigt den Zustand (gelb Update verfügbar, blau wird installiert, grau nicht verfügbar; aktuelle Einträge ohne Streifen); die Kopfzeile fasst den Stand zusammen
- Die Karte zeigt automatisch die Update-Entitäten eines GitHub-Benutzers (`owner`), ohne Angabe alle mit GitHub-Link; zusätzlich ergänzte Karten kommen dazu (die automatische Liste bleibt erhalten), Reihenfolge, Namen und Symbole stellst du selbst ein
- Eigene Bereiche **Apps** und **Integrationen**, jeweils auf- und zuklappbar, auf breiten Bildschirmen nebeneinander; ein Tipp auf die Hauptkachel oben klappt alle Bereiche zugleich ein oder aus (die einzelnen Zustände bleiben erhalten); der Zustand wird je Gerät gemerkt
- Alle Kacheln gleich hoch; Namen stehen bei Bedarf zweizeilig, je Eintrag geht auch ein eigener Kurzname mit selbst gesetztem Umbruch
- Alle übrigen Marketplace-Erweiterungen (nicht vom eigenen GitHub-Benutzer) erscheinen als ein Sammeleintrag „Weitere Erweiterungen“; sie werden nur mit aktualisiert, wenn du es einschaltest
- Tippen auf eine Kachel öffnet den Marketplace-Eintrag (Adresse über `marketplace_url`)
- Vier Knöpfe, einzeln abschaltbar: **Neu prüfen** fragt bei den eigenen Karten (ohne „Weitere Erweiterungen“) nach neuen Versionen, **Aktualisieren** installiert alle angezeigten Updates sofort nacheinander; der Lauf liegt in Home Assistant und geht auch bei geschlossener App weiter. Geprüft wird vorher nur, wenn nichts angezeigt wird und die letzte Prüfung länger als 10 min her ist, **Aktualisieren + Neustart** startet danach Home Assistant neu (nur wenn kein Update fehlschlug), **Home Assistant neu starten**
- Neustart-Knöpfe fragen vor dem Auslösen einmal nach (zweites Tippen innerhalb von 5 Sekunden)
- Nach installierten Marketplace-Updates zeigt die Karte den Hinweis „Neustart von Home Assistant ausstehend“, auch bei zugeklappten Bereichen. Er verschwindet nach dem Neustart über die Karte bzw. sobald der Sensor `sensor.uptime` (Integration „Uptime“) einen späteren Start meldet
- Die Knöpfe stehen in einer Zeile; auf schmalen Karten zeigen sie nur das Symbol (beim ersten Tippen auf einen Neustart-Knopf zusätzlich dessen Bezeichnung). Sind alle Bereiche zugeklappt, bleiben nur die Hauptkachel und die Knöpfe sichtbar
- Updates laufen in Home Assistant selbst weiter, auch wenn die App im Hintergrund oder geschlossen ist (Benutzer mit Adminrechten; sonst installiert die Karte einzeln und muss offen bleiben)
- Optional Apps: Mit einem Status-Sensor (siehe unten) erscheinen auch eigene Apps als Kacheln, und „Aktualisieren“ startet deren Update über einen Server-Befehl und zeigt den Fortschritt mit
- Statuszeile mit Fortschrittsbalken während des Prüfens und Installierens; ein fehlgeschlagenes Update stoppt die übrigen nicht
- Symbole aus den [Smart-Home-Icons](https://github.com/LinnFidelius/smart-home-icons) (ab 1.6.0), passend zum Namen automatisch gewählt, Stil wählbar (3D, 2D, Icon, Linie) oder abschaltbar; ohne die Smart-Home-Icons erscheint ein einfaches Symbol aus Home Assistant
- Kachelzahl je Zeile einstellbar (1 bis 6): bei 1–2 flache Zeilen mit Name und Version nebeneinander, ab 3 Kacheln, schmale Kacheln mit Symbol über dem Namen; Namen und Versionen werden umbrochen statt abgeschnitten
- Heller und dunkler Modus, ruhige Darstellung ohne springende Elemente
- Grafischer Editor mit Reitern (Karten, Anzeige) und aufklappbaren Gruppen mit Zusammenfassung, Erklärungen hinter (i), Farbauswahl aus der Palette und Entitätssuche von Home Assistant

## Installation über den Marketplace

Ab Home Assistant 2026.11 (vorher HACS):

1. Einstellungen → Marketplace → „Über Link hinzufügen“
2. Repository: `https://github.com/LinnFidelius/update-card`, Typ: Dashboard
3. „Update Card“ installieren und die App neu laden
4. Karte hinzufügen → „Update Card“

Mit HACS vor 2026.11 genauso über „Benutzerdefinierte Repositories“.

## Updates

Neue Versionen erscheinen als GitHub-Release. Der Marketplace zeigt sie als Update an; nach dem Aktualisieren die App bzw. den Browser neu laden.

## Schnellstart

Karte hinzufügen und im Editor unter „Karten“ den GitHub-Benutzer eintragen, dessen Karten angezeigt werden sollen. Ohne Angabe erscheinen alle Marketplace-Updates. Alternativ per YAML:

```yaml
type: custom:update-card
name: Karten-Updates
owner: dein-github-name              # nur Updates von diesem GitHub-Benutzer
columns: 3
buttons: [check, update, update_restart, restart]
entities:
  - update.meine_karte                 # Kurzschreibweise
  - entity: update.meine_integration
    name: Meine Integration            # eigener Name
    icon: shi:smart-home               # Symbol aus den Smart-Home-Icons
```

## Alle Optionen

| Option | Standard | Beschreibung |
|---|---|---|
| `name` | – | Titel, steht in der Kopfzeile vor dem Status |
| `owner` | – | GitHub-Benutzer für die automatische Liste; leer = alle Update-Entitäten mit GitHub-Link |
| `auto` | `true` | Automatische Liste nach `owner` verwenden; bei `false` erscheinen nur die Einträge aus `entities` |
| `entities` | – | Zusätzliche Update-Entitäten (Text oder `entity`, `name`, `short`, `icon`); sie stehen vor der automatischen Liste und bestimmen deren Reihenfolge, Namen und Symbole |
| `others` | `true` | Mit `owner`: alle übrigen Marketplace-Erweiterungen als ein Sammeleintrag „Weitere Erweiterungen“ |
| `update_others` | `false` | Übrige Erweiterungen beim Aktualisieren mitnehmen |
| `refresh_repos` | `true` | „Neu prüfen“ lädt zuerst jedes Repository im Marketplace neu (wie „Informationen aktualisieren“), danach die Update-Entität; sonst nur die Entitäten |
| `marketplace_url` | `/marketplace/repository/{id}` | Adresse, die beim Tippen auf eine Kachel geöffnet wird; Platzhalter `{id}` (Marketplace-Nummer), `{repo}`, `{owner}`, `{name}`, `{entity}`. Ohne bekannte Nummer öffnet sich die Detailansicht der Entität |
| `columns` | `3` | Kacheln je Zeile (1 bis 6). Schmale Kacheln zeigen das Symbol über dem Namen; nur wenn eine Kachel zu schmal würde, automatisch weniger |
| `section_style` | `keine` | Hinterlegung der Bereiche: `keine` (schlichte Überschriften), `einheitlich` (eine dezente Farbe) oder `farbig` (je Bereich eine andere) |
| `section_color` | `#808080` | Farbe der einheitlichen Hinterlegung; im Editor aus der Palette wählbar |
| `show_icons` | `true` | Symbole anzeigen |
| `icon_style` | `3d-frei` | Symbolstil: `3d-frei`, `3d` (mit Sockel), `2d-frei`, `2d` (mit Sockel), `icon-frei`, `icon` (mit Sockel), `linie` |
| `accent_color` | `#5B9BD5` | Hervorhebungsfarbe (Aktualisieren-Knopf, Fortschritt); im Editor aus der Palette wählbar, per YAML auch als Hex-Wert |
| `apps_sensor` | – | Sensor mit dem Status deiner Apps, z. B. `sensor.apps_update`; Attribute: `running`, `progress` (`pct`, `text`), `apps` (Liste mit `app`, `running`, `available`, `state`) |
| `apps_command` | `apps_update_starten` | Name des `shell_command`, der das Apps-Update startet |
| `log_path` | – | Zeigt einen Log-Knopf, der diesen Pfad öffnet, z. B. `#apps-update-log` |
| `header_icon` | – | Symbol der Kopfzeile, z. B. `shi:server` |
| `buttons` | alle vier | Angezeigte Knöpfe: `check`, `update`, `update_restart`, `restart` |

Je Eintrag in `entities`: `entity` (Pflicht), `marketplace_id` (Nummer am Ende der Marketplace-Adresse, sonst automatisch), `name` (Anzeigename), `short` (Kurzname nur auf der Kachel, `\|` setzt den Umbruch: `Raum\|klima`), `icon` (`shi:<name>` oder ein Home-Assistant-Symbol wie `mdi:update`; leer = automatisch nach Name).

## Hinweise zur Funktion

- „Neu prüfen“ lädt jedes eigene Repository im Marketplace neu (dasselbe wie „Informationen aktualisieren“ im Marketplace) und liest danach die Update-Entitäten und den Apps-Sensor ein. Eine neue Version erscheint dadurch sofort, ohne dass du jedes Repo einzeln öffnest. Ohne diese Option (`refresh_repos: false`) fragt die Karte nur die Entitäten ab; wie oft der Marketplace selbst nachsieht, bestimmt dann Home Assistant.

- Die Karte ruft die Dienste `homeassistant.update_entity`, `update.install`, `homeassistant.restart` und mit Apps-Sensor den `shell_command` auf. Installiert werden nur Entitäten mit Zustand „Update verfügbar“.
- Bei Integrationen (z. B. Shutter Card) wird die neue Version erst nach einem Neustart von Home Assistant wirksam, dafür gibt es „Aktualisieren + Neustart“. Bei Dashboard-Karten genügt das Neuladen der App bzw. des Browsers.

## Weitere Karten dieser Reihe

- [Shutter Card](https://github.com/LinnFidelius/shutter-plan): Rollläden nach Sonne und Zeitfenster
- [Plug Card](https://github.com/LinnFidelius/plug-card): Steckdosen mit Leistung, Schalter und Verlauf
- [Energiefluss Card](https://github.com/LinnFidelius/energiefluss-card): Energiefluss im Stil der SMA-App
- [Server Card](https://github.com/LinnFidelius/server-card): Hypervisor und NAS auf einen Blick
- [Room Climate Card](https://github.com/LinnFidelius/room-climate-card): Raumklima nach Stockwerken
- [Smart-Home-Icons](https://github.com/LinnFidelius/smart-home-icons): Symbole und Icons im einheitlichen Stil

## Hinweise

- Code und Texte dieses Projekts wurden mit Claude (KI von Anthropic) erstellt und vom Betreiber des Repositorys geprüft und getestet.
- Privates Hobbyprojekt ohne Gewähr und ohne Support-Zusage. Nutzung auf eigene Verantwortung.
- Kein offizielles Home-Assistant-Projekt und mit keinem Hersteller verbunden.
- Die Karte sendet keine Daten nach außen.

## Lizenz

MIT, siehe [LICENSE](LICENSE).
