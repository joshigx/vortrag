# APS · ERP · MES – interaktive Demo

Lern-Demo zum Vortrag **„APS und MES: Ergänzungen des ERP-Systems in Planung und Fertigung“**.
Die Zuhörer verfolgen einen Kundenauftrag durch drei Systeme der fiktiven _Radwerk Nord GmbH_ und sehen dabei live
an der Automatisierungspyramide (ISA-95), welche Daten zwischen den Ebenen fließen.

Inhaltliche Grundlage: Wannenwetsch (2021), _Integrierte Materialwirtschaft, Logistik, Beschaffung und Produktion_,
Kap. 15.2 (APS) und 15.3 (MES). Alle Firmen, Personen und Zahlen sind erfunden.

## Starten

```sh
npm install
npm run dev -- --open        # Entwicklungsserver, z. B. http://localhost:5173
npm run dev -- --host        # zusätzlich im WLAN erreichbar (Handys der Zuhörer)
```

## Bauen & online stellen

Die App läuft vollständig im Browser (kein Server nötig). `npm run build` erzeugt eine statische Seite im Ordner
`build/`, die man auf jeden Webspace legen kann.

- **Netlify / Vercel / Cloudflare Pages:** Repository verbinden, Build-Befehl `npm run build`, Ausgabeordner `build`.
- **GitHub Pages:** Die Seite liegt dort unter `https://<user>.github.io/<repo>/`, deshalb mit Basis-Pfad bauen:
  ```sh
  BASE_PATH=/<repo> npm run build
  ```
  und den Inhalt von `build/` veröffentlichen (z. B. per GitHub Action `actions/upload-pages-artifact`, Pfad `build`).
- **Lokal testen:** `npm run preview`

## Ablauf im Vortrag (geführte Tour, 12 Schritte)

| Schritt | System | Was passiert | Theorie |
| --- | --- | --- | --- |
| 1 | Start | Szenario, drei Systeme, Pyramide | Einordnung ERP/APS/MES |
| 2 | ERP | Kundenauftrag 60× E-Bike, lokale Verfügbarkeitsprüfung | ERP sieht nur das eigene Werk |
| 3 | ERP | MRP-Lauf in 4 Stufen → Überlast bis 154 %, Akku-Fehlteil für den neuen Auftrag | Sukzessivplanung, unbegrenzte Kapazität, keine Rückkopplung |
| 4 | APS | Global ATP: 30 Kassel + 10 Leipzig + 20 Eigenfertigung, Akku-Zusage direkt vom Lieferanten | unternehmensübergreifende Planung, ATP/CTP |
| 5 | APS | PP/DS-Optimierung (Branch & Bound), Rüstzeit 335 → 155 min | optimierende Planung, begrenzte Kapazität, Alert-Monitor |
| 6 | APS → ERP | Planaufträge zurück ins ERP | Kopplung über Schnittstelle (SAP APO: CIF) |
| 7 | ERP → MES | Fertigungsaufträge für Montag freigeben | Ebene 4 → Ebene 3 (ISA-95 / B2MML) |
| 8 | MES | Schicht läuft, Soll/Ist/Prognose, OEE, Rückmeldungen | Feinsteuerung, BDE/MDE |
| 9 | Halle | Störung an der Lackieranlage auslösen | Ebenen 0–2: Sensor, SPS, SCADA |
| 10 | MES | Prognose + Entscheidung: Überstunden oder Verschieben | Reaktion auf Störgrößen, Soll-Ist-Abgleich |
| 11 | MES → ERP → APS | Schichtende, Ist-Daten zurück, APS plant neu | geschlossener Regelkreis |
| 12 | Fazit | Kennzahlen, Schnittstellen-Übersicht | Plandaten ↓, Ist-Daten ↑ |

Im **Datenfluss-Monitor** (rechts) kann jede Nachricht angeklickt werden, um Beispiel-Nutzdaten zu sehen
(EDI, CIF, B2MML `ProductionSchedule` / `ProductionPerformance`, OPC UA).

Tipps:

- Tempo der Schicht oben im MES/Halle einstellen (1× … 15×).
- Eine Störung an der **Montage** oder am **Schweißroboter** hat keine Auswirkung auf das Schichtende (Puffer,
  kein Engpass) – schöner Kontrast zur Lackieranlage.
- „Reset“ oben rechts setzt alles zurück, die Abläufe sind deterministisch.

## Technik

SvelteKit 3 · Svelte 5 (Runes) · TypeScript · `@sveltejs/adapter-static`

```
src/lib/sim/data.ts          Stammdaten (Aufträge, Farben/Rüstzeiten, Netzwerk, Stückliste)
src/lib/sim/planning.ts      ERP-Sukzessivplanung, APS-Optimierung (Branch & Bound), Materialbedarf
src/lib/sim/mes.ts           minutengenaue Liniensimulation, Prognose, OEE
src/lib/sim/demo.svelte.ts   zentraler Zustand + Datenfluss-Nachrichten
src/lib/sim/payloads.ts      Beispiel-Nutzdaten (EDI, CIF, B2MML, OPC UA)
src/lib/sim/tour.ts          Schritte der geführten Tour
src/lib/views/*              Ansichten Start / ERP / APS / MES / Halle / Fazit
src/lib/components/*         Pyramide, Datenfluss-Monitor, Planungstafel, Leitstand-Gantt, …
```
