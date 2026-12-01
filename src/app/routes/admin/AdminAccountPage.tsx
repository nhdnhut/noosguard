import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AppearanceTab, PasswordPanel, ProfileTab } from './AccountTabs';
import { DeviceMobile, ShieldCheck, SignOut } from '@phosphor-icons/react';
import { api } from '../../../console/api';
import { usePoll } from '../../../console/usePoll';
import { Btn, Callout, ErrorNote, Field, fill, fmtTime, LoadState, PageHeader, Panel, Pill, Table, Td, useAction } from '../../../console/ui';
import { CopyButton } from '../../../console/ui';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';

/* Account → Security: two-step sign-in (authenticator app + recovery codes),
   the sessions signed in to this account (revocable) and recent sign-ins. */

interface Sessions {
  sessions: Array<{ id: string; ip: string | null; user_agent: string | null; created_at: string; last_seen_at: string | null; mfa: boolean; current: boolean }>;
  logins: Array<{ ok: boolean; reason: string; ip: string | null; user_agent: string | null; created_at: string }>;
}

const browserOf = (ua: string | null) => {
  if (!ua) return '—';
  const b = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : ua.split(' ')[0];
  const os = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac OS/.test(ua) ? 'macOS' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : '';
  return [b, os].filter(Boolean).join(' · ');
};

export default function AdminAccountPage() {
  const { t, locale } = useI18n();
  const a = t.console.account;
  const status = usePoll<{ enabled: boolean; enabledAt: string | null; recoveryCodesLeft: number }>('/auth/2fa', 0);
  const sessions = usePoll<Sessions>('/auth/sessions', 30_000);
  const act = useAction();
  const [setup, setSetup] = useState<{ secret: string; qr: string } | null>(null);
  const [code, setCode] = useState('');
  const [codes, setCodes] = useState<string[] | null>(null);
  const [off, setOff] = useState({ password: '', code: '' });
  useDocumentMeta({ title: `${a.title} | NoosGuard`, description: a.subtitle, canonicalPath: '/admin/account' });
  const [params, setParams] = useSearchParams();
  const TABS = ['profile', 'security', 'appearance'] as const;
  const tab = (TABS as readonly string[]).includes(params.get('tab') ?? '') ? (params.get('tab') as (typeof TABS)[number]) : 'profile';
  const tabBar = (
    <div role="tablist" aria-label={a.title} className="flex flex-wrap border-b border-[var(--ng-admin-text)]">
      {TABS.map((k) => (
        <button
          key={k}
          type="button"
          role="tab"
          aria-selected={tab === k}
          onClick={() => setParams(k === 'profile' ? {} : { tab: k }, { replace: true })}
          className={`-mb-px border-b-2 px-3.5 py-2 text-xs font-semibold ${tab === k ? 'border-[var(--ng-accent)] text-[var(--ng-admin-text)]' : 'border-transparent text-[var(--ng-admin-text-muted)] hover:text-[var(--ng-admin-text)]'}`}
        >
          {a.tabs[k]}
        </button>
      ))}
    </div>
  );
  if (tab !== 'security') {
    return (
      <div className="space-y-5">
        <PageHeader title={a.title} subtitle={a.subtitle} />
        {tabBar}
        {tab === 'profile' ? <ProfileTab /> : <AppearanceTab />}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader title={a.title} subtitle={a.subtitle} />
      {tabBar}
      <ErrorNote error={act.error} />
      <PasswordPanel />
      <div className="grid gap-5 xl:grid-cols-2">
        <Panel title={a.twoFactor} aside={status.data && <Pill tone={status.data.enabled ? 'ok' : 'warn'}>{status.data.enabled ? a.on : a.off}</Pill>}>
          {!status.data ? (
            <LoadState loading={status.loading} error={status.error} onRetry={status.reload} />
          ) : codes ? (
            <div className="space-y-3">
              <Callout tone="warn" title={a.codesTitle}>{a.codesHint}</Callout>
              <ul className="grid grid-cols-2 gap-1 font-mono-tabular text-sm">
                {codes.map((x) => (
                  <li key={x} className="border border-[var(--ng-admin-border)] px-2 py-1">{x}</li>
                ))}
              </ul>
              <div className="flex gap-2">
                <CopyButton value={codes.join('\n')} />
                <Btn variant="primary" onClick={() => setCodes(null)}>{a.saved}</Btn>
              </div>
            </div>
          ) : status.data.enabled ? (
            <div className="space-y-3 text-sm">
              <p>{fill(a.enabledSince, { when: fmtTime(status.data.enabledAt, locale) })}</p>
              <p className="text-xs text-[var(--ng-admin-text-muted)]">{fill(a.codesLeft, { n: status.data.recoveryCodesLeft })}</p>
              <form
                className="grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
                onSubmit={(e) => {
                  e.preventDefault();
                  void act.run('off', async () => {
                    await api.post('/auth/2fa/disable', off);
                    setOff({ password: '', code: '' });
                    status.reload();
                  });
                }}
              >
                <Field label={a.password} type="password" autoComplete="current-password" value={off.password} onChange={(e) => setOff({ ...off, password: e.target.value })} />
                <Field label={a.code} inputMode="numeric" autoComplete="one-time-code" value={off.code} onChange={(e) => setOff({ ...off, code: e.target.value })} />
                <Btn type="submit" variant="danger" busy={act.busy === 'off'} disabled={!off.password || off.code.length < 6} title={a.turnOffHint}>
                  {a.turnOff}
                </Btn>
              </form>
              <p className="text-[11px] text-[var(--ng-admin-text-muted)]">{a.turnOffHint}</p>
            </div>
          ) : setup ? (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                void act.run('on', async () => {
                  const r = await api.post<{ recoveryCodes: string[] }>('/auth/2fa/enable', { code: code.trim() });
                  setCodes(r.recoveryCodes);
                  setSetup(null);
                  setCode('');
                  status.reload();
                  sessions.reload();
                });
              }}
            >
              <ol className="list-decimal space-y-1 pl-5 text-sm text-[var(--ng-admin-text-secondary)]">
                <li>{a.step1}</li>
                <li>{a.step2}</li>
              </ol>
              <img src={setup.qr} alt={a.qrAlt} width={180} height={180} className="border border-[var(--ng-admin-border)] bg-white p-1" />
              <p className="text-xs text-[var(--ng-admin-text-muted)]">
                {a.manual} <code className="break-all font-mono-tabular text-[var(--ng-admin-text)]">{setup.secret}</code>
              </p>
              <Field label={a.code} inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} />
              <Btn type="submit" variant="primary" busy={act.busy === 'on'} disabled={code.trim().length !== 6}>
                <ShieldCheck size={14} aria-hidden="true" /> {a.turnOn}
              </Btn>
            </form>
          ) : (
            <div className="space-y-3 text-sm">
              <p>{a.why}</p>
              <Btn variant="primary" busy={act.busy === 'setup'} onClick={() => void act.run('setup', async () => setSetup(await api.post('/auth/2fa/setup')))}>
                <DeviceMobile size={14} aria-hidden="true" /> {a.start}
              </Btn>
            </div>
          )}
        </Panel>

        <Panel title={a.sessions}>
          {!sessions.data ? (
            <LoadState loading={sessions.loading} error={sessions.error} onRetry={sessions.reload} />
          ) : (
            <ul className="divide-y divide-[var(--ng-admin-border)]">
              {sessions.data.sessions.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs">
                  <span className="min-w-0">
                    <span className="font-semibold text-[var(--ng-admin-text)]">{browserOf(s.user_agent)}</span>
                    {s.current && <Pill tone="info">{a.thisDevice}</Pill>} {s.mfa && <Pill tone="ok">2FA</Pill>}
                    <span className="block font-mono-tabular text-[var(--ng-admin-text-muted)]">
                      {s.ip ?? '—'} · {fill(a.lastActive, { when: fmtTime(s.last_seen_at ?? s.created_at, locale) })}
                    </span>
                  </span>
                  {!s.current && (
                    <Btn
                      busy={act.busy === s.id}
                      title={a.signOutHint}
                      onClick={() =>
                        void act.run(s.id, async () => {
                          await api.post(`/auth/sessions/${s.id}/revoke`);
                          sessions.reload();
                        })
                      }
                    >
                      <SignOut size={13} aria-hidden="true" /> {a.signOut}
                    </Btn>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel title={a.history}>
        <Table head={[a.cols.when, a.cols.result, a.cols.from, a.cols.device]} empty={sessions.data?.logins.length ? false : a.noHistory}>
          {(sessions.data?.logins ?? []).map((l, i) => (
            <tr key={i}>
              <Td mono className="whitespace-nowrap">{fmtTime(l.created_at, locale)}</Td>
              <Td>
                <Pill tone={l.ok ? 'ok' : 'bad'}>{(a.reasons as Record<string, string>)[l.reason] ?? l.reason}</Pill>
              </Td>
              <Td mono>{l.ip ?? '—'}</Td>
              <Td>{browserOf(l.user_agent)}</Td>
            </tr>
          ))}
        </Table>
      </Panel>
    </div>
  );
}
