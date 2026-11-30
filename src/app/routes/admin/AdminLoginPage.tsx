import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ROUTES } from '../../../config/brand';
import { SignIn } from '@phosphor-icons/react';
import { BrandLogo } from '../../../components/common/BrandLogo';
import { ConsoleApiError } from '../../../console/api';
import { useConsole } from '../../../console/ConsoleAuth';
import { Btn, ErrorNote, Field } from '../../../console/ui';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { usePreferences } from '../../../hooks/usePreferences';
import { useI18n } from '../../../i18n/I18nProvider';

interface DemoInfo {
  enabled: boolean;
  judged?: boolean;
  password?: string;
  accounts?: Array<{ email: string; name: string; role: string }>;
}

export default function AdminLoginPage({ area = 'dash' }: { area?: 'dash' | 'ops' }) {
  const { t } = useI18n();
  const { adminTheme } = usePreferences();
  const { user, ready, login, loginMfa } = useConsole();
  const [ticket, setTicket] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const c = t.console;
  const [demo, setDemo] = useState<DemoInfo | null>(null);
  useEffect(() => {
    fetch('/api/public/demo', { credentials: 'same-origin' })
      .then((r) => (r.ok ? r.json() : { enabled: false }))
      .then(setDemo)
      .catch(() => setDemo({ enabled: false }));
  }, []);
  const roleLabel = (r: string) =>
    (c.memberRoles as Record<string, string>)[r] ?? (c.roles as Record<string, string>)[r] ?? r;

  useDocumentMeta({ title: `${c.login.title} | NoosGuard`, description: c.login.subtitle, canonicalPath: '/admin/login' });

  // Staff land in the platform admin, businesses in their dashboard.
  const home = (platform: boolean) => (location.state as { from?: string } | null)?.from ?? (platform ? ROUTES.ops : ROUTES.admin);
  if (ready && user) return <Navigate to={home(user.platform)} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const me = ticket ? await loginMfa(ticket, code.trim()) : await login(email.trim(), password);
      if ('mfaRequired' in me) {
        setTicket(me.ticket);
        return;
      }
      navigate(home(me.user.platform), { replace: true });
    } catch (err) {
      const known: Record<string, string> = { unauthorized: ticket ? t.console.account.codeWrong : c.login.wrong, rate_limited: c.login.tooMany, use_admin_host: c.login.useAdmin, use_dash_host: c.login.useDash };
      if (err instanceof ConsoleApiError && (err.code === 'use_admin_host' || err.code === 'use_dash_host')) setTicket(null);
      setError(err instanceof ConsoleApiError ? (known[err.code] ?? err.message) : c.login.network);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      data-admin-theme={adminTheme}
      className="ng-sheet flex min-h-screen items-center justify-center px-4 py-12 text-[var(--ng-admin-text)]"
    >
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <BrandLogo />
        </div>
        <form onSubmit={submit} className="cf-admin-panel space-y-4 rounded-2xl p-6" noValidate>
          <div>
            <h1 className="font-display text-xl font-bold">{area === 'ops' ? t.platform.title : c.login.title}</h1>
            <p className="mt-1 text-sm text-[var(--ng-admin-text-muted)]">{area === 'ops' ? t.platform.staffOnly : c.login.subtitle}</p>
          </div>
          {ticket ? (
            <>
              <p className="text-sm text-[var(--ng-admin-text-secondary)]">{t.console.account.loginStep}</p>
              <Field
                label={t.console.account.code}
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                hint={t.console.account.codeHint}
              />
            </>
          ) : (
            <>
              <Field label={c.login.email} type="text" inputMode="email" autoCapitalize="none" spellCheck={false} autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
              <Field
                label={c.login.password}
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </>
          )}
          {area === 'dash' && (
            <Link to={`${ROUTES.adminForgot}${email.includes('@') ? `?email=${encodeURIComponent(email.trim())}` : ''}`} className="-mt-2 block text-right text-xs font-semibold text-[var(--ng-accent-text)] hover:underline">
              {t.console.signup.forgot}
            </Link>
          )}
          <ErrorNote error={error} />
          <Btn type="submit" variant="primary" busy={busy} className="w-full">
            <SignIn size={15} aria-hidden="true" />
            {busy ? c.login.submitting : c.login.submit}
          </Btn>
          {area === 'dash' && (
          <p className="mt-3 text-center text-xs text-[var(--ng-admin-text-muted)]">
            {t.console.signup.noAccount}{' '}
            <Link to={ROUTES.adminSignup} className="font-semibold text-[var(--ng-accent-text)] hover:underline">
              {t.console.signup.create}
            </Link>
          </p>
          )}
        </form>

        {area === 'dash' && demo?.enabled && demo.accounts && (
          <div className="cf-admin-panel mt-4 rounded-2xl p-4 text-xs">
            <p className="font-semibold">{demo.judged ? c.login.judgeTitle : c.login.devTitle}</p>
            <p className="mt-0.5 text-[var(--ng-admin-text-muted)]">{c.login.devNote.replace('{password}', demo.password ?? '')}</p>
            <ul className="mt-3 space-y-1.5">
              {demo.accounts.map((a) => (
                <li key={a.email}>
                  <button
                    type="button"
                    onClick={() => {
                      setEmail(a.email);
                      setPassword(demo.password ?? '');
                    }}
                    className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-[var(--ng-admin-hover)]"
                  >
                    <span className="font-mono-tabular">{a.email}</span>
                    <span className="text-[var(--ng-admin-text-muted)]">{roleLabel(a.role)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
