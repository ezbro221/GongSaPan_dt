'use client';

import { useState } from 'react';
import Link from 'next/link';
import { formatNumber } from '@/lib/utils';
import { useSites, type SiteFormState } from '@/hooks/useSites';
import type { Site } from '@/types';
import ConfirmModal from '@/components/ConfirmModal';

// ─── 상수 ────────────────────────────────────────────────
const STATUS_LABEL: Record<string, string> = { PLANNING: '준비중', ACTIVE: '진행중', COMPLETED: '완료', PAUSED: '보류' };
const STATUS_COLOR: Record<string, string> = {
  PLANNING: 'bg-yellow-100 text-yellow-700',
  ACTIVE: 'bg-green-100 text-green-700',
  COMPLETED: 'bg-gray-100 text-gray-700',
  PAUSED: 'bg-red-100 text-red-600',
};
const ALL_STATUSES = ['PLANNING', 'ACTIVE', 'PAUSED', 'COMPLETED'] as const;
const EMPTY_FORM: SiteFormState = { name: '', address: '', start_date: '', end_date: '', contract_amount: '', status: 'PLANNING' };

// ─── 컴포넌트 ─────────────────────────────────────────────
export default function SitesPage() {
  // UI 상태
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<SiteFormState>(EMPTY_FORM);
  const [editingSite, setEditingSite] = useState<Site | null>(null);
  const [searchName, setSearchName] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Site | null>(null);

  // 데이터 (훅)
  const { sites, isLoading, create, update, remove } = useSites();

  // ─── 핸들러 ─────────────────────────────────────────────
  const openEdit = (site: Site) => {
    setEditingSite(site);
    setShowForm(true);
    setForm({
      name: site.name,
      address: site.address ?? '',
      start_date: site.start_date?.slice(0, 10) ?? '',
      end_date: site.end_date?.slice(0, 10) ?? '',
      contract_amount: site.contract_amount ?? '',
      status: site.status,
    });
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingSite(null);
    setForm(EMPTY_FORM);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingSite) {
      update.mutate({ id: editingSite.id, data: form }, { onSuccess: closeForm });
    } else {
      create.mutate(form, { onSuccess: closeForm });
    }
  };

  const handleDelete = (site: Site) => setDeleteTarget(site);

  const filteredSites = sites.filter((s) =>
    s.name.toLowerCase().includes(searchName.toLowerCase()),
  );

  // ─── 렌더 ──────────────────────────────────────────────
  return (
    <div className="p-6">
      <ConfirmModal
        isOpen={!!deleteTarget}
        title="현장 삭제"
        message={`"${deleteTarget?.name}" 현장을 삭제하시겠습니까?`}
        confirmLabel="삭제"
        onConfirm={() => { if (deleteTarget) remove.mutate(deleteTarget.id); setDeleteTarget(null); }}
        onCancel={() => setDeleteTarget(null)}
      />
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <h1 className="text-xl font-bold text-gray-900">현장 관리</h1>
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={searchName}
            onChange={(e) => setSearchName(e.target.value)}
            placeholder="현장명 검색..."
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 w-full sm:w-48"
          />
          <button
            onClick={() => { setEditingSite(null); setForm(EMPTY_FORM); setShowForm(true); }}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors"
          >
            + 현장 추가
          </button>
        </div>
      </div>

      {showForm && (
        <div className="bg-white border border-gray-100 rounded-xl p-5 mb-6">
          <h2 className="font-semibold text-gray-800 mb-4">{editingSite ? '현장 수정' : '새 현장 등록'}</h2>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">현장명 *</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="○○ 아파트 신축공사"
              />
            </div>
            <div className="col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">주소</label>
              <input
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="서울시 강남구..."
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">착공일</label>
              <input
                type="date"
                value={form.start_date}
                onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">준공일</label>
              <input
                type="date"
                value={form.end_date}
                onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">계약금 (원)</label>
              <input
                type="number"
                value={form.contract_amount}
                onChange={(e) => setForm({ ...form, contract_amount: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="100000000"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">상태</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {ALL_STATUSES.map((s) => (
                  <option key={s} value={s}>{STATUS_LABEL[s]}</option>
                ))}
              </select>
            </div>
            <div className="col-span-2 flex gap-2 justify-end">
              <button
                type="button"
                onClick={closeForm}
                className="px-4 py-2 text-sm text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                취소
              </button>
              <button
                type="submit"
                disabled={create.isPending || update.isPending}
                className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                {(create.isPending || update.isPending) ? '저장 중...' : (editingSite ? '수정 저장' : '저장')}
              </button>
            </div>
          </form>
        </div>
      )}

      {isLoading ? (
        <div className="text-sm text-gray-500 py-8 text-center">로딩 중...</div>
      ) : filteredSites.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-100 p-12 text-center">
          <p className="text-gray-500 text-sm">{searchName ? '검색 결과가 없습니다.' : '등록된 현장이 없습니다.'}</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-100 overflow-x-auto">
          <table className="w-full text-sm min-w-[640px]">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-gray-800 whitespace-nowrap">현장명</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-800 whitespace-nowrap">주소</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-800 whitespace-nowrap">착공일</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-800 whitespace-nowrap">준공일</th>
                <th className="text-right px-4 py-3 font-semibold text-gray-800 whitespace-nowrap">계약금</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-800 whitespace-nowrap">상태</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filteredSites.map((site) => (
                <tr key={site.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3">
                    <Link href={`/sites/${site.id}`} className="text-blue-600 hover:underline font-medium">
                      {site.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-gray-700">{site.address || '-'}</td>
                  <td className="px-4 py-3 text-gray-700 whitespace-nowrap">{site.start_date?.slice(0, 10) || '-'}</td>
                  <td className="px-4 py-3 text-gray-700 whitespace-nowrap">{site.end_date?.slice(0, 10) || '-'}</td>
                  <td className="px-4 py-3 text-right text-gray-700 whitespace-nowrap">
                    {site.contract_amount ? `${formatNumber(Number(site.contract_amount))}원` : '-'}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap ${STATUS_COLOR[site.status]}`}>
                      {STATUS_LABEL[site.status] || site.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-3">
                      <button onClick={() => openEdit(site)} className="text-xs text-gray-500 hover:text-gray-800">
                        수정
                      </button>
                      <button onClick={() => handleDelete(site)} className="text-xs text-red-400 hover:text-red-600">
                        삭제
                      </button>
                    </div>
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
