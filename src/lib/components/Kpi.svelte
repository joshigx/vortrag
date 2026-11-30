<script lang="ts">
	interface Props {
		label: string;
		before: number | null;
		after: number | null;
		unit?: string;
		/** Ist ein kleinerer Wert besser? */
		lowerIsBetter?: boolean;
		beforeLabel?: string;
		afterLabel?: string;
	}
	let { label, before, after, unit = '', lowerIsBetter = true, beforeLabel = 'ERP', afterLabel = 'APS' }: Props = $props();

	let delta = $derived(before !== null && after !== null ? after - before : null);
	let good = $derived(delta === null ? null : lowerIsBetter ? delta < 0 : delta > 0);
	let pct = $derived(
		before !== null && after !== null && before !== 0 ? Math.round(((after - before) / before) * 100) : null
	);
</script>

<div class="kpi">
	<div class="label">{label}</div>
	<div class="vals">
		<div class="v before">
			<span class="k">{beforeLabel}</span>
			<span class="n">{before ?? '—'}<small>{before !== null ? unit : ''}</small></span>
		</div>
		<span class="arrow">→</span>
		<div class="v after" class:good={good === true} class:bad={good === false}>
			<span class="k">{afterLabel}</span>
			<span class="n">{after ?? '—'}<small>{after !== null ? unit : ''}</small></span>
		</div>
	</div>
	{#if pct !== null && pct !== 0}
		<div class="delta" class:good class:bad={!good}>{pct > 0 ? '+' : ''}{pct} %</div>
	{:else if delta === 0}
		<div class="delta">unverändert</div>
	{/if}
</div>

<style>
	.kpi {
		background: #fff;
		border: 1px solid var(--line);
		border-radius: 10px;
		padding: 0.6rem 0.75rem;
		position: relative;
	}
	.label {
		padding-right: 3.4rem;
		min-height: 2em;
		line-height: 1.2;
		font-size: 0.76rem;
		font-weight: 600;
		color: var(--muted);
		text-transform: uppercase;
		letter-spacing: 0.03em;
	}
	.vals {
		display: flex;
		align-items: flex-end;
		gap: 0.5rem;
		margin-top: 0.2rem;
	}
	.v {
		display: flex;
		flex-direction: column;
	}
	.k {
		font-size: 0.68rem;
		color: var(--muted);
		font-weight: 600;
	}
	.n {
		font-size: 1.45rem;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
		line-height: 1.1;
	}
	.n small {
		font-size: 0.75rem;
		font-weight: 600;
		margin-left: 0.1rem;
		color: var(--muted);
	}
	.before .n {
		color: #94a3b8;
		font-size: 1.1rem;
	}
	.after.good .n {
		color: var(--good);
	}
	.after.bad .n {
		color: var(--bad);
	}
	.arrow {
		color: #94a3b8;
		padding-bottom: 0.2rem;
	}
	.delta {
		position: absolute;
		top: 0.55rem;
		right: 0.6rem;
		font-size: 0.72rem;
		font-weight: 700;
		border-radius: 999px;
		padding: 0.05rem 0.45rem;
		background: #f1f5f9;
		color: var(--muted);
	}
	.delta.good {
		background: var(--good-soft);
		color: var(--good);
	}
	.delta.bad {
		background: var(--bad-soft);
		color: var(--bad);
	}
</style>
