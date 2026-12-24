// lib/api/auth.ts
import api from './client';

export interface Employee {
  id: string;
  name: string;
  username: string;
  role: string;
  specialty: string | null;
  location?: string | null;
  tenantId?: string;
  tenantSlug?: string;
  tenantName?: string;
}

export interface LoginCredentials {
  username: string;
  password: string;
}

export interface TenantAdminLoginCredentials {
  tenantSlug: string;
  email: string;
  password: string;
}

export interface LoginResponse {
  success: boolean;
  token: string;
  employee: Employee;
  message?: string;
}

export interface TenantAdminLoginResponse {
  success: boolean;
  token: string;
  mustChangePassword?: boolean;
  /** Set when the admin has two-factor on: the code step (tenantAdminLoginTwoFactor) follows. */
  twoFactorRequired?: boolean;
  challengeToken?: string;
  /** Set after the code step when a recovery code was used, or how many are left. */
  usedRecoveryCode?: boolean;
  recoveryCodesLeft?: number | null;
  /** The code step's challenge expired: back to email and password. */
  expired?: boolean;
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    role: string;
    tenantId: string;
    tenantSlug: string;
    tenantName?: string;
    locationId?: string | null;
  } | null;
  message?: string;
}

export const authApi = {
  // Employee login (existing)
  login: async (credentials: LoginCredentials) => {
    try {
      const response = await api.post('/employee-auth/login', credentials);
      const responseData = response.data;

      if (responseData.token && responseData.employee) {
        return {
          success: true,
          token: responseData.token,
          employee: responseData.employee,
          message: responseData.message,
        };
      }

      return {
        success: false,
        // No hardcoded fallback text here on purpose: the caller (app/admin/login/page.tsx)
        // supplies its own localized (DE/EN) fallback when message is undefined. A fallback
        // string here would always win over that one and never respect the UI language.
        message: responseData.message,
        token: '',
        employee: null,
      };
    } catch (error: any) {
      return {
        success: false,
        message: error.response?.data?.message,
        token: '',
        employee: null,
      };
    }
  },

  // TenantAdmin login (new)
  tenantAdminLogin: async (credentials: TenantAdminLoginCredentials): Promise<TenantAdminLoginResponse> => {
    try {
      const response = await api.post('/auth/login', credentials);
      const data = response.data;

      if (data.twoFactorRequired && data.challengeToken) {
        return { success: false, twoFactorRequired: true, challengeToken: data.challengeToken, token: '', user: null };
      }

      if (data.token && data.user) {
        return {
          success: true,
          token: data.token,
          mustChangePassword: data.mustChangePassword ?? false,
          user: data.user,
          message: data.message,
        };
      }

      return {
        success: false,
        // See the employee-login branch above: no hardcoded fallback here, so the caller's own
        // localized (DE/EN) fallback text is the one that actually renders.
        message: data.message,
        token: '',
        user: null,
      };
    } catch (error: any) {
      return {
        success: false,
        message: error.response?.data?.message,
        token: '',
        user: null,
      };
    }
  },

  // Second login step for admins with two-factor on.
  tenantAdminLoginTwoFactor: async (challengeToken: string, code: string): Promise<TenantAdminLoginResponse> => {
    try {
      const { data } = await api.post('/auth/login/2fa', { challengeToken, code });
      return {
        success: true,
        token: data.token,
        mustChangePassword: data.mustChangePassword ?? false,
        user: data.user,
        usedRecoveryCode: data.usedRecoveryCode,
        recoveryCodesLeft: data.recoveryCodesLeft,
      };
    } catch (error: any) {
      return {
        success: false,
        message: error.response?.data?.message,
        expired: !!error.response?.data?.expired,
        token: '',
        user: null,
      };
    }
  },

  logout: async () => {
    try {
      await api.post('/employee-auth/logout');
    } catch (error) {
      // silent fail — logout errors don't affect user session
    }
  },

  getCurrentEmployee: async () => {
    try {
      const response = await api.get('/employee-auth/me');
      const { employee } = response.data;
      return { success: true, employee };
    } catch (error: any) {
      return {
        success: false,
        message: error.response?.data?.message || 'Fehler beim Abrufen des Benutzers',
        employee: null,
      };
    }
  },

  changePassword: async (currentPassword: string, newPassword: string) => {
    try {
      const response = await api.put('/employee-auth/change-password', {
        currentPassword,
        newPassword,
      });
      return { success: true, message: response.data.message };
    } catch (error: any) {
      return {
        success: false,
        message: error.response?.data?.message || 'Fehler bei der Passwortänderung',
      };
    }
  },
};

// ── Two-factor management (Einstellungen → Zwei-Faktor-Anmeldung) ──
export const twoFactorApi = {
  async status() {
    const { data } = await api.get('/auth/2fa');
    return data as { enabled: boolean; enabledAt: string | null; recoveryCodesLeft: number };
  },
  async setup() {
    const { data } = await api.post('/auth/2fa/setup', {});
    return data as { secret: string; otpauthUri: string };
  },
  async enable(code: string) {
    const { data } = await api.post('/auth/2fa/enable', { code });
    return data as { enabled: true; recoveryCodes: string[] };
  },
  async disable(password: string, code: string) {
    const { data } = await api.post('/auth/2fa/disable', { password, code });
    return data as { enabled: false };
  },
  async renewRecoveryCodes(code: string) {
    const { data } = await api.post('/auth/2fa/recovery-codes', { code });
    return data as { recoveryCodes: string[] };
  },
};
