import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle, Circle, CircleHalf, PaperPlaneTilt } from '@phosphor-icons/react';
import { api } from '../../../console/api';
import { CodeBlock } from '../../../console/CodeBlock';
import { useConsole, useTenantPath } from '../../../console/ConsoleAuth';
import { usePoll } from '../../../console/usePoll';
import { Btn, Callout, ErrorNote, fill, fmtTime, LoadState, PageHeader, Panel, Pill, Select, Table, Td, useAction } from '../../../console/ui';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';

/* Developers: setup checklist, API reference, explorer (test mode, real
   requests), webhook inspector, hosted checkout pages, sandbox values. */

interface Endpoint {
  id: string;
  method: 'GET' | 'POST';
  path: string;
  auth: 'secret' | 'publishable';
  group: string;
  summary: { en: string; vi: string };
  body?: Record<string, unknown>;
  query?: Record<string, string>;
  response: Record<string, unknown>;
  errors: string[];
  explorer: boolean;
}
interface Spec {
  api: Endpoint[];
  events: Array<{ event: string; data: Record<string, unknown> }>;
  sandbox: { denyPrefix: string; holdPrefix: string; allowPrefix: string; holdAmount: number };
}
type Tab = 'setup' | 'api' | 'explorer' | 'webhooks' | 'pages' | 'sandbox';
const TABS: Tab[] = ['setup', 'api', 'explorer', 'webhooks', 'pages', 'sandbox'];

const stateIcon = { done: CheckCircle, partial: CircleHalf, todo: Circle } as const;
const stateColor = { done: 'text-[var(--ng-allow)]', partial: 'text-[var(--ng-review)]', todo: 'text-[var(--ng-admin-text-muted)]' } as const;

function SetupTab() {
  const { t } = useI18n();
  const d = t.console.developers.setup;
  const tp = useTenantPath();
  const r = usePoll<{ mode: string; items: Array<{ key: string; state: 'done' | 'partial' | 'todo'; to: string }>; live: Array<{ key: string; state: 'done' | 'partial' | 'todo'; to: string }> | null }>(
    tp('/dev/setup'),
    30_000,
  );
  if (!r.data) return <LoadState loading={r.loading} error={r.error} onRetry={r.reload} />;
  const list = (items: typeof r.data.items) => (
    <ol className="divide-y divide-[var(--ng-admin-border)]">
      {items.map((i, n) => {
        const Icon = stateIcon[i.state];
        const item = (d.items as Record<string, { title: string; how: string }>)[i.key];
        return (
          <li key={i.key} className="flex items-start gap-3 py-2.5">
            <Icon size={18} weight={i.state === 'done' ? 'fill' : 'regular'} className={`mt-0.5 shrink-0 ${stateColor[i.state]}`} aria-label={d.states[i.state]} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[var(--ng-admin-text)]">
                {n + 1}. {item?.title ?? i.key}
              </p>
              <p className="text-xs text-[var(--ng-admin-text-muted)]">{item?.how}</p>
            </div>
            {i.state !== 'done' && (
              <Link to={i.to} className="shrink-0 text-xs font-semibold text-[var(--ng-accent-text)] hover:underline">
                {d.open}
              </Link>
            )}
          </li>
        );
      })}
    </ol>
  );
  const done = r.data.items.filter((i) => i.state === 'done').length;
  const liveDone = r.data.live?.filter((i) => i.state === 'done').length ?? 0;
  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <Panel title={fill(d.title, { mode: r.data.mode === 'live' ? 'Live' : 'Test' })} aside={<Pill tone={done === r.data.items.length ? 'ok' : 'warn'}>{done}/{r.data.items.length}</Pill>}>
        {list(r.data.items)}
      </Panel>
      {r.data.live && (
        <Panel title={d.goLive} aside={<Pill tone={liveDone === r.data.live.length ? 'ok' : 'neutral'}>{liveDone}/{r.data.live.length}</Pill>}>
          <p className="mb-2 text-xs text-[var(--ng-admin-text-muted)]">{d.goLiveHint}</p>
          {list(r.data.live)}
        </Panel>
      )}
    </div>
  );
}

function ApiTab({ spec, onTry }: { spec: Spec; onTry: (e: Endpoint) => void }) {
  const { t, locale } = useI18n();
  const d = t.console.developers.api;
  const origin = typeof window !== 'undefined' ? window.location.origin.replace('//dash.', '//site.') : '';
  const groups = [...new Set(spec.api.map((e) => e.group))];
  return (
    <div className="space-y-5">
      <Callout tone="info">{fill(d.base, { url: `${origin}/v1` })}</Callout>
      {groups.map((g) => (
        <Panel key={g} title={(d.groups as Record<string, string>)[g] ?? g}>
          <div className="space-y-6">
            {spec.api
              .filter((e) => e.group === g)
              .map((e) => (
                <article key={e.id} id={`api-${e.id}`} className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Pill tone={e.method === 'GET' ? 'info' : 'ok'}>{e.method}</Pill>
                    <code className="break-all font-mono-tabular text-sm font-semibold text-[var(--ng-admin-text)]">{e.path}</code>
                    <span className="text-[11px] text-[var(--ng-admin-text-muted)]">{e.auth === 'secret' ? d.secretKey : d.publishableKey}</span>
                    {e.explorer && (
                      <Btn className="!min-h-[28px] !px-2.5" onClick={() => onTry(e)}>
                        {d.try}
                      </Btn>
                    )}
                  </div>
                  <p className="mt-1.5 max-w-3xl text-sm text-[var(--ng-admin-text-secondary)]">{e.summary[locale === 'vi' ? 'vi' : 'en']}</p>
                  <div className="mt-2 grid gap-3 lg:grid-cols-2">
                    {e.body && <CodeBlock label={d.request} code={JSON.stringify(e.body, null, 2)} />}
                    <CodeBlock label={d.response} code={JSON.stringify(e.response, null, 2)} />
                  </div>
                  {e.errors.length > 0 && (
                    <p className="mt-1.5 text-[11px] text-[var(--ng-admin-text-muted)]">
                      {d.errors}: {e.errors.map((x) => <code key={x} className="mr-1.5">{x}</code>)}
                    </p>
                  )}
                </article>
              ))}
          </div>
        </Panel>
      ))}
    </div>
  );
}

function ExplorerTab({ spec, start }: { spec: Spec; start: Endpoint | null }) {
  const { t } = useI18n();
  const d = t.console.developers.explorer;
  const { mode } = useConsole();
  const tp = useTenantPath();
  const usable = spec.api.filter((e) => e.explorer);
  // Default to the core call (create a checkout session): it works for every business as-is.
  const core = usable.find((e) => e.method === 'POST' && e.path === '/v1/sessions');
  const [id, setId] = useState(start?.id ?? core?.id ?? usable[0]?.id ?? '');
  const ep = usable.find((e) => e.id === id) ?? usable[0];
  const [path, setPath] = useState(ep?.path ?? '');
  const [body, setBody] = useState(ep?.body ? JSON.stringify(ep.body, null, 2) : '');
  const [out, setOut] = useState<{ status: number; ms: number; body: unknown; keyPrefix: string } | null>(null);
  const act = useAction();
  const pick = (next: string) => {
    const e = usable.find((x) => x.id === next)!;
    setId(next);
    setPath(e.path);
    setBody(e.body ? JSON.stringify(e.body, null, 2) : '');
    setOut(null);
  };
  const site = typeof window !== 'undefined' ? window.location.origin.replace('//dash.', '//site.') : '';
  const snippets = useMemo(() => {
    const json = ep?.method === 'POST' ? body.trim() || '{}' : '';
    return {
      curl: `curl -X ${ep?.method} ${site}${path} \\\n  -H "Authorization: Bearer $NOOSGUARD_API_KEY"${json ? ` \\\n  -H "Content-Type: application/json" \\\n  -d '${json.replace(/\n\s*/g, ' ')}'` : ''}`,
      node: `const ng = new NoosGuard({ apiKey: process.env.NOOSGUARD_API_KEY, baseUrl: '${site}' });\nawait ng.request('${ep?.method}', '${path.replace(/^\/v1/, '')}'${json ? `, ${json.replace(/\n\s*/g, ' ')}` : ''});`,
    };
  }, [ep, path, body, site]);
  if (mode === 'live') return <Callout tone="warn">{d.testOnly}</Callout>;
  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <Panel title={d.request}>
        <div className="space-y-3">
          <Select label={d.endpoint} value={id} onChange={pick} options={usable.map((e) => ({ value: e.id, label: `${e.method} ${e.path}` }))} />
          <label className="block text-xs font-medium text-[var(--ng-admin-text-secondary)]">
            {d.path}
            <input value={path} onChange={(e) => setPath(e.target.value)} className="mt-1 h-9 w-full border border-[var(--ng-admin-border)] bg-[var(--ng-admin-card)] px-3 font-mono-tabular text-sm" spellCheck={false} />
          </label>
          {ep?.method === 'POST' && (
            <label className="block text-xs font-medium text-[var(--ng-admin-text-secondary)]">
              {d.body}
              <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={10} spellCheck={false} className="mt-1 block w-full border border-[var(--ng-admin-border)] bg-[var(--ng-admin-card)] p-3 font-mono-tabular text-[12px]" />
            </label>
          )}
          <p className="text-[11px] text-[var(--ng-admin-text-muted)]">{d.how}</p>
          <ErrorNote error={act.error} />
          <Btn
            variant="primary"
            busy={act.busy === 'send'}
            onClick={() =>
              void act.run('send', async () => {
                let parsed: Record<string, unknown> | undefined;
                if (ep?.method === 'POST') {
                  try {
                    parsed = body.trim() ? JSON.parse(body) : {};
                  } catch {
                    throw new Error(d.badJson);
                  }
                }
                setOut(await api.post(tp('/dev/explorer'), { method: ep!.method, path, body: parsed }));
              })
            }
          >
            <PaperPlaneTilt size={14} aria-hidden="true" /> {d.send}
          </Btn>
        </div>
      </Panel>
      <div className="min-w-0 space-y-5">
        <Panel title={d.response} aside={out && <Pill tone={out.status < 300 ? 'ok' : out.status < 500 ? 'warn' : 'bad'}>{out.status} · {out.ms} ms</Pill>}>
          {out ? (
            <>
              <CodeBlock code={JSON.stringify(out.body, null, 2)} />
              <p className="mt-2 text-[11px] text-[var(--ng-admin-text-muted)]">{fill(d.key, { key: out.keyPrefix })}</p>
            </>
          ) : (
            <p className="text-xs text-[var(--ng-admin-text-muted)]">{d.empty}</p>
          )}
        </Panel>
        <Panel title={d.sameCall}>
          <div className="space-y-3">
            <CodeBlock label="curl" code={snippets.curl} />
            <CodeBlock label="Node (@noosguard/node)" code={snippets.node} />
          </div>
        </Panel>
      </div>
    </div>
  );
}

interface Delivery {
  id: string;
  event: string;
  status: string;
  attempts: number;
  last_status_code: number | null;
  last_error: string | null;
  duration_ms: number | null;
  created_at: string;
}

function WebhooksTab({ spec }: { spec: Spec }) {
  const { t, locale } = useI18n();
  const d = t.console.developers.webhooks;
  const tp = useTenantPath();
  const { allowed } = useConsole();
  const list = usePoll<{ deliveries: Delivery[] }>(tp('/webhooks'), 8000);
  const [open, setOpen] = useState<string | null>(null);
  const detail = usePoll<{ delivery: Delivery & { payload: unknown; last_signature: string | null; last_response: string | null; replay_of: string | null } }>(open ? tp(`/dev/webhooks/${open}`) : null, 0);
  const [event, setEvent] = useState(spec.events[0]?.event ?? 'ping');
  const act = useAction();
  const tone = (s: string) => (s === 'DELIVERED' ? 'ok' : s === 'FAILED' ? 'bad' : 'warn');
  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="min-w-0 space-y-5">
        {allowed('manage') && (
          <Panel title={d.send}>
            <div className="flex flex-wrap items-end gap-2">
              <div className="min-w-[220px] flex-1">
                <Select label={d.event} value={event} onChange={setEvent} options={spec.events.map((e) => ({ value: e.event, label: e.event }))} />
              </div>
              <Btn
                busy={act.busy === 'send'}
                onClick={() =>
                  void act.run('send', async () => {
                    const r = await api.post<{ id: string }>(tp('/dev/webhooks/test'), { event });
                    await list.reload();
                    setOpen(r.id);
                  })
                }
              >
                {d.sendBtn}
              </Btn>
            </div>
            <p className="mt-2 text-[11px] text-[var(--ng-admin-text-muted)]">{d.sendHint}</p>
            <ErrorNote error={act.error} />
          </Panel>
        )}
        <Panel title={d.deliveries}>
          <Table head={[d.cols.when, d.cols.event, d.cols.status, d.cols.code]} empty={list.data?.deliveries.length ? false : d.empty}>
            {(list.data?.deliveries ?? []).map((x) => (
              <tr key={x.id} className={`cursor-pointer ${open === x.id ? 'bg-[var(--ng-admin-hover)]' : ''}`} onClick={() => setOpen(x.id)}>
                <Td mono className="whitespace-nowrap">{fmtTime(x.created_at, locale)}</Td>
                <Td mono>
                  <button type="button" className="text-left hover:underline" onClick={() => setOpen(x.id)}>
                    {x.event}
                  </button>
                </Td>
                <Td><Pill tone={tone(x.status)}>{x.status}</Pill></Td>
                <Td mono>{x.last_status_code ?? '—'}{x.attempts > 1 ? ` · ×${x.attempts}` : ''}</Td>
              </tr>
            ))}
          </Table>
        </Panel>
      </div>
      <Panel title={d.detail}>
        {!open || !detail.data ? (
          <p className="text-xs text-[var(--ng-admin-text-muted)]">{d.pick}</p>
        ) : (
          <div className="space-y-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <Pill tone={tone(detail.data.delivery.status)}>{detail.data.delivery.status}</Pill>
              <span className="font-mono-tabular">{detail.data.delivery.event}</span>
              {detail.data.delivery.replay_of && <Pill tone="info">{d.replay}</Pill>}
              {allowed('manage') && (
                <Btn
                  className="ml-auto"
                  busy={act.busy === 'replay'}
                  title={d.replayHint}
                  onClick={() =>
                    void act.run('replay', async () => {
                      const r = await api.post<{ id: string }>(tp(`/dev/webhooks/${open}/replay`));
                      await list.reload();
                      setOpen(r.id);
                    })
                  }
                >
                  {d.replayBtn}
                </Btn>
              )}
            </div>
            <p className="text-[var(--ng-admin-text-muted)]">{d.replayHint}</p>
            <CodeBlock label={d.payload} code={JSON.stringify(detail.data.delivery.payload, null, 2)} />
            <CodeBlock label="X-NoosGuard-Signature" code={detail.data.delivery.last_signature ?? '—'} />
            <CodeBlock label={fill(d.answer, { code: String(detail.data.delivery.last_status_code ?? '—'), ms: String(detail.data.delivery.duration_ms ?? '—') })} code={detail.data.delivery.last_response ?? detail.data.delivery.last_error ?? '—'} />
          </div>
        )}
      </Panel>
    </div>
  );
}

function PagesTab() {
  const { t, locale } = useI18n();
  const d = t.console.developers.pages;
  const tp = useTenantPath();
  const r = usePoll<{ pages: Array<{ id: string; status: string; created_at: string; order_ref: string; amount_cents: number; currency: string; verdict: string | null; review_status: string | null }> }>(tp('/dev/pages'), 15_000);
  const site = typeof window !== 'undefined' ? window.location.origin.replace('//dash.', '//site.') : '';
  const create = `// 1. Your server: create the page (secret key)
const page = await ng.checkout.createPage({
  orderRef: order.number, amountCents: order.totalCents, currency: 'VND',
  customerRef: \`user:\${order.customerId}\`,
  returnUrl: 'https://shop.example/checkout/done',   // must be an allowed origin
  cancelUrl: 'https://shop.example/cart',
});
res.redirect(page.url);   // ${site}/pay/pg_…`;
  const back = `// 2. Your returnUrl / cancelUrl handler
import { verifyReturn } from '@noosguard/node';
const r = verifyReturn(new URL(req.url, 'https://x').searchParams, process.env.NOOSGUARD_WEBHOOK_SECRET);
if (r.verdict === 'ALLOW') await chargeCard(order);          // Stripe, PayPal, OnePay…
else if (r.verdict === 'HOLD') showUnderReview(order);       // session.released webhook follows
else showDeclined(order);                                    // DENY or CANCELLED`;
  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <Panel title={d.how}>
        <ol className="mb-4 list-decimal space-y-1.5 pl-5 text-sm text-[var(--ng-admin-text-secondary)]">
          <li>{d.step1}</li>
          <li>{d.step2}</li>
          <li>{d.step3}</li>
        </ol>
        <div className="space-y-3">
          <CodeBlock label="server" code={create} />
          <CodeBlock label="return" code={back} />
        </div>
      </Panel>
      <Panel title={d.recent}>
        <Table head={[d.cols.when, d.cols.order, d.cols.status, d.cols.verdict]} empty={r.data?.pages.length ? false : d.empty}>
          {(r.data?.pages ?? []).map((x) => (
            <tr key={x.id}>
              <Td mono className="whitespace-nowrap">{fmtTime(x.created_at, locale)}</Td>
              <Td mono>{x.order_ref}</Td>
              <Td><Pill tone={x.status === 'DONE' ? 'ok' : x.status === 'OPEN' ? 'info' : 'neutral'}>{x.status}</Pill></Td>
              <Td><Pill tone={x.verdict === 'ALLOW' || x.review_status === 'RELEASED' ? 'ok' : x.verdict === 'DENY' ? 'bad' : x.verdict ? 'warn' : 'neutral'}>{x.review_status ?? x.verdict ?? '—'}</Pill></Td>
            </tr>
          ))}
        </Table>
      </Panel>
    </div>
  );
}

function SandboxTab({ spec }: { spec: Spec }) {
  const { t } = useI18n();
  const d = t.console.developers.sandbox;
  const s = spec.sandbox;
  const rows = [
    { value: `customerRef: "${s.denyPrefix}_…"`, result: 'DENY', when: d.atCreate },
    { value: `customerRef: "${s.holdPrefix}_…"`, result: 'HOLD', when: d.afterSign },
    { value: `amountCents: ${s.holdAmount}`, result: 'HOLD', when: d.afterSign },
    { value: `customerRef: "${s.allowPrefix}_…"`, result: 'ALLOW', when: d.afterSign },
  ];
  return (
    <Panel title={d.title}>
      <p className="mb-3 max-w-3xl text-sm text-[var(--ng-admin-text-secondary)]">{d.intro}</p>
      <Table head={[d.cols.value, d.cols.result, d.cols.when]}>
        {rows.map((r) => (
          <tr key={r.value}>
            <Td mono>{r.value}</Td>
            <Td><Pill tone={r.result === 'ALLOW' ? 'ok' : r.result === 'HOLD' ? 'warn' : 'bad'}>{r.result}</Pill></Td>
            <Td>{r.when}</Td>
          </tr>
        ))}
      </Table>
      <p className="mt-3 text-[11px] text-[var(--ng-admin-text-muted)]">{d.note}</p>
    </Panel>
  );
}

/** Emails the developer quickstart (steps, links, sample) to the signed-in person. */
function SendDocs() {
  const { t } = useI18n();
  const d = t.console.developers;
  const { tenantId, user } = useConsole();
  const act = useAction();
  const [sent, setSent] = useState<string | null>(null);
  return (
    <div className="flex flex-col items-end gap-1">
      <Btn
        busy={act.busy === 'docs'}
        title={d.mailDocsHint}
        onClick={() =>
          void act.run('docs', async () => {
            const r = await api.post<{ ok: boolean; to: string }>(`/tenants/${tenantId}/dev-docs`);
            setSent(r.ok ? fill(d.mailDocsSent, { email: r.to }) : d.mailDocsFailed);
          })
        }
      >
        <PaperPlaneTilt size={14} aria-hidden="true" /> {d.mailDocs}
      </Btn>
      {(sent || act.error) && (
        <p role="status" className="max-w-xs text-right text-[11.5px] text-[var(--ng-admin-text-muted)]">
          {sent ?? (act.error ? `${act.error}` : '')}
        </p>
      )}
      {!sent && !act.error && <p className="text-[11px] text-[var(--ng-admin-text-muted)]">{fill(d.mailDocsTo, { email: user?.email ?? '' })}</p>}
    </div>
  );
}

export default function AdminDevelopersPage() {
  const { t } = useI18n();
  const d = t.console.developers;
  const tp = useTenantPath();
  const [params, setParams] = useSearchParams();
  const tab = (TABS.includes(params.get('tab') as Tab) ? params.get('tab') : 'setup') as Tab;
  const [tryEp, setTryEp] = useState<Endpoint | null>(null);
  const spec = usePoll<Spec>(tp('/dev/spec'), 0);
  useDocumentMeta({ title: `${d.title} | NoosGuard`, description: d.subtitle, canonicalPath: ROUTES.adminDevelopers });
  const go = (next: Tab) => setParams((p) => {
    p.set('tab', next);
    return p;
  });
  return (
    <div className="space-y-5">
      <PageHeader title={d.title} subtitle={d.subtitle} aside={<SendDocs />} />
      <div role="tablist" aria-label={d.title} className="flex flex-wrap border border-[var(--ng-admin-border)]">
        {TABS.map((x) => (
          <button
            key={x}
            role="tab"
            type="button"
            aria-selected={tab === x}
            onClick={() => go(x)}
            className={`flex-1 whitespace-nowrap px-3 py-2 text-xs font-semibold ${tab === x ? 'bg-[var(--ng-admin-text)] text-[var(--ng-admin-card)]' : 'text-[var(--ng-admin-text-secondary)] hover:bg-[var(--ng-admin-hover)]'}`}
          >
            {d.tabs[x]}
          </button>
        ))}
      </div>
      <p className="text-xs text-[var(--ng-admin-text-muted)]">{d.tabHints[tab]}</p>
      {tab === 'setup' && <SetupTab />}
      {tab !== 'setup' && !spec.data && <LoadState loading={spec.loading} error={spec.error} onRetry={spec.reload} />}
      {spec.data && tab === 'api' && (
        <ApiTab
          spec={spec.data}
          onTry={(e) => {
            setTryEp(e);
            go('explorer');
          }}
        />
      )}
      {spec.data && tab === 'explorer' && <ExplorerTab key={tryEp?.id ?? 'x'} spec={spec.data} start={tryEp} />}
      {spec.data && tab === 'webhooks' && <WebhooksTab spec={spec.data} />}
      {tab === 'pages' && <PagesTab />}
      {spec.data && tab === 'sandbox' && <SandboxTab spec={spec.data} />}
    </div>
  );
}
