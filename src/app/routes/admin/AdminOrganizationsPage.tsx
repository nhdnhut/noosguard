import { useState } from 'react';
import { MagnifyingGlass } from '@phosphor-icons/react';
import { StatusBadge } from '../../../components/common/StatusBadge';
import { ADMIN_ORGANIZATIONS } from '../../../config/adminDemoData';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { usePreferences } from '../../../hooks/usePreferences';
import { useI18n } from '../../../i18n/I18nProvider';
import type { OrganizationRecord, RelationshipType } from '../../../types/admin';

const RELATIONSHIP_TYPES: RelationshipType[] = [
  'Internal Organization',
  'Merchant',
  'Enterprise Customer',
  'Integration Partner',
  'Technology Partner',
];

export default function AdminOrganizationsPage() {
  const { t, pick } = useI18n();
  const { adminTheme } = usePreferences();
  const isDark = adminTheme === 'dark';
  const { organizations, meta } = t.admin;

  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | RelationshipType>('ALL');
  const [selectedOrg, setSelectedOrg] = useState<OrganizationRecord>(ADMIN_ORGANIZATIONS[1]);

  useDocumentMeta({
    title: `${organizations.title} | ${meta.title}`,
    description: meta.description,
    canonicalPath: ROUTES.adminOrganizations,
  });

  const filtered = ADMIN_ORGANIZATIONS.filter((org) => {
    const matchesType = typeFilter === 'ALL' || org.type === typeFilter;
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q || org.name.toLowerCase().includes(q) || org.identifier.toLowerCase().includes(q);
    return matchesType && matchesQuery;
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[var(--ng-admin-text)]">
          {organizations.title}
        </h1>
        <p className="mt-1 text-sm text-[var(--ng-admin-text-muted)]">{organizations.subtitle}</p>
      </div>

      {/* Filters */}
      <div className="cf-admin-panel flex flex-wrap items-center gap-3 rounded-xl p-4">
        <div className="relative min-w-[220px] flex-1">
          <MagnifyingGlass
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ng-admin-text-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={organizations.searchPlaceholder}
            aria-label={organizations.searchPlaceholder}
            className="min-h-[42px] w-full rounded-lg border border-[var(--ng-admin-border)] bg-[var(--ng-admin-elevated)] pl-9 pr-3 text-xs text-[var(--ng-admin-text)] placeholder:text-[var(--ng-admin-text-muted)] focus:border-[#0051C3] focus:outline-none"
          />
        </div>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'ALL' | RelationshipType)}
          aria-label={organizations.allTypesFilter}
          className="min-h-[42px] rounded-lg border border-[var(--ng-admin-border)] bg-[var(--ng-admin-elevated)] px-3 text-xs font-medium text-[var(--ng-admin-text)] focus:border-[#0051C3] focus:outline-none"
        >
          <option value="ALL">{organizations.allTypesFilter}</option>
          {RELATIONSHIP_TYPES.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        {/* Table */}
        <div className="cf-admin-panel overflow-x-auto rounded-xl p-4">
          {filtered.length === 0 ? (
            <div className="py-12 text-center text-sm text-[var(--ng-admin-text-muted)]">
              {organizations.emptyState}
            </div>
          ) : (
            <table className="w-full min-w-[620px] text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--ng-admin-border)] font-mono-tabular text-[11px] text-[var(--ng-admin-text-muted)]">
                  <th className="py-2.5 pr-3">{organizations.columns.name}</th>
                  <th className="py-2.5 pr-3">{organizations.columns.identifier}</th>
                  <th className="py-2.5 pr-3">{organizations.columns.type}</th>
                  <th className="py-2.5 pr-3">{organizations.columns.status}</th>
                  <th className="py-2.5 pr-3">{organizations.columns.modules}</th>
                  <th className="py-2.5">{organizations.columns.created}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((org) => {
                  const isSelected = selectedOrg.id === org.id;
                  return (
                    <tr
                      key={org.id}
                      onClick={() => setSelectedOrg(org)}
                      className={`cursor-pointer border-b border-[var(--ng-admin-border)]/70 transition-colors ${
                        isSelected
                          ? isDark
                            ? 'bg-sky-400/15'
                            : 'bg-sky-50'
                          : 'hover:bg-[var(--ng-admin-hover)]'
                      }`}
                    >
                      <td className="py-3 pr-3 font-semibold text-[var(--ng-admin-text)]">
                        <div className="flex items-center gap-2">
                          <span>{org.name}</span>
                          {org.isDemo && <StatusBadge variant="DEMO" surface={adminTheme} />}
                        </div>
                      </td>
                      <td className="py-3 pr-3 font-mono-tabular text-[11px] text-[var(--ng-admin-text-muted)]">
                        {org.identifier}
                      </td>
                      <td className="py-3 pr-3 text-[var(--ng-admin-text)]">{org.type}</td>
                      <td className="py-3 pr-3">
                        <span className="rounded-full border border-[var(--ng-admin-border)] bg-[var(--ng-admin-elevated)] px-2.5 py-0.5 font-mono-tabular text-[10px]">
                          {org.integrationStatus}
                        </span>
                      </td>
                      <td
                        className={`py-3 pr-3 font-mono-tabular text-[11px] font-medium ${
                          isDark ? 'text-blue-400' : 'text-[#0051C3]'
                        }`}
                      >
                        {org.enabledModules.join(', ')}
                      </td>
                      <td className="py-3 font-mono-tabular text-[11px] text-[var(--ng-admin-text-muted)]">
                        {org.createdAt}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Scope Inspector */}
        <aside className="cf-admin-panel rounded-xl p-5">
          <div className="flex items-center justify-between gap-2 border-b border-[var(--ng-admin-border)] pb-3">
            <h2 className="font-display text-sm font-bold text-[var(--ng-admin-text)]">
              {organizations.detailTitle}
            </h2>
            {selectedOrg.isDemo && <StatusBadge variant="DEMO" surface={adminTheme} />}
          </div>
          <h3 className="mt-4 font-display text-lg font-bold text-[var(--ng-admin-text)]">
            {selectedOrg.name}
          </h3>
          <p
            className={`mt-1 font-mono-tabular text-xs font-medium ${
              isDark ? 'text-sky-300' : 'text-[#0369A1]'
            }`}
          >
            {selectedOrg.identifier} · {selectedOrg.type}
          </p>
          <p className="mt-3 text-xs font-semibold text-[var(--ng-admin-text)]">
            {pick(selectedOrg.relationshipStatus)}
          </p>
          <p className="mt-3 rounded-xl border border-[var(--ng-admin-border)] bg-[var(--ng-admin-elevated)] p-3.5 text-xs leading-relaxed text-[var(--ng-admin-text)]">
            {pick(selectedOrg.scopeNote)}
          </p>
        </aside>
      </div>
    </div>
  );
}
