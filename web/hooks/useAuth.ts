'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import Cookies from 'js-cookie';
import api from '@/lib/api';
import type { AuthResponse, User, EmployeeUser } from '@/types';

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
      if (!data.access_token || !data.user) return;
      const expires = variables.rememberMe ? 30 : 1;
      Cookies.set('token', data.access_token, { expires });
      qc.setQueryData(['me'], data.user);
      router.push('/dashboard');
    },
  });

  const register = useMutation({
    mutationFn: (data: { role: string; company_name?: string; invite_code?: string; name: string; email: string; password: string }) =>
      api.post<AuthResponse>('/auth/register', data).then((r) => r.data),
    onSuccess: (data) => {
      if (data.pending) return; // 직원 가입 대기 - 페이지에서 처리
      if (!data.access_token || !data.user) return;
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

  // 대표 전용: 직원 목록
  const employees = useQuery<EmployeeUser[]>({
    queryKey: ['employees'],
    queryFn: () => api.get('/auth/employees').then((r) => r.data),
    enabled: user?.role === 'OWNER',
  });

  // 대표 전용: 승인 대기 직원
  const pendingEmployees = useQuery<EmployeeUser[]>({
    queryKey: ['pending-employees'],
    queryFn: () => api.get('/auth/pending').then((r) => r.data),
    enabled: user?.role === 'OWNER',
  });

  const approveEmployee = useMutation({
    mutationFn: (id: string) => api.patch(`/auth/employees/${id}/approve`).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['employees'] });
      qc.invalidateQueries({ queryKey: ['pending-employees'] });
    },
  });

  const rejectEmployee = useMutation({
    mutationFn: (id: string) => api.patch(`/auth/employees/${id}/reject`).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['employees'] });
      qc.invalidateQueries({ queryKey: ['pending-employees'] });
    },
  });

  const removeEmployee = useMutation({
    mutationFn: (id: string) => api.patch(`/auth/employees/${id}/remove`).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['employees'] });
    },
  });

  const reapply = useMutation({
    mutationFn: (data: { email: string; password: string; invite_code: string }) =>
      api.post<AuthResponse>('/auth/reapply', data).then((r) => r.data),
  });

  return {
    user,
    isLoading,
    login,
    register,
    reapply,
    updateProfile,
    logout,
    employees,
    pendingEmployees,
    approveEmployee,
    rejectEmployee,
    removeEmployee,
  };
}
