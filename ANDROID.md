# Android-Testversion

Die APK bündelt den aktuellen Web-Build mit Capacitor 8. Sie funktioniert ohne Entwicklungs-PC, Domain oder Konto. Eröffnungen und Training funktionieren offline; Chess.com-Import und externe Daten benötigen Internet. Daten bleiben separat im App-Speicher, ohne automatische Synchronisierung mit dem Desktop-Browser. Die Lichess-OAuth-Buchverbindung ist in der APK zunächst gesperrt, bis eine native Rückleitung umgesetzt ist.

## Installieren und aktualisieren

`ChessTrainer-<Version>-demo.apk` auf das Android-Handy übertragen, dort öffnen und bei Aufforderung der verwendeten Datei-/Browser-App die Installation erlauben. Mindestversion Android 7 (API 24), aktuelles Android System WebView empfohlen. APKs aus demselben Projekt können über die bestehende Demo-App installiert werden. Nicht vorher deinstallieren: Dabei gehen lokale App-Daten verloren. Vor Updates über „Export“ sichern. Desktop-Eröffnungen können als JSON exportiert und auf dem Handy importiert werden. Android-Export öffnet den nativen Teilen-/Speichern-Dialog.

## APK bauen

```powershell
npm ci
npm run android:apk
```

Voraussetzungen: Node.js 22+, Java **JDK 21**, Android SDK mit Plattform 36 und Build Tools 36.0.0 (z. B. über Android Studio), `JAVA_HOME` und `ANDROID_HOME` passend gesetzt. Der erste Gradle-Build lädt Bibliotheken nach. Das Skript prüft die Werkzeuge, baut die Website, synchronisiert Capacitor und erstellt `artifacts/ChessTrainer-<package.json-Version>-demo.apk` plus SHA-256-Prüfsumme. Keine lokalen Android-Werkzeuge nötig, wenn GitHub den Build übernimmt.

VersionName kommt aus `package.json`, VersionCode aus der Buildzeit (Minuten seit 2020); für ein Update mindestens eine Minute später bauen. Keine vollständige bitidentische Reproduzierbarkeit zugesichert. Signatur und App-ID müssen unverändert bleiben, damit Daten bei Updates erhalten bleiben.

## GitHub

Workflow `.github/workflows/android-apk.yml` baut und prüft die APK bei Veröffentlichung eines Releases sowie auf manuelle Anforderung. Der Workflow muss im veröffentlichten Commit enthalten sein; alte Tags ohne Android-Projekt werden nicht nachträglich gebaut. Zum erstmaligen Test wird er zusätzlich bei Android-Build-Änderungen auf `feature/personalized-analysis` gestartet. Ergebnis unter Actions → Android APK → Artifacts → ChessTrainer-Android (30 Tage). Bei künftigen Releases hängt der Workflow APK und Prüfsumme an den Release. Bei einem privaten Repository brauchen andere Personen Repository-Zugriff oder die von dir übertragene APK.

Die APK nutzt ausdrücklich einen **öffentlichen Testschlüssel** (`android/demo-signing.keystore`, Passwort `android`, Alias `androiddebugkey`) und die separate ID `de.brockmann.chesstrainer.demo`. Schlüssel nicht löschen oder bei jedem Build erneuern. Er dient stabilen privaten Testupdates und ist kein geschützter Produktionsschlüssel. Keine Play-Store-Veröffentlichung mit diesem Schlüssel. Eine spätere Produkt-App erhält eine eigene ID und Produktionssignatur; Datenübernahme dann über Export/Import. Das APK ist ein debuggable Test-Build.

Stockfish und Figuren werden mit ihren vorhandenen Quellen-/Lizenzhinweisen gebündelt. Die Android-Hülle ändert die offenen Lizenzentscheidungen für eine öffentliche/kommerzielle Distribution nicht. Die APK ist zunächst zur privaten Erprobung gedacht. Capacitor CLI verwendet einen expliziten Glob-Override auf die gepatchte Version 14; bei CLI-Updates Build und Audit erneut prüfen.

Installation, Audio, Dateiimport/-export und Engine müssen zusätzlich auf einem echten Android-Gerät geprüft werden; ein erfolgreicher Build ersetzt diesen Gerätetest nicht.
