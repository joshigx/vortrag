// Stammdaten des fiktiven Demo-Unternehmens "Radwerk Nord GmbH".
// Alle Zahlen sind so gewählt, dass die Effekte im Vortrag gut sichtbar werden.

export type ColorId = 'weiss' | 'gelb' | 'rot' | 'blau' | 'schwarz';
export type ProductId = 'CITY' | 'TREK' | 'EBIKE';

export interface ColorInfo {
	name: string;
	hex: string;
	text: string;
	/** Helligkeitsstufe: 0 = hell … 4 = dunkel */
	dark: number;
}

export const COLORS: Record<ColorId, ColorInfo> = {
	weiss: { name: 'Weiß', hex: '#f1f5f9', text: '#0f172a', dark: 0 },
	gelb: { name: 'Gelb', hex: '#facc15', text: '#0f172a', dark: 1 },
	rot: { name: 'Rot', hex: '#dc2626', text: '#ffffff', dark: 2 },
	blau: { name: 'Blau', hex: '#2563eb', text: '#ffffff', dark: 3 },
	schwarz: { name: 'Schwarz', hex: '#1f2937', text: '#ffffff', dark: 4 }
};

export interface ProductInfo {
	id: ProductId;
	name: string;
	short: string;
	/** Bearbeitungszeiten pro Stück in Minuten */
	weld: number;
	paint: number;
	assembly: number;
}

export const PRODUCTS: Record<ProductId, ProductInfo> = {
	CITY: { id: 'CITY', name: 'City-Bike Classic', short: 'City', weld: 2, paint: 3, assembly: 2.5 },
	TREK: { id: 'TREK', name: 'Trekking Pro', short: 'Trekking', weld: 3, paint: 4, assembly: 3 },
	EBIKE: { id: 'EBIKE', name: 'E-Bike Urban', short: 'E-Bike', weld: 3.5, paint: 5, assembly: 4.5 }
};

/** Schicht 06:00–14:00 */
export const SHIFT_START_HOUR = 6;
export const SHIFT_MIN = 480;
/** Planbare Kapazität der Lackieranlage pro Tag (Schicht minus 30 min Pause/Reinigung) */
export const DAY_CAP = 450;
export const DAYS = 5;

/** Reihenfolgeabhängige Rüstzeit der Lackieranlage (Minuten). */
export const SETUP = {
	start: 10, // Anfahren der morgens gereinigten Anlage
	same: 0,
	darker: 15, // hell -> dunkel: kurz spülen
	lighter: 60 // dunkel -> hell: komplette Reinigung
};

export function setupMin(from: ColorId | null, to: ColorId): number {
	if (from === null) return SETUP.start;
	if (from === to) return SETUP.same;
	return COLORS[to].dark > COLORS[from].dark ? SETUP.darker : SETUP.lighter;
}

export interface SalesOrder {
	id: string;
	customer: string;
	product: ProductId;
	color: ColorId;
	qty: number;
	/** Liefertermin = Arbeitstag 1–5 (Lackierung muss bis Schichtende fertig sein) */
	due: number;
	isNew?: boolean;
}

/** Auftragsbestand der Woche (bereits im ERP), Reihenfolge = Auftragseingang */
export const BACKLOG: SalesOrder[] = [
	{ id: 'KA-4701', customer: 'Bike & Co', product: 'TREK', color: 'schwarz', qty: 35, due: 1 },
	{ id: 'KA-4702', customer: 'RadSport Nord', product: 'CITY', color: 'weiss', qty: 50, due: 1 },
	{ id: 'KA-4703', customer: 'Velo Müller', product: 'CITY', color: 'rot', qty: 35, due: 1 },
	{ id: 'KA-4704', customer: 'Leihrad Hamburg', product: 'CITY', color: 'gelb', qty: 50, due: 2 },
	{ id: 'KA-4705', customer: 'Velo Müller', product: 'TREK', color: 'schwarz', qty: 35, due: 2 },
	{ id: 'KA-4706', customer: 'Zweirad Peters', product: 'EBIKE', color: 'weiss', qty: 24, due: 2 },
	{ id: 'KA-4707', customer: 'Bike & Co', product: 'TREK', color: 'blau', qty: 40, due: 3 },
	{ id: 'KA-4708', customer: 'Leihrad Hamburg', product: 'CITY', color: 'gelb', qty: 50, due: 3 },
	{ id: 'KA-4709', customer: 'Zweirad Peters', product: 'EBIKE', color: 'rot', qty: 30, due: 4 },
	{ id: 'KA-4710', customer: 'RadSport Nord', product: 'CITY', color: 'weiss', qty: 50, due: 4 },
	{ id: 'KA-4711', customer: 'Velo Müller', product: 'TREK', color: 'schwarz', qty: 40, due: 5 }
];

/** Der neue Kundenauftrag, der im Vortrag "live" eingeht */
export const NEW_ORDER: SalesOrder = {
	id: 'KA-4720',
	customer: 'Fahrradhaus Schmidt',
	product: 'EBIKE',
	color: 'schwarz',
	qty: 60,
	due: 3,
	isNew: true
};

// ---------------------------------------------------------------------------
// Supply-Chain-Netzwerk (für Global ATP im APS)
// ---------------------------------------------------------------------------

export type NodeKind = 'supplier' | 'plant' | 'dc' | 'customer';

export interface NetNode {
	id: string;
	name: string;
	kind: NodeKind;
	x: number;
	y: number;
	/** Fertigwarenbestand E-Bike Urban schwarz */
	stock?: number;
	/** Transportzeit bis zum Kunden in Tagen */
	leadDays?: number;
	note?: string;
}

export const NETWORK: NetNode[] = [
	{ id: 'sup-akku', name: 'AkkuTec GmbH', kind: 'supplier', x: 80, y: 60, note: 'Akkus 500 Wh' },
	{ id: 'sup-frame', name: 'RohrWerk AG', kind: 'supplier', x: 80, y: 200, note: 'Rahmenrohre' },
	{ id: 'plant-hh', name: 'Werk Hamburg', kind: 'plant', x: 280, y: 70, stock: 0, leadDays: 1, note: 'eigenes Werk' },
	{ id: 'plant-l', name: 'Werk Leipzig', kind: 'plant', x: 280, y: 200, stock: 10, leadDays: 2, note: 'Schwesterwerk' },
	{ id: 'dc', name: 'Zentrallager Kassel', kind: 'dc', x: 475, y: 135, stock: 30, leadDays: 1, note: 'Distribution' },
	{ id: 'cust', name: 'Fahrradhaus Schmidt', kind: 'customer', x: 640, y: 135, note: 'Kunde' }
];

export const NETWORK_EDGES: [string, string][] = [
	['sup-akku', 'plant-hh'],
	['sup-frame', 'plant-hh'],
	['sup-akku', 'plant-l'],
	['sup-frame', 'plant-l'],
	['plant-hh', 'dc'],
	['plant-l', 'dc'],
	['dc', 'cust']
];

// ---------------------------------------------------------------------------
// Materialstamm (vereinfachte Stückliste, für die ERP-Bedarfsrechnung)
// ---------------------------------------------------------------------------

export interface Component {
	id: string;
	name: string;
	/** Menge je Fahrrad, je Produkt */
	usage: Partial<Record<ProductId, number>>;
	stock: number;
	/** Wiederbeschaffungszeit in Tagen */
	wbz: number;
}

export const COMPONENTS: Component[] = [
	{ id: 'M-100', name: 'Rahmenrohr-Set', usage: { CITY: 1, TREK: 1, EBIKE: 1 }, stock: 600, wbz: 2 },
	{ id: 'M-210', name: 'Laufradsatz 28"', usage: { CITY: 1, TREK: 1, EBIKE: 1 }, stock: 500, wbz: 3 },
	{ id: 'M-350', name: 'Akku 500 Wh', usage: { EBIKE: 1 }, stock: 60, wbz: 5 },
	{ id: 'M-360', name: 'Mittelmotor 250 W', usage: { EBIKE: 1 }, stock: 140, wbz: 6 }
];

export function fmtClock(minuteOfShift: number): string {
	const total = Math.round(SHIFT_START_HOUR * 60 + minuteOfShift);
	const h = Math.floor(total / 60);
	const m = total % 60;
	return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
