'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import api from '@/lib/api';
import { formatNumber } from '@/lib/utils';
import { useSiteDetail, useSiteCost } from '@/hooks/useSites';
import { useWorkers } from '@/hooks/useWorkers';
import { SearchableSelect } from '@/components/SearchableSelect';
import type { SiteExpense } from '@/types';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';

// ─── 상수 ────────────────────────────────────────────────
const STATUS_LABEL: Record<string, string> = { PLANNING: '준비중', ACTIVE: '진행중', COMPLETED: '완료', PAUSED: '보류' };
const STATUS_COLOR: Record<string, string> = {
  PLANNING: 'bg-yellow-100 text-yellow-700',
  ACTIVE: 'bg-green-100 text-green-700',
  COMPLETED: 'bg-gray-100 text-gray-700',
  PAUSED: 'bg-red-100 text-red-600',
};

type Tab = 'workers' | 'materials' | 'cost';

const EMPTY_EXPENSE = { label: '', amount: '', expense_date: '', note: '' };

// ─── 컴포넌트 ─────────────────────────────────────────────
export default function SiteDetailPage() {
  const { id } = useParams<{ id: string }>();

  // UI 상태
  const [tab, setTab] = useState<Tab>('workers');
  const [showAssign, setShowAssign] = useState(false);
  const [assignForm, setAssignForm] = useState({ worker_id: '', daily_wage_override: '' });

  // 기타비용 UI 상태
  const [showExpenseForm, setShowExpenseForm] = useState(false);
  const [editingExpense, setEditingExpense] = useState<SiteExpense | null>(null);
  const [expenseForm, setExpenseForm] = useState(EMPTY_EXPENSE);

  // 데이터 (훅)
  const { site, isLoading, assign, removeWorker, changeStatus } = useSiteDetail(id);
  const { workers: allWorkers } = useWorkers();
  const { costSummary, costLoading, expenses, createExpense, updateExpense, deleteExpense } = useSiteCost(id);

  const { data: materials = [] } = useQuery({
    queryKey: ['materials', id],
    queryFn: () => api.get('/materials', { params: { site_id: id } }).then((r) => r.data),
    enabled: tab === 'materials',
  });

  // ─── 핸들러 ─────────────────────────────────────────────
  const handleAssign = () => {
    assign.mutate(assignForm, {
      onSuccess: () => {
        setShowAssign(false);
        setAssignForm({ worker_id: '', daily_wage_override: '' });
      },
    });
  };

  const closeExpenseForm = () => {
    setShowExpenseForm(false);
    setEditingExpense(null);
    setExpenseForm(EMPTY_EXPENSE);
  };

  const openEditExpense = (e: SiteExpense) => {
    setEditingExpense(e);
    setExpenseForm({ label: e.label, amount: e.amount, expense_date: e.expense_date.slice(0, 10), note: e.note ?? '' });
    setShowExpenseForm(true);
  };

  const handleExpenseSubmit = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (editingExpense) {
      updateExpense.mutate({ id: editingExpense.id, data: expenseForm }, { onSuccess: closeExpenseForm });
    } else {
      createExpense.mutate(expenseForm, { onSuccess: closeExpenseForm });
    }
  };

  // ─── 렌더 ──────────────────────────────────────────────
  if (isLoading) return <div className="p-6 text-gray-500 text-sm">로딩 중...</div>;
  if (!site) return <div className="p-6 text-gray-500 text-sm">현장을 찾을 수 없습니다.</div>;

  const assignedWorkers = site.site_workers?.filter((sw) => sw.is_active) ?? [];

  const totals = costSummary?.totals ?? { labor: 0, material: 0, other: 0 };
  const totalCost = totals.labor + totals.material + totals.other;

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
        {(['workers', 'materials', 'cost'] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium transition-colors border-b-2 -mb-px ${
              tab === t ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            {t === 'workers' ? '투입 작업자' : t === 'materials' ? '자재비' : '원가 분석'}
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
                  <SearchableSelect
                    options={allWorkers.map((w) => ({
                      value: w.id,
                      label: `${w.name}${w.trade_type ? ` (${w.trade_type})` : ''}`,
                    }))}
                    value={assignForm.worker_id}
                    onChange={(v) => setAssignForm({ ...assignForm, worker_id: v })}
                    placeholder="작업자 선택..."
                  />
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
                  onClick={handleAssign}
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

      {tab === 'cost' && (
        <div className="space-y-6">
          {/* 총계 카드 */}
          {costLoading ? (
            <div className="text-sm text-gray-500 py-4 text-center">로딩 중...</div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                {[
                  { label: '노무비', value: totals.labor, color: 'text-blue-600' },
                  { label: '자재비', value: totals.material, color: 'text-green-600' },
                  { label: '기타비용', value: totals.other, color: 'text-orange-500' },
                  { label: '총 원가', value: totalCost, color: 'text-gray-900' },
                ].map((c) => (
                  <div key={c.label} className="bg-white border border-gray-100 rounded-xl p-4">
                    <p className="text-xs text-gray-500 mb-1">{c.label}</p>
                    <p className={`text-lg font-bold ${c.color}`}>{formatNumber(Math.round(c.value))}원</p>
                  </div>
                ))}
              </div>

              {/* 차트 */}
              {(costSummary?.monthly?.length ?? 0) > 0 && (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  {/* 노무비 추이 */}
                  <div className="bg-white border border-gray-100 rounded-xl p-4">
                    <h3 className="text-sm font-semibold text-gray-700 mb-4">노무비 추이</h3>
                    <ResponsiveContainer width="100%" height={200}>
                      <LineChart data={costSummary!.monthly}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                        <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${Math.round(v / 10000)}만`} />
                        <Tooltip formatter={(v: number) => [`${formatNumber(Math.round(v))}원`, '노무비']} />
                        <Line type="monotone" dataKey="labor" stroke="#3b82f6" strokeWidth={2} dot={{ r: 3 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>

                  {/* 자재비 추이 */}
                  <div className="bg-white border border-gray-100 rounded-xl p-4">
                    <h3 className="text-sm font-semibold text-gray-700 mb-4">자재비 추이</h3>
                    <ResponsiveContainer width="100%" height={200}>
                      <LineChart data={costSummary!.monthly}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                        <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${Math.round(v / 10000)}만`} />
                        <Tooltip formatter={(v: number) => [`${formatNumber(Math.round(v))}원`, '자재비']} />
                        <Line type="monotone" dataKey="material" stroke="#22c55e" strokeWidth={2} dot={{ r: 3 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>

                  {/* 기간별 비용 통합 */}
                  <div className="bg-white border border-gray-100 rounded-xl p-4 lg:col-span-2">
                    <h3 className="text-sm font-semibold text-gray-700 mb-4">기간별 비용 구성</h3>
                    <ResponsiveContainer width="100%" height={220}>
                      <BarChart data={costSummary!.monthly}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                        <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${Math.round(v / 10000)}만`} />
                        <Tooltip formatter={(v: number, name: string) => [
                          `${formatNumber(Math.round(v))}원`,
                          name === 'labor' ? '노무비' : name === 'material' ? '자재비' : '기타',
                        ]} />
                        <Legend formatter={(v) => v === 'labor' ? '노무비' : v === 'material' ? '자재비' : '기타'} />
                        <Bar dataKey="labor" stackId="a" fill="#3b82f6" />
                        <Bar dataKey="material" stackId="a" fill="#22c55e" />
                        <Bar dataKey="other" stackId="a" fill="#f97316" radius={[3, 3, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
            </>
          )}

          {/* 기타비용 CRUD */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-gray-700">기타비용</h3>
              <button
                onClick={() => { setEditingExpense(null); setExpenseForm(EMPTY_EXPENSE); setShowExpenseForm(true); }}
                className="text-sm bg-blue-600 text-white px-3 py-1.5 rounded-lg hover:bg-blue-700"
              >
                + 추가
              </button>
            </div>

            {showExpenseForm && (
              <div className="bg-gray-50 rounded-xl p-4 mb-4">
                <form onSubmit={handleExpenseSubmit} className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">항목명 *</label>
                    <input
                      required
                      value={expenseForm.label}
                      onChange={(e) => setExpenseForm({ ...expenseForm, label: e.target.value })}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                      placeholder="장비 임차비, 안전 관리비 등"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">금액 *</label>
                    <input
                      required
                      type="number"
                      value={expenseForm.amount}
                      onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                      placeholder="500000"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">날짜 *</label>
                    <input
                      required
                      type="date"
                      value={expenseForm.expense_date}
                      onChange={(e) => setExpenseForm({ ...expenseForm, expense_date: e.target.value })}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">메모</label>
                    <input
                      value={expenseForm.note}
                      onChange={(e) => setExpenseForm({ ...expenseForm, note: e.target.value })}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                      placeholder="선택 입력"
                    />
                  </div>
                  <div className="col-span-2 flex gap-2 justify-end">
                    <button type="button" onClick={closeExpenseForm} className="px-3 py-1.5 text-sm text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50">
                      취소
                    </button>
                    <button
                      type="submit"
                      disabled={createExpense.isPending || updateExpense.isPending}
                      className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                    >
                      {(createExpense.isPending || updateExpense.isPending) ? '저장 중...' : (editingExpense ? '수정 저장' : '저장')}
                    </button>
                  </div>
                </form>
              </div>
            )}

            <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
              {expenses.length === 0 ? (
                <div className="py-8 text-center text-sm text-gray-500">등록된 기타비용이 없습니다.</div>
              ) : (
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 border-b border-gray-100">
                    <tr>
                      <th className="text-left px-4 py-3 font-semibold text-gray-800">날짜</th>
                      <th className="text-left px-4 py-3 font-semibold text-gray-800">항목</th>
                      <th className="text-right px-4 py-3 font-semibold text-gray-800">금액</th>
                      <th className="text-left px-4 py-3 font-semibold text-gray-800">메모</th>
                      <th className="px-4 py-3"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {expenses.map((e) => (
                      <tr key={e.id} className="hover:bg-gray-50">
                        <td className="px-4 py-3 text-gray-700">{e.expense_date.slice(0, 10)}</td>
                        <td className="px-4 py-3">{e.label}</td>
                        <td className="px-4 py-3 text-right font-medium">{formatNumber(Number(e.amount))}원</td>
                        <td className="px-4 py-3 text-gray-500">{e.note || '-'}</td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-3">
                            <button onClick={() => openEditExpense(e)} className="text-xs text-gray-500 hover:text-gray-800">수정</button>
                            <button onClick={() => deleteExpense.mutate(e.id)} className="text-xs text-red-400 hover:text-red-600">삭제</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
