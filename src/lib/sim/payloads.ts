// Beispiel-Nutzdaten für den Datenfluss-Monitor. Bewusst vereinfacht, aber an
// realen Standards orientiert: ISA-95 / B2MML (ERP <-> MES), OPC UA (MES <-> SPS),
// EDI (Kunde -> ERP) und eine CIF-ähnliche Kopplung (ERP <-> APS).

import { COLORS, PRODUCTS, fmtClock, type SalesOrder } from './data.ts';
import type { Fa } from './mes.ts';
import type { Job } from './planning.ts';

const iso = (min: number) => `2026-12-07T${fmtClock(min)}:00`;

export function ediOrder(o: SalesOrder) {
	return `UNH+1+ORDERS:D:96A:UN'
BGM+220+${o.id}+9'
DTM+2:Tag ${o.due}:102'
NAD+BY+${o.customer.replace(/\s/g, '_').toUpperCase()}'
LIN+1++${o.product}-${o.color.toUpperCase()}:SA'
QTY+21:${o.qty}:PCE'
UNT+6+1'`;
}

export function cifOrderTransfer(o: SalesOrder) {
	return JSON.stringify(
		{
			interface: 'CIF (Core Interface)',
			object: 'SalesOrder',
			id: o.id,
			material: `${o.product}-${o.color.toUpperCase()}`,
			quantity: o.qty,
			requestedDate: `Tag ${o.due}`,
			plant: 'HH01'
		},
		null,
		2
	);
}

export function atpQuery() {
	return JSON.stringify(
		{
			request: 'GlobalATP',
			material: 'EBIKE-SCHWARZ',
			quantity: 60,
			requestedDate: 'Tag 3',
			locations: ['HH01 Werk Hamburg', 'KS01 Zentrallager Kassel', 'LE01 Werk Leipzig'],
			rules: ['Lagerbestand', 'Umlagerung zwischen Lokationen', 'Restmenge: Capable-to-Promise über PP/DS']
		},
		null,
		2
	);
}

export function supplierRequest(qty: number, neededBy: number) {
	return JSON.stringify(
		{
			request: 'Lieferanfrage',
			channel: 'Lieferantenportal',
			supplier: 'AkkuTec GmbH',
			material: 'M-350 Akku 500 Wh',
			quantity: qty,
			neededBy: `Tag ${neededBy}`,
			reason: 'Sekundärbedarf aus Stücklistenauflösung'
		},
		null,
		2
	);
}

export function plannedOrders(jobs: { job: Job; day: number }[]) {
	return JSON.stringify(
		{
			interface: 'CIF (Core Interface)',
			object: 'PlannedOrders',
			source: 'APS PP/DS',
			orders: jobs.map(({ job, day }) => ({
				id: job.id,
				salesOrder: job.orderId,
				material: `${job.product}-${job.color.toUpperCase()}`,
				qty: job.qty,
				resource: 'Lackieranlage L2',
				day: `Tag ${day}`
			}))
		},
		null,
		2
	);
}

export function productionSchedule(fas: Fa[]) {
	const reqs = fas
		.map(
			(f, i) => `  <ProductionRequest>
    <ID>${f.id}</ID>
    <Priority>${i + 1}</Priority>
    <SegmentRequirement>
      <ProcessSegmentID>SCHWEISSEN-LACKIEREN-MONTAGE</ProcessSegmentID>
      <MaterialProducedRequirement>
        <MaterialDefinitionID>${f.product}-${f.color.toUpperCase()}</MaterialDefinitionID>
        <Quantity><QuantityString>${f.qty}</QuantityString><UnitOfMeasure>ST</UnitOfMeasure></Quantity>
      </MaterialProducedRequirement>
      <ParameterSpecification><ID>Farbe</ID><Value>${COLORS[f.color].name}</Value></ParameterSpecification>
    </SegmentRequirement>
  </ProductionRequest>`
		)
		.join('\n');
	return `<!-- ISA-95 / B2MML -->
<ProductionSchedule>
  <ID>PS-2026-12-07-HH01</ID>
  <StartTime>${iso(0)}</StartTime>
  <EndTime>${iso(480)}</EndTime>
${reqs}
</ProductionSchedule>`;
}

export function productionPerformance(f: Fa, t: number, final: boolean) {
	return `<!-- ISA-95 / B2MML -->
<ProductionPerformance>
  <ProductionResponse>
    <ID>${f.id}</ID>
    <ProductionRequestID>${f.id}</ProductionRequestID>
    <ResponseState>${final ? 'COMPLETED' : 'RUNNING'}</ResponseState>
    <SegmentResponse>
      <ActualStartTime>${iso(f.actStart ?? 0)}</ActualStartTime>
      ${final ? `<ActualEndTime>${iso(t)}</ActualEndTime>` : `<!-- Stand ${fmtClock(t)} -->`}
      <MaterialProducedActual>
        <MaterialDefinitionID>${f.product}-${f.color.toUpperCase()}</MaterialDefinitionID>
        <Quantity><QuantityString>${f.done[2]}</QuantityString><UnitOfMeasure>ST</UnitOfMeasure></Quantity>
      </MaterialProducedActual>
      <MaterialProducedActual>
        <MaterialUse>Scrap</MaterialUse>
        <Quantity><QuantityString>${f.scrap}</QuantityString><UnitOfMeasure>ST</UnitOfMeasure></Quantity>
      </MaterialProducedActual>
      <MaterialConsumedActual>
        <MaterialDefinitionID>M-100 Rahmenrohr-Set</MaterialDefinitionID>
        <Quantity><QuantityString>${f.started[0]}</QuantityString></Quantity>
      </MaterialConsumedActual>
    </SegmentResponse>
  </ProductionResponse>
</ProductionPerformance>`;
}

export function opcuaWrite(node: string, value: string | number) {
	return JSON.stringify(
		{ service: 'OPC UA Write', nodeId: `ns=2;s=${node}`, value, statusCode: 'Good' },
		null,
		2
	);
}

export function opcuaNotification(items: Record<string, string | number | boolean>) {
	return JSON.stringify(
		{
			service: 'OPC UA Subscription / DataChangeNotification',
			monitoredItems: Object.entries(items).map(([k, v]) => ({ nodeId: `ns=2;s=${k}`, value: v }))
		},
		null,
		2
	);
}

export function productName(f: { product: keyof typeof PRODUCTS }) {
	return PRODUCTS[f.product].short;
}
