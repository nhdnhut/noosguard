import { guardClosedSite } from '../lib/closedSiteGuard';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { RouteLoader } from '../components/common/RouteLoader';
import {
  type Action,
  allowedActions,
  api,
  ConsoleApiError,
  type ConsoleUser,
  type MePayload,
  type Membership,
  type Mode,
  type Role,
  type TenantRow,
} from './api';

interface SignupInput {
  accountType: 'BUSINESS' | 'INDIVIDUAL';
  company?: string;
  name: string;
  email: string;
  password: string;
  website?: string;
  industry?: string;
}

interface ConsoleAuthValue {
  user: ConsoleUser | null;
  memberships: Membership[];
  ready: boolean;
  /** Resolves the session, or { mfaRequired, ticket } when the account uses two-step sign-in. */
  login: (email: string, password: string) => Promise<MePayload | { mfaRequired: true; ticket: string }>;
  loginMfa: (ticket: string, code: string) => Promise<MePayload>;
  signup: (input: SignupInput) => Promise<string>;
  logout: () => Promise<void>;
  tenants: TenantRow[];
  tenant: TenantRow | null;
  tenantId: string | null;
  setTenantId: (id: string) => void;
  refreshTenants: () => Promise<void>;
  mode: Mode;
  setMode: (m: Mode) => void;
  /** Platform role check (NoosGuard staff). */
  can: (...roles: Role[]) => boolean;
  /** Permission on the selected business. */
  allowed: (action: Action) => boolean;
}

const Ctx = createContext<ConsoleAuthValue | null>(null);
const TENANT_KEY = 'ng_console_tenant';
const MODE_KEY = 'ng_console_mode';

function readStored(key: string) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}
function writeStored(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* per-viewer convenience only */
  }
}

export function ConsoleAuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<MePayload | null>(null);
  const [ready, setReady] = useState(false);
  const [tenants, setTenants] = useState<TenantRow[]>([]);
  const [tenantId, setTenantIdState] = useState<string | null>(() => readStored(TENANT_KEY));
  const [mode, setModeState] = useState<Mode>(() => (readStored(MODE_KEY) === 'live' ? 'live' : 'test'));

  const refreshTenants = useCallback(async () => {
    const res = await api.get<{ tenants: TenantRow[] }>('/tenants');
    setTenants(res.tenants);
    setTenantIdState((prev) => (prev && res.tenants.some((t) => t.id === prev) ? prev : (res.tenants[0]?.id ?? null)));
  }, []);

  useEffect(() => {
    // A site that was closed starts signed out (see closedSiteGuard).
    guardClosedSite('console', () => api.post('/auth/logout', { closedSite: true }))
      .then(() => api.get<MePayload | { user: null }>('/auth/state'))
      .then(async (res) => {
        if (!res.user) return;
        setMe(res as MePayload);
        await refreshTenants();
      })
      .catch((err) => {
        if (!(err instanceof ConsoleApiError)) console.error(err);
      })
      .finally(() => setReady(true));
  }, [refreshTenants]);

  const tenant = tenants.find((t) => t.id === tenantId) ?? null;

  const value = useMemo<ConsoleAuthValue>(() => {
    const actions = allowedActions(tenant?.permissions);
    return {
      user: me?.user ?? null,
      memberships: me?.memberships ?? [],
      ready,
      tenants,
      tenant,
      tenantId,
      refreshTenants,
      mode,
      setMode: (m) => {
        setModeState(m);
        writeStored(MODE_KEY, m);
      },
      setTenantId: (id) => {
        setTenantIdState(id);
        writeStored(TENANT_KEY, id);
      },
      login: async (email, password) => {
        const res = await api.post<MePayload | { mfaRequired: true; ticket: string }>('/auth/login', { email, password });
        if ('mfaRequired' in res) return res;
        setMe(res);
        await refreshTenants();
        return res;
      },
      loginMfa: async (ticket, code) => {
        const res = await api.post<MePayload>('/auth/login/2fa', { ticket, code });
        setMe(res);
        await refreshTenants();
        return res;
      },
      signup: async (input) => {
        const res = await api.post<MePayload & { tenantId: string }>('/auth/signup', input);
        setMe(res);
        setTenantIdState(res.tenantId);
        writeStored(TENANT_KEY, res.tenantId);
        setModeState('test');
        writeStored(MODE_KEY, 'test');
        await refreshTenants();
        return res.tenantId;
      },
      logout: async () => {
        await api.post('/auth/logout').catch(() => undefined);
        setMe(null);
        setTenants([]);
      },
      can: (...roles) => Boolean(me && roles.includes(me.user.role)),
      allowed: (action) => actions.has(action),
    };
  }, [me, ready, tenants, tenant, tenantId, refreshTenants, mode]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useConsole() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useConsole must be used inside ConsoleAuthProvider');
  return v;
}

export function RequireConsoleAuth({ children }: { children: ReactNode }) {
  const { user, ready } = useConsole();
  const location = useLocation();
  if (!ready) return <RouteLoader />;
  if (!user) return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  // The business dashboard is for businesses; NoosGuard staff use the platform admin.
  if (user.platform) return <Navigate to="/ops" replace />;
  return <>{children}</>;
}

/** Appends the selected business and Test/Live mode to a console API path. */
export function useTenantPath() {
  const { tenantId, mode } = useConsole();
  return (path: string) => `${path}${path.includes('?') ? '&' : '?'}tenant=${tenantId ?? ''}&mode=${mode}`;
}
