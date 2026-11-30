<script lang="ts">
	import { demo, type MsgKind, type NodeId } from '#lib/sim/demo.svelte.ts';
	import { onMount } from 'svelte';

	interface Props {
		compact?: boolean;
	}
	let { compact = false }: Props = $props();

	const CX = 165;
	const TOP = 60;
	const H = 64;
	const hw = (y: number) => 40 + (y - TOP) * 0.38;

	const LAYERS = [
		{ id: 'ERP', label: 'ERP', level: 'Ebene 4', name: 'Unternehmensleitebene', horizon: 'Monate · Wochen · Tage', color: 'var(--erp)' },
		{ id: 'MES', label: 'MES', level: 'Ebene 3', name: 'Betriebsleitebene', horizon: 'Schichten · Stunden · Minuten', color: 'var(--mes)' },
		{ id: 'SCADA', label: 'SCADA / HMI', level: 'Ebene 2', name: 'Prozessleitebene', horizon: 'Minuten · Sekunden', color: 'var(--shop)' },
		{ id: 'SPS', label: 'SPS', level: 'Ebene 1', name: 'Steuerungsebene', horizon: 'Sekunden · Millisek.', color: 'var(--shop)' },
		{ id: 'FELD', label: 'Sensoren / Aktoren', level: 'Ebene 0', name: 'Feldebene', horizon: 'Millisekunden', color: 'var(--feld)' }
	] as const;

	const layerPoly = (i: number) => {
		const y1 = TOP + i * H;
		const y2 = y1 + H;
		return `${CX - hw(y1)},${y1} ${CX + hw(y1)},${y1} ${CX + hw(y2)},${y2} ${CX - hw(y2)},${y2}`;
	};

	const POS: Record<NodeId, { x: number; y: number }> = {
		APS: { x: CX, y: 24 },
		KUNDE: { x: 34, y: 24 },
		SC: { x: 296, y: 24 },
		ERP: { x: CX, y: TOP + H * 0.5 },
		MES: { x: CX, y: TOP + H * 1.5 },
		SCADA: { x: CX, y: TOP + H * 2.5 },
		SPS: { x: CX, y: TOP + H * 3.5 },
		FELD: { x: CX, y: TOP + H * 4.5 }
	};

	const COLOR: Record<MsgKind, string> = {
		plan: 'var(--plan)',
		ist: 'var(--ist)',
		alarm: 'var(--alarm)',
		info: '#94a3b8'
	};

	const DUR = 1100;
	let now = $state(performance.now());
	interface Ambient {
		id: number;
		from: NodeId;
		to: NodeId;
		kind: MsgKind;
		born: number;
	}
	let ambient = $state<Ambient[]>([]);
	let ambSeq = 0;
	let lastAmb = 0;

	onMount(() => {
		let raf = 0;
		const loop = (ts: number) => {
			now = ts;
			if (demo.running && ts - lastAmb > 260) {
				lastAmb = ts;
				const pairs: [NodeId, NodeId, MsgKind][] = [
					['FELD', 'SPS', 'ist'],
					['SPS', 'SCADA', 'ist'],
					['SPS', 'MES', 'ist'],
					['SCADA', 'MES', 'ist'],
					['SPS', 'FELD', 'plan']
				];
				const p = pairs[Math.floor(Math.random() * pairs.length)];
				ambient = [...ambient.filter((a) => ts - a.born < 700), { id: ++ambSeq, from: p[0], to: p[1], kind: p[2], born: ts }];
			}
			raf = requestAnimationFrame(loop);
		};
		raf = requestAnimationFrame(loop);
		return () => cancelAnimationFrame(raf);
	});

	function lane(kind: MsgKind, from: NodeId, to: NodeId) {
		const a = POS[from];
		const b = POS[to];
		const vertical = Math.abs(a.y - b.y) > 20 && Math.abs(a.x - b.x) < 5;
		if (!vertical) return 0;
		return kind === 'plan' ? -16 : kind === 'info' ? 0 : 16;
	}

	const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

	function pos(from: NodeId, to: NodeId, kind: MsgKind, born: number, dur = DUR) {
		const t = Math.min(1, Math.max(0, (now - born) / dur));
		const a = POS[from];
		const b = POS[to];
		const off = lane(kind, from, to);
		const e = ease(t);
		return { x: a.x + off + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e, t };
	}

	let packets = $derived(demo.messages.slice(0, 12).filter((m) => now - m.born < DUR && now >= m.born));

	let activeNodes = $derived.by(() => {
		const s = new Set<string>();
		for (const m of demo.messages.slice(0, 12)) {
			const age = now - m.born;
			if (age < DUR + 600) {
				s.add(m.from);
				if (age > DUR * 0.8) s.add(m.to);
			}
		}
		return s;
	});

	let alarmNodes = $derived.by(() => {
		const s = new Set<string>();
		if (demo.activeDisturbance) {
			s.add('FELD');
			s.add('SPS');
			s.add('SCADA');
			s.add('MES');
		}
		return s;
	});

	let counts = $derived.by(() => {
		let plan = 0;
		let ist = 0;
		let alarm = 0;
		for (const m of demo.messages) {
			if (m.kind === 'plan') plan++;
			else if (m.kind === 'ist') ist++;
			else if (m.kind === 'alarm') alarm++;
		}
		return { plan, ist, alarm };
	});
</script>

<div class="pyr" class:compact>
	<svg viewBox="0 0 480 392" role="img" aria-label="Automatisierungspyramide nach ISA-95 mit Datenflüssen">
		<defs>
			<marker id="arr-plan" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
				<path d="M0,0 L10,5 L0,10 z" fill="var(--plan)" opacity="0.5" />
			</marker>
			<marker id="arr-ist" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
				<path d="M0,0 L10,5 L0,10 z" fill="var(--ist)" opacity="0.5" />
			</marker>
			<filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
				<feGaussianBlur stdDeviation="3" result="b" />
				<feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
			</filter>
		</defs>

		<!-- APS-Band: unternehmensübergreifend -->
		<rect x="8" y="6" width="318" height="36" rx="18" fill="var(--aps-soft)" stroke="var(--aps)" stroke-dasharray="4 3" opacity="0.9" />
		<text x="167" y="52" text-anchor="middle" class="cap" fill="var(--aps)">unternehmensübergreifend</text>

		<!-- Ebenen -->
		{#each LAYERS as l, i (l.id)}
			<polygon
				points={layerPoly(i)}
				fill={`color-mix(in srgb, ${l.color} ${alarmNodes.has(l.id) ? 22 : 10}%, white)`}
				stroke={`color-mix(in srgb, ${l.color} 45%, white)`}
				stroke-width="1.2"
			/>
			<g class="legend" transform={`translate(338, ${TOP + i * H + 24})`}>
				<text class="lv" fill={l.color}>{l.level}</text>
				<text class="ln" y="13">{l.name}</text>
				<text class="lh" y="25">{l.horizon}</text>
			</g>
		{/each}
		<g class="legend" transform="translate(338, 18)">
			<text class="lv" fill="var(--aps)">Ebene 4 (Planung)</text>
			<text class="ln" y="13">Supply-Chain-Netzwerk</text>
			<text class="lh" y="25">Monate · Wochen · Tage</text>
		</g>

		<!-- Spuren: links Plandaten nach unten, rechts Ist-Daten nach oben -->
		{#each [0, 1, 2, 3] as i (i)}
			<line x1={CX - 16} y1={TOP + H * (i + 0.5) + 13} x2={CX - 16} y2={TOP + H * (i + 1.5) - 13} stroke="var(--plan)" stroke-opacity="0.25" stroke-width="2" marker-end="url(#arr-plan)" />
			<line x1={CX + 16} y1={TOP + H * (i + 1.5) - 13} x2={CX + 16} y2={TOP + H * (i + 0.5) + 13} stroke="var(--ist)" stroke-opacity="0.25" stroke-width="2" marker-end="url(#arr-ist)" />
		{/each}
		<line x1={CX - 16} y1={37} x2={CX - 16} y2={TOP + H * 0.5 - 13} stroke="var(--plan)" stroke-opacity="0.25" stroke-width="2" marker-end="url(#arr-plan)" />
		<line x1={CX + 16} y1={TOP + H * 0.5 - 13} x2={CX + 16} y2={37} stroke="var(--ist)" stroke-opacity="0.25" stroke-width="2" marker-end="url(#arr-ist)" />
		<line x1="58" y1="24" x2="130" y2="24" stroke="#94a3b8" stroke-opacity="0.4" stroke-width="1.5" stroke-dasharray="3 3" />
		<line x1="200" y1="24" x2="262" y2="24" stroke="#94a3b8" stroke-opacity="0.4" stroke-width="1.5" stroke-dasharray="3 3" />

		<!-- Knoten -->
		{#each Object.entries(POS) as [id, p] (id)}
			{@const isLayer = ['ERP', 'MES', 'SCADA', 'SPS', 'FELD'].includes(id)}
			{@const label =
				id === 'APS' ? 'APS' : id === 'KUNDE' ? 'Kunde' : id === 'SC' ? 'Netzwerk' : LAYERS.find((l) => l.id === id)!.label}
			{@const color =
				id === 'APS'
					? 'var(--aps)'
					: id === 'KUNDE' || id === 'SC'
						? '#64748b'
						: LAYERS.find((l) => l.id === id)!.color}
			{@const w = label.length * 6.6 + 22}
			<g
				class="node"
				class:active={activeNodes.has(id)}
				class:alarm={alarmNodes.has(id) && isLayer}
				transform={`translate(${p.x}, ${p.y})`}
			>
				<rect x={-w / 2} y="-11" width={w} height="22" rx="11" fill="white" stroke={color} stroke-width="1.6" />
				<text text-anchor="middle" y="4" fill={color}>{label}</text>
			</g>
		{/each}

		<!-- Hintergrund-Signale der Feldebene -->
		{#each ambient as a (a.id)}
			{@const q = pos(a.from, a.to, a.kind, a.born, 650)}
			{#if q.t < 1}
				<circle cx={q.x + (a.kind === 'plan' ? -4 : 4)} cy={q.y} r="2.3" fill={COLOR[a.kind]} opacity={0.55 * (1 - q.t * 0.6)} />
			{/if}
		{/each}

		<!-- Nachrichten-Pakete -->
		{#each packets as m (m.id)}
			{@const q = pos(m.from, m.to, m.kind, m.born)}
			<g transform={`translate(${q.x}, ${q.y})`} filter="url(#glow)">
				<rect x="-9" y="-6" width="18" height="12" rx="3" fill={COLOR[m.kind]} />
				<path d="M-9,-6 L0,1 L9,-6" fill="none" stroke="white" stroke-width="1.3" />
			</g>
		{/each}
	</svg>

	{#if !compact}
		<div class="keys">
			<span><i style="background: var(--plan)"></i>Plandaten ↓ <b>{counts.plan}</b></span>
			<span><i style="background: var(--ist)"></i>Ist-Daten ↑ <b>{counts.ist}</b></span>
			<span><i style="background: var(--alarm)"></i>Alarme <b>{counts.alarm}</b></span>
			<span class="sig" title="Signale zwischen Feld, SPS, SCADA und MES (OPC UA)">⚡ Maschinensignale <b>{demo.signals.toLocaleString('de-DE')}</b></span>
		</div>
	{/if}
</div>

<style>
	.pyr svg {
		width: 100%;
		height: auto;
		display: block;
		overflow: visible;
	}
	text {
		font-size: 11px;
		font-weight: 700;
	}
	.cap {
		font-size: 8.5px;
		font-weight: 600;
		letter-spacing: 0.04em;
		text-transform: uppercase;
	}
	.legend .lv {
		font-size: 11.5px;
		font-weight: 700;
	}
	.legend .ln {
		font-size: 10.5px;
		font-weight: 600;
		fill: var(--ink-2);
	}
	.legend .lh {
		font-size: 9.5px;
		font-weight: 500;
		fill: var(--muted);
	}
	.node rect {
		transition: fill 0.3s;
	}
	.node.active rect {
		fill: #fffbe6;
		stroke-width: 2.6;
	}
	.node.alarm rect {
		fill: #fee2e2;
		animation: blink 0.9s infinite;
	}
	@keyframes blink {
		50% {
			fill: #fecaca;
		}
	}
	.keys {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem 0.9rem;
		font-size: 0.78rem;
		color: var(--ink-2);
		margin-top: 0.4rem;
	}
	.keys i {
		display: inline-block;
		width: 10px;
		height: 10px;
		border-radius: 2px;
		margin-right: 0.3rem;
		vertical-align: -1px;
	}
	.keys b {
		font-variant-numeric: tabular-nums;
	}
	.sig {
		color: var(--shop);
	}
</style>
