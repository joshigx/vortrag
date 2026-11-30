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
		title: 'Ein Auftrag – drei Systeme',
		text: 'Wir schicken einen Kundenauftrag durch ERP, APS und MES. Rechts in der Pyramide siehst du live, welche Daten zwischen den Ebenen fließen.',
		task: 'Klicke auf „Los geht’s“.',
		done: () => demo.step > 0
	},
	{
		tab: 'erp',
		system: 'ERP',
		title: 'Das ERP plant – Schritt für Schritt',
		text: 'Das ERP sagt den Termin zu und plant danach nacheinander Material, Termine und Kapazität – mit unbegrenzter Kapazität. Ergebnis: Der Plan geht nicht auf.',
		task: 'Klicke auf „Auftrag ins ERP übernehmen“.',
		done: () => demo.mrpStage >= 5
	},
	{
		tab: 'aps',
		system: 'APS',
		title: 'Das APS plant neu – optimierend und übergreifend',
		text: 'Wie im Fallbeispiel: Das APS prüft Werke und Lager (Global ATP), löst die Bedarfe über die Stückliste auf, plant die Lackieranlage im Leitstand fein (PP/DS) und bestätigt erst dann den Termin.',
		task: 'Klicke auf „Mit APS planen“.',
		done: () => demo.confirmed
	},
	{
		tab: 'aps',
		system: 'APS → ERP → MES',
		title: 'Plan übergeben',
		text: 'Der Plan geht zurück ins ERP. Das ERP gibt die Aufträge für Montag an das MES in der Fertigung frei.',
		task: 'Klicke auf „Plan übergeben & freigeben“.',
		done: () => demo.released
	},
	{
		tab: 'mes',
		system: 'MES',
		title: 'Die Schicht läuft',
		text: 'Das MES steuert die Maschinen im Minutentakt und meldet laufend Ist-Daten (Stückzahlen, Ausschuss) ans ERP zurück.',
		task: 'Klicke auf „Schicht starten“ und warte bis ca. 08:00 Uhr.',
		done: () => (demo.mes?.t ?? 0) >= 120
	},
	{
		tab: 'halle',
		system: 'Halle',
		title: 'Störung in der Halle!',
		text: 'Hier unten arbeiten Sensoren und Steuerungen (SPS) im Millisekundentakt. Beobachte nach dem Klick die Pyramide.',
		task: 'Klicke bei der Lackieranlage auf „⚡ Störung auslösen“.',
		done: () => (demo.mes?.disturbances.length ?? 0) > 0
	},
	{
		tab: 'mes',
		system: 'MES → ERP → APS',
		title: 'Das MES reagiert sofort',
		text: 'Das MES erkennt die Störung in Sekunden und rechnet die Folgen aus. Ohne MES wüsste das ERP erst morgen davon.',
		task: 'Wähle eine Maßnahme und lass die Schicht zu Ende laufen.',
		done: () => !!demo.replan
	},
	{
		tab: 'fazit',
		system: 'Fazit',
		title: 'Fazit',
		text: 'APS ergänzt das ERP nach oben (Planung), MES nach unten (Fertigung). Plandaten fließen nach unten, Ist-Daten nach oben.',
		task: 'Fertig! Frei weiter erkunden oder oben „Reset“.',
		done: () => true
	}
];
