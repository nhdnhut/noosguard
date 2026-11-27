import { useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { CheckCircle, RocketLaunch } from '@phosphor-icons/react';
import { BrandLogo } from '../../../components/common/BrandLogo';
import { ConsoleApiError } from '../../../console/api';
import { useConsole } from '../../../console/ConsoleAuth';
import { Btn, ErrorNote, Field } from '../../../console/ui';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { usePreferences } from '../../../hooks/usePreferences';
import { useI18n } from '../../../i18n/I18nProvider';

export default function AdminSignupPage() {
  const { t } = useI18n();
  const s = t.console.signup;
  const { adminTheme } = usePreferences();
  const { user, ready, signup, tenant } = useConsole();
  const [form, setForm] = useState({ company: '', name: '', email: '', password: '', website: '', industry: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useDocumentMeta({ title: `${s.title} | NoosGuard`, description: s.subtitle, canonicalPath: ROUTES.adminSignup });
  if (ready && user) return <Navigate to={!tenant || tenant.status === 'ONBOARDING' ? ROUTES.adminOnboarding : ROUTES.admin} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await signup({
        company: form.company.trim(),
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        website: form.website.trim() || undefined,
        industry: form.industry.trim() || undefined,
      });
    } catch (err) {
      setError(err instanceof ConsoleApiError ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  return (
    <div data-admin-theme={adminTheme} className="ng-sheet min-h-screen px-4 py-10 text-[var(--ng-admin-text)]">
      <div className="mx-auto grid w-full max-w-5xl items-start gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <div className="pt-4">
          <BrandLogo />
          <h1 className="mt-8 font-display text-3xl font-bold leading-tight tracking-[-0.02em] sm:text-4xl">{s.title}</h1>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-[var(--ng-admin-text-secondary)]">{s.subtitle}</p>
          <ul className="mt-6 space-y-2.5 text-sm">
            {s.points.map((p) => (
              <li key={p} className="flex items-start gap-2 text-[var(--ng-admin-text-secondary)]">
                <CheckCircle size={17} weight="fill" className="mt-0.5 shrink-0 text-[var(--ng-accent)]" aria-hidden="true" />
                {p}
              </li>
            ))}
          </ul>
        </div>
        <form onSubmit={submit} className="cf-admin-panel grid gap-3.5 rounded-2xl p-6 sm:grid-cols-2" noValidate>
          <div className="sm:col-span-2">
            <Field label={s.company} required value={form.company} onChange={set('company')} autoComplete="organization" />
          </div>
          <Field label={s.name} required value={form.name} onChange={set('name')} autoComplete="name" />
          <Field label={s.email} type="email" required value={form.email} onChange={set('email')} autoComplete="email" />
          <div className="sm:col-span-2">
            <Field label={s.password} type="password" required minLength={12} value={form.password} onChange={set('password')} autoComplete="new-password" />
          </div>
          <Field label={s.website} value={form.website} onChange={set('website')} placeholder="shop.example.vn" />
          <Field label={s.industry} value={form.industry} onChange={set('industry')} />
          <div className="sm:col-span-2">
            <ErrorNote error={error} />
            <Btn
              type="submit"
              variant="primary"
              busy={busy}
              className="mt-1 w-full"
              disabled={form.company.trim().length < 2 || form.name.trim().length < 2 || !form.email.includes('@') || form.password.length < 12}
            >
              <RocketLaunch size={15} aria-hidden="true" />
              {busy ? s.submitting : s.submit}
            </Btn>
            <p className="mt-3 text-center text-xs text-[var(--ng-admin-text-muted)]">
              {s.haveAccount}{' '}
              <Link to={ROUTES.adminLogin} className="font-semibold text-[var(--ng-accent-text)] hover:underline">
                {s.signIn}
              </Link>
            </p>
          </div>
        </form>
      </div>
    </div>
  );
}
