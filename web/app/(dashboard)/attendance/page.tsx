'use client';

import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import type { Site, Worker, AttendanceCodeRule, AttendanceRecord } from '@/types';
import { SearchableSelect } from '@/components/SearchableSelect';

type CodeForm = { code: string; label: string; weight: string };

type AttendanceRow = {
  worker_id: string;
  name: string;
  attendance_code: string;
  confirmed: boolean;
};

export default function AttendancePage() {
  const qc = useQueryClient();
  const [selectedSite, setSelectedSite] = useState('');
  const [workDate, setWorkDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [rows, setRows] = useState<AttendanceRow[]>([]);
  const [addingWorker, setAddingWorker] = useState(false);
  const [addWorkerId, setAddWorkerId] = useState('');
  const [addCode, setAddCode] = useState('');

  const [viewDate, setViewDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [viewSite, setViewSite] = useState('');
  const [tab, setTab] = useState<'input' | 'view' | 'codes'>('input');

  const [codeForm, setCodeForm] = useState<CodeForm>({ code: '', label: '', weight: '' });
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [editCodeForm, setEditCodeForm] = useState({ label: '', weight: '' });

  const { data: sites = [] } = useQuery<Site[]>({
    queryKey: ['sites'],
    queryFn: () => api.get('/sites').then((r) => r.data),
  });

  const { data: codes = [] } = useQuery<AttendanceCodeRule[]>({
    queryKey: ['attendance-codes'],
    queryFn: () => api.get('/attendance-rules').then((r) => r.data),
  });

  const { data: siteWorkers = [] } = useQuery<{ worker: Worker }[]>({
    queryKey: ['site-workers', selectedSite],
    queryFn: () => api.get(`/sites/${selectedSite}/workers`).then((r) => r.data),
    enabled: !!selectedSite,
  });

  const { data: allWorkers = [] } = useQuery<Worker[]>({
    queryKey: ['workers'],
    queryFn: () => api.get('/workers').then((r) => r.data),
  });

  const { data: records = [] } = useQuery<AttendanceRecord[]>({
    queryKey: ['attendance-records', viewSite, viewDate],
    queryFn: () =>
      api.get('/attendance', {
        params: { site_id: viewSite || undefined, from: viewDate, to: viewDate },
      }).then((r) => r.data),
    enabled: tab === 'view',
  });

  // Auto-load assigned workers when site changes
  useEffect(() => {
    if (!selectedSite) { setRows([]); return; }
    // Will be populated when siteWorkers loads
  }, [selectedSite]);

  useEffect(() => {
    if (!selectedSite || siteWorkers.length === 0) return;
    const defaultCode = codes[0]?.code || '';
    const assignedIds = new Set(rows.filter((r) => r.name !== '').map((r) => r.worker_id));
    const newRows = siteWorkers
      .filter((sw) => !assignedIds.has(sw.worker.id))
      .map((sw) => ({
        worker_id: sw.worker.id,
        name: sw.worker.name,
        attendance_code: defaultCode,
        confirmed: false,
      }));
    if (newRows.length > 0) {
      setRows((prev) => [...prev, ...newRows]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [siteWorkers]);

  const createCode = useMutation({
    mutationFn: (data: CodeForm) => api.post('/attendance-rules', data).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['attendance-codes'] });
      setCodeForm({ code: '', label: '', weight: '' });
    },
  });

  const updateCode = useMutation({
    mutationFn: ({ id, data }: { id: string; data: { label: string; weight: string } }) =>
      api.patch(`/attendance-rules/${id}`, data).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['attendance-codes'] });
      setEditingCode(null);
    },
  });

  const bulk = useMutation({
    mutationFn: (data: { site_id: string; work_date: string; records: { worker_id: string; attendance_code: string }[] }) =>
      api.post('/attendance/bulk', data).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['attendance-records'] });
      setRows((prev) => prev.map((r) => ({ ...r, confirmed: false })));
      alert('출근 기록이 저장되었습니다.');
    },
  });

  const toggleConfirm = (index: number) => {
    setRows((prev) => prev.map((r, i) => i === index ? { ...r, confirmed: !r.confirmed } : r));
  };

  const updateRowCode = (index: number, code: string) => {
    setRows((prev) => prev.map((r, i) => i === index ? { ...r, attendance_code: code } : r));
  };

  const removeRow = (index: number) => {
    setRows((prev) => prev.filter((_, i) => i !== index));
  };

  const handleAddWorker = () => {
    if (!addWorkerId) return;
    const worker = allWorkers.find((w) => w.id === addWorkerId);
    if (!worker) return;
    if (rows.some((r) => r.worker_id === addWorkerId)) {
      alert('이미 추가된 작업자입니다.');
      return;
    }
    setRows((prev) => [...prev, {
      worker_id: addWorkerId,
      name: worker.name,
      attendance_code: addCode || codes[0]?.code || '',
      confirmed: true,
    }]);
    setAddingWorker(false);
    setAddWorkerId('');
    setAddCode('');
  };

  const handleSubmit = () => {
    const confirmed = rows.filter((r) => r.confirmed);
    if (!selectedSite || confirmed.length === 0) {
      alert('현장을 선택하고 출근 확인할 작업자를 체크하세요.');
      return;
    }
    bulk.mutate({
      site_id: selectedSite,
      work_date: workDate,
      records: confirmed.map((r) => ({ worker_id: r.worker_id, attendance_code: r.attendance_code })),
    });
  };

  const confirmedCount = rows.filter((r) => r.confirmed).length;

  // Workers not yet in rows (for adding)
  const availableToAdd = allWorkers.filter((w) => !rows.some((r) => r.worker_id === w.id));
  const workerOptions = availableToAdd.map((w) => ({ value: w.id, label: `${w.name}${w.trade_type ? ` (${w.trade_type})` : ''}` }));
  const codeOptions = codes.map((c) => ({ value: c.code, label: `${c.code} - ${c.label} (×${c.weight})` }));
  const siteOptions = sites.map((s) => ({ value: s.id, label: s.name }));

  return (
    <div className="p-6">
      <h1 className="text-xl font-bold text-gray-900 mb-6">출근 관리</h1>

      <div className="flex gap-1 border-b border-gray-200 mb-6">
        {([['input', '출근 입력'], ['view', '기록 조회'], ['codes', '출근 코드 설정']] as const).map(([t, label]) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${
              tab === t ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* ───── 출근 입력 ───── */}
      {tab === 'input' && (
        <div>
          <div className="bg-white rounded-xl border border-gray-100 p-5 mb-4">
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">현장</label>
                <SearchableSelect
                  options={siteOptions}
                  value={selectedSite}
                  onChange={(v) => { setSelectedSite(v); setRows([]); }}
                  placeholder="현장 선택..."
                />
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
            </div>

            {!selectedSite && (
              <p className="text-sm text-gray-400 text-center py-4">현장을 먼저 선택하세요.</p>
            )}

            {selectedSite && rows.length === 0 && siteWorkers.length === 0 && (
              <p className="text-sm text-gray-400 text-center py-4">이 현장에 배정된 작업자가 없습니다.</p>
            )}

            {selectedSite && rows.length > 0 && (
              <>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs text-gray-500">
                    출근한 작업자에 ✓ 체크 후 저장하세요. ({confirmedCount}/{rows.length}명 확인됨)
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setRows((prev) => prev.map((r) => ({ ...r, confirmed: true })))}
                      className="text-xs text-blue-600 hover:underline"
                    >
                      전체 선택
                    </button>
                    <span className="text-gray-300">|</span>
                    <button
                      type="button"
                      onClick={() => setRows((prev) => prev.map((r) => ({ ...r, confirmed: false })))}
                      className="text-xs text-gray-500 hover:underline"
                    >
                      전체 해제
                    </button>
                  </div>
                </div>
                <table className="w-full text-sm mb-3">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="w-10 px-3 py-2 text-center font-semibold text-gray-800">출근</th>
                      <th className="text-left px-3 py-2 font-semibold text-gray-800">작업자</th>
                      <th className="text-left px-3 py-2 font-semibold text-gray-800">출근 코드</th>
                      <th className="px-3 py-2 w-8"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {rows.map((row, i) => (
                      <tr key={i} className={row.confirmed ? 'bg-green-50' : ''}>
                        <td className="px-3 py-2 text-center">
                          <input
                            type="checkbox"
                            checked={row.confirmed}
                            onChange={() => toggleConfirm(i)}
                            className="w-4 h-4 accent-green-600 cursor-pointer"
                          />
                        </td>
                        <td className="px-3 py-2 font-medium">{row.name}</td>
                        <td className="px-3 py-2">
                          <select
                            value={row.attendance_code}
                            onChange={(e) => updateRowCode(i, e.target.value)}
                            className="border border-gray-300 rounded px-2 py-1 text-sm"
                          >
                            {codes.map((c) => (
                              <option key={c.code} value={c.code}>
                                {c.code} - {c.label} (×{c.weight})
                              </option>
                            ))}
                            {codes.length === 0 && (
                              <option value={row.attendance_code}>{row.attendance_code || '코드 없음'}</option>
                            )}
                          </select>
                        </td>
                        <td className="px-3 py-2 text-center">
                          <button onClick={() => removeRow(i)} className="text-red-400 hover:text-red-600 text-xs">✕</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}

            {/* 작업자 직접 추가 */}
            {selectedSite && (
              <div className="mb-3">
                {addingWorker ? (
                  <div className="flex gap-2 items-end bg-gray-50 rounded-lg p-3">
                    <div className="flex-1">
                      <label className="block text-xs text-gray-600 mb-1">작업자</label>
                      <SearchableSelect
                        options={workerOptions}
                        value={addWorkerId}
                        onChange={setAddWorkerId}
                        placeholder="작업자 선택..."
                      />
                    </div>
                    <div className="w-48">
                      <label className="block text-xs text-gray-600 mb-1">출근 코드</label>
                      <SearchableSelect
                        options={codeOptions}
                        value={addCode}
                        onChange={setAddCode}
                        placeholder={codes[0] ? `${codes[0].code} - ${codes[0].label}` : '코드 선택...'}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleAddWorker}
                      disabled={!addWorkerId}
                      className="px-3 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 disabled:opacity-50"
                    >
                      추가
                    </button>
                    <button
                      type="button"
                      onClick={() => { setAddingWorker(false); setAddWorkerId(''); setAddCode(''); }}
                      className="px-3 py-2 border border-gray-300 text-sm rounded-lg hover:bg-gray-50"
                    >
                      취소
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAddingWorker(true)}
                    className="text-sm text-blue-600 hover:underline"
                  >
                    + 작업자 직접 추가 (일용직 포함)
                  </button>
                )}
              </div>
            )}

            {selectedSite && confirmedCount > 0 && (
              <div className="flex justify-end">
                <button
                  onClick={handleSubmit}
                  disabled={bulk.isPending}
                  className="px-5 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 disabled:opacity-50"
                >
                  {bulk.isPending ? '저장 중...' : `${confirmedCount}명 출근 저장`}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ───── 기록 조회 ───── */}
      {tab === 'view' && (
        <div>
          <div className="bg-white rounded-xl border border-gray-100 p-5 mb-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">현장 (전체)</label>
                <SearchableSelect
                  options={siteOptions}
                  value={viewSite}
                  onChange={setViewSite}
                  placeholder="전체 현장"
                />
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

      {/* ───── 출근 코드 설정 ───── */}
      {tab === 'codes' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-100 font-semibold text-sm text-gray-800">출근 코드 목록</div>
            {codes.length === 0 ? (
              <div className="py-6 text-center text-sm text-gray-500">코드가 없습니다.</div>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="text-left px-4 py-2 font-semibold text-gray-800">코드</th>
                    <th className="text-left px-4 py-2 font-semibold text-gray-800">라벨</th>
                    <th className="text-right px-4 py-2 font-semibold text-gray-800">가중치</th>
                    <th className="px-4 py-2"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {codes.map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-2.5 font-mono font-bold">{c.code}</td>
                      <td className="px-4 py-2.5">
                        {editingCode === c.id
                          ? <input value={editCodeForm.label} onChange={(e) => setEditCodeForm({ ...editCodeForm, label: e.target.value })} className="border border-gray-300 rounded px-2 py-1 text-sm w-24" />
                          : c.label}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        {editingCode === c.id
                          ? <input type="number" step="0.1" value={editCodeForm.weight} onChange={(e) => setEditCodeForm({ ...editCodeForm, weight: e.target.value })} className="border border-gray-300 rounded px-2 py-1 text-sm w-16 text-right" />
                          : c.weight}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        {editingCode === c.id
                          ? <button onClick={() => updateCode.mutate({ id: c.id, data: { label: editCodeForm.label, weight: editCodeForm.weight } })} className="text-xs font-semibold" style={{ color: '#E8621A' }}>저장</button>
                          : <button onClick={() => { setEditingCode(c.id); setEditCodeForm({ label: c.label, weight: String(c.weight) }); }} className="text-xs text-gray-500 hover:text-gray-700">수정</button>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <div className="bg-white rounded-xl border border-gray-100 p-5">
            <h2 className="font-semibold text-sm text-gray-800 mb-4">새 코드 추가</h2>
            <form onSubmit={(e) => { e.preventDefault(); createCode.mutate(codeForm); }} className="space-y-3">
              <div>
                <label className="block text-xs text-gray-700 mb-1">코드 (영문 대문자)</label>
                <input required value={codeForm.code} onChange={(e) => setCodeForm({ ...codeForm, code: e.target.value.toUpperCase() })} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm font-mono" placeholder="D, A, F, N 등" maxLength={5} />
              </div>
              <div>
                <label className="block text-xs text-gray-700 mb-1">라벨</label>
                <input required value={codeForm.label} onChange={(e) => setCodeForm({ ...codeForm, label: e.target.value })} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm" placeholder="일반출근, 오전출근 등" />
              </div>
              <div>
                <label className="block text-xs text-gray-700 mb-1">가중치</label>
                <input required type="number" step="0.1" min="0" value={codeForm.weight} onChange={(e) => setCodeForm({ ...codeForm, weight: e.target.value })} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm" placeholder="1.0, 0.5 등" />
              </div>
              <button type="submit" disabled={createCode.isPending} className="w-full py-2 text-white text-sm rounded-lg font-bold disabled:opacity-50" style={{ backgroundColor: '#E8621A' }}>
                {createCode.isPending ? '추가 중...' : '추가'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
