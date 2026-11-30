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
	<div class="progress" aria-hidden="true">
		{#each TOUR as t, i (i)}
			<button
				class="dot"
				class:cur={i === demo.step}
				class:past={i < demo.step}
				title={`${i + 1}. ${t.title}`}
				onclick={() => go(i)}
			></button>
		{/each}
	</div>
	<div class="body">
		<div class="txt">
			<div class="kicker">
				<span class="sys">{s.system}</span>
				Schritt {demo.step + 1} von {TOUR.length}
			</div>
			<h2>{s.title}</h2>
			<p>{s.text}</p>
			<p class="task" class:ok={done}>
				<span class="ico">{done ? '✓' : '→'}</span>
				{s.task}
				{#if !onTab}
					<button class="link" onclick={() => demo.goto(s.tab)}>zur Ansicht springen</button>
				{/if}
			</p>
		</div>
		<div class="nav">
			<button onclick={() => go(demo.step - 1)} disabled={demo.step === 0}>Zurück</button>
			{#if demo.step < TOUR.length - 1}
				<button class="primary" class:pulse={done} onclick={() => go(demo.step + 1)}>
					{done ? 'Weiter →' : 'Überspringen →'}
				</button>
			{/if}
			<button class="hide" onclick={() => (demo.tourOpen = false)} title="Tour ausblenden">✕</button>
		</div>
	</div>
</section>

<style>
	.tour {
		background: #fff;
		border: 1px solid var(--line);
		border-top: 4px solid var(--accent);
		border-radius: var(--radius);
		box-shadow: var(--shadow);
		padding: 0.6rem 1rem 0.8rem;
	}
	.progress {
		display: flex;
		gap: 4px;
		margin-bottom: 0.5rem;
	}
	.dot {
		flex: 1;
		height: 5px;
		padding: 0;
		border: none;
		border-radius: 3px;
		background: var(--line);
	}
	.dot.past {
		background: color-mix(in srgb, var(--accent) 45%, white);
	}
	.dot.cur {
		background: var(--accent);
	}
	.body {
		display: flex;
		gap: 1rem;
		align-items: flex-start;
		justify-content: space-between;
	}
	.kicker {
		font-size: 0.74rem;
		color: var(--muted);
		font-weight: 600;
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
	.sys {
		background: var(--accent);
		color: #fff;
		border-radius: 4px;
		padding: 0.05rem 0.4rem;
		font-size: 0.7rem;
		letter-spacing: 0.02em;
	}
	h2 {
		font-size: 1.12rem;
		margin: 0.2rem 0 0.25rem;
	}
	p {
		margin: 0 0 0.35rem;
		font-size: 0.92rem;
		color: var(--ink-2);
		max-width: 80ch;
	}
	.task {
		font-weight: 600;
		color: var(--accent);
		display: flex;
		align-items: center;
		gap: 0.45rem;
		flex-wrap: wrap;
		margin: 0;
	}
	.task.ok {
		color: var(--good);
	}
	.ico {
		display: inline-grid;
		place-items: center;
		width: 1.3rem;
		height: 1.3rem;
		border-radius: 50%;
		background: currentColor;
		color: #fff;
		font-size: 0.75rem;
	}
	.task.ok .ico {
		background: var(--good);
	}
	.task .ico {
		background: var(--accent);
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
	.hide {
		padding: 0.45rem 0.6rem;
	}
	@media (max-width: 720px) {
		.body {
			flex-direction: column;
		}
	}
</style>
