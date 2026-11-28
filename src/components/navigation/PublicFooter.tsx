import { Link } from 'react-router-dom';
import { ROUTES } from '../../config/brand';
import { useI18n } from '../../i18n/I18nProvider';
import { BrandLogo } from '../common/BrandLogo';

export function PublicFooter() {
  const { t } = useI18n();
  const { footer } = t.common;

  return (
    <footer
      data-ascii-scene="terminus"
      className="relative z-10 border-t border-[var(--ng-border-subtle)] bg-[var(--ng-bg-page)]/60 text-[var(--ng-text-muted)]"
    >
      <div className="mx-auto max-w-[1320px] px-4 pt-16 pb-14 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-[var(--ng-border-subtle)] pb-6">
          <BrandLogo />
          <p className="font-display text-lg font-bold uppercase text-[var(--ng-accent-text)]">Human Centered. AI Powered.</p>
        </div>


        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-6">
          <div className="lg:col-span-2">
            <p className="max-w-sm text-sm leading-relaxed text-[var(--ng-text-secondary)]">
              {footer.description}
            </p>
          </div>

          <div>
            <h3 className="font-display text-xs font-bold uppercase tracking-[0.08em] text-[var(--ng-text-muted)]">
              {footer.columns.platform}
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link
                  to={ROUTES.platform}
                  className="text-[var(--ng-text-secondary)] hover:text-[var(--ng-accent-text)]"
                >
                  {footer.links.platformOverview}
                </Link>
              </li>
              <li>
                <Link
                  to={ROUTES.enterprise}
                  className="text-[var(--ng-text-secondary)] hover:text-[var(--ng-accent-text)]"
                >
                  {footer.links.enterpriseDeployment}
                </Link>
              </li>
              <li>
                <Link
                  to={ROUTES.architecture}
                  className="text-[var(--ng-text-secondary)] hover:text-[var(--ng-accent-text)]"
                >
                  {footer.links.architecture}
                </Link>
              </li>
              <li>
                <Link
                  to={ROUTES.security}
                  className="text-[var(--ng-text-secondary)] hover:text-[var(--ng-accent-text)]"
                >
                  {footer.links.securityPrinciples}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-xs font-bold uppercase tracking-[0.08em] text-[var(--ng-text-muted)]">
              {footer.columns.products}
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link
                  to={ROUTES.productNoosId}
                  className="text-[var(--ng-text-secondary)] hover:text-[var(--ng-accent-text)]"
                >
                  NoosID
                </Link>
              </li>
              <li>
                <Link
                  to={ROUTES.productNoosAi}
                  className="text-[var(--ng-text-secondary)] hover:text-[var(--ng-accent-text)]"
                >
                  NoosAI
                </Link>
              </li>
              <li>
                <Link
                  to={ROUTES.productApi}
                  className="text-[var(--ng-text-secondary)] hover:text-[var(--ng-accent-text)]"
                >
                  NoosGuard API
                </Link>
              </li>
              <li>
                <Link
                  to={ROUTES.productNoosShield}
                  className="text-[var(--ng-text-secondary)] hover:text-[var(--ng-accent-text)]"
                >
                  NoosShield
                </Link>
              </li>
              <li>
                <Link
                  to={ROUTES.productNoosPulse}
                  className="text-[var(--ng-text-secondary)] hover:text-[var(--ng-accent-text)]"
                >
                  NoosPulse
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-xs font-bold uppercase tracking-[0.08em] text-[var(--ng-text-muted)]">
              {footer.columns.solutions}
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link
                  to={ROUTES.solutions}
                  className="text-[var(--ng-text-secondary)] hover:text-[var(--ng-accent-text)]"
                >
                  {footer.links.solutionsHub}
                </Link>
              </li>
              <li>
                <Link
                  to={ROUTES.ecosystem}
                  className="text-[var(--ng-text-secondary)] hover:text-[var(--ng-accent-text)]"
                >
                  {footer.links.ecosystem}
                </Link>
              </li>
              <li>
                <Link
                  to={ROUTES.admin}
                  className="text-[var(--ng-text-secondary)] hover:text-[var(--ng-accent-text)]"
                >
                  {footer.links.adminConsole}
                </Link>
              </li>
              <li>
                <Link to={ROUTES.status} className="text-[var(--ng-text-secondary)] hover:text-[var(--ng-accent-text)]">
                  {footer.links.status}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-xs font-bold uppercase tracking-[0.08em] text-[var(--ng-text-muted)]">
              {footer.columns.company}
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link
                  to={ROUTES.about}
                  className="text-[var(--ng-text-secondary)] hover:text-[var(--ng-accent-text)]"
                >
                  {footer.links.aboutNoosforge}
                </Link>
              </li>
              <li>
                <Link
                  to={ROUTES.contact}
                  className="text-[var(--ng-text-secondary)] hover:text-[var(--ng-accent-text)]"
                >
                  {footer.links.contactTeam}
                </Link>
              </li>
              <li>
                <Link
                  to={ROUTES.privacy}
                  className="text-[var(--ng-text-secondary)] hover:text-[var(--ng-accent-text)]"
                >
                  {footer.links.privacy}
                </Link>
              </li>
              <li>
                <Link
                  to={ROUTES.terms}
                  className="text-[var(--ng-text-secondary)] hover:text-[var(--ng-accent-text)]"
                >
                  {footer.links.terms}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Dashed horizontal legal separator (cloudflare.com footer pattern) */}
        <div className="mt-12 border-t border-dashed border-[var(--ng-border-subtle)] pt-6 text-xs text-[var(--ng-text-muted)]">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <p className="font-medium text-[var(--ng-text-secondary)]">{footer.copyright}</p>
            <div className="flex flex-wrap items-center gap-3 text-[var(--ng-text-muted)]">
              <Link to={ROUTES.privacy} className="hover:text-[var(--ng-text-primary)]">
                {footer.links.privacy}
              </Link>
              <span aria-hidden="true">|</span>
              <Link to={ROUTES.security} className="hover:text-[var(--ng-text-primary)]">
                {footer.links.securityPrinciples}
              </Link>
              <span aria-hidden="true">|</span>
              <Link to={ROUTES.terms} className="hover:text-[var(--ng-text-primary)]">
                {footer.links.terms}
              </Link>
            </div>
          </div>
          <p className="mt-3 max-w-4xl text-[11px] leading-relaxed text-[var(--ng-text-muted)]">
            {footer.boundaryDisclaimer}
          </p>
        </div>
      </div>
    </footer>
  );
}
