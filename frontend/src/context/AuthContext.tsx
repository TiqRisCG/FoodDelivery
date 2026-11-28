import { createContext, useContext, useState, type ReactNode } from 'react';
import { apiClient } from '../api/client';
import type { AuthResponse, LoginRequest, RegisterRequest } from '../types/api';

interface AuthContextType {
  token: string | null;
  role: string | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isOwner: boolean;
  isCustomer: boolean;
  isCourier: boolean;
  login: (data: LoginRequest) => Promise<void>;
  register: (data: RegisterRequest) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function extractRoleFromToken(token: string | null): string | null {
  if (!token) return null;
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    const payload = JSON.parse(jsonPayload);
    return (
      payload['http://schemas.microsoft.com/ws/2008/06/identity/claims/role'] ||
      payload['role'] ||
      null
    );
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => {
    const saved = localStorage.getItem('accessToken');
    return saved && saved.trim().length > 0 ? saved : null;
  });

  const role = extractRoleFromToken(token);

  const handleAuthSuccess = (res: AuthResponse) => {
    if (!res.accessToken || res.accessToken.trim().length === 0) {
      return;
    }
    localStorage.setItem('accessToken', res.accessToken);
    if (res.refreshToken) {
      localStorage.setItem('refreshToken', res.refreshToken);
    }
    setToken(res.accessToken);
  };

  const login = async (data: LoginRequest) => {
    const response = await apiClient.post<AuthResponse>('/Auth/login', data);
    handleAuthSuccess(response.data);
  };

  const register = async (data: RegisterRequest) => {
    await apiClient.post<AuthResponse>('/Auth/register', data);
    // Kayıt sonrası oturum açılmaz; yönetici onayı beklenir
  };

  const logout = () => {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    setToken(null);
  };

  return (
    <AuthContext.Provider
      value={{
        token,
        role,
        isAuthenticated: Boolean(token && role),
        isAdmin: role === 'Admin',
        isOwner: role === 'RestaurantOwner',
        isCustomer: role === 'Customer',
        isCourier: role === 'Courier',
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}