'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import Cookies from 'js-cookie';
import api from '@/lib/api';
import type { AuthResponse, User } from '@/types';

export function useAuth() {
  const router = useRouter();
  const qc = useQueryClient();

  const { data: user, isLoading } = useQuery<User>({
    queryKey: ['me'],
    queryFn: () => api.get('/auth/me').then((r) => r.data),
    enabled: !!Cookies.get('token'),
    retry: false,
  });

  const login = useMutation({
    mutationFn: ({ email, password, rememberMe: _r }: { email: string; password: string; rememberMe?: boolean }) =>
      api.post<AuthResponse>('/auth/login', { email, password }).then((r) => r.data),
    onSuccess: (data, variables) => {
      const expires = variables.rememberMe ? 30 : 1;
      Cookies.set('token', data.access_token, { expires });
      qc.setQueryData(['me'], data.user);
      router.push('/dashboard');
    },
  });

  const register = useMutation({
    mutationFn: (data: { company_name: string; name: string; email: string; password: string }) =>
      api.post<AuthResponse>('/auth/register', data).then((r) => r.data),
    onSuccess: (data) => {
      Cookies.set('token', data.access_token, { expires: 7 });
      qc.setQueryData(['me'], data.user);
      router.push('/dashboard');
    },
  });

  const updateProfile = useMutation({
    mutationFn: (data: { name?: string; current_password?: string; password?: string }) =>
      api.patch<User>('/auth/me', data).then((r) => r.data),
    onSuccess: (data) => {
      qc.setQueryData(['me'], data);
    },
  });

  const logout = () => {
    Cookies.remove('token');
    qc.clear();
    router.push('/login');
  };

  return { user, isLoading, login, register, updateProfile, logout };
}
