/* Copy-paste integration code per stack. Real values: this NoosGuard origin
   and the business's publishable key. The secret key is always a placeholder
   (it is shown once, when created). Kept in sync with sdk/node/README.md. */

export type Stack = 'node' | 'next' | 'php' | 'python';

export interface Guide {
  install: string;
  browser: string;
  server: string;
  page: string;
  webhook: string;
}

const browserTag = (origin: string, pk: string) =>
  `<script src="${origin}/sdk/noosguard.js" data-key="${pk}" async></script>`;

const pageCall = `// In your checkout page, right before you charge the card:
const { verdict } = await NoosGuard.checkout({
  start: '/api/noosguard/start',
  enroll: '/api/noosguard/enroll',
  decide: '/api/noosguard/decide',
  status: '/api/noosguard/status',
  body: { orderId },               // your server looks up amount + customer
});
if (verdict === 'ALLOW') payNow();              // PayPal, Stripe, OnePay…
else if (verdict === 'HOLD') showUnderReview(); // a webhook tells you the outcome
else showDeclined();`;

export function guide(stack: Stack, origin: string, pk: string, mode: 'test' | 'live'): Guide {
  const secretVar = `NOOSGUARD_API_KEY=ngk_${mode}_…   # from API & webhook`;
  const tgz = `${origin}/sdk/noosguard-node-1.3.0.tgz`;
  if (stack === 'node' || stack === 'next') {
    const route = (name: string, body: string) =>
      stack === 'next'
        ? `// app/api/noosguard/${name}/route.ts
export async function POST(req: Request) {
  const body = await req.json();
${body.replace(/res\.json\(/g, 'return Response.json(').replace(/^/gm, '  ')}
}`
        : `app.post('/api/noosguard/${name}', async (req, res) => {
  const body = req.body;
${body.replace(/^/gm, '  ')}
});`;
    return {
      install: `npm i ${tgz}\n\n# .env (server only)\n${secretVar}\nNOOSGUARD_URL=${origin}\nNOOSGUARD_WEBHOOK_SECRET=whsec_…`,
      browser: browserTag(origin, pk),
      server: `import { NoosGuard } from '@noosguard/node';
const ng = new NoosGuard({ apiKey: process.env.NOOSGUARD_API_KEY, baseUrl: process.env.NOOSGUARD_URL });

${route(
  'start',
  `// Amount and customer come from YOUR database, never from the browser.
const order = await db.orders.find(body.orderId);
const customerRef = \`user:\${order.customerId}\`;
const start = await ng.checkout.start({
  orderRef: order.number, amountCents: order.totalCents, currency: order.currency,
  customerRef, deviceRef: body.deviceRef,
});
await db.orders.update(order.id, { noosguardSession: start.sessionId });
res.json({ ...start, scope: \`shop:\${customerRef}\` });`,
)}

${route(
  'enroll',
  `const s = await ng.sessions.get(body.sessionId);
res.json(await ng.devices.enroll(s.customerRef, body.publicJwk));`,
)}

${route('decide', `res.json(await ng.checkout.complete(body.sessionId, body.action, body.signature));`)}

${route('status', `res.json(await ng.checkout.status(body.sessionId));`)}`,
      page: `${pageCall}

// On the server, before capturing money, re-check:
// (await ng.sessions.get(order.noosguardSession)).verdict === 'ALLOW'`,
      webhook:
        stack === 'next'
          ? `// app/api/noosguard/webhook/route.ts
export async function POST(req: Request) {
  const raw = await req.text();
  let event;
  try {
    event = ng.webhooks.verify(raw, req.headers.get('x-noosguard-signature'), process.env.NOOSGUARD_WEBHOOK_SECRET!);
  } catch {
    return new Response('bad signature', { status: 400 });
  }
  if (event.event === 'session.released') await captureOrder(event.data.orderRef);
  if (event.event === 'session.rejected') await cancelOrder(event.data.orderRef);
  return new Response('ok');
}`
          : `app.post('/webhooks/noosguard', express.raw({ type: 'application/json' }), async (req, res) => {
  let event;
  try {
    event = ng.webhooks.verify(req.body, req.get('x-noosguard-signature'), process.env.NOOSGUARD_WEBHOOK_SECRET);
  } catch {
    return res.status(400).send('bad signature');
  }
  if (event.event === 'session.released') await captureOrder(event.data.orderRef);
  if (event.event === 'session.rejected') await cancelOrder(event.data.orderRef);
  res.send('ok');
});`,
    };
  }

  if (stack === 'php') {
    return {
      install: `# No package needed: PHP calls the REST API with curl.\n# .env (server only)\n${secretVar}\nNOOSGUARD_URL=${origin}\nNOOSGUARD_WEBHOOK_SECRET=whsec_…`,
      browser: browserTag(origin, pk),
      server: `<?php
function noosguard(string $method, string $path, ?array $body = null, ?string $idem = null): array {
  $ch = curl_init(getenv('NOOSGUARD_URL') . '/v1' . $path);
  $headers = ['Authorization: Bearer ' . getenv('NOOSGUARD_API_KEY'), 'Content-Type: application/json'];
  if ($idem) $headers[] = 'Idempotency-Key: ' . $idem;
  curl_setopt_array($ch, [CURLOPT_CUSTOMREQUEST => $method, CURLOPT_HTTPHEADER => $headers,
    CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 8,
    CURLOPT_POSTFIELDS => $body === null ? null : json_encode($body)]);
  $out = json_decode(curl_exec($ch), true) ?? [];
  $code = curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
  if ($code >= 400 || $code === 0) throw new RuntimeException($out['error']['message'] ?? 'NoosGuard unavailable');
  return $out;
}

// POST /api/noosguard/start   (amount + customer from YOUR database)
$order = find_order($in['orderId']);
$ref = 'user:' . $order['customer_id'];
$s = noosguard('POST', '/sessions', ['orderRef' => $order['number'], 'amountCents' => $order['total_cents'],
  'currency' => $order['currency'], 'customerRef' => $ref, 'deviceRef' => $in['deviceRef']], 'create:' . $order['number']);
echo json_encode(['sessionId' => $s['session']['id'], 'canonical' => $s['session']['canonical'],
  'device' => $s['device'], 'noosid' => $s['noosid'] ?? ['linked' => false], 'scope' => 'shop:' . $ref,
  'next' => $s['session']['verdict'] === 'DENY' ? 'deny' : (($s['noosid']['linked'] ?? false) ? 'noosid' : 'sign')]);

// POST /api/noosguard/enroll
$s = noosguard('GET', '/sessions/' . urlencode($in['sessionId']));
echo json_encode(noosguard('POST', '/devices/enroll', ['customerRef' => $s['customerRef'], 'publicJwk' => $in['publicJwk']]));

// POST /api/noosguard/decide
$s = noosguard('POST', '/sessions/' . urlencode($in['sessionId']) . '/decide', ['action' => $in['action'], 'signature' => $in['signature']]);
echo json_encode(['verdict' => $s['verdict'], 'reasons' => $s['reasons']]);

// POST /api/noosguard/status
$s = noosguard('GET', '/sessions/' . urlencode($in['sessionId']));
echo json_encode(['verdict' => $s['verdict'], 'review' => $s['review']['status'] ?? null, 'reasons' => $s['reasons']]);`,
      page: pageCall,
      webhook: `<?php
$raw = file_get_contents('php://input');
$t = null; $sigs = [];  // during a secret rotation there is one v1 per valid secret
foreach (explode(',', $_SERVER['HTTP_X_NOOSGUARD_SIGNATURE'] ?? '') as $kv) {
  [$k, $v] = array_pad(explode('=', trim($kv), 2), 2, '');
  if ($k === 't') $t = $v; elseif ($k === 'v1') $sigs[] = $v;
}
$expected = hash_hmac('sha256', $t . '.' . $raw, getenv('NOOSGUARD_WEBHOOK_SECRET'));
$ok = $t !== null && abs(time() - (int)$t) <= 300;
$ok = $ok && count(array_filter($sigs, fn($s) => hash_equals($expected, $s))) > 0;
if (!$ok) { http_response_code(400); exit('bad signature'); }
$event = json_decode($raw, true);
if ($event['event'] === 'session.released') capture_order($event['data']['orderRef']);
if ($event['event'] === 'session.rejected') cancel_order($event['data']['orderRef']);
echo 'ok';`,
    };
  }

  return {
    install: `pip install requests\n\n# .env (server only)\n${secretVar}\nNOOSGUARD_URL=${origin}\nNOOSGUARD_WEBHOOK_SECRET=whsec_…`,
    browser: browserTag(origin, pk),
    server: `import os, requests

NG = os.environ["NOOSGUARD_URL"] + "/v1"
AUTH = {"Authorization": "Bearer " + os.environ["NOOSGUARD_API_KEY"]}

def ng(method, path, body=None, idem=None):
    h = dict(AUTH, **({"Idempotency-Key": idem} if idem else {}))
    r = requests.request(method, NG + path, json=body, headers=h, timeout=8)
    if r.status_code >= 400:
        raise RuntimeError(r.json().get("error", {}).get("message", "NoosGuard error"))
    return r.json()

# Flask example
@app.post("/api/noosguard/start")
def start():
    order = find_order(request.json["orderId"])  # amount + customer from YOUR database
    ref = f"user:{order.customer_id}"
    s = ng("POST", "/sessions", {"orderRef": order.number, "amountCents": order.total_cents,
           "currency": order.currency, "customerRef": ref, "deviceRef": request.json.get("deviceRef")},
           idem=f"create:{order.number}")
    linked = (s.get("noosid") or {}).get("linked", False)
    return {"sessionId": s["session"]["id"], "canonical": s["session"]["canonical"], "device": s["device"],
            "noosid": s.get("noosid") or {"linked": False}, "scope": f"shop:{ref}",
            "next": "deny" if s["session"]["verdict"] == "DENY" else ("noosid" if linked else "sign")}

@app.post("/api/noosguard/enroll")
def enroll():
    s = ng("GET", f"/sessions/{request.json['sessionId']}")
    return ng("POST", "/devices/enroll", {"customerRef": s["customerRef"], "publicJwk": request.json["publicJwk"]})

@app.post("/api/noosguard/decide")
def decide():
    s = ng("POST", f"/sessions/{request.json['sessionId']}/decide",
           {"action": request.json["action"], "signature": request.json["signature"]})
    return {"verdict": s["verdict"], "reasons": s["reasons"]}

@app.post("/api/noosguard/status")
def status():
    s = ng("GET", f"/sessions/{request.json['sessionId']}")
    return {"verdict": s["verdict"], "review": (s.get("review") or {}).get("status"), "reasons": s["reasons"]}`,
    page: pageCall,
    webhook: `import hmac, hashlib, time

@app.post("/webhooks/noosguard")
def webhook():
    raw = request.get_data(as_text=True)
    pairs = [x.strip().split("=", 1) for x in request.headers.get("X-NoosGuard-Signature", "").split(",") if "=" in x]
    t = next((v for k, v in pairs if k == "t"), "0")
    sigs = [v for k, v in pairs if k == "v1"]  # one per valid secret during a rotation
    good = hmac.new(os.environ["NOOSGUARD_WEBHOOK_SECRET"].encode(), f"{t}.{raw}".encode(), hashlib.sha256).hexdigest()
    if not any(hmac.compare_digest(good, s) for s in sigs) or abs(time.time() - int(t)) > 300:
        return "bad signature", 400
    event = request.get_json()
    if event["event"] == "session.released": capture_order(event["data"]["orderRef"])
    if event["event"] == "session.rejected": cancel_order(event["data"]["orderRef"])
    return "ok"`,
  };
}
