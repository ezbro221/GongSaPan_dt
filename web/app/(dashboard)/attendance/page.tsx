'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import type { Site, Worker, AttendanceCodeRule, AttendanceRecord } from '@/types';

type AttendanceRow = { worker_id: string; code: string };

export default function AttendancePage() {
  const qc = useQueryClient();
  const [selectedSite, setSelectedSite] = useState('');
  const [workDate, setWorkDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [rows, setRows] = useState<AttendanceRow[]>([]);
  const [viewDate, setViewDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [viewSite, setViewSite] = useState('');
  const [tab, setTab] = useState<'input' | 'view'>('input');

  const { data: sites = [] } = useQuery<Site[]>({
    queryKey: ['sites'],
    queryFn: () => api.get('/sites').then((r) => r.data),
  });

  const { data: codes = [] } = useQuery<AttendanceCodeRule[]>({
    queryKey: ['attendance-codes'],
    queryFn: () => api.get('/attendance/codes').then((r) => r.data),
  });

  const { data: siteWorkers = [] } = useQuery<{ worker: Worker }[]>({
    queryKey: ['site-workers', selectedSite],
    queryFn: () => api.get(`/sites/${selectedSite}`).then((r) =>
      (r.data.site_workers || []).filter((sw: { is_active: boolean }) => sw.is_active)
    ),
    enabled: !!selectedSite,
  });

  const { data: records = [] } = useQuery<AttendanceRecord[]>({
    queryKey: ['attendance-records', viewSite, viewDate],
    queryFn: () =>
      api.get('/attendance', {
        params: { site_id: viewSite || undefined, from: viewDate, to: viewDate },
      }).then((r) => r.data),
    enabled: tab === 'view',
  });

  const bulk = useMutation({
    mutationFn: (data: { site_id: string; work_date: string; records: AttendanceRow[] }) =>
      api.post('/attendance/bulk', data).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['attendance-records'] });
      setRows([]);
      alert('출근 기록이 저장되었습니다.');
    },
  });

  const handleLoadWorkers = () => {
    if (!selectedSite) return;
    setRows(siteWorkers.map((sw) => ({ worker_id: sw.worker.id, code: codes[0]?.code || 'D' })));
  };

  const updateRow = (index: number, field: keyof AttendanceRow, value: string) => {
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, [field]: value } : r)));
  };

  const removeRow = (index: number) => {
    setRows((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = () => {
    if (!selectedSite || rows.length === 0) return;
    bulk.mutate({ site_id: selectedSite, work_date: workDate, records: rows });
  };

  const workerMap = new Map(siteWorkers.map((sw) => [sw.worker.id, sw.worker]));

  return (
    <div className="p-6">
      <h1 className="text-xl font-bold text-gray-900 mb-6">출근 관리</h1>

      <div className="flex gap-1 border-b border-gray-200 mb-6">
        {(['input', 'view'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${
              tab === t ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            {t === 'input' ? '출근 입력' : '기록 조회'}
          </button>
        ))}
      </div>

      {tab === 'input' && (
        <div>
          <div className="bg-white rounded-xl border border-gray-100 p-5 mb-4">
            <div className="grid grid-cols-3 gap-4 mb-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">현장</label>
                <select
                  value={selectedSite}
                  onChange={(e) => { setSelectedSite(e.target.value); setRows([]); }}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                >
                  <option value="">현장 선택...</option>
                  {sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">날짜</label>
                <input
                  type="date"
                  value={workDate}
                  onChange={(e) => setWorkDate(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div className="flex items-end">
                <button
                  onClick={handleLoadWorkers}
                  disabled={!selectedSite}
                  className="w-full py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50"
                >
                  현장 작업자 불러오기
                </button>
              </div>
            </div>

            {rows.length > 0 && (
              <>
                <table className="w-full text-sm mb-4">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="text-left px-3 py-2 font-semibold text-gray-800">작업자</th>
                      <th className="text-left px-3 py-2 font-semibold text-gray-800">출근 코드</th>
                      <th className="px-3 py-2 w-10"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {rows.map((row, i) => {
                      const worker = workerMap.get(row.worker_id);
                      return (
                        <tr key={i}>
                          <td className="px-3 py-2">{worker?.name || row.worker_id}</td>
                          <td className="px-3 py-2">
                            <select
                              value={row.code}
                              onChange={(e) => updateRow(i, 'code', e.target.value)}
                              className="border border-gray-300 rounded px-2 py-1 text-sm"
                            >
                              {codes.map((c) => (
                                <option key={c.code} value={c.code}>
                                  {c.code} - {c.label} ({c.weight})
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-3 py-2 text-center">
                            <button onClick={() => removeRow(i)} className="text-red-400 hover:text-red-600 text-xs">✕</button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>

                <div className="flex justify-end">
                  <button
                    onClick={handleSubmit}
                    disabled={bulk.isPending}
                    className="px-5 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 disabled:opacity-50"
                  >
                    {bulk.isPending ? '저장 중...' : `${rows.length}명 출근 저장`}
                  </button>
                </div>
              </>
            )}

            {rows.length === 0 && selectedSite && (
              <p className="text-sm text-gray-500 text-center py-4">
                현장 작업자를 불러오거나 직접 추가하세요.
              </p>
            )}
          </div>
        </div>
      )}

      {tab === 'view' && (
        <div>
          <div className="bg-white rounded-xl border border-gray-100 p-5 mb-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">현장 (전체)</label>
                <select
                  value={viewSite}
                  onChange={(e) => setViewSite(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                >
                  <option value="">전체 현장</option>
                  {sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">날짜</label>
                <input
                  type="date"
                  value={viewDate}
                  onChange={(e) => setViewDate(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
            {records.length === 0 ? (
              <div className="py-8 text-center text-sm text-gray-500">출근 기록이 없습니다.</div>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-100">
                  <tr>
                    <th className="text-left px-4 py-3 font-semibold text-gray-800">날짜</th>
                    <th className="text-left px-4 py-3 font-semibold text-gray-800">작업자</th>
                    <th className="text-left px-4 py-3 font-semibold text-gray-800">현장</th>
                    <th className="text-left px-4 py-3 font-semibold text-gray-800">코드</th>
                    <th className="text-right px-4 py-3 font-semibold text-gray-800">가중치</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {records.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-3 text-gray-700">{r.work_date.slice(0, 10)}</td>
                      <td className="px-4 py-3">{r.worker?.name || '-'}</td>
                      <td className="px-4 py-3 text-gray-700">{r.site?.name || '-'}</td>
                      <td className="px-4 py-3">
                        <span className="bg-gray-100 px-2 py-0.5 rounded text-xs">{r.attendance_code}</span>
                      </td>
                      <td className="px-4 py-3 text-right font-medium">{r.weight}</td>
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
