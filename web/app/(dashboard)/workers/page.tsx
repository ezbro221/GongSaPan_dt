'use client';

import { useState } from 'react';
import Link from 'next/link';
import { formatNumber } from '@/lib/utils';
import { useWorkers, type WorkerFormState } from '@/hooks/useWorkers';
import type { Worker } from '@/types';
import ConfirmModal from '@/components/ConfirmModal';

// ─── 상수 ────────────────────────────────────────────────
const EMPTY_FORM: WorkerFormState = { name: '', phone: '', trade_type: '', worker_type: 'REGULAR', daily_wage: '', bank_name: '', bank_account: '' };

const FIELDS = [
  { key: 'name' as const, label: '이름 *', required: true, placeholder: '홍길동' },
  { key: 'phone' as const, label: '연락처', placeholder: '010-0000-0000' },
  { key: 'trade_type' as const, label: '직종', placeholder: '철근공, 목수 등' },
  { key: 'daily_wage' as const, label: '기본 일당 *', required: true, type: 'number', placeholder: '200000' },
  { key: 'bank_name' as const, label: '은행명', placeholder: '국민은행' },
  { key: 'bank_account' as const, label: '계좌번호', placeholder: '000-000-0000000' },
];

// ─── 컴포넌트 ─────────────────────────────────────────────
export default function WorkersPage() {
  // UI 상태
  const [showForm, setShowForm] = useState(false);
  const [editingWorker, setEditingWorker] = useState<Worker | null>(null);
  const [form, setForm] = useState<WorkerFormState>(EMPTY_FORM);
  const [deleteTarget, setDeleteTarget] = useState<Worker | null>(null);
  const [search, setSearch] = useState('');

  // 데이터 (훅)
  const { workers, isLoading, create, update, remove } = useWorkers();

  const filteredWorkers = search.trim()
    ? workers.filter((w) => {
        const q = search.trim().toLowerCase();
        return (
          w.name.toLowerCase().includes(q) ||
          (w.trade_type ?? '').toLowerCase().includes(q) ||
          (w.phone ?? '').includes(q)
        );
      })
    : workers;

  // ─── 핸들러 ─────────────────────────────────────────────
  const closeForm = () => {
    setShowForm(false);
    setEditingWorker(null);
    setForm(EMPTY_FORM);
  };

  const openEdit = (w: Worker) => {
    setEditingWorker(w);
    setShowForm(true);
    setForm({
      name: w.name,
      phone: w.phone ?? '',
      trade_type: w.trade_type ?? '',
      worker_type: w.worker_type ?? 'REGULAR',
      daily_wage: w.daily_wage,
      bank_name: w.bank_name ?? '',
      bank_account: w.bank_account ?? '',
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingWorker) {
      update.mutate({ id: editingWorker.id, data: form }, { onSuccess: closeForm });
    } else {
      create.mutate(form, { onSuccess: closeForm });
    }
  };

  const handleDelete = (w: Worker) => setDeleteTarget(w);

  return (
    <div className="p-6">
      <ConfirmModal
        isOpen={!!deleteTarget}
        title="작업자 삭제"
        message={`"${deleteTarget?.name}" 작업자를 삭제하시겠습니까?`}
        confirmLabel="삭제"
        onConfirm={() => { if (deleteTarget) remove.mutate(deleteTarget.id); setDeleteTarget(null); }}
        onCancel={() => setDeleteTarget(null)}
      />
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-bold text-gray-900">작업자 관리</h1>
        <button
          onClick={() => { setEditingWorker(null); setForm(EMPTY_FORM); setShowForm(true); }}
          className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700"
        >
          + 작업자 등록
        </button>
      </div>

      <div className="relative mb-4">
        <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35M17 11A6 6 0 1 1 5 11a6 6 0 0 1 12 0z" />
        </svg>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="이름, 직종, 연락처로 검색"
          className="w-full max-w-sm pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        {search && (
          <button onClick={() => setSearch('')} className="absolute left-[19.5rem] top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs">
            ✕
          </button>
        )}
      </div>

      {showForm && (
        <div className="bg-white border border-gray-100 rounded-xl p-5 mb-6">
          <h2 className="font-semibold text-gray-800 mb-4">{editingWorker ? '작업자 수정' : '새 작업자 등록'}</h2>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {FIELDS.map(({ key, label, required, type, placeholder }) => (
              <div key={key}>
                <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
                <input
                  type={type || 'text'}
                  required={required}
                  value={form[key]}
                  onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder={placeholder}
                />
              </div>
            ))}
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
                {(create.isPending || update.isPending) ? '저장 중...' : (editingWorker ? '수정 저장' : '저장')}
              </button>
            </div>
          </form>
        </div>
      )}

      {isLoading ? (
        <div className="text-sm text-gray-500 py-8 text-center">로딩 중...</div>
      ) : workers.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-100 p-12 text-center">
          <p className="text-gray-500 text-sm">등록된 작업자가 없습니다.</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-100 overflow-x-auto">
          {filteredWorkers.length === 0 ? (
            <div className="p-12 text-center">
              <p className="text-gray-500 text-sm">"{search}"에 해당하는 작업자가 없습니다.</p>
            </div>
          ) : (
          <table className="w-full text-sm min-w-[480px]">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-gray-800">이름</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-800">직종</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-800">연락처</th>
                <th className="text-right px-4 py-3 font-semibold text-gray-800">기본 일당</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filteredWorkers.map((w) => (
                <tr key={w.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <Link href={`/workers/${w.id}`} className="text-blue-600 hover:underline font-medium">
                      {w.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-gray-700">{w.trade_type || '-'}</td>
                  <td className="px-4 py-3 text-gray-700">{w.phone || '-'}</td>
                  <td className="px-4 py-3 text-right text-gray-900 font-medium">
                    {formatNumber(Number(w.daily_wage))}원
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-3">
                      <button onClick={() => openEdit(w)} className="text-xs text-gray-500 hover:text-gray-800">
                        수정
                      </button>
                      <button onClick={() => handleDelete(w)} className="text-xs text-red-400 hover:text-red-600">
                        삭제
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          )}
        </div>
      )}
    </div>
  );
}
