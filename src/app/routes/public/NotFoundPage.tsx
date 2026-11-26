import { Button } from '../../../components/common/Button';
import { CornerFrame } from '../../../components/common/CornerFrame';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';

export default function NotFoundPage() {
  const { t } = useI18n();
  const { errors } = t.common;

  useDocumentMeta({
    title: `404 — ${errors.notFoundTitle}`,
    description: errors.notFoundDescription,
  });

  return (
    <section className="flex min-h-[65vh] items-center justify-center px-4 py-20">
      <CornerFrame className="max-w-lg p-8 text-center">
        <span className="font-mono-tabular text-xs font-bold uppercase tracking-[0.14em] text-[var(--ng-accent-text)]">
          {errors.notFoundCode}
        </span>
        <h1 className="mt-3 font-display text-2xl font-bold text-[var(--ng-text-primary)]">
          {errors.notFoundTitle}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[var(--ng-text-muted)]">
          {errors.notFoundDescription}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button to={ROUTES.home}>{errors.backHome}</Button>
          <Button to={ROUTES.products} variant="outline">
            {t.common.footer.columns.products}
          </Button>
        </div>
      </CornerFrame>
    </section>
  );
}
