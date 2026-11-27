import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { RouteLoader } from '../components/common/RouteLoader';
import { api, ConsoleApiError, type ConsoleUser, type Role, type TenantRow } from './api';

interface ConsoleAuthValue {
  user: ConsoleUser | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  tenants: TenantRow[];
  tenantId: string | null;
  setTenantId: (id: string) => void;
  refreshTenants: () => Promise<void>;
  can: (...roles: Role[]) => boolean;
}

const Ctx = createContext<ConsoleAuthValue | null>(null);
const TENANT_KEY = 'ng_console_tenant';

export function ConsoleAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<ConsoleUser | null>(null);
  const [ready, setReady] = useState(false);
  const [tenants, setTenants] = useState<TenantRow[]>([]);
  const [tenantId, setTenantIdState] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem(TENANT_KEY);
    } catch {
      return null;
    }
  });

  const refreshTenants = useCallback(async () => {
    const res = await api.get<{ tenants: TenantRow[] }>('/tenants');
    setTenants(res.tenants);
    setTenantIdState((prev) => (prev && res.tenants.some((t) => t.id === prev) ? prev : (res.tenants[0]?.id ?? null)));
  }, []);

  useEffect(() => {
    api
      .get<{ user: ConsoleUser }>('/auth/me')
      .then(async (res) => {
        setUser(res.user);
        await refreshTenants();
      })
      .catch((err) => {
        if (!(err instanceof ConsoleApiError)) console.error(err);
      })
      .finally(() => setReady(true));
  }, [refreshTenants]);

  const value = useMemo<ConsoleAuthValue>(
    () => ({
      user,
      ready,
      tenants,
      tenantId,
      refreshTenants,
      setTenantId: (id) => {
        setTenantIdState(id);
        try {
          window.localStorage.setItem(TENANT_KEY, id);
        } catch {
          /* per-viewer convenience only */
        }
      },
      login: async (email, password) => {
        const res = await api.post<{ user: ConsoleUser }>('/auth/login', { email, password });
        setUser(res.user);
        await refreshTenants();
      },
      logout: async () => {
        await api.post('/auth/logout').catch(() => undefined);
        setUser(null);
        setTenants([]);
      },
      can: (...roles) => Boolean(user && roles.includes(user.role)),
    }),
    [user, ready, tenants, tenantId, refreshTenants],
  );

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
  return <>{children}</>;
}

/** Appends the selected tenant to a console API path. */
export function useTenantPath() {
  const { tenantId } = useConsole();
  return (path: string) => `${path}${path.includes('?') ? '&' : '?'}tenant=${tenantId ?? ''}`;
}
