/* Synthetic payment-event traffic for live demos of NoosAI windows.
   Every event is real input to ng-window-v1, but the traffic itself is
   generated: label it as synthetic whenever it is shown.

   Usage: npx tsx scripts/demo-traffic.ts <scenario> [--url http://localhost:8787] [--key ngk_...]
   Scenarios: flash_sale | decline_cluster | gateway_outage */

const args = process.argv.slice(2);
const scenario = args[0] ?? 'decline_cluster';
const flag = (name: string, fallback: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const url = flag('url', process.env.NOOSGUARD_URL ?? 'http://localhost:8787').replace(/\/$/, '');
const key = flag('key', process.env.NOOSGUARD_API_KEY ?? 'ngk_sbx_amazoo_local_development_only_key');

type Outcome = 'approved' | 'declined' | 'gateway_error';
interface Ev {
  outcome: Outcome;
  deviceRef: string;
  checkoutEndpoint: string;
  signed: boolean;
}

function plan(): Ev[] {
  const out: Ev[] = [];
  if (scenario === 'flash_sale') {
    for (let i = 0; i < 48; i++)
      out.push({ outcome: i % 24 === 5 ? 'declined' : 'approved', deviceRef: `syn-shopper-${i}`, checkoutEndpoint: 'card-gateway', signed: i % 2 === 0 });
  } else if (scenario === 'gateway_outage') {
    for (let i = 0; i < 38; i++)
      out.push({
        outcome: i < 19 ? 'gateway_error' : i < 22 ? 'declined' : 'approved',
        deviceRef: `syn-shopper-${i}`,
        checkoutEndpoint: 'card-gateway',
        signed: i < 8,
      });
  } else {
    // Decline cluster: few devices, several checkout endpoints, repeated rejections.
    for (let i = 0; i < 32; i++)
      out.push({
        outcome: i % 8 < 3 ? 'declined' : 'approved',
        deviceRef: `syn-ring-${i % 3}`,
        checkoutEndpoint: `checkout-${i % 3}`,
        signed: i % 2 === 0,
      });
  }
  return out;
}

const events = plan();
let ok = 0;
for (const e of events) {
  const res = await fetch(`${url}/v1/events`, {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({ ...e, orderRef: `SYNTHETIC-${scenario}` }),
  });
  if (res.ok) ok++;
  else console.error(res.status, await res.text());
}
console.log(`[demo-traffic] sent ${ok}/${events.length} synthetic "${scenario}" events to ${url}. NoosAI evaluates the window on its next cycle (≤ 20 s).`);
