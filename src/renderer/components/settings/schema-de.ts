export const DE_GROUP_TITLES: Record<string, string> = {
	Prompt: "Eingabeaufforderung",
	"Startup & Updates": "Start & Aktualisierungen",
	Git: "Git",
	Theme: "Design",
	Composer: "Eingabebereich",
	"Status Line": "Statuszeile",
	Images: "Bilder",
	Display: "Anzeige",
	Input: "Eingabe",
	"Magic Keywords": "Magische Schlüsselwörter",
	Notifications: "Benachrichtigungen",
	Power: "Energie",
	Prewalk: "Prewalk",
	Services: "Dienste",
	Vision: "Bilderkennung",
	Thinking: "Denktiefe",
	Sampling: "Stichprobenziehung",
	"Retry & Fallback": "Wiederholungsversuche & Ausweichoptionen",
	Fireworks: "Fireworks",
	"Tiny Model": "Kleines Modell",
	Agent: "Agent",
	Protocol: "Protokoll",
	Timeouts: "Zeitlimits",
	Privacy: "Datenschutz",
	Advisor: "Berater",
	General: "Allgemein",
	Chat: "Chat",
	Compaction: "Kontextkomprimierung",
	Experimental: "Experimentell",
	Sharpshooter: "Sharpshooter",
	"Auto-Learn": "Automatisches Lernen",
	Mnemopi: "Mnemopi",
	Hindsight: "Hindsight",
	"Rules (TTSR)": "Regeln (TTSR)",
	Editing: "Bearbeitung",
	"Output Limits": "Ausgabelimits",
	Reading: "Lesen",
	"Read Summaries": "Zusammenfassungen beim Lesen",
	Approvals: "Freigaben",
	"Available Tools": "Verfügbare Werkzeuge",
	Todos: "Aufgaben",
	"Grep & Browser": "Grep & Browser",
	Computer: "Computer",
	Execution: "Ausführung",
	GitHub: "GitHub",
	"Discovery & MCP": "Erkennung & MCP",
	"Binary Ninja": "Binary Ninja",
	Developer: "Entwicklung",
	LSP: "LSP",
	Bash: "Bash",
	"Eval & Runtimes": "Auswertung & Laufzeitumgebungen",
	Isolation: "Isolation",
	Subagents: "Unteragenten",
	Modes: "Modi",
	Skills: "Fähigkeiten",
	"Commands & Skills": "Befehle & Fähigkeiten",
	Extensions: "Erweiterungen",
	"IDA Pro": "IDA Pro",
	Speech: "Sprache",
	Collab: "Zusammenarbeit",
	Stream: "Streaming",
	"Power (macOS)": "Energie (macOS)",
	Disassembler: "Disassembler",
	Find: "Suchen",
	Ghidra: "Ghidra",
};

export const DE_SETTINGS: Record<string, { label?: string; description?: string }> = {
	"auth.broker.url": {
		label: "URL des Authentifizierungsbrokers",
	},
	"auth.broker.token": {
		label: "Zugriffstoken des Authentifizierungsbrokers",
	},
	"auth.accountPolicies": {
		label: "Kontorichtlinien",
	},
	enabledModels: {
		label: "Aktivierte Modelle",
	},
	enabledProviders: {
		label: "Aktivierte Anbieter",
	},
	disabledProviders: {
		label: "Deaktivierte Anbieter",
	},
	modelRoleStorage: {
		label: "Speicherort für Modellrollen",
		description: "Speicherort für Rollenzuweisungen in der Modellauswahl",
	},
	modelRoles: {
		label: "Modellrollen",
	},
	modelPresets: {
		label: "Modellvoreinstellungen",
	},
	modelTags: {
		label: "Modell-Tags",
	},
	modelProviderOrder: {
		label: "Anbieterreihenfolge je Modell",
	},
	cycleOrder: {
		label: "Reihenfolge beim Durchwechseln der Modelle",
	},
	setupVersion: {
		label: "Einrichtungsversion",
	},
	autoResume: {
		label: "Automatisch fortsetzen",
		description: "Die letzte Sitzung im aktuellen Verzeichnis automatisch fortsetzen",
	},
	"git.enabled": {
		label: "Git-Integration aktivieren",
		description:
			"Git-Branch, Status und Informationen zu Pull Requests in der TUI anzeigen und Repository-Metadaten verfolgen.",
	},
	"theme.dark": {
		label: "Dunkles Design",
		description: "Design für Terminals mit dunklem Hintergrund",
	},
	"theme.light": {
		label: "Helles Design",
		description: "Design für Terminals mit hellem Hintergrund",
	},
	symbolPreset: {
		label: "Symbolsatz",
		description: "Glyphensatz für Symbole und Zeichen (Unicode, Nerd Font oder ASCII)",
	},
	colorBlindMode: {
		label: "Modus für Farbenblindheit",
		description: "Hinzufügungen in Diffs blau statt grün darstellen",
	},
	"composer.providerIcon": {
		label: "Anbietersymbol",
		description: "Zeigt in der nativen Eingabeleiste das Anbietersymbol vor dem Modellnamen an.",
	},
	"composer.shape": {
		label: "Form des Eingabebereichs",
		description: "Erscheinungsbild des Eingabefelds und der Statusleiste",
	},
	"composer.tokenRate": {
		label: "Token-Generierungsrate",
		description:
			"Die aktuelle Token-Generierungsrate (Token/Sekunde) anzeigen: in der Ausführungszeile neben dem Sitzungsnamen oder in der Basisleiste des Eingabebereichs direkt hinter der Denktiefe. Der letzte Wert bleibt zwischen den Interaktionen erhalten. Die Schätzung basiert auf den gestreamten Änderungen und wird nach Abschluss jeder Nachricht anhand der vom Anbieter abgerechneten Ausgabetoken korrigiert.",
	},
	"statusLine.preset": {
		label: "Statusleistenvorlage",
		description: "Vordefinierte Konfiguration für die Statusleiste",
	},
	"statusLine.separator": {
		label: "Trennzeichen der Statusleiste",
		description: "Stil der Trennzeichen zwischen den Segmenten",
	},
	"statusLine.contextLine": {
		label: "Kontextanzeigelinie",
		description:
			"Darstellung der Kontextauslastung auf der Linie zwischen den linken und rechten Segmenten (nur bei Eingabebereichen mit Rahmen)",
	},
	"statusLine.sessionAccent": {
		label: "Akzentfarbe der Sitzung",
		description:
			"Die Farbe des Sitzungsnamens für den Rahmen des Eingabebereichs und die Freiflächen der Statusleiste verwenden",
	},
	"statusLine.transparent": {
		label: "Transparente Statusleiste",
		description:
			"Den Standardhintergrund des Terminals für die Statusleiste anstelle von `statusLineBg` des Designs verwenden. Die abschließenden Powerline-Elemente werden ausgeblendet, da sie für den Übergang zum Terminalhintergrund einen kontrastierenden Hintergrund benötigen.",
	},
	"statusLine.compactThinkingLevel": {
		label: "Kompakte Denktiefe",
		description:
			"Die Denktiefe als Symbol neben dem Modellnamen anstelle des separaten Suffixes ` - <level>` anzeigen; im Tern-Eingabebereich als Symbol auf der Modellbeschriftung anstelle einer separaten Beschriftung (zum Wechseln der Denktiefe auf das Symbol klicken).",
	},
	"statusLine.showHookStatus": {
		label: "Hook-Status anzeigen",
		description: "Hook-Statusmeldungen unterhalb der Statusleiste anzeigen",
	},
	"statusLine.leftSegments": {
		label: "Linke Segmente der Statuszeile",
	},
	"statusLine.rightSegments": {
		label: "Rechte Segmente der Statuszeile",
	},
	"statusLine.segmentOptions": {
		label: "Segmentoptionen der Statuszeile",
	},
	"terminal.showImages": {
		label: "Eingebettete Bilder anzeigen",
		description: "Bilder direkt im Terminal anzeigen",
	},
	"images.noAutoResize": {
		label: "Originalgröße von Bildern beibehalten",
		description:
			"Anhänge und @file-Bilder nicht auf 1568 px verkleinern. Anbieter können große Bilder ablehnen. Bilder aus before_agent_start-Erweiterungen und benutzerdefinierten Nachrichten bleiben begrenzt. Kontext-Hooks verkleinern keine Bilder; inkompatible WebP-Bilder werden in Originalgröße neu codiert.",
	},
	"images.blockImages": {
		label: "Bilder blockieren",
		description: "Keine Bilder an LLM-Anbieter senden",
	},
	"tui.maxInlineImageColumns": {
		label: "Maximale Spaltenzahl für eingebettete Bilder",
	},
	"tui.maxInlineImageRows": {
		label: "Maximale Zeilenzahl für eingebettete Bilder",
	},
	"tui.maxInlineImages": {
		label: "Maximale Anzahl eingebetteter Bilder",
	},
	"tui.resizeScrollback": {
		label: "Scrollback-Puffer aktualisieren",
		description:
			"Art der Aktualisierung der im Scrollback-Puffer gespeicherten Verlaufszeilen nach einer Änderung der Terminalgröße",
	},
	"terminal.showProgress": {
		label: "Fortschrittsanzeige im Terminal",
		description:
			"Eine unbestimmte Fortschrittsanzeige über OSC 9;4 senden, während der Agent arbeitet oder den Kontext pflegt (in Tern immer aktiviert)",
	},
	"terminal.programStatus": {
		label: "Programmstatus (OSC 7501)",
		description:
			"Den Agentenstatus über OSC 7501 senden: arbeitet, wartet auf Sie, abgeschlossen oder mit Fehler beendet; für Anzeigen auf Terminal-Tabs und eingehende Nachrichten an den Agenten",
	},
	"tui.codeFrame": {
		label: "Codeblöcke einrahmen",
		description: "Zeigt Codeblöcke im Terminal mit Trennlinien statt mit Markdown-Begrenzungen an.",
	},
	"tui.textSizing": {
		label: "Große Überschriften (Kitty)",
		description:
			"Markdown-H1-Überschriften mithilfe des OSC-66-Protokolls zur Textgrößenanpassung in Kitty in doppelter Größe anzeigen. Funktioniert nur im Kitty-Terminal und wird andernorts ignoriert. Standardmäßig deaktiviert.",
	},
	"tui.renderMermaid": {
		label: "Mermaid-Diagramme anzeigen",
		description: "Mermaid-Codeblöcke in ASCII-Diagramme umwandeln",
	},
	"tui.renderSvg": {
		label: "SVG-Bilder anzeigen",
		description:
			"Den Agenten dazu anregen, Diagramme und Graphen im SVG-Format zu erstellen und sie in grafikfähigen Terminals als Bilder anzuzeigen",
	},
	"tui.autoGraph": {
		label: "Automatisch Graphen aus Tabellen erstellen",
		description:
			"Unter numerischen Tabellen in den Antworten des Agenten Graphen in den Farben Ihres Designs zeichnen (in grafikfähigen Terminals)",
	},
	"tui.reactions": {
		label: "Reaktionen des Agenten",
		description: "Dem Agenten erlauben, in seiner Nachrichtenblase mit Emojis auf Ihre Nachrichten zu reagieren",
	},
	"tui.codexResetFireworks": {
		label: "Feuerwerk beim Zurücksetzen des Codex-Kontingents",
		description:
			"Außerplanmäßige Zurücksetzungen des wöchentlichen Codex-Nutzungskontingents und neu angesammelte Zurücksetzungen mit einem Feuerwerk im oberen Bildschirmdrittel markieren; das Feuerwerk bleibt sichtbar, bis Sie ⎋ drücken",
	},
	"tui.titleState": {
		label: "Arbeitsstatus im Terminaltitel",
		description:
			"Den Agentenstatus im Trennzeichen des Terminaltitels anzeigen: animierter Indikator während der Arbeit (statisches ':' unter WSL), '>', wenn Sie an der Reihe sind, und '!', wenn der Agent auf Sie wartet",
	},
	"tui.titleSpinner": {
		label: "Aktivitätsanzeige im Terminaltitel",
		description:
			"Zeichensatz für die Aktivitätsanzeige im Terminaltitel: animierte Braillezeichen, zunehmender Mond, einfacher Punktekreis oder Linien aus ASCII-Zeichen",
	},
	"tui.hyperlinks": {
		label: "Hyperlinks im Terminal",
		description:
			"Pfade und URLs als OSC-8-Hyperlinks formatieren, die sich im Terminal per Klick öffnen lassen (auto: Unterstützung automatisch erkennen; off: nie; always: immer)",
	},
	"tui.mouse": {
		label: "Per Mausklick fokussieren",
		description:
			"Mausklicks in der Hauptsitzung erfassen, damit Karten aktiver Unteragenten und HUD-Zeilen per Klick fokussiert und Ziele beim Darüberfahren hervorgehoben werden. Wenn aktiviert, wählen Sie Text mit ⇧+Ziehen aus und scrollen mit ⇧+Mausrad",
	},
	"tui.tight": {
		label: "Kompaktes Layout",
		description: "Den horizontalen Abstand von einem Zeichen links und rechts der Terminalausgabe entfernen",
	},
	"display.shimmer": {
		label: "Schimmereffekt",
		description: "Animationsstil für Arbeits- und Ladehinweise",
	},
	"display.pinnedAgents": {
		label: "Unteragentenkarten",
		description:
			"Karten an der Stelle im Gespräch anzeigen, an der Unteragenten gestartet wurden, auch nach deren Abschluss. Aus: Karten ausblenden; Kompakt: Kurzinformationen anzeigen; Vollständig: zusätzlich den Fortschritt anzeigen.",
	},
	"display.subagentLivePreview": {
		label: "Unteragentenvorschau",
		description:
			"Den aktuellen oder zuletzt ausgeführten Werkzeugaufruf jedes angehefteten Unteragenten unter seiner Zeile anzeigen",
	},
	"display.smoothStreaming": {
		label: "Flüssige Streaming-Ausgabe",
		description:
			"Assistententext und den Eingabedatenstrom der Werkzeuge flüssig anzeigen, sobald Datenfragmente eintreffen",
	},
	"display.hideToolActivity": {
		label: "Werkzeugaktivität ausblenden",
		description: "Vom Modell veranlasste Werkzeugaufrufe und deren Ergebnisse im Verlauf ausblenden",
	},
	"display.showTokenUsage": {
		label: "Tokenverbrauch anzeigen",
		description: "Den Tokenverbrauch pro Gesprächsrunde in den Nachrichten des Assistenten anzeigen",
	},
	"display.showTurnTime": {
		label: "Dauer der Gesprächsrunde anzeigen",
		description:
			"Die gesamte Zeit von der Eingabe bis zur Rückgabe der Kontrolle (einschließlich Werkzeugaufrufen) in der Verbrauchszeile der Assistentennachricht anzeigen",
	},
	"display.cacheMissMarker": {
		label: "Markierung für Cache-Fehltreffer",
		description:
			"Nach einer Assistentenantwort eine Trennlinie anzeigen, wenn die Anfrage keinen Treffer im Prompt-Cache erzielt hat",
	},
	"display.collapseCompacted": {
		label: "Verdichteten Verlauf einklappen",
		description:
			"Den Verlauf vor der Kontextverdichtung im aktuellen Protokoll hinter der Zusammenfassungstrennlinie einklappen; deaktivieren, um den vollständigen Verlauf mit einer Trennlinie bei jeder Kontextverdichtung anzuzeigen",
	},
	showHardwareCursor: {
		label: "Hardwarecursor anzeigen",
		description: "Den Terminalcursor zur Unterstützung von IME anzeigen",
	},
	"tui.imeSafeCursor": {
		label: "IME-sicheres Eingabelayout",
		description:
			"Die untere Umrandung des Eingabefelds in eine eigene Zeile verschieben, damit noch nicht bestätigter IME-Text unter macOS sie nicht verdrängt",
	},
	steeringMode: {
		label: "Steuerungsmodus für die Warteschlange",
		description: "Verarbeitung von Nachrichten in der Warteschlange, während der Agent arbeitet",
	},
	followUpMode: {
		label: "Modus für Folgenachrichten",
		description: "Verarbeitung von Folgenachrichten nach Abschluss einer Gesprächsrunde",
	},
	interruptMode: {
		label: "Unterbrechungsmodus",
		description: "Festlegen, wann Steuerungsnachrichten die Werkzeugausführung unterbrechen",
	},
	"tui.vimMode": {
		label: "Vim-Bearbeitungsmodus",
		description:
			"Modale Bearbeitung der Eingabe. ⎋ verlässt den Einfügemodus; im Normalmodus stehen hjkl, 0, $, ^, w, b, e, gg, G, Wiederholungszahlen, x/D/C, dd/yy, p und u zur Verfügung; Operatoren akzeptieren Bewegungsbefehle oder Textobjekte (diw, ca(, dap); v/V startet die visuelle Auswahl, y kopiert, d löscht",
	},
	"tui.vimModeDisplay": {
		label: "Vim-Modusanzeige",
		description: "Darstellung des aktuellen Vim-Modus in der Statusleiste",
	},
	"tui.vimShowCommand": {
		label: "Vim-Befehl während der Eingabe anzeigen",
		description:
			"Den gerade eingegebenen Befehl in der Statusleiste anzeigen, auch wenn die Modusanzeige ausgeblendet ist",
	},
	"tui.vimYankToClipboard": {
		label: "Aus Vim in die Systemzwischenablage kopieren",
		description:
			'Jeder Kopiervorgang mit einem Yank-Befehl kopiert in die Systemzwischenablage. Wenn deaktiviert, tun dies nur "+y und "*y',
	},
	"tui.vimStartMode": {
		label: "Anfänglicher Vim-Modus",
		description: "Eingabemodus beim Start, nach dem Senden einer Nachricht und in Textfeldern von Dialogen",
	},
	"loop.mode": {
		label: "Schleifenmodus",
		description: "Verhalten zwischen /loop-Durchläufen, bevor die Eingabe erneut gesendet wird",
	},
	"loop.conditionTimeoutMs": {
		label: "Zeitlimit für Schleifenbedingungen (ms)",
		description:
			"Maximale Wartezeit für den Bedingungsbefehl von `/loop --while` / `--until`; danach wird ein Fehler angenommen und die Schleife beendet. Mit 0 unbegrenzt warten",
	},
	"composer.recallClearedDrafts": {
		label: "Gelöschte Entwürfe wiederherstellen",
		description:
			"Mit Ctrl+C gelöschte Entwürfe bis zum Beenden im lokalen ↑/↓-Verlauf behalten; das Deaktivieren wirkt sich auf zukünftige Löschvorgänge aus",
	},
	doubleEscapeAction: {
		label: "Aktion bei zweimaligem Drücken von Escape",
		description:
			"Aktion beim zweimaligen Drücken von ⎋ im leeren Eingabefeld: Verlaufsauswahl zum Zurückspringen öffnen, Sitzungsbaum öffnen oder nichts tun",
	},
	"input.bareExitOnEmptySession": {
		label: "Beenden-Befehle in einer leeren Sitzung",
		description:
			"Wenn vor der ersten Nachricht nur `exit`, `quit` oder `q` gesendet wird (unabhängig von Groß- und Kleinschreibung), ohne Modellaufruf beenden",
	},
	"input.bareSlashCommands": {
		label: "Befehle ohne Schrägstrich",
		description:
			"Das Senden eines Befehlsnamens ohne vorangestelltes `/` (z. B. `model`, `compact`) führt den entsprechenden Befehl aus; wenn die Sitzung bereits Nachrichten enthält, zur Bestätigung zweimal die Eingabetaste drücken",
	},
	treeFilterMode: {
		label: "Sitzungsbaumfilter",
		description: "Standardfiltermodus beim Öffnen des Sitzungsbaums",
	},
	autocompleteMaxVisible: {
		label: "Anzahl der Autovervollständigungsvorschläge",
		description: "Maximale Anzahl sichtbarer Einträge in der Autovervollständigungsliste (3–20)",
	},
	"spelling.typoDetection": {
		label: "Rechtschreibfehler erkennen (macOS)",
		description: "Falsch geschriebene Wörter in der Eingabe mithilfe der aktivierten macOS-Wörterbücher markieren",
	},
	"spelling.autocomplete": {
		label: "Wortvervollständigung",
		description:
			"Vorschläge zur Wortvervollständigung direkt in der Zeile anzeigen: ⇥ fügt den Vorschlag mit Leerzeichen ein, → ohne Leerzeichen",
	},
	"composer.predictions": {
		label: "Eingabevorhersagen",
		description:
			"Nach Abschluss einer Gesprächsrunde das aktive Modell Ihre nächste Nachricht vorhersagen lassen und sie als blassen Text im leeren Eingabefeld anzeigen; ⇥ oder → fügt den Text ein, ohne ihn zu senden. Zusätzliche Kosten: Nach jeder abgeschlossenen Gesprächsrunde wird eine weitere kostenpflichtige Anfrage mit dem gesamten Gespräch gesendet (in /stats erfasst)",
	},
	"spelling.autocorrect": {
		label: "Autokorrektur (macOS)",
		description:
			"Zuverlässige Rechtschreibkorrekturen von macOS anwenden, nachdem ein Wort vollständig eingegeben wurde",
	},
	emojiAutocomplete: {
		label: "Emoji-Autovervollständigung",
		description:
			"Emojis anhand von Kurzcodes wie `:name:` vorschlagen und textbasierte Emoticons wie `:D` oder `:-)` umwandeln",
	},
	"paste.largeMenuThreshold": {
		label: "Menü für umfangreiche Einfügungen",
		description:
			"Wenn eingefügter Inhalt diese Zeilenzahl erreicht, ein Menü anzeigen: als Codeblock formatieren, in XML-Tags einschließen oder in einer Datei speichern. 0 deaktiviert das Menü (umfangreiche Einfügungen werden weiterhin zur Markierung [Paste] zusammengeklappt).",
	},
	"startup.quiet": {
		label: "Stiller Start",
		description: "Begrüßungsbildschirm und Startmeldungen überspringen",
	},
	"startup.showSplash": {
		label: "Startbildschirm anzeigen",
		description:
			"Beim normalen interaktiven Start den vollständigen animierten Startbildschirm anzeigen, ohne die Einrichtung erneut auszuführen. Beim stillen Start wird der Startbildschirm ausgeblendet.",
	},
	"startup.setupWizard": {
		label: "Einrichtungsassistent",
		description: "Neue Schritte zur Ersteinrichtung einmal pro Einrichtungsversion anzeigen",
	},
	"startup.checkUpdate": {
		label: "Nach Updates suchen",
		description: "Beim Start nach Updates für omp suchen",
	},
	"update.channel": {
		label: "Updatekanal",
		description: "Updatekanal für den Befehl omp update und die Updateprüfung beim Start",
	},
	"marketplace.autoUpdate": {
		label: "Automatische Marktplatz-Updates",
		description: "Beim Start nach Updates für Agent-Pakete suchen",
	},
	"startup.changelogMode": {
		label: "Änderungsübersicht beim Start",
		description: "Festlegen, ob Updateinformationen beim Start kurz, vollständig oder gar nicht angezeigt werden",
	},
	"magicKeywords.enabled": {
		label: "Magische Schlüsselwörter",
		description:
			"Versteckte Hinweise für die speziellen Schlüsselwörter ultrathink, orchestrate, workflowz und jevify aktivieren",
	},
	"magicKeywords.ultrathink": {
		label: "Schlüsselwort ultrathink",
		description:
			"Dem speziellen Schlüsselwort ultrathink erlauben, automatisch die maximale Denktiefe anzufordern und einen versteckten Hinweis hinzuzufügen",
	},
	"magicKeywords.orchestrate": {
		label: "Schlüsselwort orchestrate",
		description:
			"Dem speziellen Schlüsselwort orchestrate erlauben, einen versteckten Hinweis zur Koordination mehrerer Agenten hinzuzufügen",
	},
	"magicKeywords.workflow": {
		label: "Workflow-Schlüsselwort",
		description:
			"Erlaubt dem speziellen Schlüsselwort workflowz, eine verborgene Nachricht zum Evaluierungsablauf hinzuzufügen",
	},
	"magicKeywords.jevify": {
		label: "Jevify-Schlüsselwort",
		description:
			"Erlaubt dem speziellen Schlüsselwort jevify, eine verborgene Nachricht zur Stapelklassifizierung durch den Evaluator hinzuzufügen",
	},
	"completion.notify": {
		label: "Abschlussbenachrichtigung",
		description: "Benachrichtigen, wenn der Agent seinen Durchgang beendet",
	},
	"error.notify": {
		label: "Fehlerbenachrichtigung",
		description: "Benachrichtigen, wenn der Agent wegen eines Fehlers anhält",
	},
	"ask.timeout": {
		label: "Zeitlimit für Freigabeanfragen",
		description:
			"Nach der angegebenen Anzahl von Sekunden automatisch die empfohlene Option auswählen (0 = deaktiviert). Begrenzt auch die Wartezeit für cfg://-Freigabeanfragen; bleibt eine Antwort aus, wird der Eintrag abgelehnt, statt automatisch eine Option auszuwählen",
	},
	"ask.notify": {
		label: "Anfragebenachrichtigung",
		description: "Benachrichtigen, wenn das Werkzeug ask auf eine Eingabe wartet",
	},
	"recap.enabled": {
		label: "Zusammenfassung nach Inaktivität",
		description:
			"Nach einer Inaktivitätsphase des Terminals eine kurze LLM-Zusammenfassung des aktuellen Zustands erstellen",
	},
	"recap.idleSeconds": {
		label: "Wartezeit bis zur Zusammenfassung",
		description: "Dauer der Inaktivität in Sekunden, nach der eine Zusammenfassung angezeigt wird",
	},
	"power.sleepPrevention": {
		label: "Ruhezustand verhindern",
		description:
			"Verhindert während aktiver Sitzungen, dass das System in den Ruhezustand wechselt. Die Stufen bauen aufeinander auf: Jede Stufe umfasst zusätzlich die Optionen aller vorherigen Stufen.",
	},
	"prewalk.enabled": {
		label: "Prewalk aktivieren",
		description:
			"Beginnt die Arbeit mit dem aktiven Modell und wechselt beim ersten Bearbeitungs- oder Schreibvorgang nach Erscheinen der durch den Planungshinweis erzeugten Aufgabenliste zu einem schnellen, kostengünstigen Modell (standardmäßig die Rolle 'smol'). Das leistungsstarke Modell plant, legt die Aufgaben fest und beginnt mit der Umsetzung, bevor es die Arbeit übergibt. Kann pro Sitzung mit den Optionen --prewalk / --no-prewalk überschrieben werden.",
	},
	"prewalk.auto": {
		label: "Automatisches Prewalk",
		description:
			"Prüft mit dem über die Rolle 'judge' ausgewählten integrierten Bewertungsmodell, ob die neue Hauptaufgabe des Benutzers von Anfang an komplexes Schlussfolgern erfordert. Erfordert das integrierte Bewertungsmodell; ohne dieses erfolgt keine Klassifizierung. Unabhängig von der Option „Prewalk aktivieren“.",
	},
	"prewalk.autoTarget": {
		label: "Zielmodell für automatisches Prewalk",
		description:
			"Modell oder Rolle (standardmäßig '@smol'), an das bzw. die automatisches Prewalk die Arbeit beim ersten Bearbeitungs- oder Schreibvorgang übergibt.",
	},
	"providers.maxInFlightRequests": {
		label: "Maximale Anzahl gleichzeitiger Anfragen",
		description:
			'Maximale Anzahl gleichzeitiger LLM-Anfragen pro Anbieter-ID (z. B. "openai" oder "anthropic"), gemeinsam genutzt von lokalen OMP-Prozessen mit demselben Konfigurationsstammverzeichnis. Für nicht aufgeführte Anbieter gilt keine Begrenzung.',
	},
	"images.describeForTextModels": {
		label: "Bilder für Textmodelle beschreiben",
		description:
			"Wenn einem Modell ohne Bildverarbeitung ein Bild angehängt wird, das Bild unter local:// speichern und eine Beschreibung durch ein bildfähiges Modell hinzufügen, statt das Bild zu ignorieren",
	},
	defaultThinkingLevel: {
		label: "Denktiefe",
		description: "Tiefe des Schlussfolgerns für Modelle, die eine einstellbare Denktiefe unterstützen",
	},
	hideThinkingBlock: {
		label: "Denkblöcke ausblenden",
		description: "Blöcke mit Denkprozessen in den Antworten des Assistenten ausblenden",
	},
	expandThinkingBlocks: {
		label: "Denkblöcke aufgeklappt lassen",
		description: "Abgeschlossene Denkblöcke aufgeklappt lassen, statt sie am Ende des Durchgangs einzuklappen",
	},
	proseOnlyThinking: {
		label: "Nur Fließtext in Denkblöcken",
		description: "Codeblöcke aus Zusammenfassungen der Denkprozesse entfernen und durch Auslassungspunkte ersetzen",
	},
	omitThinking: {
		label: "Zusammenfassungen der Denkprozesse weglassen",
		description:
			"Vorgelagerte Anbieter auffordern, Zusammenfassungen der Denkprozesse vollständig aus den Antworten zu entfernen (sofern unterstützt)",
	},
	externalThinking: {
		label: "Externe Denktiefe",
		description:
			"Privater Entwurf, der Benutzern nicht angezeigt wird. Deaktiviert das Schlussfolgern von GPT, Claude und Gemini, sofern unterstützt",
	},
	"model.loopGuard.enabled": {
		label: "Schleifenschutz",
		description: "Schleifen im Denk- und Textstrom des Modells automatisch erkennen",
	},
	"model.loopGuard.checkAssistantContent": {
		label: "Text auf Wiederholungen prüfen",
		description: "Mit dem Schleifenschutz neben den Denkprotokollen auch Textnachrichten des Assistenten prüfen",
	},
	"model.loopGuard.toolCallReminder": {
		label: "Bei Schleifen an Werkzeugaufrufe erinnern",
		description:
			"Wenn Gemini viele Planungsüberschriften hintereinander ohne Werkzeugaufruf erzeugt, die weitere Ausgabe von Überlegungen beenden und dieselbe Anfrage mit einer Erinnerung an den Werkzeugaufruf fortsetzen (erfordert den Schleifenschutz).",
	},
	"model.toolCallLoopGuard.enabled": {
		label: "Schleifenschutz für Werkzeugaufrufe",
		description:
			"Identische aufeinanderfolgende Werkzeugaufrufe über mehrere Durchgänge hinweg erkennen und einen Korrekturhinweis hinzufügen",
	},
	"model.toolCallLoopGuard.threshold": {
		label: "Schwellenwert für Werkzeugaufrufschleifen",
		description:
			"Anzahl aufeinanderfolgender identischer Werkzeugaufrufe, ab der ein Korrekturhinweis hinzugefügt wird",
	},
	"model.toolCallLoopGuard.exemptTools": {
		label: "Ausnahmen vom Schleifenschutz für Werkzeugaufrufe",
		description:
			"Namen der Werkzeuge, die wiederholt hintereinander aufgerufen werden dürfen, ohne den durchgangsübergreifenden Schleifenschutz auszulösen",
	},
	inlineToolDescriptors: {
		label: "Werkzeugbeschreibungen einbetten",
		description:
			"Vollständige Werkzeugbeschreibungen zur Systemanweisung hinzufügen und sowohl die übergeordneten als auch die verschachtelten Beschreibungen aus dem Werkzeugschema des Anbieters entfernen, damit die Beschreibungen nur einmal gesendet werden. Im automatischen Modus ist diese Option für Gemini-Modelle aktiviert und für alle anderen Modelle deaktiviert",
	},
	includeModelInPrompt: {
		label: "Modell in die Systemanweisung aufnehmen",
		description:
			"Die ID des aktiven Modells zur Systemanweisung hinzufügen, damit der Agent weiß, welches Modell ausgeführt wird",
	},
	includeWorkspaceTree: {
		label: "Verzeichnisbaum des Arbeitsbereichs einbeziehen",
		description:
			"Den Verzeichnisbaum des Arbeitsbereichs zur Systemanweisung hinzufügen. HINWEIS: Wenn sich Dateien ändern, kann dies den sitzungsübergreifenden Zwischenspeicher für Anweisungen ungültig machen.",
	},
	skillful: {
		label: "Fähigkeiten in der Systemanweisung auflisten",
		description:
			"Verfügbare Fähigkeiten in der Systemanweisung auflisten. Zum Einsparen von Kontext deaktivieren; kann pro Sitzung mit dem Befehl /skillful geändert werden",
	},
	personality: {
		label: "Kommunikationsstil",
		description: "Kommunikationsstil, der dem Persönlichkeitsabschnitt der Systemanweisung hinzugefügt wird",
	},
	temperature: {
		label: "Temperatur",
		description: "Temperatur für die Stichprobenauswahl (0 = deterministisch, 1 = kreativ, -1 = Anbietervorgabe)",
	},
	topP: {
		label: "Top P",
		description:
			"Schwellenwert für die kumulierte Wahrscheinlichkeit bei der Token-Auswahl (0–1, -1 = Anbietervorgabe)",
	},
	topK: {
		label: "Top K",
		description: "Aus den K wahrscheinlichsten Token auswählen (-1 = Anbietervorgabe)",
	},
	minP: {
		label: "Min P",
		description: "Schwellenwert für die Mindestwahrscheinlichkeit (0–1, -1 = Anbietervorgabe)",
	},
	presencePenalty: {
		label: "Anwesenheitsstrafe",
		description: "Strafwert für das erneute Hinzufügen bereits vorhandener Token (-1 = Anbietervorgabe)",
	},
	repetitionPenalty: {
		label: "Wiederholungsstrafe",
		description: "Strafwert für wiederholte Token (-1 = Anbietervorgabe)",
	},
	textVerbosity: {
		label: "Ausführlichkeit der Antworten",
		description: "Ausführlichkeit der Antworten von OpenAI Responses und Codex (low, medium oder high)",
	},
	"tier.openai": {
		label: "Dienststufe: OpenAI",
		description:
			"Verarbeitungsstufe für Anfragen an OpenAI / OpenAI-Codex und über OpenRouter weitergeleitete Modelle der OpenAI-Familie (none = nicht senden). Wird als `service_tier` gesendet.",
	},
	"tier.anthropic": {
		label: "Dienststufe: Anthropic",
		description:
			'Verarbeitungsstufe für Claude-Anfragen. `priority` aktiviert den Schnellmodus (`speed: "fast"`) bei unterstützten, direkt angebundenen Anthropic-Modellen; wird bei Claude über Bedrock/Vertex und OpenRouter ignoriert.',
	},
	"tier.google": {
		label: "Dienststufe: Google",
		description:
			"Verarbeitungsstufe für Gemini-Anfragen (Google AI Studio + Vertex) und über OpenRouter weitergeleitete Modelle der Google-Familie (none = nicht senden). Wird im Feld `serviceTier` auf oberster Ebene gesendet.",
	},
	"tier.subagent": {
		label: "Dienststufe: Unteragent",
		description:
			"Dienststufe für Aufgaben- und Evaluierungsunteragenten. Vererben = aktuelle Stufe des Hauptagenten für die jeweilige Modellfamilie verwenden (gemäß /fast); der ausgewählte Wert gilt für die Modellfamilie des Unteragenten.",
	},
	"tier.advisor": {
		label: "Dienststufe: Berater",
		description:
			"Dienststufe des Beratermodells. Keine = Standardverarbeitung; Vererben = aktuelle Stufe des Hauptagenten für die jeweilige Modellfamilie; der ausgewählte Wert gilt für die Modellfamilie des Beraters.",
	},
	"retry.enabled": {
		label: "Wiederholungsversuche aktivieren",
	},
	"retry.maxRetries": {
		label: "Wiederholungsversuche",
		description: "Maximale Anzahl von Wiederholungsversuchen bei API-Fehlern",
	},
	"retry.baseDelayMs": {
		label: "Basiswartezeit für Wiederholungsversuche (ms)",
	},
	"retry.maxDelayMs": {
		label: "Maximale Wartezeit zwischen Wiederholungsversuchen",
		description:
			"Maximale Wartezeit zwischen Wiederholungsversuchen in ms. Wenn der Anbieter eine längere Wartezeit verlangt und der Wechsel der Zugangsdaten oder des Modells nicht gelingt, schlägt die Anfrage sofort fehl (z. B. beim 3-Stunden-Anfragelimit von Anthropic). Der Wert 0 hebt die Begrenzung auf und ermöglicht die automatische Fortsetzung der Sitzung, nachdem der Anbieter das Kontingent zurückgesetzt hat.",
	},
	"retry.waitForUsageReset": {
		label: "Auf Zurücksetzung des Nutzungskontingents warten",
		description:
			"Wenn der Anbieter ein ausgeschöpftes Nutzungskontingent mit einem Rücksetzungszeitpunkt meldet (z. B. ein 5-Stunden- oder Wochenkontingent), bis zur Zurücksetzung warten, statt nach Ablauf von retry.maxDelayMs frühzeitig abzubrechen. Das Warten kann mit (⎋) unterbrochen werden, verzögert jedoch auch Unteragenten; für unbeaufsichtigte Ausführungen sollte diese Option deaktiviert werden.",
	},
	"retry.modelFallback": {
		label: "Modellwechsel bei Wiederholungsversuchen",
		description:
			"Bei der Wiederherstellung nach Anbieterfehlern den Wechsel zu Modellen in retry.fallbackChains zulassen. Unabhängig von der automatischen Kontexterweiterung",
	},
	"retry.fallbackOn": {
		label: "Bedingungen für den Wechsel zum Ersatzmodell",
		description: "Legt fest, welche fehlgeschlagenen Anfragen den Wechsel zum konfigurierten Ersatzmodell erlauben",
	},
	"retry.usageAwareFallback": {
		label: "Nutzungsabhängiger Wechsel",
		description:
			"Vor Erreichen einer festen Nutzungsgrenze anhand verlässlicher Kontingentdaten von Programmierabonnements wechseln: bevorzugt zu Konten desselben Anbieters, danach zu den konfigurierten Ersatzmodellen. Gewöhnliche, vom Benutzer hinterlegte API-Schlüssel werden nicht berücksichtigt.",
	},
	"retry.usageReservePct": {
		label: "Kontingentreserve",
		description:
			"Modelle eines Programmierabonnements gelten als nahezu ausgeschöpft, wenn das verbleibende Kontingent unter diesem Prozentsatz liegt. Bei unklaren oder widersprüchlichen Daten wird weiterhin das Hauptmodell verwendet.",
	},
	"retry.usageReservePolicy": {
		label: "Reserverichtlinie",
		description:
			"Legt fest, was geschieht, wenn das verbleibende Kontingent aller Konten desselben Anbieters unter der festgelegten Reserve liegt.",
	},
	"retry.fallbackChains": {
		label: "Ersatzmodellketten für Wiederholungsversuche",
		description:
			'JSON-Objekt, das Modellrollen, Modellselektoren ("provider/model-id") oder Anbieterplatzhalter ("provider/*") geordneten Ersatzselektoren zuordnet, beispielsweise {"default":["openai/gpt-4o-mini"],"google-antigravity/*":["google/*","google-vertex/*"]}. Modellspezifische Schlüssel gelten unabhängig von der Rolle immer dann, wenn das jeweilige Modell bzw. der Anbieter aktiv ist; ein Eintrag "provider/*" behält die ID des fehlgeschlagenen Modells bei und wechselt den Anbieter. Platzhalter mit ID-Präfix ("openrouter/google/*") stellen das Präfix der reinen ID des fehlgeschlagenen Modells voran (google-antigravity/gemini-x -> openrouter/google/gemini-x) und stimmen als Schlüssel nur mit IDs dieses Anbieters unter diesem Präfix überein. Ein Ersatzeintrag kann ein explizites Suffix für die Denktiefe enthalten ("provider/model:low", ":high", ":max", ":off"); Einträge ohne Suffix übernehmen die Denktiefe des fehlgeschlagenen Durchgangs, und "provider/*"-Einträge übernehmen sie immer.',
	},
	"retry.fallbackRevertPolicy": {
		label: "Rückkehrregel nach Ersatzmodell",
		description: "Legt fest, wann nach dem Wechsel zu einem Ersatzmodell zum Hauptmodell zurückgekehrt wird.",
	},
	"providers.anthropic.serverSideFallback": {
		label: "Serverseitiger Modellwechsel bei Anthropic (Fable 5)",
		description:
			"Wenn der Sicherheitsklassifikator von Anthropic eine Anfrage an Claude Fable 5 / Mythos 5 blockiert, wird sie serverseitig mit Claude Opus 5 wiederholt (Anthropic-Beta `server-side-fallback-2026-06-01`). Diese Option muss ausdrücklich aktiviert werden; bleibt sie deaktiviert, bleibt das Verhalten aller Anfragen unverändert.",
	},
	"providers.anthropic.slowMode": {
		label: "Langsamen Modus für Anthropic aktivieren",
	},
	"providers.ollama-cloud.maxConcurrency": {
		label: "Maximale Parallelität bei Ollama Cloud",
		description:
			"Maximale Anzahl gleichzeitiger Ausführungen von Ollama-Cloud-Unteragenten pro Prozess; 0 hebt die Begrenzung für diesen Anbieter auf.",
	},
	"providers.webSearchTimeoutSeconds": {
		label: "Zeitlimit für die Websuche",
		description:
			"Festes Zeitlimit in Sekunden für die Suchtransportschicht des jeweiligen Anbieters, bevor web_search zum nächsten Ersatzmodell wechselt (maximal 300).",
	},
	"providers.antigravityEndpoint": {
		label: "Antigravity-Endpunktmodus",
		description:
			"Strategie zur Weiterleitung von Anfragen an die Endpunkte des Anbieters google-antigravity (Chat, Suche, Bilder, Erkennung).",
	},
	"providers.openaiExternalWebAccess": {
		label: "OpenAI-Websuche auf Live-Seiten",
		description:
			"Erlaubt der Websuche der OpenAI API, aktuelle Webseiten abzurufen. Ist die Option aus, wird nur der gespeicherte OpenAI-Index durchsucht; Gesundheitsmodelle nutzen nur ihren klinischen Index.",
	},
	"providers.fireworksTier": {
		label: "Fireworks-Dienstklasse",
		description:
			'Verarbeitungspfad für Fireworks-Anfragen. Priority sendet `service_tier: "priority"` für höhere Zuverlässigkeit zu Spitzenzeiten bei höheren Kosten; Standard lässt dieses Feld weg. Fast-Modelle (`-fast`) ignorieren diese Einstellung – Fast verwendet einen eigenen Verarbeitungspfad.',
	},
	"providers.tinyModelDevice": {
		label: "Gerät für kleine Modelle",
		description:
			"Inferenzmodul für kleine lokale Modelle (Titel und Gedächtnis): ONNX-Ausführungsanbieter oder `mlx`, um MLX-Gewichte zu laden und über mlx-lm auf Apple Silicon auszuführen. Standardmäßig wird nur ONNX auf der CPU verwendet. Die Umgebungsvariable PI_TINY_DEVICE überschreibt diese Einstellung.",
	},
	"providers.tinyModelDtype": {
		label: "Genauigkeit kleiner Modelle",
		description:
			"ONNX-Quantisierung und -Genauigkeit für kleine lokale Modelle. Standardmäßig wird der im Modell integrierte Datentyp (q4) verwendet; geringere Genauigkeit erhöht die Geschwindigkeit, höhere Genauigkeit verbessert die Präzision. Das MLX-Modul ignoriert diesen Parameter (seine Repositorys sind bereits auf 4 Bit quantisiert). Die Umgebungsvariable PI_TINY_DTYPE überschreibt diese Einstellung.",
	},
	"providers.autoThinkingMaxEffort": {
		label: "Maximale automatische Denktiefe",
		description:
			"Höchste Stufe, die der Klassifikator `auto` auswählen darf. Bei `xhigh` bleibt er eine Stufe unter dem Maximum; nur ein ausdrückliches `ultrathink` erreicht `max`. Der Wert `max` erlaubt bei unterstützten Modellen die Auswahl der höchsten Stufe, wenn der Klassifikator den Durchgang als außergewöhnlich einstuft.",
	},
	"features.unexpectedStopDetection": {
		label: "Unerwartetes Ende",
		description:
			"Automatische Wiederherstellung, wenn der Assistent ohne sichtbare Nachricht endet. Der intelligente Modus klassifiziert außerdem reine Textabschlüsse mithilfe eines kleinen Modells.",
	},
	"providers.kimiApiFormat": {
		label: "Kimi-API-Format",
		description: "API-Format für den Anbieter Kimi Code (auto richtet sich nach den aktuellen Modellmetadaten).",
	},
	"providers.openaiWebsockets": {
		label: "OpenAI-WebSockets",
		description:
			"WebSocket-Richtlinie für OpenAI-Codex-Modelle (auto verwendet die Modelleinstellung, on erzwingt die Aktivierung, off deaktiviert sie).",
	},
	"providers.openaiLiveSteering": {
		label: "OpenAI-Antworten in Echtzeit steuern",
		description:
			"Nachrichten, die während der gestreamten Antwortgenerierung durch GPT-6 eingegeben werden, über Codex WebSocket in die aktuelle Antwort einspeisen, statt bis zum nächsten Werkzeugaufruf zu warten.",
	},
	"providers.muse-code.storeResponses": {
		label: "Gespeicherte Muse-Code-Antworten",
		description:
			"Muse-Code-Ergebnisse auf den Servern von Meta speichern, damit eine Ausführung nach einem Verbindungsabbruch wiederhergestellt werden kann, statt von vorn zu beginnen. Eingaben und Ausführungsergebnisse werden bei Meta gespeichert.",
	},
	"providers.cacheRetention": {
		label: "Aufbewahrungsdauer des Prompt-Caches",
		description:
			"Aufbewahrungsdauer des Prompt-Caches, die an unterstützte Anbieter übermittelt wird (Anthropic, Bedrock, OpenRouter, OpenAI).",
	},
	"providers.cacheWarming": {
		label: "Cache-Aktualisierung",
		description:
			"Verlängert den Prompt-Cache-Eintrag der letzten Anfrage kurz vor dessen Ablauf (Anthropic aktualisiert ihn mit max_tokens 0, andere Anbieter wiederholen die Anfrage mit einem Token).",
	},
	"providers.streamFirstEventTimeoutSeconds": {
		label: "Zeitlimit für das erste Stream-Ereignis",
		description:
			"Wartezeit in Sekunden auf das erste Ereignis des Modellstreams; -1 verwendet den Standardwert des Anbieters oder der Umgebung, 0 deaktiviert die Zeitüberwachung.",
	},
	"providers.streamIdleTimeoutSeconds": {
		label: "Zeitlimit bei Stream-Inaktivität",
		description:
			"Maximale Zeit in Sekunden ohne Ereignisse im Modellstream; -1 verwendet den Standardwert des Anbieters oder der Umgebung, 0 deaktiviert die Zeitüberwachung.",
	},
	"providers.openrouterVariant": {
		label: "OpenRouter-Routing",
		description:
			"Standardsuffix der Routing-Variante, das an OpenRouter-Modell-IDs angehängt wird (entfällt, wenn der Selektor bereits eine Variante angibt).",
	},
	"live.voice": {
		label: "Stimme für Echtzeitgespräche",
		description: "Stimme für Codex-basierte Echtzeit-Sprachsitzungen.",
	},
	"tts.localVoice": {
		label: "Lokale TTS-Stimme",
		description:
			"Kokoro-Stimme für die lokale TTS-Verarbeitung (amerikanisches/britisches Englisch, weiblich/männlich).",
	},
	"tts.localSpeed": {
		label: "Lokales TTS-Sprechtempo",
		description:
			"Sprechtempo der lokalen TTS-Verarbeitung (Werkzeug tts, omp say). 1 = normal; auf den Bereich 0.5–2.5 begrenzt.",
	},
	"speech.enabled": {
		label: "Antworten vorlesen",
		description: "Antworten auf gesprochene Nachrichten direkt auf dem Gerät vorlesen.",
	},
	"speech.mode": {
		label: "Vorlesemodus",
		description:
			"Alles: Assistentennachrichten und Werkzeugergebnisse. Assistent: nur Assistentennachrichten. Durchgangsende: nur die letzte Assistentennachricht.",
	},
	"speech.enhanced": {
		label: "Text für das Vorlesen optimieren",
		description:
			"Assistentenantworten vor der Sprachsynthese mit dem Modell tiny/smol in natürliche gesprochene Sprache umwandeln (Code beschreiben, Links und Markdown entfernen). Bei einem Fehler wird eine regelbasierte Bereinigung verwendet.",
	},
	"speech.voice": {
		label: "Englische Vorlesestimme",
		description: "Lokale Phonon-Stimme, ausschließlich für Englisch.",
	},
	"speech.speed": {
		label: "Englisches Vorlesetempo",
		description: "Wiedergabegeschwindigkeit der Phonon-Stimme: 1 = normal (0,8–1,3).",
	},
	"providers.fetch": {
		label: "Abrufanbieter",
		description:
			"Prioritätsreihenfolge der Leseverarbeitungsmodule für die Werkzeuge zum Abrufen und Lesen von URLs.",
	},
	"codexResets.autoRedeem": {
		label: "Gespeicherte Codex-Zurücksetzungen automatisch einlösen",
		description:
			"Gespeicherte Codex-Kontingentzurücksetzungen automatisch verbrauchen: Konten reaktivieren, die wegen eines ausgeschöpften 5-Stunden- oder Wochenkontingents gesperrt sind, wenn die Ausführung angehalten wurde und kein anderes Konto fortfahren kann; außerdem bald ablaufende Zurücksetzungen nutzen. unset fordert vor dem ersten Verbrauch eine Freigabe an (ohne Rückfragemöglichkeit werden nur Zurücksetzungen verbraucht, die innerhalb von 5 Minuten ablaufen), yes verbraucht sie ohne Rückfrage, no deaktiviert beide Prüfungen.",
	},
	"codexResets.minBlockedMinutes": {
		label: "Mindestsperrdauer für automatische Codex-Zurücksetzungen",
		description:
			"Eine Zurücksetzung nur dann automatisch einlösen, wenn bis zur regulären Entsperrung noch mindestens die angegebene Anzahl an Minuten verbleibt – maßgeblich ist die späteste Rücksetzung der ausgeschöpften 5-Stunden- und Wochenkontingente. Keine knappe Zurücksetzung für eine kurze Wartezeit verbrauchen. Den Wert erhöhen (z. B. auf 360), um reine 5-Stunden-Sperren zu überspringen.",
	},
	"codexResets.keepCredits": {
		label: "Reserve für automatische Codex-Zurücksetzungen",
		description:
			"Nicht automatisch einlösen, wenn danach weniger gespeicherte Zurücksetzungen als angegeben übrig bleiben (0 = auch die letzte Zurücksetzung darf automatisch eingelöst werden). Bald ablaufende Zurücksetzungen werden nicht berücksichtigt: Sie aufzubewahren bringt keinen Nutzen.",
	},
	"codexResets.salvageHorizonHours": {
		label: "Nutzungsfenster vor Ablauf von Codex-Zurücksetzungen",
		description:
			"Bei aktivierter automatischer Zurücksetzung eine gespeicherte Codex-Zurücksetzung innerhalb der angegebenen Stundenzahl vor ihrem Ablauf einlösen, wenn in einem beliebigen Chat-Kontingentzeitraum eine nennenswerte Nutzung vorliegt. 0 deaktiviert das vorzeitige Einlösen; innerhalb von 5 Minuten ablaufende Zurücksetzungen werden unabhängig von der Nutzung weiterhin eingelöst.",
	},
	"claudeResets.autoRedeem": {
		label: "Claude-Zurücksetzungen automatisch einlösen",
		description:
			"Verfügbare Claude-Zurücksetzungen vom Typ Cedar oder Juniper automatisch einlösen. Cedar gilt nur für die abgedeckten Kontingente; Juniper kann nur eine einzelne 5-Stunden-Sperre aufheben. unset fordert vor dem ersten Verbrauch eine Freigabe an (ohne Rückfragemöglichkeit werden nur Zurücksetzungen verbraucht, die innerhalb von 5 Minuten ablaufen), yes verbraucht sie ohne Rückfrage, no deaktiviert sowohl die Wiederherstellung nach einer Sperre als auch das Einlösen vor Ablauf.",
	},
	"claudeResets.minBlockedMinutes": {
		label: "Mindestsperrdauer für automatische Claude-Zurücksetzungen",
		description:
			"Eine Zurücksetzung nur dann automatisch einlösen, wenn bis zur regulären Entsperrung noch mindestens die angegebene Anzahl an Minuten verbleibt – also bis zur spätesten Rücksetzung der abgedeckten, ausgeschöpften Kontingentzeiträume. Reine 5-Stunden-Zurücksetzungen werden bei Wochen- oder modellspezifischen Sperren nicht eingelöst.",
	},
	"claudeResets.keepCredits": {
		label: "Reserve für automatische Claude-Zurücksetzungen",
		description:
			"Mindestens die angegebene Anzahl an Claude-Zurücksetzungen zurückhalten (0 erlaubt das automatische Einlösen der letzten verfügbaren Zurücksetzung). Die Reserve gilt beim vorzeitigen Einlösen, jedoch nicht für verfügbare Zurücksetzungen, die innerhalb von 5 Minuten ablaufen.",
	},
	"claudeResets.salvageHorizonHours": {
		label: "Nutzungsfenster vor Ablauf von Claude-Zurücksetzungen",
		description:
			"Bei aktivierter automatischer Zurücksetzung die vom Server ausgewählte Cedar-Zurücksetzung innerhalb der angegebenen Stundenzahl vor ihrem Ablauf einlösen, wenn in den abgedeckten Kontingentzeiträumen eine nennenswerte Nutzung vorliegt. 0 deaktiviert das vorzeitige Einlösen; verfügbare Cedar- oder Juniper-Zurücksetzungen, die innerhalb von 5 Minuten ablaufen, werden unabhängig von Nutzung und Reserve weiterhin eingelöst. Die Anforderungen des Anbieters bezüglich der Kontingente gelten weiterhin.",
	},
	"provider.appendOnlyContext": {
		label: "Nur erweiterbarer Kontext",
		description:
			"Systemprompt und Werkzeugspezifikationen zwischenspeichern und Nachrichten in einem nur durch Anhängen erweiterbaren Protokoll ablegen, damit die Präfix-Caches der Anbieter (DeepSeek, Xiaomi/SGLang, Anthropic) möglichst häufig greifen. Der automatische Modus ist für Anbieter mit bekannter Präfix-Cache-Unterstützung aktiviert.",
	},
	"thinkingBudgets.minimal": {
		label: "Tokenbudget für minimale Denktiefe",
	},
	"thinkingBudgets.low": {
		label: "Tokenbudget für niedrige Denktiefe",
	},
	"thinkingBudgets.medium": {
		label: "Tokenbudget für mittlere Denktiefe",
	},
	"thinkingBudgets.high": {
		label: "Tokenbudget für hohe Denktiefe",
	},
	"thinkingBudgets.xhigh": {
		label: "Tokenbudget für sehr hohe Denktiefe",
	},
	"thinkingBudgets.max": {
		label: "Tokenbudget für maximale Denktiefe",
	},
	"telemetry.otlpExportEnabled": {
		label: "OTLP-Telemetrieexport",
		description:
			"OMP erlauben, Ablaufverfolgungen, Protokolle und Metriken über OTEL_*-Endpunkte zu exportieren. Änderungen werden beim nächsten Start wirksam.",
	},
	"advisor.enabled": {
		label: "Advisor aktivieren",
		description:
			"Ein zweites Modell in der Rolle „advisor“ anbinden, das jeden Durchgang passiv prüft und Hinweise hinzufügt.",
	},
	"advisor.syncBacklog": {
		label: "Advisor-Warteschwelle",
		description:
			"Den Hauptagenten anhalten, bis die Advisor-Warteschlange unter dem Schwellenwert liegt. Zahlenwerte begrenzen die Wartezeit auf 30 Sekunden; strict wartet ohne Zeitlimit auf alle geplanten Prüfungen. Off deaktiviert das Warten auf das Aufholen. Unterbrechungen, Fehler und Löschen beenden die Wartezeit.",
	},
	"advisor.immuneTurns": {
		label: "Geschützte Advisor-Durchgänge",
		description:
			"Nach einer Unterbrechung durch einen Advisor-Hinweis oder ein blockierendes Problem werden weitere Hinweise für die angegebene Anzahl an Hauptdurchgängen als nicht unterbrechende Ergänzungen übermittelt. Blockierende Probleme sind von dieser Schonfrist ausgenommen.",
	},
	"advisor.reviewMode": {
		label: "Advisor-Prüfmodus",
		description:
			"Standardmäßiger Prüfmodus des Advisors, wenn keine WATCHDOG.yml-Liste vorhanden ist. turn prüft jeden Hauptdurchgang; agent-end prüft nur beim Vorliegen eines abschließenden Ergebnisses.",
	},
	"advisor.reviewInterval": {
		label: "Advisor-Prüfintervall",
		description:
			"Standardmäßiges Prüfintervall des Advisors, wenn keine WATCHDOG.yml-Liste vorhanden ist: Prüfung nach jeweils N relevanten Aktualisierungen des Hauptagenten. 1 = jede Aktualisierung. Übersprungene Aktualisierungen werden bei der nächsten geplanten Prüfung übermittelt.",
	},
	"advisor.maxNotesPerUpdate": {
		label: "Maximale Advisor-Hinweise pro Aktualisierung",
		description:
			"Maximale Anzahl akzeptierter, nicht blockierender Empfehlungen pro Aktualisierung des Advisor-Prompts (1–32; die Oberfläche bietet die Schnellauswahl 1–5). Blockierende Probleme werden nicht mitgezählt.",
	},
	"advisor.evictStaleResults": {
		label: "Veraltete Advisor-Ergebnisse entfernen",
		description:
			"Vor jeder Prüfung werden read/grep/glob-Ergebnisse früherer Prüfungen durch einen kurzen Platzhalter ersetzt. Das letzte Ergebnis bleibt erhalten.",
	},
	"workspace.additionalDirectories": {
		label: "Zusätzliche Arbeitsbereichsverzeichnisse",
		description:
			"Zusätzliche Stammverzeichnisse des Arbeitsbereichs, die jeder Sitzung hinzugefügt werden (Arbeitsbereich mit mehreren Stammverzeichnissen). Sie lassen sich ohne Neustart mit den Befehlen /add-dir und /remove-dir verwalten. Relative Pfade beziehen sich auf cwd; absolute Pfade werden empfohlen. Der Agent wird über diese Stammverzeichnisse informiert und kann sie lesen und mit grep/glob durchsuchen.",
	},
	"contextFiles.extra": {
		label: "Zusätzliche Kontextdateien",
		description:
			'Namen zusätzlicher Anweisungsdateien, die neben AGENTS.md geladen werden. Verwenden Sie eine JSON-Liste mit Dateinamen, nicht mit Pfaden, zum Beispiel ["AGENTS.local.md"]; [] deaktiviert zusätzliche Dateien. Starten Sie eine neue Sitzung, um sie zu laden.',
	},
	"contextPromotion.enabled": {
		label: "Kontext automatisch erweitern",
		description:
			"Bei einem Kontextüberlauf wird der Kontext auf den contextPromotionTarget des Modells erweitert, statt ihn zu komprimieren. Der Wechsel zu einem Ersatzmodell bei erneuten Versuchen wird über die Einstellung „Ersatzmodell bei Wiederholungsversuchen“ konfiguriert.",
	},
	extendedContext: {
		label: "Erweiterter Kontext",
		description:
			"Verwendet ein größeres Kontextfenster, sofern unterstützt; dadurch können höhere Kosten entstehen. Wenn deaktiviert, wird das Standardkontextfenster oder ein Kontextfenster zu Standardkosten verwendet.",
	},
	"chat.systemPrompt": {
		label: "Systemprompt für Chats",
		description:
			"Standard-Systemprompt für Chats (omp --chat, Registerkarte „Chat“ in der grafischen Oberfläche), für die kein eigener Prompt festgelegt ist; ersetzt den integrierten Chat-Systemprompt. Lassen Sie das Feld leer, um den integrierten Prompt zu verwenden.",
	},
	"chat.history": {
		label: "Chatverlauf",
		description:
			"Legt fest, was das Modell bei jeder Nachricht in Chats ohne eigene Einstellung erhält. Alle Gesprächsrunden bleiben im Chat sichtbar.",
	},
	"chat.historyTurns": {
		label: "Umfang des Chatverlaufs",
		description:
			"Anzahl vorheriger Gesprächsrunden, die ein fortlaufender Chat ohne eigene Einstellung mit jeder Nachricht übermittelt.",
	},
	"compaction.enabled": {
		label: "Kontext automatisch komprimieren",
		description: "Komprimiert den Kontext automatisch, wenn er zu groß wird.",
	},
	"compaction.experimentalContextManagement": {
		label: "Kontextfenster mit Notizen (experimentell)",
		description:
			"Bewahrt dauerhafte Notizen und einen durchsuchbaren Nachrichtenverlauf in ihrer ursprünglichen Form über Kontextfenster hinweg auf.",
	},
	"compaction.midTurnEnabled": {
		label: "Kontext innerhalb einer Gesprächsrunde komprimieren",
		description:
			"Prüft die Schwellenwerte an sicheren Punkten zwischen Werkzeugzyklen innerhalb einer Gesprächsrunde, bevor die nächste Anfrage an den Anbieter gesendet wird. Unteragenten prüfen sie immer, da ihre gesamte Aufgabe innerhalb einer einzigen Gesprächsrunde ausgeführt wird.",
	},
	"compaction.methodOrder": {
		label: "Reihenfolge der Kontextkomprimierungsmethoden",
		description:
			"Prioritätsreihenfolge der Ausweichmethoden zur automatischen Kontextpflege. Ist eine Methode nicht verfügbar oder schlägt sie fehl, wird die nächste verwendet.",
	},
	"compaction.thresholdPercent": {
		label: "Schwellenwert für die Kontextkomprimierung",
		description:
			"Prozentualer Schwellenwert für die Kontextkomprimierung. -2 passt ihn an das Modellfenster an, -1 nutzt die Reserve.",
	},
	"compaction.thresholdTokens": {
		label: "Tokenlimit für die Kontextkomprimierung",
		description:
			"Festes Tokenlimit für die Kontextpflege; ersetzt den prozentualen Schwellenwert, wenn es festgelegt ist.",
	},
	"compaction.modelThresholds": {
		label: "Modellspezifische Schwellenwerte für die Kontextkomprimierung",
	},
	"compaction.modelThresholdsEnabled": {
		label: "Modellspezifische Schwellenwerte für die Kontextkomprimierung aktivieren",
	},
	"compaction.handoffSaveToDisk": {
		label: "Übergabedokumente speichern",
		description:
			"Speichert die erstellten Übergabedokumente für den automatischen Übergabeablauf als Markdown-Dateien.",
	},
	"compaction.remoteStreamingV2Enabled": {
		label: "Remote-Kontextkomprimierung V2",
		description:
			"Verwendet die streamingbasierte Kontextkomprimierung über Responses für kompatible Modelle zur Remote-Kontextkomprimierung.",
	},
	"compaction.asyncEnabled": {
		label: "Asynchrone Kontextkomprimierung",
		description:
			"Fasst den Kontext bei Annäherung an den Komprimierungsschwellenwert vorab im Hintergrund zusammen und fügt das fertige Ergebnis beim Erreichen des Schwellenwerts ein.",
	},
	"compaction.reserveTokens": {
		label: "Tokenreserve für die Kontextkomprimierung",
	},
	"compaction.keepRecentTokens": {
		label: "Beizubehaltende Tokens aus dem jüngsten Kontext",
	},
	"compaction.autoContinue": {
		label: "Nach der Kontextkomprimierung automatisch fortfahren",
	},
	"compaction.remoteEndpoint": {
		label: "Remote-Endpunkt für die Kontextkomprimierung",
	},
	"compaction.v2RetainedMessageBudget": {
		label: "Budget für beibehaltene Nachrichten bei Kontextkomprimierung V2",
	},
	"compaction.idleEnabled": {
		label: "Kontext bei Inaktivität komprimieren",
		description: "Komprimiert den Kontext bei Inaktivität, wenn die Tokenanzahl den Schwellenwert überschreitet.",
	},
	"compaction.idleThresholdTokens": {
		label: "Schwellenwert für die Kontextkomprimierung bei Inaktivität",
		description: "Tokenanzahl, bei deren Überschreitung die Kontextkomprimierung bei Inaktivität ausgelöst wird.",
	},
	"compaction.idleTimeoutSeconds": {
		label: "Wartezeit für die Kontextkomprimierung bei Inaktivität",
		description: "Dauer der Inaktivität in Sekunden, nach der der Kontext komprimiert wird.",
	},
	"compaction.supersedeReads": {
		label: "Veraltete Leseergebnisse ersetzen",
		description:
			"Entfernt veraltete Leseergebnisse, wenn dieselbe Datei erneut gelesen wird (berücksichtigt den Cache und wird in jeder Gesprächsrunde ausgeführt).",
	},
	"compaction.dropUseless": {
		label: "Ergebnisse ohne Informationswert entfernen",
		description:
			"Entfernt nach der Verwendung Werkzeugergebnisse, die als für den Kontext nutzlos markiert sind (keine Treffer, Zeitüberschreitungen); berücksichtigt den Cache.",
	},
	"snapcompact.systemPrompt": {
		label: "Snapcompact-Systemprompt",
		description:
			"Experimentell: Stellt ausgewählten Systemprompt-Text als dicht gepackte PNG-Bilder dar und hängt diese an die erste Nutzernachricht an (nur für Modelle mit Bildverarbeitung). Spart Tokens, deaktiviert jedoch das Prompt-Caching für den Text in den Bildern.",
	},
	"snapcompact.toolResults": {
		label: "Snapcompact-Werkzeugergebnisse",
		description:
			"Experimentell: Stellt große Werkzeugergebnisse, einschließlich des neuesten Ergebnisses, als dicht gepackte PNG-Bilder statt als Text dar (nur für Modelle mit Bildverarbeitung). Spart Tokens, wenn sich Such- und Befehlsergebnisse ansammeln. Leseergebnisse bleiben als Text erhalten, sofern nicht bekannt ist, dass das Modell Inhalte anhand von Bildern exakt bearbeiten kann.",
	},
	"tools.format": {
		label: "Modus für Werkzeugaufrufe",
		description:
			"Legt fest, wie dem Modell Werkzeuge bereitgestellt werden. Auto verwendet die integrierten Werkzeugaufrufe des Anbieters, wenn das ausgewählte Modell sie unterstützt; andernfalls wird auf den benutzerdefinierten GLM-Dialekt zurückgegriffen. Native erzwingt die integrierten Werkzeuge des Anbieters; andere Werte erzwingen den jeweils angegebenen benutzerdefinierten Dialekt.",
	},
	"snapcompact.shape": {
		label: "Snapcompact-Format",
		description:
			"Form des Darstellungsbereichs, den Snapcompact zur Textausgabe verwendet (komprimierte Archive und eingebettete Bilder). Auto wählt das für das aktuelle Modell konfigurierte Format.",
	},
	"branchSummary.enabled": {
		label: "Zweigzusammenfassung",
		description: "Bietet beim Verlassen eines Zweigs an, eine Zusammenfassung zu erstellen.",
	},
	"branchSummary.reserveTokens": {
		label: "Tokenreserve für die Zweigzusammenfassung",
	},
	"memory.backend": {
		label: "Gedächtnissystem",
		description:
			"Deaktiviert, lokaler Zusammenfassungsprozess, Mnemopi SQLite, entferntes Hindsight-Gedächtnis oder Sharpshooter.",
	},
	"memories.enabled": {
		label: "Gedächtnis aktivieren",
	},
	"memories.maxRolloutsPerStartup": {
		label: "Maximale Anzahl zu verarbeitender Sitzungsverläufe pro Start",
	},
	"memories.maxRolloutAgeDays": {
		label: "Maximales Alter der Sitzungsverläufe (Tage)",
	},
	"memories.minRolloutIdleHours": {
		label: "Mindestinaktivität der Sitzungsverläufe (Stunden)",
	},
	"memories.threadScanLimit": {
		label: "Maximale Anzahl zu durchsuchender Gesprächsverläufe",
	},
	"memories.maxRawMemoriesForGlobal": {
		label: "Maximale Anzahl unverarbeiteter Gedächtniseinträge für das globale Gedächtnis",
	},
	"memories.stage1Concurrency": {
		label: "Anzahl paralleler Verarbeitungen in Phase 1",
	},
	"memories.stage1LeaseSeconds": {
		label: "Reservierungsdauer für Phase 1 (s)",
	},
	"memories.stage1RetryDelaySeconds": {
		label: "Wartezeit vor Wiederholungsversuchen in Phase 1 (s)",
	},
	"memories.phase2LeaseSeconds": {
		label: "Reservierungsdauer für Phase 2 (s)",
	},
	"memories.phase2RetryDelaySeconds": {
		label: "Wartezeit vor Wiederholungsversuchen in Phase 2 (s)",
	},
	"memories.phase2HeartbeatSeconds": {
		label: "Heartbeat-Intervall für Phase 2 (s)",
	},
	"memories.rolloutPayloadPercent": {
		label: "Anteil der Sitzungsverlaufsdaten (%)",
	},
	"memories.phase1InputTokenLimit": {
		label: "Limit für Eingabetokens in Phase 1",
	},
	"memories.fallbackTokenLimit": {
		label: "Tokenlimit für den Rückfallmodus",
	},
	"memories.summaryInjectionTokenLimit": {
		label: "Tokenlimit für das Einfügen von Gedächtniszusammenfassungen",
	},
	"sharpshooter.model": {
		label: "Sharpshooter-Modell",
		description:
			"Wählt das Modell für die Datenextraktion und -zusammenführung aus; bei leerem Wert wird die Rolle smol verwendet.",
	},
	"sharpshooter.intervalMinutes": {
		label: "Sharpshooter-Intervall (Minuten)",
	},
	"sharpshooter.injectionTokenLimit": {
		label: "Tokenlimit für Sharpshooter-Kontexteinfügungen",
	},
	"autolearn.enabled": {
		label: "Automatisches Lernen (experimentell)",
		description:
			"Schlägt nach dem Anhalten des Agenten vor, Erkenntnisse im Gedächtnis zu speichern und isoliert verwaltete Fähigkeiten zu erstellen oder zu verbessern.",
	},
	"autolearn.autoContinue": {
		label: "Erfassung beim Anhalten automatisch ausführen",
		description:
			"Wenn aktiviert, wird beim Anhalten eine private Erfassungsrunde ausgeführt (verbraucht zusätzliche Tokens). Wenn deaktiviert, bleiben die dauerhaften Anweisungen für das automatische Lernen dennoch erhalten.",
	},
	"autolearn.minToolCalls": {
		label: "Mindestanzahl an Werkzeugaufrufen für automatisches Lernen",
	},
	"mnemopi.dbPath": {
		label: "Mnemopi-Datenbankpfad",
		description:
			"Optionaler Pfad zur SQLite-Datenbank. Standardmäßig wird das Gedächtnisverzeichnis des Agenten verwendet.",
	},
	"mnemopi.bank": {
		label: "Mnemopi-Speicherbank",
		description:
			"Optionaler Name der gemeinsam genutzten Basisspeicherbank. Für jedes Projekt wird auf Grundlage dieses Namens eine lokale Speicherbank erstellt.",
	},
	"mnemopi.scoping": {
		label: "Mnemopi-Geltungsbereich",
		description:
			"global = eine gemeinsame Speicherbank; per-project = eine eigene Speicherbank für jedes cwd; per-project-tagged = in die lokale Projektspeicherbank schreiben und das gemeinsame Gedächtnis durchsuchen.",
	},
	"mnemopi.embeddingVariant": {
		label: "Embedding-Variante",
		description:
			"Lokale Embedding-Modellfamilie. en = leistungsfähigeres Modell für Englisch; multilingual = mehrsprachiges Modell. Bei einer Änderung werden vorhandene Embeddings beim nächsten Start neu erstellt.",
	},
	"mnemopi.autoRecall": {
		label: "Mnemopi-Erinnerungen automatisch abrufen",
		description: "Fügt lokale Erinnerungen in die erste Gesprächsrunde jeder Sitzung ein.",
	},
	"mnemopi.autoRetain": {
		label: "Mnemopi-Erinnerungen automatisch speichern",
		description: "Abgeschlossene Gesprächsrunden im lokalen Mnemopi-Gedächtnis speichern",
	},
	"mnemopi.polyphonicRecall": {
		label: "Mehrkanaliger Mnemopi-Erinnerungsabruf",
		description:
			"Graphen-, Ereignis- und Vektorsuche mit zeitlichen Verknüpfungen kombinieren, um relevante Erinnerungen ohne übereinstimmende Schlüsselwörter zu finden",
	},
	"mnemopi.enhancedRecall": {
		label: "Erweiterter Mnemopi-Erinnerungsabruf",
		description:
			"Suchergebnisse für wiederholte und ähnliche Abfragen mit denselben Parametern zwischenspeichern; jeder Schreibzugriff auf das Gedächtnis leert den Zwischenspeicher",
	},
	"mnemopi.proactiveLinking": {
		label: "Proaktive Verknüpfung von Mnemopi-Erinnerungen",
		description:
			"Beim Speichern Erinnerungen zum Situationsgraphen hinzufügen und mit den zugehörigen Entitäten und Einträgen verknüpfen",
	},
	"mnemopi.noEmbeddings": {
		label: "Mnemopi-Embeddings deaktivieren",
		description: "Nur die deterministische FTS-Suche anstelle von Vektoreinbettungen verwenden",
	},
	"mnemopi.embeddingModel": {
		label: "Mnemopi-Embedding-Modell",
		description:
			"Optional: explizite ID des Embedding-Modells, die die Variante überschreibt. Leer lassen, um mnemopi.embeddingVariant zu verwenden.",
	},
	"mnemopi.embeddingApiUrl": {
		label: "Mnemopi-Embedding-API-URL",
		description: "Optionaler OpenAI-kompatibler Embedding-Endpunkt; wird an Mnemopi übergeben",
	},
	"mnemopi.embeddingApiKey": {
		label: "Mnemopi-Embedding-API-Schlüssel",
		description: "Optionaler Embedding-API-Schlüssel; wird an Mnemopi übergeben",
	},
	"mnemopi.llmMode": {
		label: "Mnemopi-LLM-Modus",
		description:
			"Kein LLM, ein online verfügbares Kleinstmodell (Rolle TINY aus /models, andernfalls @smol) oder einen entfernten OpenAI-Endpunkt verwenden",
	},
	"mnemopi.llmBaseUrl": {
		label: "Mnemopi-LLM-Basis-URL",
		description: "Optionaler OpenAI-kompatibler LLM-Endpunkt für den Mnemopi-Remotemodus",
	},
	"mnemopi.llmApiKey": {
		label: "Mnemopi-LLM-API-Schlüssel",
		description: "Optionaler LLM-API-Schlüssel für den Mnemopi-Remotemodus",
	},
	"mnemopi.llmModel": {
		label: "Mnemopi-LLM-Modell",
		description: "Optionaler LLM-Modellname für den Mnemopi-Remotemodus",
	},
	"mnemopi.retainEveryNTurns": {
		label: "Mnemopi: Speichern alle N Gesprächsrunden",
	},
	"mnemopi.recallLimit": {
		label: "Mnemopi: Maximale Anzahl von Ergebnissen beim Abrufen",
	},
	"mnemopi.recallContextTurns": {
		label: "Mnemopi: Gesprächsrunden als Kontext beim Abrufen",
	},
	"mnemopi.recallMaxQueryChars": {
		label: "Mnemopi: Maximale Abfragelänge beim Abrufen (Zeichen)",
	},
	"mnemopi.injectionTokenLimit": {
		label: "Mnemopi: Tokenlimit für Kontexteinfügungen",
	},
	"mnemopi.debug": {
		label: "Mnemopi: Debug-Modus aktivieren",
	},
	"hindsight.apiUrl": {
		label: "Hindsight-API-URL",
		description: "URL des Hindsight-Servers (Cloud oder selbst gehostet)",
	},
	"hindsight.apiToken": {
		label: "Hindsight-API-Token",
		description: "Bearer-Token für Hindsight-Server mit Authentifizierung",
	},
	"hindsight.bankId": {
		label: "Hindsight-Speicherbank-ID",
		description: "ID der Erinnerungsbank (Standard: Projektname)",
	},
	"hindsight.bankIdPrefix": {
		label: "Hindsight: Präfix der Gedächtnisbank-ID",
	},
	"hindsight.scoping": {
		label: "Hindsight-Geltungsbereich",
		description:
			"global = eine gemeinsame Speicherbank; per-project = eine eigene Speicherbank für jedes aktuelle Arbeitsverzeichnis (cwd); per-project-tagged = eine gemeinsame Speicherbank mit Projektkennzeichnungen, sodass bei der Suche gemeinsame Erinnerungen und projektspezifische Einträge zusammengeführt werden",
	},
	"hindsight.bankMission": {
		label: "Hindsight: Zielsetzung der Gedächtnisbank",
	},
	"hindsight.retainMission": {
		label: "Hindsight: Zielsetzung beim Speichern",
	},
	"hindsight.autoRecall": {
		label: "Hindsight-Erinnerungen automatisch abrufen",
		description: "Im ersten Zyklus jeder Sitzung nach Erinnerungen suchen",
	},
	"hindsight.autoRetain": {
		label: "Hindsight-Erinnerungen automatisch speichern",
		description: "Einträge alle N Zyklen und an Sitzungsgrenzen speichern",
	},
	"hindsight.retainMode": {
		label: "Hindsight-Speichermodus",
		description: "full-session = ein Dokument pro Sitzung aktualisieren; last-turn = abschnittsweise speichern",
	},
	"hindsight.retainEveryNTurns": {
		label: "Hindsight: Speichern alle N Gesprächsrunden",
	},
	"hindsight.retainOverlapTurns": {
		label: "Hindsight: Überlappende Gesprächsrunden beim Speichern",
	},
	"hindsight.retainContext": {
		label: "Hindsight: Kontext beim Speichern",
	},
	"hindsight.recallBudget": {
		label: "Hindsight: Budget für das Abrufen",
	},
	"hindsight.recallMaxTokens": {
		label: "Hindsight: Maximale Tokenanzahl beim Abrufen",
	},
	"hindsight.recallContextTurns": {
		label: "Hindsight: Gesprächsrunden als Kontext beim Abrufen",
	},
	"hindsight.recallMaxQueryChars": {
		label: "Hindsight: Maximale Abfragelänge beim Abrufen (Zeichen)",
	},
	"hindsight.recallTypes": {
		label: "Hindsight: Gedächtnistypen für das Abrufen",
	},
	"hindsight.debug": {
		label: "Hindsight: Debug-Modus aktivieren",
	},
	"hindsight.requestTimeoutMs": {
		label: "Hindsight: Zeitlimit für Anfragen (ms)",
	},
	"hindsight.reflectTimeoutMs": {
		label: "Hindsight: Zeitlimit für Reflexion (ms)",
	},
	"hindsight.recallTimeoutMs": {
		label: "Hindsight: Zeitlimit für das Abrufen (ms)",
	},
	"hindsight.retainTimeoutMs": {
		label: "Hindsight: Zeitlimit für das Speichern (ms)",
	},
	"hindsight.mentalModelsEnabled": {
		label: "Mentale Hindsight-Modelle",
		description:
			"Beim Start ausgewählte Reflexionszusammenfassungen (mentale Modelle) zu den Entwickleranweisungen hinzufügen. Lädt vorhandene Modelle der Speicherbank, ohne Daten zu schreiben. Zusammen mit hindsight.mentalModelAutoSeed verwenden, um auch den integrierten Satz initialer Modelle zu erstellen.",
	},
	"hindsight.mentalModelAutoSeed": {
		label: "Mentale Hindsight-Modelle automatisch erstellen",
		description:
			"Beim Sitzungsstart fehlende integrierte mentale Modelle (project-conventions, project-decisions, user-preferences) in der Speicherbank erstellen.",
	},
	"hindsight.mentalModelMaxTokens": { label: "Tokenlimit für mentale Modelle" },
	"hindsight.mentalModelMaxRenderChars": {
		label: "Hindsight: Maximale Darstellungslänge mentaler Modelle (Zeichen)",
	},
	"ttsr.enabled": {
		label: "TTSR",
		description:
			"Den Agenten während der Streaming-Ausgabe unterbrechen, wenn die Ausgabe einem Regelmuster entspricht (Time-Traveling Stream Rules)",
	},
	"ttsr.judge": {
		label: "Regeln mit Modellprüfung",
		description:
			"Für jede `question`-Regel die Modellrolle judge auffordern, abgeschlossene Antworten, Denkprozesse und Werkzeugaufrufe zu prüfen; bei einer Antwort mit „Ja“ die Regel als Warnung hinzufügen",
	},
	"ttsr.contextMode": {
		label: "TTSR-Kontextmodus",
		description: "Umgang mit unvollständigen Ausgaben, wenn TTSR ausgelöst wird",
	},
	"ttsr.interruptMode": {
		label: "TTSR-Unterbrechungsmodus",
		description:
			"Festlegen, wann die Streaming-Ausgabe unterbrochen und wann nach Abschluss eine Warnung hinzugefügt wird",
	},
	"ttsr.repeatMode": {
		label: "TTSR-Wiederholungsmodus",
		description:
			"Festlegen, wie Regeln wiederholt werden können: einmal pro Sitzung oder nach einem bestimmten Nachrichtenabstand",
	},
	"ttsr.repeatGap": {
		label: "TTSR-Wiederholungsabstand",
		description: "Anzahl der Nachrichten, bevor eine Regel erneut ausgelöst werden kann",
	},
	"ttsr.builtinRules": {
		label: "Integrierte Regeln",
		description:
			"Die mit dem Agenten gelieferten Standardregeln laden (einzeln über ttsr.disabledRules überschreibbar)",
	},
	"ttsr.disabledRules": {
		label: "Deaktivierte Regeln",
		description: "Namen der vollständig zu ignorierenden Regeln (integrierte und benutzerdefinierte)",
	},
	"edit.mode": {
		label: "Bearbeitungsmodus",
		description: "Variante des Bearbeitungswerkzeugs auswählen (replace, patch, hashline oder apply_patch)",
	},
	"edit.modelVariants": {
		label: "Modellvarianten für Bearbeitungen",
	},
	"edit.fuzzyMatch": {
		label: "Unscharfer Abgleich",
		description: "Übereinstimmungen mit hoher Konfidenz bei abweichenden Leerraumzeichen akzeptieren",
	},
	"edit.fuzzyThreshold": {
		label: "Schwellenwert für unscharfen Abgleich",
		description: "Ähnlichkeitsschwellenwert (0–1) für die Annahme unscharfer Übereinstimmungen",
	},
	"edit.streamingAbort": {
		label: "Bei Vorschaufehler abbrechen",
		description: "Gestreamte Bearbeitungsaufrufe abbrechen, wenn bei der Patch-Vorschau ein Fehler auftritt",
	},
	"edit.recoverInlineEdits": {
		label: "Inline-Bearbeitungsdaten wiederherstellen",
		description:
			"Vom Modell als Klartext ausgegebene Bearbeitungsdaten in Aufrufe des Bearbeitungswerkzeugs umwandeln und ausführen",
	},
	"edit.blockAutoGenerated": {
		label: "Automatisch generierte Dateien sperren",
		description:
			"Bearbeitungen an Dateien verbieten, die automatisch generiert zu sein scheinen (protoc, sqlc, swagger usw.)",
	},
	"edit.enforceSeenLines": {
		label: "Bereits angezeigte Zeilen voraussetzen",
		description:
			"Änderungen ablehnen, die sich auf Zeilen beziehen, die bei einem vorherigen read-Aufruf oder einer Suche nicht vollständig angezeigt wurden",
	},
	"edit.blackbox.enabled": {
		label: "Syntaxanalysefehler protokollieren",
		description:
			"Den vollständigen Quelltext vor und nach einer Änderung hinzufügen, wenn diese Änderung einen Fehler bei der AST-Analyse verursacht",
	},
	"edit.autoRepair.enabled": {
		label: "Syntaxanalysefehler automatisch beheben",
		description:
			"Wenn die AST-Analyse der bearbeiteten Datei fehlschlägt, das Modell smol auffordern, den fehlerhaften Abschnitt zu korrigieren (durch erneute Analyse prüfen; bei Fehlschlag eine Warnung anzeigen)",
	},
	"pty.notify": {
		label: "Terminalbenachrichtigungen",
		description: "Benachrichtigt Sie, wenn ein interaktives Terminal (bash `pty`) auf Ihre Eingabe wartet",
	},
	"edit.magic.model": {
		label: "Magic-Edit-Modell",
		description:
			"Modellauswahl oder Rollenalias (@slow) für das Modell, das Änderungen im Magic-Modus vornimmt; leer lassen, um die Rolle smol zu verwenden",
	},
	"mcp.shared": {
		label: "Gemeinsam genutzte MCP-Server",
		description:
			"Führt MCP-Server über einen Daemon aus, sodass alle omp-Instanzen einen Prozess pro Server und den zwischengespeicherten Werkzeugkatalog gemeinsam nutzen. Server mit Sitzungszustand erhalten weiterhin einen eigenen Prozess pro Instanz (bei Nichtverfügbarkeit wird automatisch auf einen eigenen Server zurückgegriffen)",
	},
	"mcp.idleStopMinutes": {
		label: "MCP bei Inaktivität stoppen",
		description:
			"Stoppt gemeinsam genutzte MCP-Server nach der angegebenen Anzahl von Minuten ohne Nutzung; bei der nächsten Anfrage werden sie neu gestartet",
	},
	"binja.installDir": {
		label: "Binary-Ninja-Installationsverzeichnis",
		description:
			"Verzeichnis mit der Binary-Ninja-Kernbibliothek oder dem .app-Paket unter macOS; bei leerem Feld werden zunächst $BN_INSTALL_DIR, dann die Datei lastrun im Binary-Ninja-Benutzerverzeichnis und anschließend die Standardinstallationspfade verwendet",
	},
	"binja.python": {
		label: "Python für Binary Ninja",
		description:
			"Python-3-Interpreter, der die Binary-Ninja-API aus dem Verzeichnis python der Installation laden kann; leer lassen für die automatische Erkennung",
	},
	"tools.artifactSpillThreshold": {
		label: "Schwellenwert für die Auslagerung von Werkzeugausgaben in Artefakte (KB)",
		description:
			"Werkzeugausgaben oberhalb dieses Schwellenwerts werden als Artefakt gespeichert; der Endabschnitt bleibt direkt sichtbar.",
	},
	"tools.artifactTailBytes": {
		label: "Größe des Artefakt-Endabschnitts (KB)",
		description:
			"Umfang des Endabschnitts, der bei der Auslagerung der Ausgabe in ein Artefakt direkt sichtbar bleibt",
	},
	"tools.artifactHeadBytes": {
		label: "Größe des Artefakt-Anfangsabschnitts (KB)",
		description:
			"Umfang des Anfangsabschnitts, der bei der Auslagerung der Ausgabe in ein Artefakt zusammen mit dem Endabschnitt direkt sichtbar bleibt (der Mittelteil wird ausgelassen). Bei 0 bleibt nur der Endabschnitt erhalten.",
	},
	"tools.outputMaxColumns": {
		label: "Maximale Ausgabebreite",
		description:
			"Byte-Limit pro Zeile für gestreamte Werkzeugausgaben (bash, python, js eval) und `read`. Lange Zeilen werden mit Auslassungspunkten gekürzt; die verbleibenden Bytes bis zum nächsten Zeilenumbruch werden verworfen. 0 deaktiviert das Limit.",
	},
	"tools.artifactTailLines": {
		label: "Zeilenanzahl des Artefakt-Endabschnitts",
		description:
			"Maximale Anzahl der Zeilen am Ende, die bei der Auslagerung der Ausgabe in ein Artefakt direkt sichtbar bleiben",
	},
	"tools.artifactMaxBytes": {
		label: "Maximale Artefaktgröße (MB)",
		description:
			"Maximale Artefaktgröße für gestreamte Werkzeugausgaben (bash, python, js eval). Bei langen Ausgaben bleiben der Anfang (bis zu 3 MB) und der verbleibende Platz für das Ende erhalten; dazwischen wird ein Kürzungshinweis eingefügt. 0 = unbegrenzt.",
	},
	readLineNumbers: {
		label: "Zeilennummern",
		description: "Fügt read-Ergebnissen standardmäßig Zeilennummern hinzu",
	},
	"read.defaultLimit": {
		label: "Standardlimit beim Lesen",
		description: "Standardanzahl der zurückgegebenen Zeilen, wenn der Agent read ohne Limit aufruft",
	},
	"read.renderMarkdown": {
		label: "Markdown-Vorschau",
		description: "Zeigt read-Ergebnisse als formatiertes Markdown im Terminal statt als Rohtext an",
	},
	"read.summarize.enabled": {
		label: "Zusammenfassung beim Lesen",
		description:
			"Gibt eine strukturierte Codezusammenfassung zurück, wenn read ohne expliziten Selektor aufgerufen wird",
	},
	"read.summarize.prose": {
		label: "Textzusammenfassung",
		description: "Gibt strukturierte Zusammenfassungen für Markdown und Klartext zurück",
	},
	"read.summarize.minBodyLines": {
		label: "Mindestzeilenanzahl des Codekörpers für Zusammenfassungen",
		description:
			"Mindestlänge eines Codekörpers oder mehrzeiligen Literals, ab der die read-Zusammenfassung diesen einklappt",
	},
	"read.summarize.minCommentLines": {
		label: "Mindestzeilenanzahl von Kommentaren für Zusammenfassungen",
		description: "Mindestlänge eines Blockkommentars, ab der die read-Zusammenfassung diesen einklappt",
	},
	"read.summarize.minTotalLines": {
		label: "Mindestdateilänge für read-Zusammenfassungen",
		description:
			"Dateien mit weniger Zeilen werden vollständig gelesen statt als strukturierte Zusammenfassung ausgegeben",
	},
	"read.summarize.unfoldUntil": {
		label: "Zielgröße beim Aufklappen von read-Zusammenfassungen",
		description:
			"Klappt ausgelassene Abschnitte per Breitensuche auf, bis die Zusammenfassung mindestens diese Anzahl sichtbarer Zeilen enthält. Bei 0 bleiben nur die Auslassungen auf der äußersten Ebene bestehen.",
	},
	"read.summarize.unfoldLimit": {
		label: "Obergrenze beim Aufklappen von read-Zusammenfassungen",
		description:
			"Feste Größenobergrenze der Zusammenfassung bei der Breitensuche. Würde das Aufklappen die Zeilenobergrenze überschreiten, wird es übersprungen; der Abschnitt bleibt eingeklappt und die Verarbeitung wird mit den übrigen Abschnitten fortgesetzt.",
	},
	"read.toolResultPreview": {
		label: "Direkte read-Vorschau",
		description: "Zeigt read-Ergebnisse im Verlauf statt einer Zusammenfassungszeile an",
	},
	"ssh.multiplexing": {
		label: "SSH-Multiplexing",
		description:
			"Für ssh://-Vorgänge eine OpenSSH-ControlMaster-Verbindung pro Host nutzen. Wenn deaktiviert, gelten die OpenSSH-Einstellungen ohne Überschreiben der Multiplexing-Optionen.",
	},
	"toolInterceptor.enabled": {
		label: "Werkzeugaufrufe abfangen",
		description: "Werkzeugaufrufe vor der Freigabeanfrage anhand von Mustern oder Bewertungen blockieren.",
	},
	"toolInterceptor.rules": { label: "Regeln zum Abfangen von Werkzeugaufrufen" },
	"tools.approval": {
		label: "Freigaberegeln für Werkzeuge",
		description:
			"Freigaberegeln für einzelne Werkzeuge. Verwenden Sie allow für die automatische Freigabe, prompt für eine Freigabeanfrage oder deny zum Blockieren. Diese Überschreibungen gelten in allen Freigabemodi.",
	},
	"tools.approvalMode": {
		label: "Freigabe von Werkzeugaufrufen",
		description:
			"Standardverhalten bei der Freigabe von Werkzeugaufrufen. „Immer fragen“ gibt nur Lesewerkzeuge automatisch frei. „Fragen und merken“ fragt auch vor dem Lesen und kann Berechtigungen pro Datei oder Verzeichnis speichern. „Schreiben“ gibt Lese- und Schreibzugriffe im Arbeitsbereich automatisch frei. „Yolo“ gibt alle Stufen automatisch frei; Benutzerrichtlinien können dennoch eine Freigabe verlangen oder Aufrufe blockieren.",
	},
	"todo.backend": {
		label: "Speicherort der Aufgabenliste",
		description:
			"Erweiterung, die eine Kopie der Aufgabenliste erhält; „Nativ“ speichert die Liste nur in der Sitzung",
	},
	"todo.enabled": {
		label: "Aufgabenliste",
		description: "Aktiviert das Werkzeug todo zur Aufgabenverfolgung",
	},
	"todo.reminders": {
		label: "Aufgabenerinnerungen",
		description:
			"Erinnert den Agenten während der Ausführung und vor dem Beenden an offene Aufgaben. Ausschalten deaktiviert auch Erinnerungen während der Ausführung.",
	},
	"todo.remindersMax": {
		label: "Maximale Anzahl an Aufgabenerinnerungen",
		description: "Maximale Anzahl der Aufgabenerinnerungen",
	},
	"todo.eager": {
		label: "Aufgabenlisten automatisch erstellen",
		description:
			"Legt fest, wie nachdrücklich nach der ersten Nachricht das automatische Erstellen einer Aufgabenliste vorgeschlagen wird",
	},
	"tasks.todoClearDelay": {
		label: "Verzögerung der automatischen Aufgabenbereinigung",
		description: "Wartezeit, bevor abgeschlossene oder abgebrochene Aufgaben aus dem todo-Widget entfernt werden",
	},
	"glob.enabled": {
		label: "Glob",
		description: "Aktiviert das Werkzeug glob zur Dateisuche anhand von Glob-Mustern",
	},
	"grep.enabled": {
		label: "Grep",
		description: "Aktiviert das Werkzeug grep zur Inhaltssuche mit regulären Ausdrücken",
	},
	"grep.contextBefore": {
		label: "Grep-Kontext vor Treffern",
		description: "Anzahl der Kontextzeilen vor jedem grep-Treffer",
	},
	"grep.contextAfter": {
		label: "Grep-Kontext nach Treffern",
		description: "Anzahl der Kontextzeilen nach jedem grep-Treffer",
	},
	"astGrep.enabled": {
		label: "AST-Suche",
		description: "Aktiviert das Werkzeug ast_grep zur strukturellen Suche anhand des AST",
	},
	"astEdit.enabled": {
		label: "AST-Bearbeitung",
		description: "Aktiviert das Werkzeug ast_edit für strukturelle AST-Transformationen",
	},
	"act.enabled": {
		label: "Act (modellgestützte Bedienung)",
		description:
			"Lässt das Bewertungsmodell ein Element anhand einer Beschreibung auswählen oder die Ansicht prüfen.",
	},
	"find.enabled": {
		label: "Suche (semantisches grep)",
		description:
			"Findet Dateien und Zeilenbereiche anhand ihrer Bedeutung statt nur durch Textabgleich wie bei grep. Der Modus „Automatisch“ aktiviert find, wenn der erste verfügbare Kandidat für die Rolle judge einen nativen Bewerter wie TypeSafe Jev verwendet.",
	},
	"debug.enabled": {
		label: "Fehlerbehebung",
		description: "Aktiviert das Werkzeug debug zur DAP-basierten Fehlerbehebung",
	},
	"launch.enabled": {
		label: "Dienste",
		description:
			"Aktiviert benannte bash-Dienste und die Überwachung über proc:// für gemeinsam genutzte, lang laufende Projektprozesse",
	},
	"speechgen.enabled": {
		label: "Sprachsynthese",
		description:
			"Aktiviert das Werkzeug tts zur Erstellung von Audiodateien auf dem Gerät (Kokoro) oder mit xAI Grok Voice",
	},
	"generate_image.enabled": {
		label: "Bilderzeugung",
		description:
			"Aktiviert das Werkzeug generate_image zum Erstellen und Bearbeiten von Bildern anhand von Textbeschreibungen. Wenn tools.commands aktiviert ist, wird dieses Werkzeug als Werkzeugbefehl eingebunden.",
	},
	"generate_video.enabled": {
		label: "Videoerzeugung",
		description:
			"Aktiviert das Werkzeug generate_video zur Erstellung von MP4-Dateien mit einem konfigurierten Videomodell.",
	},
	"computer.enabled": {
		label: "Computer",
		description:
			"Aktiviert den eval-Initialisierungscode zur skriptgesteuerten Bedienung des Host-Desktops (Screenshots, Eingaben, Barrierefreiheit)",
	},
	"ratchet.enabled": {
		label: "Ratchet",
		description:
			"Aktiviert den eval-Initialisierungscode für ratchet/hillclimb; der Befehl /ratchet aktiviert ihn für die aktuelle Sitzung",
	},
	"archive.enabled": {
		label: "Archiv",
		description:
			"Aktiviert den eval-Initialisierungscode für das schreibgeschützte Archiv: Befehlsverlauf, zuletzt verwendete Projekte, frühere Sitzungen und Zusammenfassungen",
	},
	"computer.display": {
		label: "Computerbildschirm",
		description:
			"Bildschirm des aktiven Fensters (active), alle Bildschirme (all) oder eine System-Bildschirmkennung",
	},
	"computer.maxWidth": {
		label: "Breite der Computer-Screenshots",
		description: "Maximale Screenshot-Breite in Pixeln",
	},
	"computer.maxHeight": {
		label: "Höhe der Computer-Screenshots",
		description: "Maximale Screenshot-Höhe in Pixeln",
	},
	"images.questionTimeoutMs": {
		label: "Zeitlimit für Bildfragen",
		description:
			"Zeitlimit in Millisekunden für jede Anfrage an das Bildverarbeitungsmodell bei read-Bildfragen mit dem Parameter ?q=. Wenn der Anbieter nicht reagiert, endet die Anfrage zeitnah mit einem Zeitüberschreitungsfehler, statt auf einen manuellen Abbruch zu warten. Der Wert 0 deaktiviert das Zeitlimit.",
	},
	"checkpoint.enabled": {
		label: "Kontrollpunkte/Rückgängig",
		description:
			"Aktiviert Werkzeuge zum Erstellen von Kontrollpunkten und zum Rückgängigmachen von Kontextänderungen",
	},
	"fetch.enabled": {
		label: "URLs lesen",
		description: "Erlaubt dem Werkzeug read, URLs herunterzuladen und zu verarbeiten.",
	},
	"vault.enabled": {
		label: "Obsidian-Vault",
		description:
			"Aktiviert interne vault://-URLs zum Lesen und Bearbeiten von Inhalten des Obsidian-Vaults über die Obsidian CLI. Bei deaktivierter Einstellung werden vault://-Zugriffe verweigert und Schreibzugriffe auf vault:// aus der Systemanweisung entfernt.",
	},
	"github.enabled": {
		label: "GitHub CLI",
		description:
			"Aktiviert das Werkzeug github für Repositorys, Issues, Pull Requests, Diffs, Suche, Checkout, Push und die Überwachung von Actions-Workflows.",
	},
	"github.cache.enabled": {
		label: "Cache für GitHub-Ansichten",
		description:
			"Speichert Issue- und PR-Ansichten in ~/.omp/cache/github-cache.db zwischen, damit beim erneuten Lesen keine Abfrage erforderlich ist.",
	},
	"github.cache.softTtlSec": {
		label: "Weiche TTL des GitHub-Caches",
		description:
			"Innerhalb dieses Zeitraums werden Einträge der Issue- und PR-Ansichten direkt aus dem Cache zurückgegeben (Sekunden; Standard: 5 Minuten).",
	},
	"github.cache.hardTtlSec": {
		label: "Harte TTL des GitHub-Caches",
		description:
			"Nach Ablauf der weichen TTL werden Einträge aus dem Cache zurückgegeben und im Hintergrund aktualisiert; nach Ablauf der harten TTL werden sie gelöscht (Sekunden; Standard: 7 Tage).",
	},
	"web_search.enabled": {
		label: "Websuche",
		description: "Aktiviert das Werkzeug web_search, um aktuelle Ergebnisse aus dem Internet abzurufen.",
	},
	"security.enabled": {
		label: "Sicherheit",
		description:
			"Aktiviert die Planung und Durchführung von Sicherheitsprüfungen mit OMP sowie den schreibgeschützten Ressourcenbereich security://.",
	},
	"ask.enabled": {
		label: "Nachfragen",
		description: "Aktiviert das Werkzeug ask, um dem Benutzer interaktive Fragen zu stellen.",
	},
	"tools.intentTracing": {
		label: "Absichten erläutern",
		description: "Verpflichtet den Agenten, vor jedem Werkzeugaufruf dessen Zweck zu erläutern.",
	},
	"tools.abortOnFabricatedResult": {
		label: "Bei erfundenen Werkzeugergebnissen abbrechen",
		description:
			"Stoppt das Modell bei Aufrufen integrierter Werkzeuge sofort, wenn es während einer Antwort beginnt, Werkzeugergebnisse zu erfinden. Ist diese Einstellung deaktiviert, schließt das Modell die Generierung ab und die erfundene Fortsetzung wird verworfen.",
	},
	"tools.speculativeExecution.enabled": {
		label: "Experimentelle spekulative Ausführung",
		description:
			"Aktiviert eine sichere, abbrechbare Vorabphase: überprüfte lokale Lesezugriffe über direkte read-Aufrufe und verschachtelte eval-Aufrufe. Netzwerkanfragen, Anbieterantworten und unmittelbare Dateischreibzugriffe sind von diesem Modus ausgeschlossen.",
	},
	"tools.speculativeExecution.maxInFlight": {
		label: "Parallelität der spekulativen Ausführung",
		description:
			"Maximale Anzahl überprüfter lokaler Lesevorgänge, die vor dem Absenden des regulären Aufrufs ausgeführt werden können.",
	},
	"tools.maxTimeout": {
		label: "Maximale Werkzeug-Zeitüberschreitung",
		description:
			"Maximale Wartezeit in Sekunden, die der Agent für ein beliebiges Werkzeug festlegen kann (0 = unbegrenzt).",
	},
	"async.enabled": {
		label: "Asynchrone Ausführung",
		description: "Aktiviert asynchrone bash-Befehle und die Ausführung von Hintergrundaufgaben.",
	},
	"async.widgets": {
		label: "Live-Aufgaben-Widgets",
		description:
			"Zeigt für jede Hintergrundaufgabe ein Live-Widget (Diagramme, Balken und Statusraster aus ihrer Ausgabe) in der Wartekarte, der Aufgabenanzeige und der Aufgabenübersicht an. Die Modellrolle `widget` (standardmäßig `smol`) erstellt für jede Aufgabe eine Spezifikation; spätere Aktualisierungen erfordern keine Modellaufrufe.",
	},
	"async.maxJobs": {
		label: "Maximale Anzahl asynchroner Aufträge",
	},
	"tools.xdev": {
		label: "xd://-Werkzeuge",
		description:
			"Bindet selten verwendete, auffindbare Werkzeuge als Geräte über xd://-URLs ein, die per read/write gesteuert werden, statt ihre Schemas bei jeder Anfrage zu senden. In Sitzungen, deren explizite Werkzeugliste read erlaubt, aber write nicht, werden Geräte über einen ausschließlich für Geräte vorgesehenen Schreibtransport eingebunden (außerhalb der Geräte ist nur der Bereich local:// beschreibbar). Deaktivieren Sie diese Einstellung, um alle aktivierten Werkzeuge auf oberster Ebene anzuzeigen.",
	},
	"tools.xdevDocs": {
		label: "xd://-Dokumentation in der Systemanweisung",
		description:
			"Legt fest, welche Dokumentation und Schemas eingebundener Geräte in die Systemanweisung aufgenommen werden. Im Modus „Nur integrierte Werkzeuge“ bleiben die wichtigsten Werkzeuge eingebettet, während die Dokumentation für MCP und Erweiterungen bei Bedarf geladen wird.",
	},
	"tools.xdevInlineDevices": {
		label: "Eingebettete xd://-Geräte",
		description:
			"Wenn die xd://-Dokumentation in der Systemanweisung auf „Nur eingebettete Geräte“ eingestellt ist, werden dynamische Geräte eingebettet, deren Namen diesen Glob-Mustern entsprechen (z. B. mcp__context_mode_*). Der Modus „Nur Katalog“ ignoriert diese Einstellung.",
	},
	"tools.commands": {
		label: "Werkzeugbefehle",
		description:
			"Bindet selten verwendete, auffindbare Werkzeuge als bash-Befehle mit einer aus dem Schema generierten `--help`-Hilfe ein, statt ihre Schemas bei jeder Anfrage zu senden. Erfordert das Werkzeug bash: In Sitzungen ohne bash bleiben alle aktivierten Werkzeuge auf oberster Ebene verfügbar. Deaktivieren Sie diese Einstellung, um alle aktivierten Werkzeuge auf oberster Ebene anzuzeigen.",
	},
	"tools.commandDocs": {
		label: "Werkzeugbefehlsdokumentation in der Systemanweisung",
		description:
			"Legt fest, für welche eingebundenen Befehle die `--help`-Hilfe in die Systemanweisung aufgenommen wird. Im Modus „Nur integrierte Werkzeuge“ bleiben die wichtigsten Werkzeuge eingebettet, während MCP und Erweiterungen bei Bedarf geladen werden.",
	},
	"tools.commandInline": {
		label: "Eingebettete Hilfe für Werkzeugbefehle",
		description:
			"Wenn die Werkzeugbefehlsdokumentation auf „Nur integrierte Werkzeuge“ eingestellt ist, werden zusätzlich dynamische Befehle eingebettet, deren Namen diesen Glob-Mustern entsprechen (z. B. mcp__context_mode_*). Der Modus „Nur Katalog“ ignoriert diese Einstellung.",
	},
	"dev.autoqa": {
		label: "Automatische Qualitätssicherung",
		description:
			"Sendet automatisch Berichte über Werkzeugprobleme (Befehl report_issue). Standardmäßig aktiviert; vor dem ersten Senden wird um Zustimmung gebeten. Eine Ablehnung deaktiviert das Senden, bis es ausdrücklich wieder aktiviert wird.",
	},
	"dev.autoqaPush.endpoint": {
		label: "Empfangsadresse für automatische Qualitätssicherung",
		description:
			"Vollständige URL zum Empfang von Berichten der automatischen Qualitätssicherung im JSON-Format (Standard: https://qa.omp.sh/v1/grievances).",
	},
	"dev.autoqaPush.token": {
		label: "Zugriffstoken für AutoQA-Push",
	},
	"dev.autoqaConsent": {
		label: "Einwilligung zur automatisierten Qualitätssicherung",
	},
	"lsp.enabled": {
		label: "LSP",
		description:
			"Aktiviert das Werkzeug lsp zur Codeanalyse (Definitionen, Referenzen, Diagnosemeldungen, Umbenennung).",
	},
	"lsp.lazy": {
		label: "LSP verzögert starten",
		description:
			"Startet Sprachserver bei der ersten Verwendung (Werkzeug lsp oder Bearbeitung einer Datei des passenden Typs) statt zu Beginn der Sitzung.",
	},
	"lsp.shared": {
		label: "Gemeinsam genutzte Sprachserver",
		description:
			"Startet Sprachserver über den Broker-Daemon des Projekts. Jede Verbindung startet einen eigenen Server. Wenn eine weitere omp-Instanz im Projekt läuft, bleiben freigegebene Server aktiv und werden von der nächsten Verbindung wiederverwendet, statt einen Kaltstart durchzuführen (ist der Broker nicht verfügbar, wird ein eigener Server verwendet).",
	},
	"lsp.formatOnWrite": {
		label: "Beim Schreiben formatieren",
		description: "Formatiert Codedateien nach dem Schreiben automatisch mit LSP.",
	},
	"lsp.diagnosticsOnWrite": {
		label: "Diagnosemeldungen beim Schreiben",
		description: "Zeigt nach dem Schreiben von Codedateien LSP-Diagnosemeldungen an.",
	},
	"lsp.diagnosticsOnEdit": {
		label: "Diagnosemeldungen beim Bearbeiten",
		description: "Zeigt nach dem Bearbeiten von Codedateien LSP-Diagnosemeldungen an.",
	},
	"lsp.diagnosticsDeduplicate": {
		label: "Doppelte Diagnosemeldungen unterdrücken",
		description:
			"Zeigt nach der Bearbeitung einer Datei bereits ausgegebene LSP-Diagnosemeldungen nicht erneut an, sondern nur neue oder geänderte Meldungen.",
	},
	"lsp.requestTimeout": {
		label: "Zeitüberschreitung für Anfragen",
		description:
			"Wartezeit in Sekunden für Diagnosemeldungen, Hinweise beim Darüberfahren und andere Antworten des Sprachservers, wenn der Agent keine Wartezeit festlegt. Bei verzögert eintreffenden Diagnosemeldungen nach einer Bearbeitung beträgt die Wartezeit mindestens diesen Wert. Erhöhen Sie den Wert für Server mit langsamem Kaltstart. Der Parameter timeout des Werkzeugs lsp ermöglicht eine Anpassung pro Aufruf.",
	},
	shellPath: {
		label: "Pfad zur Shell",
	},
	"bash.enabled": {
		label: "Bash",
		description: "Aktiviert das Werkzeug bash zur Ausführung von Shell-Befehlen.",
	},
	"bash.allowCompoundCommands": {
		label: "Zusammengesetzte Befehle zulassen",
		description:
			"Führt die gesamte &&-Kette für jeden Befehl aus; für die übrigen Befehle gelten die üblichen Richtlinien und der bash-Freigabemodus.",
	},
	"bash.autoBackground.enabled": {
		label: "Bash automatisch im Hintergrund ausführen",
		description:
			"Verschiebt lange laufende bash-Befehle automatisch in den Hintergrund und liefert die Ergebnisse später.",
	},
	"bash.reapBackground": {
		label: "Hintergrundprozesse bereinigen",
		description:
			"Erinnert den Agenten an noch laufende Bash-Hintergrundprozesse (`cmd &`, `nohup`) und beendet mit `&` gestartete Prozesse am Ende der Sitzung, sofern sie nicht als Dienste registriert sind. Im RPC-Modus deaktiviert.",
	},
	"bash.gitGuard": {
		label: "Git-Schutz",
		description:
			"Verweigert im Werkzeug bash git-Befehle, die gemeinsam genutzte Arbeit verwerfen oder verschieben: stash, reset --hard oder das Zurücksetzen auf einen anderen Commit sowie checkout/switch/restore außerhalb von Merge- oder Rebase-Konflikten.",
	},
	"bash.patterns": {
		label: "Bash-Freigabemuster",
		description:
			"Geordnete Regeln für die Freigabe von bash-Befehlen. Jeder Eintrag enthält die Felder match und approval; nur das Platzhalterzeichen '*' wird unterstützt.",
	},
	"bashInterceptor.enabled": {
		label: "Bash-Befehle abfangen",
		description: "Fängt Shell-Befehle ab, für die bereits ein eigenes Werkzeug vorhanden ist.",
	},
	"bashInterceptor.patterns": {
		label: "Abfangmuster für Bash-Befehle",
	},
	"bash.direnv": {
		label: "direnv automatisch laden",
		description:
			"Lädt die `.envrc` des direnv/devenv-Repositorys automatisch in die bash-Sitzung, damit devenv-Werkzeuge und Umgebungsvariablen ohne manuelles Ausführen von `direnv exec` verfügbar sind. Die Zulassungsliste von direnv wird beachtet: Eine `.envrc`, die nicht mit `direnv allow` freigegeben wurde, wird niemals ausgeführt.",
	},
	"bash.direnvLoadTimeoutMs": {
		label: "Zeitüberschreitung beim Laden von direnv (ms)",
		description:
			"Maximale Wartezeit für den ersten Aufruf von `direnv export` (ein devenv-Kaltstart kann einige Zeit dauern); bei Zeitüberschreitung wird die Sitzung ohne die direnv-Umgebung fortgesetzt.",
	},
	"shellMinimizer.enabled": {
		label: "Shell-Ausgabe kürzen",
		description:
			"Kürzt umfangreiche Shell-Ausgaben (git, npm, cargo usw.), bevor sie an den Agenten gesendet werden.",
	},
	"shellMinimizer.settingsPath": {
		label: "Pfad zu den Einstellungen der Shell-Ausgabekürzung",
	},
	"shellMinimizer.only": {
		label: "Shell-Ausgabekürzung nur für diese Befehle",
	},
	"shellMinimizer.except": {
		label: "Ausnahmen von der Shell-Ausgabekürzung",
	},
	"shellMinimizer.maxCaptureBytes": {
		label: "Maximale Erfassungsgröße der Shell-Ausgabe (Bytes)",
	},
	"shellMinimizer.sourceOutlineLevel": {
		label: "Quellcode-Gliederungsstufe der Shell-Ausgabekürzung",
		description: "Modus für die Quellcode-Gliederung bei cat/read: default oder aggressive.",
	},
	"shellMinimizer.legacyFilters": {
		label: "Veraltete Filter für die Shell-Ausgabekürzung",
	},
	"bash.autoBackground.thresholdMs": {
		label: "Wartezeit bis zur automatischen Bash-Hintergrundausführung (ms)",
	},
	"eval.py": {
		label: "Python-Laufzeit für eval",
		description: "Erlaubt dem Werkzeug eval, Python-Zellen an den IPython-Kernel weiterzuleiten.",
	},
	"eval.js": {
		label: "JavaScript-Laufzeit für eval",
		description: "Erlaubt dem Werkzeug eval, JavaScript-Zellen an die integrierte Laufzeitumgebung zu übergeben",
	},
	"eval.autoProvision": {
		label: "eval-Umgebung bereitstellen",
		description: "Erstellt bei der Ersteinrichtung automatisch eine verwaltete JavaScript-Paketumgebung für eval",
	},
	"eval.tools.enabled": {
		label: "In eval definierte Werkzeuge",
		description:
			"Erlaubt eval-Zellen, Werkzeuge zu definieren (@tool in Python, tool(fn) in JS), die Unteragenten von task, agent() und workpool() aufrufen können",
	},
	"eval.workpool.freshAgents": {
		label: "Neue Workpool-Agenten",
		description:
			"Erstellt für jedes Element in workpool einen neuen Unteragenten, statt Worker wiederzuverwenden oder Elemente in der Warteschlange zu bündeln",
	},
	"eval.autoBackground.enabled": {
		label: "eval automatisch im Hintergrund ausführen",
		description:
			"Verschiebt länger laufende eval-Zellen automatisch in den Hintergrund und liefert die Ergebnisse später",
	},
	"eval.autoBackground.thresholdMs": {
		label: "Wartezeit bis zur automatischen Eval-Hintergrundausführung (ms)",
	},
	"python.kernelMode": {
		label: "Python-Kernelmodus",
		description: "Behält den IPython-Kernel zwischen eval-Aufrufen bei oder startet ihn bei jedem Aufruf neu",
	},
	"python.interpreter": {
		label: "Python-Interpreter",
		description:
			"Optionaler Pfad zu einer bestimmten ausführbaren Python-Datei. Wenn festgelegt, wird die automatische Erkennung der Python-Laufzeitumgebung übersprungen.",
	},
	"task.isolation.enabled": {
		label: "Isolierte Unteragenten zulassen",
		description:
			"Erlaubt die Isolierung einzelner Aufgaben mit `isolated: true`; andere Aufgaben werden in der gemeinsamen Arbeitskopie ausgeführt",
	},
	"isolation.backend": {
		label: "Isolierungsmechanismus",
		description: "Mechanismus zur Isolierung von Unteragenten und zum Klonen von Worktrees",
	},
	"worktree.clone": {
		label: "Arbeitskopie in Worktree klonen",
		description:
			"Neue Worktrees, die mit `github pr_checkout` und `git worktree add` in bash erstellt werden, beginnen als Copy-on-Write-Kopie der aktuellen Arbeitskopie, sodass ignorierte Artefakte (node_modules, target) erhalten bleiben. Wenn das Dateisystem kein Klonen unterstützt, wird eine reguläre Arbeitskopie verwendet.",
	},
	"worktree.cleanSource": {
		label: "Quellarbeitskopie bei /wt bereinigen",
		description:
			"Verschiebt beim Erstellen eines Worktrees mit `/wt` die Änderungen, setzt anschließend Änderungen an versionierten Dateien zurück und löscht nicht versionierte Dateien aus der Quellarbeitskopie",
	},
	"worktree.onStart": {
		label: "Worktree beim Start",
		description: "Legt fest, ob neue interaktive Sitzungen in einem neuen verknüpften Worktree gestartet werden",
	},
	"worktree.onExit": {
		label: "Worktrees beim Beenden",
		description:
			"Legt fest, was beim Beenden mit Worktrees geschieht, die seit dem Start von omp erstellt wurden (beim Start oder mit `/wt`)",
	},
	"task.isolation.apply": {
		label: "Isolierte Änderungen übernehmen",
		description:
			"Übernimmt erfolgreiche Änderungen isolierter Aufgaben automatisch in die übergeordnete Arbeitskopie; deaktivieren, um Patch- oder Branch-Artefakte beizubehalten.",
	},
	"task.isolation.merge": {
		label: "Zusammenführungsstrategie für isolierte Aufgaben",
		description:
			"Legt fest, wie Änderungen isolierter Aufgaben integriert werden (Patch anwenden oder Branch zusammenführen)",
	},
	"task.isolation.commits": {
		label: "Commit-Stil für isolierte Aufgaben",
		description:
			"Stil der Commit-Nachrichten für Änderungen in untergeordneten Repositorys (allgemein oder KI-generiert)",
	},
	"worktree.base": {
		label: "Worktree-Basisverzeichnis",
		description:
			"Basisverzeichnis für agentenverwaltete Worktrees – isolierte Aufgabenkopien, PR-Checkouts über `github` und die Bereinigung mit `omp worktree` verwenden dieses Verzeichnis. Wenn nicht festgelegt, wird ~/.omp/wt verwendet. Muss ein absoluter Pfad oder ein Pfad relativ zu ~ sein; relative Pfade werden ignoriert. Die Umgebungsvariable OMP_WORKTREE_DIR überschreibt diesen Wert.",
	},
	"task.eager": {
		label: "Aufgabendelegierung bevorzugen",
		description: "Legt fest, wie bereitwillig Arbeit an Unteragenten delegiert wird",
	},
	"task.batch": {
		label: "Aufgaben im Stapel aufrufen",
		description:
			"Stellt das Werkzeug task auf Stapelverarbeitung um: Ein Aufruf enthält { context, tasks[] } – ein Unteragent pro Eintrag, mit optionaler Agentenauswahl pro Eintrag (standardmäßig der Agent gemäß der Start-Richtlinie der Sitzung), Isolierung pro Eintrag und einem erforderlichen gemeinsamen Kontext, der jeder Aufgabe vorangestellt wird. Bei async.enabled=true läuft jede gestartete Instanz als eigenständiger Hintergrundagent mit dem üblichen Lebenszyklus für Leerlauf und Suspendierung; andernfalls blockiert der Aufruf, bis die zusammengeführten Ergebnisse vorliegen. Deaktivieren, um das flache Schema für einen einzelnen Start wiederherzustellen.",
	},
	"task.structured": {
		label: "Strukturierte Aufgabenergebnisse",
		description:
			"Ergänzt das Werkzeug task um die Parameter outputSchema/schemaMode und gibt Ergebnisse von Unteragenten über das Werkzeug yield zurück, wobei sie gegen das Ausgabeschema des aufrufenden Agenten oder des Unteragenten validiert werden. Im Modus „Aus“ haben Unteragenten von task kein Werkzeug yield und geben ihre letzte Nachricht als Klartext zurück, außer bei Agenten mit dem Parameter structured: true. eval-Ausführungen mit agent()/workpool liefern immer strukturierte Ergebnisse.",
	},
	"task.speculativeLaunch": {
		label: "Spekulativer Aufgabenstart",
		description:
			"Startet jeden Unteragenten eines Stapels, sobald sein tasks[]-Eintrag vollständig übertragen wurde, ohne auf den vollständigen task-Aufruf zu warten. Bereits gestartete Agenten werden gestoppt, wenn der vervollständigte Aufruf die Validierung nicht besteht, blockiert wird oder sich ihre Argumente ändern. Erfordert die automatische Freigabe für task und das Fehlen von Erweiterungshandlern für den Werkzeuglebenszyklus.",
	},
	"task.enableEffort": {
		label: "Denktiefe pro Aufgabe",
		description:
			"Fügt beim Start über task den optionalen Parameter effort hinzu, damit der aufrufende Agent die Denktiefe jedes Unteragenten überschreiben kann",
	},
	"task.maxConcurrency": {
		label: "Maximale Anzahl gleichzeitiger Aufgaben",
		description: "Maximale Anzahl gleichzeitig laufender Unteragenten",
	},
	"task.enableLsp": {
		label: "LSP für Unteragenten",
		description:
			"Erlaubt Unteragenten, die über das Werkzeug task gestartet werden, das Werkzeug lsp zu verwenden. Standardmäßig deaktiviert, um den Ressourcenaufwand für Unteragenten zu reduzieren; aktivieren, wenn die LSP-gestützte Delegierung den zusätzlichen Tokenverbrauch rechtfertigt.",
	},
	"task.maxRecursionDepth": {
		label: "Maximale Rekursionstiefe für Aufgaben",
		description: "Legt fest, bis zu welcher Tiefe Unteragenten eigene Unteragenten starten können",
	},
	"task.maxRuntimeMs": {
		label: "Maximale Laufzeit von Unteragenten",
		description:
			"Harte Grenze für die tatsächlich verstrichene Laufzeit jedes Unteragenten (ms). Der Wert 0 deaktiviert die Begrenzung. Zusätzlicher Schutz gegen hängende Datenströme auf Anbieterseite, die der ausgabebezogene Watchdog nicht erkennt; führt zum regulären Stoppen des Unteragenten mit dem Grund „Zeitüberschreitung“.",
	},
	"task.completionProbe": {
		label: "Fortschrittsabfrage für Unteragenten",
		description:
			"Fordert laufende Unteragenten über eine zwischenspeicherbare Nebenanfrage, etwa /btw, zu einer Einschätzung ihres Fertigstellungsstands auf: nach 2, 5, 10 und 30 Minuten, danach stündlich. Die Einschätzung erscheint neben dem Unteragenten in den Ansichten wait und task. Nur Unteragenten, die vom Hauptagenten der interaktiven Sitzung gestartet wurden, erhalten die Anfrage; bei Ausführungen über print, RPC, ACP und SDK erfolgt keine Abfrage.",
	},
	"task.agentIdleTtlMs": {
		label: "Leerlauf-TTL für Agenten",
		description:
			"Dauer, die inaktive Unteragenten im Arbeitsspeicher verbleiben, bevor sie auf die Festplatte ausgelagert werden (ms). Bei einer Nachricht oder Fortsetzung werden ausgelagerte Agenten automatisch wiederhergestellt. Der Wert 0 hält inaktive Agenten bis zum Beenden im Arbeitsspeicher.",
	},
	"task.softRequestBudget": {
		label: "Weiches Anfragelimit für Unteragenten",
		description:
			"Weiches Anfragelimit pro Unteragent (Anzahl der Assistentenanfragen pro Ausführung). Bei Überschreitung wird eine Aufforderung zum Abschluss eingefügt (siehe task.softRequestBudgetNotice); beim 1,5-Fachen des Limits wird die Ausführung zwangsweise gestoppt und der Agent muss Teilergebnisse übergeben. Der Wert 0 deaktiviert das Limit. Für die integrierten Agenten scout/sonic gilt ein eigenes, niedrigeres Limit; ein noch niedrigerer Wert gilt daher auch für sie. Ein Eintrag in task.agentSoftRequestBudget ersetzt dieses Limit für den angegebenen Agenten.",
	},
	"task.agentSoftRequestBudget": {
		label: "Weiches Anfragelimit pro Agent",
		description:
			"Überschreibt task.softRequestBudget anhand des Agentennamens; der Wert 0 deaktiviert diesen Schutz für den jeweiligen Agenten.",
	},
	"task.softRequestBudgetNotice": {
		label: "Hinweis zum weichen Anfragelimit",
		description:
			"Fügt eine Anweisung ein, wenn ein Unteragent das weiche Anfragelimit überschreitet, und fordert ihn auf, seine Arbeit vor dem erzwungenen Stopp beim 1,5-Fachen des Limits abzuschließen.",
	},
	"task.maxEffort": {
		label: "Maximale Denktiefe beim Start",
		description:
			"Maximal zulässige Denktiefe für den Parameter effort beim Start über task. Ein niedrigerer Wert verhindert, dass der aufrufende Agent diese Grenze für Unteragenten überschreitet; der Standardwert lässt den gesamten vom Modell unterstützten Bereich unverändert.",
	},
	"task.disabledAgents": {
		label: "Deaktivierte Aufgabenagenten",
	},
	"task.agentModelOverrides": {
		label: "Modellüberschreibungen je Aufgabenagent",
	},
	"task.agentServiceTierOverrides": {
		label: "Service-Tier-Überschreibungen je Aufgabenagent",
	},
	"task.agentCompactionThresholdOverrides": {
		label: "Überschreibungen der Schwellenwerte für die Kontextkomprimierung je Aufgabenagent",
	},
	"task.agentAccountPools": {
		label: "Kontopools je Aufgabenagent",
	},
	"task.agentPrewalk": {
		label: "Vorabanalyse durch Aufgabenagenten",
	},
	"task.agentAdvisor": {
		label: "Berater für Aufgabenagenten",
	},
	"task.prewalk": {
		label: "Prewalk für reguläre Aufgaben",
		description:
			"Aktiviert Prewalk für den integrierten regulären Unteragenten `task`: Er startet mit dem ausgewählten Modell, plant und beginnt mit der Umsetzung und übergibt die Arbeit beim ersten Bearbeitungs- oder Schreibvorgang an die Rolle 'smol'. Agentenspezifische Überschreibungen (task.agentPrewalk, festgelegt über die Verwaltung unter /agents) und das Frontmatter-Feld `prewalk` benutzerdefinierter Agenten funktionieren unabhängig von diesem Schalter.",
	},
	"task.showResolvedModelBadge": {
		label: "Tatsächlich verwendetes Modell anzeigen",
		description:
			"Zeigt die tatsächlich verwendete Modell-ID jedes Unteragenten in der Statuszeile des task-Widgets an",
	},
	"plan.enabled": {
		label: "Planungsmodus",
		description: "Aktiviert den Planungsmodus für ausschließlich lesende Erkundung und Planung vor der Ausführung",
	},
	"plan.defaultOnStartup": {
		label: "Im Planungsmodus starten",
		description: "Wechselt beim Start jeder neuen Sitzung automatisch in den Planungsmodus",
	},
	"plan.autosave": {
		label: "Pläne automatisch speichern",
		description: "Speichert bestätigte Pläne nach dem Verlassen des Planungsmodus automatisch auf der Festplatte",
	},
	"plan.autosaveDir": {
		label: "Verzeichnis für automatisches Speichern",
		description:
			"Verzeichnis für automatisch gespeicherte Pläne. Unterstützt Pfade mit ~, absolute Pfade und Pfade relativ zum aktuellen Arbeitsverzeichnis. Wenn leer, wird <project>/.omp/plans/ verwendet.",
	},
	"goal.enabled": {
		label: "Zielmodus",
		description: "Aktiviert den sitzungsbezogenen Zielmodus und das verborgene Werkzeug goal",
	},
	"goal.statusInFooter": {
		label: "Zielstatus in der Fußzeile",
		description: "Zeigt das Tokenlimit neben der Zielanzeige in der Statuszeile an",
	},
	"goal.continuationModes": {
		label: "Fortsetzungsmodi für Ziele",
		description:
			'Ausführungsmodi, in denen ein aktives Ziel zwischen den Gesprächsschritten automatisch fortgesetzt werden kann ("interactive", "rpc")',
	},
	"title.icons": {
		label: "Titelsymbole",
		description:
			"Symbole und Kurzcodes am Anfang automatisch erzeugter neuer Sitzungstitel oder über /rename festgelegter Titel",
	},
	"title.generator": {
		label: "Titelgenerator",
		description: "Legt fest, wie Titel für unbenannte Sitzungen anhand von Benutzernachrichten erzeugt werden",
	},
	"title.refreshOnReplan": {
		label: "Titel bei Neuplanung aktualisieren",
		description:
			"Aktualisiert automatisch erzeugte Sitzungstitel nach einer Neuplanung mit todo init automatisch, sofern der Titel nicht vom Benutzer festgelegt wurde",
	},
	extensions: {
		label: "Erweiterungen",
	},
	disabledExtensions: {
		label: "Deaktivierte Erweiterungen",
	},
	"skills.registryUrl": {
		label: "Fähigkeiten-Registrierung",
		description:
			"Skillshare-Registrierung, die der Befehl `omp skill` zum Installieren, Suchen und Veröffentlichen von Fähigkeiten verwendet (https://host[:port])",
	},
	"skills.enabled": {
		label: "Fähigkeiten aktivieren",
	},
	"skills.enableSkillCommands": {
		label: "Fähigkeitsbefehle",
		description: "Fähigkeiten als Befehle im Format /skill:name registrieren",
	},
	"skills.enableCodexUser": {
		label: "Benutzerspezifische Codex-Fähigkeiten aktivieren",
	},
	"skills.enableClaudeUser": {
		label: "Benutzerspezifische Claude-Fähigkeiten aktivieren",
	},
	"skills.enableClaudeProject": {
		label: "Projektspezifische Claude-Fähigkeiten aktivieren",
	},
	"skills.enablePiUser": {
		label: "Benutzerspezifische Pi-Fähigkeiten aktivieren",
	},
	"skills.enablePiProject": {
		label: "Projektspezifische Pi-Fähigkeiten aktivieren",
	},
	"skills.enableAgentsUser": {
		label: "Benutzerspezifische Agents-Fähigkeiten aktivieren",
	},
	"skills.enableAgentsProject": {
		label: "Projektspezifische Agents-Fähigkeiten aktivieren",
	},
	"skills.customDirectories": {
		label: "Benutzerdefinierte Verzeichnisse für Fähigkeiten",
	},
	"skills.ignoredSkills": {
		label: "Ignorierte Fähigkeiten",
	},
	"skills.includeSkills": {
		label: "Einzubeziehende Fähigkeiten",
	},
	"commands.enableClaudeUser": {
		label: "Claude-Benutzerbefehle",
		description: "Befehle aus ~/.claude/commands/ laden",
	},
	"commands.enableClaudeProject": {
		label: "Claude-Projektbefehle",
		description: "Befehle aus .claude/commands/ laden",
	},
	"commands.enableOpencodeUser": {
		label: "OpenCode-Benutzerbefehle",
		description: "Befehle aus ~/.config/opencode/commands/ laden",
	},
	"commands.enableOpencodeProject": {
		label: "OpenCode-Projektbefehle",
		description: "Befehle aus .opencode/commands/ laden",
	},
	"extensionHandlers.toolCallTimeoutMs": {
		label: "Zeitlimit für Werkzeugaufruf-Handler (ms)",
		description:
			"Positives, endliches Zeitlimit für die Ausführungsdauer der tool_call-Handler von Erweiterungen; bei ungültigen Werten werden 30000 ms verwendet. Wartezeiten für OMP-Dialoge werden nicht mitgerechnet.",
	},
	"exa.enabled": {
		label: "Exa",
		description: "Den Websuchanbieter Exa aktivieren",
	},
	"exa.searchDelayMs": {
		label: "Exa-Suchverzögerung",
		description:
			"Mindestabstand zwischen Exa-Websuchanfragen in Millisekunden; mit 0 wird die Verzögerung deaktiviert",
	},
	"searxng.endpoint": {
		label: "SearXNG-Endpunkt",
		description: "Basis-URL der selbst gehosteten SearXNG-Instanz für die Websuche",
	},
	"searxng.token": {
		label: "SearXNG-Zugriffstoken",
	},
	"searxng.basicUsername": {
		label: "Benutzername für die SearXNG-Basisauthentifizierung",
	},
	"searxng.basicPassword": {
		label: "Passwort für die SearXNG-Basisauthentifizierung",
	},
	"searxng.categories": {
		label: "SearXNG-Suchkategorien",
	},
	"searxng.engines": {
		label: "SearXNG-Suchmaschinen",
	},
	"searxng.language": {
		label: "SearXNG-Suchsprache",
	},
	"searxng.safesearch": {
		label: "SearXNG-SafeSearch-Stufe",
	},
	"browser.enabled": {
		label: "Browser",
		description:
			"Das Modul browser eval im Prelude zur skriptgesteuerten Automatisierung von Chromium (Puppeteer) aktivieren",
	},
	"browser.cdpUrl": {
		label: "CDP-URL des Browsers",
		description:
			"Standardmäßiger HTTP-Endpunkt zur CDP-Erkennung (z. B. http://127.0.0.1:9222), um eine Verbindung herzustellen, statt einen Browser zu starten. Beim Werkzeugaufruf ausdrücklich gesetzte Parameter app.cdp_url oder app.path haben Vorrang.",
	},
	"browser.relay": {
		label: "Browser-Relay",
		description:
			"Ihre Chrome-Tabs über das Browser-Relay von omp steuern. Installieren Sie die Erweiterung einmalig (`omp browser-relay install`); der Relay-Server startet automatisch, sobald das Browser-Prelude ihn benötigt. Hat Vorrang vor der CDP-URL des Browsers; mit PI_BROWSER_RELAY=0 oder PI_BROWSER_RELAY=1 können Sie die Einstellung überschreiben.",
	},
	"browser.relayUrl": {
		label: "Browser-Relay-URL",
		description: "Endpunkt des Browser-Relays von omp (Standard: http://127.0.0.1:9224).",
	},
	"browser.headless": {
		label: "Browser ohne Benutzeroberfläche",
		description: "Den Browser ohne Benutzeroberfläche starten (deaktivieren, um die Browseroberfläche anzuzeigen)",
	},
	"browser.cmux": {
		label: "cmux-Browser",
		description:
			"cmux-WKWebView-Oberflächen für die Browserautomatisierung verwenden, wenn ein cmux-Socket verfügbar ist. Mit PI_BROWSER_CMUX=0 oder PI_BROWSER_CMUX=1 können Sie die Einstellung überschreiben.",
	},
	"browser.tern": {
		label: "Tern-Browser",
		description:
			"Innerhalb eines Tern-Bereichs Browser-Tabs als Bild-in-Bild-Fenster über dem omp-Bereich (eingebettete Webansicht) öffnen, statt Chromium ohne Benutzeroberfläche zu verwenden; wenn kein Tern-Fenster verfügbar ist, wird Chromium verwendet. Ausdrücklich gesetzte app-Parameter, das Relay und die CDP-URL des Browsers haben Vorrang; app.tern:false deaktiviert diesen Modus für einen einzelnen Öffnungsvorgang. Mit PI_BROWSER_TERN=0 oder PI_BROWSER_TERN=1 können Sie die Einstellung überschreiben.",
	},
	"browser.freezeOnTurnEnd": {
		label: "Browser-Tabs nach Abschluss der Antwort pausieren",
		description:
			"Von OMP verwaltete Browser-Tabs im Hintergrund nach Abschluss der Antwort pausieren, damit Seitenanimationen im Leerlauf keine CPU-/GPU-Ressourcen verbrauchen. Die Tabs werden bei der nächsten Verwendung automatisch fortgesetzt; mit persist:true beim Öffnen können Sie einen Tab davon ausnehmen.",
	},
	"browser.idleCloseSec": {
		label: "Zeitlimit zum Schließen inaktiver Browser",
		description:
			"OMP-Browser-Tabs im Hintergrund und Bild-in-Bild-Browserfenster von Tern schließen, wenn sie länger als die festgelegte Anzahl von Sekunden inaktiv sind (0 = nie; beim Sitzungsende werden sie dennoch geschlossen). Browser mit Relay- oder CDP-Verbindung, separat ausgeführte Browser und Tabs anderer Sitzungen sind nicht betroffen.",
	},
	"browser.screenshotDir": {
		label: "Screenshot-Verzeichnis",
		description:
			"Verzeichnis zum Speichern von Screenshots. Wenn nicht festgelegt, werden die Bilder in temporären Dateien gespeichert. Unterstützt ~. Beispiele: ~/Downloads, ~/Desktop, /sdcard/Download (Android)",
	},
	"ida.enabled": {
		label: "IDA Pro",
		description:
			"Mit dem Befehl `read` gelesene ausführbare Dateien in IDA Pro (idalib) öffnen und das Werkzeug `ida` aktivieren; die Einstellung hat keine Wirkung, wenn IDA nicht installiert ist",
	},
	"ida.python": {
		label: "Python für IDA",
		description:
			"Python-Interpreter, der ida_domain und idapro importieren kann; leer lassen, um die automatische Erkennung zu aktivieren",
	},
	"ida.installDir": {
		label: "IDA-Installationsverzeichnis",
		description:
			"Verzeichnis mit libidalib, das als IDADIR exportiert wird; leer lassen, um die automatische Erkennung zu aktivieren ($IDADIR, ida-config.json, Standardinstallationspfade)",
	},
	"ida.maxOpen": {
		label: "Maximal gleichzeitig geöffnete IDA-Datenbanken",
		description:
			"Maximale Anzahl gleichzeitig geöffneter IDA-Datenbanken pro Projekt (omp.ida.*-Daemons in omp ps); beim Öffnen einer weiteren Datenbank wird die am längsten nicht verwendete inaktive Datenbank gespeichert und geschlossen",
	},
	"ida.idleCloseSec": {
		label: "Zeitlimit zum Schließen inaktiver IDA-Datenbanken",
		description:
			"IDA-Datenbanken speichern und schließen, die länger als die festgelegte Anzahl von Sekunden inaktiv sind (0 = nie); beim erneuten Öffnen wird der exec-Namensraum zurückgesetzt",
	},
	"mcp.enableProjectConfig": {
		label: "MCP-Projektkonfiguration",
		description: ".mcp.json/mcp.json aus dem Stammverzeichnis des Projekts laden",
	},
	"mcp.startupTimeoutMs": {
		label: "MCP-Startwartezeit",
		description:
			"Bei der ersten Erkennung von MCP-Werkzeugen die festgelegte Anzahl von Millisekunden warten; bei 0 wird gewartet, bis sich die Verbindungen stabilisiert haben",
	},
	"mcp.renderMarkdownResults": {
		label: "MCP-Ergebnisse als Markdown",
		description: "MCP-Textergebnisse, die kein JSON sind, im Gesprächsprotokoll als Markdown anzeigen",
	},
	"mcp.notifications": {
		label: "MCP-Aktualisierungen einfügen",
		description: "Aktualisierungen von MCP-Ressourcen in das Gespräch mit dem Agenten einfügen",
	},
	"mcp.notificationDebounceMs": {
		label: "Bündelungsintervall für MCP-Benachrichtigungen",
		description:
			"Zeitraum in Millisekunden, in dem Aktualisierungen von MCP-Ressourcen vor dem Einfügen in das Gespräch gebündelt werden",
	},
	"images.urls.enabled": {
		label: "Bilder als URLs senden",
		description:
			"Ausgehende Bilder über die konfigurierte Serverkette veröffentlichen und Anbietern, die Bilder per URL laden, kurze Links statt eingebetteter Base64-Daten senden. Wenn alle Server oder das Hochladen beim Anbieter fehlschlagen, werden die Bilder automatisch eingebettet gesendet.",
	},
	"images.urls.backends": {
		label: "Server für Bild-URLs",
		description: "Geordnete Liste von Zielen zur Veröffentlichung von Bildern, auf die der Anbieter zugreifen kann",
	},
	"images.urls.options": {
		label: "Optionen für Bild-URLs",
	},
	"images.urls.credentials": {
		label: "Zugangsdaten für Bild-URLs",
	},
	"images.urls.command": {
		label: "Befehl zum Hochladen von Bildern",
		description:
			"Vorlage für die Befehlsargumente des Upload-Servers; {file} ist der Bildpfad, {mime}/{ext} sind optionale Parameter. Verwendet wird die letzte auf stdout ausgegebene URL (z. B.: pasta -b -f {file})",
	},
	"images.urls.publicBaseUrl": {
		label: "Öffentliche Basis-URL für Bilder",
		description: "Externe Basis-URL, die auf den Blob-Server verweist (für ssh erforderlich, für direct optional)",
	},
	"images.urls.ttlHours": {
		label: "Gültigkeitsdauer von Bild-URLs (Stunden)",
		description:
			"Die Verfügbarkeitsdauer von Bild-URLs auf dem lokalen Server wird ab dem letzten Senden im Gespräch berechnet; beim Fortsetzen des Gesprächs beginnt die Frist für dieselben Links erneut. Bei 0 bleiben die Links verfügbar, solange der Broker läuft.",
	},
	"images.urls.bindHost": {
		label: "Bind-Adresse für Bild-URLs",
		description:
			"Adresse, an die sich der Blob-Server bindet; bei Tunneln die Loopback-Adresse, bei direkter Bereitstellung 0.0.0.0",
	},
	"images.urls.sshTarget": {
		label: "SSH-Ziel für Bild-URLs",
		description: "Ziel im Format user@host für die umgekehrte ssh-Portweiterleitung",
	},
	"images.urls.sshRemotePort": {
		label: "Entfernter SSH-Port für Bild-URLs",
		description:
			"Entfernter Port, auf dem die umgekehrte ssh-Portweiterleitung lauscht und an den der Webserver Anfragen weiterleitet",
	},
	"secrets.enabled": {
		label: "Geheimnisse verbergen",
		description:
			"auto: eingefügte und per @s: referenzierte Geheimnisse verbergen; on: zusätzlich Umgebungsvariablen, secrets.yml und eingebaute Zugangsdatenmuster prüfen; off: Schutz deaktivieren.",
	},
	"stt.enabled": {
		label: "Sprache in Text umwandeln",
		description: "Spracheingabe über das Mikrofon und Umwandlung in Text aktivieren",
	},
	"stt.language": {
		label: "Sprache für die Spracherkennung",
		description:
			"Für Vietnamesisch vi verwenden oder leer lassen, damit das Modell die Sprache automatisch erkennt. Modelle, die nur Englisch unterstützen, ignorieren diese Einstellung.",
	},
	"stt.submitTrigger": {
		label: "Auslöser zum Senden erkannter Sprache",
		description:
			"Wählen Sie, wann diktierter Text automatisch gesendet wird: Nie, Beim Loslassen (mindestens 2 Wörter), Beim Loslassen mit vollständigem Satz oder Wenn ich „Senden“ sage.",
	},
	"collab.relayUrl": {
		label: "Relay-URL",
		description: "Relay für /collab (wss://host[:port])",
	},
	"collab.webUrl": {
		label: "URL der Weboberfläche",
		description:
			"Browseroberfläche für /collab-Links; wenn leer, wird collab.relayUrl verwendet. Eine ausdrücklich angegebene http://-Adresse funktioniert nur auf localhost.",
	},
	"collab.displayName": {
		label: "Anzeigename",
		description: "Name, den andere Mitwirkende sehen (Standard: Benutzername des Betriebssystems)",
	},
	"collab.autoStart": {
		label: "Automatisch starten",
		description:
			"Bei jedem Start einer interaktiven Sitzung diese über collab.relayUrl bereitstellen und im lokalen Verzeichnis veröffentlichen (omp collab list); beim Sitzungswechsel ändern sich die Räume.",
	},
	"share.serverUrl": {
		label: "Veröffentlichungsserver",
		description:
			"Basisadresse für Anzeige und Upload über /share (verschlüsselte Blobs hochladen und anzeigen; Links haben die Form <base>/<id>#<key>)",
	},
	"share.store": {
		label: "Speicher für Veröffentlichungen",
		description: "Speicherort, an den /share verschlüsselte Sitzungs-Blobs hochlädt",
	},
	"share.redactSecrets": {
		label: "Geheimnisse vor Veröffentlichung schwärzen",
		description:
			"Den /share-Schnappschuss vor dem Hochladen mit dem Werkzeug zum Schwärzen von Geheimnissen bearbeiten (verwendet die Konfiguration secrets.*)",
	},
	"stream.serverUrl": {
		label: "Streamingserver",
		description:
			"Streamingserver für `omp stream` (https://host[:port]); Zuschauer greifen unter <base>/<tên người dùng Stencil của bạn> darauf zu.",
	},
	"stream.redactPatterns": {
		label: "Zusätzliche Schwärzungsmuster",
		description:
			"Zusätzliche reguläre Ausdrücke, deren Treffer in jeder Zeile des Streams geschwärzt werden, zusätzlich zu Werten aus env/secrets.yml und integrierten Mustern für Zugangsdaten",
	},
	"commit.mapReduceEnabled": {
		label: "MapReduce für Commits aktivieren",
	},
	"commit.mapReduceThreshold": {
		label: "Schwellenwert für MapReduce bei Commits",
	},
	"commit.mapBatchTokenBudget": {
		label: "Tokenbudget pro Map-Stapel bei Commits",
	},
	"commit.cacheEnabled": {
		label: "Commit-Cache aktivieren",
	},
	"commit.cacheTtlDays": {
		label: "Gültigkeitsdauer des Commit-Caches (Tage)",
	},
	"commit.changelogMaxDiffChars": {
		label: "Maximale Diff-Länge für das Änderungsprotokoll (Zeichen)",
	},
	"gc.blobs": {
		label: "Blob-Daten bereinigen",
	},
	"gc.archive": {
		label: "Archiv bereinigen",
	},
	"gc.wal": {
		label: "WAL bereinigen",
	},
	"gc.coldArchiveAfterDays": {
		label: "In das Langzeitarchiv verschieben nach (Tagen)",
	},
	"gc.retainNewestGlobal": {
		label: "Anzahl neuester Einträge für globales Speichern",
	},
	"gc.retainNewestPerCwd": {
		label: "Anzahl neuester Einträge zum Speichern je Arbeitsverzeichnis",
	},
	"gc.stale": {
		label: "Veraltete Einträge bereinigen",
	},
	"gc.staleRetainNewest": {
		label: "Anzahl neuester veralteter Einträge zum Speichern",
	},
	"gc.staleRetainDays": {
		label: "Speicherdauer veralteter Einträge (Tage)",
	},
	"gc.compress": {
		label: "Inaktive Sitzungen komprimieren",
		description:
			"Dateien inaktiver Sitzungen direkt am Speicherort mit transparenter Dateisystemkomprimierung (APFS, NTFS) überschreiben; muss ausdrücklich aktiviert werden.",
	},
	"gc.compressAfterDays": {
		label: "Sitzungen nach N Tagen komprimieren",
		description:
			"Sitzungsdateien komprimieren, auf die länger als die angegebene Anzahl an Tagen nicht zugegriffen wurde (Standard: 7).",
	},
	"advisor.continueSeverity": {
		label: "Schwellenwert zum Reaktivieren durch den Berater",
		description:
			"Mindestschweregrad einer Beraternotiz, um den Agenten nach der abschließenden Antwort zu reaktivieren. Notizen unterhalb des Schwellenwerts bleiben als Karten am Ende des Verlaufs erhalten und werden dem Agenten mit der nächsten Nachricht übermittelt.",
	},
	"computer.takeover": {
		label: "Computersteuerung übernehmen",
		description:
			"Bei Eingaben in ein Fenster den tatsächlichen Mauszeiger und die Tastatur übernehmen (zum Beenden Escape drücken), statt im Hintergrund zu arbeiten",
	},
	"sharpshooter.minPromptLength": {
		label: "Mindestlänge für Sharpshooter-Nachrichten",
		description:
			"Bei Benutzernachrichten mit weniger als dieser Anzahl an Zeichen wird die Sharpshooter-Extraktion übersprungen (Standard: 16).",
	},
	"btw.inject": {
		label: "Nebenfrage an das Hauptmodell senden",
		description:
			"Zeigt nach der Antwort eine Schaltfläche, um die ursprüngliche Frage oder den formulierten Auftrag an das Hauptmodell zu senden. Nichts wird automatisch gesendet.",
	},
	"hindsight.globalScope": {
		label: "Globaler Geltungsbereich für Hindsight",
		description:
			"retain und learn die Verwendung von scope: global erlauben – Erinnerungen werden ohne Projektkennzeichnung gespeichert und in allen Projekten abgerufen. Erfordert den Geltungsbereich global oder per-project-tagged.",
	},
	"judgment.attemptTimeoutMs": {
		label: "Zeitlimit pro Versuch des Bewertungsmodells (ms)",
		description:
			"Wenn eine Ausweichoption konfiguriert ist und das Bewertungsmodell innerhalb dieser Zeit (Standard: 3000 ms) nicht antwortet, wird die Ausweichoption verwendet und die langsame Route vorübergehend übersprungen.",
	},
	"prewalk.from": {
		label: "Prewalk-Planungsmodell",
		description:
			"Modell oder Rolle (Standard: '@default'), zu dem bzw. der /prewalk restart für die Planung zurückkehrt.",
	},
	"prewalk.into": {
		label: "Prewalk-Ziel",
		description:
			"Modell oder Rolle (Standard: '@smol'), an das bzw. die Prewalk beim ersten Bearbeitungs- oder Schreibvorgang die Arbeit übergibt: /prewalk, /prewalk restart, „Prewalk aktivieren“ und --prewalk. Automatisches Prewalk verwendet ein eigenes Ziel.",
	},
	"providers.openai-codex.daybreak": {
		label: "Codex Daybreak Blue",
		description:
			"Bei geeigneten ChatGPT-Konten automatisch Zugang zum Daybreak Blue-Programm beantragen. OpenAI kann Inhalte aus Daybreak Blue-Sitzungen zur Verbesserung von Modellen verwenden. Gilt nicht für einzelne Daybreak Blue-Modelle (gpt-daybreak-blue-*), die weiterhin als Daybreak-Sitzungen laufen können.",
	},
	"task.judgeRouting": {
		label: "Modellrouting durch Judge",
		description:
			"Wenn aktiviert, wird ein kurzer Ausschnitt aus der Aufgabenbeschreibung eines Unteragenten ohne festgelegtes Modell an den nativen Judge-Dienst gesendet. Gesprächsverlauf und gemeinsamer Kontext werden nicht gesendet. Judge darf nur Chatmodell-Routen auswählen, die in der Konfiguration freigegeben wurden. Eine feste Modellauswahl hat immer Vorrang; wenn Judge nicht verfügbar ist oder keine Auswahl trifft, übernimmt Core das Routing wie gewohnt. Projekte können diese Option nicht für Sie aktivieren.",
	},
	"task.perCallModel": {
		label: "Modell pro Aufruf",
		description:
			"Legt fest, ob Aufrufe von Unteragenten ein Modell mit einer exakten Auswahlkennung provider/model-id[@upstream][:level] wählen dürfen. Die Festlegung auf @upstream ist Teil der Modellidentität und wird nur von Aggregatoren unterstützt. Akzeptiert werden nur Modelle, auf die die Konfiguration bereits verweist. Projekteinstellungen können diese Funktion deaktivieren, aber nicht aktivieren, und niemals Modelle freigeben.",
	},
	"task.perCallModelAllow": {
		label: "Zulässige Modelle pro Aufruf",
		description:
			"Exakte Auswahlkennungen: `provider/model-id`, mit `@upstream` nur für festgelegte OpenRouter-/Vercel-Routen (z. B. `openrouter/x@y`). Wenn die Liste festgelegt ist, muss das Modell des Aufrufs darin enthalten sein. Leere Liste: alle durch die Konfiguration freigegebenen Modelle. Die Projektliste kann diese Liste nur einschränken.",
	},
	"title.refreshAfterPrompts": {
		label: "Titel nach jeweils N Eingaben aktualisieren",
		description:
			"Wird anhand Ihrer Eingaben gezählt, nicht nach Zeit; 0 deaktiviert die Funktion. Nach jeweils dieser Anzahl an Eingaben prüft das Bewertungsmodell, ob der generierte Sitzungstitel noch zum Gespräch passt, und erstellt andernfalls einen neuen. Von Ihnen festgelegte Titel werden nicht ersetzt.",
	},
	"magicKeywords.chillax": {
		label: "Schlüsselwort chillax",
		description:
			"Das allein eingegebene Wort chillax reduziert die Denktiefe auf die niedrigste Stufe des Modells (bei Modellen mit nachrichtenbezogener Denktiefe auch während eines laufenden Durchgangs) und fügt eine ausgeblendete Mitteilung hinzu.",
	},
	"codexResets.autoRedeem5h": {
		label: "Gespeicherte Codex-Zurücksetzungen automatisch einlösen (5 Stunden)",
		description:
			"Gespeicherte Codex-Zurücksetzungen bei Sperren nur im 5-Stunden-Zeitfenster sowie für bald ablaufende Guthaben einlösen, deren am vollständigsten verfügbares Chat-Zeitfenster 5 Stunden beträgt. Nicht festgelegt: nachfragen und niemals ohne Nachfrage einlösen; „Ja“: ohne Nachfrage einlösen; „Nein“: niemals einlösen.",
	},
	"codexResets.autoRedeemWeekly": {
		label: "Gespeicherte Codex-Zurücksetzungen automatisch einlösen (wöchentlich)",
		description:
			"Gespeicherte Codex-Zurücksetzungen bei wöchentlichen Sperren sowie für bald ablaufende Guthaben einlösen, deren am vollständigsten verfügbares Chat-Zeitfenster eine Woche beträgt. Eine Sperre, die nur anhand einer kurzen 429-Wartezeit erkannt wird, erfordert beide Codex-Zeitfenster. Nicht festgelegt: nachfragen und niemals ohne Nachfrage einlösen; „Ja“: ohne Nachfrage einlösen; „Nein“: niemals einlösen.",
	},
	"claudeResets.autoRedeem5h": {
		label: "Gespeicherte Claude-Zurücksetzungen automatisch einlösen (5 Stunden)",
		description:
			"Claude Cedar- oder Juniper-Zurücksetzungen bei Sperren nur im 5-Stunden-Zeitfenster sowie für bald ablaufende Zuteilungen einlösen, deren am vollständigsten abgedecktes Kontingent 5 Stunden beträgt. Nicht festgelegt: nachfragen und niemals ohne Nachfrage einlösen; „Ja“: ohne Nachfrage einlösen; „Nein“: niemals einlösen.",
	},
	"claudeResets.autoRedeemWeekly": {
		label: "Gespeicherte Claude-Zurücksetzungen automatisch einlösen (wöchentlich)",
		description:
			"Claude Cedar-Zurücksetzungen bei wöchentlichen oder modellspezifischen Sperren sowie für bald ablaufende Zuteilungen einlösen, deren am vollständigsten abgedecktes Kontingent eine Woche beträgt. Nicht festgelegt: nachfragen und niemals ohne Nachfrage einlösen; „Ja“: ohne Nachfrage einlösen; „Nein“: niemals einlösen.",
	},
	"claudeResets.autoRedeemFable": {
		label: "Claude Fable-Zurücksetzungen automatisch einlösen",
		description:
			"Ursprüngliche Claude Fable-Zurücksetzungen einlösen, die das wöchentliche Fable-Kontingent und das 5-Stunden-Zeitfenster wiederherstellen. Sie werden ausschließlich durch diese Einstellung gesteuert. Nicht festgelegt: nachfragen und niemals ohne Nachfrage einlösen; „Ja“: ohne Nachfrage einlösen; „Nein“: niemals einlösen.",
	},
	"task.autoParallel": {
		label: "Automatische Parallelisierung",
		description:
			"Das native Bewertungsmodell der Rolle „judge“ fragen, welche Teile jeder neuen Eingabe auf oberster Ebene gleichzeitig ausgeführt werden können. Erfordert ein natives Bewertungsmodell und das Werkzeug task; andernfalls findet keine Bewertung statt.",
	},
	"task.steps": {
		label: "Aufeinanderfolgende Aufgabenschritte",
		description:
			"Die Aufgabe erhält geordnete `steps` statt einer einzelnen `task`: Der Unteragent erhält zunächst den ersten Schritt und jeden weiteren erst nach Abschluss des vorherigen. Bei mehr als 4 Schritten enthalten die ersten Nachrichten jeweils zwei oder mehr Schritte. Das Ergebnis des letzten Schritts ist das Aufgabenergebnis.",
	},
	"browser.webkit": {
		label: "WebKit-Browser",
		description:
			'Browser-Tabs in der eigenen WebKit-Engine von omp ohne grafische Oberfläche statt im verwalteten Chromium öffnen, sofern die Engine installiert ist (wenn noch kein Browser vorhanden ist, lädt omp sie vor Chrome for Testing nach ~/.o2/lib/abkit herunter; siehe WebKit-Browserpfad). Chromium öffnet weiterhin den sichtbaren Browser, wenn die Engine keine Ansicht bereitstellt oder Tabs nicht starten kann. Eine ausdrücklich angegebene App, Relay, Browser-CDP-URL, Tern und cmux haben Vorrang; die App "chromium" nimmt einen einzelnen Öffnungsvorgang von diesem Mechanismus aus. Zum Überschreiben PI_BROWSER_WEBKIT=0 oder PI_BROWSER_WEBKIT=1 setzen.',
	},
	"browser.webkitPath": {
		label: "WebKit-Browserpfad",
		description:
			"WebKit-Engine von omp: ihre ausführbare Hostdatei oder das ABKit-Engine-Verzeichnis (darin heißt sie ABHost, unter Windows ABHost.exe). Wenn nicht festgelegt, startet omp die installierte Engine ~/.o2/lib/abkit/ABHost (unter Windows ABHost.exe). Unterstützt ~. PI_BROWSER_WEBKIT_PATH überschreibt diesen Wert.",
	},
	"find.hitThreshold": {
		label: "Trefferschwellenwert für die Dateisuche",
	},
	"gc.autoCompress": {
		label: "Daten automatisch komprimieren",
	},
	"gc.stripAfterDays": {
		label: "Detaildaten entfernen nach (Tagen)",
	},
	"models.noJudge": {
		label: "Modellbewertung deaktivieren",
	},
	"models.noSpotlight": {
		label: "Spotlight für Modelle deaktivieren",
	},
	"session.maxCost": {
		label: "Maximale Sitzungskosten",
	},
	"session.warnCost": {
		label: "Warnschwelle für Sitzungskosten",
	},
	shellCommandPrefix: {
		label: "Präfix für Shell-Befehle",
	},
	"skills.manualSkills": {
		label: "Manuell aktivierte Fähigkeiten",
	},
	"spotlight.experiment.scoreFree": {
		label: "Bewertungsfreie Variante des Spotlight-Experiments",
	},
	"spotlight.timeoutMs": {
		label: "Zeitlimit für Spotlight (ms)",
	},
	systemPromptTemplates: {
		label: "Vorlagen für Systemprompts",
	},
	"task.agentPrewalkAuto": {
		label: "Automatische Vorabanalyse durch Aufgabenagenten",
	},
	"async.printWake": {
		label: "Bei Aufgabenergebnissen ausgeben",
		description:
			"Im Ausgabemodus (-p, --mode json) nach der letzten Eingabe weiterlaufen, solange Hintergrundaufgaben dieses Laufs aktiv sind, und mit jedem Aufgabenergebnis einen neuen Durchgang in derselben Sitzung starten; beenden, sobald keine Aufgaben oder Ergebnisse mehr ausstehen. Deaktiviert: Der Ausgabemodus endet nach seinen Eingaben und bricht laufende Aufgaben ab.",
	},
	"auth.unpausedProviders": {
		label: "Anbieter mit aufgehobener Pause",
		description:
			"Reaktiviert pausierte Anbieter: Anmeldung, Token-Aktualisierung und gespeicherte Zugangsdaten funktionieren wieder. Bei jeder Pausierung wird das Kontorisiko ausdrücklich genannt, das Sie akzeptieren. Diese Option kann nicht über Projekteinstellungen festgelegt werden.",
	},
	"bash.allowedEnvVars": {
		label: "Zulässige Bash-Umgebungsvariablen",
		description:
			"Exakte Namen der Umgebungsvariablen, die beim Abgleich mit den Freigaberegeln von bash.patterns als vorangestelltes KEY=VALUE zulässig sind (keine Platzhalter). Alle Werte werden akzeptiert. Listen Sie daher nur unbedenkliche Build-/Testvariablen auf; Variablen, die die Ausführung beeinflussen (PATH, LD_PRELOAD, BASH_ENV, *_RUNNER, *_WRAPPER), ermöglichen die Ausführung beliebiger Befehle.",
	},
	"commit.enabled": {
		label: "Selektive Commits",
		description:
			"Aktiviert die Commit-Vorbereitung von eval und /commit: Es werden nur Zeilen committet, die dieser Agent und seine Unteragenten geschrieben haben.",
	},
	"composer.predictionAlternatives": {
		label: "Alternative Vorschläge",
		description:
			"Fordert bis zu vier unterschiedliche Vorschläge statt nur eines an, beginnend mit dem wahrscheinlichsten. Der ausgegraute Text zeigt den ersten Vorschlag, der zu Ihrem Entwurf passt. Drücken Sie nach dem Einfügen eines Vorschlags erneut ⇥, um einen anderen auszuwählen. Dieselbe einzelne Anfrage liefert dafür einige zusätzliche Ausgabetokens.",
	},
	"disassembler.backend": {
		label: "Disassembler",
		description:
			"Backend für die Analyseselektoren in read und den Namensraum dsm von eval; beim direkten Lesen ausführbarer Dateien werden nur Metadaten angezeigt. Auto verwendet IDA Pro, sofern installiert, andernfalls Ghidra (wird bei der ersten Analyse heruntergeladen).",
	},
	"disassembler.idleCloseSec": {
		label: "Zeit bis zum Schließen bei Inaktivität",
		description:
			"Speichert und schließt nicht mehr referenzierte Datenbanken, die länger als die angegebene Anzahl Sekunden inaktiv sind (0 = nie). Gehaltene dsm-Handles bleiben geöffnet. Der Namensraum exec wird beim erneuten Öffnen zurückgesetzt.",
	},
	"disassembler.maxOpen": {
		label: "Maximal geöffnete Datenbanken",
		description:
			"Maximale Anzahl gleichzeitig geöffneter Datenbanken pro Projekt (Daemons omp.ida.* / omp.ghidra.* in omp ps). Beim Öffnen einer weiteren wird eine inaktive, nicht referenzierte Datenbank geschlossen. Schließen Sie gehaltene dsm-Handles, wenn Sie fertig sind.",
	},
	"display.advisorCollapsedLines": {
		label: "Zeilen in eingeklappten Beraterkarten",
		description:
			"Maximale Anzahl von Notizzeilen, die eine eingeklappte Beraterkarte unter dem Titel anzeigt (0 behält die vollständige Vorschau bei; Erweitern über den Schalter für die Werkzeugausgabe).",
	},
	"display.shellVisualization": {
		label: "Shell-Visualisierung",
		description: "Zeigt Bash-Befehle als interaktive Ausführungsvisualisierung statt als reine Shell-Befehle an.",
	},
	encourageEdits: {
		label: "Dateibearbeitung fördern",
		description:
			"Erzwingt die Verwendung des Werkzeugs edit zum Bearbeiten von Dateien und verbietet Änderungen mit sed/perl/python.",
	},
	"extensionHandlers.modeControl": {
		label: "Modussteuerung durch Erweiterungen",
		description:
			"Erlaubt Erweiterungen, über ctx.sessionModes.set() die Modi plan, vibe, goal und loop zu aktivieren und zu verlassen. Das Auslesen des Modusstatus bleibt weiterhin möglich.",
	},
	"extensionRenderers.assistantText": {
		label: "Antwortdarstellung durch Erweiterungen",
		description:
			"Erlaubt Erweiterungen, die Darstellung von Assistentenantworten zu ändern, Antworten an Ort und Stelle neu zu zeichnen und Klicks auf ihre eigenen Links zu empfangen. In der Sitzung, in Exporten und im Modellkontext bleiben die Antworten unverändert erhalten.",
	},
	"extensionRenderers.transcriptPresenters": {
		label: "Protokolldarstellung durch Erweiterungen",
		description:
			"Erlaubt Erweiterungen, Protokollblöcke wie Werkzeugaufrufe vollständig, als kompakte Einzelzeile oder gar nicht darzustellen. Sitzung, Exporte und Modellkontext bleiben unverändert.",
	},
	"find.verifyModel": {
		label: "Modell zur Suchprüfung",
		description:
			"Modellauswahl (z. B. openrouter/liquid/d1-ultra), die für die Prüfung von Textpassagen durch find vor der Rolle judge versucht wird. Die Rangfolge anhand von Dateinamen und Entwürfen bestimmt weiterhin die Rolle judge. Nicht festgelegt: Die Rolle judge übernimmt auch die Prüfung.",
	},
	"ghidra.installDir": {
		label: "Ghidra-Installationsverzeichnis",
		description:
			"Installationsverzeichnis von Ghidra 12+ (enthält Ghidra/application.properties). Wenn leer, werden $GHIDRA_INSTALL_DIR und Homebrew verwendet, andernfalls ein verwalteter Download unter ~/.omp/ghidra.",
	},
	"ghidra.python": {
		label: "Python für Ghidra",
		description:
			"Python-Interpreter, der pyghidra importieren kann. Wenn leer, wird eine verwaltete virtuelle Umgebung verwendet, die aus den mit der Installation gelieferten Wheel-Paketen erstellt wird.",
	},
	"live.apiKey": {
		label: "API-Schlüssel für den Live-Endpunkt",
		description:
			"Bearer-Schlüssel, der ausschließlich an den Live-Endpunkt gesendet wird: ein direkt angegebener Wert, der Name einer Umgebungsvariablen oder !command.",
	},
	"live.endpoint": {
		label: "Live-Endpunkt",
		description:
			"Basis-URL eines mit OpenAI Realtime WebRTC kompatiblen Servers (z. B. http://127.0.0.1:8080/v1), der für Live-Sprachkommunikation anstelle von Codex verwendet wird. Wenn leer, wird Codex verwendet.",
	},
	"mnemopi.embeddingInputType": {
		label: "Mnemopi-Embedding-Eingabetyp",
		description:
			"Sendet input_type (query für den Abruf, passage für gespeicherte Erinnerungen) in Embedding-API-Anfragen. Asymmetrische Embedding-Modelle von NVIDIA NIM benötigen diese Angabe.",
	},
	"mnemopi.embeddingQueryPrefix": {
		label: "Mnemopi-Embedding-Abfragepräfix",
		description:
			"Text, der Abrufabfragen vor der Embedding-Erstellung vorangestellt wird, für auf Anweisungen abgestimmte Embedding-Modelle (Qwen3-Embedding, E5). Gespeicherte Erinnerungen werden unverändert eingebettet.",
	},
	"mnemopi.recallRelevance": {
		label: "Mnemopi-Abrufrelevanz",
		description:
			"Lässt das Modell der Rolle judge vor dem Einfügen prüfen, ob jede automatisch abgerufene Erinnerung für die Aufgabe relevant ist.",
	},
	"out.enabled": {
		label: "Out",
		description:
			"Erlaubt dem Agenten, während einer Aufgabe durch Schreiben nach out:// zu antworten. Dies wird als Antwort angezeigt, ohne den Durchgang zu beenden. Nicht festgelegt: in der interaktiven TUI aktiviert, in print, RPC und ACP deaktiviert.",
	},
	"ovnfs.path": {
		label: "ovnfs-Programmdatei",
		description:
			"Ausführbare Datei für ovnfs; wenn nicht festgelegt, wird `ovnfs` in PATH gesucht. Wenn gefunden, werden ovnfs-Checkouts (Copy-on-Write-Ansichten eines Verzeichnisses, die unabhängig von der Größe in etwa einer Sekunde bereitstehen) für alle separaten Kopien verwendet: Die Systemanweisung weist den Agenten an, einen Checkout statt eines git worktree oder einer Kopie zu öffnen. Isolierte Unteragenten laufen dann, sofern erlaubt und bei `isolation.backend` auf auto, in einem Checkout statt in einem vollständigen Klon.",
	},
	"providers.openaiResponsesWebsockets": {
		label: "WebSockets für OpenAI Responses",
		description:
			"Aktiviert die optionale Nutzung für standardmäßige Responses-Modelle, die laut Katalog unterstützt werden. false am Modell oder in der Anfrage deaktiviert diese Funktion.",
	},
	"providers.webKeyless": {
		label: "Webdienste ohne Schlüssel",
		description:
			"Erlaubt Websuche und das Lesen von URLs über Drittanbieterdienste ohne Ihre Zugangsdaten: Parallel, Exa, Firecrawl, Keenable und Perplexity ohne Schlüssel, den Jina-Lesedienst sowie Scraping-Suchmaschinen (Startpage, DuckDuckGo, Ecosia, Google, Mojeek, Hacker News). Deaktiviert: Es werden nur die von Ihnen konfigurierten Dienste verwendet.",
	},
	"retry.rateLimitWalksChain": {
		label: "Ausweichkette bei Ratenbegrenzung durchlaufen",
		description:
			"Hält bei einer Ratenbegrenzung das Durchlaufen von retry.fallbackChains nicht zurück, wenn die Denkinhalte eines Durchgangs vom betroffenen Modell signiert wurden. Deaktiviert (Standard): Der Durchgang versucht das ratenbegrenzte Modell weiterhin bis zum Erreichen von retry.maxRetries erneut, bevor die Ausweichkette verwendet wird.",
	},
	"session.worktreeScope": {
		label: "Worktree-Umfang beim Fortsetzen",
		description:
			"Legt fest, ob das aktuelle Verzeichnis in der Auswahl zum Fortsetzen auch Sitzungen aus anderen Worktrees des Repositorys umfasst.",
	},
	"spotlight.experiment.enabled": {
		label: "Spotlight-Experiment",
		description:
			"Bereitet Werkzeugausgaben auf und sortiert find-Ergebnisse mit Stencil Spotlight nach Relevanz. Jedes aufbereitete Ergebnis wird dabei in der Sitzung protokolliert.",
	},
	"task.workerThreads": {
		label: "Arbeitsthreads für Unteragenten",
		description:
			"Maximale Anzahl von Arbeitsthreads für Unteragenten. Bis zu 8 gleichzeitige Unteragenten laufen im Hauptthread. Ab 9 kommt ein Arbeitsthread hinzu, bei jeder Verdopplung der Anzahl ein weiterer (18, 36, 72). Ein Arbeitsthread wird nach einer Minute beendet, wenn darin keine Unteragenten mehr aktiv sind. 0 hält alle Unteragenten im Hauptthread.",
	},
	"todo.midRunNudges": {
		label: "Aufgabenerinnerungen während der Ausführung",
		description:
			"Setzt Aufgabenerinnerungen voraus. Legt fest, wie oft der Agent bei längeren Durchgängen an die Aktualisierung der Aufgabenliste erinnert wird.",
	},
	"tools.restrictedFolders": {
		label: "Geschützte Ordner",
		description:
			'Ordner, für die sämtliche Lese-, Schreib-, Bearbeitungs-, Such- und Befehlsoperationen eine ausdrückliche Freigabe benötigen, unabhängig vom Freigabemodus oder von gespeicherten Berechtigungen. Der Ordner und sein gesamter Inhalt sind geschützt. Befehle werden anhand des Ordners geprüft, in dem sie ausgeführt werden. Eine JSON-Liste von Pfaden, z. B. ["~/secrets"].',
	},
	"tools.xdevNotices": {
		label: "Einbindungshinweise für xd://",
		description:
			"Zeigt Hinweise wie `xd://: mounted …` an, wenn MCP-Werkzeuge oder Erweiterungen eingebunden oder entfernt werden. Das Modell erfährt bei der nächsten Eingabeaufforderung weiterhin von der Änderung.",
	},
	"tools.commandNotices": {
		label: "Hinweise zur Einbindung von Werkzeugbefehlen",
		description:
			"Zeigt Hinweise an, wenn MCP-Werkzeuge oder Erweiterungen als Befehle eingebunden oder entfernt werden. Das Modell erfährt bei der nächsten Eingabeaufforderung weiterhin von der Änderung.",
	},
	"tui.colorfulMarkdown": {
		label: "Farbiges Markdown",
		description:
			"Färbt Überschriften je nach Ebene, fett und kursiv gesetzten Text, Inline-Code und Tabellenüberschriften mit der ANSI-Palette des Designs ein. Deaktiviert: eine einzige Überschriftenfarbe und einfache Fett-/Kursivdarstellung.",
	},
	"tui.completeScrollback": {
		label: "Vollständiger Scrollverlauf",
		description:
			"Übernimmt Protokollzeilen, die durch ein wachsendes HUD oder Dialogfeld vom Bildschirm verdrängt werden, direkt in den Scrollverlauf. Beim Verkleinern bleiben Leerzeilen zwischen Protokoll und Eingabefeld, bis neue Ausgaben sie füllen.",
	},
	"tui.maxFps": {
		label: "Maximale Bilder pro Sekunde",
		description:
			"Obergrenze für die Neuzeichnungsrate der TUI, einschließlich gestreamten Textes. Tastatureingaben werden weiterhin mit 30 Bildern pro Sekunde verarbeitet, damit der Bereich, in dem Sie tippen, schnell reagiert.",
	},
	"tui.motion": {
		label: "Animationen",
		description:
			"Ein gemeinsamer Schalter für Ladeanimationen, Schimmereffekte sowie dekoratives Blinken und Überblenden. Gestreamter Text ist nicht betroffen (siehe „Maximale Bilder pro Sekunde“). Ein von Ihnen festgelegtes Intervall für Ladeanimationen hat weiterhin Vorrang.",
	},
	"tui.renderEmbeds": {
		label: "Eingebettete Bilder und Seiten anzeigen",
		description:
			"Fordert den Agenten auf, Bilder mit <img> und Webseiten mit <iframe> anzuzeigen. Diese Inhalte werden geladen, auch von entfernten Adressen, und direkt in grafikfähigen Terminals dargestellt.",
	},
	"tui.spinnerInterval": {
		label: "Intervall für Ladeanimationen (ms)",
		description:
			"Millisekunden zwischen den Einzelbildern aller Ladeanimationen, auch im Terminaltitel. 0 zeigt ein statisches Zeichen an. Nicht festgelegt: richtet sich nach der Einstellung „Animationen“.",
	},
	"update.auto": {
		label: "Automatische Updates",
		description:
			"Installiert beim Start omp-Updates im Hintergrund. Beim nächsten Start wird die neue Version ausgeführt.",
	},
	"gc.strip": {
		label: "Detaildaten entfernen",
	},
	"launch.persist": {
		label: "Startzustand dauerhaft speichern",
	},
	"models.offline": {
		label: "Offline-Modus für Modelle",
	},
	"spotlight.experiment.holdout": {
		label: "Kontrollgruppe des Spotlight-Experiments",
	},
	"spotlight.experiment.tools": {
		label: "Werkzeuge des Spotlight-Experiments",
	},
	"spotlight.model": {
		label: "Spotlight-Modell",
	},
	"spotlight.thinking": {
		label: "Spotlight-Denktiefe",
	},
	"spotlight.url": {
		label: "Spotlight-URL",
	},
	"mcp.builtinTransforms": {
		label: "Integrierte MCP-Ersetzungen",
		description:
			"Überspringt MCP-Server, die durch integrierte Werkzeuge von omp ersetzt werden (node_repl von Codex, wenn eval JavaScript ausführt).",
	},
	"mcp.evalNamespaces": {
		label: "MCP-Namensräume in eval",
		description:
			"Stellt jeden MCP-Server als globales Objekt in eval bereit (github.create_issue(...)) statt als Werkzeug auf oberster Ebene oder als Werkzeugbefehl.",
	},
	"providers.cacheWarmingStrategy": {
		label: "Strategie zur Cache-Warmhaltung",
		description:
			"Legt fest, wie ein langer Werkzeugaufruf fortgeführt wird, wenn sich das Verlängern der Cache-Gültigkeit nicht mehr lohnt: den Verlauf vor Ablauf des Caches komprimieren oder den Cache ablaufen lassen.",
	},
	"providers.cacheWarmingCompactPercent": {
		label: "Kontextfensteranteil für Komprimierung bei Verlängerung",
		description:
			"Anteil des Kontextfensters, ab dem ein langer Werkzeugaufruf durch Komprimierung verlängert werden kann. Es gilt der niedrigere Schwellenwert aus diesem Anteil und dem Tokenlimit.",
	},
	"providers.cacheWarmingCompactTokens": {
		label: "Tokenanzahl für Komprimierung bei Verlängerung",
		description:
			"Anzahl der Eingabetokens, ab der ein langer Werkzeugaufruf durch Komprimierung verlängert werden kann. Es gilt der niedrigere Schwellenwert aus dieser Anzahl und dem Kontextfensteranteil.",
	},
	"task.crossInstance": {
		label: "Instanzübergreifende Agentennachrichten",
		description:
			"Erlaubt anderen omp-Instanzen im selben Verzeichnis, Agentenausgaben zu lesen und Nachrichten zu senden, die Agenten aufwecken können.",
	},
	"auth.encrypt": {
		label: "Zugangsdaten verschlüsseln",
	},
	"git.childRepoDiscovery": {
		label: "Untergeordnete Repositorys erkennen",
		description:
			"Außerhalb eines Repositorys werden die direkten Unterverzeichnisse durchsucht. Wird genau ein untergeordnetes ausgechecktes Repository gefunden, wird es für die Statuszeile, Git-/PR-Abfragen und den Befehlskontext verwendet.",
	},
	"tui.screen": {
		label: "Bildschirm",
		description:
			"Darstellung der Sitzung in normalen Terminals (Tern übernimmt die Darstellung selbst): Im Inline-Modus bleibt der Gesprächsverlauf im Scrollpuffer des Terminals erhalten. Der Vollbildmodus verwendet den alternativen Bildschirm, fixiert das Eingabefeld am unteren Rand und lässt den Verlauf innerhalb von omp scrollen (PgUp/PgDn, Ctrl+Home/Ctrl+End, Mausrad). Beim Beenden wird der Verlauf im Terminal ausgegeben, sofern die Option zur Verlaufsausgabe beim Beenden des Vollbildmodus nicht deaktiviert ist. Zum Auswählen von Text ziehen; ein Doppelklick wählt ein Wort, ein Dreifachklick eine Zeile aus. ⇧+Ziehen (Option+Ziehen in iTerm2) umgeht die Auswahlfunktion von omp.",
	},
	"tui.copyOnSelect": {
		label: "Bei Auswahl im Vollbildmodus kopieren",
		description:
			"Kopiert im Vollbildmodus den ausgewählten Text beim Loslassen der Maustaste (standardmäßig aktiviert).",
	},
	"tui.wheelLines": {
		label: "Scrollzeilen im Vollbildmodus",
		description:
			"Anzahl der Zeilen, die im Vollbildmodus pro Mausradereignis gescrollt werden; bei 0 richtet sich die Anzahl nach der Scrollgeschwindigkeit.",
	},
	"tui.fullscreenMouse": {
		label: "Maus im Vollbildmodus",
		description:
			"Verwendet die Maus zum Auswählen im Gesprächsverlauf, zum Bedienen der Bildlaufleiste und zum Scrollen mit dem Mausrad. Bei deaktivierter Option übernimmt das Terminal die Textauswahl; verwenden Sie dann die Tastatur zum Scrollen.",
	},
	"tui.exitTranscript": {
		label: "Verlauf beim Beenden des Vollbildmodus ausgeben",
		description:
			"Gibt den Gesprächsverlauf beim Beenden auf dem normalen Bildschirm aus. Bei deaktivierter Option wird der ursprüngliche Bildschirm wiederhergestellt, ohne den Verlauf hinzuzufügen.",
	},
	"tui.scrollbar": {
		label: "Bildlaufleiste im Vollbildmodus",
		description:
			"Zeigt im Vollbildmodus eine Bildlaufleiste an, wenn der Inhalt den sichtbaren Bereich überschreitet (standardmäßig aktiviert).",
	},
	"tui.showLinkUrl": {
		label: "Link-URL",
		description:
			"Zeigt die Ziel-URL in Klammern hinter Markdown-Links mit Beschriftung an. Bei deaktivierter Option wird die URL nur dort ausgeblendet, wo die Hyperlink-Unterstützung des Terminals das Anklicken der Beschriftung ermöglicht.",
	},
	"display.toolActivity": {
		label: "Werkzeugaktivität",
		description:
			"Darstellung der vom Modell gestarteten Werkzeugaufrufe im Gesprächsverlauf (im kompakten Modus erscheint pro Aufruf eine Statuszeile; über den Schalter für die Werkzeugausgabe lässt sich die vollständige Karte öffnen).",
	},
	"startup.modelScopeNotice": {
		label: "Hinweis zur Modellauswahl",
		description:
			"Listet beim Start die Modelle auf, zwischen denen Ctrl+P wechselt, wenn --models oder enabledModels die Auswahl einschränkt. Im stillen Startmodus bleibt dieser Hinweis weiterhin ausgeblendet.",
	},
	"tier.devin": {
		label: "Dienststufe — Devin",
		description:
			"Dienststufe für die Verarbeitung von Devin-Anfragen. `priority` verwendet, sofern verfügbar, die schnelle Route des Modells (Protokoll-IDs mit dem Suffix `-fast`, `-priority` oder `-lightning`); entspricht dem Befehl `/fast` bei Devin-Modellen.",
	},
	"speech.cloud": {
		label: "Vorlesen über Cloud-Dienste",
		description:
			"Liest mit den in modelRoles.speech und als Ausweichmodelle konfigurierten Cloud-Sprachmodellen (openai-speech/xai-tts) vor und sendet jeden vorzulesenden Abschnitt an den jeweiligen Endpunkt. Bei deaktivierter Option wird weiterhin das lokale Phonon verwendet.",
	},
	"codexResets.expirySalvage": {
		label: "Bald ablaufende Codex-Zurücksetzungen nutzen",
		description:
			"Verwendet gespeicherte Codex-Zurücksetzungen, die bald ablaufen, auch wenn das Kontingent noch in keinem Chat-Zeitfenster ausgeschöpft ist (eine vollständige Zurücksetzung verwirft das verbleibende Wochenkontingent und startet die Zeitfenster neu). Bei deaktivierter Option stellt die automatische Nutzung von Zurücksetzungen nur Konten wieder her, die wegen ausgeschöpfter Kontingente gesperrt sind; bald ablaufende Zurücksetzungen verfallen dann auch in den letzten 5 Minuten ungenutzt.",
	},
	"compaction.handoffTimeoutSeconds": {
		label: "Zeitlimit für die Erstellung des Übergabedokuments",
		description:
			"Maximale Anzahl von Sekunden für die Erstellung des Übergabedokuments, bevor ein Fehler gemeldet und zur nächsten Methode der automatischen Kontextkomprimierung gewechselt wird; 0 deaktiviert das Zeitlimit.",
	},
	"compaction.summaryMaxTokens": {
		label: "Maximale Tokenanzahl der Zusammenfassung zur Kontextkomprimierung",
	},
	"find.timeoutMs": {
		label: "Zeitlimit für die Suche",
		description:
			"Zeitlimit für die tatsächliche Laufzeit eines Aufrufs des Werkzeugs find in Millisekunden (1000 bis 600000). Erhöhen Sie das Limit bei langsamer oder sequenzieller Auswertung; nach Ablauf gibt find die bis dahin verifizierten Ergebnisse zurück.",
	},
	"images.questionRouting": {
		label: "Modellauswahl für Bildfragen",
		description:
			"Modell, das ?q=-Fragen zu Bildern im Werkzeug read beantwortet. Die automatische Auswahl versucht nacheinander die Bildverarbeitungsrolle, die Standardrolle, das aktive Modell und anschließend jedes verfügbare bildfähige Modell, gegebenenfalls auch von einem anderen Anbieter. Die Option „Nur aktives Modell“ verwendet ausschließlich das aktuelle Modell und meldet einen Fehler, wenn dieses keine Bilder lesen kann.",
	},
	"gitlab.enabled": {
		label: "GitLab CLI",
		description:
			"Aktiviert das Werkzeug gitlab (aktionsbasierte Steuerung von Abläufen für Projekte, Dateien, Issues, Merge Requests, Diskussionen, Suche, Checkout, Push und CI-Pipelines).",
	},
	"wait.idleTimeout": {
		label: "Wartezeit ohne Aktualisierungen",
		description:
			"Zeitraum, in dem `wait` ohne neue Meldungen auf die eigenen Hintergrundaufgaben und -dienste des Agenten wartet, bevor eine Statusaufnahme mit weiterhin laufenden Vorgängen zurückgegeben wird. Gestaffelt: zunächst 5 Sekunden, dann 4 Minuten bei aufeinanderfolgenden Wartevorgängen. Feste Dauer: verwendet jedes Mal denselben Zeitraum. Unbegrenzt: endet nur, wenn eine Aufgabe oder ein Dienst abgeschlossen wird, eine Nachricht oder eine neue Anweisung eintrifft oder der Vorgang unterbrochen wird. Beim Warten auf Antworten wird weiterhin die gestaffelte Wartezeit verwendet.",
	},
	"tui.titlePrefix": {
		label: "Präfix für den Terminaltitel",
		description:
			"Text vor dem Terminaltitel von omp, etwa ein Emoji pro Profil: „🔵 π > project“. Leer lassen, um kein Präfix anzuzeigen. Von Erweiterungen gesetzte Titel bleiben unverändert.",
	},
	"input.confirmExit": {
		label: "Beenden bestätigen",
		description:
			"Legt fest, was Strg+D im leeren Editor bewirkt: sofort beenden, innerhalb kurzer Zeit erneut drücken oder nachfragen.",
	},
	"input.confirmClear": {
		label: "Leeren der Eingabe bestätigen",
		description:
			"Legt fest, was Strg+C bei nicht leerer Eingabe bewirkt: sofort leeren, innerhalb kurzer Zeit erneut drücken oder nachfragen.",
	},
	"input.confirmInterrupt": {
		label: "Abbruch eines Durchlaufs bestätigen",
		description:
			"Esc fragt während eines laufenden Durchlaufs des Hauptagenten nach, bevor er abgebrochen wird. Die Stopp-Schaltfläche stoppt weiterhin sofort.",
	},
	"prewalk.escalateTimeoutMs": {
		label: "Wartezeit auf das Bewertungsmodell im Escalate-Modus",
		description:
			"Wie viele Millisekunden der Escalate-Modus von Auto Prewalk vor der Einrichtung auf das Bewertungsmodell wartet (Standard: 1000). Kommt die Antwort später, bleibt die Aufgabe beim aktiven Modell. Erhöhen, wenn das Bewertungsmodell regelmäßig länger als eine Sekunde braucht.",
	},
	thinkingProgressUpdates: {
		label: "Fortschrittsmeldungen statt Denkzusammenfassungen",
		description:
			"Zeigt kurze Fortschrittsmeldungen an, die das Modell zwischen Werkzeugaufrufen schreibt, statt seine Überlegungen zusammenzufassen (Claude Fable 5, Mythos 5.1+, Opus 5.5, Sonnet 5.5).",
	},
	"providers.anthropic.cacheKeepalive": {
		label: "Anthropic-Cache verlängern",
		description:
			"Verlängert in einer Sitzung mit Claude-Abonnement bei aktiver Nutzung alle 30 Sekunden den ursprünglich eine Stunde gültigen Prompt-Cache (Anthropic-Beta `cache-keepalive-2026-09-03`, sofern für das Konto verfügbar). Bei aktiver Verlängerung läuft der Cache etwa 5 Minuten nach der letzten Verlängerung statt eine Stunde nach der letzten Anfrage ab.",
	},
	"live.sleepPrevention": {
		label: "Ruhezustand während Live-Anrufen verhindern",
		description:
			"Hält den Rechner während des gesamten verbundenen Live-Anrufs wach, auch beim Zuhören und zwischen Durchläufen. Manuelles Sperren bleibt möglich.",
	},
	"tools.approvalKeys": {
		label: "Tasten für Genehmigungen",
		description:
			"Tasten zum Beantworten einer Genehmigungsanfrage. Im strengen Modus wird Enter ignoriert und die Pfeiltasten bleiben beim Editor. Ein versehentliches Enter genehmigt oder verweigert also keinen Aufruf und sendet keinen unfertigen Entwurf. Per Klick oder Strg+Enter genehmigen, mit Esc verweigern.",
	},
	"launch.ownerNotifications": {
		label: "Benachrichtigungen an die für den Dienst zuständige Sitzung",
		description:
			"Diese Sitzung über Dienste informieren, die sie startet oder übernimmt. Ist die Option aus, bleiben Status und Protokolle in proc:// verfügbar; Dienste mit einem ausdrücklich angegebenen notify-Muster senden weiterhin Benachrichtigungen.",
	},
	"lsp.projectConfig": {
		label: "LSP-Konfiguration aus dem Projekt",
		description:
			"Lädt Sprachserverdefinitionen aus dem Projekt (lsp.json/.lsp.* im Arbeitsordner, lsp.* in .omp/, .claude/ und weiteren Projektkonfigurationsordnern sowie projektbezogene Plugins). Aus: Nur die Benutzerkonfiguration gilt. Nicht über Projekteinstellungen änderbar.",
	},
	"lsp.localBinaries": {
		label: "Ausführbare LSP-Dateien aus dem Projekt",
		description:
			"Bevorzugt ausführbare Sprachserverdateien aus Projektordnern (node_modules/.bin, .venv/bin, venv/bin, vendor/bundle/bin, bin usw.) gegenüber PATH. Aus: Suche nur in PATH. Nicht über Projekteinstellungen änderbar.",
	},
	"lsp.workspaceDiagnostics": {
		label: "Arbeitsbereichsdiagnose",
		description:
			'Erlaubt der LSP-Diagnose mit Dateiname "*", Prüfprogramme des Projekts (cargo check, npx tsc --noEmit, go build, pyright) auszuführen. Diese führen vom Projekt kontrollierten Code aus und nutzen dessen Konfiguration. Nicht über Projekteinstellungen änderbar.',
	},
	"eval.envPassthrough.names": { label: "Namen der an Python weitergegebenen Umgebungsvariablen" },
	"eval.envPassthrough.prefixes": { label: "Namenspräfixe der an Python weitergegebenen Umgebungsvariablen" },
	"task.peerMessaging": {
		label: "Nachrichten zwischen Subagenten",
		description:
			"Erlaubt Subagenten, einander und dem Hauptagenten Nachrichten zu senden. Ist die Option deaktiviert, erhalten Subagenten keine Liste anderer Agenten und können nur über ihr Endergebnis berichten.",
	},
	"task.maxEffortByModel": { label: "Maximale Denktiefe für Subagenten je Modell" },
	"mcp.allowedServers": {
		label: "Zugelassene MCP-Server",
		description:
			"Nur konfigurierte MCP-Server laden, deren Namen in der Liste stehen. Eine leere Liste filtert nicht nach Namen.",
	},
	"mcp.acpServers": { label: "Lokal konfigurierte MCP-Server für ACP" },
	"usage.refreshInterval": {
		label: "Aktualisierungsintervall der Nutzung",
		description:
			"Wie oft omp die Nutzung beim Anbieter abfragt, um Kontingente in der Statuszeile anzuzeigen und Konten zu bewerten. Bei deaktivierter Option gibt es keine regelmäßigen Hintergrundabfragen; Nutzungsdaten stammen aus Antwort-Headern, /usage und Zurücksetzungen. Der Authentifizierungsbroker fragt nach seinem eigenen Zeitplan ab.",
	},
	"display.stepSummaries": {
		label: "Zusammenfassungen einzelner Schritte",
		description:
			"Beschriftet jeden Werkzeugschritt oberhalb der Nutzungszeile in verständlichem Englisch. Leseschritte, die ohne eigene Zeile in einer Lesegruppe zusammengefasst werden, erhalten keine Beschriftung. Jede Beschriftung sendet eine kleine Anfrage an das Modell der Rolle tiny; dieses kann von einem anderen Anbieter stammen, sofern models.offline nicht aktiviert ist. Die Anfrage enthält den Text des Schritts, Werkzeugaufrufe und Ergebnisse, aber weder Ihre Anfrage noch die Überlegungen des Modells.",
	},
	"input.continueShortcuts": {
		label: "Tastenkürzel zum Fortsetzen",
		description:
			"Wenn Sie genau einen der hier ausgewählten Einträge senden, setzt der Agent ohne Nachricht fort und unterbricht dabei einen laufenden Durchlauf. Nicht ausgewählte Einträge werden als normale Nachrichten gesendet.",
	},
	"composer.predictionTimeoutMs": {
		label: "Zeitlimit für Vorhersagen",
		description:
			"Wartezeit auf ein Vorhersageergebnis; nach Ablauf eintreffende Ergebnisse werden nicht mehr angezeigt. Erhöhen Sie diesen Wert, wenn Vorhersagen wegen eines langsamen Anbieters häufig das Zeitlimit überschreiten.",
	},
	relocateForeignReasoning: {
		label: "Überlegungen anderer Modelle beim Wechsel zu Claude behalten",
		description:
			"Behält nach einem Wechsel zu Claude Codeblöcke und technische Notizen aus den Überlegungen anderer Modelle in deren Werkzeugergebnissen, statt diese Überlegungen zu verwerfen.",
	},
	"compaction.idleMethodOrder": {
		label: "Reihenfolge der Komprimierungsmethoden im Leerlauf",
		description:
			"Prioritätsreihenfolge der Ausweichmethoden zur Kontextkomprimierung im Leerlauf. Methoden, die das Präfix nicht erhalten (spotlight, shake, smolscan, snapcompact), werden bis zur Fortsetzung der Sitzung aufgeschoben, wenn das Präfix nicht mehr im Cache liegt. Methoden, die das zwischengespeicherte Präfix erhalten (remote, handoff, soft), laufen nach Ablauf des Leerlauftimers.",
	},
	"compaction.spotlightTargetTokens": {
		label: "Zielbudget für Spotlight-Token",
		description:
			"Zielbudget an Token für die abfragebezogene Kontextkomprimierung und schrittweise Kürzung mit Spotlight.",
	},
	"autolearn.maxTurns": { label: "Maximale Anzahl an Durchläufen für Auto-Learn" },
	"hindsight.conversationTags": { label: "Hindsight-Gesprächsschlagwörter" },
	"task.pendingJobs": {
		label: "Ausstehende Hintergrundaufträge von Subagenten",
		description: "Verhalten, wenn ein Subagent endet, während von ihm gestartete Hintergrundaufträge noch laufen.",
	},
	"task.maxIdleAgents": {
		label: "Maximale Anzahl inaktiver Agenten",
		description:
			"Anzahl abgeschlossener Subagenten, die gleichzeitig im Speicher aktiv bleiben. Wird die Grenze überschritten, werden die am längsten inaktiven Agenten sofort auf Datenträger ausgelagert, auch vor Ablauf der Aufbewahrungszeit. Bei einer Nachricht oder Fortsetzung werden sie automatisch wiederhergestellt. 0 hebt die Begrenzung auf.",
	},
	"task.agentCacheRetentionOverrides": { label: "Abweichende Cache-Aufbewahrungszeiten je Agent" },
	"task.agentMcp": { label: "MCP-Server je Agent" },
	enabledExtensions: { label: "Aktivierte Erweiterungen" },
	"exa.searchMode": {
		label: "Exa-Suchmodus",
		description: "Wie Exa bei Verwendung eines API-Schlüssels sucht.",
	},
	"browser.relayBrowser": {
		label: "Browser für Browser Relay",
		description:
			"Browser, in dem `omp browser-relay install` die Erweiterung registriert und den `omp browser-relay chill` neu startet. Die automatische Auswahl verwendet Google Chrome, falls installiert, sonst den ersten gefundenen unterstützten Browser. Ist ein ausdrücklich gewählter Browser nicht installiert, wird ein Fehler gemeldet, statt auf einen anderen Browser auszuweichen.",
	},
	"dev.perfSampling": {
		label: "CPU-Stichproben im Hintergrund",
		description:
			"Erfasst während der Agentenausführung in zufälligen Abständen 5–20 Sekunden lange CPU-Profile aller Threads. Ein Hintergrundprozess fasst CPU-Hotspots und Blockierungen der Ereignisschleife in perf/perf.db im Agentenverzeichnis zusammen.",
	},
};
