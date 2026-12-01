import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ROUTES } from '../../../config/brand';
import { SignIn } from '@phosphor-icons/react';
import { BrandLogo } from '../../../components/common/BrandLogo';
import { ConsoleApiError } from '../../../console/api';
import { useConsole } from '../../../console/ConsoleAuth';
import { Btn, ErrorNote, Field, PasswordField } from '../../../console/ui';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { usePreferences } from '../../../hooks/usePreferences';
import { useI18n } from '../../../i18n/I18nProvider';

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
        <form onSubmit={submit} className="cf-admin-panel space-y-4 p-6" noValidate>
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
              <PasswordField
                label={c.login.password}
                showLabel={t.console.signup.showPassword}
                hideLabel={t.console.signup.hidePassword}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </>
          )}
          {!ticket && (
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

      </div>
    </div>
  );
}
