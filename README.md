# J.A.R.V.I.S. // MK III

Persönlicher Sprachassistent im Nerd-HUD-Look (Matrix-Regen, Boot-Sequenz, Arc-Reaktor). Stimme, Spracherkennung und Gesprächsführung laufen über einen ElevenLabs-Agenten (Gehirn: Claude Haiku), die Oberfläche ist eine einzelne statische Seite.

- **Starten:** App öffnen → antippen → losreden (Mikro einmal erlauben).
- **Handy:** Oben auf „⧉ HANDY“ → QR scannen → Safari → Teilen → „Zum Home-Bildschirm“.
- **Farbmodi:** ARC, MARK, MATRIX, NACHT, XP – auch per Sprache („Matrix-Modus“).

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

Bei Änderungen an HTML, Skripten, Styles oder Bildern die Kennung `mk3.6` für das Release in `index.html`, den lokalen Modul- und Asset-URLs sowie `sw.js` gemeinsam erhöhen. GitHub Pages veröffentlicht den Stand von `main`.

Der Service Worker bleibt unter `sw.js` erreichbar und aktiviert ein Update erst mit vollständiger Offline-Oberfläche. Bereits geöffnete Seiten zeigen „Update laden“, sobald ein neuer Worker aktiv ist. Browserdaten und die Geräte-ID bleiben beim Update erhalten.

Der Menüpunkt **Team** öffnet die Profilauswahl im [getrennten Teamdienst](https://jarvis-team.marc-hossfeld-0505.workers.dev/).

In **Mission Control** kann ein geprüfter Ausschnitt einer lokalen Markdown- oder Textdatei für einen einzelnen Auftrag freigegeben werden. JARVIS liest die Datei im Browser und speichert den Ausschnitt nicht als Arbeitshinweis.

Der Projektdatei-Dialog kann auf dem Mac den Ordner **00 Gehirn** auswählen und daraus passende Regel- und Agentendateien anzeigen. Nur ein geprüfter, ausdrücklich freigegebener Ausschnitt gelangt in die Mission. **Analyse im Hintergrund** startet einen eigenen Auftrag über den persönlichen Mac-Link und speichert dessen Status für die spätere Anzeige im selben gekoppelten Browser. Für die tatsächlich ausgeführte Analyse muss der Mac-Link erreichbar sein.
