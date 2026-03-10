'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import type { AttendanceCodeRule, Supplier } from '@/types';

export default function SettingsPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<'codes' | 'suppliers'>('codes');

  // 출근 코드
  const { data: codes = [] } = useQuery<AttendanceCodeRule[]>({
    queryKey: ['attendance-codes'],
    queryFn: () => api.get('/attendance/codes').then((r) => r.data),
  });

  const [codeForm, setCodeForm] = useState({ code: '', label: '', weight: '' });
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [editCodeForm, setEditCodeForm] = useState({ label: '', weight: '' });

  const createCode = useMutation({
    mutationFn: (data: typeof codeForm) =>
      api.post('/attendance/codes', { ...data, weight: Number(data.weight) }).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['attendance-codes'] });
      setCodeForm({ code: '', label: '', weight: '' });
    },
  });

  const updateCode = useMutation({
    mutationFn: ({ code, data }: { code: string; data: { label: string; weight: number } }) =>
      api.patch(`/attendance/codes/${code}`, data).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['attendance-codes'] });
      setEditingCode(null);
    },
  });

  // 공급업체
  const { data: suppliers = [] } = useQuery<Supplier[]>({
    queryKey: ['suppliers'],
    queryFn: () => api.get('/suppliers').then((r) => r.data),
    enabled: tab === 'suppliers',
  });

  const [supplierForm, setSupplierForm] = useState({
    name: '', contact_name: '', phone: '', business_number: '',
  });

  const createSupplier = useMutation({
    mutationFn: (data: typeof supplierForm) => api.post('/suppliers', data).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['suppliers'] });
      setSupplierForm({ name: '', contact_name: '', phone: '', business_number: '' });
    },
  });

  return (
    <div className="p-6">
      <h1 className="text-xl font-bold text-gray-900 mb-6">설정</h1>

      <div className="flex gap-1 border-b border-gray-200 mb-6">
        {(['codes', 'suppliers'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${
              tab === t ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            {t === 'codes' ? '출근 코드' : '공급업체'}
          </button>
        ))}
      </div>

      {tab === 'codes' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* 코드 목록 */}
          <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-100 font-semibold text-sm text-gray-800">
              출근 코드 목록
            </div>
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
                    <tr key={c.code}>
                      <td className="px-4 py-2.5 font-mono font-bold">{c.code}</td>
                      <td className="px-4 py-2.5">
                        {editingCode === c.code ? (
                          <input
                            value={editCodeForm.label}
                            onChange={(e) => setEditCodeForm({ ...editCodeForm, label: e.target.value })}
                            className="border border-gray-300 rounded px-2 py-1 text-sm w-24"
                          />
                        ) : c.label}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        {editingCode === c.code ? (
                          <input
                            type="number"
                            step="0.1"
                            value={editCodeForm.weight}
                            onChange={(e) => setEditCodeForm({ ...editCodeForm, weight: e.target.value })}
                            className="border border-gray-300 rounded px-2 py-1 text-sm w-16 text-right"
                          />
                        ) : c.weight}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        {editingCode === c.code ? (
                          <button
                            onClick={() => updateCode.mutate({ code: c.code, data: { label: editCodeForm.label, weight: Number(editCodeForm.weight) } })}
                            className="text-xs text-blue-600 hover:underline mr-2"
                          >
                            저장
                          </button>
                        ) : (
                          <button
                            onClick={() => {
                              setEditingCode(c.code);
                              setEditCodeForm({ label: c.label, weight: String(c.weight) });
                            }}
                            className="text-xs text-gray-500 hover:text-gray-700"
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

          {/* 코드 추가 */}
          <div className="bg-white rounded-xl border border-gray-100 p-5">
            <h2 className="font-semibold text-sm text-gray-800 mb-4">새 코드 추가</h2>
            <form
              onSubmit={(e) => { e.preventDefault(); createCode.mutate(codeForm); }}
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
                <label className="block text-xs text-gray-700 mb-1">가중치</label>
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
                className="w-full py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                {createCode.isPending ? '추가 중...' : '추가'}
              </button>
            </form>
          </div>
        </div>
      )}

      {tab === 'suppliers' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* 공급업체 목록 */}
          <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-100 font-semibold text-sm text-gray-800">
              공급업체 목록
            </div>
            {suppliers.length === 0 ? (
              <div className="py-6 text-center text-sm text-gray-500">공급업체가 없습니다.</div>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="text-left px-4 py-2 font-semibold text-gray-800">업체명</th>
                    <th className="text-left px-4 py-2 font-semibold text-gray-800">담당자</th>
                    <th className="text-left px-4 py-2 font-semibold text-gray-800">연락처</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {suppliers.map((s) => (
                    <tr key={s.id}>
                      <td className="px-4 py-2.5 font-medium">{s.name}</td>
                      <td className="px-4 py-2.5 text-gray-700">{s.contact_name || '-'}</td>
                      <td className="px-4 py-2.5 text-gray-700">{s.phone || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* 공급업체 추가 */}
          <div className="bg-white rounded-xl border border-gray-100 p-5">
            <h2 className="font-semibold text-sm text-gray-800 mb-4">공급업체 추가</h2>
            <form
              onSubmit={(e) => { e.preventDefault(); createSupplier.mutate(supplierForm); }}
              className="space-y-3"
            >
              {[
                { key: 'name', label: '업체명 *', required: true, placeholder: '(주)자재공급' },
                { key: 'contact_name', label: '담당자', placeholder: '홍길동' },
                { key: 'phone', label: '연락처', placeholder: '02-0000-0000' },
                { key: 'business_number', label: '사업자번호', placeholder: '000-00-00000' },
              ].map(({ key, label, required, placeholder }) => (
                <div key={key}>
                  <label className="block text-xs text-gray-700 mb-1">{label}</label>
                  <input
                    required={required}
                    value={supplierForm[key as keyof typeof supplierForm]}
                    onChange={(e) => setSupplierForm({ ...supplierForm, [key]: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                    placeholder={placeholder}
                  />
                </div>
              ))}
              <button
                type="submit"
                disabled={createSupplier.isPending}
                className="w-full py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                {createSupplier.isPending ? '추가 중...' : '추가'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
