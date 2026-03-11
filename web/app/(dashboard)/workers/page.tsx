'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import api from '@/lib/api';
import { formatNumber } from '@/lib/utils';
import type { Worker } from '@/types';

type FormState = {
  name: string; phone: string; trade_type: string; daily_wage: string;
  bank_name: string; bank_account: string;
};
const EMPTY_FORM: FormState = { name: '', phone: '', trade_type: '', daily_wage: '', bank_name: '', bank_account: '' };

const FIELDS = [
  { key: 'name' as const, label: '이름 *', required: true, placeholder: '홍길동' },
  { key: 'phone' as const, label: '연락처', placeholder: '010-0000-0000' },
  { key: 'trade_type' as const, label: '직종', placeholder: '철근공, 목수 등' },
  { key: 'daily_wage' as const, label: '기본 일당 *', required: true, type: 'number', placeholder: '200000' },
  { key: 'bank_name' as const, label: '은행명', placeholder: '국민은행' },
  { key: 'bank_account' as const, label: '계좌번호', placeholder: '000-000-0000000' },
];

export default function WorkersPage() {
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [editingWorker, setEditingWorker] = useState<Worker | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);

  const { data: workers = [], isLoading } = useQuery<Worker[]>({
    queryKey: ['workers'],
    queryFn: () => api.get('/workers').then((r) => r.data),
  });

  // daily_wage는 문자열로 전송 (IsNumberString 검증 통과)
  const create = useMutation({
    mutationFn: (data: FormState) => api.post('/workers', data).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['workers'] });
      setShowForm(false);
      setForm(EMPTY_FORM);
    },
  });

  const update = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<FormState> }) =>
      api.patch(`/workers/${id}`, data).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['workers'] });
      setEditingWorker(null);
      setShowForm(false);
      setForm(EMPTY_FORM);
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/workers/${id}`).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['workers'] }),
  });

  const openEdit = (w: Worker) => {
    setEditingWorker(w);
    setShowForm(true);
    setForm({
      name: w.name,
      phone: w.phone ?? '',
      trade_type: w.trade_type ?? '',
      daily_wage: w.daily_wage,
      bank_name: w.bank_name ?? '',
      bank_account: w.bank_account ?? '',
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingWorker) {
      update.mutate({ id: editingWorker.id, data: form });
    } else {
      create.mutate(form);
    }
  };

  const handleDelete = (w: Worker) => {
    if (window.confirm(`"${w.name}" 작업자를 삭제하시겠습니까?`)) {
      remove.mutate(w.id);
    }
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingWorker(null);
    setForm(EMPTY_FORM);
  };

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold text-gray-900">작업자 관리</h1>
        <button
          onClick={() => { setEditingWorker(null); setForm(EMPTY_FORM); setShowForm(true); }}
          className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700"
        >
          + 작업자 등록
        </button>
      </div>

      {showForm && (
        <div className="bg-white border border-gray-100 rounded-xl p-5 mb-6">
          <h2 className="font-semibold text-gray-800 mb-4">{editingWorker ? '작업자 수정' : '새 작업자 등록'}</h2>
          <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-4">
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
        <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
          <table className="w-full text-sm">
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
              {workers.map((w) => (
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
        </div>
      )}
    </div>
  );
}
