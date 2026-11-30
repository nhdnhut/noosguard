import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle, EnvelopeSimple, RocketLaunch } from '@phosphor-icons/react';
import { BrandLogo } from '../../../components/common/BrandLogo';
import { ConsoleApiError, type SignupPending } from '../../../console/api';
import { useConsole } from '../../../console/ConsoleAuth';
import { Btn, Callout, Field, fill, PasswordField } from '../../../console/ui';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { usePreferences } from '../../../hooks/usePreferences';
import { useI18n } from '../../../i18n/I18nProvider';

type Kind = 'INDIVIDUAL' | 'BUSINESS';
type Key = 'company' | 'name' | 'email' | 'password' | 'website';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HOST = /^(https?:\/\/)?[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?(\/.*)?$/i;

export default function AdminSignupPage() {
  const { t } = useI18n();
  const s = t.console.signup;
  const e = s.errors;
  const { adminTheme } = usePreferences();
  const { user, ready, signup, verifySignup, resendSignup, tenant } = useConsole();
  const [pending, setPending] = useState<SignupPending | null>(null);
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  useEffect(() => {
    if (cooldown <= 0) return;
    const id = window.setTimeout(() => setCooldown(cooldown - 1), 1000);
    return () => window.clearTimeout(id);
  }, [cooldown]);
  const [kind, setKind] = useState<Kind>('INDIVIDUAL');
  const [form, setForm] = useState<Record<Key, string>>({ company: '', name: '', email: '', password: '', website: '' });
  const [errors, setErrors] = useState<Partial<Record<Key, string>>>({});
  const [failure, setFailure] = useState<{ text: string; taken?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  useDocumentMeta({ title: `${s.title} | NoosGuard`, description: s.subtitle, canonicalPath: ROUTES.adminSignup });
  if (ready && user) return <Navigate to={!tenant || tenant.status === 'ONBOARDING' ? ROUTES.adminOnboarding : ROUTES.admin} replace />;

  const check = (f: Record<Key, string>, k: Kind) => {
    const out: Partial<Record<Key, string>> = {};
    if (k === 'BUSINESS' && f.company.trim().length < 2) out.company = e.company;
    if (f.name.trim().length < 2) out.name = e.name;
    if (!EMAIL.test(f.email.trim())) out.email = e.email;
    if (f.password.length < 10) out.password = e.password;
    if (f.website.trim() && !HOST.test(f.website.trim())) out.website = e.website;
    return out;
  };

  const focusFirst = (keys: string[]) =>
    requestAnimationFrame(() => formRef.current?.querySelector<HTMLInputElement>(keys.map((k) => `[name="${k}"]`).join(','))?.focus());

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    const found = check(form, kind);
    setErrors(found);
    setFailure(null);
    if (Object.keys(found).length) {
      focusFirst(Object.keys(found));
      return;
    }
    setBusy(true);
    try {
      const res = await signup({
        accountType: kind,
        company: form.company.trim() || undefined,
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        website: form.website.trim() || undefined,
      });
      if ('verify' in res) {
        setPending(res);
        setCode('');
        setCodeError(null);
        setCooldown(60);
      }
    } catch (err) {
      const code = err instanceof ConsoleApiError ? err.code : '';
      if (code === 'email_taken') {
        setErrors({ email: e.emailTaken });
        setFailure({ text: e.emailTaken, taken: true });
        focusFirst(['email']);
      } else if (code === 'company_required') setErrors({ company: e.company });
      else if (code === 'website_invalid') setErrors({ website: e.website });
      else setFailure({ text: code === 'rate_limited' ? e.rateLimited : e.generic });
    } finally {
      setBusy(false);
    }
  };

  // Once a field has been flagged, re-check it as the user types.
  const set = (k: Key) => (ev: React.ChangeEvent<HTMLInputElement>) => {
    const next = { ...form, [k]: ev.target.value };
    setForm(next);
    if (errors[k]) setErrors({ ...errors, [k]: check(next, kind)[k] });
  };

  const siteLink = (path: string, label: string) => (
    <a href={path} target="_blank" rel="noreferrer" className="font-semibold text-[var(--ng-accent-text)] hover:underline">
      {label}
    </a>
  );
  const v = s.verify;
  const confirm = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!pending) return;
    if (!/^\d{6}$/.test(code.trim())) {
      setCodeError(v.codeFormat);
      return;
    }
    setBusy(true);
    setCodeError(null);
    try {
      await verifySignup(pending.verificationId, code.trim());
    } catch (err) {
      const c = err instanceof ConsoleApiError ? err : null;
      setCodeError(c?.code === 'email_taken' ? e.emailTaken : (c?.message ?? e.generic));
    } finally {
      setBusy(false);
    }
  };
  const resend = async () => {
    if (!pending || cooldown > 0) return;
    setCodeError(null);
    try {
      const id = await resendSignup(pending.verificationId);
      setPending({ ...pending, verificationId: id });
      setCooldown(60);
      setCode('');
    } catch (err) {
      setCodeError(err instanceof ConsoleApiError ? err.message : e.generic);
    }
  };

  if (pending) {
    return (
      <div data-admin-theme={adminTheme} className="ng-sheet min-h-screen px-4 py-10 text-[var(--ng-admin-text)]">
        <div className="mx-auto w-full max-w-md">
          <BrandLogo />
          <form onSubmit={confirm} className="cf-admin-panel mt-8 space-y-4 p-6" noValidate>
            <EnvelopeSimple size={28} className="text-[var(--ng-accent)]" aria-hidden="true" />
            <h1 className="font-display text-2xl font-bold leading-tight">{v.title}</h1>
            <p className="text-sm leading-relaxed text-[var(--ng-admin-text-secondary)]">{fill(v.body, { email: pending.email, minutes: pending.minutes })}</p>
            <div>
              <label htmlFor="signup-code" className="block text-xs font-medium text-[var(--ng-admin-text-secondary)]">
                {v.code}
              </label>
              <input
                id="signup-code"
                name="code"
                autoFocus
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                aria-invalid={codeError ? true : undefined}
                aria-describedby={codeError ? 'signup-code-err' : undefined}
                onChange={(ev) => setCode(ev.target.value.replace(/\D/g, '').slice(0, 6))}
                className={`mt-1 h-14 w-full border bg-[var(--ng-admin-card)] px-4 text-center font-mono-tabular text-3xl tracking-[0.5em] outline-none focus-visible:border-[var(--ng-accent)] focus-visible:ring-1 focus-visible:ring-[var(--ng-accent)] ${codeError ? 'border-[var(--ng-deny)]' : 'border-[var(--ng-admin-text)]'}`}
              />
              {codeError && (
                <p id="signup-code-err" role="alert" className="mt-1 text-[12px] font-medium text-[var(--ng-deny)]">
                  {codeError}
                </p>
              )}
            </div>
            <Btn type="submit" variant="primary" busy={busy} className="w-full" disabled={code.length !== 6}>
              {v.confirm}
            </Btn>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
              <button type="button" onClick={() => setPending(null)} className="inline-flex items-center gap-1 text-[var(--ng-admin-text-secondary)] hover:text-[var(--ng-admin-text)]">
                <ArrowLeft size={13} aria-hidden="true" /> {v.back}
              </button>
              <button type="button" onClick={() => void resend()} disabled={cooldown > 0} className="font-semibold text-[var(--ng-accent-text)] hover:underline disabled:cursor-not-allowed disabled:text-[var(--ng-admin-text-muted)] disabled:no-underline">
                {cooldown > 0 ? fill(v.resendIn, { s: cooldown }) : v.resend}
              </button>
            </div>
            <p className="text-[11.5px] text-[var(--ng-admin-text-muted)]">{v.spam}</p>
          </form>
        </div>
      </div>
    );
  }

  const [agreeA, agreeRest] = s.agree.split('{terms}');
  const [agreeB, agreeC] = (agreeRest ?? '').split('{privacy}');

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
        <form ref={formRef} onSubmit={submit} className="cf-admin-panel grid gap-3.5 p-6 sm:grid-cols-2" noValidate>
          <fieldset className="sm:col-span-2">
            <legend className="mb-1.5 text-xs font-medium text-[var(--ng-admin-text-secondary)]">{s.kindLabel}</legend>
            <div className="grid grid-cols-2 gap-2">
              {(['INDIVIDUAL', 'BUSINESS'] as const).map((k) => (
                <label
                  key={k}
                  className={`cursor-pointer border p-3 text-left transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--ng-accent)] ${
                    kind === k ? 'border-[var(--ng-accent)] bg-[var(--ng-accent)]/10' : 'border-[var(--ng-admin-border)] hover:bg-[var(--ng-admin-hover)]'
                  }`}
                >
                  <input
                    type="radio"
                    name="kind"
                    value={k}
                    checked={kind === k}
                    onChange={() => {
                      setKind(k);
                      setErrors({ ...errors, company: undefined });
                    }}
                    className="sr-only"
                  />
                  <span className="block text-sm font-semibold">{s.kinds[k].title}</span>
                  <span className="mt-0.5 block text-[11px] text-[var(--ng-admin-text-muted)]">{s.kinds[k].hint}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="sm:col-span-2">
            {kind === 'BUSINESS' ? (
              <Field name="company" label={s.company} required value={form.company} onChange={set('company')} autoComplete="organization" error={errors.company} />
            ) : (
              <Field
                name="company"
                label={s.shopName}
                value={form.company}
                onChange={set('company')}
                autoComplete="organization"
                hint={fill(s.shopNameHint, { name: form.name.trim() || s.name })}
              />
            )}
          </div>
          <Field name="name" label={s.name} required value={form.name} onChange={set('name')} autoComplete="name" error={errors.name} />
          <Field
            name="email"
            label={kind === 'BUSINESS' ? s.email : s.emailIndividual}
            type="email"
            inputMode="email"
            required
            value={form.email}
            onChange={set('email')}
            autoComplete="email"
            error={errors.email}
          />
          <div className="sm:col-span-2">
            <PasswordField
              name="password"
              label={s.password}
              required
              minLength={10}
              value={form.password}
              onChange={set('password')}
              autoComplete="new-password"
              error={errors.password}
              showLabel={s.showPassword}
              hideLabel={s.hidePassword}
              strengthLabels={s.strength}
            />
          </div>
          <div className="sm:col-span-2">
            <Field
              name="website"
              label={s.website}
              value={form.website}
              onChange={set('website')}
              placeholder="shop.example.vn"
              inputMode="url"
              autoComplete="url"
              error={errors.website}
              hint={s.websiteHint}
            />
          </div>
          <div className="sm:col-span-2">
            {failure && (
              <Callout tone="bad" live className="mb-3">
                {failure.text}{' '}
                {failure.taken && (
                  <>
                    <Link to={ROUTES.adminLogin} className="font-semibold underline">
                      {s.signIn}
                    </Link>
                    {' · '}
                    <Link to={`${ROUTES.adminForgot}?email=${encodeURIComponent(form.email.trim())}`} className="font-semibold underline">
                      {s.forgot}
                    </Link>
                  </>
                )}
              </Callout>
            )}
            {Object.values(errors).some(Boolean) && !failure && (
              <p className="sr-only" role="alert">
                {e.fix}
              </p>
            )}
            <Btn type="submit" variant="primary" busy={busy} className="mt-1 w-full">
              <RocketLaunch size={15} aria-hidden="true" />
              {busy ? s.submitting : s.submit}
            </Btn>
            <p className="mt-3 text-center text-[11.5px] leading-relaxed text-[var(--ng-admin-text-muted)]">
              {agreeA}
              {siteLink(ROUTES.terms, s.terms)}
              {agreeB}
              {siteLink(ROUTES.privacy, s.privacy)}
              {agreeC}
            </p>
            <p className="mt-2 text-center text-xs text-[var(--ng-admin-text-muted)]">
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
