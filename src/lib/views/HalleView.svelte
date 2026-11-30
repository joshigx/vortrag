<script lang="ts">
	import { onMount } from 'svelte';
	import AppWindow from '#lib/components/AppWindow.svelte';
	import ShiftControls from '#lib/components/ShiftControls.svelte';
	import { COLORS, PRODUCTS, type ColorId } from '#lib/sim/data.ts';
	import { DISTURBANCES, demo } from '#lib/sim/demo.svelte.ts';
	import { STAGES, cycleTime, type Machine } from '#lib/sim/mes.ts';

	let mes = $derived(demo.mes);
	let noise = $state(0);
	onMount(() => {
		const id = setInterval(() => (noise = Math.random()), 450);
		return () => clearInterval(id);
	});

	const r = (base: number, spread: number) => base + (Math.random() - 0.5) * 2 * spread;

	function sensors(m: Machine, i: number): { k: string; v: string; bad?: boolean }[] {
		void noise; // neu berechnen, wenn sich das Rauschen ändert
		const on = m.status === 'läuft';
		const down = m.status === 'störung';
		if (i === 0)
			return [
				{ k: 'Schweißstrom', v: `${on ? r(186, 4).toFixed(0) : '0'} A`, bad: down },
				{ k: 'Drahtvorschub', v: `${on ? r(8.2, 0.1).toFixed(1) : down ? '0,0' : '0,0'} m/min`, bad: down },
				{ k: 'Schutzgas', v: `${on ? r(14, 0.3).toFixed(1) : '0,0'} l/min` }
			];
		if (i === 1)
			return [
				{ k: 'Pumpendruck P2', v: `${down ? r(0.4, 0.05).toFixed(2) : r(3.2, 0.04).toFixed(2)} bar`, bad: down },
				{ k: 'Ofentemperatur', v: `${r(180, 1.2).toFixed(1)} °C` },
				{ k: 'Farbe (Rezept)', v: m.color ? COLORS[m.color as ColorId].name : '—' }
			];
		return [
			{ k: 'Drehmoment', v: `${down ? r(4.1, 0.1).toFixed(1) : on ? r(6.0, 0.15).toFixed(1) : '0,0'} Nm`, bad: down },
			{ k: 'Schraubfälle OK', v: `${m.count * 8}` },
			{ k: 'Taktband', v: on ? '0,5 m/s' : 'Stopp' }
		];
	}

	function bits(m: Machine) {
		return [
			{ a: 'Q0.0', k: 'Läuft', on: m.status === 'läuft' },
			{ a: 'Q0.1', k: 'Rüsten', on: m.status === 'rüstet' },
			{ a: 'I0.3', k: 'Teil da', on: m.unitRemaining > 0 },
			{ a: 'M10.0', k: 'Störung', on: m.status === 'störung', alarm: true }
		];
	}

	function buffer(stage: number) {
		if (!mes) return [];
		const units: ColorId[] = [];
		for (const f of mes.fas) {
			const n = stage === 3 ? f.done[2] : f.done[stage - 1] - f.started[stage];
			for (let k = 0; k < n; k++) units.push(f.color);
		}
		return units;
	}

	let finished = $derived(buffer(3));

	function progress(m: Machine, i: number) {
		const fa = mes?.fas[m.faIdx];
		if (!fa || m.unitRemaining <= 0) return 0;
		return 1 - m.unitRemaining / cycleTime(i, fa.product);
	}
</script>

<AppWindow title="SCADA / HMI" subtitle="Halle 2 · Linie 1 · Ebenen 0–2: Sensoren/Aktoren · SPS · Prozessvisualisierung" accent="var(--shop)" dark>
	{#if !mes}
		<div class="empty">
			<p>Die Linie steht. Erst wenn das ERP Fertigungsaufträge freigibt und das MES sie an die Steuerungen verteilt, gibt es hier etwas zu tun.</p>
		</div>
	{:else}
		<div class="top">
			<ShiftControls dark />
			<div class="sig small">
				<span class="led on"></span>
				OPC-UA-Verbindung zum MES aktiv · bisher <b>{demo.signals.toLocaleString('de-DE')}</b> Signale übertragen
			</div>
		</div>

		<div class="linewrap">
		<div class="line">
			<div class="src">
				<span class="lbl">Rohteile</span>
				<span class="big">∞</span>
			</div>
			{#each STAGES as st, i (st.id)}
				{@const m = mes.machines[i]}
				{@const fa = mes.fas[m.faIdx]}
				<div class="conv">
					{#if i > 0}
						{@const buf = buffer(i)}
						<div class="buf" title="Puffer vor {st.short}">
							{#each buf.slice(0, 24) as c, k (k)}<i style:background={COLORS[c].hex}></i>{/each}
							{#if buf.length > 24}<span>+{buf.length - 24}</span>{/if}
						</div>
						<span class="bl">Puffer {buf.length}</span>
					{:else}
						<span class="arrow">➜</span>
					{/if}
				</div>
				<div class="st {m.status === 'störung' ? 'down' : m.status === 'läuft' ? 'run' : m.status === 'rüstet' ? 'setup' : 'idle'}">
					<div class="sh">
						<span class="lamp"></span>
						<b>{st.name}</b>
					</div>
					<div class="plc mono">{st.sps}</div>
					<div class="inbuf mono">
						{#if i > 0}Puffer davor: {buffer(i).length}{:else}Rohteile: ∞{/if}
						{#if i === 2} · Fertig: {finished.length}{/if}
					</div>
					<div class="unit">
						<div class="frame" style:background={fa && m.unitRemaining > 0 ? COLORS[fa.color].hex : 'transparent'}></div>
						<div class="cyc"><i style:width={`${progress(m, i) * 100}%`}></i></div>
					</div>
					<div class="cnt mono">Zähler: {m.count} {fa ? `· ${PRODUCTS[fa.product].short}` : ''}</div>
					<div class="bits mono">
						{#each bits(m) as b (b.a)}
							<span class:on={b.on} class:alarm={b.alarm && b.on}><i></i>{b.a} {b.k}</span>
						{/each}
					</div>
					<table class="sens mono">
						<tbody>
							{#each sensors(m, i) as s (s.k)}
								<tr class:bad={s.bad}><td>{s.k}</td><td>{s.v}</td></tr>
							{/each}
						</tbody>
					</table>
					{#if m.alarm}
						<div class="alarmtxt">ALARM {DISTURBANCES[st.id].code}: {m.alarm}</div>
					{/if}
					<button
						class="fault"
						class:pulse={demo.step === 8 && st.id === 'paint' && !demo.activeDisturbance}
						disabled={mes.ended || !!demo.activeDisturbance}
						onclick={() => demo.disturb(st.id)}
					>
						⚡ Störung auslösen
					</button>
				</div>
			{/each}
			<div class="conv">
				<div class="buf" title="Fertigwaren">
					{#each finished.slice(-24) as c, k (k)}<i style:background={COLORS[c].hex}></i>{/each}
				</div>
				<span class="bl">Fertig {finished.length}</span>
			</div>
		</div>
		</div>

		<div class="explain">
			<div>
				<b>Ebene 0 – Feld:</b> Sensoren (Druck, Temperatur, Strom, Kamera) und Aktoren (Pumpen, Roboterachsen) liefern Messwerte im Millisekundentakt.
			</div>
			<div>
				<b>Ebene 1 – SPS:</b> Steuert die Maschine zyklisch (ca. 10 ms) und setzt Bits wie „Läuft“, „Störung“, „Teil fertig“.
			</div>
			<div>
				<b>Ebene 2 – SCADA/HMI:</b> Visualisiert den Prozess für die Werker – diese Ansicht. Alarme erscheinen hier zuerst.
			</div>
			<div class="hl">
				<b>Und das ERP?</b> Mit Tausenden Signalen pro Minute kann das ERP nichts anfangen. Das <b style="color: #fdba74">MES</b> verdichtet sie zu
				Stückzahlen, Zeiten, Ausschuss und Störmeldungen – und meldet nur das Relevante weiter.
			</div>
		</div>
	{/if}
</AppWindow>

<style>
	.empty p {
		color: #94a3b8;
		margin: 0.5rem 0;
	}
	.top {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 1rem;
		flex-wrap: wrap;
	}
	.sig {
		color: #94a3b8;
		display: flex;
		align-items: center;
		gap: 0.4rem;
	}
	.sig b {
		color: #5eead4;
		font-variant-numeric: tabular-nums;
	}
	.led {
		width: 9px;
		height: 9px;
		border-radius: 50%;
		background: #22c55e;
		box-shadow: 0 0 8px #22c55e;
	}
	.linewrap {
		container-type: inline-size;
	}
	.inbuf {
		display: none;
		font-size: 0.72rem;
		color: #94a3b8;
	}
	@container (max-width: 820px) {
		.line {
			display: grid !important;
			grid-template-columns: repeat(3, minmax(0, 1fr));
			gap: 0.5rem !important;
		}
		.src,
		.conv {
			display: none !important;
		}
		.st {
			min-width: 0 !important;
		}
		.inbuf {
			display: block;
		}
	}
	@container (max-width: 520px) {
		.line {
			grid-template-columns: 1fr;
		}
	}
	.line {
		display: flex;
		align-items: stretch;
		gap: 0.3rem;
		overflow-x: auto;
		padding-bottom: 0.4rem;
	}
	.src {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		color: #94a3b8;
		min-width: 44px;
	}
	.src .big {
		font-size: 1.6rem;
		color: #cbd5e1;
	}
	.lbl,
	.bl {
		font-size: 0.7rem;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		color: #94a3b8;
	}
	.conv {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.3rem;
		min-width: 54px;
		max-width: 84px;
	}
	.arrow {
		color: #475569;
		font-size: 1.4rem;
	}
	.buf {
		display: flex;
		flex-wrap: wrap;
		gap: 2px;
		justify-content: center;
		align-content: flex-end;
		min-height: 40px;
		width: 100%;
		max-width: 80px;
		border-bottom: 3px solid #334155;
		padding-bottom: 3px;
	}
	.buf i {
		width: 9px;
		height: 9px;
		border-radius: 2px;
		border: 1px solid rgb(255 255 255 / 0.25);
	}
	.buf span {
		font-size: 0.65rem;
		color: #94a3b8;
	}
	.st {
		--c: #64748b;
		flex: 1 1 180px;
		min-width: 172px;
		background: #111a2e;
		border: 1px solid #1e293b;
		border-top: 4px solid var(--c);
		border-radius: 10px;
		padding: 0.6rem 0.7rem;
		display: flex;
		flex-direction: column;
		gap: 0.4rem;
	}
	.st.run {
		--c: #22c55e;
	}
	.st.setup {
		--c: #f59e0b;
	}
	.st.down {
		--c: #ef4444;
		background: #2a1215;
		border-color: #7f1d1d;
	}
	.sh {
		display: flex;
		align-items: center;
		gap: 0.45rem;
	}
	.lamp {
		width: 12px;
		height: 12px;
		border-radius: 50%;
		background: var(--c);
		box-shadow: 0 0 10px var(--c);
	}
	.st.down .lamp {
		animation: flash 0.5s infinite alternate;
	}
	@keyframes flash {
		to {
			opacity: 0.2;
		}
	}
	.plc {
		font-size: 0.7rem;
		color: #64748b;
	}
	.unit {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
	.frame {
		width: 34px;
		height: 22px;
		border-radius: 4px;
		border: 1.5px dashed #475569;
		transition: background 0.3s;
	}
	.cyc {
		flex: 1;
		height: 6px;
		background: #1e293b;
		border-radius: 3px;
		overflow: hidden;
	}
	.cyc i {
		display: block;
		height: 100%;
		background: var(--c);
	}
	.cnt {
		font-size: 0.78rem;
		color: #cbd5e1;
	}
	.bits {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.15rem 0.5rem;
		font-size: 0.68rem;
		color: #64748b;
	}
	.bits span {
		display: flex;
		align-items: center;
		gap: 0.3rem;
	}
	.bits i {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: #1e293b;
		border: 1px solid #334155;
	}
	.bits span.on {
		color: #86efac;
	}
	.bits span.on i {
		background: #22c55e;
		box-shadow: 0 0 6px #22c55e;
	}
	.bits span.alarm {
		color: #fca5a5;
	}
	.bits span.alarm i {
		background: #ef4444;
		box-shadow: 0 0 6px #ef4444;
	}
	.sens {
		font-size: 0.72rem;
		width: 100%;
	}
	.sens td {
		border: none;
		padding: 0.08rem 0;
		color: #94a3b8;
		background: transparent;
	}
	.sens td:last-child {
		text-align: right;
		color: #5eead4;
	}
	.sens tr.bad td:last-child {
		color: #f87171;
		font-weight: 700;
	}
	.alarmtxt {
		font-size: 0.72rem;
		font-weight: 700;
		color: #fecaca;
		background: #7f1d1d;
		border-radius: 4px;
		padding: 0.2rem 0.4rem;
	}
	.fault {
		background: #1e293b;
		border-color: #7f1d1d;
		color: #fca5a5;
		font-size: 0.8rem;
		--accent: #ef4444;
	}
	.fault:hover:not(:disabled) {
		background: #3b1219;
		border-color: #ef4444;
	}
	.explain {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
		gap: 0.6rem;
		font-size: 0.82rem;
		color: #cbd5e1;
	}
	.explain > div {
		background: #111a2e;
		border: 1px solid #1e293b;
		border-radius: 8px;
		padding: 0.5rem 0.65rem;
	}
	.explain b {
		color: #5eead4;
	}
	.explain .hl {
		border-color: #9a3412;
		background: #1f140c;
	}
	.explain .hl b {
		color: #fdba74;
	}
</style>
