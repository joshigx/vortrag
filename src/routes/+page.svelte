<script lang="ts">
	import { demo, type Tab } from '#lib/sim/demo.svelte.ts';
	import { fmtClock } from '#lib/sim/data.ts';
	import Pyramid from '#lib/components/Pyramid.svelte';
	import MessageLog from '#lib/components/MessageLog.svelte';
	import Tour from '#lib/components/Tour.svelte';
	import StartView from '#lib/views/StartView.svelte';
	import ErpView from '#lib/views/ErpView.svelte';
	import ApsView from '#lib/views/ApsView.svelte';
	import MesView from '#lib/views/MesView.svelte';
	import HalleView from '#lib/views/HalleView.svelte';
	import FazitView from '#lib/views/FazitView.svelte';

	const TABS: { id: Tab; label: string; sub: string; color: string }[] = [
		{ id: 'start', label: 'Start', sub: 'Szenario', color: 'var(--ink)' },
		{ id: 'erp', label: 'ERP', sub: 'Ebene 4', color: 'var(--erp)' },
		{ id: 'aps', label: 'APS', sub: 'Ebene 4', color: 'var(--aps)' },
		{ id: 'mes', label: 'MES', sub: 'Ebene 3', color: 'var(--mes)' },
		{ id: 'halle', label: 'Halle', sub: 'Ebene 0–2', color: 'var(--shop)' },
		{ id: 'fazit', label: 'Fazit', sub: '', color: 'var(--plan)' }
	];

	let sideOpen = $state(true);
	let alertCount = $derived(demo.alerts.filter((a) => !a.resolved).length);
	let confirmReset = $state(false);
</script>

<div class="app">
	<header class="top">
		<div class="brand">
			<svg viewBox="0 0 64 64" width="26" height="26" aria-hidden="true"
				><path d="M32 4 60 58H4z" fill="#0369a1" /><path d="M32 4 46 31H18z" fill="#7c3aed" /><path d="M18 31h28l6 12H12z" fill="#c2410c" /></svg
			>
			<div>
				<b>Radwerk Nord</b>
				<span>APS · ERP · MES Demo</span>
			</div>
		</div>
		<nav class="tabs">
			{#each TABS as t (t.id)}
				<button class:on={demo.tab === t.id} style={`--c: ${t.color}`} onclick={() => demo.goto(t.id)}>
					{t.label}
					{#if t.sub}<small>{t.sub}</small>{/if}
					{#if t.id === 'aps' && alertCount > 0}<span class="badge">{alertCount}</span>{/if}
					{#if t.id === 'mes' && demo.activeDisturbance}<span class="badge">!</span>{/if}
				</button>
			{/each}
		</nav>
		<div class="right">
			{#if demo.mes}
				<span class="clock mono" class:running={demo.running}>Mo {fmtClock(demo.mes.t)}</span>
			{/if}
			{#if !demo.tourOpen}
				<button onclick={() => (demo.tourOpen = true)}>Tour</button>
			{/if}
			{#if confirmReset}
				<button
					class="primary"
					style="--accent: var(--bad)"
					onclick={() => {
						demo.reset();
						confirmReset = false;
					}}>Wirklich zurücksetzen?</button
				>
				<button onclick={() => (confirmReset = false)}>Nein</button>
			{:else}
				<button onclick={() => (confirmReset = true)} title="Demo zurücksetzen">↺ Reset</button>
			{/if}
		</div>
	</header>

	<div class="layout" class:noside={!sideOpen}>
		<main>
			{#if demo.tourOpen}<Tour />{/if}
			{#if demo.tab === 'start'}
				<StartView />
			{:else if demo.tab === 'erp'}
				<ErpView />
			{:else if demo.tab === 'aps'}
				<ApsView />
			{:else if demo.tab === 'mes'}
				<MesView />
			{:else if demo.tab === 'halle'}
				<HalleView />
			{:else}
				<FazitView />
			{/if}
		</main>
		<aside>
			<div class="side-inner">
				<div class="side-head">
					<h3>Automatisierungspyramide <span class="muted">(ISA-95)</span></h3>
					<button class="toggle" onclick={() => (sideOpen = !sideOpen)} title={sideOpen ? 'Seitenleiste einklappen' : 'Seitenleiste ausklappen'}>
						{sideOpen ? '⟩' : '⟨'}
					</button>
				</div>
				{#if sideOpen}
					<Pyramid />
					<MessageLog />
				{/if}
			</div>
		</aside>
	</div>
</div>

<style>
	.app {
		min-height: 100vh;
	}
	.top {
		position: sticky;
		top: 0;
		z-index: 20;
		display: flex;
		align-items: center;
		gap: 1rem;
		padding: 0.5rem 1rem;
		background: rgb(255 255 255 / 0.92);
		backdrop-filter: blur(8px);
		border-bottom: 1px solid var(--line);
		flex-wrap: wrap;
	}
	.brand {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		line-height: 1.1;
	}
	.brand div {
		display: flex;
		flex-direction: column;
	}
	.brand span {
		font-size: 0.72rem;
		color: var(--muted);
	}
	.tabs {
		display: flex;
		gap: 0.25rem;
		flex: 1;
		flex-wrap: wrap;
	}
	.tabs button {
		position: relative;
		border: 1px solid transparent;
		background: transparent;
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		padding: 0.3rem 0.8rem 0.3rem;
		line-height: 1.1;
		color: var(--ink-2);
		border-bottom: 3px solid transparent;
		border-radius: 6px 6px 0 0;
	}
	.tabs button small {
		font-size: 0.66rem;
		color: var(--muted);
		font-weight: 600;
	}
	.tabs button:hover {
		background: #f1f5f9;
	}
	.tabs button.on {
		color: var(--c);
		border-bottom-color: var(--c);
		background: color-mix(in srgb, var(--c) 8%, white);
	}
	.badge {
		position: absolute;
		top: -2px;
		right: -2px;
		background: var(--bad);
		color: #fff;
		font-size: 0.65rem;
		border-radius: 999px;
		min-width: 1.1rem;
		height: 1.1rem;
		display: grid;
		place-items: center;
		padding: 0 0.25rem;
	}
	.right {
		display: flex;
		align-items: center;
		gap: 0.4rem;
	}
	.clock {
		font-weight: 700;
		background: #0f172a;
		color: #94a3b8;
		padding: 0.2rem 0.5rem;
		border-radius: 6px;
		font-size: 0.85rem;
	}
	.clock.running {
		color: #fde68a;
	}
	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1fr) clamp(340px, 31vw, 440px);
		gap: 1rem;
		padding: 1rem;
		max-width: 1800px;
		margin: 0 auto;
	}
	.layout.noside {
		grid-template-columns: minmax(0, 1fr) 56px;
	}
	main {
		display: flex;
		flex-direction: column;
		gap: 1rem;
		min-width: 0;
	}
	aside {
		min-width: 0;
	}
	.side-inner {
		position: sticky;
		top: 72px;
		background: #fff;
		border: 1px solid var(--line);
		border-radius: var(--radius);
		box-shadow: var(--shadow);
		padding: 0.8rem;
		display: flex;
		flex-direction: column;
		gap: 0.8rem;
		max-height: calc(100vh - 88px);
		overflow-y: auto;
	}
	.side-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
	}
	.side-head h3 {
		font-size: 0.95rem;
	}
	.noside .side-head h3 {
		display: none;
	}
	.toggle {
		padding: 0.15rem 0.5rem;
	}
	@media (max-width: 900px) {
		.layout,
		.layout.noside {
			grid-template-columns: 1fr;
		}
		.side-inner {
			position: static;
			max-height: none;
		}
		.toggle {
			display: none;
		}
	}
	@media (max-width: 640px) {
		.top {
			gap: 0.4rem;
			padding: 0.4rem 0.5rem;
		}
		.brand div {
			display: none;
		}
		.tabs {
			order: 3;
			flex-basis: 100%;
			overflow-x: auto;
			flex-wrap: nowrap;
		}
		.tabs button {
			padding: 0.25rem 0.55rem;
		}
		.tabs button small {
			display: none;
		}
		.right {
			margin-left: auto;
		}
		.layout {
			padding: 0.5rem;
		}
	}
</style>
