import { useState } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import { CopyButton } from './ui';

export type Platform = 'custom' | 'shopify' | 'woocommerce' | 'haravan' | 'sapo' | 'amazoo' | 'mobile';

/* Integration snippets shared by onboarding and API & webhooks. Values are
   real: the publishable key and this NoosGuard origin. Secrets are only ever
   shown as a placeholder after their one-time reveal. */

export function serverSnippet(origin: string, secret: string) {
  return `curl ${origin}/v1/sessions \\
  -H "Authorization: Bearer ${secret}" \\
  -H "Idempotency-Key: order-1001" \\
  -H "Content-Type: application/json" \\
  -d '{"orderRef":"ORDER-1001","amountCents":129000,"currency":"VND","customerRef":"user:42"}'`;
}

export function browserSnippet(origin: string, publishable: string) {
  return `<!-- NoosGuard: NoosID signing + NoosShield page integrity -->
<script src="${origin}/sdk/noosid.js" async></script>
<script src="${origin}/sdk/shield.js" data-pk="${publishable}" async></script>`;
}

export function SnippetTabs({ publishable, secret, platform }: { publishable: string; secret?: string | null; platform: Platform }) {
  const { t } = useI18n();
  const o = t.console.onboarding;
  const [tab, setTab] = useState<'browser' | 'server' | 'platform'>('browser');
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const code = tab === 'browser' ? browserSnippet(origin, publishable) : tab === 'server' ? serverSnippet(origin, secret || 'ngk_test_…') : o.platformGuide[platform];

  return (
    <div>
      <div role="tablist" className="mb-2 inline-flex gap-1 rounded-lg border border-[var(--ng-admin-border)] p-0.5 text-xs">
        {(['browser', 'server', 'platform'] as const).map((k) => (
          <button
            key={k}
            role="tab"
            type="button"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={`rounded-md px-3 py-1.5 font-semibold ${tab === k ? 'bg-[var(--ng-admin-elevated)] text-[var(--ng-admin-text)]' : 'text-[var(--ng-admin-text-muted)]'}`}
          >
            {k === 'browser' ? o.browserTab : k === 'server' ? o.serverTab : o.platformTab}
          </button>
        ))}
      </div>
      {tab === 'platform' ? (
        <p className="rounded-lg border border-[var(--ng-admin-border)] bg-[var(--ng-admin-elevated)] p-3 text-xs leading-relaxed text-[var(--ng-admin-text-secondary)]">
          {code}
        </p>
      ) : (
        <>
          <pre className="overflow-x-auto rounded-lg border border-[var(--ng-admin-border)] bg-[var(--ng-admin-elevated)] p-3 font-mono-tabular text-[11px] leading-relaxed text-[var(--ng-admin-text)]">
            {code}
          </pre>
          <div className="mt-2">
            <CopyButton value={code} />
          </div>
        </>
      )}
    </div>
  );
}
