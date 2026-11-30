import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Buildings, CaretDown, ChatCircleDots, Code, Globe, LockKey, Moon, SignOut, Sun, UserCircle } from '@phosphor-icons/react';
import { useConsole } from '../../console/ConsoleAuth';
import type { AdminTheme } from '../../hooks/usePreferences';
import { useI18n } from '../../i18n/I18nProvider';

/* The person menu in the top-right corner: who is signed in, their profile,
   the business profile, security, appearance (theme + language), the AI
   assistant, API docs and sign out. `area` switches the links for the
   platform admin site. */

export function Avatar({ name, url, size = 28 }: { name: string; url?: string | null; size?: number }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase() || 'NG';
  return url ? (
    <img src={url} alt="" width={size} height={size} className="shrink-0 border border-[var(--ng-admin-border)] object-cover" style={{ width: size, height: size }} />
  ) : (
    <span aria-hidden="true" className="inline-flex shrink-0 items-center justify-center bg-[var(--ng-accent)] font-mono-tabular font-bold text-[var(--ng-accent-ink)]" style={{ width: size, height: size, fontSize: Math.max(10, size * 0.38) }}>
      {initials}
    </span>
  );
}

export function UserMenu({ adminTheme, onToggleTheme, area = 'dash' }: { adminTheme: AdminTheme; onToggleTheme: () => void; area?: 'dash' | 'ops' }) {
  const { t, locale, setLocale } = useI18n();
  const m = t.console.userMenu;
  const { user, tenant, logout } = useConsole();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!user) return null;
  const base = area === 'ops' ? '/ops' : '/admin';
  const item = 'flex min-h-[38px] w-full items-center gap-2.5 px-3 text-left text-[13px] text-[var(--ng-admin-text)] hover:bg-[var(--ng-admin-hover)] focus-visible:bg-[var(--ng-admin-hover)] focus-visible:outline-none';
  const go = (to: string) => {
    setOpen(false);
    navigate(to);
  };

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={m.open}
        className="cf-admin-keycap inline-flex min-h-[38px] cursor-pointer items-center gap-2 px-1.5 text-xs xl:px-2.5"
      >
        <Avatar name={user.name} url={user.avatarUrl} size={24} />
        <span className="hidden max-w-[140px] truncate font-medium text-[var(--ng-admin-text)] xl:inline">{user.name}</span>
        <CaretDown size={12} className="hidden text-[var(--ng-admin-text-muted)] xl:inline" aria-hidden="true" />
      </button>

      {open && (
        <div role="menu" aria-label={m.open} className="cf-admin-panel absolute right-0 top-full z-50 mt-2 w-72 py-1 shadow-lg">
          <div className="flex items-center gap-3 border-b border-[var(--ng-admin-border)] px-3 py-3">
            <Avatar name={user.name} url={user.avatarUrl} size={40} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{user.name}</p>
              <p className="truncate text-[11.5px] text-[var(--ng-admin-text-muted)]">{user.email}</p>
              {area === 'dash' && tenant && <p className="truncate text-[11px] text-[var(--ng-admin-text-secondary)]">{tenant.name}</p>}
            </div>
          </div>
          <div className="py-1">
            <button type="button" role="menuitem" className={item} onClick={() => go(`${base}/account?tab=profile`)}>
              <UserCircle size={16} aria-hidden="true" /> {m.profile}
            </button>
            {area === 'dash' && (
              <button type="button" role="menuitem" className={item} onClick={() => go('/admin/settings?tab=business')}>
                <Buildings size={16} aria-hidden="true" /> {m.business}
              </button>
            )}
            <button type="button" role="menuitem" className={item} onClick={() => go(`${base}/account?tab=security`)}>
              <LockKey size={16} aria-hidden="true" /> {m.security}
            </button>
          </div>
          <div className="border-t border-[var(--ng-admin-border)] px-3 py-2">
            <p className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--ng-admin-text-muted)]">{m.appearance}</p>
            <div className="grid grid-cols-2 gap-1.5">
              <button type="button" role="menuitemcheckbox" aria-checked={adminTheme === 'dark'} onClick={onToggleTheme} className="cf-admin-keycap inline-flex min-h-[32px] items-center justify-center gap-1.5 text-[11.5px]">
                {adminTheme === 'dark' ? <Sun size={14} aria-hidden="true" /> : <Moon size={14} aria-hidden="true" />}
                {adminTheme === 'dark' ? m.light : m.dark}
              </button>
              <button type="button" role="menuitem" onClick={() => setLocale(locale === 'vi' ? 'en' : 'vi')} className="cf-admin-keycap inline-flex min-h-[32px] items-center justify-center gap-1.5 text-[11.5px]">
                <Globe size={14} aria-hidden="true" />
                {locale === 'vi' ? 'English' : 'Tiếng Việt'}
              </button>
            </div>
          </div>
          <div className="border-t border-[var(--ng-admin-border)] py-1">
            <button
              type="button"
              role="menuitem"
              className={item}
              onClick={() => {
                setOpen(false);
                window.dispatchEvent(new CustomEvent('ng:assistant-open'));
              }}
            >
              <ChatCircleDots size={16} className="text-[var(--ng-ai)]" aria-hidden="true" /> {m.assistant}
            </button>
            {area === 'dash' ? (
              <Link role="menuitem" to="/admin/developers" onClick={() => setOpen(false)} className={item}>
                <Code size={16} aria-hidden="true" /> {m.docs}
              </Link>
            ) : (
              <Link role="menuitem" to="/ops/settings" onClick={() => setOpen(false)} className={item}>
                <Code size={16} aria-hidden="true" /> {m.platformSettings}
              </Link>
            )}
          </div>
          <div className="border-t border-[var(--ng-admin-border)] py-1">
            <button
              type="button"
              role="menuitem"
              className={`${item} text-[var(--ng-deny)]`}
              onClick={async () => {
                setOpen(false);
                await logout();
                navigate(area === 'ops' ? '/ops/login' : '/admin/login', { replace: true });
              }}
            >
              <SignOut size={16} aria-hidden="true" /> {m.signOut}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
