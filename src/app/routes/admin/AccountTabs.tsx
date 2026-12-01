import { useRef, useState, type FormEvent } from 'react';
import { Camera, CheckCircle, Moon, Sun, Trash } from '@phosphor-icons/react';
import { api, ConsoleApiError, type MePayload } from '../../../console/api';
import { useConsole } from '../../../console/ConsoleAuth';
import { prepareImage } from '../../../console/imageUpload';
import { Btn, Callout, ErrorNote, Field, fill, fmtTime, Panel, PasswordField, Pill, useAction } from '../../../console/ui';
import { Avatar } from '../../../components/admin/UserMenu';
import { usePreferences } from '../../../hooks/usePreferences';
import { useI18n } from '../../../i18n/I18nProvider';

/* Account → Profile (photo, name, sign-in email with a code, language),
   Account → Appearance, and the password panel of Account → Security. */

export function ProfileTab() {
  const { t, locale, setLocale } = useI18n();
  const p = t.console.profile;
  const { user, setMe } = useConsole();
  const act = useAction();
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(user?.name ?? '');
  const [saved, setSaved] = useState<string | null>(null);
  const [change, setChange] = useState<{ newEmail: string; password: string }>({ newEmail: '', password: '' });
  const [pending, setPending] = useState<{ verificationId: string; email: string; minutes: number } | null>(null);
  const [code, setCode] = useState('');
  const [photoError, setPhotoError] = useState<string | null>(null);
  if (!user) return null;

  const refresh = async () => setMe(await api.get<MePayload>('/auth/me'));

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setPhotoError(null);
    try {
      const image = await prepareImage(file, { max: 256, square: true });
      await act.run('photo', async () => {
        await api.put('/auth/avatar', { image });
        await refresh();
        setSaved(p.photoSaved);
      });
    } catch (err) {
      setPhotoError(err instanceof ConsoleApiError ? err.message : p.photoBad);
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const saveName = (e: FormEvent) => {
    e.preventDefault();
    setSaved(null);
    void act.run('name', async () => {
      setMe(await api.patch<MePayload>('/auth/profile', { name: name.trim() }));
      setSaved(p.saved);
    });
  };

  const startChange = (e: FormEvent) => {
    e.preventDefault();
    setSaved(null);
    void act.run('email', async () => {
      const r = await api.post<{ verificationId: string; email: string; minutes: number }>('/auth/email', change);
      setPending(r);
      setCode('');
    });
  };
  const confirmChange = (e: FormEvent) => {
    e.preventDefault();
    if (!pending) return;
    void act.run('verify', async () => {
      setMe(await api.post<MePayload>('/auth/email/verify', { verificationId: pending.verificationId, code: code.trim() }));
      setPending(null);
      setChange({ newEmail: '', password: '' });
      setSaved(p.emailChanged);
    });
  };

  return (
    <div className="space-y-5">
      <ErrorNote error={act.error} />
      {saved && (
        <Callout tone="ok" live>
          {saved}
        </Callout>
      )}
      <div className="grid gap-5 xl:grid-cols-2">
        <Panel title={p.title}>
          <div className="flex flex-wrap items-center gap-4">
            <Avatar name={user.name} url={user.avatarUrl} size={88} />
            <div className="space-y-2">
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" id="avatar-file" onChange={(e) => void pick(e.target.files?.[0])} />
              <div className="flex flex-wrap gap-2">
                <Btn variant="primary" busy={act.busy === 'photo'} onClick={() => fileRef.current?.click()}>
                  <Camera size={14} aria-hidden="true" /> {user.avatarUrl ? p.changePhoto : p.addPhoto}
                </Btn>
                {user.avatarUrl && (
                  <Btn
                    variant="danger"
                    busy={act.busy === 'rmphoto'}
                    onClick={() =>
                      void act.run('rmphoto', async () => {
                        await api.del('/auth/avatar');
                        await refresh();
                      })
                    }
                  >
                    <Trash size={14} aria-hidden="true" /> {p.removePhoto}
                  </Btn>
                )}
              </div>
              <p className="text-[11.5px] text-[var(--ng-admin-text-muted)]">{p.photoHint}</p>
              {photoError && <p className="text-[11.5px] font-medium text-[var(--ng-deny)]">{photoError}</p>}
            </div>
          </div>
          <form onSubmit={saveName} className="mt-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
            <Field label={p.name} value={name} minLength={2} maxLength={120} autoComplete="name" onChange={(e) => setName(e.target.value)} />
            <Btn type="submit" busy={act.busy === 'name'} disabled={name.trim().length < 2 || name.trim() === user.name}>
              {p.saveName}
            </Btn>
          </form>
          <dl className="mt-5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-[12.5px]">
            <dt className="text-[var(--ng-admin-text-muted)]">{p.role}</dt>
            <dd>{user.platform ? p.staff : p.member}</dd>
            {user.createdAt && (
              <>
                <dt className="text-[var(--ng-admin-text-muted)]">{p.since}</dt>
                <dd className="font-mono-tabular">{fmtTime(user.createdAt, locale)}</dd>
              </>
            )}
            <dt className="text-[var(--ng-admin-text-muted)]">{p.language}</dt>
            <dd>
              <div className="inline-flex border border-[var(--ng-admin-border)]">
                {(['vi', 'en'] as const).map((l) => (
                  <button
                    key={l}
                    type="button"
                    aria-pressed={locale === l}
                    onClick={() => {
                      setLocale(l);
                      void api.patch('/auth/profile', { locale: l }).then((r) => setMe(r as MePayload), () => undefined);
                    }}
                    className={`px-3 py-1 text-[12px] font-semibold ${locale === l ? 'bg-[var(--ng-accent)] text-[var(--ng-accent-ink)]' : 'hover:bg-[var(--ng-admin-hover)]'}`}
                  >
                    {l === 'vi' ? 'Tiếng Việt' : 'English'}
                  </button>
                ))}
              </div>
              <p className="mt-1 text-[11px] text-[var(--ng-admin-text-muted)]">{p.languageHint}</p>
            </dd>
          </dl>
        </Panel>

        <Panel title={p.emailTitle} aside={<Pill tone={user.emailVerified ? 'ok' : 'warn'}>{user.emailVerified ? p.verified : p.unverified}</Pill>}>
          <p className="text-sm">
            {p.current} <span className="font-mono-tabular font-semibold">{user.email}</span>
          </p>
          {pending ? (
            <form onSubmit={confirmChange} className="mt-4 space-y-3">
              <Callout tone="info">{fill(p.codeSent, { email: pending.email, minutes: pending.minutes })}</Callout>
              <div>
                <label htmlFor="email-code" className="block text-xs font-medium text-[var(--ng-admin-text-secondary)]">
                  {p.code}
                </label>
                <input
                  id="email-code"
                  autoFocus
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="mt-1 h-12 w-full max-w-xs border border-[var(--ng-admin-text)] bg-[var(--ng-admin-card)] px-3 text-center font-mono-tabular text-2xl tracking-[0.45em] outline-none focus-visible:border-[var(--ng-accent)] focus-visible:ring-1 focus-visible:ring-[var(--ng-accent)]"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <Btn type="submit" variant="primary" busy={act.busy === 'verify'} disabled={code.length !== 6}>
                  <CheckCircle size={14} aria-hidden="true" /> {p.confirm}
                </Btn>
                <Btn onClick={() => setPending(null)}>{p.cancel}</Btn>
              </div>
            </form>
          ) : (
            <form onSubmit={startChange} className="mt-4 grid gap-3">
              <Field label={p.newEmail} type="email" inputMode="email" autoComplete="email" required value={change.newEmail} onChange={(e) => setChange({ ...change, newEmail: e.target.value })} />
              <PasswordField showLabel={t.console.signup.showPassword} hideLabel={t.console.signup.hidePassword} label={p.password} autoComplete="current-password" required value={change.password} onChange={(e) => setChange({ ...change, password: e.target.value })} />
              <div>
                <Btn type="submit" busy={act.busy === 'email'} disabled={!change.newEmail.trim() || !change.password}>
                  {p.sendCode}
                </Btn>
              </div>
              <p className="text-[11.5px] leading-relaxed text-[var(--ng-admin-text-muted)]">{p.emailHint}</p>
            </form>
          )}
        </Panel>
      </div>
    </div>
  );
}

export function AppearanceTab() {
  const { t, locale, setLocale } = useI18n();
  const a = t.console.appearance;
  const { adminTheme, setAdminTheme } = usePreferences();
  const { setMe } = useConsole();
  const choice = (on: boolean) =>
    `flex cursor-pointer flex-col gap-1 border p-4 text-left ${on ? 'border-[var(--ng-accent)] bg-[var(--ng-accent)]/10' : 'border-[var(--ng-admin-border)] hover:bg-[var(--ng-admin-hover)]'}`;
  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <Panel title={a.theme}>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" aria-pressed={adminTheme === 'light'} className={choice(adminTheme === 'light')} onClick={() => setAdminTheme('light')}>
            <Sun size={18} aria-hidden="true" />
            <span className="text-sm font-semibold">{a.light}</span>
            <span className="text-[11.5px] text-[var(--ng-admin-text-muted)]">{a.lightHint}</span>
          </button>
          <button type="button" aria-pressed={adminTheme === 'dark'} className={choice(adminTheme === 'dark')} onClick={() => setAdminTheme('dark')}>
            <Moon size={18} aria-hidden="true" />
            <span className="text-sm font-semibold">{a.dark}</span>
            <span className="text-[11.5px] text-[var(--ng-admin-text-muted)]">{a.darkHint}</span>
          </button>
        </div>
        <p className="mt-3 text-[11.5px] text-[var(--ng-admin-text-muted)]">{a.deviceNote}</p>
      </Panel>
      <Panel title={a.language}>
        <div className="grid grid-cols-2 gap-2">
          {(['vi', 'en'] as const).map((l) => (
            <button
              key={l}
              type="button"
              aria-pressed={locale === l}
              className={choice(locale === l)}
              onClick={() => {
                setLocale(l);
                void api.patch('/auth/profile', { locale: l }).then((r) => setMe(r as MePayload), () => undefined);
              }}
            >
              <span className="text-sm font-semibold">{l === 'vi' ? 'Tiếng Việt' : 'English'}</span>
              <span className="text-[11.5px] text-[var(--ng-admin-text-muted)]">{l === 'vi' ? a.viHint : a.enHint}</span>
            </button>
          ))}
        </div>
        <p className="mt-3 text-[11.5px] text-[var(--ng-admin-text-muted)]">{a.languageNote}</p>
      </Panel>
    </div>
  );
}

export function PasswordPanel() {
  const { t } = useI18n();
  const c = t.console;
  const s = c.settings;
  const act = useAction();
  const [pw, setPw] = useState({ current: '', next: '' });
  const [saved, setSaved] = useState(false);
  return (
    <Panel title={s.passwordTitle}>
      <form
        className="grid max-w-xl gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          setSaved(false);
          void act.run('pw', async () => {
            await api.post('/auth/password', pw);
            setPw({ current: '', next: '' });
            setSaved(true);
          });
        }}
      >
        <ErrorNote error={act.error} />
        {saved && <Callout tone="ok" live>{s.changed}</Callout>}
        <PasswordField showLabel={c.signup.showPassword} hideLabel={c.signup.hidePassword} label={s.current} autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />
        <PasswordField showLabel={c.signup.showPassword} hideLabel={c.signup.hidePassword} strengthLabels={c.signup.strength} label={s.next} autoComplete="new-password" minLength={12} value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} hint={c.profile.passwordHint} />
        <div>
          <Btn type="submit" busy={act.busy === 'pw'} disabled={pw.next.length < 12 || !pw.current}>
            {s.change}
          </Btn>
        </div>
      </form>
    </Panel>
  );
}
