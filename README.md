# ChessTrainer

Privater, lokal betriebener Eröffnungstrainer. Die Projektplanung und Featureliste liegen im Obsidian-Projektordner.

## Start unter Windows

Voraussetzung: Node.js 22.12 oder neuer (geprüfte Entwicklungsumgebung: Node.js 24).

```powershell
npm.cmd install
npm.cmd run dev
```

Danach http://127.0.0.1:5173 öffnen. Der feste Port ist beabsichtigt; bei Belegung zuerst den anderen Server beenden. Mit Strg+C stoppen. Der Server lauscht nur auf diesem PC.

## Bedienung

1. Die Startseite zeigt deine Eröffnungen als Kacheln mit Brettvorschau, Trainingsfarbe und Variantenanzahl. Nach Namen suchen oder nach Weiß/Schwarz filtern. Die Kachel öffnet den Zugbaum, „Trainieren“ startet direkt den Drill. Über die (+)-Kachel eine Eröffnung erstellen und die Trainingsfarbe wählen; bei leerer Sammlung lassen sich Beispiele laden.
2. Figuren ziehen oder Ausgangs- und Zielfeld antippen. Mit den Pfeiltasten links/rechts oder der Zugliste navigieren. In Eingabefeldern und während eines Drills greifen diese Tastenkürzel nicht.
3. Im Variantenbaum einen Zug wählen und weiterspielen. Rechtsklick auf einen Baumknoten oder einen Zug der aktuellen Linie → „Neue Subvariante“. „Alternative zu diesem Zug“ setzt vor diesem Zug an. Auf Touchgeräten öffnet ⋮ am Baumknoten dasselbe Menü.
4. Zweige über das Kontextmenü optional benennen; die Zugnummer bleibt auch vor eigenen Namen stehen. Der Baum zeigt nur benannte Züge, Gabelungen und Endzüge. Unbenannte Zwischenzüge sind weiterhin über die vollständige Zugliste erreichbar. Über die Dreiecke Zweige auf- und zuklappen. „Änderungen speichern“ speichert den gesamten Baum der Eröffnung, statt Varianten einzeln anzulegen.
5. Die Eröffnung oder den ausgewählten Zweig trainieren. Noch offene Pfade werden in weiteren Durchläufen abgefragt.
6. Unter Export eine JSON-Sicherung herunterladen. Import ersetzt den Bestand erst nach Validierung und Bestätigung.

„Alle Eröffnungen“ oder das Logo führen zurück zum Dashboard. Ungespeicherte Änderungen und laufende Trainings werden vor dem Verlassen abgefragt. Nach Neuladen startet die App auf dem Dashboard. Kachelzahlen beschreiben die gespeicherten Varianten; dauerhafte Lernstatistiken und Trainingsempfehlungen folgen später.

Im Training ist der Variantenbaum verborgen. Fehlversuche färben das gewählte Zielfeld rot. Der erste Hinweis markiert eine passende Figur, der zweite zeigt einen Zugpfeil. Nach drei Fehlversuchen an derselben Stellung erscheint automatisch der Figurenhinweis, nach fünf insgesamt der Zugpfeil. Richtige Antworten setzen diese Hilfe und den stellungsbezogenen Fehlerzähler zurück; die Sitzungsstatistik bleibt erhalten.

Die rote Fehlermarkierung verschwindet nach zwei Sekunden, auch bei erneutem Fehlversuch auf dasselbe Feld beginnt die Zeit neu. Farbmarkierungen haben keinen Rahmen. „Brett drehen“ befindet sich unten neben der Zugnavigation. „Änderungen verwerfen“ stellt nach Bestätigung den gespeicherten Stand der Eröffnung wieder her; nicht gespeicherte Zweige und Namensänderungen gehen dabei verloren.

Illegale Zugversuche zählen nicht als Trainingsfehler, lösen keine rote Markierung aus und treiben die automatischen Hinweise nicht voran. Nur legale Züge außerhalb der ausgewählten Varianten zählen als Fehler. Ein Ablehnungsklang kann im Training beide Fälle begleiten; im Editor werden illegale Versuche lautlos zurückgewiesen.

Nach einem vollständigen Training zeigt die Auswertung, wie viele Varianten ohne Fehlzug bearbeitet wurden. Hinweise gelten dabei nicht als Fehler. „Fehlerhafte Varianten wiederholen“ startet ausschließlich diese Varianten mit frischen Zählern. Fehler an einem gemeinsamen Zuganfang werden den in diesem Durchlauf tatsächlich abgeschlossenen Varianten zugeordnet; später gespielte Geschwisterzweige übernehmen diese Fehler nicht. Ein bereits durchlaufener kürzerer Pfad wird durch einen Fehler in seiner späteren Fortsetzung nicht nachträglich abgewertet. Ergebnisse bleiben vorerst nur während der laufenden Sitzung erhalten.

## Eigene Chess.com-Partien analysieren

Auf der Startseite „Eigene Partien analysieren“ öffnen. Den öffentlichen Chess.com-Benutzernamen angeben und einen, drei, zwölf aktive Monate oder alle Monatsarchive importieren. Es werden nur abgeschlossene Standardschachpartien aus der öffentlichen Published-Data API geladen; keine Anmeldung und kein Passwort nötig. „Aktiv“ bedeutet hier ein von Chess.com angebotenes Monatsarchiv.

Der Abruf läuft direkt im Browser, ohne eigenen Backend-Dienst. Monatsanfragen erfolgen nacheinander; HTTP 429 wird mit begrenzten Wiederholungen behandelt, langsame Abrufe laufen nach 30 Sekunden ab. Jeder vollständig verarbeitete Monat wird in einer separaten IndexedDB-Datenbank `chess-trainer-games` gespeichert. Ein Abbruch erhält diese Monate. Innerhalb von zwölf Stunden werden vorhandene Archive wiederverwendet, außer „Auch gespeicherte Monate neu laden“ ist gewählt. Wiederholte Importe ersetzen den Monatsstand; Partie-URLs verhindern Doppelzählungen. Der angezeigte Bestand umfasst alle für dieses Profil lokal geladenen Monate, auch aus früheren Importen. Über „Von/Bis“ auf den gewünschten Auswertungszeitraum einschränken.

Farbe, Bedenkzeit, Wertung und Zeitraum filtern den persönlichen Stellungsgraphen. Bei Weiß/Schwarz gelten die Ergebnisse aus Sicht deiner gewählten Farbe. Bei „Beide Farben“ bestimmt die Vergleichsfarbe die Ergebnissicht, damit eigene Partien und Buch dieselbe Seite vergleichen. Zugrecht, Rochaderechte und ein tatsächlich relevantes en-passant-Feld gehören zum Stellungsschlüssel; Zugzähler gehören nicht dazu. Zugumstellungen werden zusammengeführt. Bei Stellungswiederholungen zählt pro Partie nur die erste Fortsetzung dieser Stellung, damit die Anteile nicht durch Wiederholungen steigen. Einige Partien können an einer Stellung enden; dann summieren sich die Fortsetzungsanteile zu weniger als 100 Prozent.

Am Brett ziehen oder eine Fortsetzung anklicken, mit Pfeiltasten oder Toolbar navigieren. Die Liste darunter zeigt die konkret gewählte Zugfolge. „Am Brett ansehen“ lädt die vollständige Originalzugfolge einer passenden Partie, zunächst an der gewählten Stellung. Über Vor/Endstellung die Partie weiterspielen; die Quelle ist daneben verlinkt. Freie legale Analysezüge bleiben möglich, auch wenn keine importierte Partie dazu passt. PGN-Verarbeitung und Indexaufbau erfolgen in einem Web Worker. Bei größeren Archiven kann der Neuaufbau einige Sekunden dauern.

Unter „Ins Eröffnungsrepertoire“ eine vorhandene oder neue Eröffnung wählen, optional die Variante benennen und „Sichtbare Variante hinzufügen“ drücken. Gespeichert wird ausschließlich der Pfad bis zur aktuellen Brettstellung, einschließlich des gemeinsamen Anfangs. Die Übernahme ergänzt den Baum, erhält bestehende IDs, Zweige und Namen und speichert lokal. „Eröffnung öffnen“ führt zur übernommenen Stellung im Editor. Für eine schwarze Trainingsvariante muss mindestens ein schwarzer Zug enthalten sein.

Importierte Partien sind ein erneut ladbarer lokaler Cache und nicht im bisherigen JSON-Repertoiresicherungsformat enthalten. Die hinzugefügten Eröffnungsvarianten sind dagegen Teil der normalen Sicherung. Nicht unterstützte Varianten, andere Startstellungen, laufende/abgebrochene oder unlesbare Partien werden ausgelassen und gezählt. Die API kann neue Partien zeitversetzt liefern. Enginebewertungen, Lichess-Partienimport und automatische Trainingsgewichtung sind noch nicht implementiert.

API-Referenz: [Chess.com Published-Data API](https://www.chess.com/news/view/published-data-api). Eigene Implementierung; kein Opening-Tree-Code übernommen.

## Vergleich mit dem Lichess-Buch

In „Fortsetzungen“ zwischen „Deine Partien“ und „Lichess-Buch“ wechseln. Über dem gesamten Ergebnisbalken und über jedem Zugbalken zeigt ein kleines goldenes Dreieck die Gewinnrate der anderen Quelle. Dazu steht deren Name mit Prozentwert. Die Dreiecksposition gehört zur grün dargestellten Siegquote; Remis zählen im Nenner mit, geben aber keine halben Siegpunkte. Ohne Vergleichspartien erscheint „—“, ohne Dreieck. Fehler und Ladezustände ergeben keine erfundenen Nullraten. Fortsetzungen aus beiden Modi lassen sich am Brett spielen und anschließend wie bisher ins Repertoire übernehmen.

Das Buch nutzt aggregierte gewertete Lichess-Partien aller Spielstärken. Bedenkzeit und Monatsbereich werden übernommen, Daily entspricht Correspondence. Der Filter „Gewertet/Ungewertet“ gilt nur für die persönlichen Partien; die Buchpopulation bleibt gewertet. „Andere“ hat keine passende Lichess-Bedenkzeit. Bei „Beide Farben“ lassen sich die Ergebnisse beider Quellen für Weiß oder Schwarz betrachten; die Ergebnisabzeichen in der Originalpartienliste beziehen sich weiterhin auf den importierten Spieler.

Die aktuelle API verlangt OAuth. „Mit Lichess verbinden“ öffnet die Freigabe direkt bei Lichess. Verwendet wird Authorization Code mit PKCE/S256, ohne optionale Kontorechte. Die Rückkehr wird per Zufallszustand, Herkunft und Ablaufzeit geprüft; Code und Zustand werden aus der Adresszeile entfernt. Danach wird die Analysestellung samt Filtern wiederhergestellt. Das Zugriffstoken bleibt ausschließlich im Arbeitsspeicher, bis zum Neuladen oder Trennen. Nur der kurzlebige PKCE-Handschlag und die Rückkehrstellung liegen vorübergehend im Sitzungsspeicher. Es entsteht kein Trainerkonto. Ein Passwort wird nicht im Trainer eingegeben. Token werden nur an den fest geprüften Lichess-Buchhost übertragen und gehören nicht in Sicherungen oder Protokolle.

Buchabfragen erfolgen nach 250 ms Ruhezeit, seriell und mit Abbruch veralteter Antworten. Ein begrenzter Sitzungscache vermeidet erneute Abfragen bereits besuchter Stellungen. HTTP 429 sperrt weitere Netzabrufe für mindestens eine Minute; nach 20 Sekunden erfolgt ein Timeout. Im persönlichen Modus bleiben die lokalen Daten auch ohne Buchverbindung nutzbar.

Referenzen: [Lichess Opening Explorer](https://lichess.org/api#tag/Opening-Explorer), [OAuth/PKCE](https://github.com/lichess-org/api/blob/master/doc/specs/tags/oauth/oauth.yaml), [Abrufregeln](https://lichess.org/page/api-tips). Authentifizierter Liveabruf, Quellenwechsel, gegenseitige Markierungen und Farbperspektiven sind im Browser geprüft, einschließlich 390-Pixel-Ansicht ohne Seitenüberlauf. Adapter, Raten, Perspektiven, Abbruch, Cache und Freigabeprotokoll sind automatisiert geprüft. Die Browser-Fetch-Funktion wird über einen Wrapper aufgerufen, damit sie keinen Klassenempfänger erhält; Regressionstests sichern den gültigen Aufrufkontext beim Token- und Buchabruf ab.

## Ton

Lokal gespeicherte Klänge: Die vom Nutzer bereitgestellten Sounds begleiten Zug, Schlagzug und Schach. Matt verwendet vorerst ebenfalls den Schachklang. Schach hat Vorrang vor einem Schlagklang. Automatische Gegenzüge im Drill verwenden dieselbe Zuordnung. Der eigene Ablehnungsklang bleibt unverändert; der bisherige Mattklang erklingt einmal beim Abschluss jeder Trainingsvariante.

Unten am Brett: Ton an/aus, Lautstärke und unter „⋯“ eine Vorschau aller sechs Ereignisse, einschließlich Variantenabschluss. Einstellungen bleiben in diesem Browser gespeichert. Audio startet erst nach einer Interaktion, entsprechend den Browserregeln; die App bleibt bei gesperrtem Audio bedienbar. Echte Smartphone-Audioprüfung steht aus.

Die drei bereitgestellten OGG-Dateien bleiben unverändert erhalten; für die Wiedergabe wurden WAV-Versionen ohne zusätzliche Effekte erstellt. `node scripts/generate-sounds.mjs` erzeugt nur die eigenen Klänge für Ablehnung und Variantenabschluss und überschreibt keine importierten Sounds. Herkunftshinweis: `public/sounds/ORIGIN.txt`. Die Entscheidung über die Veröffentlichungslizenz des eigenen Projekts bleibt offen.

`node scripts/normalize-sounds.mjs` erstellt die Wiedergabedateien in `public/sounds/normalized/`: gleiche aktive Lautstärke anhand des lautesten 50-ms-RMS-Fensters, aktuell −24 dBFS, mit mindestens 1 dB Abstand zur Übersteuerung. Nur der Pegel ändert sich; die Originale bleiben erhalten. Nach Neuerzeugung eines Originals die Normalisierung erneut ausführen. Unterschiede durch Klangfarbe und Lautsprecher lassen sich damit nicht vollständig ausschließen.

Die Datensicherung verwendet Formatversion 2 mit Eröffnungen und Zugbäumen. Frühere Sicherungen werden weiterhin eingelesen. Beim ersten Laden vorhandener Version-1-Daten wird jedes bisherige Kapitel zu einer Eröffnung; gemeinsame Zuganfänge werden zusammengeführt. Eine Kopie der ursprünglichen Daten bleibt unter `before-tree-migration` in IndexedDB erhalten. Die Umstellung erfolgt zusammen mit dieser Kopie in einer Transaktion.

Die Daten liegen in IndexedDB dieses Browserprofils. Ein anderer Browser, das Löschen von Websitedaten oder eine andere Adresse (auch localhost statt 127.0.0.1) ergibt einen anderen Speicher. Regelmäßig exportieren. Die App hat keine Anmeldung und keine Gerätesynchronisation. Ein Offline-Start ohne laufenden lokalen Server ist noch nicht eingerichtet.

## Darstellung

Oben rechts wechselt „Dunkel“/„Hell“ zwischen hellem Design und Dark Mode; auf schmalen Displays erscheint nur das Sonnen-/Mondsymbol. Beim ersten Besuch gilt die Systemeinstellung. Die gewählte Darstellung wird separat unter `chess-trainer-theme` im lokalen Browser gespeichert und vor dem ersten React-Render angewendet. Bei gesperrtem Browser-Speicher bleibt der Umschalter für die laufende Sitzung verwendbar. Die dunkle Palette steht in `src/theme.css`; Brettfelder und die Bedeutung von Hinweis-, Fehler- und Ergebnisfarben bleiben erhalten.

Hell/Dunkel einschließlich Neuladen, Dashboard, Eröffnungseditor, Erstellungsdialog und Explorer-Oberfläche im Browser geprüft. Die 390-Pixel-Ansicht hat keinen horizontalen Seitenüberlauf. Echte Smartphone-Gerätetests stehen weiterhin aus.

## Analyse-Vorschau (noch kein Release)

Einstieg: Dashboard → „Eigene Partien analysieren“ → „Aus deinen Partien lernen“. Der Analyseworker verwendet die oben gefilterten, lokal gespeicherten Partien. Mindesthäufigkeit, Tiefe und bedingter Mindestanteil filtern den gemeinsamen Zugbaum innerhalb automatisch vorgeschlagener Familien. Wiederholungen und Partiedubletten zählen nicht mehrfach. Namen beruhen auf der letzten erkannten Stellung innerhalb der gewählten Tiefe; Familien sind Vorschläge, keine perfekte Ontologie. Gruppen können umbenannt und mehreren bestehenden Eröffnungen derselben Farbe zugeordnet werden. Erst die ausdrückliche Batch-Bestätigung speichert den zusammengeführten Bestand in einer Bibliothekstransaktion; vorhandene Zweignamen werden nicht überschrieben.

Die Stellungsliste enthält maximal 500 häufige eigene Entscheidungsstellungen, einschließlich Zugumstellungen. Repertoireabdeckung wird stellungsbezogen bestimmt. Sortierung: Häufigkeit × (1 + Anteil Drillfehler) × (1 + auf 3 begrenzter Engineverlust/100); bei Übung innerhalb der letzten 24 Stunden halbe Priorität. Das ist eine erste nachvollziehbare Heuristik, kein validiertes Lernmodell. Niedrige persönliche Gewinnquote wird nicht als Eröffnungsfehler bezeichnet.

Buchvergleich: einheitliche Farbperspektive, Lichess-Ratinggruppen, Bedenkzeit und Monatsfilter. Der persönliche Wertungsfilter betrifft weiterhin nur eigene Partien. Referenz ist der im Buch enthaltene untersuchte eigene Zug an derselben Ausgangsstellung. Gewinnrate = Siege/N, Punktequote = (Siege + Remis/2)/N. Angezeigte Wilson-Intervalle (95 %) beziehen sich ausschließlich auf die binäre Gewinnrate und sind deskriptiv, nicht simultan. Kennzeichnung eines Vorteils benötigt Mindeststichproben beider Züge und einen Mindestunterschied über konservativen Hoeffding-Schranken: `sqrt(log(2*M/0.05)/(2*N))` je Rate, `M = angezeigte Stellungen * 218` als obere Zahl der betrachteten Zugraten. Grundlage sind unabhängige, identisch verteilte Bernoulli-Ergebnisse; wiederkehrende Spieler, Auswahlverzerrungen und Plattformunterschiede begrenzen die Aussage. Kein kausaler oder persönlicher Gewinnnachweis. Keine entsprechende Signifikanzbehauptung für die Punktequote.

Engine: Stockfish.js 18.0.8, Lite Single-Thread WASM, 16 MB Hash, maximal drei Hauptvarianten und wahlweise 1.500, 5.000 oder 15.000 ms pro Suche. Ist der untersuchte Zug nicht darunter, folgt eine eigene Suche mit gleicher Zeitgrenze. Rohbewertungen beziehen sich auf die ziehende Seite; Matt wird separat angezeigt. Suche ist vorläufig, nicht tiefenstabil; ein Abstand von 100 cp markiert einen Prüfhinweis, keinen garantierten Fehler. Jede Prüfung läuft im eigenen Worker, der bei Abbruch oder nach spätestens 45 Sekunden beendet wird. Kein Upload eigener Partien. Assets werden erst beim Klick auf die Prüfung geladen. Quellen/Lizenz: `public/engine/ATTRIBUTION.txt`, GPL-3.0 in `COPYING.txt`; vor kommerzieller Distribution Lizenzgestaltung gesondert entscheiden.

Übernommene Empfehlungen behalten vollständige legale Zugpfade und bis zu sechs Halbzüge Fortsetzung. Bei neuen Trainingseröffnungen wird `trainingRoot` gespeichert, damit der Drill auch nach erneutem Öffnen an der untersuchten Stellung beginnt. Bestehende Sicherungen ohne dieses Feld bleiben lesbar. Übernahme in bestehende Eröffnungen ergänzt deren akzeptierte Antworten; ungewünschte alte Antworten gegebenenfalls über den Variantenbaum entfernen. Keine automatische Repertoireänderung allein aufgrund einer Empfehlung.

Lernereignisse werden in der separaten IndexedDB `chess-trainer-analysis` gespeichert: richtige Antworten, legale Fehlzüge, manuelle Hinweise, letzte Übung und jüngster Engineverlust. Schlüssel aus Trainingsfarbe und Stellungsrechten; illegale Versuche und eigene Brettmarkierungen zählen nicht. Buch-/Enginecache ist nach sieben Tagen ungültig und auf 500 Einträge begrenzt. Der normale Eröffnungsexport enthält den Trainingsbeginn, jedoch weder die zusätzliche Lernhistorie noch den Analysecache. Websitedaten zu löschen entfernt diese lokalen Zusatzdaten.

Reproduzierbare Assets: `npm.cmd run prepare:data` baut den Namenskatalog aus der mitgelieferten, gepinnten Quelldatei; `npm.cmd run prepare:engine` kopiert die fest gepinnten Lite-Assets aus dem npm-Paket. `public/data/ATTRIBUTION.txt` hält die Lichess-Quellrevision und CC0 fest. Keine Daten- oder Engineaktualisierung beim normalen App-Start.

## Prüfen

Android-Testversion und wiederholbarer APK-Build: [ANDROID.md](ANDROID.md). `npm run android:apk` baut eine eigenständig nutzbare Demo-App; GitHub Actions baut künftig bei Releases mit enthaltenem Android-Workflow automatisch eine APK.

Brettmarkierungen in Editor, Explorer und Training: Rechtsklick markiert ein Feld rot; Ziehen mit der rechten Maustaste setzt einen Pfeil. Erneutes Zeichnen derselben Markierung entfernt sie. Springer-Pfeile und entsprechende Trainingshinweise verlaufen rechtwinklig, mit der längeren Strecke zuerst. Linksklick oder Stellungswechsel löschen eigene Markierungen; sie werden nicht gespeichert.

Varianten entfernen: Rechtsklick oder ⋮ am Baumknoten bzw. Rechtsklick in der Zugliste → „Ab diesem Zug löschen“. Nach Bestätigung werden der gewählte Zug und seine Fortsetzungen im Entwurf entfernt. „Änderungen speichern“ übernimmt das Ergebnis, „Änderungen verwerfen“ stellt den gespeicherten Baum wieder her. Das Kontextmenü der Anfangsstellung kann den ganzen Variantenbaum leeren.

```powershell
npm.cmd test
npm.cmd run build
```

Schachregeln: chess.js unter BSD-2-Clause. Weitere Abhängigkeiten und ihre Hinweise sind in den installierten Paketen enthalten; ein Hinweis zu chess.js wird auch mit der App ausgeliefert. Opening-Tree-Code und -Assets werden nicht verwendet. Die Lizenz des eigenen Projektcodes ist noch nicht gewählt.

Die zwölf lokal gespeicherten SVG-Figuren in `public/pieces/` stammen aus dem klassischen transparenten Figurensatz von Cburnett auf Wikimedia Commons. Gewählte Lizenz: CC BY-SA 3.0. Die SVG-Dateien werden unverändert verwendet. Quellen, Urheber und Lizenzlink stehen in `public/pieces/ATTRIBUTION.txt`, erreichbar über den Figurenhinweis im Seitenfuß. Beim normalen Verwenden der App werden keine Bilder von Wikimedia nachgeladen.
