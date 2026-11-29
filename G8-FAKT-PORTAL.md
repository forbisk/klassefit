# 8g-Einheit „Ausmultiplizieren und Ausklammern“ – Portal-Zeilen (nur anwenden nach Freigabe)

Keine Geheimnisse in dieser Datei. Blatt „Seiten“: nur zwei neue Zeilen anhängen, bestehende Zeilen nicht ändern oder löschen. Vorher das Blatt sichern.

## Spalten

Key, Ordner, Titel, Untertitel, Art, Fach, Klassen, Standard sichtbar, Aktiv, Gate-Key, Eigener Login, Themen (JSON), Sortierung.

- Klassen: 8g, play (wie die anderen 8g-Seiten, z. B. Terme).
- Fach: Mathe.
- Standard sichtbar: JA. Aktiv: JA.
- Eigener Login: nein.
- Gate-Key: derselbe Schlüsselname wie bei den anderen 8g-Seiten (`mathe_gym8`). Den Wert nicht hier notieren, aus einem bestehenden 8g-Eintrag übernehmen.
- Sortierung: direkt nach den Terme-Seiten. Wenn Terme z. B. 35/36 sind und 37/38 frei, dann 37 und 38. Vor dem Eintragen an der aktuellen Sortierung der Terme-Zeilen prüfen.

## Neue Zeilen

| Key | Ordner | Titel | Untertitel | Art | Themen (JSON) | Sortierung (Vorschlag) |
|---|---|---|---|---|---|---|
| mathe8g-faktorisieren-folien | mathe8g-faktorisieren-folien | Folien Ausmultiplizieren und Ausklammern | Distributivgesetz, Ausklammern, Summe mal Summe, Gruppieren – Erklärung und Übungen | material | `[]` | direkt nach Terme-Folien (z. B. 37) |
| mathe8g-faktorisieren-selbst | mathe8g-faktorisieren-selbst | Selbstarbeit Ausmultiplizieren und Ausklammern | Dieselben Aufgaben wie auf den Folien – mit Tipps und Erklärvideos, nur das Ergebnis eintragen | selbstlernen | `[{"id":"gesamt","label":"Gesamt"},{"id":"K1","label":"Ausmultiplizieren"},{"id":"K2","label":"Minus vor der Klammer"},{"id":"K3","label":"Ausklammern"},{"id":"K4","label":"Summe mal Summe"},{"id":"K5","label":"Gruppieren und Anwenden"}]` | direkt nach Terme-Selbstarbeit bzw. nach der Folien-Zeile (z. B. 38) |

## Menü-Gruppierung (Frontend)

Keine Änderung an `portal/portal.js` nötig. `themaOf` streicht bei unbekannten Seiten das Präfix „Folien“ / „Selbstarbeit“ und bündelt den Rest als ein Thema. Beide Titel werden damit zu **Ausmultiplizieren und Ausklammern**.

Die Regex für „Terme & binomische Formeln“ (`/terme|binomisch/i`) greift auf diese Titel und Untertitel nicht. „Ausmultiplizieren“ trifft auch nicht auf „multiplizieren und dividieren“ (Rationale Zahlen). Die Einheit erscheint also als eigenes Thema mit Folien und Selbstarbeit im Untermenü, ohne die Terme-Karten zu verdoppeln.

Ein expliziter THEMEN-Eintrag wäre möglich, ändert aber das gemeinsame Portal-Skript für alle Klassen; der Fallback reicht hier.
