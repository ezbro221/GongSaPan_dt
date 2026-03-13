'use client';

import { useState } from 'react';
import Link from 'next/link';
import { formatNumber } from '@/lib/utils';
import { usePayrollPeriods } from '@/hooks/usePayroll';
import type { PayrollPeriod } from '@/types';
import ConfirmModal from '@/components/ConfirmModal';

// ─── 상수 ────────────────────────────────────────────────
const STATUS_LABEL: Record<string, string> = { DRAFT: '임시', CALCULATED: '계산완료', CONFIRMED: '확정' };
const STATUS_COLOR: Record<string, string> = {
  DRAFT: 'bg-gray-100 text-gray-700',
  CALCULATED: 'bg-blue-100 text-blue-700',
  CONFIRMED: 'bg-green-100 text-green-700',
};

// ─── 컴포넌트 ─────────────────────────────────────────────
export default function PayrollPage() {
  // UI 상태
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ period_start: '', period_end: '' });
  const [deleteTarget, setDeleteTarget] = useState<PayrollPeriod | null>(null);

  // 데이터 (훅)
  const { periods, isLoading, create, remove } = usePayrollPeriods();

  // ─── 핸들러 ─────────────────────────────────────────────
  const handleDelete = (p: PayrollPeriod) => setDeleteTarget(p);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    create.mutate(form, {
      onSuccess: () => {
        setShowForm(false);
        setForm({ period_start: '', period_end: '' });
      },
    });
  };

  const deleteRange = deleteTarget ? `${deleteTarget.period_start.slice(0, 10)} ~ ${deleteTarget.period_end.slice(0, 10)}` : '';
  const deleteMsg = deleteTarget?.status === 'CONFIRMED'
    ? `[확정된 급여] ${deleteRange}\n\n확정 이력과 급여 데이터가 모두 삭제됩니다.\n정말 삭제하시겠습니까?`
    : `${deleteRange} 급여 기간을 삭제하시겠습니까?`;

  return (
    <div className="p-6">
      <ConfirmModal
        isOpen={!!deleteTarget}
        title="급여 기간 삭제"
        message={deleteMsg}
        confirmLabel="삭제"
        variant={deleteTarget?.status === 'CONFIRMED' ? 'warning' : 'danger'}
        onConfirm={() => { if (deleteTarget) remove.mutate(deleteTarget.id); setDeleteTarget(null); }}
        onCancel={() => setDeleteTarget(null)}
      />
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold text-gray-900">급여 관리</h1>
        <button
          onClick={() => setShowForm(!showForm)}
          className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700"
        >
          + 급여 기간 생성
        </button>
      </div>

      {showForm && (
        <div className="bg-white border border-gray-100 rounded-xl p-5 mb-6">
          <h2 className="font-semibold text-gray-800 mb-4">급여 기간 생성</h2>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">시작일</label>
              <input
                type="date"
                required
                value={form.period_start}
                onChange={(e) => setForm({ ...form, period_start: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">종료일</label>
              <input
                type="date"
                required
                value={form.period_end}
                onChange={(e) => setForm({ ...form, period_end: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div className="flex gap-2 justify-end">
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
                className="px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                {create.isPending ? '생성 중...' : '생성'}
              </button>
            </div>
          </form>
        </div>
      )}

      {isLoading ? (
        <div className="text-sm text-gray-500 py-8 text-center">로딩 중...</div>
      ) : periods.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-100 p-12 text-center">
          <p className="text-gray-500 text-sm">급여 기간이 없습니다.</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-100 overflow-x-auto">
          <table className="w-full text-sm min-w-[580px]">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-gray-800 whitespace-nowrap">기간</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-800 whitespace-nowrap">상태</th>
                <th className="text-right px-4 py-3 font-semibold text-gray-800 whitespace-nowrap">공급가합계</th>
                <th className="text-right px-4 py-3 font-semibold text-gray-800 whitespace-nowrap">세금합계</th>
                <th className="text-right px-4 py-3 font-semibold text-gray-800 whitespace-nowrap">실지급합계</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {periods.map((p) => (
                <tr key={p.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium whitespace-nowrap">
                    {p.period_start.slice(0, 10)} ~ {p.period_end.slice(0, 10)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap ${STATUS_COLOR[p.status]}`}>
                        {STATUS_LABEL[p.status]}
                      </span>
                      {p.status === 'CALCULATED' && (p.confirmed_count ?? 0) > 0 && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-amber-100 text-amber-700 whitespace-nowrap">
                          재오픈
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right text-gray-700 whitespace-nowrap">
                    {p.total_supply ? formatNumber(Number(p.total_supply)) + '원' : '-'}
                  </td>
                  <td className="px-4 py-3 text-right text-gray-700 whitespace-nowrap">
                    {p.total_tax ? formatNumber(Number(p.total_tax)) + '원' : '-'}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold whitespace-nowrap">
                    {p.total_net ? formatNumber(Number(p.total_net)) + '원' : '-'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-3">
                      <Link href={`/payroll/${p.id}`} className="text-blue-600 text-xs hover:underline">
                        상세 →
                      </Link>
                      <button
                        onClick={() => handleDelete(p)}
                        disabled={remove.isPending}
                        className="text-xs text-red-400 hover:text-red-600 disabled:opacity-50"
                      >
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
