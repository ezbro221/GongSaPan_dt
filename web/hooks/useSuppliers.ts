'use client';

/**
 * useSuppliers — 공급업체(Supplier) 관련 데이터 훅
 *
 * useSuppliers()
 *   - 공급업체 목록 조회 + 생성 / 수정 / 삭제 뮤테이션
 *   - 사용처: materials/page.tsx (공급업체 탭)
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import type { Supplier } from '@/types';

// ─── 타입 ────────────────────────────────────────────────
export type SupplierFormState = {
  name: string;
  contact_name: string;
  phone: string;
  business_number: string;
};

// ─── useSuppliers ────────────────────────────────────────
export function useSuppliers() {
  const qc = useQueryClient();

  const { data: suppliers = [] } = useQuery<Supplier[]>({
    queryKey: ['suppliers'],
    queryFn: () => api.get('/suppliers').then((r) => r.data),
  });

  const create = useMutation({
    mutationFn: (data: SupplierFormState) =>
      api.post('/suppliers', data).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['suppliers'] }),
  });

  const update = useMutation({
    mutationFn: ({ id, data }: { id: string; data: SupplierFormState }) =>
      api.patch(`/suppliers/${id}`, data).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['suppliers'] }),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/suppliers/${id}`).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['suppliers'] }),
  });

  return { suppliers, create, update, remove };
}
