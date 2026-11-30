import { guardClosedSite } from '../../../lib/closedSiteGuard';
import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle,
  CreditCard,
  DeviceMobile,
  Fingerprint,
  Key,
  Lifebuoy,
  Link as LinkIcon,
  ShieldCheck,
  Snowflake,
  Storefront,
  UserCircle,
  WarningCircle,
  XCircle,
} from '@phosphor-icons/react';
import { useI18n } from '../../../i18n/I18nProvider';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import {
  errorText,
  formatMoney,
  noosid,
  NoosidError,
  passkeysSupported,
  push,
  type Approval,
  type CredentialKind,
  type Profile,
} from '../../../noosid/client';

/* NoosID — the person-facing app (installable PWA at /id). Operate mode:
   one-handed, phone-first, every decision legible before it is signed. */

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''));

function usePwaHead() {
  useEffect(() => {
    const link = document.createElement('link');
    link.rel = 'manifest';
    link.href = '/id-manifest.webmanifest';
    document.head.appendChild(link);
    const meta = document.createElement('meta');
    meta.name = 'theme-color';
    meta.content = '#0b1b33';
    document.head.appendChild(meta);
    if ('serviceWorker' in navigator && import.meta.env.PROD) {
      navigator.serviceWorker.register('/id-sw.js', { scope: '/id/' }).catch(() => undefined);
    }
    return () => {
      link.remove();
      meta.remove();
    };
  }, []);
}

/* ------------------------------------------------------------ primitives */

function Btn({
  children,
  variant = 'secondary',
  busy,
  className = '',
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'danger' | 'ghost'; busy?: boolean }) {
  const styles = {
    primary: 'g-diag border-[var(--ng-accent)] bg-[var(--ng-accent)] pr-12 text-[var(--ng-accent-ink)] hover:bg-[var(--ng-accent-deep)]',
    secondary: 'border-[var(--ng-text-primary)] bg-[var(--ng-bg-surface)] text-[var(--ng-text-primary)] hover:border-[var(--ng-accent)] hover:text-[var(--ng-accent-text)]',
    danger: 'border-[var(--ng-deny)] bg-transparent text-[var(--ng-deny)] hover:bg-[var(--ng-deny-tint)]',
    ghost: 'border-transparent bg-transparent text-[var(--ng-accent-text)] hover:underline',
  }[variant];
  return (
    <button
      type="button"
      {...rest}
      disabled={busy || rest.disabled}
      className={`relative inline-flex min-h-[52px] items-center justify-center gap-2 border px-4 font-display text-[15px] font-semibold uppercase tracking-[0.03em] transition-colors disabled:cursor-not-allowed disabled:opacity-55 ${styles} ${className}`}
    >
      {children}
    </button>
  );
}

function Input({ label, ...rest }: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-medium text-[var(--ng-text-secondary)]">{label}</span>
      <input
        {...rest}
        className="h-12 w-full border border-[var(--ng-text-primary)] bg-[var(--ng-bg-surface)] px-3.5 text-[16px] text-[var(--ng-text-primary)] outline-none placeholder:text-[var(--ng-text-muted)] focus:border-[var(--ng-accent)] focus:ring-2 focus:ring-[var(--ng-accent-tint)]"
      />
    </label>
  );
}

function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`border border-[var(--ng-accent)] bg-[var(--ng-bg-surface)] p-4 ${className}`}>{children}</section>;
}

function ErrorLine({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <p role="alert" className="flex items-start gap-2 border border-[var(--ng-deny)] bg-[var(--ng-deny-tint)] p-3 text-[13px] text-[var(--ng-deny)]">
      <WarningCircle size={18} className="mt-px shrink-0" aria-hidden="true" />
      {error}
    </p>
  );
}

function Mark() {
  return (
    <span className="inline-flex items-center gap-2 font-display text-[17px] font-bold uppercase text-[var(--ng-text-primary)]">
      <span className="grid h-8 w-8 place-items-center bg-[var(--ng-accent)] text-[var(--ng-accent-ink)]">
        <Fingerprint size={19} weight="bold" aria-hidden="true" />
      </span>
      NoosID
    </span>
  );
}

function Shell({ children, nav }: { children: ReactNode; nav?: ReactNode }) {
  return (
    <div className="g-sheet min-h-[100dvh] text-[var(--ng-text-primary)]">
      <header className="sticky top-0 z-10 border-b-2 border-[var(--ng-accent)] bg-[var(--ng-bg-page)]">
        <div className="mx-auto flex h-14 max-w-md items-center justify-between px-4">
          <Link to="/id" aria-label="NoosID">
            <Mark />
          </Link>
        </div>
      </header>
      <main className={`mx-auto max-w-md px-4 pt-5 ${nav ? 'pb-28' : 'pb-10'}`}>{children}</main>
      {nav}
    </div>
  );
}

function useAsync() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = useCallback(async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }, []);
  return { busy, error, setError, run };
}

function useProfile() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [state, setState] = useState<'loading' | 'in' | 'out'>('loading');
  const reload = useCallback(async () => {
    try {
      await guardClosedSite('noosid', () => noosid.logout());
      const p = await noosid.state();
      setProfile(p);
      setState(p ? 'in' : 'out');
    } catch (err) {
      if (err instanceof NoosidError && err.status === 401) {
        setProfile(null);
        setState('out');
      } else throw err;
    }
  }, []);
  useEffect(() => {
    void reload();
  }, [reload]);
  return { profile, state, reload };
}

const dateFmt = (iso: string | null, locale: string) =>
  iso ? new Date(iso).toLocaleDateString(locale === 'vi' ? 'vi-VN' : 'en-US', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

/* -------------------------------------------------------- signed out */

function RecoveryCodes({ codes, handle, onDone }: { codes: string[]; handle?: string; onDone: () => void }) {
  const { t } = useI18n();
  const c = t.noosid.codes;
  const text = `${handle ? `NoosID: ${handle}\n\n` : ''}${codes.join('\n')}`;
  return (
    <div className="space-y-4">
      <h1 className="g-display text-[28px]">{c.title}</h1>
      {handle && (
        <div className="border border-[var(--ng-accent)] p-3">
          <p className="text-[12px] text-[var(--ng-text-muted)]">{c.handle}</p>
          <p className="mt-1 font-mono-tabular text-[20px] font-semibold text-[var(--ng-accent-text)]">{handle}</p>
        </div>
      )}
      <p className="text-[14px] leading-relaxed text-[var(--ng-text-secondary)]">{c.body}</p>
      <ol className="grid grid-cols-2 gap-2 border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-inset)] p-4 font-mono-tabular text-[15px]">
        {codes.map((code, i) => (
          <li key={code} className="flex gap-2">
            <span className="text-[var(--ng-text-muted)]">{i + 1}.</span>
            {code}
          </li>
        ))}
      </ol>
      <div className="flex gap-2">
        <Btn className="flex-1" onClick={() => void navigator.clipboard?.writeText(text)}>
          {t.noosid.common.copy}
        </Btn>
        <a
          className="inline-flex min-h-[52px] flex-1 items-center justify-center border border-[var(--ng-text-primary)] font-display text-[15px] font-semibold uppercase tracking-[0.03em]"
          href={`data:text/plain;charset=utf-8,${encodeURIComponent(`NoosID recovery codes\n\n${text}\n`)}`}
          download="noosid-recovery-codes.txt"
        >
          {c.download}
        </a>
      </div>
      <Btn variant="primary" className="w-full" onClick={onDone}>
        {c.confirm}
      </Btn>
    </div>
  );
}

function SignedOut({ onSignedIn, notice }: { onSignedIn: () => Promise<void>; notice?: string }) {
  const { t } = useI18n();
  const n = t.noosid;
  const [view, setView] = useState<'welcome' | 'register' | 'recover' | 'codes' | 'judge'>('welcome');
  const [form, setForm] = useState({ name: '', email: '', label: '', code: '', user: '', password: '' });
  const [showPw, setShowPw] = useState(false);
  const [judgeOn, setJudgeOn] = useState(false);
  useEffect(() => {
    noosid.judgeEnabled().then(setJudgeOn, () => setJudgeOn(false));
  }, []);
  const [codes, setCodes] = useState<string[]>([]);
  const [handle, setHandle] = useState<string | undefined>();
  const a = useAsync();
  const supported = passkeysSupported();

  if (view === 'codes') return <RecoveryCodes codes={codes} handle={handle} onDone={() => void onSignedIn()} />;

  if (view === 'register') {
    const submit = (e: FormEvent) => {
      e.preventDefault();
      void a.run(async () => {
        const out = await noosid.register({ email: form.email.trim() || undefined, displayName: form.name.trim(), label: form.label.trim() });
        setCodes(out.recoveryCodes);
        setHandle(out.handle);
        setView('codes');
      });
    };
    return (
      <form onSubmit={submit} className="space-y-4" noValidate>
        <button type="button" onClick={() => setView('welcome')} className="inline-flex items-center gap-1 text-[13px] text-[var(--ng-text-muted)]">
          <ArrowLeft size={14} aria-hidden="true" /> {n.common.back}
        </button>
        <h1 className="g-display text-[28px]">{n.register.title}</h1>
        <Input label={n.register.name} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoComplete="name" required />
        <Input label={n.register.email} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete="email webauthn" />
        <Input
          label={n.register.deviceLabel}
          placeholder={n.register.devicePlaceholder}
          value={form.label}
          onChange={(e) => setForm({ ...form, label: e.target.value })}
        />
        <p className="text-[13px] leading-relaxed text-[var(--ng-text-muted)]">{n.register.hint}</p>
        <ErrorLine error={a.error} />
        <Btn type="submit" variant="primary" className="w-full" busy={a.busy} disabled={form.name.trim().length < 2 || (form.email.trim() !== '' && !form.email.includes('@'))}>
          <Fingerprint size={20} aria-hidden="true" />
          {a.busy ? n.register.working : n.register.submit}
        </Btn>
      </form>
    );
  }

  if (view === 'judge') {
    const submit = (e: FormEvent) => {
      e.preventDefault();
      void a.run(async () => {
        await noosid.judgeLogin(form.user.trim(), form.password);
        await onSignedIn();
      });
    };
    return (
      <form onSubmit={submit} className="space-y-4" noValidate>
        <button type="button" onClick={() => setView('welcome')} className="inline-flex items-center gap-1 text-[13px] text-[var(--ng-text-muted)]">
          <ArrowLeft size={14} aria-hidden="true" /> {n.common.back}
        </button>
        <h1 className="g-display text-[28px]">{n.judge.title}</h1>
        <p className="text-[14px] leading-relaxed text-[var(--ng-text-secondary)]">{n.judge.body}</p>
        <Input label={n.judge.user} value={form.user} onChange={(e) => setForm({ ...form, user: e.target.value })} autoComplete="username" autoCapitalize="none" spellCheck={false} />
        <Input label={n.judge.password} type={showPw ? 'text' : 'password'} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} autoComplete="current-password" />
        <label className="-mt-2 flex items-center gap-2 text-[13px] text-[var(--ng-text-secondary)]">
          <input type="checkbox" checked={showPw} onChange={(e) => setShowPw(e.target.checked)} /> {t.console.signup.showPassword}
        </label>
        <ErrorLine error={a.error} />
        <Btn type="submit" variant="primary" className="w-full" busy={a.busy} disabled={form.user.trim().length < 3 || !form.password}>
          {n.judge.submit}
        </Btn>
      </form>
    );
  }

  if (view === 'recover') {
    const submit = (e: FormEvent) => {
      e.preventDefault();
      void a.run(async () => {
        await noosid.recover(form.email.trim(), form.code.trim());
        await onSignedIn();
      });
    };
    return (
      <form onSubmit={submit} className="space-y-4" noValidate>
        <button type="button" onClick={() => setView('welcome')} className="inline-flex items-center gap-1 text-[13px] text-[var(--ng-text-muted)]">
          <ArrowLeft size={14} aria-hidden="true" /> {n.common.back}
        </button>
        <h1 className="g-display text-[28px]">{n.recover.title}</h1>
        <p className="text-[14px] text-[var(--ng-text-secondary)]">{n.recover.body}</p>
        <Input label={n.recover.email} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete="email" autoCapitalize="none" />
        <Input
          label={n.recover.code}
          value={form.code}
          onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
          placeholder="ABCD-EFGH"
          autoCapitalize="characters"
          className="font-mono-tabular"
        />
        <ErrorLine error={a.error} />
        <Btn type="submit" variant="primary" className="w-full" busy={a.busy} disabled={form.email.trim().length < 5 || form.code.trim().length < 8}>
          {n.recover.submit}
        </Btn>
      </form>
    );
  }

  return (
    <div className="space-y-6">
      {notice && (
        <p className="rounded-xl border border-[var(--ng-accent-border)] bg-[var(--ng-accent-tint)] p-3 text-[14px] text-[var(--ng-text-primary)]">{notice}</p>
      )}
      <div>
        <h1 className="g-display text-[34px]">{n.welcome.title}</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-[var(--ng-text-secondary)]">{n.welcome.body}</p>
      </div>
      <ul className="border-t border-[var(--ng-accent)]">
        {n.welcome.points.map((p, i) => {
          const Icon = [Fingerprint, ShieldCheck, Snowflake][i];
          return (
            <li key={p} className="flex items-start gap-3 border-b border-[var(--ng-accent)] py-3 text-[14px] text-[var(--ng-text-secondary)]">
              <Icon size={20} className="mt-0.5 shrink-0 text-[var(--ng-accent)]" aria-hidden="true" />
              <span>{p}</span>
            </li>
          );
        })}
      </ul>
      {!supported && <ErrorLine error={n.common.unsupported} />}
      <ErrorLine error={a.error} />
      <div className="space-y-2.5">
        <Btn variant="primary" className="w-full" onClick={() => setView('register')} disabled={!supported}>
          {n.welcome.create}
        </Btn>
        <Btn
          className="w-full"
          busy={a.busy}
          disabled={!supported}
          onClick={() =>
            a.run(async () => {
              await noosid.login();
              await onSignedIn();
            })
          }
        >
          <Key size={18} aria-hidden="true" />
          {n.welcome.signIn}
        </Btn>
        <Btn variant="ghost" className="w-full" onClick={() => setView('recover')}>
          <Lifebuoy size={16} aria-hidden="true" />
          {n.welcome.recover}
        </Btn>
        {judgeOn && (
          <Btn variant="ghost" className="w-full" onClick={() => setView('judge')}>
            {n.judge.open}
          </Btn>
        )}
      </div>
    </div>
  );
}

function RecoveryFinish({ onDone }: { onDone: () => Promise<void> }) {
  const { t } = useI18n();
  const a = useAsync();
  const [label, setLabel] = useState('');
  return (
    <div className="space-y-4">
      <h1 className="g-display text-[28px]">{t.noosid.recover.addPasskey}</h1>
      <p className="text-[14px] text-[var(--ng-text-secondary)]">{t.noosid.recover.addHint}</p>
      <Input label={t.noosid.devices.label} placeholder={t.noosid.register.devicePlaceholder} value={label} onChange={(e) => setLabel(e.target.value)} />
      <ErrorLine error={a.error} />
      <Btn
        variant="primary"
        className="w-full"
        busy={a.busy}
        onClick={() =>
          a.run(async () => {
            await noosid.addPasskey(label.trim());
            await onDone();
          })
        }
      >
        <Fingerprint size={20} aria-hidden="true" />
        {t.noosid.recover.addPasskey}
      </Btn>
    </div>
  );
}

/* --------------------------------------------------------------- tabs */

const statusTone: Record<string, string> = {
  PENDING: 'border-amber-400/60 bg-amber-500/10 text-amber-800 [[data-theme=dark]_&]:text-amber-200',
  APPROVED: 'border-emerald-400/60 bg-emerald-500/10 text-emerald-800 [[data-theme=dark]_&]:text-emerald-200',
  DENIED: 'border-rose-400/60 bg-rose-500/10 text-rose-800 [[data-theme=dark]_&]:text-rose-200',
  EXPIRED: 'border-[var(--ng-border-strong)] text-[var(--ng-text-muted)]',
};

function StatusPill({ status }: { status: Approval['status'] }) {
  const { t } = useI18n();
  return <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusTone[status]}`}>{t.noosid.approvals.status[status]}</span>;
}

/** Approval notifications on this device (Web Push). */
function PushCard({ compact = false }: { compact?: boolean }) {
  const { t } = useI18n();
  const pn = t.noosid.push;
  const [state, setState] = useState<'loading' | 'unsupported' | 'denied' | 'on' | 'off'>('loading');
  const a = useAsync();
  useEffect(() => {
    void push.status().then(setState).catch(() => setState('unsupported'));
  }, []);
  if (state === 'loading' || (compact && state !== 'off')) return null;
  const ios = typeof navigator !== 'undefined' && /iPhone|iPad/.test(navigator.userAgent) && !window.matchMedia('(display-mode: standalone)').matches;
  return (
    <Card className="space-y-2">
      <p className="text-[15px] font-semibold">{pn.title}</p>
      <p className="text-[13px] leading-relaxed text-[var(--ng-text-secondary)]">
        {state === 'unsupported' ? (ios ? pn.iosHint : pn.unsupported) : state === 'denied' ? pn.denied : state === 'on' ? pn.on : pn.body}
      </p>
      {(state === 'off' || state === 'on') && (
        <Btn
          variant={state === 'off' ? 'primary' : 'secondary'}
          className="w-full"
          busy={a.busy}
          onClick={() =>
            void a.run(async () => {
              if (state === 'off') await push.enable();
              else await push.disable();
              setState(await push.status());
            })
          }
        >
          {state === 'off' ? pn.enable : pn.disable}
        </Btn>
      )}
      <ErrorLine error={a.error === 'denied' ? pn.denied : a.error} />
    </Card>
  );
}

function ApprovalsTab() {
  const { t, locale } = useI18n();
  const n = t.noosid;
  const [list, setList] = useState<Approval[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () =>
      noosid
        .approvals()
        .then((r) => alive && setList(r.approvals))
        .catch((e) => alive && setError(errorText(e)));
    void load();
    const id = window.setInterval(load, 3000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, []);
  if (error) return <ErrorLine error={error} />;
  if (!list) return <p className="text-[14px] text-[var(--ng-text-muted)]">{n.common.loading}</p>;
  const pending = list.filter((a) => a.status === 'PENDING');
  const done = list.filter((a) => a.status !== 'PENDING');
  const Row = ({ a }: { a: Approval }) => (
    <li>
      <Link to={`/id/approve/${a.id}`} className="flex items-center gap-3 rounded-xl px-1 py-3 hover:bg-[var(--ng-bg-elevated)]">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--ng-bg-elevated)]">
          <Storefront size={20} aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold">{a.merchant}</span>
          <span className="block truncate font-mono-tabular text-[12px] text-[var(--ng-text-muted)]">
            {a.orderRef} · {new Date(a.createdAt).toLocaleTimeString(locale === 'vi' ? 'vi-VN' : 'en-US', { hour: '2-digit', minute: '2-digit' })}
          </span>
        </span>
        <span className="text-right">
          <span className="block font-mono-tabular text-[15px] font-semibold">{formatMoney(a.amountCents, a.currency, locale)}</span>
          <StatusPill status={a.status} />
        </span>
      </Link>
    </li>
  );
  return (
    <div className="space-y-5">
      <h1 className="g-display text-[28px]">{n.approvals.title}</h1>
      <PushCard compact />
      {list.length === 0 && <p className="text-[14px] leading-relaxed text-[var(--ng-text-muted)]">{n.approvals.empty}</p>}
      {pending.length > 0 && (
        <Card className="!border-[var(--ng-review)]">
          <h2 className="mb-1 font-display text-[13px] font-semibold uppercase tracking-[0.04em] text-[var(--ng-review)]">{n.approvals.pending}</h2>
          <ul className="divide-y divide-[var(--ng-border-subtle)]">
            {pending.map((a) => (
              <Row key={a.id} a={a} />
            ))}
          </ul>
        </Card>
      )}
      {done.length > 0 && (
        <Card>
          <h2 className="mb-1 text-[13px] font-semibold uppercase tracking-[0.06em] text-[var(--ng-text-muted)]">{n.approvals.history}</h2>
          <ul className="divide-y divide-[var(--ng-border-subtle)]">
            {done.map((a) => (
              <Row key={a.id} a={a} />
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

function kindIcon(kind: CredentialKind) {
  // A platform passkey may live in a phone or a laptop: show the biometric, not a guess.
  return kind === 'security_key' ? Key : kind === 'hybrid' || kind === 'virtual' ? DeviceMobile : Fingerprint;
}

function DevicesTab({ profile, reload }: { profile: Profile; reload: () => Promise<void> }) {
  const { t, locale } = useI18n();
  const d = t.noosid.devices;
  const a = useAsync();
  const [label, setLabel] = useState('');
  const only = profile.credentials.length <= 1;
  return (
    <div className="space-y-5">
      <div>
        <h1 className="g-display text-[28px]">{d.title}</h1>
        <p className="mt-2 text-[14px] leading-relaxed text-[var(--ng-text-secondary)]">{d.body}</p>
      </div>
      <ErrorLine error={a.error} />
      <ul className="space-y-2.5">
        {profile.credentials.map((c) => {
          const Icon = kindIcon(c.kind);
          return (
            <li key={c.id}>
              <Card className="flex items-center gap-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[var(--ng-accent-tint)] text-[var(--ng-accent-text)]">
                  <Icon size={22} aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-semibold">{c.label}</p>
                  <p className="text-[12px] text-[var(--ng-text-muted)]">
                    {d.kinds[c.kind]} · {c.backed_up ? d.synced : d.deviceBound}
                  </p>
                  <p className="text-[12px] text-[var(--ng-text-muted)]">
                    {fill(d.added, { date: dateFmt(c.created_at, locale) })}
                    {c.last_used_at ? ` · ${fill(d.used, { date: dateFmt(c.last_used_at, locale) })}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={only || a.busy}
                  title={only ? d.lastOnly : undefined}
                  onClick={() =>
                    a.run(async () => {
                      await noosid.removePasskey(c.id);
                      await reload();
                    })
                  }
                  className="min-h-[40px] rounded-lg px-3 text-[13px] font-semibold text-[var(--ng-deny)] disabled:opacity-35"
                >
                  {d.remove}
                </button>
              </Card>
            </li>
          );
        })}
      </ul>
      {only && <p className="text-[13px] text-amber-700 [[data-theme=dark]_&]:text-amber-300">{d.lastOnly}</p>}
      <Card className="space-y-3">
        <Input label={d.label} placeholder={t.noosid.register.devicePlaceholder} value={label} onChange={(e) => setLabel(e.target.value)} />
        <Btn
          variant="primary"
          className="w-full"
          busy={a.busy}
          onClick={() =>
            a.run(async () => {
              await noosid.addPasskey(label.trim());
              setLabel('');
              await reload();
            })
          }
        >
          <Key size={18} aria-hidden="true" />
          {d.add}
        </Btn>
      </Card>
    </div>
  );
}

function CardsTab({ profile, reload }: { profile: Profile; reload: () => Promise<void> }) {
  const { t } = useI18n();
  const c = t.noosid.cards;
  const a = useAsync();
  return (
    <div className="space-y-5">
      <div>
        <h1 className="g-display text-[28px]">{c.title}</h1>
        <p className="mt-2 text-[14px] leading-relaxed text-[var(--ng-text-secondary)]">{c.body}</p>
      </div>
      <ErrorLine error={a.error} />
      {profile.cards.length === 0 && <p className="text-[14px] text-[var(--ng-text-muted)]">{c.empty}</p>}
      <ul className="space-y-2.5">
        {profile.cards.map((card) => {
          const frozen = card.status === 'BLOCKED' && card.status_reason?.startsWith('Frozen by cardholder');
          const shopBlocked = card.status === 'BLOCKED' && !frozen;
          return (
            <li key={card.id}>
              <Card className="flex items-center gap-3">
                <span
                  className={`grid h-11 w-14 shrink-0 place-items-center rounded-lg ${frozen ? 'bg-[var(--ng-accent-tint)] text-[var(--ng-accent-text)]' : 'bg-[var(--ng-bg-elevated)]'}`}
                >
                  {frozen ? <Snowflake size={22} aria-hidden="true" /> : <CreditCard size={22} aria-hidden="true" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="whitespace-nowrap font-mono-tabular text-[14px] font-semibold">
                    {card.bin.slice(0, 4)} {card.bin.slice(4)}•• {card.last4}
                  </p>
                  <p className="truncate text-[12px] text-[var(--ng-text-muted)]">
                    {card.brand} · {card.issuer} · {card.merchant}
                    {!card.livemode && ` · ${t.noosid.common.test}`}
                  </p>
                  <p className="text-[12px] font-semibold">
                    {frozen ? c.frozen : shopBlocked ? c.blockedByShop : c.active}
                  </p>
                </div>
                {!shopBlocked && (
                  <Btn
                    className="!min-h-[40px] !px-3 !text-[13px]"
                    busy={a.busy}
                    onClick={() =>
                      a.run(async () => {
                        await noosid.setFrozen(card.id, !frozen);
                        await reload();
                      })
                    }
                  >
                    {frozen ? c.unfreeze : c.freeze}
                  </Btn>
                )}
              </Card>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ShopsTab({ profile, reload }: { profile: Profile; reload: () => Promise<void> }) {
  const { t, locale } = useI18n();
  const s = t.noosid.shops;
  const a = useAsync();
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  return (
    <div className="space-y-5">
      <div>
        <h1 className="g-display text-[28px]">{s.title}</h1>
        <p className="mt-2 text-[14px] text-[var(--ng-text-secondary)]">{s.body}</p>
      </div>
      <ErrorLine error={a.error} />
      {profile.links.length === 0 && <p className="text-[14px] leading-relaxed text-[var(--ng-text-muted)]">{s.empty}</p>}
      <ul className="space-y-2.5">
        {profile.links.map((l) => (
          <li key={l.id}>
            <Card className="flex items-center gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[var(--ng-bg-elevated)]">
                <Storefront size={22} aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-semibold">
                  {l.merchant}
                  {!l.livemode && <span className="ml-2 rounded bg-amber-500/15 px-1.5 text-[11px] text-amber-800 [[data-theme=dark]_&]:text-amber-200">{t.noosid.common.test}</span>}
                </p>
                <p className="text-[12px] text-[var(--ng-text-muted)]">
                  {fill(s.since, { date: dateFmt(l.created_at, locale) })} · {fill(s.approvals, { n: l.approvals })}
                </p>
              </div>
              <button
                type="button"
                className="min-h-[40px] rounded-lg px-3 text-[13px] font-semibold text-[var(--ng-deny)]"
                onClick={() =>
                  a.run(async () => {
                    await noosid.unlink(l.id);
                    await reload();
                  })
                }
              >
                {s.unlink}
              </button>
            </Card>
          </li>
        ))}
      </ul>
      <Card>
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (code.trim().length >= 8) navigate(`/id/link/${code.trim().toUpperCase()}`);
          }}
        >
          <div className="flex-1">
            <Input label={s.linkCode} placeholder={s.codePlaceholder} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} className="font-mono-tabular" />
          </div>
          <Btn type="submit" disabled={code.trim().length < 8}>
            <LinkIcon size={16} aria-hidden="true" />
            {s.link}
          </Btn>
        </form>
      </Card>
    </div>
  );
}

function AccountTab({ profile, reload, onSignOut }: { profile: Profile; reload: () => Promise<void>; onSignOut: () => void }) {
  const { t, locale } = useI18n();
  const ac = t.noosid.account;
  const a = useAsync();
  const [codes, setCodes] = useState<string[] | null>(null);
  if (codes) {
    return (
      <RecoveryCodes
        codes={codes}
        onDone={() => {
          setCodes(null);
          void reload();
        }}
      />
    );
  }
  return (
    <div className="space-y-5">
      <h1 className="g-display text-[28px]">{ac.title}</h1>
      <PushCard />
      <Card className="space-y-1">
        <p className="text-[17px] font-semibold">{profile.user.displayName}</p>
        <p className="text-[14px] text-[var(--ng-text-secondary)]">{profile.user.email ?? ''}</p>
        <p className="font-mono-tabular text-[13px] text-[var(--ng-accent-text)]">{profile.user.handle}</p>
        <p className="text-[12px] text-[var(--ng-text-muted)]">
          {ac.since} {dateFmt(profile.user.createdAt, locale)}
        </p>
      </Card>
      <Card className="space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-[15px] font-semibold">{ac.recovery}</p>
          <p className={`text-[13px] ${profile.recoveryCodesLeft < 3 ? 'text-[var(--ng-deny)]' : 'text-[var(--ng-text-muted)]'}`}>
            {fill(ac.recoveryLeft, { n: profile.recoveryCodesLeft })}
          </p>
        </div>
        <ErrorLine error={a.error} />
        <Btn
          className="w-full"
          busy={a.busy}
          onClick={() => {
            if (!window.confirm(ac.regenerateConfirm)) return;
            void a.run(async () => setCodes((await noosid.regenerateCodes()).recoveryCodes));
          }}
        >
          {ac.regenerate}
        </Btn>
      </Card>
      <Card>
        <p className="text-[15px] font-semibold">{ac.install}</p>
        <p className="mt-1 text-[13px] text-[var(--ng-text-muted)]">{ac.installHint}</p>
      </Card>
      <Btn variant="danger" className="w-full" onClick={onSignOut}>
        {t.noosid.common.signOut}
      </Btn>
    </div>
  );
}

function TabBar() {
  const { t } = useI18n();
  const items = [
    { to: '/id', label: t.noosid.tabs.approvals, icon: ShieldCheck, end: true },
    { to: '/id/passkeys', label: t.noosid.tabs.devices, icon: Key },
    { to: '/id/cards', label: t.noosid.tabs.cards, icon: CreditCard },
    { to: '/id/shops', label: t.noosid.tabs.shops, icon: Storefront },
    { to: '/id/account', label: t.noosid.tabs.account, icon: UserCircle },
  ];
  return (
    <nav
      aria-label="NoosID"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-[var(--ng-border-subtle)] bg-[var(--ng-bg-surface)]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
    >
      <ul className="mx-auto grid max-w-md grid-cols-5">
        {items.map(({ to, label, icon: Icon, end }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex min-h-[60px] flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                  isActive ? 'text-[var(--ng-accent-text)]' : 'text-[var(--ng-text-muted)]'
                }`
              }
            >
              <Icon size={22} aria-hidden="true" />
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/* ------------------------------------------------------------ approve */

function ApprovePage({ onAuthLost }: { onAuthLost: () => void }) {
  const { id = '' } = useParams();
  const { t, locale } = useI18n();
  const ap = t.noosid.approve;
  const [approval, setApproval] = useState<Approval | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [result, setResult] = useState<{ status: string; verdict: string } | null>(null);
  const a = useAsync();

  useEffect(() => {
    noosid
      .approval(id)
      .then(setApproval)
      .catch((e) => {
        if (e instanceof NoosidError && e.status === 401) onAuthLost();
        else setLoadError(e instanceof NoosidError && e.status === 404 ? ap.notFound : errorText(e));
      });
  }, [id, ap.notFound, onAuthLost]);

  if (loadError) return <ErrorLine error={loadError} />;
  if (!approval) return <p className="text-[14px] text-[var(--ng-text-muted)]">{t.noosid.common.loading}</p>;

  const decide = (action: 'approve' | 'deny') =>
    a.run(async () => {
      const r = await noosid.decide(approval.id, action);
      setResult(r);
      setApproval(await noosid.approval(approval.id));
    });

  const pending = approval.status === 'PENDING' && !result;
  const outcome =
    result?.status === 'DENIED' ? ap.denied : result?.verdict === 'HOLD' ? ap.held : result?.status === 'APPROVED' ? ap.approved : null;

  return (
    <div className="space-y-5">
      <Link to="/id" className="inline-flex items-center gap-1 text-[13px] text-[var(--ng-text-muted)]">
        <ArrowLeft size={14} aria-hidden="true" /> {t.noosid.tabs.approvals}
      </Link>
      <Card className="text-center">
        <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[var(--ng-text-muted)]">{ap.eyebrow}</p>
        <p className="mt-3 font-mono-tabular text-[34px] font-bold leading-none tracking-[-0.02em]">
          {formatMoney(approval.amountCents, approval.currency, locale)}
        </p>
        <p className="mt-2 text-[16px] font-semibold">{fill(ap.to, { merchant: approval.merchant })}</p>
        {!approval.livemode && (
          <p className="mx-auto mt-3 w-fit rounded-full border border-amber-400/60 bg-amber-500/10 px-3 py-1 text-[12px] text-amber-800 [[data-theme=dark]_&]:text-amber-200">
            {ap.testMode}
          </p>
        )}
        <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-left text-[14px]">
          <dt className="text-[var(--ng-text-muted)]">{ap.order}</dt>
          <dd className="text-right font-mono-tabular">{approval.orderRef}</dd>
          {approval.card && (
            <>
              <dt className="text-[var(--ng-text-muted)]">{ap.card}</dt>
              <dd className="text-right font-mono-tabular">
                {approval.card.bin}•• {approval.card.last4}
              </dd>
            </>
          )}
          <dt className="text-[var(--ng-text-muted)]">{ap.expires}</dt>
          <dd className="text-right font-mono-tabular">
            {new Date(approval.expiresAt).toLocaleTimeString(locale === 'vi' ? 'vi-VN' : 'en-US', { hour: '2-digit', minute: '2-digit' })}
          </dd>
        </dl>
      </Card>

      {outcome ? (
        <p
          role="status"
          className={`flex items-start gap-2 rounded-xl border p-4 text-[15px] ${
            result?.status === 'DENIED'
              ? 'border-rose-400/50 bg-rose-500/10'
              : result?.verdict === 'HOLD'
                ? 'border-amber-400/60 bg-amber-500/10'
                : 'border-emerald-400/60 bg-emerald-500/10'
          }`}
        >
          {result?.status === 'DENIED' ? <XCircle size={22} aria-hidden="true" /> : <CheckCircle size={22} aria-hidden="true" />}
          {outcome}
        </p>
      ) : !pending ? (
        <p className="flex items-center gap-2 text-[15px]">
          <StatusPill status={approval.status} /> {fill(ap.closed, { status: t.noosid.approvals.status[approval.status].toLowerCase() })}
        </p>
      ) : (
        <>
          <ErrorLine error={a.error} />
          <div className="space-y-2.5">
            <Btn variant="primary" className="w-full !min-h-[56px] !text-[17px]" busy={a.busy} onClick={() => decide('approve')}>
              <Fingerprint size={22} aria-hidden="true" />
              {a.busy ? ap.working : ap.approve}
            </Btn>
            <Btn variant="danger" className="w-full" busy={a.busy} onClick={() => decide('deny')}>
              {ap.deny}
            </Btn>
          </div>
        </>
      )}

      <details className="rounded-xl border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-inset)] p-3">
        <summary className="cursor-pointer text-[13px] font-semibold text-[var(--ng-text-secondary)]">{ap.signedText}</summary>
        <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-all font-mono-tabular text-[11px] leading-relaxed text-[var(--ng-text-secondary)]">
          {approval.canonical.approve}
        </pre>
      </details>
    </div>
  );
}

/* ---------------------------------------------------------------- link */

function LinkPage() {
  const { code = '' } = useParams();
  const { t } = useI18n();
  const l = t.noosid.link;
  const navigate = useNavigate();
  const [preview, setPreview] = useState<{ merchant: string; livemode: boolean; expired: boolean; claimed: boolean } | null>(null);
  const [done, setDone] = useState(false);
  const a = useAsync();
  useEffect(() => {
    noosid
      .previewLink(code)
      .then(setPreview)
      .catch((e) => a.setError(errorText(e)));
  }, [code]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!preview) return a.error ? <ErrorLine error={a.error} /> : <p className="text-[14px] text-[var(--ng-text-muted)]">{t.noosid.common.loading}</p>;
  if (preview.expired || preview.claimed) return <ErrorLine error={l.expired} />;
  return (
    <div className="space-y-5">
      <Card className="text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center border border-[var(--ng-accent)] text-[var(--ng-accent)]">
          <Storefront size={28} aria-hidden="true" />
        </span>
        <h1 className="mt-4 font-display text-[22px] font-bold">{fill(l.title, { merchant: preview.merchant })}</h1>
        <p className="mt-2 text-[14px] text-[var(--ng-text-secondary)]">{fill(l.body, { merchant: preview.merchant })}</p>
        <p className="mt-3 font-mono-tabular text-[13px] text-[var(--ng-text-muted)]">{code}</p>
      </Card>
      {done ? (
        <>
          <p role="status" className="flex items-start gap-2 rounded-xl border border-emerald-400/60 bg-emerald-500/10 p-4 text-[15px]">
            <CheckCircle size={22} aria-hidden="true" /> {fill(l.done, { merchant: preview.merchant })}
          </p>
          <Btn className="w-full" onClick={() => navigate('/id/shops')}>
            {t.noosid.tabs.shops}
          </Btn>
        </>
      ) : (
        <>
          <ErrorLine error={a.error} />
          <Btn
            variant="primary"
            className="w-full"
            busy={a.busy}
            onClick={() =>
              a.run(async () => {
                await noosid.claimLink(code);
                setDone(true);
              })
            }
          >
            <LinkIcon size={18} aria-hidden="true" />
            {fill(l.confirm, { merchant: preview.merchant })}
          </Btn>
        </>
      )}
    </div>
  );
}

/* ----------------------------------------------------------------- app */

export default function NoosIdApp() {
  const { t } = useI18n();
  const n = t.noosid;
  const { profile, state, reload } = useProfile();
  const location = useLocation();
  const navigate = useNavigate();
  usePwaHead();
  useDocumentMeta({ title: `${n.appName} — ${n.tagline}`, description: n.welcome.body, canonicalPath: '/id' });

  const onAuthLost = useCallback(() => void reload(), [reload]);
  const notice = useMemo(
    () => (location.pathname.startsWith('/id/link/') ? n.link.signInFirst : location.pathname.startsWith('/id/approve/') ? n.approve.signInFirst : undefined),
    [location.pathname, n.link.signInFirst, n.approve.signInFirst],
  );

  if (state === 'loading') {
    return (
      <Shell>
        <p className="text-[14px] text-[var(--ng-text-muted)]">{n.common.loading}</p>
      </Shell>
    );
  }
  if (state === 'out' || !profile) {
    return (
      <Shell>
        <SignedOut onSignedIn={reload} notice={notice} />
      </Shell>
    );
  }
  if (profile.recovery) {
    return (
      <Shell>
        <RecoveryFinish onDone={reload} />
      </Shell>
    );
  }

  const signOut = async () => {
    await noosid.logout();
    await reload();
    navigate('/id');
  };

  return (
    <Shell nav={<TabBar />}>
      <Routes>
        <Route index element={<ApprovalsTab />} />
        <Route path="approve/:id" element={<ApprovePage onAuthLost={onAuthLost} />} />
        <Route path="link/:code" element={<LinkPage />} />
        <Route path="passkeys" element={<DevicesTab profile={profile} reload={reload} />} />
        <Route path="cards" element={<CardsTab profile={profile} reload={reload} />} />
        <Route path="shops" element={<ShopsTab profile={profile} reload={reload} />} />
        <Route path="account" element={<AccountTab profile={profile} reload={reload} onSignOut={() => void signOut()} />} />
        <Route path="*" element={<Navigate to="/id" replace />} />
      </Routes>
    </Shell>
  );
}
