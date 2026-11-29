import { useTenantPath } from '../../../console/ConsoleAuth';
import { TxMap } from '../../../console/TxMap';
import { PageHeader } from '../../../console/ui';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';

export default function AdminMapPage() {
  const { t } = useI18n();
  const m = t.console.map;
  const tp = useTenantPath();
  useDocumentMeta({ title: `${m.title} | NoosGuard Console`, description: m.subtitle, canonicalPath: ROUTES.adminMap });
  // tp('') is "?tenant=…&mode=…" for the selected business and Test/Live mode.
  const scope = tp('').replace(/^\?/, '&');
  return (
    <div className="space-y-5">
      <PageHeader title={m.title} subtitle={m.subtitle} />
      <TxMap base="" sessionHref={(id) => `${ROUTES.adminSessions}/${id}`} extraQuery={scope} />
    </div>
  );
}
