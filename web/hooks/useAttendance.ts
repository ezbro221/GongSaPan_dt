'use client';

/**
 * useAttendance — 출근(Attendance) 관련 데이터 훅
 *
 * useAttendanceCodes()
 *   - 출근 코드 목록 조회 + 생성 / 수정 뮤테이션
 *   - 사용처: attendance/page.tsx
 *
 * useAttendanceRecords(siteId, date)
 *   - 출근 기록 조회 (현장 + 날짜 기준)
 *   - 사용처: attendance/page.tsx (기록 조회 탭)
 *
 * useBulkAttendance()
 *   - 출근 일괄 저장 뮤테이션
 *   - 사용처: attendance/page.tsx (출근 입력 탭)
 *
 * useSiteWorkers(siteId)
 *   - 현장에 배정된 작업자 목록 조회
 *   - 사용처: attendance/page.tsx (출근 입력 탭)
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import type { Site, Worker, AttendanceCodeRule, AttendanceRecord } from '@/types';

// ─── 타입 ────────────────────────────────────────────────
export type CodeForm = { code: string; label: string; weight: string };

export type BulkAttendancePayload = {
  site_id: string;
  work_date: string;
  records: { worker_id: string; attendance_code: string }[];
};

// ─── useAttendanceCodes ──────────────────────────────────
export function useAttendanceCodes() {
  const qc = useQueryClient();

  const { data: codes = [] } = useQuery<AttendanceCodeRule[]>({
    queryKey: ['attendance-codes'],
    queryFn: () => api.get('/attendance-rules').then((r) => r.data),
  });

  const createCode = useMutation({
    mutationFn: (data: CodeForm) =>
      api.post('/attendance-rules', data).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['attendance-codes'] }),
  });

  const updateCode = useMutation({
    mutationFn: ({ id, data }: { id: string; data: { label: string; weight: string } }) =>
      api.patch(`/attendance-rules/${id}`, data).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['attendance-codes'] }),
  });

  return { codes, createCode, updateCode };
}

// ─── useAttendanceRecords ────────────────────────────────
export function useAttendanceRecords(siteId: string, date: string, enabled: boolean) {
  const qc = useQueryClient();

  const { data: records = [] } = useQuery<AttendanceRecord[]>({
    queryKey: ['attendance-records', siteId, date],
    queryFn: () =>
      api.get('/attendance', {
        params: { site_id: siteId || undefined, from: date, to: date },
      }).then((r) => r.data),
    enabled,
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/attendance/${id}`).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['attendance-records'] }),
  });

  return { records, remove };
}

// ─── useBulkAttendance ───────────────────────────────────
export function useBulkAttendance() {
  const qc = useQueryClient();

  const bulk = useMutation({
    mutationFn: (data: BulkAttendancePayload) =>
      api.post('/attendance/bulk', data).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['attendance-records'] }),
  });

  return { bulk };
}

// ─── useSiteWorkers ──────────────────────────────────────
export function useSiteWorkers(siteId: string) {
  const { data: siteWorkers = [] } = useQuery<{ worker: Worker }[]>({
    queryKey: ['site-workers', siteId],
    queryFn: () => api.get(`/sites/${siteId}/workers`).then((r) => r.data),
    enabled: !!siteId,
  });

  return { siteWorkers };
}

// ─── useSiteRecentWorkers ────────────────────────────────
export type RecentWorker = Pick<Worker, 'id' | 'name' | 'trade_type' | 'daily_wage'>;

export function useSiteRecentWorkers(siteId: string) {
  const { data: recentWorkers = [] } = useQuery<RecentWorker[]>({
    queryKey: ['site-recent-workers', siteId],
    queryFn: () =>
      api.get('/attendance/site-recent-workers', { params: { site_id: siteId } }).then((r) => r.data),
    enabled: !!siteId,
  });

  return { recentWorkers };
}

