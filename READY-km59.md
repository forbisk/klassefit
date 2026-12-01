# KM-59 READY – Mein-Weg-CSS im Lehrer-Dashboard

Commit: siehe Branch-Spitze km59-weg-css-20261201 (nach diesem Commit in git log).
Branch: km59-weg-css-20261201
Stand: 01.12.2026, nicht veröffentlicht (Tages-Publish braucht Paulius’ OK)

## Ursache

Der Block „Mein Weg zur Prüfung“ (Klassen `thway-*`, HTML aus `THEMEN.wayHtml` / `studentViewHtml`) hat sein Layout nur in `THEMEN.CSS` in `_lib/themen.js`.

- Auf den Schülerseiten setzt `ui()` diese Screen-CSS in ein Style-Element. Der Balken im Modal „🎯 Meine Vorbereitung für die Prüfung“ ist deshalb **für Schüler korrekt** (lokal mit Testdaten geprüft).
- Im Lehrer-Dashboard wird die Ansicht erst beim Öffnen der Schülerdetail-Karte gebaut. Die CSS wurde dabei nur per JavaScript in `#thStyle` gelegt, und zwar als `THEMEN.CSS + THEMEN.PRINT_CSS`. `PRINT_CSS` enthält bereits die komplette Screen-CSS plus `@page` / `@media print`. Auf der Portal-Startseite (`data-kf="portal"`) hat `boot()` die CSS bisher gar nicht geladen. Die Live-Symptome (Skala „0 %20 %40 %…“, „46 %6 von 11 Themen erfasst“, keine Spur/Füllung, KF-Bot nicht auf dem Balken) entsprechen exakt dem ungestylten HTML – in Chrome mit Portal-CSS ohne `THEMEN.CSS` 1:1 nachgestellt.
- Dieselbe Lücke betraf die Druckansicht, falls nur die Screen-Seite gedruckt wurde; `portal-druck.js` hatte die CSS im Dokument `#kfdPrint`, aber nicht unabhängig davon.

Zusätzlich: Im dunklen Erscheinungsbild erbten die Themenzeilen (`.thrw`) die helle Portal-Textfarbe auf ihrem hellen Kasten – Namen waren kaum lesbar. Der Ring auf dem dunklen Glas hatte dunkle Beschriftung.

## Fix (nicht live)

- Neue Datei `_lib/themen-ui.css` (identisch mit `THEMEN.CSS`), statisch in `portal/index.html` eingebunden. Damit hängt das Dashboard nicht mehr allein an der späten JS-Injektion.
- `THEMEN.ensureCss()` setzt `#thStyle` immer auf die Screen-CSS (ohne PRINT_CSS), bereits beim Laden und in `boot()`, auch im Portal. `portal.js`, `portal-druck.js` und `slx-lehrer.js` rufen das auf.
- `.thway`, `.thrw`, `.thpc` haben eine eigene dunkle Textfarbe; der Ring im Dark Mode eine helle Beschriftung. Screen-Regeln für Pool/Grid liegen jetzt in der Screen-CSS.
- Auf schmalen Screens (bis 520 px) steht der Prozentkasten über dem Balken, die Spur nutzt die volle Kartenbreite (Test: ≥ 70 %).
Skalenbeschriftungen dürfen sich nicht überlappen: bis 520 px nur 0/40/60/100 %, bis 900 px ohne 93 %, darüber alle Schwellen mit Abstand 93/100.
Erklärung und Richtwert-Zeilen haben dieselbe Schriftgröße (13 px, wie die Dashboard-Notizen).
Schlüssel, IDs und URLs unverändert. Nicht veröffentlicht.

## Tests

`node _lib/test/test-mein-weg.js --shots /workspace/screens-km59` – alle Prüfungen bestanden, inkl. Render-Check im Dashboard-Kontext (Portal-CSS + themen-ui.css / ensureCss, hell/dunkel, 390 und 1280 px), Schüler-Modal und Druckansicht: keine überlappenden Skalenbeschriftungen, Spur ≥ 70 % der Kartenbreite bei 390 px, gleiche Schriftgröße für Erklärung und Richtwert. `python3 _lib/sync.py --check` ist grün.

## Screenshots (lokal, Testdaten ohne echte Konten)

- `/workspace/screens-km59/dash-detail-390-hell.png`
- `/workspace/screens-km59/dash-detail-390-dunkel.png`
- `/workspace/screens-km59/dash-detail-1280-hell.png`
- `/workspace/screens-km59/dash-detail-1280-dunkel.png`
- `/workspace/screens-km59/dash-ensure-390-hell.png` (nur JS-Injektion, ohne themen-ui.css)
- `/workspace/screens-km59/schueler-modal-390-hell.png`
- `/workspace/screens-km59/schueler-modal-390-dunkel.png`
- `/workspace/screens-km59/schueler-modal-1280-hell.png`
- `/workspace/screens-km59/schueler-modal-1280-dunkel.png`
- `/workspace/screens-km59/druck-1280.png`
