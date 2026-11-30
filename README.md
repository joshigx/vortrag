# APS · ERP · MES – interaktive Demo

Lern-Demo zum Vortrag **„APS und MES: Ergänzungen des ERP-Systems in Planung und Fertigung“**.
Die Zuhörer verfolgen einen Kundenauftrag durch drei Systeme der fiktiven _Radwerk Nord GmbH_ und sehen dabei live
an der Automatisierungspyramide (ISA-95), welche Daten zwischen den Ebenen fließen.

Inhaltliche Grundlage: Wannenwetsch (2021), _Integrierte Materialwirtschaft, Logistik, Beschaffung und Produktion_,
Kap. 15.2 (APS), 15.3 (MES) und 15.5 (Fallbeispiel: Ablauf im APS). Alle Firmen, Personen und Zahlen sind erfunden.

## Starten

```sh
npm install
npm run dev -- --open        # Entwicklungsserver, z. B. http://localhost:5173
npm run dev -- --host        # zusätzlich im WLAN erreichbar (Handys der Zuhörer)
```

## Online: GitHub Pages

Die App ist eine rein statische Seite, ein Server oder Docker ist nicht nötig. Die GitHub Action
`.github/workflows/pages.yml` baut bei jedem Push und veröffentlicht den **Standard-Branch** automatisch unter

**https://joshigx.github.io/vortrag/**

Andere Branches und Pull Requests werden nur gebaut und geprüft, nicht veröffentlicht.

Einmalig einrichten: Repository → *Settings* → *Pages* → *Build and deployment* → Source: **GitHub Actions**.

## Lokal vorführen (ohne Internet)

```sh
npm run build
npm run preview -- --host      # im WLAN erreichbar, z. B. http://<IP-des-Laptops>:4173
```

`build/index.html` per Doppelklick zu öffnen funktioniert nicht – der Browser blockiert dann die Skripte.
Es reicht aber jeder einfache Webserver, z. B. `python3 -m http.server -d build 8080`.

## Ablauf im Vortrag (geführte Tour, 8 Schritte)

Jeder Schritt ist **ein Klick** auf einen hervorgehobenen Button, oben steht immer, was zu tun ist.

| Schritt | System | Klick | Was man sieht |
| --- | --- | --- | --- |
| 1 | Start | „Los geht’s“ | Szenario und die drei Systeme |
| 2 | ERP | „Auftrag ins ERP übernehmen“ | Sukzessivplanung: Termin zugesagt, aber Überlast bis 154 % und Akku-Fehlteil |
| 3 | APS | „Mit APS planen“ | Ablauf wie im Fallbeispiel: ① Global ATP über Werke und Lager → ② Stücklistenauflösung, fehlende Akkus beim Lieferanten → ③ Feinplanung im Leitstand (PP/DS): Rüstzeit 335 → 155 min, keine Überlast → ④ Termin an Global ATP, Zusage ans ERP |
| 4 | APS → ERP → MES | „Plan übergeben & freigeben“ | Plandaten fließen in der Pyramide nach unten |
| 5 | MES | „Schicht starten“ | Maschinen laufen, Ist-Daten fließen nach oben |
| 6 | Halle | „⚡ Störung auslösen“ (Lackieranlage) | Alarm läuft von Sensor über SPS und SCADA bis ins ERP/APS |
| 7 | MES | „Überstunden“ oder „Rest verschieben“ | MES zeigt Folgen sofort; Vergleich „mit vs. ohne MES“; APS plant neu |
| 8 | Fazit | – | Kennzahlen und Datenflüsse im Überblick |

Im Nachrichten-Fenster rechts kann jede Nachricht angeklickt werden, um Beispiel-Nutzdaten zu sehen
(EDI, CIF, B2MML, OPC UA).

Tipps:

- Tempo der Schicht im MES einstellen (langsam / normal / schnell).
- Die Störung lässt sich auch direkt im MES an der Kachel „Lackieranlage L2“ auslösen.
- „Reset“ oben rechts setzt alles zurück, die Abläufe sind immer gleich.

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
