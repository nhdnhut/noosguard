import { useRef, useState } from 'react';
import { z } from 'zod';
import { CheckCircle, Info, WarningOctagon } from '@phosphor-icons/react';
import { usePreferences } from '../../hooks/usePreferences';
import { useI18n } from '../../i18n/I18nProvider';
import type { EnterpriseInquiryInput, InquirySubmissionReceipt } from '../../types/inquiry';
import type { ProductId } from '../../types/product';
import { AsciiProcessFlow } from '../ascii/AsciiIllustrations';
import { Button } from '../common/Button';
import { CornerFrame } from '../common/CornerFrame';
import { StatusBadge } from '../common/StatusBadge';

const PRODUCT_OPTIONS: { id: ProductId; name: string }[] = [
  { id: 'noosid', name: 'NoosID' },
  { id: 'noosai', name: 'NoosAI' },
  { id: 'api', name: 'NoosGuard API' },
  { id: 'noosshield', name: 'NoosShield' },
  { id: 'noospulse', name: 'NoosPulse' },
];

type FieldKey = keyof EnterpriseInquiryInput;

const INITIAL_VALUES: EnterpriseInquiryInput = {
  companyName: '',
  businessEmail: '',
  industry: '',
  role: '',
  transactionVolume: '',
  integrationInterests: [],
  deploymentRequirements: '',
  message: '',
};

const INPUT_CLASS =
  'mt-2 min-h-[44px] w-full border border-[var(--ng-border-strong)] bg-[var(--ng-bg-inset)] px-3.5 text-sm text-[var(--ng-text-primary)] placeholder:text-[var(--ng-text-muted)] transition-colors focus:border-[var(--ng-accent)] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/25';

export function EnterpriseInquiryForm() {
  const { t, locale } = useI18n();
  const { adminTheme } = usePreferences();
  const { inquiry } = t.enterprise;
  const isLight = adminTheme === 'light';

  const [values, setValues] = useState<EnterpriseInquiryInput>(INITIAL_VALUES);
  const [errors, setErrors] = useState<Partial<Record<FieldKey, string>>>({});
  const [receipt, setReceipt] = useState<InquirySubmissionReceipt | null>(null);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const honeypot = useRef<HTMLInputElement>(null);
  const errorSummaryRef = useRef<HTMLDivElement>(null);

  const schema = z.object({
    companyName: z.string().trim().min(2, inquiry.fields.companyName.requiredError),
    businessEmail: z.string().trim().email(inquiry.fields.businessEmail.invalidError),
    industry: z.string().min(1, inquiry.fields.industry.requiredError),
    role: z.string().trim().min(2, inquiry.fields.role.requiredError),
    transactionVolume: z.string().optional(),
    integrationInterests: z
      .array(z.enum(['noosid', 'noosai', 'api', 'noosshield', 'noospulse']))
      .min(1, inquiry.fields.integrationInterests.requiredError),
    deploymentRequirements: z.string().min(1, inquiry.fields.deploymentRequirements.requiredError),
    message: z.string().trim().min(20, inquiry.fields.message.minError),
  });

  const handleToggleProduct = (productId: ProductId) => {
    setValues((prev) => {
      const exists = prev.integrationInterests.includes(productId);
      const next = exists
        ? prev.integrationInterests.filter((id) => id !== productId)
        : [...prev.integrationInterests, productId];
      return { ...prev, integrationInterests: next };
    });
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const result = schema.safeParse(values);

    if (!result.success) {
      const nextErrors: Partial<Record<FieldKey, string>> = {};
      for (const issue of result.error.issues) {
        const key = issue.path[0] as FieldKey;
        if (!nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setErrors(nextErrors);
      setReceipt(null);
      window.requestAnimationFrame(() => {
        errorSummaryRef.current?.focus();
      });
      return;
    }

    setErrors({});
    const cleanPayload: EnterpriseInquiryInput = {
      ...values,
      companyName: values.companyName.trim(),
      businessEmail: values.businessEmail.trim(),
      role: values.role.trim(),
      message: values.message.trim(),
    };
    setSending(true);
    setSendError(null);
    try {
      const res = await fetch('/api/public/inquiries', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...cleanPayload, transactionVolume: cleanPayload.transactionVolume || undefined, locale, website: honeypot.current?.value ?? '' }),
      });
      const data = (await res.json().catch(() => ({}))) as { reference?: string; receivedAt?: string; error?: { code?: string } };
      if (!res.ok || !data.reference) {
        setSendError(res.status === 429 ? inquiry.tooMany : inquiry.sendFailed);
        return;
      }
      setReceipt({ referenceId: data.reference, submittedAt: data.receivedAt ?? new Date().toISOString(), payload: cleanPayload });
    } catch {
      setSendError(inquiry.sendFailed);
    } finally {
      setSending(false);
    }
  };

  const errorList = Object.entries(errors) as [FieldKey, string][];

  const filledSteps = [
    values.companyName.trim().length >= 2,
    values.businessEmail.trim().includes('@'),
    Boolean(values.industry),
    values.role.trim().length >= 2,
    values.integrationInterests.length > 0 && Boolean(values.deploymentRequirements),
    values.message.trim().length >= 20,
  ].filter(Boolean).length;
  const formStage = receipt ? 3 : errorList.length > 0 ? 1 : filledSteps >= 4 ? 2 : filledSteps >= 1 ? 1 : 0;
  const formFlowStatus = receipt ? 'ok' : errorList.length > 0 ? 'error' : 'active';

  if (receipt) {
    return (
      <CornerFrame className="p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--ng-border-subtle)] pb-4">
          <StatusBadge variant="AVAILABLE" customLabel={inquiry.receipt.badge} />
          <span className="font-mono-tabular text-xs text-[var(--ng-text-muted)]">
            {receipt.submittedAt}
          </span>
        </div>

        <div className="my-5">
          <AsciiProcessFlow mode="inquiry" activeStage={3} status="ok" size="xs" />
        </div>

        <div className="mt-5 flex items-start gap-3">
          <CheckCircle
            size={24}
            weight="bold"
            className={`mt-0.5 shrink-0 ${isLight ? 'text-emerald-600' : 'text-emerald-400'}`}
            aria-hidden="true"
          />
          <div>
            <h3 className="font-display text-xl font-bold text-[var(--ng-text-primary)]">
              {inquiry.receipt.title}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--ng-text-secondary)]">
              {inquiry.receipt.notice}
            </p>
          </div>
        </div>

        <div className="mt-6 border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-inset)] p-4 sm:p-5">
          <div className="grid gap-3 text-xs sm:grid-cols-2">
            <div>
              <span className="font-mono-tabular uppercase tracking-[0.08em] text-[var(--ng-text-muted)]">
                {inquiry.receipt.referenceLabel}
              </span>
              <p className="mt-1 font-mono-tabular text-sm font-bold text-[var(--ng-accent-text)]">
                {receipt.referenceId}
              </p>
            </div>
            <div>
              <span className="font-mono-tabular uppercase tracking-[0.08em] text-[var(--ng-text-muted)]">
                {inquiry.fields.companyName.label}
              </span>
              <p className="mt-1 text-sm font-semibold text-[var(--ng-text-primary)]">
                {receipt.payload.companyName} ({receipt.payload.role})
              </p>
            </div>
            <div>
              <span className="font-mono-tabular uppercase tracking-[0.08em] text-[var(--ng-text-muted)]">
                {inquiry.fields.businessEmail.label}
              </span>
              <p className="mt-1 font-mono-tabular text-sm text-[var(--ng-text-secondary)]">
                {receipt.payload.businessEmail}
              </p>
            </div>
            <div>
              <span className="font-mono-tabular uppercase tracking-[0.08em] text-[var(--ng-text-muted)]">
                {inquiry.fields.integrationInterests.label}
              </span>
              <p className="mt-1 text-sm text-[var(--ng-text-secondary)]">
                {receipt.payload.integrationInterests.join(', ')}
              </p>
            </div>
          </div>
          <div className="mt-4 border-t border-[var(--ng-border-subtle)] pt-3 text-xs text-[var(--ng-text-secondary)]">
            <span className="font-mono-tabular uppercase tracking-[0.08em] text-[var(--ng-text-muted)]">
              {inquiry.receipt.summaryLabel}:
            </span>
            <p className="mt-1 leading-relaxed">{receipt.payload.message}</p>
          </div>
        </div>

        <div className="mt-6">
          <Button
            variant="secondary"
            onClick={() => {
              setReceipt(null);
              setValues(INITIAL_VALUES);
            }}
          >
            {inquiry.resetLabel}
          </Button>
        </div>
      </CornerFrame>
    );
  }

  return (
    <CornerFrame className="p-6 sm:p-8">
      <form onSubmit={(e) => void handleSubmit(e)} noValidate className="relative">
        {/* Transparent Backend Boundary Notice */}
        <div
          className={`mb-6 flex items-start gap-2.5 border border-l-2 p-4 text-xs leading-relaxed ${
            isLight
              ? 'border-sky-300 border-l-[#0284C7] bg-sky-50 text-[#0C4A6E]'
              : 'border-sky-400/35 border-l-sky-400 bg-sky-500/10 text-sky-200'
          }`}
        >
          <Info
            size={18}
            className={`mt-0.5 shrink-0 ${isLight ? 'text-[#0284C7]' : 'text-sky-300'}`}
            aria-hidden="true"
          />
          <p>{inquiry.privacyNote}</p>
        </div>

        <div className="ng-ascii-console mb-6 p-3">
          <AsciiProcessFlow
            mode="inquiry"
            activeStage={formStage}
            status={formFlowStatus}
            size="xs"
          />
        </div>

        {/* Focusable Error Summary */}
        {errorList.length > 0 && (
          <div
            ref={errorSummaryRef}
            role="alert"
            tabIndex={-1}
            aria-labelledby="inquiry-error-summary-title"
            className={`mb-6 border border-l-2 p-4 text-sm ${
              isLight
                ? 'border-rose-300 border-l-rose-600 bg-rose-50 text-rose-900'
                : 'border-rose-400/45 border-l-rose-400 bg-rose-500/15 text-rose-100'
            }`}
          >
            <div
              className={`flex items-center gap-2 font-semibold ${
                isLight ? 'text-rose-800' : 'text-rose-200'
              }`}
            >
              <WarningOctagon size={18} weight="bold" aria-hidden="true" />
              <h3 id="inquiry-error-summary-title">{inquiry.errorSummaryTitle}</h3>
            </div>
            <ul className="mt-2.5 list-disc space-y-1 pl-5 text-xs">
              {errorList.map(([field, message]) => (
                <li key={field}>
                  <a
                    href={`#inquiry-${field}`}
                    className={`underline underline-offset-2 ${
                      isLight
                        ? 'decoration-rose-500/70 hover:text-rose-950'
                        : 'decoration-rose-300/70 hover:text-white'
                    }`}
                  >
                    {message}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="inquiry-companyName"
              className="block text-xs font-semibold uppercase tracking-[0.06em] text-[var(--ng-text-secondary)]"
            >
              {inquiry.fields.companyName.label}
            </label>
            <input
              id="inquiry-companyName"
              name="companyName"
              type="text"
              value={values.companyName}
              onChange={(e) => setValues((p) => ({ ...p, companyName: e.target.value }))}
              placeholder={inquiry.fields.companyName.placeholder}
              aria-invalid={Boolean(errors.companyName)}
              aria-describedby={errors.companyName ? 'companyName-error' : undefined}
              className={INPUT_CLASS}
            />
            {errors.companyName && (
              <p
                id="companyName-error"
                className={`mt-1.5 text-xs font-medium ${isLight ? 'text-rose-700' : 'text-rose-300'}`}
              >
                {errors.companyName}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="inquiry-businessEmail"
              className="block text-xs font-semibold uppercase tracking-[0.06em] text-[var(--ng-text-secondary)]"
            >
              {inquiry.fields.businessEmail.label}
            </label>
            <input
              id="inquiry-businessEmail"
              name="businessEmail"
              type="email"
              value={values.businessEmail}
              onChange={(e) => setValues((p) => ({ ...p, businessEmail: e.target.value }))}
              placeholder={inquiry.fields.businessEmail.placeholder}
              aria-invalid={Boolean(errors.businessEmail)}
              aria-describedby={errors.businessEmail ? 'businessEmail-error' : undefined}
              className={INPUT_CLASS}
            />
            {errors.businessEmail && (
              <p
                id="businessEmail-error"
                className={`mt-1.5 text-xs font-medium ${isLight ? 'text-rose-700' : 'text-rose-300'}`}
              >
                {errors.businessEmail}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="inquiry-industry"
              className="block text-xs font-semibold uppercase tracking-[0.06em] text-[var(--ng-text-secondary)]"
            >
              {inquiry.fields.industry.label}
            </label>
            <select
              id="inquiry-industry"
              name="industry"
              value={values.industry}
              onChange={(e) =>
                setValues((p) => ({
                  ...p,
                  industry: e.target.value as EnterpriseInquiryInput['industry'],
                }))
              }
              aria-invalid={Boolean(errors.industry)}
              aria-describedby={errors.industry ? 'industry-error' : undefined}
              className={INPUT_CLASS}
            >
              <option value="">{inquiry.fields.industry.placeholder}</option>
              {inquiry.fields.industry.options.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            {errors.industry && (
              <p
                id="industry-error"
                className={`mt-1.5 text-xs font-medium ${isLight ? 'text-rose-700' : 'text-rose-300'}`}
              >
                {errors.industry}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="inquiry-role"
              className="block text-xs font-semibold uppercase tracking-[0.06em] text-[var(--ng-text-secondary)]"
            >
              {inquiry.fields.role.label}
            </label>
            <input
              id="inquiry-role"
              name="role"
              type="text"
              value={values.role}
              onChange={(e) => setValues((p) => ({ ...p, role: e.target.value }))}
              placeholder={inquiry.fields.role.placeholder}
              aria-invalid={Boolean(errors.role)}
              aria-describedby={errors.role ? 'role-error' : undefined}
              className={INPUT_CLASS}
            />
            {errors.role && (
              <p
                id="role-error"
                className={`mt-1.5 text-xs font-medium ${isLight ? 'text-rose-700' : 'text-rose-300'}`}
              >
                {errors.role}
              </p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="inquiry-transactionVolume"
                className="block text-xs font-semibold uppercase tracking-[0.06em] text-[var(--ng-text-secondary)]"
              >
                {inquiry.fields.transactionVolume.label}
              </label>
              <span className="font-mono-tabular text-[11px] text-[var(--ng-text-muted)]">
                {inquiry.fields.transactionVolume.optionalTag}
              </span>
            </div>
            <select
              id="inquiry-transactionVolume"
              name="transactionVolume"
              value={values.transactionVolume}
              onChange={(e) => setValues((p) => ({ ...p, transactionVolume: e.target.value }))}
              className={INPUT_CLASS}
            >
              <option value="">{inquiry.fields.transactionVolume.placeholder}</option>
              {inquiry.fields.transactionVolume.options.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="inquiry-deploymentRequirements"
              className="block text-xs font-semibold uppercase tracking-[0.06em] text-[var(--ng-text-secondary)]"
            >
              {inquiry.fields.deploymentRequirements.label}
            </label>
            <select
              id="inquiry-deploymentRequirements"
              name="deploymentRequirements"
              value={values.deploymentRequirements}
              onChange={(e) =>
                setValues((p) => ({
                  ...p,
                  deploymentRequirements: e.target
                    .value as EnterpriseInquiryInput['deploymentRequirements'],
                }))
              }
              aria-invalid={Boolean(errors.deploymentRequirements)}
              aria-describedby={
                errors.deploymentRequirements ? 'deploymentRequirements-error' : undefined
              }
              className={INPUT_CLASS}
            >
              <option value="">{inquiry.fields.deploymentRequirements.placeholder}</option>
              {inquiry.fields.deploymentRequirements.options.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            {errors.deploymentRequirements && (
              <p
                id="deploymentRequirements-error"
                className={`mt-1.5 text-xs font-medium ${isLight ? 'text-rose-700' : 'text-rose-300'}`}
              >
                {errors.deploymentRequirements}
              </p>
            )}
          </div>
        </div>

        <fieldset
          id="inquiry-integrationInterests"
          tabIndex={-1}
          aria-describedby={errors.integrationInterests ? 'integrationInterests-error' : undefined}
          className="mt-5"
        >
          <legend className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--ng-text-secondary)]">
            {inquiry.fields.integrationInterests.label}
          </legend>
          <div className="mt-2.5 flex flex-wrap gap-2.5">
            {PRODUCT_OPTIONS.map((option) => {
              const checked = values.integrationInterests.includes(option.id);
              return (
                <label
                  key={option.id}
                  className={`inline-flex min-h-[42px] cursor-pointer items-center gap-2 px-4 py-2 text-xs font-semibold ${
                    checked ? 'cf-keycap-active text-[#061826]' : 'cf-keycap'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => handleToggleProduct(option.id)}
                    className="relative z-10 h-4 w-4 accent-[#061826]"
                  />
                  <span className="relative z-10">{option.name}</span>
                </label>
              );
            })}
          </div>
          {errors.integrationInterests && (
            <p
              id="integrationInterests-error"
              className={`mt-1.5 text-xs font-medium ${isLight ? 'text-rose-700' : 'text-rose-300'}`}
            >
              {errors.integrationInterests}
            </p>
          )}
        </fieldset>

        <div className="mt-5">
          <label
            htmlFor="inquiry-message"
            className="block text-xs font-semibold uppercase tracking-[0.06em] text-[var(--ng-text-secondary)]"
          >
            {inquiry.fields.message.label}
          </label>
          <textarea
            id="inquiry-message"
            name="message"
            rows={4}
            value={values.message}
            onChange={(e) => setValues((p) => ({ ...p, message: e.target.value }))}
            placeholder={inquiry.fields.message.placeholder}
            aria-invalid={Boolean(errors.message)}
            aria-describedby={errors.message ? 'message-error' : undefined}
            className="mt-2 w-full border border-[var(--ng-border-strong)] bg-[var(--ng-bg-inset)] p-3.5 text-sm text-[var(--ng-text-primary)] placeholder:text-[var(--ng-text-muted)] transition-colors focus:border-[var(--ng-accent)] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/25"
          />
          {errors.message && (
            <p
              id="message-error"
              className={`mt-1.5 text-xs font-medium ${isLight ? 'text-rose-700' : 'text-rose-300'}`}
            >
              {errors.message}
            </p>
          )}
        </div>

        <div className="mt-6">
          {/* Honeypot: hidden from people, bots fill it. */}
          <input ref={honeypot} type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-px w-px opacity-0" />
          {sendError && (
            <p role="alert" className={`mb-3 text-sm font-medium ${isLight ? 'text-rose-700' : 'text-rose-300'}`}>
              {sendError}
            </p>
          )}
          <Button type="submit" disabled={sending}>{sending ? inquiry.sending : inquiry.submitLabel}</Button>
        </div>
      </form>
    </CornerFrame>
  );
}
