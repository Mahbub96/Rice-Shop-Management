import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { LoginInput, MeDto, UserDto } from '@amin/shared';
import { apiFetch, ApiClientError, setCsrfToken } from '../api/client';

interface AuthContextValue {
  user: UserDto | null;
  isLoading: boolean;
  login: (input: LoginInput) => Promise<UserDto>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();

  const meQuery = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: async () => {
      try {
        const data = await apiFetch<MeDto>('/auth/me');
        setCsrfToken(data.csrfToken);
        return data;
      } catch (err) {
        if (err instanceof ApiClientError && err.status === 401) {
          setCsrfToken(null);
          return null;
        }
        throw err;
      }
    },
    retry: false,
    staleTime: 60_000,
  });

  useEffect(() => {
    if (meQuery.data?.csrfToken) {
      setCsrfToken(meQuery.data.csrfToken);
    }
  }, [meQuery.data]);

  async function login(input: LoginInput): Promise<UserDto> {
    const data = await apiFetch<MeDto>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    setCsrfToken(data.csrfToken);
    queryClient.setQueryData(['auth', 'me'], data);
    return data.user;
  }

  async function logout(): Promise<void> {
    try {
      await apiFetch<void>('/auth/logout', { method: 'POST' });
    } finally {
      setCsrfToken(null);
      queryClient.setQueryData(['auth', 'me'], null);
      queryClient.clear();
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user: meQuery.data?.user ?? null,
        isLoading: meQuery.isLoading,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
