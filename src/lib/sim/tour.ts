import type { Tab } from './demo.svelte.ts';
import { demo } from './demo.svelte.ts';

export interface TourStep {
	tab: Tab;
	system: string;
	title: string;
	text: string;
	task: string;
	done: () => boolean;
}

export const TOUR: TourStep[] = [
	{
		tab: 'start',
		system: 'Start',
		title: 'Willkommen bei der Radwerk Nord GmbH',
		text: 'Wir begleiten einen Kundenauftrag durch drei Systeme: ERP, APS und MES. Rechts siehst du die Automatisierungspyramide (ISA-95) – jede Nachricht zwischen den Systemen fliegt dort live mit.',
		task: 'Klicke auf „Los geht’s“.',
		done: () => demo.step > 0
	},
	{
		tab: 'erp',
		system: 'ERP',
		title: 'Ein Kundenauftrag geht ein',
		text: 'Das Fahrradhaus Schmidt bestellt 60 E-Bikes in Schwarz zum Tag 3. Das ERP erfasst den Auftrag und prüft die Verfügbarkeit – allerdings nur im eigenen Werk und mit einer festen Plan-Durchlaufzeit.',
		task: 'Klicke auf „Kundenauftrag erfassen“ und dann auf „Sichern“.',
		done: () => demo.newOrderEntered
	},
	{
		tab: 'erp',
		system: 'ERP',
		title: 'ERP-Sukzessivplanung (MRP II)',
		text: 'Das ERP plant in Stufen nacheinander: Primärbedarf → Material → Termine → Kapazität. Jede Stufe übernimmt das Ergebnis der vorherigen als fix – Kapazitäten gelten als unbegrenzt, Probleme werden erst spät sichtbar.',
		task: 'Starte den MRP-Lauf und schau dir die Kapazitätsbelastung an.',
		done: () => demo.mrpStage >= 5
	},
	{
		tab: 'aps',
		system: 'APS',
		title: 'APS: Globale Verfügbarkeitsprüfung',
		text: 'Das APS kennt das gesamte Netzwerk – eigene Werke und Lager, aber auch Geschäftspartner wie den Akku-Lieferanten. Mit Global ATP und Capable-to-Promise prüft es regelbasiert, woher die 60 E-Bikes wirklich kommen können.',
		task: 'Starte „Global ATP“ im Supply Chain Cockpit.',
		done: () => demo.atpDone
	},
	{
		tab: 'aps',
		system: 'APS',
		title: 'APS: Optimierende Planung (PP/DS)',
		text: 'Statt mit unbegrenzter Kapazität plant das APS gegen die reale Kapazität der Lackieranlage – simultan für alle Aufträge. Dabei optimiert es die Reihenfolge: hell → dunkel spart Reinigungszeit.',
		task: 'Klicke auf „Optimieren“ und beobachte die Planungstafel.',
		done: () => !!demo.search?.done
	},
	{
		tab: 'aps',
		system: 'APS → ERP',
		title: 'Planergebnis zurück ans ERP',
		text: 'Das APS ersetzt das ERP nicht: Die optimierten Planaufträge gehen über die Schnittstelle (bei SAP APO: Core Interface, CIF) zurück ins ERP, das weiterhin führendes System für Aufträge, Bestände und Kosten bleibt.',
		task: 'Klicke auf „Plan an ERP übertragen“.',
		done: () => demo.transferred
	},
	{
		tab: 'erp',
		system: 'ERP → MES',
		title: 'Fertigungsaufträge freigeben',
		text: 'Das ERP setzt die Planaufträge für Montag in Fertigungsaufträge um und übergibt sie dem MES. Hier wechseln wir von Ebene 4 (Tage) auf Ebene 3 (Minuten) der Pyramide.',
		task: 'Klicke auf „Freigeben an MES“.',
		done: () => demo.released
	},
	{
		tab: 'mes',
		system: 'MES',
		title: 'MES: Die Schicht läuft',
		text: 'Das MES steuert die Fertigung im Minutentakt: Es schickt Programme und Farbrezepte an die SPS, erfasst Stückzahlen und Ausschuss (BDE/MDE) und meldet Ist-Daten ans ERP zurück. Achte auf Soll vs. Ist im Leitstand.',
		task: 'Starte die Schicht und lass sie bis ca. 08:00 Uhr laufen.',
		done: () => (demo.mes?.t ?? 0) >= 120
	},
	{
		tab: 'halle',
		system: 'Shopfloor',
		title: 'In der Halle: Störung!',
		text: 'Hier unten siehst du die Ebenen 0–2: Sensoren, SPS und SCADA. Sie liefern Daten im Sekundentakt – das ERP wäre damit völlig überfordert. Genau dafür gibt es das MES als Bindeglied.',
		task: 'Löse an der Lackieranlage eine Störung aus.',
		done: () => (demo.mes?.disturbances.length ?? 0) > 0
	},
	{
		tab: 'mes',
		system: 'MES',
		title: 'MES reagiert in Echtzeit',
		text: 'Das MES erkennt die Störung sofort, berechnet eine neue Prognose und meldet sie ans ERP. Ohne MES wüsste das ERP davon erst nach Schichtende (Schichtzettel). Jetzt bist du gefragt: Überstunden oder Restmenge verschieben?',
		task: 'Wähle eine Maßnahme im Störungs-Panel (falls das Schichtende gefährdet ist).',
		done: () =>
			demo.decision !== 'none' ||
			!!demo.mes?.ended ||
			((demo.mes?.disturbances.length ?? 0) > 0 && demo.overrun === 0)
	},
	{
		tab: 'mes',
		system: 'MES → ERP → APS',
		title: 'Schichtende: Der Regelkreis schließt sich',
		text: 'Die Ist-Daten (Mengen, Zeiten, Restmengen) fließen über das ERP zurück ins APS, das für Tag 2–5 neu plant. Plandaten fließen nach unten, Ist-Daten nach oben.',
		task: 'Lass die Schicht zu Ende laufen (Tipp: Geschwindigkeit erhöhen).',
		done: () => !!demo.replan
	},
	{
		tab: 'fazit',
		system: 'Fazit',
		title: 'Fazit',
		text: 'APS erweitert das ERP nach oben um optimierende, netzwerkweite Planung. MES schließt nach unten die Lücke zur Fertigung. Das ERP bleibt das Rückgrat dazwischen.',
		task: 'Fertig! Du kannst jetzt frei weiter erkunden oder zurücksetzen.',
		done: () => true
	}
];
