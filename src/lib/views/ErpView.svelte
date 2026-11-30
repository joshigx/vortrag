<script lang="ts">
	import AppWindow from '#lib/components/AppWindow.svelte';
	import ErpOverload from '#lib/components/ErpOverload.svelte';
	import Planboard from '#lib/components/Planboard.svelte';
	import { COLORS, NEW_ORDER, PRODUCTS } from '#lib/sim/data.ts';
	import { NEW_ID, demo } from '#lib/sim/demo.svelte.ts';

	const CHAIN = ['Bedarf', 'Material', 'Termine', 'Kapazität'];

	let plan = $derived(demo.erpPlan);
	let akku = $derived(demo.material.find((r) => r.id === 'M-350'));
	let akkuShort = $derived(akku?.shortFor.find((s) => s.orderId === NEW_ID));
	let lastConfirmations = $derived(demo.confirmations.slice(0, 4));
</script>

<AppWindow title="ERP" subtitle="Werk Hamburg · Aufträge, Material, Produktion" accent="var(--erp)">
	<!-- 1. Neuer Auftrag -->
	<section class="card">
		<h3>Neuer Kundenauftrag</h3>
		{#if !demo.newOrderEntered}
			<div class="incoming">
				<span class="env" aria-hidden="true">📨</span>
				<div class="what">
					<b>Bestellung eingegangen (EDI)</b>
					<span>{NEW_ORDER.customer} · {NEW_ORDER.qty}× {PRODUCTS[NEW_ORDER.product].name} schwarz · Wunschtermin Tag {NEW_ORDER.due}</span>
				</div>
				<button class="primary pulse" style="--accent: var(--erp)" onclick={() => demo.receiveOrder()}>Auftrag ins ERP übernehmen</button>
			</div>
		{:else}
			<div class="order">
				<span class="swatch" style:background={COLORS.schwarz.hex}></span>
				<b>{NEW_ID}</b>
				<span>{NEW_ORDER.customer} · {NEW_ORDER.qty}× E-Bike schwarz</span>
				<span class="sp"></span>
				{#if demo.confirmed}
					<span class="tag good">Tag {demo.promisedDay} zugesagt ✓ (vom APS geprüft)</span>
				{:else}
					<span class="tag warn">Tag 3 zugesagt – ungeprüft</span>
				{/if}
			</div>
			<p class="small muted note">Das ERP hat nur das Lager in Hamburg (0 Stk) und eine feste Durchlaufzeit von 2 Tagen geprüft.</p>
		{/if}
		<details>
			<summary>Alle {demo.orders.length} Aufträge dieser Woche</summary>
			<div class="scroll-x">
				<table>
					<thead><tr><th>Auftrag</th><th>Kunde</th><th>Material</th><th class="num">Menge</th><th>Termin</th></tr></thead>
					<tbody>
						{#each demo.orders as o (o.id)}
							<tr class:new={o.isNew}>
								<td>{o.id}</td>
								<td>{o.customer}</td>
								<td><span class="swatch" style:background={COLORS[o.color].hex}></span> {PRODUCTS[o.product].short} {COLORS[o.color].name}</td>
								<td class="num">{o.qty}</td>
								<td>Tag {o.due}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</details>
	</section>

	<!-- 2. MRP-Lauf -->
	{#if demo.mrpStage > 0}
		<section class="card">
			<h3>ERP-Planung (MRP-Lauf)</h3>
			<div class="chain">
				{#each CHAIN as c, i (c)}
					<span class="link" class:on={demo.mrpStage > i} class:cur={demo.mrpStage === i + 1}>{i + 1}. {c}</span>
					{#if i < CHAIN.length - 1}<span class="arr">→</span>{/if}
				{/each}
			</div>
			<p class="small muted">Eine Stufe nach der anderen, ohne Rückkopplung – und die Kapazität gilt als unbegrenzt.</p>

			{#if demo.mrpStage >= 5}
				<ul class="problems">
					<li>Lackieranlage an {plan.overloadDays.length} Tagen überlastet (bis {plan.maxLoadPct} %)</li>
					{#if akkuShort}
						<li>{akkuShort.qty} Akkus fehlen für {NEW_ID} – Nachschub laut Stammdaten erst Tag {1 + (akku?.wbz ?? 0)}</li>
					{/if}
					<li>Der zugesagte Liefertermin (Tag 3) wird trotzdem nicht korrigiert</li>
				</ul>
				<Planboard {plan} highlight={NEW_ID} />
				<ErpOverload {plan} />
				{#if !demo.confirmed}
					<div class="cta">
						<span>Das ERP kann diese Konflikte nicht selbst auflösen.</span>
						<button class="primary" style="--accent: var(--aps)" onclick={() => demo.goto('aps')}>Mit dem APS lösen →</button>
					</div>
				{/if}
			{/if}
		</section>
	{/if}

	<!-- 3. Fertigung -->
	{#if demo.mes}
		<section class="card">
			<h3>Fertigungsaufträge Montag <span class="tag">vom APS geplant, ans MES freigegeben</span></h3>
			<div class="scroll-x">
				<table>
					<thead><tr><th>FA</th><th>Kundenauftrag</th><th>Material</th><th>Status</th><th class="num">Gut / Soll</th></tr></thead>
					<tbody>
						{#each demo.mes.fas as f (f.id)}
							<tr>
								<td><b>{f.id}</b></td>
								<td>{f.orderId}</td>
								<td><span class="swatch" style:background={COLORS[f.color].hex}></span> {PRODUCTS[f.product].short} {COLORS[f.color].name}</td>
								<td>
									<span class="tag" class:good={f.status === 'fertig'} class:warn={f.status === 'in Arbeit'} class:bad={f.status === 'Rest offen'}>
										{f.status}
									</span>
								</td>
								<td class="num">{f.done[2]} / {f.qty}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
			<h4>Letzte Rückmeldungen vom MES <span class="ist">Ist-Daten ↑</span></h4>
			{#if lastConfirmations.length === 0}
				<p class="small muted">Noch keine – die Schicht hat noch nicht begonnen.</p>
			{:else}
				<ul class="conf">
					{#each lastConfirmations as c (c.id)}
						<li><span class="mono">{c.time}</span> <b>{c.fa}</b> {c.text}{c.type === 'Fertig' || c.type === 'Zwischen' ? ` · ${c.good} gut${c.scrap ? `, ${c.scrap} Ausschuss` : ''}` : ''}</li>
					{/each}
				</ul>
			{/if}
		</section>
	{/if}
</AppWindow>

<style>
	.incoming {
		display: flex;
		align-items: center;
		gap: 0.9rem;
		flex-wrap: wrap;
		background: var(--erp-soft);
		border: 1px dashed color-mix(in srgb, var(--erp) 45%, white);
		border-radius: 10px;
		padding: 0.8rem 1rem;
	}
	.env {
		font-size: 1.8rem;
	}
	.what {
		display: flex;
		flex-direction: column;
		flex: 1;
		min-width: 220px;
	}
	.incoming button {
		font-size: 1rem;
		padding: 0.6rem 1.1rem;
	}
	.order {
		display: flex;
		align-items: center;
		gap: 0.55rem;
		flex-wrap: wrap;
		font-size: 0.95rem;
	}
	.sp {
		flex: 1;
	}
	.note {
		margin: 0.35rem 0 0;
	}
	details {
		margin-top: 0.7rem;
		font-size: 0.85rem;
	}
	summary {
		cursor: pointer;
		color: var(--muted);
		font-weight: 600;
	}
	details table {
		margin-top: 0.4rem;
	}
	tr.new td {
		background: var(--aps-soft);
		font-weight: 600;
	}
	.chain {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		flex-wrap: wrap;
	}
	.link {
		border: 1.5px solid var(--line-2);
		border-radius: 999px;
		padding: 0.25rem 0.75rem;
		font-weight: 700;
		font-size: 0.88rem;
		color: var(--muted);
		background: #fff;
		transition: all 0.3s;
	}
	.link.on {
		border-color: var(--erp);
		color: var(--erp);
	}
	.link.cur {
		background: var(--erp);
		color: #fff;
	}
	.arr {
		color: var(--muted);
	}
	.problems {
		list-style: none;
		margin: 0.6rem 0 0.9rem;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
		animation: appear 0.4s ease-out;
	}
	.problems li {
		background: var(--bad-soft);
		color: var(--bad);
		border-radius: 7px;
		padding: 0.35rem 0.6rem;
		font-weight: 600;
		font-size: 0.92rem;
	}
	.problems li::before {
		content: '✗ ';
		font-weight: 800;
	}
	@keyframes appear {
		from {
			opacity: 0;
			transform: translateY(6px);
		}
	}
	.cta {
		margin-top: 0.8rem;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.8rem;
		flex-wrap: wrap;
		font-weight: 600;
	}
	h4 {
		margin: 0.9rem 0 0.4rem;
		font-size: 0.9rem;
	}
	.ist {
		color: var(--ist);
		font-size: 0.78rem;
		margin-left: 0.3rem;
	}
	.conf {
		list-style: none;
		margin: 0;
		padding: 0;
		font-size: 0.86rem;
		display: flex;
		flex-direction: column;
		gap: 0.2rem;
	}
	.conf li {
		border-left: 3px solid var(--ist);
		padding: 0.15rem 0.5rem;
		background: color-mix(in srgb, var(--good-soft) 50%, white);
	}
</style>
