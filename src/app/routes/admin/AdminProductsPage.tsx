import { useState } from 'react';
import { Link } from 'react-router-dom';
import { StatusBadge } from '../../../components/common/StatusBadge';
import { ADMIN_ORGANIZATIONS } from '../../../config/adminDemoData';
import { ROUTES } from '../../../config/brand';
import { PRODUCT_CATALOG } from '../../../config/products';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { usePreferences } from '../../../hooks/usePreferences';
import { useI18n } from '../../../i18n/I18nProvider';
import type { ProductStatus } from '../../../types/product';

export default function AdminProductsPage() {
  const { t, pick } = useI18n();
  const { adminTheme } = usePreferences();
  const isDark = adminTheme === 'dark';
  const { products, meta } = t.admin;
  const [filter, setFilter] = useState<'ALL' | ProductStatus>('ALL');

  useDocumentMeta({
    title: `${products.title} | ${meta.title}`,
    description: meta.description,
    canonicalPath: ROUTES.adminProducts,
  });

  const visibleProducts =
    filter === 'ALL'
      ? PRODUCT_CATALOG
      : PRODUCT_CATALOG.filter((item) => item.status === filter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[var(--ng-admin-text)]">
            {products.title}
          </h1>
          <p className="mt-1 text-sm text-[var(--ng-admin-text-muted)]">{products.subtitle}</p>
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Status filter">
          {(['ALL', 'AVAILABLE', 'IN_DEVELOPMENT', 'ROADMAP'] as const).map((status) => (
            <button
              key={status}
              type="button"
              aria-pressed={filter === status}
              onClick={() => setFilter(status)}
              className={`min-h-[38px] cursor-pointer rounded-full px-4 text-xs font-semibold ${
                filter === status
                  ? 'cf-admin-keycap-active text-[#061826]'
                  : 'cf-admin-keycap text-[var(--ng-admin-text-muted)] hover:text-[var(--ng-admin-text)]'
              }`}
            >
              <span className="relative z-10">
                {status === 'ALL' ? products.filterAll : t.common.statuses[status]}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {visibleProducts.map((product) => {
          const assignedOrgs = ADMIN_ORGANIZATIONS.filter((o) =>
            o.enabledModules.includes(product.id),
          );
          return (
            <article
              key={product.id}
              className="cf-admin-panel flex flex-col justify-between rounded-xl p-5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-lg font-bold text-[var(--ng-admin-text)]">
                    {product.name}
                  </h2>
                  <StatusBadge variant={product.status} surface={adminTheme} />
                </div>
                <p
                  className={`mt-1 text-xs font-medium ${
                    isDark ? 'text-blue-400' : 'text-[#0051C3]'
                  }`}
                >
                  {pick(product.tagline)}
                </p>
                <p className="mt-2.5 text-xs leading-relaxed text-[var(--ng-admin-text-muted)]">
                  {pick(product.shortDescription)}
                </p>

                <dl className="mt-4 space-y-2 border-t border-[var(--ng-admin-border)] pt-3 text-xs">
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--ng-admin-text-muted)]">{products.versionLabel}</dt>
                    <dd className="font-mono-tabular font-semibold text-[var(--ng-admin-text)]">
                      {product.releaseStage}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--ng-admin-text-muted)]">
                      {products.assignedOrgsLabel}
                    </dt>
                    <dd className="text-right font-mono-tabular text-[var(--ng-admin-text)]">
                      {assignedOrgs.map((o) => o.name).join(' · ')}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--ng-admin-text-muted)]">
                      {products.configStatusLabel}
                    </dt>
                    <dd className="mt-1 text-[11px] leading-relaxed text-[var(--ng-admin-text)]">
                      {pick(product.statusNote)}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="mt-4 border-t border-[var(--ng-admin-border)] pt-3">
                <Link
                  to={product.route}
                  className={`text-xs font-semibold hover:underline ${
                    isDark ? 'text-sky-300' : 'text-[#0369A1]'
                  }`}
                >
                  {t.products.hub.viewDetails} →
                </Link>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
