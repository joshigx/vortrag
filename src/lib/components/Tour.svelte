<script lang="ts">
	import { demo } from '#lib/sim/demo.svelte.ts';
	import { TOUR } from '#lib/sim/tour.ts';

	let s = $derived(TOUR[demo.step]);
	let done = $derived(s.done());
	let onTab = $derived(demo.tab === s.tab);

	const ACCENT: Record<string, string> = {
		start: 'var(--ink)',
		erp: 'var(--erp)',
		aps: 'var(--aps)',
		mes: 'var(--mes)',
		halle: 'var(--shop)',
		fazit: 'var(--plan)'
	};

	function go(i: number) {
		demo.step = Math.max(0, Math.min(TOUR.length - 1, i));
		demo.goto(TOUR[demo.step].tab);
	}
</script>

<section class="tour" style={`--accent: ${ACCENT[s.tab]}`}>
	<div class="txt">
		<div class="head">
			<span class="no">{demo.step + 1}/{TOUR.length}</span>
			<span class="sys">{s.system}</span>
			<h2>{s.title}</h2>
		</div>
		<p>{s.text}</p>
		<p class="task" class:ok={done}>
			<span class="ico">{done ? '✓' : '👉'}</span>
			{s.task}
			{#if !onTab}
				<button class="link" onclick={() => demo.goto(s.tab)}>Ansicht öffnen</button>
			{/if}
		</p>
	</div>
	<div class="nav">
		<button onclick={() => go(demo.step - 1)} disabled={demo.step === 0} aria-label="Zurück">←</button>
		{#if demo.step < TOUR.length - 1}
			<button class="primary" class:pulse={done && demo.step > 0} onclick={() => go(demo.step + 1)}>Weiter →</button>
		{/if}
		<button class="hide" onclick={() => (demo.tourOpen = false)} title="Anleitung ausblenden" aria-label="Anleitung ausblenden">✕</button>
	</div>
	<div class="bar" aria-hidden="true"><i style:width={`${((demo.step + 1) / TOUR.length) * 100}%`}></i></div>
</section>

<style>
	.tour {
		position: relative;
		display: flex;
		gap: 1rem;
		align-items: center;
		justify-content: space-between;
		background: #fff;
		border: 1px solid var(--line);
		border-left: 5px solid var(--accent);
		border-radius: var(--radius);
		box-shadow: var(--shadow);
		padding: 0.7rem 1rem 0.8rem;
		overflow: hidden;
	}
	.head {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		flex-wrap: wrap;
	}
	.no {
		font-size: 0.75rem;
		font-weight: 700;
		color: var(--muted);
		font-variant-numeric: tabular-nums;
	}
	.sys {
		background: var(--accent);
		color: #fff;
		border-radius: 4px;
		padding: 0.05rem 0.45rem;
		font-size: 0.72rem;
		font-weight: 700;
	}
	h2 {
		font-size: 1.08rem;
	}
	p {
		margin: 0.25rem 0 0;
		font-size: 0.92rem;
		color: var(--ink-2);
		max-width: 75ch;
	}
	.task {
		font-weight: 700;
		color: var(--accent);
		display: flex;
		align-items: center;
		gap: 0.4rem;
		flex-wrap: wrap;
	}
	.task.ok {
		color: var(--good);
	}
	.link {
		all: unset;
		cursor: pointer;
		font-size: 0.8rem;
		text-decoration: underline;
		color: var(--muted);
		font-weight: 500;
	}
	.nav {
		display: flex;
		gap: 0.4rem;
		flex-shrink: 0;
	}
	.bar {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 3px;
		background: var(--line);
	}
	.bar i {
		display: block;
		height: 100%;
		background: var(--accent);
		transition: width 0.4s;
	}
	@media (max-width: 720px) {
		.tour {
			flex-direction: column;
			align-items: stretch;
		}
		.nav {
			justify-content: flex-end;
		}
	}
</style>
