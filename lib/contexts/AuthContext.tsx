// lib/contexts/AuthContext.tsx
'use client';

import React, { createContext, useState, useContext, useEffect } from 'react';
import { authApi, Employee, LoginCredentials, TenantAdminLoginCredentials, type TenantAdminLoginResponse } from '@/lib/api/auth';

export interface TenantAdminLoginOutcome {
  success: boolean;
  message?: string;
  mustChangePassword?: boolean;
  twoFactorRequired?: boolean;
  challengeToken?: string;
  usedRecoveryCode?: boolean;
  recoveryCodesLeft?: number | null;
  expired?: boolean;
}
import { useRouter } from 'next/navigation';
import {
  clearAuthStorage,
  getAccessToken,
  getAuthUser,
  getLegacyEmployee,
  removeAccessToken,
  removeAuthUser,
  removeLegacyEmployee,
  setAccessToken,
  setAuthUser,
  setLegacyEmployee,
} from '@/lib/auth/storage';

// Extended to support TenantAdmin and Employee roles
export interface AuthUser {
  id: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  name?: string;           // legacy Employee field
  role: string;            // SuperAdmin | TenantAdmin | LocationAdmin | Employee | Admin | Mitarbeiterin
  tenantId?: string;
  tenantSlug?: string;
  tenantName?: string;
  locationId?: string;     // only set for LocationAdmin (Agency-exclusive, scoped to one BusinessLocation)
  // Legacy Employee fields
  username?: string;
  specialty?: string;
  location?: string;
}

interface AuthContextType {
  user: AuthUser | null;
  /** @deprecated use user instead */
  employee: Employee | null;
  loading: boolean;
  isAuthenticated: boolean;
  login: (credentials: LoginCredentials) => Promise<{ success: boolean; message?: string }>;
  tenantAdminLogin: (credentials: TenantAdminLoginCredentials) => Promise<TenantAdminLoginOutcome>;
  tenantAdminLoginTwoFactor: (challengeToken: string, code: string) => Promise<TenantAdminLoginOutcome>;
  logout: () => Promise<void>;
  refreshEmployee: () => Promise<void>;
  hasRole: (roles: string | string[]) => boolean;
  isSuperAdmin: boolean;
  isTenantAdmin: boolean;
  isLocationAdmin: boolean;
  isEmployee: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const token = getAccessToken();
    const stored = getAuthUser() || getLegacyEmployee();

    if (token && stored) {
      try {
        const parsed = JSON.parse(stored);
        // Normalize both old Employee format and new AuthUser format
        const normalized: AuthUser = {
          id: parsed.id ?? parsed.Id,
          email: parsed.email ?? parsed.Email,
          firstName: parsed.firstName ?? parsed.FirstName,
          lastName: parsed.lastName ?? parsed.LastName,
          name: parsed.name ?? parsed.Name,
          role: parsed.role ?? parsed.Role ?? 'Employee',
          tenantId: parsed.tenantId,
          tenantSlug: parsed.tenantSlug,
          tenantName: parsed.tenantName,
          username: parsed.username,
          locationId: parsed.locationId,
        };
        setUser(normalized);
      } catch {
        clearAuthStorage();
      }
    }

    setLoading(false);
  }, []);

  // Employee login (username + password)
  const login = async (credentials: LoginCredentials) => {
    const result = await authApi.login(credentials);

    if (result.success && result.token && result.employee) {
      const emp = result.employee;
      const normalized: AuthUser = {
        id: emp.id ?? (emp as any).Id,
        email: (emp as any).email,
        firstName: (emp as any).firstName,
        lastName: (emp as any).lastName,
        name: emp.name,
        role: emp.role,
        tenantId: (emp as any).tenantId,
        tenantSlug: (emp as any).tenantSlug,
        tenantName: (emp as any).tenantName,
        username: emp.username,
      };

      setAccessToken(result.token);
      setAuthUser(JSON.stringify(normalized));
      // Keep legacy key for existing components
      setLegacyEmployee(JSON.stringify(result.employee));
      setUser(normalized);
    }

    return { success: result.success, message: result.message };
  };

  const startTenantSession = (result: TenantAdminLoginResponse) => {
    if (result.success && result.token && result.user) {
      const u = result.user;
      const normalized: AuthUser = {
        id: u.id,
        email: u.email,
        firstName: u.firstName,
        lastName: u.lastName,
        name: `${u.firstName} ${u.lastName}`.trim(),
        role: u.role,
        tenantId: u.tenantId,
        tenantSlug: u.tenantSlug,
        tenantName: u.tenantName,
        locationId: u.locationId ?? undefined,
      };

      setAccessToken(result.token);
      setAuthUser(JSON.stringify(normalized));
      setUser(normalized);
    }
  };

  const outcome = (result: TenantAdminLoginResponse): TenantAdminLoginOutcome => ({
    success: result.success,
    message: result.message,
    mustChangePassword: result.mustChangePassword,
    twoFactorRequired: result.twoFactorRequired,
    challengeToken: result.challengeToken,
    usedRecoveryCode: result.usedRecoveryCode,
    recoveryCodesLeft: result.recoveryCodesLeft,
    expired: result.expired,
  });

  // TenantAdmin login (tenantSlug + email + password)
  const tenantAdminLogin = async (credentials: TenantAdminLoginCredentials) => {
    const result = await authApi.tenantAdminLogin(credentials);
    startTenantSession(result);
    return outcome(result);
  };

  // Second step when two-factor is on (code from the app or a recovery code).
  const tenantAdminLoginTwoFactor = async (challengeToken: string, code: string) => {
    const result = await authApi.tenantAdminLoginTwoFactor(challengeToken, code);
    startTenantSession(result);
    return outcome(result);
  };

  const logout = async () => {
    try { await authApi.logout(); } catch { /* ignore */ }
    removeAccessToken();
    removeAuthUser();
    removeLegacyEmployee();
    setUser(null);
    router.push('/admin/login');
  };

  const refreshEmployee = async () => {
    const result = await authApi.getCurrentEmployee();
    if (result.success && result.employee) {
      setLegacyEmployee(JSON.stringify(result.employee));
    } else {
      await logout();
    }
  };

  const hasRole = (roles: string | string[]): boolean => {
    if (!user) return false;
    const roleList = Array.isArray(roles) ? roles : [roles];
    return roleList.includes(user.role);
  };

  return (
    <AuthContext.Provider value={{
      user,
      employee: user as any,  // legacy compatibility
      loading,
      isAuthenticated: !!user,
      login,
      tenantAdminLogin,
      tenantAdminLoginTwoFactor,
      logout,
      refreshEmployee,
      hasRole,
      isSuperAdmin: user?.role === 'SuperAdmin',
      // LocationAdmin (Agency-exclusive) counts as a tenant admin for UI-routing purposes —
      // the backend already scopes what data they actually see/manage to their one location.
      isTenantAdmin: user?.role === 'TenantAdmin' || user?.role === 'LocationAdmin',
      isLocationAdmin: user?.role === 'LocationAdmin',
      isEmployee: !!user && user.role !== 'SuperAdmin' && user.role !== 'TenantAdmin' && user.role !== 'LocationAdmin',
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
