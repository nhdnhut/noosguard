import { Flask, Lightning } from '@phosphor-icons/react';
import { Link } from 'react-router-dom';
import { useConsole } from '../../console/ConsoleAuth';
import { Btn } from '../../console/ui';
import { useI18n } from '../../i18n/I18nProvider';

/* Which data the dashboard shows — Test or Live — stated plainly, with the
   switch. Compact on the overview (links to Settings), full in Settings. */

export function ModeCard({ full = false }: { full?: boolean }) {
  const { t } = useI18n();
  const m = t.console.modeCard;
  const { mode, setMode, tenant } = useConsole();
  const live = mode === 'live';
  const liveKey = Boolean(tenant?.publishable_key_live);
  const box = live ? 'border-[var(--ng-allow)] bg-[var(--ng-allow-tint)]' : 'border-[var(--ng-review)] bg-[var(--ng-review-tint)]';
  return (
    <section aria-label={m.label} className={`border-2 ${box} p-4`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className={`grid h-10 w-10 shrink-0 place-items-center ${live ? 'bg-[var(--ng-allow)]' : 'bg-[var(--ng-review)]'} text-white`} aria-hidden="true">
            {live ? <Lightning size={20} weight="fill" /> : <Flask size={20} weight="bold" />}
          </span>
          <div className="min-w-0">
            <p className="font-display text-lg font-bold uppercase tracking-[0.04em] text-[var(--ng-admin-text)]">{live ? m.liveTitle : m.testTitle}</p>
            <p className="text-[12.5px] leading-snug text-[var(--ng-admin-text-secondary)]">{live ? m.liveBody : m.testBody}</p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Btn variant={live ? 'default' : 'primary'} onClick={() => setMode(live ? 'test' : 'live')}>
            {live ? m.toTest : m.toLive}
          </Btn>
          {!full && (
            <Link to="/admin/settings" className="text-[12px] font-semibold text-[var(--ng-accent-text)] underline underline-offset-2">
              {m.settings}
            </Link>
          )}
        </div>
      </div>
      {full && (
        <div className="mt-4 grid gap-3 border-t border-[var(--ng-admin-border)] pt-4 md:grid-cols-2">
          {(['test', 'live'] as const).map((k) => (
            <div key={k} className={`border p-3 ${mode === k ? 'border-[var(--ng-admin-text)] bg-[var(--ng-admin-card)]' : 'border-[var(--ng-admin-border)]'}`}>
              <p className="text-sm font-semibold">
                {k === 'test' ? m.testTitle : m.liveTitle} {mode === k && <span className="text-[11px] font-normal text-[var(--ng-admin-text-muted)]">· {m.current}</span>}
              </p>
              <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-[12px] text-[var(--ng-admin-text-secondary)]">
                {(k === 'test' ? m.testPoints : m.livePoints).map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </div>
          ))}
          {!liveKey && <p className="text-[12px] text-[var(--ng-review)] md:col-span-2">{m.noLiveKey}</p>}
          <p className="text-[11.5px] text-[var(--ng-admin-text-muted)] md:col-span-2">{m.note}</p>
        </div>
      )}
    </section>
  );
}
