# Versionshinweise

## v0.2.0 — 2026-10-31

- Eröffnungen als unabhängige Kopien mit neuen IDs anlegen, einschließlich des aktuellen Entwurfs.
- Dashboard: ganze Kachel öffnet den Editor, Hover-Effekt und Tastaturfokus; separater Trainingsbutton bleibt erhalten.
- Laufendes Figurenziehen mit Rechtsklick abbrechen, ohne Zug, Markierung oder Trainingsfehler.

Build/Typprüfung und 55 Tests erfolgreich. Neue Statistik- und Analysefunktionen sind noch nicht Bestandteil dieser Version.

## v0.1.0 — 2026-10-31

Erste privat nutzbare lokale Version des Eröffnungstrainers.

- Dashboard mit Eröffnungen, Suche, Farbfilter und direktem Trainingsstart.
- Eigene Zugbäume mit benannten Zweigen, Subvarianten, Umbenennen und bestätigtem Löschen. Änderungen lassen sich speichern oder verwerfen.
- Brett mit Drag-and-drop, Pfeiltastennavigation, Brettdrehung und Rechtsklick-Markierungen. Springer-Pfeile verlaufen rechtwinklig; Pfeilspitzen enden sauber.
- Training mit Fehleranzeige, gestuften Hinweisen, Ergebnisübersicht und Wiederholung fehlerhafter Varianten.
- Lokaler Chess.com-Partienimport mit Stellungsgraph und Übernahme von Zugfolgen ins Repertoire.
- Vergleich eigener Gewinnraten mit dem Lichess-Eröffnungsbuch nach direkter Lichess-Freigabe.
- Dark Mode und lokal gespeicherte, in der Lautstärke angeglichene Klänge.
- Lokale Speicherung im Browser und JSON-Sicherung der Eröffnungen.

Prüfung: Build/Typprüfung und 54 automatisierte Tests erfolgreich; Nutzer hat den Stand zum Release freigegeben.

Grenzen: Kein Trainerkonto, keine Cloud-Synchronisierung, kein Offline-Start ohne lokalen Server. Die Eröffnungssicherung enthält keine importierten Partien. Lichess-Verbindung gilt nur für die laufende App-Sitzung. Echte Smartphone-Gerätetests stehen aus. Die Projektlizenz ist noch offen; Herkunft und Lizenz der vom Nutzer bereitgestellten Klänge sind vor einer öffentlichen Weitergabe zu klären. Das GitHub-Repository bleibt privat.

Start unter Windows: `npm.cmd install`, danach `npm.cmd run dev`; Browseradresse `http://127.0.0.1:5173/`.
