<script lang="ts">
	import { demo } from '#lib/sim/demo.svelte.ts';

	function begin() {
		demo.tourOpen = true;
		demo.step = 1;
		demo.goto('erp');
	}
	function explore() {
		demo.tourOpen = false;
		demo.goto('erp');
	}
</script>

<div class="start">
	<section class="hero">
		<div class="kicker">Interaktive Demo · Radwerk Nord GmbH</div>
		<h1>Vom Kundenauftrag bis zur Maschine</h1>
		<p class="lead">
			Wie <b class="aps">APS</b> die Planung des <b class="erp">ERP</b> um eine unternehmensübergreifende, optimierende Planung erweitert – und wie das
			<b class="mes">MES</b> die Lücke zwischen ERP und Fertigung schließt.
		</p>
		<div class="row">
			<button class="primary pulse" style="--accent: var(--plan)" onclick={begin}>Los geht’s →</button>
			<button onclick={explore}>Frei erkunden</button>
		</div>
	</section>

	<div class="systems">
		<article style="--c: var(--aps)">
			<div class="lvl">Ebene 4 · Netzwerkplanung · Monate/Wochen/Tage</div>
			<h2>APS <small>Advanced Planning &amp; Scheduling</small></h2>
			<ul>
				<li>plant das <b>gesamte Netzwerk</b> – auch über Unternehmensgrenzen: Lieferanten, Werke, Lager, Kunden</li>
				<li><b>begrenzte Kapazitäten</b> und Material werden <b>simultan</b> berücksichtigt</li>
				<li>Heuristiken &amp; exakte Optimierung, z.&nbsp;B. rüstoptimale Reihenfolge</li>
				<li>Global ATP / Capable-to-Promise, Alert-Monitor</li>
			</ul>
		</article>
		<article style="--c: var(--erp)">
			<div class="lvl">Ebene 4 · Unternehmen · Monate/Tage</div>
			<h2>ERP <small>Enterprise Resource Planning</small></h2>
			<ul>
				<li><b>führendes System</b> für Aufträge, Material, Bestände, Kosten</li>
				<li>plant <b>sukzessiv</b> (MRP&nbsp;II): Stufe für Stufe, ohne Rückkopplung</li>
				<li>rechnet mit <b>unbegrenzter Kapazität</b> und festen Durchlaufzeiten</li>
				<li>Drehscheibe: Plandaten vom APS, Ist-Daten vom MES</li>
			</ul>
		</article>
		<article style="--c: var(--mes)">
			<div class="lvl">Ebene 3 · Betrieb · Schicht/Minuten</div>
			<h2>MES <small>Manufacturing Execution System</small></h2>
			<ul>
				<li><b>Bindeglied</b> zwischen ERP und Prozessautomation (SPS)</li>
				<li>Feinplanung &amp; Produktionssteuerung in Echtzeit</li>
				<li>erfasst <b>Ist-Daten</b> (BDE/MDE): Mengen, Zeiten, Ausschuss, Störungen</li>
				<li>ständiger <b>Soll-Ist-Abgleich</b>, Reaktion auf Störgrößen</li>
			</ul>
		</article>
	</div>

	<section class="card scenario">
		<h3>Das Szenario</h3>
		<div class="sc-grid">
			<p>
				Die <b>Radwerk Nord GmbH</b> fertigt im <b>Werk Hamburg</b> City-, Trekking- und E-Bikes auf einer Linie
				<i>Schweißen → Lackieren → Montage</i>. Dazu gehören ein Schwesterwerk in Leipzig und ein Zentrallager in Kassel.
			</p>
			<p>
				<b>Engpass ist die Lackieranlage:</b> Ein Farbwechsel von hell nach dunkel dauert 15 min, von dunkel nach hell ist eine
				Komplettreinigung nötig (60 min). Morgens ist die Anlage sauber.
			</p>
			<p>
				Es ist Freitag. Für die nächste Woche liegen 11 Aufträge vor – da kommt ein neuer Großauftrag herein. Du spielst
				Disponent:in, Planer:in und Meister:in zugleich.
			</p>
		</div>
		<div class="flow">
			<span class="b kunde">Kunde</span><span>→</span><span class="b erp">ERP</span><span>⇄</span><span class="b aps">APS</span><span>→</span><span class="b erp">ERP</span><span>→</span><span class="b mes">MES</span><span>⇄</span><span class="b shop">SPS / Maschinen</span><span>→</span><span class="b mes">Ist-Daten zurück</span>
		</div>
	</section>
	<p class="src small muted">
		Alle Firmen, Personen und Zahlen sind fiktiv. Inhaltlich angelehnt an Wannenwetsch (2021): Integrierte Materialwirtschaft, Logistik,
		Beschaffung und Produktion, Kap. 15.2–15.3 (APS, MES), sowie ISA-95 / Automatisierungspyramide.
	</p>
</div>

<style>
	.start {
		display: flex;
		flex-direction: column;
		gap: 1.2rem;
	}
	.hero {
		background: linear-gradient(135deg, #0f172a 0%, #1e1b4b 55%, #3b0764 100%);
		color: #fff;
		border-radius: 14px;
		padding: 2rem 1.8rem;
		box-shadow: var(--shadow);
	}
	.kicker {
		font-size: 0.8rem;
		text-transform: uppercase;
		letter-spacing: 0.08em;
		color: #c4b5fd;
		font-weight: 700;
	}
	h1 {
		font-size: clamp(1.6rem, 3.2vw, 2.4rem);
		margin: 0.4rem 0 0.6rem;
	}
	.lead {
		font-size: 1.08rem;
		max-width: 62ch;
		color: #e2e8f0;
		margin: 0 0 1.2rem;
	}
	.lead .aps {
		color: #c4b5fd;
	}
	.lead .erp {
		color: #7dd3fc;
	}
	.lead .mes {
		color: #fdba74;
	}
	.hero button:not(.primary) {
		background: transparent;
		color: #fff;
		border-color: rgb(255 255 255 / 0.4);
	}
	.hero button.primary {
		font-size: 1.05rem;
		padding: 0.6rem 1.2rem;
		background: #fff;
		color: #1e1b4b;
		border-color: #fff;
	}
	.systems {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
		gap: 1rem;
	}
	article {
		background: #fff;
		border-radius: 12px;
		border: 1px solid var(--line);
		border-top: 6px solid var(--c);
		padding: 1rem 1.1rem;
		box-shadow: var(--shadow);
	}
	.lvl {
		font-size: 0.72rem;
		font-weight: 700;
		color: var(--c);
		text-transform: uppercase;
		letter-spacing: 0.04em;
	}
	h2 {
		font-size: 1.5rem;
		color: var(--c);
		margin: 0.2rem 0 0.5rem;
	}
	h2 small {
		display: block;
		font-size: 0.8rem;
		color: var(--muted);
		font-weight: 600;
	}
	ul {
		margin: 0;
		padding-left: 1.1rem;
		font-size: 0.9rem;
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}
	.sc-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
		gap: 0.4rem 1.2rem;
	}
	.sc-grid p {
		margin: 0;
		font-size: 0.92rem;
	}
	.flow {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.35rem;
		margin-top: 1rem;
		font-weight: 700;
		color: var(--muted);
	}
	.flow .b {
		color: #fff;
		border-radius: 6px;
		padding: 0.15rem 0.55rem;
		font-size: 0.85rem;
	}
	.b.kunde {
		background: #64748b;
	}
	.b.erp {
		background: var(--erp);
	}
	.b.aps {
		background: var(--aps);
	}
	.b.mes {
		background: var(--mes);
	}
	.b.shop {
		background: var(--shop);
	}
	.src {
		margin: 0;
	}
</style>
