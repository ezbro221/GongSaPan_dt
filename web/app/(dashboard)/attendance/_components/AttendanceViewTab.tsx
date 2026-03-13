'use client';

import { useState } from 'react';
import { SearchableSelect } from '@/components/SearchableSelect';
import { downloadAttendanceXLSX } from '@/lib/xlsx-export';
import { useSites } from '@/hooks/useSites';
import { useAttendanceRecords } from '@/hooks/useAttendance';
import type { AttendanceRecord } from '@/types';
import ConfirmModal from '@/components/ConfirmModal';

export default function AttendanceViewTab() {
  const [viewDate, setViewDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [viewSite, setViewSite] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<AttendanceRecord | null>(null);

  const { sites } = useSites();
  const { records, remove } = useAttendanceRecords(viewSite, viewDate, true);

  const siteOptions = sites.map((s) => ({ value: s.id, label: s.name }));

  return (
    <div>
      <ConfirmModal
        isOpen={!!deleteTarget}
        title="출근 기록 삭제"
        message={deleteTarget ? `${deleteTarget.work_date.slice(0, 10)} - ${deleteTarget.worker?.name || ''} 출근 기록을 삭제하시겠습니까?` : ''}
        confirmLabel="삭제"
        variant="danger"
        onConfirm={() => { if (deleteTarget) remove.mutate(deleteTarget.id); setDeleteTarget(null); }}
        onCancel={() => setDeleteTarget(null)}
      />

      <div className="bg-white rounded-xl border border-gray-100 p-5 mb-4">
        <div className="grid grid-cols-1 gap-4">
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

      <div className="bg-white rounded-xl border border-gray-100 overflow-x-auto">
        {records.length === 0 ? (
          <div className="py-8 text-center text-sm text-gray-500">출근 기록이 없습니다.</div>
        ) : (
          <table className="w-full text-sm min-w-[540px]">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-gray-800 whitespace-nowrap">날짜</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-800 whitespace-nowrap">작업자</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-800">현장</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-800 whitespace-nowrap">코드</th>
                <th className="text-right px-4 py-3 font-semibold text-gray-800 whitespace-nowrap">공수</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {records.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 text-gray-700 whitespace-nowrap">{r.work_date.slice(0, 10)}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{r.worker?.name || '-'}</td>
                  <td className="px-4 py-3 text-gray-700">{r.site?.name || '-'}</td>
                  <td className="px-4 py-3">
                    <span className="bg-gray-100 px-2 py-0.5 rounded text-xs">{r.attendance_code}</span>
                  </td>
                  <td className="px-4 py-3 text-right font-medium">{r.weight}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => setDeleteTarget(r)}
                      disabled={remove.isPending}
                      className="text-xs text-red-400 hover:text-red-600 disabled:opacity-50"
                    >
                      삭제
                    </button>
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
