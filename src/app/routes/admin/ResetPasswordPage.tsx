import { useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BrandLogo } from '../../../components/common/BrandLogo';
import { api, ConsoleApiError } from '../../../console/api';
import { Btn, Callout, ErrorNote, PasswordField } from '../../../console/ui';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { usePreferences } from '../../../hooks/usePreferences';
import { useI18n } from '../../../i18n/I18nProvider';

/** Completes a one-time password link issued from the platform admin. */
export default function ResetPasswordPage() {
  const { t } = useI18n();
  const r = t.platform.reset;
  const { adminTheme } = usePreferences();
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const navigate = useNavigate();
  useDocumentMeta({ title: `${r.title} | NoosGuard`, description: r.subtitle, canonicalPath: ROUTES.resetPassword });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      // The new password ends every session; nobody is signed in automatically.
      const res = await api.post<{ loginUrl: string }>('/auth/reset', { token, password });
      setDone(res.loginUrl);
    } catch (err) {
      setError(err instanceof ConsoleApiError && err.code === 'reset_invalid' ? r.invalid : err instanceof ConsoleApiError && err.code === 'invalid_request' ? t.console.signup.errors.password : err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div data-admin-theme={adminTheme} className="grid min-h-screen place-items-center bg-[var(--ng-admin-bg)] px-4 text-[var(--ng-admin-text)]">
      <form onSubmit={submit} className="cf-admin-panel w-full max-w-sm space-y-4 p-6">
        <BrandLogo showParent={false} size="sm" tone={adminTheme} to={ROUTES.home} />
        <div>
          <h1 className="text-lg font-semibold">{r.title}</h1>
          <p className="mt-1 text-xs text-[var(--ng-admin-text-muted)]">{token ? r.subtitle : r.missing}</p>
        </div>
        {done ? (
          <>
            <Callout tone="ok" live>{r.done}</Callout>
            <a href={done} className="block w-full bg-[var(--ng-accent)] px-4 py-2.5 text-center text-sm font-semibold text-white hover:opacity-90">{r.signIn}</a>
          </>
        ) : token && (
          <>
            <PasswordField
              label={r.password}
              autoComplete="new-password"
              minLength={10}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              showLabel={t.console.signup.showPassword}
              hideLabel={t.console.signup.hidePassword}
              strengthLabels={t.console.signup.strength}
            />
            <Btn type="submit" variant="primary" busy={busy} className="w-full">{r.submit}</Btn>
          </>
        )}
        <ErrorNote error={error} />
        {(!token || error === r.invalid) && (
          <button type="button" onClick={() => navigate(ROUTES.adminForgot)} className="mr-4 text-xs font-semibold text-[var(--ng-accent-text)] hover:underline">{r.requestNew}</button>
        )}
        {!token && <button type="button" onClick={() => navigate(ROUTES.adminLogin)} className="text-xs font-semibold text-[var(--ng-accent-text)] hover:underline">{t.console.signup.signIn}</button>}
      </form>
    </div>
  );
}
