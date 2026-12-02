# J.A.R.V.I.S. // MK-II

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
