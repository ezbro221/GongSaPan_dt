'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { formatNumber, SITE_STATUS_LABEL, SITE_STATUS_COLOR } from '@/lib/utils';
import { downloadWorkerAttendanceXLSX } from '@/lib/xlsx-export';
import { useWorkerDetail } from '@/hooks/useWorkers';

// ─── 유틸 ────────────────────────────────────────────────
function getDefaultRange() {
  const now = new Date();
  const from = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
  const to = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().slice(0, 10);
  return { from, to };
}

// ─── 컴포넌트 ─────────────────────────────────────────────
export default function WorkerDetailPage() {
  const { id } = useParams<{ id: string }>();

  // UI 상태
  const defaultRange = getDefaultRange();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({});
  const [from, setFrom] = useState(defaultRange.from);
  const [to, setTo] = useState(defaultRange.to);
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null);
  const [editWeight, setEditWeight] = useState('');

  // 데이터 (훅)
  const { worker, isLoading, attendance, update, updateWeight } = useWorkerDetail(id, from, to);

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

  // ─── 핸들러 ─────────────────────────────────────────────
  const handleUpdateWeight = (recordId: string, weight: string) => {
    updateWeight.mutate({ recordId, weight }, {
      onSuccess: () => {
        setEditingRecordId(null);
        setEditWeight('');
      },
    });
  };

  // ─── 렌더 ──────────────────────────────────────────────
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

  // STATUS_LABEL / STATUS_COLOR → SITE_STATUS_LABEL / SITE_STATUS_COLOR (@/lib/utils)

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

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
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
                onClick={() => update.mutate(form, { onSuccess: () => setEditing(false) })}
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
        <div className="md:col-span-2 bg-white rounded-xl border border-gray-100 p-5">
          <h2 className="font-semibold text-gray-800 mb-4">투입 현장</h2>
          {worker.site_workers.length === 0 && worker.attendance_sites.length === 0 ? (
            <p className="text-sm text-gray-500">투입된 현장이 없습니다.</p>
          ) : (
            <div className="overflow-x-auto">
              <ul className="space-y-2 text-sm min-w-[380px]">
                {worker.site_workers.map(({ id: swId, site, daily_wage_override }) => (
                  <li key={swId} className="flex items-center justify-between py-1.5 border-b border-gray-50 last:border-0">
                    <div className="flex items-center gap-2">
                      <Link href={`/sites/${site.id}`} className="font-medium text-blue-600 hover:underline whitespace-nowrap">
                        {site.name}
                      </Link>
                      <span className={`text-xs px-1.5 py-0.5 rounded-full whitespace-nowrap ${SITE_STATUS_COLOR[site.status]}`}>
                        {SITE_STATUS_LABEL[site.status]}
                      </span>
                    </div>
                    <span className="text-gray-500 text-xs whitespace-nowrap ml-4">
                      {daily_wage_override ? formatNumber(Number(daily_wage_override)) + '원 (현장)' : '기본 일당'}
                    </span>
                  </li>
                ))}
                {worker.attendance_sites.map((site) => (
                  <li key={site.id} className="flex items-center justify-between py-1.5 border-b border-gray-50 last:border-0">
                    <div className="flex items-center gap-2">
                      <Link href={`/sites/${site.id}`} className="font-medium text-blue-600 hover:underline whitespace-nowrap">
                        {site.name}
                      </Link>
                      <span className={`text-xs px-1.5 py-0.5 rounded-full whitespace-nowrap ${SITE_STATUS_COLOR[site.status]}`}>
                        {SITE_STATUS_LABEL[site.status]}
                      </span>
                      <span className="text-xs text-gray-400 whitespace-nowrap">출근 기록</span>
                    </div>
                    <span className="text-gray-400 text-xs whitespace-nowrap ml-4">기본 일당</span>
                  </li>
                ))}
              </ul>
            </div>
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
                {attendance.length}건 / 공수 합계 <strong>{totalWeight.toFixed(2)}</strong>
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <div className="flex items-center gap-2">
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
            {attendance.length > 0 && (
              <button
                onClick={() =>
                  downloadWorkerAttendanceXLSX(
                    `출근기록_${worker?.name}_${from}_${to}.xlsx`,
                    worker?.name ?? '',
                    `${from} ~ ${to}`,
                    attendance.map((rec) => ({
                      date: rec.work_date.slice(0, 10),
                      site: rec.site.name,
                      code: rec.attendance_code,
                      weight: Number(rec.weight),
                      note: rec.note || '',
                    })),
                  )
                }
                className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 whitespace-nowrap"
              >
                엑셀 내보내기
              </button>
            )}
          </div>
        </div>

        {attendance.length === 0 ? (
          <div className="py-8 text-center text-sm text-gray-400">해당 기간에 출근 기록이 없습니다.</div>
        ) : (
          <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                <th className="text-left px-4 py-2.5 font-semibold text-gray-700">날짜</th>
                <th className="text-left px-4 py-2.5 font-semibold text-gray-700">현장</th>
                <th className="text-center px-4 py-2.5 font-semibold text-gray-700 hidden sm:table-cell">출근코드</th>
                <th className="text-center px-4 py-2.5 font-semibold text-gray-700">공수</th>
                <th className="text-left px-4 py-2.5 font-semibold text-gray-700 hidden sm:table-cell">비고</th>
                <th className="px-4 py-2.5"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {attendance.map((rec) => (
                <tr key={rec.id} className="hover:bg-gray-50">
                  <td className="px-4 py-2.5 text-gray-700 whitespace-nowrap">{rec.work_date.slice(0, 10)}</td>
                  <td className="px-4 py-2.5 max-w-[120px] sm:max-w-none">
                    <Link href={`/sites/${rec.site.id}`} className="text-blue-600 hover:underline line-clamp-2 sm:line-clamp-none">
                      {rec.site.name}
                    </Link>
                  </td>
                  <td className="px-4 py-2.5 text-center hidden sm:table-cell">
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
                          onClick={() => handleUpdateWeight(rec.id, editWeight)}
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
                  <td className="px-4 py-2.5 text-gray-500 text-xs hidden sm:table-cell">{rec.note || '-'}</td>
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
          </div>
        )}
      </div>
    </div>
  );
}
