<script lang="ts">
	import { NETWORK, NETWORK_EDGES } from '#lib/sim/data.ts';
	import { ATP_STEPS, demo } from '#lib/sim/demo.svelte.ts';

	const W = 150;
	const H = 54;
	const byId = Object.fromEntries(NETWORK.map((n) => [n.id, n]));
	const KIND = { supplier: 'Lieferant', plant: 'Werk', dc: 'Zentrallager', customer: 'Kunde' } as const;

	let current = $derived(demo.atpStep >= 0 && !demo.atpDone ? ATP_STEPS[demo.atpStep].node : null);

	/** Welche Mengen wurden bereits je Knoten zugeordnet? */
	let allocated = $derived.by(() => {
		const a: Record<string, number> = {};
		const upto = demo.atpDone ? ATP_STEPS.length - 1 : demo.atpStep;
		for (let i = 0; i <= upto && i < ATP_STEPS.length - 1; i++) {
			const s = ATP_STEPS[i];
			if (s.qty > 0) a[s.node] = (a[s.node] ?? 0) + s.qty;
		}
		return a;
	});

	const flowEdges = new Set(['plant-hh>dc', 'plant-l>dc', 'dc>cust', 'sup-akku>plant-hh']);
	function edgeActive(a: string, b: string) {
		if (!flowEdges.has(`${a}>${b}`)) return false;
		if (demo.atpDone) return true;
		const k = demo.atpStep;
		if (a === 'dc' && b === 'cust') return k >= 1;
		if (a === 'plant-l') return k >= 2;
		if (a === 'sup-akku') return k >= 3;
		if (a === 'plant-hh') return k >= 4;
		return false;
	}
</script>

<svg viewBox="0 0 720 262" class="net" role="img" aria-label="Supply-Chain-Netzwerk">
	<defs>
		<marker id="net-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
			<path d="M0,0 L10,5 L0,10 z" fill="#94a3b8" />
		</marker>
		<marker id="net-arr-on" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
			<path d="M0,0 L10,5 L0,10 z" fill="var(--aps)" />
		</marker>
	</defs>
	{#each NETWORK_EDGES as [a, b] (a + b)}
		{@const p = byId[a]}
		{@const q = byId[b]}
		{@const on = edgeActive(a, b)}
		<line
			x1={p.x + W / 2}
			y1={p.y}
			x2={q.x - W / 2 - 4}
			y2={q.y}
			class="edge"
			class:on
			marker-end={on ? 'url(#net-arr-on)' : 'url(#net-arr)'}
		/>
	{/each}

	{#each NETWORK as n (n.id)}
		{@const isCur = current === n.id}
		{@const alloc = allocated[n.id]}
		<g transform={`translate(${n.x - W / 2}, ${n.y - H / 2})`} class="node {n.kind}" class:cur={isCur}>
			<rect width={W} height={H} rx="9" />
			<text x="10" y="17" class="kind">{KIND[n.kind]}</text>
			<text x="10" y="35" class="name">{n.name}</text>
			{#if n.stock !== undefined}
				<text x="10" y="48" class="stock">Bestand E-Bike schwarz: <tspan font-weight="700">{n.stock}</tspan></text>
			{:else if n.note}
				<text x="10" y="48" class="stock">{n.note}</text>
			{/if}
			{#if alloc}
				<g transform={`translate(${W - 8}, -8)`}>
					<circle r="15" class="badge" class:sup={n.kind === 'supplier'} />
					<text text-anchor="middle" y="4" class="badge-t">{alloc}</text>
				</g>
				{#if n.kind === 'supplier'}
					<text x={W - 30} y="-4" text-anchor="end" class="commit">Zusage Tag 2</text>
				{/if}
			{/if}
			{#if n.kind === 'customer' && demo.atpDone}
				<g transform={`translate(${W - 8}, -8)`}>
					<circle r="15" class="badge ok" />
					<text text-anchor="middle" y="5" class="badge-t">✓</text>
				</g>
			{/if}
		</g>
	{/each}
</svg>

<style>
	.net {
		width: 100%;
		height: auto;
		display: block;
	}
	.edge {
		stroke: #cbd5e1;
		stroke-width: 2;
	}
	.edge.on {
		stroke: var(--aps);
		stroke-width: 3;
		stroke-dasharray: 8 6;
		animation: flow 0.8s linear infinite;
	}
	@keyframes flow {
		to {
			stroke-dashoffset: -14;
		}
	}
	.node rect {
		fill: #fff;
		stroke: #cbd5e1;
		stroke-width: 1.5;
		transition:
			stroke 0.3s,
			fill 0.3s;
	}
	.node.plant rect {
		stroke: var(--erp);
	}
	.node.dc rect {
		stroke: #0891b2;
	}
	.node.customer rect {
		stroke: #64748b;
	}
	.node.cur rect {
		fill: var(--aps-soft);
		stroke: var(--aps);
		stroke-width: 3;
		filter: drop-shadow(0 0 6px rgb(124 58 237 / 0.5));
	}
	.kind {
		font-size: 10px;
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		fill: var(--muted);
	}
	.name {
		font-size: 12.5px;
		font-weight: 700;
		fill: var(--ink);
	}
	.stock {
		font-size: 9.5px;
		fill: var(--ink-2);
	}
	.badge {
		fill: var(--aps);
	}
	.badge.sup {
		fill: #0891b2;
	}
	.commit {
		font-size: 10px;
		font-weight: 700;
		fill: #0891b2;
	}
	.badge.ok {
		fill: var(--good);
	}
	.badge-t {
		fill: #fff;
		font-weight: 800;
		font-size: 12px;
	}
</style>
