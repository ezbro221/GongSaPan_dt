'use client';

/**
 * useWorkers — 작업자(Worker) 관련 데이터 훅
 *
 * useWorkers()
 *   - 작업자 목록 조회 + 생성 / 수정 / 삭제 뮤테이션
 *   - 사용처: workers/page.tsx, attendance/page.tsx (목록만)
 *
 * useWorkerDetail(id, from, to)
 *   - 작업자 상세 조회 + 수정 뮤테이션
 *   - 출근 기록 조회 (날짜 범위 기준)
 *   - 출근 가중치 수정 뮤테이션
 *   - 사용처: workers/[id]/page.tsx
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import type { Worker } from '@/types';

// ─── 타입 ────────────────────────────────────────────────
export type WorkerFormState = {
  name: string;
  phone: string;
  trade_type: string;
  worker_type: string;
  daily_wage: string;
  bank_name: string;
  bank_account: string;
};

export interface WorkerAttendanceRecord {
  id: string;
  work_date: string;
  attendance_code: string;
  weight: string;
  note: string | null;
  site: { id: string; name: string };
}

export interface WorkerDetail {
  id: string;
  name: string;
  phone: string | null;
  trade_type: string | null;
  daily_wage: string;
  bank_name: string | null;
  bank_account: string | null;
  site_workers: {
    id: string;
    daily_wage_override: string | null;
    assigned_date: string;
    site: { id: string; name: string; status: string };
  }[];
  attendance_sites: { id: string; name: string; status: string }[];
}

// ─── useWorkers ──────────────────────────────────────────
export function useWorkers() {
  const qc = useQueryClient();

  const { data: workers = [], isLoading } = useQuery<Worker[]>({
    queryKey: ['workers'],
    queryFn: () => api.get('/workers').then((r) => r.data),
  });

  // daily_wage는 문자열로 전송 (IsNumberString 검증 통과)
  const create = useMutation({
    mutationFn: (data: WorkerFormState) =>
      api.post('/workers', data).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['workers'] }),
  });

  const update = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<WorkerFormState> }) =>
      api.patch(`/workers/${id}`, data).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['workers'] }),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/workers/${id}`).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['workers'] }),
  });

  return { workers, isLoading, create, update, remove };
}

// ─── useWorkerDetail ─────────────────────────────────────
export function useWorkerDetail(id: string, from: string, to: string) {
  const qc = useQueryClient();

  const { data: worker, isLoading } = useQuery<WorkerDetail>({
    queryKey: ['worker', id],
    queryFn: () => api.get(`/workers/${id}`).then((r) => r.data),
  });

  const { data: attendance = [] } = useQuery<WorkerAttendanceRecord[]>({
    queryKey: ['attendance', { worker_id: id, from, to }],
    queryFn: () =>
      api.get('/attendance', { params: { worker_id: id, from, to } }).then((r) => r.data),
    enabled: !!(from && to),
  });

  const update = useMutation({
    mutationFn: (data: Record<string, string>) =>
      api.patch(`/workers/${id}`, {
        ...data,
        daily_wage: data.daily_wage ? Number(data.daily_wage) : undefined,
      }).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['worker', id] }),
  });

  const updateWeight = useMutation({
    mutationFn: ({ recordId, weight }: { recordId: string; weight: string }) =>
      api.patch(`/attendance/${recordId}`, { weight }).then((r) => r.data),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ['attendance', { worker_id: id, from, to }] }),
  });

  return { worker, isLoading, attendance, update, updateWeight };
}
