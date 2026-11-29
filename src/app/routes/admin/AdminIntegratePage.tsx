import { useState } from 'react';
import { CheckCircle, DownloadSimple, MinusCircle, Warning, XCircle } from '@phosphor-icons/react';
import { api, ConsoleApiError } from '../../../console/api';
import { useConsole, useTenantPath } from '../../../console/ConsoleAuth';
import { guide, type Stack } from '../../../console/guides';
import { usePoll } from '../../../console/usePoll';
import { Btn, Callout, CopyButton, ErrorNote, fill, fmtTime, PageHeader, Panel, Pill, Table, Td, type Tone } from '../../../console/ui';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';

type State = 'pass' | 'warn' | 'fail' | 'skip';
type ItemKey = 'keys' | 'server' | 'browser' | 'signing' | 'origins' | 'webhook';
interface Item {
  key: ItemKey;
  state: State;
  detail: Record<string, unknown>;
}
interface LogRow {
  id: string;
  method: string;
  path: string;
  status: number;
  ms: number;
  error_code: string | null;
  key_prefix: string | null;
  sdk: string | null;
  created_at: string;
}
interface Payload {
  check: { id: string; items: Item[]; created_at: string } | null;
  log: LogRow[];
  stats: { total: number; errors: number; avg_ms: number };
}

const TONE: Record<State, Tone> = { pass: 'ok', warn: 'warn', fail: 'bad', skip: 'neutral' };
const ICON = { pass: CheckCircle, warn: Warning, fail: XCircle, skip: MinusCircle } as const;
const COLOR: Record<State, string> = {
  pass: 'text-[var(--ng-allow)]',
  warn: 'text-[var(--ng-review)]',
  fail: 'text-[var(--ng-deny)]',
  skip: 'text-[var(--ng-admin-text-muted)]',
};

function Code({ code }: { code: string }) {
  return (
    <div className="border border-[var(--ng-admin-border)]">
      <div className="flex justify-end border-b border-[var(--ng-admin-border)] bg-[var(--ng-admin-card)] px-2 py-1">
        <CopyButton value={code} />
      </div>
      <pre className="max-h-[420px] overflow-auto bg-[var(--ng-admin-elevated)] p-3 font-mono-tabular text-[11.5px] leading-relaxed text-[var(--ng-admin-text)]">
        {code}
      </pre>
    </div>
  );
}

export default function AdminIntegratePage() {
  const { t, locale } = useI18n();
  const g = t.console.integrate;
  const k = g.check;
  const { tenants, tenantId, mode } = useConsole();
  const tp = useTenantPath();
  const tenant = tenants.find((x) => x.id === tenantId);
  const { data, reload } = usePoll<Payload>(tenantId ? tp('/integration') : null, 10_000);
  const [stack, setStack] = useState<Stack | 'woocommerce' | 'nocode'>('node');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fresh, setFresh] = useState<Payload['check'] | null>(null);
  useDocumentMeta({ title: `${g.title} | NoosGuard Console`, description: g.subtitle, canonicalPath: ROUTES.adminIntegrate });

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const pk = (mode === 'live' ? tenant?.publishable_key_live : tenant?.publishable_key) ?? 'ngp_…';
  const code = stack === 'nocode' || stack === 'woocommerce' ? null : guide(stack, origin, pk, mode);
  const check = fresh ?? data?.check ?? null;
  const when = (v: unknown) => (v ? fmtTime(String(v), locale) : k.never2);

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await api.post<{ id: string; items: Item[]; createdAt: string }>(tp('/integration/check'));
      setFresh({ id: r.id, items: r.items, created_at: r.createdAt });
      void reload();
    } catch (err) {
      setError(err instanceof ConsoleApiError ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const detailText = (it: Item) => {
    const d = it.detail;
    switch (it.key) {
      case 'keys':
        return fill(k.detail.keys, { active: Number(d.active ?? 0), last: when(d.lastUsedAt) });
      case 'server':
        return fill(k.detail.server, {
          sessions: Number(d.sessions24h ?? 0),
          requests: Number(d.requests24h ?? 0),
          errors: Math.round(Number(d.errorRate ?? 0) * 100),
          top: d.topError ? ` · ${String(d.topError)}` : '',
        });
      case 'browser':
        return fill(k.detail.browser, { last: when(d.lastSeenAt), pages: Number(d.pages ?? 0) });
      case 'signing':
        return fill(k.detail.signing, { signed: Number(d.signed7d ?? 0), total: Number(d.sessions7d ?? 0) });
      case 'origins': {
        const list = (v: unknown) => ((v as string[] | undefined)?.length ? (v as string[]).join(', ') : k.none);
        return fill(k.detail.origins, { sites: list(d.sites), missing: list(d.missing) });
      }
      case 'webhook':
        return d.reason === 'no_endpoint' ? '' : fill(k.detail.webhook, { status: String(d.status ?? d.error ?? '—'), ms: Number(d.ms ?? 0), bad: String(d.badSignatureStatus ?? '—') });
    }
  };

  const fixText = (it: Item) => {
    if (it.state === 'pass') return null;
    if (it.key === 'webhook') return it.state === 'skip' ? k.fix.webhookSkip : it.state === 'fail' ? k.fix.webhookFail : k.fix.webhook;
    if (it.key === 'signing' && it.state === 'skip') return k.fix.signingSkip;
    if (it.key === 'origins' && it.state === 'skip') return null;
    return k.fix[it.key];
  };

  return (
    <div className="space-y-6">
      <PageHeader title={g.title} subtitle={g.subtitle} />

      <Panel
        title={k.title}
        aside={
          <Btn variant="primary" busy={busy} onClick={() => void run()}>
            {busy ? k.running : k.run}
          </Btn>
        }
      >
        <ErrorNote error={error} />
        {!check ? (
          <p className="text-sm text-[var(--ng-admin-text-muted)]">{k.never}</p>
        ) : (
          <>
            <p className="mb-3 font-mono-tabular text-[11px] text-[var(--ng-admin-text-muted)]">{fill(k.last, { when: fmtTime(check.created_at, locale) })}</p>
            <ul className="divide-y divide-[var(--ng-admin-border)] border-y border-[var(--ng-admin-border)]" aria-live="polite">
              {check.items.map((it) => {
                const Icon = ICON[it.state];
                const fix = fixText(it);
                return (
                  <li key={it.key} className="grid gap-1 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
                    <div className="flex gap-2.5">
                      <Icon size={18} weight="fill" className={`mt-0.5 shrink-0 ${COLOR[it.state]}`} aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[var(--ng-admin-text)]">{k.items[it.key]}</p>
                        {detailText(it) && <p className="mt-0.5 break-words font-mono-tabular text-[11px] text-[var(--ng-admin-text-secondary)]">{detailText(it)}</p>}
                        {fix && <p className="mt-1 text-xs text-[var(--ng-admin-text-secondary)]">{fix}</p>}
                      </div>
                    </div>
                    <div className="pl-7 sm:pl-0">
                      <Pill tone={TONE[it.state]}>{k.states[it.state]}</Pill>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </Panel>

      <Panel
        title={g.platform}
        aside={
          <a href={`${origin}/sdk/noosguard-node-1.2.0.tgz`} className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--ng-accent-text)] hover:underline">
            <DownloadSimple size={14} aria-hidden="true" /> {g.sdkDownload}
          </a>
        }
      >
        <div role="tablist" aria-label={g.platform} className="mb-4 flex flex-wrap border border-[var(--ng-admin-border)]">
          {(['woocommerce', 'node', 'next', 'php', 'python', 'nocode'] as const).map((s) => (
            <button
              key={s}
              role="tab"
              type="button"
              aria-selected={stack === s}
              onClick={() => setStack(s)}
              className={`flex-1 whitespace-nowrap px-3 py-2 text-xs font-semibold ${
                stack === s ? 'bg-[var(--ng-admin-text)] text-[var(--ng-admin-card)]' : 'text-[var(--ng-admin-text-secondary)] hover:bg-[var(--ng-admin-hover)]'
              }`}
            >
              {g.platforms[s]}
            </button>
          ))}
        </div>
        {code ? (
          <div className="space-y-5">
            {(['install', 'browser', 'server', 'page', 'webhook'] as const).map((step) => (
              <section key={step}>
                <h3 className="mb-1.5 font-display text-sm font-semibold uppercase">{g.steps[step]}</h3>
                {step === 'install' && <p className="mb-1.5 text-xs text-[var(--ng-admin-text-muted)]">{g.secretNote}</p>}
                <Code code={code[step]} />
              </section>
            ))}
          </div>
        ) : stack === 'woocommerce' ? (
          <div className="space-y-5 text-sm text-[var(--ng-admin-text-secondary)]">
            <section>
              <h3 className="mb-1.5 font-display text-sm font-semibold uppercase text-[var(--ng-admin-text)]">{g.woo.s1}</h3>
              <a href={`${origin}/sdk/noosguard-woocommerce-1.0.0.zip`} className="inline-flex items-center gap-1 font-semibold text-[var(--ng-accent-text)] hover:underline">
                <DownloadSimple size={14} aria-hidden="true" /> noosguard-woocommerce-1.0.0.zip
              </a>
              <p className="mt-1">{g.woo.s1b}</p>
            </section>
            <section>
              <h3 className="mb-1.5 font-display text-sm font-semibold uppercase text-[var(--ng-admin-text)]">{g.woo.s2}</h3>
              <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-[200px_minmax(0,1fr)]">
                <dt>{g.woo.api}</dt>
                <dd className="min-w-0 break-all font-mono-tabular text-[12px] text-[var(--ng-admin-text)]">{origin}</dd>
                <dt>{g.woo.pk}</dt>
                <dd className="min-w-0 break-all font-mono-tabular text-[12px] text-[var(--ng-admin-text)]">{pk}</dd>
                <dt>{g.woo.sk}</dt>
                <dd>{g.woo.skHint}</dd>
                <dt>{g.woo.wh}</dt>
                <dd>{g.woo.whHint}</dd>
              </dl>
            </section>
            <section>
              <h3 className="mb-1.5 font-display text-sm font-semibold uppercase text-[var(--ng-admin-text)]">{g.woo.s3}</h3>
              <p>{g.woo.s3b}</p>
              <Code code={'https://<your-shop>/wp-json/noosguard/v1/webhook'} />
            </section>
            <section>
              <h3 className="mb-1.5 font-display text-sm font-semibold uppercase text-[var(--ng-admin-text)]">{g.woo.s4}</h3>
              <p>{g.woo.s4b}</p>
            </section>
            <Callout tone="warn">{g.woo.limits}</Callout>
          </div>
        ) : (
          <p className="text-sm text-[var(--ng-admin-text-secondary)]">{g.nocode}</p>
        )}
      </Panel>

      <Panel title={g.log.title}>
        <p className="mb-3 text-xs text-[var(--ng-admin-text-muted)]">
          {g.log.subtitle}
          {data && <span className="ml-1 font-mono-tabular">· {fill(g.log.stats, { total: data.stats.total, errors: data.stats.errors, ms: data.stats.avg_ms })}</span>}
        </p>
        <Table head={[g.log.cols.when, g.log.cols.call, g.log.cols.status, g.log.cols.ms, g.log.cols.key, g.log.cols.sdk]} empty={data?.log.length ? false : g.log.empty}>
          {(data?.log ?? []).map((r) => (
            <tr key={r.id}>
              <Td mono className="whitespace-nowrap">{fmtTime(r.created_at, locale)}</Td>
              <Td mono className="whitespace-nowrap">
                {r.method} {r.path}
              </Td>
              <Td>
                <Pill tone={r.status >= 500 ? 'bad' : r.status >= 400 ? 'warn' : 'ok'}>
                  {r.status}
                  {r.error_code ? ` ${r.error_code}` : ''}
                </Pill>
              </Td>
              <Td mono>{r.ms} ms</Td>
              <Td mono>{r.key_prefix ? `${r.key_prefix}…` : '—'}</Td>
              <Td mono className="text-[11px]">{r.sdk ?? '—'}</Td>
            </tr>
          ))}
        </Table>
      </Panel>
    </div>
  );
}
