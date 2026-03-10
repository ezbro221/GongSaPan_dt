'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import { formatNumber } from '@/lib/utils';
import type { Site, Supplier, MaterialEntry } from '@/types';

export default function MaterialsPage() {
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [filterSite, setFilterSite] = useState('');
  const [form, setForm] = useState({
    site_id: '', supplier_id: '', material_name: '', unit: '',
    quantity: '', unit_price: '', entry_date: new Date().toISOString().slice(0, 10), note: '',
  });

  const { data: sites = [] } = useQuery<Site[]>({
    queryKey: ['sites'],
    queryFn: () => api.get('/sites').then((r) => r.data),
  });

  const { data: suppliers = [] } = useQuery<Supplier[]>({
    queryKey: ['suppliers'],
    queryFn: () => api.get('/suppliers').then((r) => r.data),
  });

  const { data: materials = [], isLoading } = useQuery<MaterialEntry[]>({
    queryKey: ['materials', filterSite],
    queryFn: () =>
      api.get('/materials', { params: filterSite ? { site_id: filterSite } : undefined }).then((r) => r.data),
  });

  const create = useMutation({
    mutationFn: (data: typeof form) =>
      api.post('/materials', {
        ...data,
        quantity: Number(data.quantity),
        unit_price: Number(data.unit_price),
      }).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['materials'] });
      setShowForm(false);
      setForm({
        site_id: '', supplier_id: '', material_name: '', unit: '',
        quantity: '', unit_price: '', entry_date: new Date().toISOString().slice(0, 10), note: '',
      });
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/materials/${id}`).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['materials'] }),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    create.mutate(form);
  };

  const totalSupply = materials.reduce((s, m) => s + Number(m.supply_amount), 0);
  const totalAmount = materials.reduce((s, m) => s + Number(m.total_amount), 0);

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold text-gray-900">자재비 관리</h1>
        <button
          onClick={() => setShowForm(!showForm)}
          className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700"
        >
          + 자재비 등록
        </button>
      </div>

      {showForm && (
        <div className="bg-white border border-gray-100 rounded-xl p-5 mb-6">
          <h2 className="font-semibold text-gray-800 mb-4">자재비 등록</h2>
          <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">현장 *</label>
              <select
                required
                value={form.site_id}
                onChange={(e) => setForm({ ...form, site_id: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              >
                <option value="">선택...</option>
                {sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">공급업체</label>
              <select
                value={form.supplier_id}
                onChange={(e) => setForm({ ...form, supplier_id: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              >
                <option value="">선택...</option>
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">자재명 *</label>
              <input
                required
                value={form.material_name}
                onChange={(e) => setForm({ ...form, material_name: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                placeholder="시멘트, 철근 등"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">단위</label>
              <input
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                placeholder="포, kg, m3 등"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">수량 *</label>
              <input
                required
                type="number"
                step="0.01"
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">단가 *</label>
              <input
                required
                type="number"
                value={form.unit_price}
                onChange={(e) => setForm({ ...form, unit_price: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">날짜 *</label>
              <input
                required
                type="date"
                value={form.entry_date}
                onChange={(e) => setForm({ ...form, entry_date: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">비고</label>
              <input
                value={form.note}
                onChange={(e) => setForm({ ...form, note: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div className="col-span-2 flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                취소
              </button>
              <button
                type="submit"
                disabled={create.isPending}
                className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                {create.isPending ? '저장 중...' : '저장'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 필터 + 합계 */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <label className="text-sm text-gray-700">현장 필터:</label>
          <select
            value={filterSite}
            onChange={(e) => setFilterSite(e.target.value)}
            className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm"
          >
            <option value="">전체</option>
            {sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        {materials.length > 0 && (
          <div className="text-sm text-gray-700">
            공급가 <strong>{formatNumber(totalSupply)}원</strong> / 합계 <strong>{formatNumber(totalAmount)}원</strong>
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="text-sm text-gray-500 py-8 text-center">로딩 중...</div>
      ) : materials.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-100 p-12 text-center">
          <p className="text-gray-500 text-sm">자재비 기록이 없습니다.</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-gray-800">날짜</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-800">현장</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-800">자재명</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-800">공급업체</th>
                <th className="text-right px-4 py-3 font-semibold text-gray-800">수량</th>
                <th className="text-right px-4 py-3 font-semibold text-gray-800">단가</th>
                <th className="text-right px-4 py-3 font-semibold text-gray-800">공급가</th>
                <th className="text-right px-4 py-3 font-semibold text-gray-800">부가세</th>
                <th className="text-right px-4 py-3 font-semibold text-gray-800">합계</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {materials.map((m) => (
                <tr key={m.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 text-gray-700">{m.entry_date.slice(0, 10)}</td>
                  <td className="px-4 py-3 text-gray-700">{m.site?.name || '-'}</td>
                  <td className="px-4 py-3 font-medium">{m.material_name}</td>
                  <td className="px-4 py-3 text-gray-700">{m.supplier?.name || '-'}</td>
                  <td className="px-4 py-3 text-right text-gray-700">{Number(m.quantity).toFixed(2)} {m.unit}</td>
                  <td className="px-4 py-3 text-right text-gray-700">{formatNumber(Number(m.unit_price))}원</td>
                  <td className="px-4 py-3 text-right">{formatNumber(Number(m.supply_amount))}원</td>
                  <td className="px-4 py-3 text-right text-gray-500">{formatNumber(Number(m.tax_amount))}원</td>
                  <td className="px-4 py-3 text-right font-semibold">{formatNumber(Number(m.total_amount))}원</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => remove.mutate(m.id)}
                      className="text-xs text-red-400 hover:text-red-600"
                    >
                      삭제
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
