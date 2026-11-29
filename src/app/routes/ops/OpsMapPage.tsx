import { useState } from 'react';
import { TxMap } from '../../../console/TxMap';
import { usePoll } from '../../../console/usePoll';
import { PageHeader } from '../../../console/ui';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';

export function OpsMapPage() {
  const { t } = useI18n();
  const m = t.console.map;
  const p = t.platform;
  const [tenant, setTenant] = useState('');
  const [mode, setMode] = useState('');
  const accounts = usePoll<{ accounts: Array<{ id: string; name: string }> }>('/ops/accounts?pageSize=200', 0);
  useDocumentMeta({ title: `${m.title} | ${p.title}`, description: m.subtitle, canonicalPath: ROUTES.opsMap });
  return (
    <div className="space-y-5">
      <PageHeader title={m.title} subtitle={m.subtitle} />
      <TxMap
        base="/ops"
        sessionHref={(id) => `${ROUTES.opsTransactions}/${id}`}
        extraQuery={`${tenant ? `&tenant=${tenant}` : ''}${mode ? `&mode=${mode}` : ''}`}
        controls={
          <>
            <select aria-label={p.accounts.cols.name} value={tenant} onChange={(e) => setTenant(e.target.value)} className="h-[30px] border border-[var(--ng-admin-border)] bg-[var(--ng-admin-card)] px-2 text-xs">
              <option value="">{p.tx.anyAccount}</option>
              {(accounts.data?.accounts ?? []).map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
            <select aria-label={p.tx.cols.mode} value={mode} onChange={(e) => setMode(e.target.value)} className="h-[30px] border border-[var(--ng-admin-border)] bg-[var(--ng-admin-card)] px-2 text-xs">
              <option value="">{p.tx.anyMode}</option>
              <option value="live">{p.common.live}</option>
              <option value="test">{p.common.test}</option>
            </select>
          </>
        }
      />
    </div>
  );
}
