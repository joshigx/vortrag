<script lang="ts">
	import { demo } from '#lib/sim/demo.svelte.ts';

	function begin() {
		demo.tourOpen = true;
		demo.step = 1;
		demo.goto('erp');
	}
</script>

<div class="start">
	<section class="hero">
		<div class="kicker">Interaktive Demo · Radwerk Nord GmbH (fiktiv)</div>
		<h1>Ein Auftrag – drei Systeme</h1>
		<p class="lead">
			Ein Fahrradhändler bestellt 60 E-Bikes. Du schickst den Auftrag durch <b class="erp">ERP</b>, <b class="aps">APS</b> und
			<b class="mes">MES</b> und siehst, was jedes System beiträgt.
		</p>
		<button class="go pulse" onclick={begin}>Los geht’s →</button>
	</section>

	<div class="systems">
		<article style="--c: var(--aps)">
			<h2>APS</h2>
			<p class="sub">Advanced Planning &amp; Scheduling</p>
			<p>Plant <b>optimierend</b> über das ganze Netzwerk – auch mit Lieferanten – und gegen die <b>echte Kapazität</b>.</p>
		</article>
		<article style="--c: var(--erp)">
			<h2>ERP</h2>
			<p class="sub">Enterprise Resource Planning</p>
			<p>Das <b>Rückgrat</b>: Aufträge, Material, Bestände. Plant aber Schritt für Schritt und mit unbegrenzter Kapazität.</p>
		</article>
		<article style="--c: var(--mes)">
			<h2>MES</h2>
			<p class="sub">Manufacturing Execution System</p>
			<p>Das <b>Bindeglied zur Fertigung</b>: steuert die Maschinen und meldet Ist-Daten in Echtzeit zurück.</p>
		</article>
	</div>

	<p class="src small muted">
		Alle Firmen und Zahlen sind erfunden. Grundlage: Wannenwetsch (2021), Kap. 15.2–15.3, sowie ISA-95 / Automatisierungspyramide.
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
		font-size: clamp(1.7rem, 3.4vw, 2.5rem);
		margin: 0.4rem 0 0.6rem;
	}
	.lead {
		font-size: 1.1rem;
		max-width: 58ch;
		color: #e2e8f0;
		margin: 0 0 1.3rem;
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
	.go {
		--accent: #a78bfa;
		font-size: 1.1rem;
		padding: 0.65rem 1.4rem;
		background: #fff;
		color: #1e1b4b;
		border-color: #fff;
	}
	.systems {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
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
	h2 {
		font-size: 1.6rem;
		color: var(--c);
	}
	.sub {
		margin: 0 0 0.5rem;
		font-size: 0.8rem;
		color: var(--muted);
		font-weight: 600;
	}
	article p:last-child {
		margin: 0;
		font-size: 0.95rem;
	}
	.src {
		margin: 0;
	}
</style>
