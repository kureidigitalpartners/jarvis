# J.A.R.V.I.S. // MK III

Persönlicher Sprachassistent im Nerd-HUD-Look (Matrix-Regen, Boot-Sequenz, Arc-Reaktor). Stimme, Spracherkennung und Gesprächsführung laufen über einen ElevenLabs-Agenten (Gehirn: Claude Haiku), die Oberfläche ist eine einzelne statische Seite.

- **Starten:** App öffnen → antippen → losreden (Mikro einmal erlauben).
- **Handy** · „⧉ HANDY“ öffnen und den QR-Code für KAI oder für das persönliche JARVIS auswählen.
- **Farbmodi:** ARC, MARK, MATRIX, NACHT, XP – auch per Sprache („Matrix-Modus“).

## Geräte steuern

Unter „Handy“ führt „Geräte steuern“ direkt zum geschützten KAI-Portal. Dort stehen die lokalen Aktionen am iPhone und die Übergabe an einen eigenen KAI Mac ab 1.13.0 bereit. Der Link enthält weder Befehl noch Gerätekennung. Ein JARVIS-Zugang zu Teamwissen allein genügt für die Steuerung nicht.

## KAI auf dem Handy

Der bisherige Link öffnet auf Touchgeräten und bis 960 Pixel Breite direkt [KAI](https://jarvis-team.marc-hossfeld-0505.workers.dev/). Anmeldung, Teamprojekte, freigegebenes Wissen und Passkeys bleiben beim bestehenden Teamdienst. Für die erste Anmeldung stellt ein Team-Admin eine individuelle Einladung aus. Zum Installieren des Teamzugangs die KAI-Seite zum Startbildschirm hinzufügen.

Über „HUD“ geht es zum persönlichen JARVIS. Auf dem Desktop bleibt das persönliche HUD über die Standardadresse erreichbar. „Handy“ zeigt pro Bereich einen eigenen QR-Code. Beide Codes enthalten ausschließlich die jeweilige feste Adresse. Im persönlichen Bereich bleiben Gerätekopplung und Browserchats erhalten. Private Dateien der lokalen Mac-App gelangen durch den Wechsel nicht ins Team.

- `?kai` öffnet den Teamzugang auch am Desktop.
- `?go`, eigene Ansichten mit `?view` und Fragment-Links bleiben auf dem persönlichen Ursprung. Parameter und Fragmente werden nicht an KAI weitergeleitet.
- Ohne Verbindung zeigt die vorhandene lokale App einen Hinweis mit Wahlmöglichkeit. Das gilt nach erfolgreichem Laden der Offline-Dateien.
- Mit `node --test test/mobile-entry.test.mjs` die Navigation, QR-Adressen und die Version der Offline-Dateien prüfen.

## Werkzeuge (Client-Tools in `index.html`)
| Tool | Was passiert |
|---|---|
| open_website | Seite öffnen |
| show_on_screen | Info-Karte im HUD |
| set_theme | Farbmodus |
| send_message | Entwurf für SMS/iMessage, WhatsApp, Mail, Telegram – Marc tippt „Senden“ |
| call_phone | Anruf-Knopf |
| navigate_to | Route in Apple/Google Maps |
| run_shortcut | Apple-Kurzbefehl starten |
| get_weather | Wetter via Open-Meteo |
| memory | Notizen im Gerät (localStorage) |
| set_timer | Countdown mit Alarm |

## Oberflächen-Release

Bei Änderungen an HTML, Skripten, Styles oder Bildern die Kennung `mk3.14` für das Release in `index.html`, den lokalen Modul- und Asset-URLs sowie `sw.js` gemeinsam erhöhen. GitHub Pages veröffentlicht den Stand von `main`.

Der Service Worker bleibt unter `sw.js` erreichbar und aktiviert ein Update erst mit vollständiger Offline-Oberfläche. Bereits geöffnete Seiten zeigen „Update laden“, sobald ein neuer Worker aktiv ist. Browserdaten und die Geräte-ID bleiben beim Update erhalten.

Über **KAI** öffnet sich die Profilauswahl im [Teamdienst](https://jarvis-team.marc-hossfeld-0505.workers.dev/).

In **Mission Control** kann ein geprüfter Ausschnitt einer lokalen Markdown- oder Textdatei für einen einzelnen Auftrag freigegeben werden. JARVIS liest die Datei im Browser und speichert den Ausschnitt nicht als Arbeitshinweis.

Der Projektdatei-Dialog kann auf dem Mac den Ordner **00 Gehirn** auswählen und daraus passende Regel- und Agentendateien anzeigen. Nur ein geprüfter, ausdrücklich freigegebener Ausschnitt gelangt in die Mission. **Analyse im Hintergrund** startet einen eigenen Auftrag über den persönlichen Mac-Link und speichert dessen Status für die spätere Anzeige im selben gekoppelten Browser. Für die tatsächlich ausgeführte Analyse muss der Mac-Link erreichbar sein.
