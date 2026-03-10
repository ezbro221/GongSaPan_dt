'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import api from '@/lib/api';
import { formatNumber } from '@/lib/utils';
import type { Site, Worker } from '@/types';

const STATUS_LABEL: Record<string, string> = { PLANNING: '준비중', ACTIVE: '진행중', COMPLETED: '완료', ON_HOLD: '보류' };
const STATUS_COLOR: Record<string, string> = {
  PLANNING: 'bg-yellow-100 text-yellow-700',
  ACTIVE: 'bg-green-100 text-green-700',
  COMPLETED: 'bg-gray-100 text-gray-700',
  ON_HOLD: 'bg-red-100 text-red-600',
};

type Tab = 'workers' | 'materials';

export default function SiteDetailPage() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>('workers');
  const [showAssign, setShowAssign] = useState(false);
  const [assignForm, setAssignForm] = useState({ worker_id: '', daily_wage_override: '' });

  const { data: site, isLoading } = useQuery<Site & { site_workers?: { worker: Worker; daily_wage_override: string | null; is_active: boolean }[] }>({
    queryKey: ['site', id],
    queryFn: () => api.get(`/sites/${id}`).then((r) => r.data),
  });

  const { data: allWorkers = [] } = useQuery<Worker[]>({
    queryKey: ['workers'],
    queryFn: () => api.get('/workers').then((r) => r.data),
    enabled: showAssign,
  });

  const { data: materials = [] } = useQuery({
    queryKey: ['materials', id],
    queryFn: () => api.get('/materials', { params: { site_id: id } }).then((r) => r.data),
    enabled: tab === 'materials',
  });

  const assign = useMutation({
    mutationFn: (data: typeof assignForm) =>
      api.post(`/sites/${id}/workers`, {
        worker_id: data.worker_id,
        ...(data.daily_wage_override ? { daily_wage_override: Number(data.daily_wage_override) } : {}),
      }).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['site', id] });
      setShowAssign(false);
      setAssignForm({ worker_id: '', daily_wage_override: '' });
    },
  });

  const removeWorker = useMutation({
    mutationFn: (workerId: string) => api.delete(`/sites/${id}/workers/${workerId}`).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['site', id] }),
  });

  const changeStatus = useMutation({
    mutationFn: (status: string) => api.patch(`/sites/${id}`, { status }).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['site', id] }),
  });

  if (isLoading) return <div className="p-6 text-gray-500 text-sm">로딩 중...</div>;
  if (!site) return <div className="p-6 text-gray-500 text-sm">현장을 찾을 수 없습니다.</div>;

  const assignedWorkers = site.site_workers?.filter((sw) => sw.is_active) ?? [];

  return (
    <div className="p-6">
      <div className="mb-1">
        <Link href="/sites" className="text-sm text-gray-500 hover:text-gray-700">← 현장 목록</Link>
      </div>
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-gray-900">{site.name}</h1>
          {site.address && <p className="text-sm text-gray-500 mt-0.5">{site.address}</p>}
        </div>
        <div className="flex items-center gap-2">
          <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${STATUS_COLOR[site.status]}`}>
            {STATUS_LABEL[site.status]}
          </span>
          <select
            value={site.status}
            onChange={(e) => changeStatus.mutate(e.target.value)}
            className="text-xs border border-gray-300 rounded-lg px-2 py-1"
          >
            {Object.entries(STATUS_LABEL).map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
        </div>
      </div>

      {/* 탭 */}
      <div className="flex gap-1 border-b border-gray-200 mb-6">
        {(['workers', 'materials'] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium transition-colors border-b-2 -mb-px ${
              tab === t ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            {t === 'workers' ? '투입 작업자' : '자재비'}
          </button>
        ))}
      </div>

      {tab === 'workers' && (
        <div>
          <div className="flex justify-between items-center mb-4">
            <span className="text-sm text-gray-700">투입 작업자 {assignedWorkers.length}명</span>
            <button
              onClick={() => setShowAssign(!showAssign)}
              className="text-sm bg-blue-600 text-white px-3 py-1.5 rounded-lg hover:bg-blue-700"
            >
              + 작업자 배정
            </button>
          </div>

          {showAssign && (
            <div className="bg-gray-50 rounded-xl p-4 mb-4">
              <div className="flex gap-3 items-end">
                <div className="flex-1">
                  <label className="block text-xs font-medium text-gray-700 mb-1">작업자</label>
                  <select
                    value={assignForm.worker_id}
                    onChange={(e) => setAssignForm({ ...assignForm, worker_id: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  >
                    <option value="">선택...</option>
                    {allWorkers.map((w) => (
                      <option key={w.id} value={w.id}>{w.name} ({w.trade_type || '-'})</option>
                    ))}
                  </select>
                </div>
                <div className="w-36">
                  <label className="block text-xs font-medium text-gray-700 mb-1">현장 일당 (선택)</label>
                  <input
                    type="number"
                    value={assignForm.daily_wage_override}
                    onChange={(e) => setAssignForm({ ...assignForm, daily_wage_override: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                    placeholder="기본 일당 사용"
                  />
                </div>
                <button
                  onClick={() => assign.mutate(assignForm)}
                  disabled={!assignForm.worker_id || assign.isPending}
                  className="px-3 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 disabled:opacity-50"
                >
                  배정
                </button>
              </div>
            </div>
          )}

          <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
            {assignedWorkers.length === 0 ? (
              <div className="py-8 text-center text-sm text-gray-500">배정된 작업자가 없습니다.</div>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-100">
                  <tr>
                    <th className="text-left px-4 py-3 font-semibold text-gray-800">이름</th>
                    <th className="text-left px-4 py-3 font-semibold text-gray-800">직종</th>
                    <th className="text-left px-4 py-3 font-semibold text-gray-800">기본 일당</th>
                    <th className="text-left px-4 py-3 font-semibold text-gray-800">현장 일당</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {assignedWorkers.map((sw) => (
                    <tr key={sw.worker.id}>
                      <td className="px-4 py-3">
                        <Link href={`/workers/${sw.worker.id}`} className="text-blue-600 hover:underline">
                          {sw.worker.name}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-gray-700">{sw.worker.trade_type || '-'}</td>
                      <td className="px-4 py-3 text-gray-700">{formatNumber(Number(sw.worker.daily_wage))}원</td>
                      <td className="px-4 py-3 text-gray-700">
                        {sw.daily_wage_override ? formatNumber(Number(sw.daily_wage_override)) + '원' : '-'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => removeWorker.mutate(sw.worker.id)}
                          className="text-xs text-red-500 hover:text-red-700"
                        >
                          해제
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {tab === 'materials' && (
        <div>
          <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
            {materials.length === 0 ? (
              <div className="py-8 text-center text-sm text-gray-500">자재비 기록이 없습니다.</div>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-100">
                  <tr>
                    <th className="text-left px-4 py-3 font-semibold text-gray-800">날짜</th>
                    <th className="text-left px-4 py-3 font-semibold text-gray-800">자재명</th>
                    <th className="text-left px-4 py-3 font-semibold text-gray-800">공급업체</th>
                    <th className="text-right px-4 py-3 font-semibold text-gray-800">공급가</th>
                    <th className="text-right px-4 py-3 font-semibold text-gray-800">합계</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {materials.map((m: { id: string; entry_date: string; material_name: string; supplier?: { name: string }; supply_amount: number; total_amount: number }) => (
                    <tr key={m.id}>
                      <td className="px-4 py-3 text-gray-700">{m.entry_date.slice(0, 10)}</td>
                      <td className="px-4 py-3">{m.material_name}</td>
                      <td className="px-4 py-3 text-gray-700">{m.supplier?.name || '-'}</td>
                      <td className="px-4 py-3 text-right">{formatNumber(Number(m.supply_amount))}원</td>
                      <td className="px-4 py-3 text-right font-medium">{formatNumber(Number(m.total_amount))}원</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
