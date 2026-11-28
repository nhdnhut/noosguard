import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BrandLogo } from '../../../components/common/BrandLogo';
import { api, ConsoleApiError } from '../../../console/api';
import { Btn, Callout, Field, fill } from '../../../console/ui';
import { BRAND, ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { usePreferences } from '../../../hooks/usePreferences';
import { useI18n } from '../../../i18n/I18nProvider';

/** Self-serve password reset request. Same answer whether or not the email has an account. */
export default function ForgotPasswordPage() {
  const { t } = useI18n();
  const s = t.console.signup;
  const f = s.forgotPage;
  const { adminTheme } = usePreferences();
  const [params] = useSearchParams();
  const [email, setEmail] = useState(params.get('email') ?? '');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<'sent' | 'nomail' | null>(null);
  const [busy, setBusy] = useState(false);
  useDocumentMeta({ title: `${f.title} | NoosGuard`, description: f.subtitle, canonicalPath: ROUTES.adminForgot });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError(s.errors.email);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const r = await api.post<{ mail: boolean }>('/auth/forgot', { email: email.trim() });
      setResult(r.mail ? 'sent' : 'nomail');
    } catch (err) {
      setError(err instanceof ConsoleApiError && err.code === 'rate_limited' ? s.errors.rateLimited : s.errors.generic);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div data-admin-theme={adminTheme} className="ng-sheet grid min-h-screen place-items-center px-4 py-10 text-[var(--ng-admin-text)]">
      <form onSubmit={submit} className="cf-admin-panel w-full max-w-sm space-y-4 p-6" noValidate>
        <BrandLogo showParent={false} size="sm" tone={adminTheme} to={ROUTES.home} />
        <div>
          <h1 className="font-display text-xl font-bold">{f.title}</h1>
          <p className="mt-1 text-sm text-[var(--ng-admin-text-muted)]">{f.subtitle}</p>
        </div>
        {result === 'sent' ? (
          <Callout tone="ok" live>{fill(f.sent, { email: email.trim() })}</Callout>
        ) : result === 'nomail' ? (
          <Callout tone="warn" live>
            {f.noMail.split('{contact}')[0]}
            <a href={`mailto:${BRAND.contactEmail}`} className="font-semibold underline">{BRAND.contactEmail}</a>
            {f.noMail.split('{contact}')[1]}
          </Callout>
        ) : (
          <>
            <Field label={t.console.login.email} type="email" inputMode="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} error={error} />
            <Btn type="submit" variant="primary" busy={busy} className="w-full">{f.submit}</Btn>
          </>
        )}
        <Link to={ROUTES.adminLogin} className="block text-xs font-semibold text-[var(--ng-accent-text)] hover:underline">{f.back}</Link>
      </form>
    </div>
  );
}
