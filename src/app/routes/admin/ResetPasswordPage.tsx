import { useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BrandLogo } from '../../../components/common/BrandLogo';
import { api, type MePayload } from '../../../console/api';
import { Btn, ErrorNote, Field } from '../../../console/ui';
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
  const navigate = useNavigate();
  useDocumentMeta({ title: `${r.title} | NoosGuard`, description: r.subtitle, canonicalPath: ROUTES.resetPassword });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const me = await api.post<MePayload>('/auth/reset', { token, password });
      // Full reload so the console picks up the new session.
      window.location.assign(me.user.platform ? ROUTES.ops : ROUTES.admin);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div data-admin-theme={adminTheme} className="grid min-h-screen place-items-center bg-[var(--ng-admin-bg)] px-4 text-[var(--ng-admin-text)]">
      <form onSubmit={submit} className="cf-admin-panel w-full max-w-sm space-y-4 rounded-2xl p-6">
        <BrandLogo showParent={false} size="sm" tone={adminTheme} to={ROUTES.home} />
        <div>
          <h1 className="text-lg font-semibold">{r.title}</h1>
          <p className="mt-1 text-xs text-[var(--ng-admin-text-muted)]">{token ? r.subtitle : r.missing}</p>
        </div>
        {token && (
          <>
            <Field label={r.password} type="password" autoComplete="new-password" minLength={10} required value={password} onChange={(e) => setPassword(e.target.value)} />
            <Btn type="submit" variant="primary" busy={busy} className="w-full">{r.submit}</Btn>
          </>
        )}
        <ErrorNote error={error} />
        {!token && <button type="button" onClick={() => navigate(ROUTES.adminLogin)} className="text-xs font-semibold text-[var(--ng-accent-text)] hover:underline">{t.console.signup.signIn}</button>}
      </form>
    </div>
  );
}
