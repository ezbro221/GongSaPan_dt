'use client';

/**
 * usePayroll — 급여(Payroll) 관련 데이터 훅
 *
 * usePayrollPeriods()
 *   - 급여 기간 목록 조회 + 생성 / 삭제 뮤테이션
 *   - 사용처: payroll/page.tsx
 *
 * usePayrollDetail(id)
 *   - 급여 기간 상세 조회 + 미리보기 조회
 *   - 급여 계산 실행 / 확정 / 항목별 일당 수정 뮤테이션
 *   - 사용처: payroll/[id]/page.tsx
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import type { PayrollPeriod } from '@/types';

// ─── 타입 ────────────────────────────────────────────────
export interface PayrollPreviewItem {
  worker_id: string;
  worker_name: string;
  trade_type: string | null;
  weight_sum: number;
  daily_wage: number;
  supply_amount: number;
  tax_rate: number;
  tax_amount: number;
  net_payment: number;
  weight_detail: Record<string, number>;
}

export interface PayrollItem extends PayrollPreviewItem {
  id: string;
  worker: { name: string; trade_type: string | null };
}

export interface PayrollPreview {
  period: { id: string; period_start: string; period_end: string };
  summary: { worker_count: number; total_supply: number; total_tax: number; total_net: number };
  items: PayrollPreviewItem[];
}

export interface PayrollPeriodDetail {
  id: string;
  period_start: string;
  period_end: string;
  status: string;
  total_supply: number | null;
  total_tax: number | null;
  total_net: number | null;
  payroll_items: PayrollItem[];
}

// ─── usePayrollPeriods ───────────────────────────────────
export function usePayrollPeriods() {
  const qc = useQueryClient();

  const { data: periods = [], isLoading } = useQuery<PayrollPeriod[]>({
    queryKey: ['payrolls'],
    queryFn: () => api.get('/payroll/periods').then((r) => r.data),
  });

  const create = useMutation({
    mutationFn: (data: { period_start: string; period_end: string }) =>
      api.post('/payroll/periods', data).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['payrolls'] }),
  });

  const remove = useMutation({
    mutationFn: (id: string) =>
      api.delete(`/payroll/periods/${id}`).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['payrolls'] }),
  });

  return { periods, isLoading, create, remove };
}

// ─── usePayrollDetail ────────────────────────────────────
export function usePayrollDetail(id: string) {
  const qc = useQueryClient();

  const { data: period, isLoading } = useQuery<PayrollPeriodDetail>({
    queryKey: ['payroll', id],
    queryFn: () => api.get(`/payroll/periods/${id}`).then((r) => r.data),
  });

  const { data: preview } = useQuery<PayrollPreview>({
    queryKey: ['payroll-preview', id],
    queryFn: () => api.post(`/payroll/periods/${id}/preview`).then((r) => r.data),
    enabled: period?.status === 'DRAFT',
  });

  const generate = useMutation({
    mutationFn: () =>
      api.post(`/payroll/periods/${id}/generate`).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['payroll', id] }),
  });

  const confirm = useMutation({
    mutationFn: () =>
      api.post(`/payroll/periods/${id}/confirm`).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['payroll', id] });
      qc.invalidateQueries({ queryKey: ['payrolls'] });
    },
  });

  const updateItem = useMutation({
    mutationFn: ({ itemId, dailyWage }: { itemId: string; dailyWage: string }) =>
      api.patch(`/payroll/periods/${id}/items/${itemId}`, { daily_wage: dailyWage }).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['payroll', id] }),
  });

  return { period, isLoading, preview, generate, confirm, updateItem };
}
