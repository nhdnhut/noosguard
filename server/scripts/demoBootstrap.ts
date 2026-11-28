/* Populates a fresh NoosGuard for a judged demo, through the public HTTP API
   exactly as people would use it:
     1. Sandbox Lab world for Amazoo (10,000 cards, 300 shoppers, virtual phones)
     2. traffic: real shoppers, account takeover, auto-order bot, a card-checker
        botnet, a skimmer
     3. NoosAI: train → shadow → promotion requested by the owner (maker) and
        approved by the approver (checker)
     4. the same botnet again, now held by the champion model
   Idempotent: does nothing if Amazoo already has a champion model in Test mode.

   docker compose exec noosguard node --import tsx server/scripts/demoBootstrap.ts
   (locally: NG_BASE_URL=http://localhost:8787 node --import tsx server/scripts/demoBootstrap.ts) */

const base = (process.env.NG_BASE_URL ?? `http://127.0.0.1:${process.env.PORT ?? 8787}`).replace(/\/$/, '');
const password = process.env.NG_SEED_PASSWORD || 'NoosGuard!2026-demo';

async function login(email: string) {
  const res = await fetch(`${base}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw new Error(`login ${email}: HTTP ${res.status} ${await res.text()}`);
  const cookie = res.headers.get('set-cookie')!.split(';')[0];
  const me = await (await fetch(`${base}/api/auth/me`, { headers: { cookie } })).json();
  return { cookie, tenant: me.memberships[0]?.tenantId as string };
}

function client(s: { cookie: string; tenant: string }) {
  return async <T = Record<string, unknown>>(path: string, body?: unknown): Promise<T> => {
    const sep = path.includes('?') ? '&' : '?';
    const res = await fetch(`${base}/api${path}${sep}tenant=${s.tenant}&mode=test`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { cookie: s.cookie, 'content-type': 'application/json', 'x-noosguard-console': '1' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`${path}: HTTP ${res.status} ${JSON.stringify(data)}`);
    return data as T;
  };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const ownerS = await login('owner@amazoo.local');
  const approverS = await login('approver@amazoo.local');
  const owner = client(ownerS);
  const approver = client(approverS);

  const ml = await owner<{ models: Array<{ status: string }> }>('/ml');
  if (ml.models.some((m) => m.status === 'CHAMPION')) {
    console.log('[demo] already populated (champion model exists) — nothing to do.');
    return;
  }

  console.log('[demo] generating Sandbox Lab world (10,000 cards, 300 shoppers)…');
  await owner('/lab/dataset', { cards: 10_000, users: 300, noosidShare: 0.15 });
  for (;;) {
    const lab = await owner<{ dataset: { status: string; progress: number } | null }>('/lab');
    if (lab.dataset?.status === 'READY') break;
    if (lab.dataset?.status === 'FAILED') throw new Error('dataset generation failed');
    await sleep(1000);
  }

  const run = async (scenario: string, params: Record<string, unknown>) => {
    const r = await owner<{ id: string }>('/lab/runs', { scenario, params: { delayMs: 60, ...params } });
    for (;;) {
      const d = await owner<{ run: { status: string; stats: Record<string, number> } }>(`/lab/runs/${r.id}`);
      if (d.run.status !== 'RUNNING') {
        console.log(`[demo] ${scenario}: ${d.run.status} · attempts ${d.run.stats.attempts ?? 0} · stopped ${(d.run.stats.attackStopped ?? 0) + (d.run.stats.takeoversStopped ?? 0)}`);
        return { id: r.id, ...d.run };
      }
      await sleep(800);
    }
  };

  await run('baseline', { orders: 60 });
  await run('ato', { victims: 12 });
  await run('auto_order', { orders: 16 });
  await run('card_testing', { attempts: 80, botDevices: 20, legitShare: 40 });
  await run('skimmer', { victims: 12 });

  console.log('[demo] training NoosAI model…');
  const trained = await owner<{ id: string; version: string; validation: { auc: number } }>('/ml/train', {});
  console.log(`[demo] ${trained.version} · validation AUC ${trained.validation.auc?.toFixed(3)}`);
  await owner(`/ml/models/${trained.id}/shadow`, { on: true });
  await run('card_testing', { attempts: 40, botDevices: 20, legitShare: 30 });
  await owner(`/ml/models/${trained.id}/request-promotion`, {});
  await approver(`/ml/models/${trained.id}/approve`, { note: 'Demo bootstrap: shadow results reviewed' });
  console.log('[demo] promoted by approver (maker-checker).');
  await run('card_testing', { attempts: 80, botDevices: 20, legitShare: 40 });
  console.log('[demo] done.');
}

main().catch((err) => {
  console.error('[demo] failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
