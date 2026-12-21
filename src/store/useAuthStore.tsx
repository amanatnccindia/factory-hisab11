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

export interface AuthAccount {
  id: string;
  fullName: string;
  email: string;
  password?: string; // Local mode only
  role: UserRole;
  approvalStatus: ApprovalStatus;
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
  createdAt: new Date().toISOString(),
};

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
  enterAsLocalOwner: () => void;
  approveUser: (id: string) => void;
  rejectUser: (id: string) => void;
  updateUserRole: (id: string, role: UserRole) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function loadAccounts(): AuthAccount[] {
  try {
    const raw = localStorage.getItem(AUTH_USERS_KEY);
    if (!raw) return [DEFAULT_ADMIN];
    const parsed = JSON.parse(raw) as AuthAccount[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : [DEFAULT_ADMIN];
  } catch {
    return [DEFAULT_ADMIN];
  }
}

function loadSession(): AuthAccount | null {
  try {
    const raw = localStorage.getItem(AUTH_SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AuthAccount;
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

  // Keep currentUser synced with admin approvals/role changes
  useEffect(() => {
    if (!currentUser) return;
    const latest = accounts.find((a) => a.id === currentUser.id);
    if (
      latest &&
      (latest.approvalStatus !== currentUser.approvalStatus || latest.role !== currentUser.role)
    ) {
      setCurrentUser(latest);
    }
  }, [accounts, currentUser]);

  const signIn = useCallback(
    async (email: string, password: string): Promise<{ ok: boolean; error?: string }> => {
      const normalized = email.trim().toLowerCase();
      if (!normalized || !password) {
        return { ok: false, error: 'Please enter both email and password.' };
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

        const acc: AuthAccount = {
          id: data.user.id,
          fullName: profile?.full_name || data.user.email || 'User',
          email: data.user.email || normalized,
          role: (profile?.role as UserRole) || 'Tailor (Stitching)',
          approvalStatus: (profile?.approval_status as ApprovalStatus) || 'pending',
          createdAt: profile?.created_at || new Date().toISOString(),
        };
        setCurrentUser(acc);
        return { ok: true };
      }

      const found = accounts.find((a) => a.email.toLowerCase() === normalized);
      if (!found || (found.password && found.password !== password)) {
        return { ok: false, error: 'Invalid email or password. Try admin@factoryhisab.store / admin or sign up.' };
      }
      setCurrentUser(found);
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
        return { ok: false, error: 'Enter name, valid email, and a password (min 4 characters).' };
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
        await supabase.from('profiles').insert({
          id: data.user.id,
          email: normalized,
          full_name: params.fullName.trim(),
          role: 'staff',
          approval_status: 'pending',
        });
        const pendingAcc: AuthAccount = {
          id: data.user.id,
          fullName: params.fullName.trim(),
          email: normalized,
          role: params.role,
          approvalStatus: 'pending',
          createdAt: new Date().toISOString(),
        };
        setAccounts((prev) => [pendingAcc, ...prev]);
        setCurrentUser(pendingAcc);
        return { ok: true, pending: true };
      }

      if (accounts.some((a) => a.email.toLowerCase() === normalized)) {
        return { ok: false, error: 'An account with this email already exists.' };
      }

      const newAcc: AuthAccount = {
        id: `usr-${Date.now().toString(36)}`,
        fullName: params.fullName.trim(),
        email: normalized,
        password: params.password,
        role: params.role,
        approvalStatus: 'pending',
        createdAt: new Date().toISOString(),
      };
      setAccounts((prev) => [newAcc, ...prev]);
      setCurrentUser(newAcc);
      return { ok: true, pending: true };
    },
    [accounts]
  );

  const signOut = useCallback(async () => {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
    }
    setCurrentUser(null);
  }, []);

  const enterAsLocalOwner = useCallback(() => {
    const owner = accounts.find((a) => a.role === 'Owner / Admin') || DEFAULT_ADMIN;
    setCurrentUser(owner);
  }, [accounts]);

  const approveUser = useCallback((id: string) => {
    setAccounts((prev) =>
      prev.map((a) => (a.id === id ? { ...a, approvalStatus: 'approved' } : a))
    );
  }, []);

  const rejectUser = useCallback((id: string) => {
    setAccounts((prev) =>
      prev.map((a) => (a.id === id ? { ...a, approvalStatus: 'rejected' } : a))
    );
  }, []);

  const updateUserRole = useCallback((id: string, role: UserRole) => {
    setAccounts((prev) => prev.map((a) => (a.id === id ? { ...a, role } : a)));
  }, []);

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        accounts,
        isCloudMode: isSupabaseConfigured,
        signIn,
        signUp,
        signOut,
        enterAsLocalOwner,
        approveUser,
        rejectUser,
        updateUserRole,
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
