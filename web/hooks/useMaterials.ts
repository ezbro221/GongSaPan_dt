'use client';

/**
 * useMaterials — 자재비(MaterialEntry) 관련 데이터 훅
 *
 * useMaterials(siteId)
 *   - 현장 필터 기반 자재비 목록 조회 + 생성 / 삭제 뮤테이션
 *   - 사용처: materials/page.tsx
 *
 * useAllMaterials(from, to)
 *   - 날짜 범위 기반 전체 자재비 조회 (자재명 자동완성 + 공급업체별 비용 집계용)
 *   - 사용처: materials/page.tsx
 *
 * useSupplierMaterials(supplierId, from, to)
 *   - 공급업체별 자재비 조회 (현장별 명세서)
 *   - 사용처: materials/suppliers/[id]/page.tsx
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import type { MaterialEntry } from '@/types';

// ─── 타입 ────────────────────────────────────────────────
export type MaterialFormState = {
  site_id: string;
  supplier_id: string;
  material_name: string;
  unit: string;
  quantity: string;
  unit_price: string;
  entry_date: string;
  note: string;
};

export type MaterialUpdatePayload = {
  id: string;
  data: {
    quantity?: string;
    unit_price?: string;
    note?: string;
  };
};

export type SupplierCostEntry = {
  id: string;
  name: string;
  supply: number;
  total: number;
  count: number;
};

// ─── useMaterials ────────────────────────────────────────
export function useMaterials(siteId: string) {
  const qc = useQueryClient();

  const { data: materials = [], isLoading } = useQuery<MaterialEntry[]>({
    queryKey: ['materials', siteId],
    queryFn: () =>
      api.get('/materials', {
        params: siteId ? { site_id: siteId } : undefined,
      }).then((r) => r.data),
  });

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ['materials'] });
    qc.invalidateQueries({ queryKey: ['materials-all'] });
    qc.invalidateQueries({ queryKey: ['materials-supplier'] });
  };

  const create = useMutation({
    mutationFn: (data: MaterialFormState) =>
      api.post('/materials', {
        ...data,
        quantity: data.quantity,
        unit_price: data.unit_price,
      }).then((r) => r.data),
    onSuccess: invalidateAll,
  });

  const update = useMutation({
    mutationFn: ({ id, data }: MaterialUpdatePayload) =>
      api.patch(`/materials/${id}`, data).then((r) => r.data),
    onSuccess: invalidateAll,
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/materials/${id}`).then((r) => r.data),
    onSuccess: invalidateAll,
  });

  return { materials, isLoading, create, update, remove };
}

// ─── useAllMaterials ─────────────────────────────────────
// 날짜 범위 기반 전체 조회 — 자재명 자동완성 & 공급업체별 비용 집계에 사용
export function useAllMaterials(from: string, to: string) {
  const { data: allMaterials = [] } = useQuery<MaterialEntry[]>({
    queryKey: ['materials-all', from, to],
    queryFn: () =>
      api.get('/materials', {
        params: (from || to) ? { from: from || undefined, to: to || undefined } : undefined,
      }).then((r) => r.data),
  });

  // 자재명 자동완성 목록 (중복 제거 + 정렬)
  const materialNames = Array.from(
    new Set(allMaterials.map((m) => m.material_name))
  ).sort();

  // 공급업체별 비용 집계
  const supplierCosts = allMaterials.reduce<Record<string, SupplierCostEntry>>(
    (acc, m) => {
      const key = m.supplier?.id || '__none__';
      const name = m.supplier?.name || '(미지정)';
      if (!acc[key]) acc[key] = { id: m.supplier?.id || '', name, supply: 0, total: 0, count: 0 };
      acc[key].supply += Number(m.supply_amount);
      acc[key].total += Number(m.total_amount);
      acc[key].count += 1;
      return acc;
    },
    {}
  );
  const supplierCostList = Object.values(supplierCosts).sort((a, b) => b.total - a.total);

  return { allMaterials, materialNames, supplierCostList };
}

// ─── useSupplierMaterials ────────────────────────────────
// 공급업체 상세 페이지용 — 현장별 자재 내역 조회
export function useSupplierMaterials(supplierId: string, from: string, to: string) {
  const { data: materials = [], isLoading } = useQuery<MaterialEntry[]>({
    queryKey: ['materials-supplier', supplierId, from, to],
    queryFn: () =>
      api.get('/materials', {
        params: {
          supplier_id: supplierId,
          ...(from && { from }),
          ...(to && { to }),
        },
      }).then((r) => r.data),
  });

  return { materials, isLoading };
}
