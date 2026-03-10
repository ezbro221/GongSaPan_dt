'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import api from '@/lib/api';
import { formatNumber } from '@/lib/utils';
import type { Worker } from '@/types';

type WorkerDetail = Worker & {
  sites?: { site: { id: string; name: string }; daily_wage_override: string | null }[];
};

export default function WorkerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({});

  const { data: worker, isLoading } = useQuery<WorkerDetail>({
    queryKey: ['worker', id],
    queryFn: () => api.get(`/workers/${id}`).then((r) => r.data),
  });

  useEffect(() => {
    if (worker && !editing) {
      setForm({
        name: worker.name,
        phone: worker.phone || '',
        trade_type: worker.trade_type || '',
        daily_wage: String(worker.daily_wage),
        id_number: worker.id_number || '',
        bank_name: worker.bank_name || '',
        bank_account: worker.bank_account || '',
      });
    }
  }, [worker, editing]);

  const update = useMutation({
    mutationFn: (data: Record<string, string>) =>
      api.patch(`/workers/${id}`, { ...data, daily_wage: data.daily_wage ? Number(data.daily_wage) : undefined }).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['worker', id] });
      setEditing(false);
    },
  });

  if (isLoading) return <div className="p-6 text-gray-400 text-sm">로딩 중...</div>;
  if (!worker) return <div className="p-6 text-gray-400 text-sm">작업자를 찾을 수 없습니다.</div>;

  const fields = [
    { key: 'name', label: '이름' },
    { key: 'phone', label: '연락처' },
    { key: 'trade_type', label: '직종' },
    { key: 'daily_wage', label: '기본 일당', type: 'number' },
    { key: 'id_number', label: '주민등록번호' },
    { key: 'bank_name', label: '은행명' },
    { key: 'bank_account', label: '계좌번호' },
  ];

  const displayValues: Record<string, string> = {
    직종: worker.trade_type || '-',
    연락처: worker.phone || '-',
    '기본 일당': formatNumber(Number(worker.daily_wage)) + '원',
    주민등록번호: worker.id_number || '-',
    은행명: worker.bank_name || '-',
    계좌번호: worker.bank_account || '-',
  };

  return (
    <div className="p-6">
      <div className="mb-1">
        <Link href="/workers" className="text-sm text-gray-500 hover:text-gray-700">← 작업자 목록</Link>
      </div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold text-gray-900">{worker.name}</h1>
        <button
          onClick={() => setEditing(!editing)}
          className="text-sm px-3 py-1.5 border border-gray-300 rounded-lg hover:bg-gray-50"
        >
          {editing ? '취소' : '수정'}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-gray-100 p-5">
          <h2 className="font-semibold text-gray-800 mb-4">기본 정보</h2>
          {editing ? (
            <div className="space-y-3">
              {fields.map(({ key, label, type }) => (
                <div key={key}>
                  <label className="block text-xs text-gray-500 mb-1">{label}</label>
                  <input
                    type={type || 'text'}
                    value={form[key] || ''}
                    onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
              ))}
              <button
                onClick={() => update.mutate(form)}
                disabled={update.isPending}
                className="w-full py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                {update.isPending ? '저장 중...' : '저장'}
              </button>
            </div>
          ) : (
            <dl className="space-y-3 text-sm">
              {Object.entries(displayValues).map(([label, value]) => (
                <div key={label} className="flex justify-between">
                  <dt className="text-gray-500">{label}</dt>
                  <dd className="text-gray-900 font-medium">{value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>

        <div className="bg-white rounded-xl border border-gray-100 p-5">
          <h2 className="font-semibold text-gray-800 mb-4">투입 현장</h2>
          {!worker.sites || worker.sites.length === 0 ? (
            <p className="text-sm text-gray-400">투입된 현장이 없습니다.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {worker.sites.map(({ site, daily_wage_override }) => (
                <li key={site.id} className="flex items-center justify-between">
                  <Link href={`/sites/${site.id}`} className="text-blue-600 hover:underline">
                    {site.name}
                  </Link>
                  <span className="text-gray-500 text-xs">
                    {daily_wage_override ? formatNumber(Number(daily_wage_override)) + '원 (현장)' : '기본 일당'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
