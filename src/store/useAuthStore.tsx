import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

export type UserRole =
  | 'Owner / Admin'
  | 'Accountant'
  | 'Designer'
  | 'Sourcing Executive'
  | 'Transporter'
  | 'Cutting Master'
  | 'Embroidery Guy'
  | 'Tailor (Stitching)'
  | 'Finishing Worker'
  | 'Packing Worker'
  | 'Storekeeper';

export type ApprovalStatus = 'approved' | 'pending' | 'rejected';

export type FeatureKey =
  | 'dashboard'
  | 'projects'
  | 'products'
  | 'collections'
  | 'sampling'
  | 'purchase_orders'
  | 'store'
  | 'cutting'
  | 'lines'
  | 'quality'
  | 'shop_floor'
  | 'dispatch'
  | 'tasks'
  | 'bills'
  | 'hr'
  | 'reports'
  | 'settings'
  | 'view_financials';

export interface FeatureMeta {
  key: FeatureKey;
  label: string;
  group: 'Core' | 'Production' | 'Accounts & Admin';
}

export const ALL_FEATURES: FeatureMeta[] = [
  { key: 'dashboard', label: 'Dashboard', group: 'Core' },
  { key: 'projects', label: 'Projects & Orders', group: 'Core' },
  { key: 'products', label: 'Product Dev & BOM', group: 'Core' },
  { key: 'collections', label: 'Collections', group: 'Core' },
  { key: 'sampling', label: 'Sampling Mgmt', group: 'Core' },
  { key: 'store', label: 'Materials & Store', group: 'Core' },
  { key: 'purchase_orders', label: 'Purchase Orders', group: 'Production' },
  { key: 'cutting', label: 'Cutting Room', group: 'Production' },
  { key: 'lines', label: 'Sewing Lines', group: 'Production' },
  { key: 'quality', label: 'Quality (AQL)', group: 'Production' },
  { key: 'shop_floor', label: 'Racks, Terminal, Handovers & Machines', group: 'Production' },
  { key: 'dispatch', label: 'Dispatch & Delivery', group: 'Production' },
  { key: 'tasks', label: 'Tasks & Reminders', group: 'Production' },
  { key: 'bills', label: 'Bills & Vendor Dues', group: 'Accounts & Admin' },
  { key: 'hr', label: 'HR, Team & Payroll', group: 'Accounts & Admin' },
  { key: 'reports', label: 'Reports, GST & P&L', group: 'Accounts & Admin' },
  { key: 'settings', label: 'Master Data & Sheet Sync', group: 'Accounts & Admin' },
  { key: 'view_financials', label: 'View ₹ Costs, Revenue & Profit', group: 'Accounts & Admin' },
];

export const ALL_FEATURE_KEYS: FeatureKey[] = ALL_FEATURES.map((f) => f.key);

export function getDefaultPermissionsForRole(role: UserRole): FeatureKey[] {
  if (role === 'Owner / Admin') return [...ALL_FEATURE_KEYS];
  if (role === 'Accountant') {
    return ['dashboard', 'projects', 'bills', 'hr', 'reports', 'view_financials'];
  }
  if (role === 'Storekeeper') {
    return ['store', 'purchase_orders', 'tasks', 'products'];
  }
  if (role === 'Designer') {
    return ['products', 'collections', 'sampling', 'tasks'];
  }
  if (role === 'Sourcing Executive') {
    return ['store', 'purchase_orders', 'sampling', 'tasks', 'products'];
  }
  if (role === 'Cutting Master') {
    return ['cutting', 'store', 'shop_floor', 'tasks', 'products'];
  }
  if (role === 'Transporter') {
    return ['dispatch', 'tasks'];
  }
  return ['tasks', 'products', 'store'];
}

export interface AuthAccount {
  id: string;
  fullName: string;
  email: string;
  password?: string; // Local mode only
  role: UserRole;
  approvalStatus: ApprovalStatus;
  permissions?: FeatureKey[];
  createdAt: string;
}

const AUTH_USERS_KEY = 'vastraledger_auth_users_v1';
const AUTH_SESSION_KEY = 'vastraledger_auth_session_v1';

const DEFAULT_ADMIN: AuthAccount = {
  id: 'usr-owner-1',
  fullName: 'Factory Owner (Admin)',
  email: 'admin@factoryhisab.store',
  password: 'admin',
  role: 'Owner / Admin',
  approvalStatus: 'approved',
  permissions: [...ALL_FEATURE_KEYS],
  createdAt: new Date().toISOString(),
};

export function hasPermission(user: AuthAccount | null | undefined, feature: FeatureKey): boolean {
  if (!user) return false;
  if (user.role === 'Owner / Admin') return true;
  const perms = user.permissions ?? getDefaultPermissionsForRole(user.role);
  return perms.includes(feature);
}

export function getFirstPermittedPath(user: AuthAccount | null | undefined): string {
  if (!user) return '/login';
  if (hasPermission(user, 'dashboard')) return '/';
  if (hasPermission(user, 'tasks')) return '/tasks';
  if (hasPermission(user, 'projects')) return '/projects';
  if (hasPermission(user, 'products')) return '/products';
  if (hasPermission(user, 'store')) return '/store';
  if (hasPermission(user, 'cutting')) return '/cutting';
  if (hasPermission(user, 'lines')) return '/lines';
  if (hasPermission(user, 'quality')) return '/quality';
  if (hasPermission(user, 'collections')) return '/collections';
  if (hasPermission(user, 'sampling')) return '/ops?tab=sampling';
  if (hasPermission(user, 'purchase_orders')) return '/ops?tab=po';
  if (hasPermission(user, 'dispatch')) return '/ops?tab=dispatch';
  if (hasPermission(user, 'bills')) return '/bills';
  if (hasPermission(user, 'hr')) return '/hr';
  if (hasPermission(user, 'reports')) return '/reports';
  if (hasPermission(user, 'settings')) return '/settings';
  return '/tasks';
}

interface AuthContextValue {
  currentUser: AuthAccount | null;
  accounts: AuthAccount[];
  isCloudMode: boolean;
  signIn: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  signUp: (params: {
    fullName: string;
    email: string;
    password: string;
    role: UserRole;
  }) => Promise<{ ok: boolean; error?: string; pending?: boolean }>;
  signOut: () => Promise<void>;
  createAccount: (params: {
    fullName: string;
    email: string;
    password: string;
    role: UserRole;
    permissions?: FeatureKey[];
  }) => { ok: boolean; error?: string };
  approveUser: (id: string) => void;
  rejectUser: (id: string) => void;
  updateUserRole: (id: string, role: UserRole) => void;
  toggleUserPermission: (id: string, feature: FeatureKey) => void;
  setUserPermissions: (id: string, permissions: FeatureKey[]) => void;
  resetUserPassword: (id: string, newPassword: string) => void;
  deleteAccount: (id: string) => { ok: boolean; error?: string };
}

const AuthContext = createContext<AuthContextValue | null>(null);

function normalizeAccount(acc: AuthAccount): AuthAccount {
  return {
    ...acc,
    permissions:
      acc.role === 'Owner / Admin'
        ? [...ALL_FEATURE_KEYS]
        : Array.isArray(acc.permissions)
        ? acc.permissions
        : getDefaultPermissionsForRole(acc.role),
  };
}

function loadAccounts(): AuthAccount[] {
  try {
    const raw = localStorage.getItem(AUTH_USERS_KEY);
    if (!raw) return [DEFAULT_ADMIN];
    const parsed = JSON.parse(raw) as AuthAccount[];
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed.map(normalizeAccount)
      : [DEFAULT_ADMIN];
  } catch {
    return [DEFAULT_ADMIN];
  }
}

function loadSession(): AuthAccount | null {
  try {
    const raw = localStorage.getItem(AUTH_SESSION_KEY);
    if (!raw) return null;
    return normalizeAccount(JSON.parse(raw) as AuthAccount);
  } catch {
    return null;
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [accounts, setAccounts] = useState<AuthAccount[]>(loadAccounts);
  const [currentUser, setCurrentUser] = useState<AuthAccount | null>(loadSession);

  useEffect(() => {
    try {
      localStorage.setItem(AUTH_USERS_KEY, JSON.stringify(accounts));
    } catch {
      // ignore
    }
  }, [accounts]);

  useEffect(() => {
    try {
      if (currentUser) {
        localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(currentUser));
      } else {
        localStorage.removeItem(AUTH_SESSION_KEY);
      }
    } catch {
      // ignore
    }
  }, [currentUser]);

  // Cloud Mode: load real profiles list from Supabase so approvals & permissions stay live across devices
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || !currentUser) return;
    let active = true;
    supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (!active || error || !Array.isArray(data) || data.length === 0) return;
        const mapped = data.map((row) =>
          normalizeAccount({
            id: row.id,
            fullName: row.full_name || row.email,
            email: row.email,
            role: (row.role === 'owner' || row.role === 'admin'
              ? 'Owner / Admin'
              : row.role === 'accountant'
              ? 'Accountant'
              : row.role === 'storekeeper'
              ? 'Storekeeper'
              : (row.role as UserRole)) || 'Tailor (Stitching)',
            approvalStatus: (row.approval_status as ApprovalStatus) || 'pending',
            permissions: Array.isArray(row.permissions) ? (row.permissions as FeatureKey[]) : undefined,
            createdAt: row.created_at || new Date().toISOString(),
          })
        );
        setAccounts(mapped);
      });
    return () => {
      active = false;
    };
  }, [currentUser?.id]);

  // Keep currentUser synced with live admin approvals, role, and permission checkbox changes
  useEffect(() => {
    if (!currentUser) return;
    const latest = accounts.find((a) => a.id === currentUser.id);
    if (!latest) return;
    const permsChanged =
      JSON.stringify(latest.permissions || []) !== JSON.stringify(currentUser.permissions || []);
    if (
      latest.approvalStatus !== currentUser.approvalStatus ||
      latest.role !== currentUser.role ||
      latest.fullName !== currentUser.fullName ||
      permsChanged
    ) {
      setCurrentUser(latest);
    }
  }, [accounts, currentUser]);

  const signIn = useCallback(
    async (email: string, password: string): Promise<{ ok: boolean; error?: string }> => {
      const normalized = email.trim().toLowerCase();
      if (!normalized || !password) {
        return { ok: false, error: 'Please enter both Login ID / Email and password.' };
      }

      if (isSupabaseConfigured && supabase) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: normalized,
          password,
        });
        if (error || !data.user) {
          return { ok: false, error: error?.message || 'Invalid login credentials.' };
        }
        const { data: profile } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', data.user.id)
          .single();

        const role = (profile?.role as UserRole) || 'Tailor (Stitching)';
        const acc: AuthAccount = normalizeAccount({
          id: data.user.id,
          fullName: profile?.full_name || data.user.email || 'User',
          email: data.user.email || normalized,
          role,
          approvalStatus: (profile?.approval_status as ApprovalStatus) || 'pending',
          permissions: Array.isArray(profile?.permissions) ? profile.permissions : undefined,
          createdAt: profile?.created_at || new Date().toISOString(),
        });
        if (acc.approvalStatus !== 'approved') {
          await supabase.auth.signOut();
          return {
            ok: false,
            error:
              acc.approvalStatus === 'rejected'
                ? 'Your account has been disabled/declined by the Owner.'
                : 'Your account is waiting for Owner approval. You cannot log in until the Owner authorizes your access in HR → Access & Approvals.',
          };
        }
        setCurrentUser(acc);
        return { ok: true };
      }

      const found = accounts.find((a) => a.email.toLowerCase() === normalized);
      if (!found || (found.password && found.password !== password)) {
        return { ok: false, error: 'Invalid Login ID or password.' };
      }
      if (found.approvalStatus !== 'approved') {
        return {
          ok: false,
          error:
            found.approvalStatus === 'rejected'
              ? 'Your account has been disabled/declined by the Owner.'
              : 'Your account is waiting for Owner approval. You cannot log in until the Owner authorizes your access in HR → Access & Approvals.',
        };
      }
      setCurrentUser(normalizeAccount(found));
      return { ok: true };
    },
    [accounts]
  );

  const signUp = useCallback(
    async (params: {
      fullName: string;
      email: string;
      password: string;
      role: UserRole;
    }): Promise<{ ok: boolean; error?: string; pending?: boolean }> => {
      const normalized = params.email.trim().toLowerCase();
      if (!params.fullName.trim() || !normalized || params.password.length < 4) {
        return { ok: false, error: 'Enter name, valid email/ID, and a password (min 4 characters).' };
      }

      if (isSupabaseConfigured && supabase) {
        const { data, error } = await supabase.auth.signUp({
          email: normalized,
          password: params.password,
          options: { data: { full_name: params.fullName.trim(), role: params.role } },
        });
        if (error || !data.user) {
          return { ok: false, error: error?.message || 'Sign up failed.' };
        }
        const defaultPerms = getDefaultPermissionsForRole(params.role);
        await supabase.from('profiles').insert({
          id: data.user.id,
          email: normalized,
          full_name: params.fullName.trim(),
          role: params.role,
          approval_status: 'pending',
          permissions: defaultPerms,
        });
        await supabase.auth.signOut();
        const pendingAcc: AuthAccount = normalizeAccount({
          id: data.user.id,
          fullName: params.fullName.trim(),
          email: normalized,
          role: params.role,
          approvalStatus: 'pending',
          permissions: defaultPerms,
          createdAt: new Date().toISOString(),
        });
        setAccounts((prev) => [pendingAcc, ...prev]);
        return { ok: true, pending: true };
      }

      if (accounts.some((a) => a.email.toLowerCase() === normalized)) {
        return { ok: false, error: 'An account with this Login ID already exists.' };
      }

      const newAcc: AuthAccount = normalizeAccount({
        id: `usr-${Date.now().toString(36)}`,
        fullName: params.fullName.trim(),
        email: normalized,
        password: params.password,
        role: params.role,
        approvalStatus: 'pending',
        permissions: getDefaultPermissionsForRole(params.role),
        createdAt: new Date().toISOString(),
      });
      setAccounts((prev) => [newAcc, ...prev]);
      // Do NOT log them in until Owner approves!
      return { ok: true, pending: true };
    },
    [accounts]
  );

  const createAccount = useCallback(
    (params: {
      fullName: string;
      email: string;
      password: string;
      role: UserRole;
      permissions?: FeatureKey[];
    }): { ok: boolean; error?: string } => {
      const normalized = params.email.trim().toLowerCase();
      if (!params.fullName.trim() || !normalized || params.password.length < 4) {
        return { ok: false, error: 'Enter full name, Login ID/email, and password (min 4 chars).' };
      }
      if (accounts.some((a) => a.email.toLowerCase() === normalized)) {
        return { ok: false, error: 'A user with this Login ID already exists.' };
      }
      const newAcc = normalizeAccount({
        id: `usr-${Date.now().toString(36)}`,
        fullName: params.fullName.trim(),
        email: normalized,
        password: params.password,
        role: params.role,
        approvalStatus: 'approved',
        permissions:
          params.role === 'Owner / Admin'
            ? [...ALL_FEATURE_KEYS]
            : params.permissions && params.permissions.length > 0
            ? params.permissions
            : getDefaultPermissionsForRole(params.role),
        createdAt: new Date().toISOString(),
      });
      setAccounts((prev) => [...prev, newAcc]);
      return { ok: true };
    },
    [accounts]
  );

  const signOut = useCallback(async () => {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
    }
    setCurrentUser(null);
  }, []);

  const approveUser = useCallback((id: string) => {
    setAccounts((prev) =>
      prev.map((a) => (a.id === id ? { ...a, approvalStatus: 'approved' } : a))
    );
    if (isSupabaseConfigured && supabase) {
      supabase.from('profiles').update({ approval_status: 'approved' }).eq('id', id).then(() => {});
    }
  }, []);

  const rejectUser = useCallback((id: string) => {
    setAccounts((prev) =>
      prev.map((a) => (a.id === id ? { ...a, approvalStatus: 'rejected' } : a))
    );
    if (isSupabaseConfigured && supabase) {
      supabase.from('profiles').update({ approval_status: 'rejected' }).eq('id', id).then(() => {});
    }
  }, []);

  const updateUserRole = useCallback((id: string, role: UserRole) => {
    const nextPerms = getDefaultPermissionsForRole(role);
    setAccounts((prev) =>
      prev.map((a) =>
        a.id === id
          ? {
              ...a,
              role,
              permissions: nextPerms,
            }
          : a
      )
    );
    if (isSupabaseConfigured && supabase) {
      supabase.from('profiles').update({ role, permissions: nextPerms }).eq('id', id).then(() => {});
    }
  }, []);

  const toggleUserPermission = useCallback((id: string, feature: FeatureKey) => {
    setAccounts((prev) =>
      prev.map((a) => {
        if (a.id !== id || a.role === 'Owner / Admin') return a;
        const curr = a.permissions ?? getDefaultPermissionsForRole(a.role);
        const next = curr.includes(feature)
          ? curr.filter((k) => k !== feature)
          : [...curr, feature];
        if (isSupabaseConfigured && supabase) {
          supabase.from('profiles').update({ permissions: next }).eq('id', id).then(() => {});
        }
        return { ...a, permissions: next };
      })
    );
  }, []);

  const setUserPermissions = useCallback((id: string, permissions: FeatureKey[]) => {
    setAccounts((prev) =>
      prev.map((a) => {
        if (a.id !== id || a.role === 'Owner / Admin') return a;
        return { ...a, permissions };
      })
    );
    if (isSupabaseConfigured && supabase) {
      supabase.from('profiles').update({ permissions }).eq('id', id).then(() => {});
    }
  }, []);

  const resetUserPassword = useCallback((id: string, newPassword: string) => {
    if (newPassword.length < 4) return;
    setAccounts((prev) =>
      prev.map((a) => (a.id === id ? { ...a, password: newPassword } : a))
    );
  }, []);

  const deleteAccount = useCallback(
    (id: string): { ok: boolean; error?: string } => {
      if (currentUser?.id === id) {
        return { ok: false, error: 'You cannot delete the currently signed-in account.' };
      }
      const target = accounts.find((a) => a.id === id);
      if (
        target?.role === 'Owner / Admin' &&
        accounts.filter((a) => a.role === 'Owner / Admin').length <= 1
      ) {
        return { ok: false, error: 'At least one Owner / Admin account must remain.' };
      }
      setAccounts((prev) => prev.filter((a) => a.id !== id));
      return { ok: true };
    },
    [accounts, currentUser]
  );

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        accounts,
        isCloudMode: isSupabaseConfigured,
        signIn,
        signUp,
        signOut,
        createAccount,
        approveUser,
        rejectUser,
        updateUserRole,
        toggleUserPermission,
        setUserPermissions,
        resetUserPassword,
        deleteAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function isAdminOrAccountant(role?: UserRole | null): boolean {
  return role === 'Owner / Admin' || role === 'Accountant';
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
