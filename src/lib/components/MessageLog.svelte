<script lang="ts">
	import { demo, type MsgKind, type NodeId } from '#lib/sim/demo.svelte.ts';

	const NAME: Record<NodeId, string> = {
		KUNDE: 'Kunde',
		SC: 'Netzwerk',
		APS: 'APS',
		ERP: 'ERP',
		MES: 'MES',
		SCADA: 'SCADA',
		SPS: 'SPS',
		FELD: 'Feld'
	};
	const KIND: Record<MsgKind, string> = {
		plan: 'Plandaten',
		ist: 'Ist-Daten',
		alarm: 'Alarm',
		info: 'Auftrag/Info'
	};

	let filter = $state<'all' | MsgKind>('all');
	let list = $derived(filter === 'all' ? demo.messages : demo.messages.filter((m) => m.kind === filter));
</script>

<div class="log">
	<div class="head">
		<h3>Datenfluss-Monitor</h3>
		<div class="filters">
			{#each [['all', 'Alle'], ['plan', 'Plan ↓'], ['ist', 'Ist ↑'], ['alarm', 'Alarm']] as [k, l] (k)}
				<button class:on={filter === k} onclick={() => (filter = k as typeof filter)}>{l}</button>
			{/each}
		</div>
	</div>
	{#if list.length === 0}
		<p class="empty">Noch keine Nachrichten. Sobald Systeme Daten austauschen, erscheinen sie hier – klick eine Nachricht an, um die Nutzdaten zu sehen.</p>
	{:else}
		<ul>
			{#each list as m (m.id)}
				<li class={m.kind} class:open={demo.selectedMsg === m.id}>
					<button class="item" onclick={() => (demo.selectedMsg = demo.selectedMsg === m.id ? null : m.id)}>
						<span class="route">
							<b>{NAME[m.from]}</b><span class="arrow">→</span><b>{NAME[m.to]}</b>
							<span class="time">{m.time}</span>
						</span>
						<span class="title">{m.title}</span>
						<span class="meta"><span class="kind">{KIND[m.kind]}</span> · {m.protocol}</span>
					</button>
					{#if demo.selectedMsg === m.id}
						<div class="detail">
							{#if m.detail}<p>{m.detail}</p>{/if}
							{#if m.payload}
								<pre class="mono">{m.payload}</pre>
							{:else}
								<p class="muted small">(keine Beispiel-Nutzdaten hinterlegt)</p>
							{/if}
						</div>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
</div>

<style>
	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		margin-bottom: 0.5rem;
	}
	h3 {
		font-size: 0.95rem;
	}
	.filters {
		display: flex;
		gap: 0.2rem;
	}
	.filters button {
		padding: 0.15rem 0.45rem;
		font-size: 0.72rem;
		font-weight: 600;
		border-radius: 6px;
	}
	.filters button.on {
		background: var(--ink);
		color: #fff;
		border-color: var(--ink);
	}
	.empty {
		font-size: 0.82rem;
		color: var(--muted);
		margin: 0.4rem 0;
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
		max-height: 46vh;
		overflow-y: auto;
		padding-right: 0.2rem;
	}
	li {
		border: 1px solid var(--line);
		border-left: 4px solid var(--c);
		border-radius: 7px;
		background: #fff;
		animation: slidein 0.35s ease-out;
	}
	@keyframes slidein {
		from {
			opacity: 0;
			transform: translateY(-6px);
		}
	}
	li.plan {
		--c: var(--plan);
	}
	li.ist {
		--c: var(--ist);
	}
	li.alarm {
		--c: var(--alarm);
		background: #fff7f7;
	}
	li.info {
		--c: #94a3b8;
	}
	.item {
		all: unset;
		cursor: pointer;
		display: flex;
		flex-direction: column;
		gap: 0.1rem;
		padding: 0.4rem 0.55rem;
		width: 100%;
		box-sizing: border-box;
	}
	.item:focus-visible {
		outline: 2px solid var(--plan);
	}
	.route {
		display: flex;
		align-items: center;
		gap: 0.25rem;
		font-size: 0.74rem;
		color: var(--c);
	}
	.arrow {
		color: var(--muted);
	}
	.time {
		margin-left: auto;
		color: var(--muted);
		font-weight: 500;
		font-variant-numeric: tabular-nums;
	}
	.title {
		font-size: 0.84rem;
		font-weight: 600;
		color: var(--ink);
		line-height: 1.3;
	}
	.meta {
		font-size: 0.72rem;
		color: var(--muted);
	}
	.kind {
		color: var(--c);
		font-weight: 600;
	}
	.detail {
		padding: 0 0.55rem 0.5rem;
		font-size: 0.8rem;
	}
	.detail p {
		margin: 0 0 0.35rem;
	}
	pre {
		margin: 0;
		background: #0f172a;
		color: #e2e8f0;
		padding: 0.55rem 0.65rem;
		border-radius: 6px;
		font-size: 0.7rem;
		line-height: 1.4;
		overflow-x: auto;
		max-height: 260px;
	}
</style>
