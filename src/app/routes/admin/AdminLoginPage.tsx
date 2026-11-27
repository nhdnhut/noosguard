import { useState, type FormEvent } from 'react';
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

const DEV_ACCOUNTS = [
  ['admin@noosguard.local', 'PLATFORM_ADMIN'],
  ['analyst@noosguard.local', 'FRAUD_ANALYST'],
  ['approver@amazoo.local', 'MERCHANT_APPROVER'],
  ['auditor@noosguard.local', 'AUDITOR'],
] as const;

export default function AdminLoginPage() {
  const { t } = useI18n();
  const { adminTheme } = usePreferences();
  const { user, ready, login } = useConsole();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const c = t.console;

  useDocumentMeta({ title: `${c.login.title} | NoosGuard`, description: c.login.subtitle, canonicalPath: '/admin/login' });

  if (ready && user) return <Navigate to={(location.state as { from?: string } | null)?.from ?? '/admin'} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(email.trim(), password);
      navigate((location.state as { from?: string } | null)?.from ?? '/admin', { replace: true });
    } catch (err) {
      setError(err instanceof ConsoleApiError ? err.message : String(err));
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
            <h1 className="font-display text-xl font-bold">{c.login.title}</h1>
            <p className="mt-1 text-sm text-[var(--ng-admin-text-muted)]">{c.login.subtitle}</p>
          </div>
          <Field label={c.login.email} type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <Field
            label={c.login.password}
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <ErrorNote error={error} />
          <Btn type="submit" variant="primary" busy={busy} className="w-full">
            <SignIn size={15} aria-hidden="true" />
            {busy ? c.login.submitting : c.login.submit}
          </Btn>
          <p className="mt-3 text-center text-xs text-[var(--ng-admin-text-muted)]">
            {t.console.signup.noAccount}{' '}
            <Link to={ROUTES.adminSignup} className="font-semibold text-[var(--ng-accent-text)] hover:underline">
              {t.console.signup.create}
            </Link>
          </p>
        </form>

        {import.meta.env.DEV || import.meta.env.VITE_APP_ENV !== 'production' ? (
          <div className="cf-admin-panel mt-4 rounded-2xl p-4 text-xs">
            <p className="font-semibold">{c.login.devTitle}</p>
            <p className="mt-0.5 text-[var(--ng-admin-text-muted)]">{c.login.devNote}</p>
            <ul className="mt-3 space-y-1.5">
              {DEV_ACCOUNTS.map(([mail, role]) => (
                <li key={mail}>
                  <button
                    type="button"
                    onClick={() => {
                      setEmail(mail);
                      setPassword('NoosGuard!2026-demo');
                    }}
                    className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-[var(--ng-admin-hover)]"
                  >
                    <span className="font-mono-tabular">{mail}</span>
                    <span className="text-[var(--ng-admin-text-muted)]">{c.roles[role]}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </div>
  );
}
