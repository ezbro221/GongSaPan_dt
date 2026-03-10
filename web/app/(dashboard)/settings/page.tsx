'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import type { AttendanceCodeRule, Supplier } from '@/types';
import { useAuth } from '@/hooks/useAuth';

export default function SettingsPage() {
  const qc = useQueryClient();
  const { user, updateProfile } = useAuth();
  const [tab, setTab] = useState<'profile' | 'codes' | 'suppliers'>('profile');

  /* Profile */
  const [profileForm, setProfileForm] = useState({ name: '', current_password: '', password: '' });
  const [profileMsg, setProfileMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    const payload: { name?: string; current_password?: string; password?: string } = {};
    if (profileForm.name) payload.name = profileForm.name;
    if (profileForm.password) {
      payload.current_password = profileForm.current_password;
      payload.password = profileForm.password;
    }
    updateProfile.mutate(payload, {
      onSuccess: () => {
        setProfileMsg({ type: 'ok', text: '저장되었습니다.' });
        setProfileForm({ name: '', current_password: '', password: '' });
      },
      onError: (err: unknown) => {
        const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
        setProfileMsg({ type: 'err', text: msg || '저장 중 오류가 발생했습니다.' });
      },
    });
  };

  /* Attendance codes */
  const { data: codes = [] } = useQuery<AttendanceCodeRule[]>({
    queryKey: ['attendance-codes'],
    queryFn: () => api.get('/attendance/codes').then((r) => r.data),
    enabled: tab === 'codes',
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

  /* Suppliers */
  const { data: suppliers = [] } = useQuery<Supplier[]>({
    queryKey: ['suppliers'],
    queryFn: () => api.get('/suppliers').then((r) => r.data),
    enabled: tab === 'suppliers',
  });
  const [supplierForm, setSupplierForm] = useState({ name: '', contact_name: '', phone: '', business_number: '' });
  const createSupplier = useMutation({
    mutationFn: (data: typeof supplierForm) => api.post('/suppliers', data).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['suppliers'] });
      setSupplierForm({ name: '', contact_name: '', phone: '', business_number: '' });
    },
  });

  const tabs = [
    { key: 'profile' as const, label: '내 정보' },
    { key: 'codes' as const, label: '출근 코드' },
    { key: 'suppliers' as const, label: '공급업체' },
  ];

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-black text-gray-900">설정</h1>
      </div>

      <div className="flex gap-1 border-b border-gray-200 mb-6">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-4 py-2 text-sm font-semibold border-b-2 -mb-px transition-colors ${
              tab === t.key
                ? 'border-[#E8621A] text-[#E8621A]'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'profile' && (
        <div className="max-w-md">
          <div className="bg-white rounded-xl border border-gray-100 p-6 mb-4">
            <h2 className="font-bold text-gray-900 mb-1">현재 계정</h2>
            <p className="text-sm text-gray-500 mb-4">{user?.email}</p>
            <div className="text-xs text-gray-400 bg-gray-50 rounded-lg px-3 py-2">
              소속: {user?.tenant?.name}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-gray-100 p-6">
            <h2 className="font-bold text-gray-900 mb-4">정보 수정</h2>

            {profileMsg && (
              <div className={`mb-4 text-sm rounded-xl px-4 py-3 border ${
                profileMsg.type === 'ok'
                  ? 'bg-green-50 border-green-200 text-green-700'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}>
                {profileMsg.text}
              </div>
            )}

            <form onSubmit={handleProfileSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">
                  이름 변경
                  <span className="text-gray-400 font-normal ml-1">(현재: {user?.name})</span>
                </label>
                <input
                  type="text"
                  value={profileForm.name}
                  onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                  className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#E8621A] focus:border-transparent"
                  placeholder="새 이름 입력 (변경 시에만 입력)"
                />
              </div>

              <div className="border-t border-gray-100 pt-4">
                <h3 className="text-sm font-bold text-gray-700 mb-3">비밀번호 변경</h3>
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">현재 비밀번호</label>
                    <input
                      type="password"
                      value={profileForm.current_password}
                      onChange={(e) => setProfileForm({ ...profileForm, current_password: e.target.value })}
                      className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#E8621A] focus:border-transparent"
                      placeholder="현재 비밀번호"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">새 비밀번호 (6자 이상)</label>
                    <input
                      type="password"
                      minLength={6}
                      value={profileForm.password}
                      onChange={(e) => setProfileForm({ ...profileForm, password: e.target.value })}
                      className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#E8621A] focus:border-transparent"
                      placeholder="새 비밀번호"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={updateProfile.isPending || (!profileForm.name && !profileForm.password)}
                className="w-full py-2.5 text-white text-sm font-bold rounded-xl disabled:opacity-40 transition-colors"
                style={{ backgroundColor: '#E8621A' }}
              >
                {updateProfile.isPending ? '저장 중...' : '변경 저장'}
              </button>
            </form>
          </div>
        </div>
      )}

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
                    <tr key={c.code}>
                      <td className="px-4 py-2.5 font-mono font-bold">{c.code}</td>
                      <td className="px-4 py-2.5">
                        {editingCode === c.code
                          ? <input value={editCodeForm.label} onChange={(e) => setEditCodeForm({ ...editCodeForm, label: e.target.value })} className="border border-gray-300 rounded px-2 py-1 text-sm w-24" />
                          : c.label}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        {editingCode === c.code
                          ? <input type="number" step="0.1" value={editCodeForm.weight} onChange={(e) => setEditCodeForm({ ...editCodeForm, weight: e.target.value })} className="border border-gray-300 rounded px-2 py-1 text-sm w-16 text-right" />
                          : c.weight}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        {editingCode === c.code
                          ? <button onClick={() => updateCode.mutate({ code: c.code, data: { label: editCodeForm.label, weight: Number(editCodeForm.weight) } })} className="text-xs font-semibold" style={{ color: '#E8621A' }}>저장</button>
                          : <button onClick={() => { setEditingCode(c.code); setEditCodeForm({ label: c.label, weight: String(c.weight) }); }} className="text-xs text-gray-500 hover:text-gray-700">수정</button>}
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

      {tab === 'suppliers' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-100 font-semibold text-sm text-gray-800">공급업체 목록</div>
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
          <div className="bg-white rounded-xl border border-gray-100 p-5">
            <h2 className="font-semibold text-sm text-gray-800 mb-4">공급업체 추가</h2>
            <form onSubmit={(e) => { e.preventDefault(); createSupplier.mutate(supplierForm); }} className="space-y-3">
              {[
                { key: 'name', label: '업체명 *', required: true, placeholder: '(주)자재공급' },
                { key: 'contact_name', label: '담당자', placeholder: '홍길동' },
                { key: 'phone', label: '연락처', placeholder: '02-0000-0000' },
                { key: 'business_number', label: '사업자번호', placeholder: '000-00-00000' },
              ].map(({ key, label, required, placeholder }) => (
                <div key={key}>
                  <label className="block text-xs text-gray-700 mb-1">{label}</label>
                  <input required={required} value={supplierForm[key as keyof typeof supplierForm]} onChange={(e) => setSupplierForm({ ...supplierForm, [key]: e.target.value })} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm" placeholder={placeholder} />
                </div>
              ))}
              <button type="submit" disabled={createSupplier.isPending} className="w-full py-2 text-white text-sm rounded-lg font-bold disabled:opacity-50" style={{ backgroundColor: '#E8621A' }}>
                {createSupplier.isPending ? '추가 중...' : '추가'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
