<script lang="ts">
	import { fmtClock } from '#lib/sim/data.ts';
	import { demo } from '#lib/sim/demo.svelte.ts';

	interface Props {
		dark?: boolean;
	}
	let { dark = false }: Props = $props();

	const SPEEDS = [
		{ v: 4, l: '1×' },
		{ v: 10, l: '2,5×' },
		{ v: 25, l: '6×' },
		{ v: 60, l: '15×' }
	];
	let mes = $derived(demo.mes!);
</script>

<div class="ctl" class:dark>
	<div class="clock mono">
		<span class="day">Mo</span>
		{fmtClock(mes.t)}
	</div>
	{#if mes.ended}
		<span class="tag good">Schicht beendet</span>
	{:else if demo.running}
		<button onclick={() => demo.pause()}>⏸ Pause</button>
	{:else}
		<button class="primary" class:pulse={mes.t === 0} style="--accent: var(--mes)" onclick={() => demo.start()}>
			▶ {mes.t === 0 ? 'Schicht starten' : 'Weiter'}
		</button>
	{/if}
	<div class="speeds" role="group" aria-label="Simulationsgeschwindigkeit">
		<span class="small">Tempo</span>
		{#each SPEEDS as s (s.v)}
			<button class:on={demo.speed === s.v} onclick={() => (demo.speed = s.v)}>{s.l}</button>
		{/each}
	</div>
</div>

<style>
	.ctl {
		display: flex;
		align-items: center;
		gap: 0.7rem;
		flex-wrap: wrap;
	}
	.clock {
		font-size: 1.6rem;
		font-weight: 700;
		letter-spacing: 0.02em;
		background: #0f172a;
		color: #fde68a;
		border-radius: 8px;
		padding: 0.1rem 0.6rem;
		font-variant-numeric: tabular-nums;
	}
	.day {
		font-size: 0.9rem;
		color: #94a3b8;
		margin-right: 0.2rem;
	}
	.speeds {
		display: flex;
		align-items: center;
		gap: 0.2rem;
	}
	.speeds .small {
		margin-right: 0.2rem;
		color: var(--muted);
	}
	.speeds button {
		padding: 0.25rem 0.5rem;
		font-size: 0.8rem;
	}
	.speeds button.on {
		background: var(--mes);
		border-color: var(--mes);
		color: #fff;
	}
	.dark .speeds button:not(.on) {
		background: #1e293b;
		border-color: #334155;
		color: #e2e8f0;
	}
	.dark .clock {
		border: 1px solid #334155;
	}
</style>
