# Versionshinweise

## v0.3.0 — 2026-10-31

- Eröffnungsnamen aus dem lokal gespeicherten Lichess-CC0-Datensatz, Importvorschau mit Häufigkeit, Tiefe und Zweiganteil; Gruppen umbenennen und vorhandenen Eröffnungen zuordnen.
- Stellungsbezogene Übersicht mit eigenen Ergebnissen, Gewinn- und Punktequote, Unsicherheitsintervallen und Repertoireabdeckung einschließlich Zugumstellungen.
- Gefilterte Lichess-Buchkandidaten mit Mindeststichprobe, Mindestunterschied und konservativer Absicherung gegen Mehrfachvergleiche.
- Lokale Stockfish-18-lite-Prüfung mit Zeitbudget, Abbruch und Analysecache. Kandidaten bewusst als kurze Trainingsfortsetzung übernehmen und direkt ab der untersuchten Stellung trainieren.
- Dauerhafte stellungsbezogene Lernhistorie und Priorisierung nach Auftreten, Drillfehlern, Enginebefunden und letzter Übung.
- Sicherheitsaktualisierung des Testwerkzeugs; separat geprüfte IndexedDB-Persistenz.
- Eigenständige Android-Demo mit gebündelter Website, nativem Sicherungsexport und gleichbleibender Testsignatur für Updates.
- Wiederholbarer APK-Build mit `npm run android:apk`; GitHub Actions prüft und baut bei Releases automatisch APK und SHA-256-Prüfsumme als Release-Anhang.

Vom Nutzer zum Release freigegeben. Build/Typprüfung und 71 Tests erfolgreich; Android-Demo-Build, Signatur und Prüfsumme geprüft. Echte Android-Gerätetests stehen aus. Die Lichess-OAuth-Buchverbindung ist in der APK zunächst deaktiviert, im Desktop-Browser verfügbar. Engine- und Buchbefunde sind keine garantierten persönlichen Gewinnprognosen. Statistik- und Lerncache sind lokal; der normale Eröffnungsexport enthält diese Zusatzdaten nicht. Browser und Android-App speichern unabhängig voneinander. Die APK bleibt ein privater Test-Build mit öffentlichem Demo-Schlüssel; Produktionssignatur und Projektlizenz sind weiterhin offen.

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
