'use client';

import { useState } from 'react';
import { useAttendanceCodes, type CodeForm } from '@/hooks/useAttendance';

export default function AttendanceCodesTab() {
  const [codeForm, setCodeForm] = useState<CodeForm>({ code: '', label: '', weight: '' });
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [editCodeForm, setEditCodeForm] = useState({ label: '', weight: '' });

  const { codes, createCode, updateCode } = useAttendanceCodes();

  return (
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
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createCode.mutate(codeForm, { onSuccess: () => setCodeForm({ code: '', label: '', weight: '' }) });
          }}
          className="space-y-3"
        >
          <div>
            <label className="block text-xs text-gray-700 mb-1">코드 (영문 대문자)</label>
            <input
              required
              value={codeForm.code}
              onChange={(e) => setCodeForm({ ...codeForm, code: e.target.value.toUpperCase() })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm font-mono"
              placeholder="D, A, F, N 등"
              maxLength={5}
            />
          </div>
          <div>
            <label className="block text-xs text-gray-700 mb-1">라벨</label>
            <input
              required
              value={codeForm.label}
              onChange={(e) => setCodeForm({ ...codeForm, label: e.target.value })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              placeholder="일반출근, 오전출근 등"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-700 mb-1">공수</label>
            <input
              required
              type="number"
              step="0.1"
              min="0"
              value={codeForm.weight}
              onChange={(e) => setCodeForm({ ...codeForm, weight: e.target.value })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              placeholder="1.0, 0.5 등"
            />
          </div>
          <button
            type="submit"
            disabled={createCode.isPending}
            className="w-full py-2 text-white text-sm rounded-lg font-bold disabled:opacity-50"
            style={{ backgroundColor: '#E8621A' }}
          >
            {createCode.isPending ? '추가 중...' : '추가'}
          </button>
        </form>
      </div>
    </div>
  );
}
