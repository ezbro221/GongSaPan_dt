'use client';

/**
 * useSites — 현장(Site) 관련 데이터 훅
 *
 * useSites()
 *   - 현장 목록 조회 + 생성 / 수정 / 삭제 뮤테이션
 *   - 사용처: sites/page.tsx, dashboard/page.tsx
 *
 * useSiteDetail(id)
 *   - 현장 상세 조회 + 작업자 배정/해제 + 상태 변경 뮤테이션
 *   - 사용처: sites/[id]/page.tsx
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import type { Site, Worker, SiteExpense, CostSummary, SiteDayNote } from '@/types';

// ─── 타입 ────────────────────────────────────────────────
export type SiteFormState = {
  name: string;
  address: string;
  start_date: string;
  end_date: string;
  contract_amount: string;
  status: string;
};

export type SiteWithWorkers = Site & {
  site_workers?: {
    worker: Worker;
    daily_wage_override: string | null;
    is_active: boolean;
  }[];
};

// ─── useSites ────────────────────────────────────────────
export function useSites() {
  const qc = useQueryClient();

  const { data: sites = [], isLoading } = useQuery<Site[]>({
    queryKey: ['sites'],
    queryFn: () => api.get('/sites').then((r) => r.data),
  });

  const create = useMutation({
    mutationFn: (data: SiteFormState) => {
      const payload: Record<string, string> = { name: data.name };
      if (data.address) payload.address = data.address;
      if (data.start_date) payload.start_date = data.start_date;
      if (data.end_date) payload.end_date = data.end_date;
      if (data.contract_amount) payload.contract_amount = data.contract_amount;
      if (data.status) payload.status = data.status;
      return api.post('/sites', payload).then((r) => r.data);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['sites'] }),
  });

  const update = useMutation({
    mutationFn: ({ id, data }: { id: string; data: SiteFormState }) => {
      const payload: Record<string, string> = {};
      if (data.name) payload.name = data.name;
      if (data.address !== undefined) payload.address = data.address;
      if (data.start_date) payload.start_date = data.start_date;
      if (data.end_date) payload.end_date = data.end_date;
      if (data.contract_amount) payload.contract_amount = data.contract_amount;
      if (data.status) payload.status = data.status;
      return api.patch(`/sites/${id}`, payload).then((r) => r.data);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['sites'] }),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/sites/${id}`).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['sites'] }),
  });

  return { sites, isLoading, create, update, remove };
}

// ─── useSiteDetail ───────────────────────────────────────
export function useSiteDetail(id: string) {
  const qc = useQueryClient();

  const { data: site, isLoading } = useQuery<SiteWithWorkers>({
    queryKey: ['site', id],
    queryFn: () => api.get(`/sites/${id}`).then((r) => r.data),
  });

  const assign = useMutation({
    mutationFn: (data: { worker_id: string; daily_wage_override: string }) =>
      api.post(`/sites/${id}/workers`, {
        worker_id: data.worker_id,
        ...(data.daily_wage_override ? { daily_wage_override: data.daily_wage_override } : {}),
      }).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['site', id] }),
  });

  const removeWorker = useMutation({
    mutationFn: (workerId: string) =>
      api.delete(`/sites/${id}/workers/${workerId}`).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['site', id] }),
  });

  const changeStatus = useMutation({
    mutationFn: (status: string) =>
      api.patch(`/sites/${id}`, { status }).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['site', id] }),
  });

  return { site, isLoading, assign, removeWorker, changeStatus };
}

// ─── useSiteCost ─────────────────────────────────────────
export function useSiteCost(siteId: string) {
  const qc = useQueryClient();

  const { data: costSummary, isLoading: costLoading } = useQuery<CostSummary>({
    queryKey: ['site-cost', siteId],
    queryFn: () => api.get(`/sites/${siteId}/cost-summary`).then((r) => r.data),
  });

  const { data: expenses = [] } = useQuery<SiteExpense[]>({
    queryKey: ['site-expenses', siteId],
    queryFn: () => api.get(`/sites/${siteId}/expenses`).then((r) => r.data),
  });

  const createExpense = useMutation({
    mutationFn: (data: { label: string; amount: string; expense_date: string; note?: string }) =>
      api.post(`/sites/${siteId}/expenses`, data).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['site-expenses', siteId] });
      qc.invalidateQueries({ queryKey: ['site-cost', siteId] });
    },
  });

  const updateExpense = useMutation({
    mutationFn: ({ id, data }: { id: string; data: { label?: string; amount?: string; expense_date?: string; note?: string } }) =>
      api.patch(`/sites/${siteId}/expenses/${id}`, data).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['site-expenses', siteId] });
      qc.invalidateQueries({ queryKey: ['site-cost', siteId] });
    },
  });

  const deleteExpense = useMutation({
    mutationFn: (id: string) => api.delete(`/sites/${siteId}/expenses/${id}`).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['site-expenses', siteId] });
      qc.invalidateQueries({ queryKey: ['site-cost', siteId] });
    },
  });

  return { costSummary, costLoading, expenses, createExpense, updateExpense, deleteExpense };
}

// ─── useSiteNotes ─────────────────────────────────────────
export function useSiteNotes(siteId: string, year: number, month: number) {
  const qc = useQueryClient();

  const { data: notes = [], isLoading } = useQuery<SiteDayNote[]>({
    queryKey: ['site-notes', siteId, year, month],
    queryFn: () => api.get(`/sites/${siteId}/notes`, { params: { year, month } }).then((r) => r.data),
  });

  const upsertNote = useMutation({
    mutationFn: ({ date, content }: { date: string; content: string }) =>
      api.put(`/sites/${siteId}/notes/${date}`, { content }).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['site-notes', siteId] }),
  });

  const deleteNote = useMutation({
    mutationFn: (date: string) => api.delete(`/sites/${siteId}/notes/${date}`).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['site-notes', siteId] }),
  });

  return { notes, isLoading, upsertNote, deleteNote };
}
