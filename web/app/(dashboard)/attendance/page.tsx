'use client';

import { useState, useEffect, useRef } from 'react';
import { SearchableSelect } from '@/components/SearchableSelect';
import { downloadAttendanceXLSX } from '@/lib/xlsx-export';
import { useSites } from '@/hooks/useSites';
import { useWorkers } from '@/hooks/useWorkers';
import {
  useAttendanceCodes,
  useAttendanceRecords,
  useBulkAttendance,
  useSiteWorkers,
  useSiteRecentWorkers,
  type CodeForm,
} from '@/hooks/useAttendance';

// ─── 타입 ────────────────────────────────────────────────
type AttendanceRow = {
  worker_id: string;
  name: string;
  attendance_code: string;
  confirmed: boolean;
};

// ─── 컴포넌트 ─────────────────────────────────────────────
export default function AttendancePage() {
  // UI 상태
  const [selectedSite, setSelectedSite] = useState('');
  const [workDate, setWorkDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [rows, setRows] = useState<AttendanceRow[]>([]);
  const [addingWorker, setAddingWorker] = useState(false);
  const [staged, setStaged] = useState<{ worker_id: string; name: string; trade_type?: string; attendance_code: string }[]>([]);
  // 저장 완료 배너
  const [savedBanner, setSavedBanner] = useState<{ date: string; workers: string[] } | null>(null);
  // 작업자 검색 + 신규 등록
  const [nameSearch, setNameSearch] = useState('');
  const [showSearchDrop, setShowSearchDrop] = useState(false);
  const [createMode, setCreateMode] = useState(false);
  const [quickForm, setQuickForm] = useState({ name: '', daily_wage: '', trade_type: '', phone: '' });
  const searchRef = useRef<HTMLDivElement>(null);
  const [viewDate, setViewDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [viewSite, setViewSite] = useState('');
  const [tab, setTab] = useState<'input' | 'view' | 'codes'>('input');
  const [codeForm, setCodeForm] = useState<CodeForm>({ code: '', label: '', weight: '' });
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [editCodeForm, setEditCodeForm] = useState({ label: '', weight: '' });

  // 데이터 (훅)
  const { sites } = useSites();
  const { workers: allWorkers, create: createWorker } = useWorkers();
  const { codes, createCode, updateCode } = useAttendanceCodes();
  const { siteWorkers } = useSiteWorkers(selectedSite);
  const { recentWorkers } = useSiteRecentWorkers(selectedSite);
  const { records } = useAttendanceRecords(viewSite, viewDate, tab === 'view');
  const { bulk } = useBulkAttendance();

  // Auto-load assigned workers when site changes
  useEffect(() => {
    if (!selectedSite) { setRows([]); return; }
    // Will be populated when siteWorkers loads
  }, [selectedSite]);

  useEffect(() => {
    if (!selectedSite || siteWorkers.length === 0) return;
    const defaultCode = (codes.find((c) => c.code === 'D') ?? codes[0])?.code ?? '';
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

  const toggleConfirm = (index: number) => {
    setRows((prev) => prev.map((r, i) => i === index ? { ...r, confirmed: !r.confirmed } : r));
  };

  const updateRowCode = (index: number, code: string) => {
    setRows((prev) => prev.map((r, i) => i === index ? { ...r, attendance_code: code } : r));
  };

  const removeRow = (index: number) => {
    setRows((prev) => prev.filter((_, i) => i !== index));
  };

  const resetAddState = () => {
    setAddingWorker(false);
    setStaged([]);
    setNameSearch('');
    setShowSearchDrop(false);
    setCreateMode(false);
    setQuickForm({ name: '', daily_wage: '', trade_type: '', phone: '' });
  };

  const handleSelectSearchResult = (workerId: string) => {
    if (rows.some((r) => r.worker_id === workerId) || staged.some((s) => s.worker_id === workerId)) return;
    const worker = allWorkers.find((w) => w.id === workerId);
    if (!worker) return;
    setStaged((prev) => [...prev, {
      worker_id: worker.id,
      name: worker.name,
      trade_type: worker.trade_type,
      attendance_code: defaultCode,
    }]);
    setNameSearch('');
    setShowSearchDrop(false);
  };

  const handleBulkAdd = () => {
    if (staged.length === 0) return;
    setRows((prev) => [...prev, ...staged.map((s) => ({
      worker_id: s.worker_id,
      name: s.name,
      attendance_code: s.attendance_code,
      confirmed: true,
    }))]);
    resetAddState();
  };

  const handleQuickCreate = (e: React.FormEvent) => {
    e.preventDefault();
    createWorker.mutate(
      {
        name: quickForm.name,
        daily_wage: quickForm.daily_wage,
        trade_type: quickForm.trade_type,
        phone: quickForm.phone,
        worker_type: 'DAILY',
        bank_name: '',
        bank_account: '',
      },
      {
        onSuccess: (newWorker) => {
          setStaged((prev) => [...prev, {
            worker_id: newWorker.id,
            name: newWorker.name,
            trade_type: newWorker.trade_type,
            attendance_code: defaultCode,
          }]);
          setCreateMode(false);
          setQuickForm({ name: '', daily_wage: '', trade_type: '', phone: '' });
        },
      },
    );
  };

  const handleSubmit = () => {
    const confirmed = rows.filter((r) => r.confirmed);
    if (!selectedSite || confirmed.length === 0) {
      alert('현장을 선택하고 출근 확인할 작업자를 체크하세요.');
      return;
    }
    bulk.mutate(
      {
        site_id: selectedSite,
        work_date: workDate,
        records: confirmed.map((r) => ({ worker_id: r.worker_id, attendance_code: r.attendance_code })),
      },
      {
        onSuccess: () => {
          setSavedBanner({
            date: workDate,
            workers: confirmed.map((r) => `${r.name} (${r.attendance_code})`),
          });
          setRows((prev) => prev.map((r) => ({ ...r, confirmed: false })));
        },
      }
    );
  };

  const confirmedCount = rows.filter((r) => r.confirmed).length;

  const defaultCode = (codes.find((c) => c.code === 'D') ?? codes[0])?.code ?? '';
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
                  onChange={(v) => { setSelectedSite(v); setRows([]); setSavedBanner(null); }}
                  placeholder="현장 선택..."
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">날짜</label>
                <input
                  type="date"
                  value={workDate}
                  onChange={(e) => { setWorkDate(e.target.value); setSavedBanner(null); }}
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
                {!addingWorker ? (
                  <button
                    type="button"
                    onClick={() => setAddingWorker(true)}
                    className="text-sm text-blue-600 hover:underline"
                  >
                    + 작업자 직접 추가 (일용직 포함)
                  </button>
                ) : createMode ? (
                  /* ── 신규 작업자 빠른 등록 폼 ── */
                  <form onSubmit={handleQuickCreate} className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                    <p className="text-xs font-semibold text-blue-700 mb-3">신규 작업자 등록 (일용직)</p>
                    <div className="grid grid-cols-2 gap-3 mb-3">
                      <div>
                        <label className="block text-xs text-gray-600 mb-1">이름 <span className="text-red-500">*</span></label>
                        <input
                          required
                          value={quickForm.name}
                          onChange={(e) => setQuickForm({ ...quickForm, name: e.target.value })}
                          className="w-full border border-gray-300 rounded px-2 py-1.5 text-sm"
                          placeholder="홍길동"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-gray-600 mb-1">일당 <span className="text-red-500">*</span></label>
                        <input
                          required
                          type="number"
                          min="0"
                          value={quickForm.daily_wage}
                          onChange={(e) => setQuickForm({ ...quickForm, daily_wage: e.target.value })}
                          className="w-full border border-gray-300 rounded px-2 py-1.5 text-sm"
                          placeholder="150000"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-gray-600 mb-1">직종</label>
                        <input
                          value={quickForm.trade_type}
                          onChange={(e) => setQuickForm({ ...quickForm, trade_type: e.target.value })}
                          className="w-full border border-gray-300 rounded px-2 py-1.5 text-sm"
                          placeholder="철근, 목공 등"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-gray-600 mb-1">전화번호</label>
                        <input
                          value={quickForm.phone}
                          onChange={(e) => setQuickForm({ ...quickForm, phone: e.target.value })}
                          className="w-full border border-gray-300 rounded px-2 py-1.5 text-sm"
                          placeholder="010-0000-0000"
                        />
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        disabled={createWorker.isPending}
                        className="px-3 py-1.5 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 disabled:opacity-50"
                      >
                        {createWorker.isPending ? '등록 중...' : '등록 후 출근 추가'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setCreateMode(false)}
                        className="px-3 py-1.5 border border-gray-300 text-sm rounded-lg hover:bg-gray-50"
                      >
                        뒤로
                      </button>
                      <button
                        type="button"
                        onClick={resetAddState}
                        className="px-3 py-1.5 text-sm text-gray-500 hover:text-gray-700"
                      >
                        취소
                      </button>
                    </div>
                  </form>
                ) : (
                  /* ── 다중 추가 패널 ── */
                  <div className="bg-gray-50 rounded-lg p-3 border border-gray-200" ref={searchRef}>
                    {/* 대기 목록 */}
                    {staged.length > 0 && (
                      <div className="mb-3">
                        <p className="text-xs font-semibold text-gray-500 mb-1.5">추가 대기 ({staged.length}명)</p>
                        <div className="space-y-1.5">
                          {staged.map((s, i) => (
                            <div key={s.worker_id} className="flex items-center gap-2 bg-white border border-gray-200 rounded-lg px-3 py-2">
                              <span className="flex-1 text-sm font-medium text-gray-800">
                                {s.name}
                                {s.trade_type && <span className="text-gray-400 ml-1 font-normal">({s.trade_type})</span>}
                              </span>
                              <select
                                value={s.attendance_code}
                                onChange={(e) => setStaged((prev) => prev.map((item, idx) => idx === i ? { ...item, attendance_code: e.target.value } : item))}
                                className="border border-gray-300 rounded px-2 py-1 text-xs"
                              >
                                {codes.map((c) => (
                                  <option key={c.code} value={c.code}>{c.code} - {c.label}</option>
                                ))}
                              </select>
                              <button
                                type="button"
                                onClick={() => setStaged((prev) => prev.filter((_, idx) => idx !== i))}
                                className="text-red-400 hover:text-red-600 text-xs px-1"
                              >
                                ✕
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* 검색 */}
                    <label className="block text-xs text-gray-600 mb-1">작업자 이름 검색</label>
                    <input
                      autoFocus
                      value={nameSearch}
                      onChange={(e) => { setNameSearch(e.target.value); setShowSearchDrop(true); }}
                      onFocus={() => setShowSearchDrop(true)}
                      className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
                      placeholder="이름 검색 후 선택하면 대기 목록에 추가됩니다..."
                    />
                    {showSearchDrop && (
                      <div className="mt-1 border border-gray-200 rounded-lg bg-white shadow-sm overflow-hidden">
                        {nameSearch.length === 0 ? (
                          (() => {
                            const suggestions = recentWorkers.filter(
                              (w) =>
                                !rows.some((r) => r.worker_id === w.id) &&
                                !staged.some((s) => s.worker_id === w.id) &&
                                allWorkers.some((aw) => aw.id === w.id)
                            ).slice(0, 6);
                            return suggestions.length > 0 ? (
                              <>
                                <div className="px-3 py-1.5 text-xs font-semibold text-gray-400 bg-gray-50 border-b border-gray-100">
                                  이 현장 최근 출근자
                                </div>
                                {suggestions.map((w) => (
                                  <button
                                    key={w.id}
                                    type="button"
                                    onClick={() => handleSelectSearchResult(w.id)}
                                    className="w-full text-left px-3 py-2 text-sm hover:bg-blue-50 flex items-center justify-between border-b border-gray-50 last:border-0"
                                  >
                                    <span className="font-medium">{w.name}</span>
                                    <span className="text-xs text-gray-500">
                                      {w.trade_type && `${w.trade_type} · `}{Number(w.daily_wage).toLocaleString()}원
                                    </span>
                                  </button>
                                ))}
                              </>
                            ) : null;
                          })()
                        ) : (
                          (() => {
                            const matches = allWorkers.filter(
                              (w) => w.name.includes(nameSearch) &&
                                !rows.some((r) => r.worker_id === w.id) &&
                                !staged.some((s) => s.worker_id === w.id)
                            );
                            return (
                              <>
                                {matches.length > 0 ? (
                                  matches.slice(0, 6).map((w) => (
                                    <button
                                      key={w.id}
                                      type="button"
                                      onClick={() => handleSelectSearchResult(w.id)}
                                      className="w-full text-left px-3 py-2 text-sm hover:bg-blue-50 flex items-center justify-between border-b border-gray-50 last:border-0"
                                    >
                                      <span className="font-medium">{w.name}</span>
                                      <span className="text-xs text-gray-500">
                                        {w.trade_type && `${w.trade_type} · `}{Number(w.daily_wage).toLocaleString()}원
                                      </span>
                                    </button>
                                  ))
                                ) : (
                                  <div className="px-3 py-2 text-xs text-gray-400">일치하는 작업자가 없습니다.</div>
                                )}
                                <button
                                  type="button"
                                  onClick={() => { setCreateMode(true); setQuickForm({ ...quickForm, name: nameSearch }); setShowSearchDrop(false); }}
                                  className="w-full text-left px-3 py-2.5 text-sm text-blue-600 font-medium hover:bg-blue-50 border-t border-gray-100"
                                >
                                  + &quot;{nameSearch}&quot; 신규 등록
                                </button>
                              </>
                            );
                          })()
                        )}
                      </div>
                    )}

                    {/* 액션 버튼 */}
                    <div className="flex justify-between items-center mt-3">
                      <button
                        type="button"
                        onClick={resetAddState}
                        className="text-xs text-gray-500 hover:text-gray-700"
                      >
                        취소
                      </button>
                      {staged.length > 0 && (
                        <button
                          type="button"
                          onClick={handleBulkAdd}
                          className="px-4 py-1.5 text-sm font-semibold text-white rounded-lg"
                          style={{ backgroundColor: '#E8621A' }}
                        >
                          {staged.length}명 출근 추가
                        </button>
                      )}
                    </div>
                  </div>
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

          {/* ── 저장 완료 배너 ── */}
          {savedBanner && (
            <div className="bg-green-50 border border-green-200 rounded-xl p-4">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-semibold text-green-700">
                    ✓ {savedBanner.date} 출근 저장 완료 ({savedBanner.workers.length}명)
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {savedBanner.workers.map((w, i) => (
                      <span key={i} className="px-2 py-0.5 bg-green-100 text-green-700 text-xs rounded-full">
                        {w}
                      </span>
                    ))}
                  </div>
                </div>
                <button
                  onClick={() => setSavedBanner(null)}
                  className="text-green-400 hover:text-green-600 text-sm ml-4 mt-0.5"
                >
                  ✕
                </button>
              </div>
            </div>
          )}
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

          {records.length > 0 && (
            <div className="flex justify-end mb-3">
              <button
                onClick={() =>
                  downloadAttendanceXLSX(
                    `출근기록_${viewDate}.xlsx`,
                    viewDate,
                    records.map((r) => ({
                      date: r.work_date.slice(0, 10),
                      worker: r.worker?.name || '',
                      trade_type: r.worker?.trade_type || '',
                      site: r.site?.name || '',
                      code: r.attendance_code,
                      weight: Number(r.weight),
                    })),
                  )
                }
                className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
              >
                엑셀 내보내기
              </button>
            </div>
          )}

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
                    <th className="text-right px-4 py-3 font-semibold text-gray-800">공수</th>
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
                    <th className="text-right px-4 py-2 font-semibold text-gray-800">공수</th>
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
                          ? <button onClick={() => updateCode.mutate({ id: c.id, data: { label: editCodeForm.label, weight: editCodeForm.weight } }, { onSuccess: () => setEditingCode(null) })} className="text-xs font-semibold" style={{ color: '#E8621A' }}>저장</button>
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
            <form onSubmit={(e) => { e.preventDefault(); createCode.mutate(codeForm, { onSuccess: () => setCodeForm({ code: '', label: '', weight: '' }) }); }} className="space-y-3">
              <div>
                <label className="block text-xs text-gray-700 mb-1">코드 (영문 대문자)</label>
                <input required value={codeForm.code} onChange={(e) => setCodeForm({ ...codeForm, code: e.target.value.toUpperCase() })} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm font-mono" placeholder="D, A, F, N 등" maxLength={5} />
              </div>
              <div>
                <label className="block text-xs text-gray-700 mb-1">라벨</label>
                <input required value={codeForm.label} onChange={(e) => setCodeForm({ ...codeForm, label: e.target.value })} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm" placeholder="일반출근, 오전출근 등" />
              </div>
              <div>
                <label className="block text-xs text-gray-700 mb-1">공수</label>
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
