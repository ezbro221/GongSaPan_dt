'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import api from '@/lib/api';
import { formatNumber } from '@/lib/utils';

interface SiteWorker {
  id: string;
  daily_wage_override: string | null;
  assigned_date: string;
  site: { id: string; name: string; status: string };
}

interface AttendanceRecord {
  id: string;
  work_date: string;
  attendance_code: string;
  weight: string;
  note: string | null;
  site: { id: string; name: string };
}

interface WorkerDetail {
  id: string;
  name: string;
  phone: string | null;
  trade_type: string | null;
  daily_wage: string;
  bank_name: string | null;
  bank_account: string | null;
  site_workers: SiteWorker[];
}

function getDefaultRange() {
  const now = new Date();
  const from = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
  const to = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().slice(0, 10);
  return { from, to };
}

export default function WorkerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({});
  const defaultRange = getDefaultRange();
  const [from, setFrom] = useState(defaultRange.from);
  const [to, setTo] = useState(defaultRange.to);
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null);
  const [editWeight, setEditWeight] = useState('');

  const { data: worker, isLoading } = useQuery<WorkerDetail>({
    queryKey: ['worker', id],
    queryFn: () => api.get(`/workers/${id}`).then((r) => r.data),
  });

  const { data: attendance = [] } = useQuery<AttendanceRecord[]>({
    queryKey: ['attendance', { worker_id: id, from, to }],
    queryFn: () =>
      api.get('/attendance', { params: { worker_id: id, from, to } }).then((r) => r.data),
    enabled: !!(from && to),
  });

  useEffect(() => {
    if (worker && !editing) {
      setForm({
        name: worker.name,
        phone: worker.phone || '',
        trade_type: worker.trade_type || '',
        daily_wage: String(worker.daily_wage),
        bank_name: worker.bank_name || '',
        bank_account: worker.bank_account || '',
      });
    }
  }, [worker, editing]);

  const update = useMutation({
    mutationFn: (data: Record<string, string>) =>
      api.patch(`/workers/${id}`, {
        ...data,
        daily_wage: data.daily_wage ? Number(data.daily_wage) : undefined,
      }).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['worker', id] });
      setEditing(false);
    },
  });

  const updateWeight = useMutation({
    mutationFn: ({ recordId, weight }: { recordId: string; weight: string }) =>
      api.patch(`/attendance/${recordId}`, { weight }).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['attendance', { worker_id: id, from, to }] });
      setEditingRecordId(null);
      setEditWeight('');
    },
  });

  if (isLoading) return <div className="p-6 text-gray-500 text-sm">로딩 중...</div>;
  if (!worker) return <div className="p-6 text-gray-500 text-sm">작업자를 찾을 수 없습니다.</div>;

  const fields = [
    { key: 'name', label: '이름' },
    { key: 'phone', label: '연락처' },
    { key: 'trade_type', label: '직종' },
    { key: 'daily_wage', label: '기본 일당', type: 'number' },
    { key: 'bank_name', label: '은행명' },
    { key: 'bank_account', label: '계좌번호' },
  ];

  const STATUS_LABEL: Record<string, string> = { PLANNING: '준비중', ACTIVE: '진행중', COMPLETED: '완료', PAUSED: '보류' };
  const STATUS_COLOR: Record<string, string> = {
    PLANNING: 'bg-yellow-100 text-yellow-700',
    ACTIVE: 'bg-green-100 text-green-700',
    COMPLETED: 'bg-gray-100 text-gray-600',
    PAUSED: 'bg-red-100 text-red-600',
  };

  const totalWeight = attendance.reduce((s, r) => s + Number(r.weight), 0);

  return (
    <div className="p-6 max-w-5xl">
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

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
        {/* 기본 정보 */}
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
              {[
                ['직종', worker.trade_type || '-'],
                ['연락처', worker.phone || '-'],
                ['기본 일당', formatNumber(Number(worker.daily_wage)) + '원'],
                ['은행명', worker.bank_name || '-'],
                ['계좌번호', worker.bank_account || '-'],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between">
                  <dt className="text-gray-500">{label}</dt>
                  <dd className="text-gray-900 font-medium">{value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>

        {/* 투입 현장 */}
        <div className="bg-white rounded-xl border border-gray-100 p-5">
          <h2 className="font-semibold text-gray-800 mb-4">투입 현장</h2>
          {!worker.site_workers || worker.site_workers.length === 0 ? (
            <p className="text-sm text-gray-500">투입된 현장이 없습니다.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {worker.site_workers.map(({ id: swId, site, daily_wage_override }) => (
                <li key={swId} className="flex items-center justify-between py-1.5 border-b border-gray-50 last:border-0">
                  <div className="flex items-center gap-2">
                    <Link href={`/sites/${site.id}`} className="font-medium text-blue-600 hover:underline">
                      {site.name}
                    </Link>
                    <span className={`text-xs px-1.5 py-0.5 rounded-full ${STATUS_COLOR[site.status]}`}>
                      {STATUS_LABEL[site.status]}
                    </span>
                  </div>
                  <span className="text-gray-500 text-xs">
                    {daily_wage_override ? formatNumber(Number(daily_wage_override)) + '원 (현장)' : '기본 일당'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* 출근 기록 */}
      <div className="bg-white rounded-xl border border-gray-100 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-semibold text-gray-800">출근 기록</h2>
            {attendance.length > 0 && (
              <p className="text-xs text-gray-500 mt-0.5">
                {attendance.length}건 / 가중치 합계 <strong>{totalWeight.toFixed(2)}</strong>
              </p>
            )}
          </div>
          <div className="flex items-center gap-2 text-sm">
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm"
            />
            <span className="text-gray-400">~</span>
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm"
            />
          </div>
        </div>

        {attendance.length === 0 ? (
          <div className="py-8 text-center text-sm text-gray-400">해당 기간에 출근 기록이 없습니다.</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                <th className="text-left px-4 py-2.5 font-semibold text-gray-700">날짜</th>
                <th className="text-left px-4 py-2.5 font-semibold text-gray-700">현장</th>
                <th className="text-center px-4 py-2.5 font-semibold text-gray-700">출근코드</th>
                <th className="text-center px-4 py-2.5 font-semibold text-gray-700">가중치</th>
                <th className="text-left px-4 py-2.5 font-semibold text-gray-700">비고</th>
                <th className="px-4 py-2.5"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {attendance.map((rec) => (
                <tr key={rec.id} className="hover:bg-gray-50">
                  <td className="px-4 py-2.5 text-gray-700">{rec.work_date.slice(0, 10)}</td>
                  <td className="px-4 py-2.5">
                    <Link href={`/sites/${rec.site.id}`} className="text-blue-600 hover:underline">
                      {rec.site.name}
                    </Link>
                  </td>
                  <td className="px-4 py-2.5 text-center">
                    <span className="px-2 py-0.5 bg-gray-100 rounded text-xs font-mono">{rec.attendance_code}</span>
                  </td>
                  <td className="px-4 py-2.5 text-center">
                    {editingRecordId === rec.id ? (
                      <div className="flex items-center justify-center gap-1">
                        <input
                          type="number"
                          step="0.1"
                          value={editWeight}
                          onChange={(e) => setEditWeight(e.target.value)}
                          className="w-20 border border-blue-400 rounded px-2 py-0.5 text-sm text-center focus:outline-none"
                          autoFocus
                        />
                        <button
                          onClick={() => updateWeight.mutate({ recordId: rec.id, weight: editWeight })}
                          disabled={!editWeight || updateWeight.isPending}
                          className="text-xs text-blue-600 hover:text-blue-800 disabled:opacity-50"
                        >
                          저장
                        </button>
                        <button
                          onClick={() => { setEditingRecordId(null); setEditWeight(''); }}
                          className="text-xs text-gray-400 hover:text-gray-600"
                        >
                          취소
                        </button>
                      </div>
                    ) : (
                      <span className="font-medium">{Number(rec.weight).toFixed(2)}</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-gray-500 text-xs">{rec.note || '-'}</td>
                  <td className="px-4 py-2.5 text-right">
                    {editingRecordId !== rec.id && (
                      <button
                        onClick={() => {
                          setEditingRecordId(rec.id);
                          setEditWeight(String(rec.weight));
                        }}
                        className="text-xs text-gray-400 hover:text-gray-700"
                      >
                        수정
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
