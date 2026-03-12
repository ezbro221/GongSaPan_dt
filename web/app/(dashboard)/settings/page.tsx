'use client';

import { useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useCapsLock } from '@/hooks/useCapsLock';
import type { EmployeeUser } from '@/types';

export default function SettingsPage() {
  const { user, updateProfile } = useAuth();
  const { capsLockOn, onKeyDown, onKeyUp } = useCapsLock();
  const { employees, pendingEmployees, approveEmployee, rejectEmployee, removeEmployee } = useAuth();
  const [copied, setCopied] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<EmployeeUser | null>(null);

  const handleCopy = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [profileForm, setProfileForm] = useState({ name: '', current_password: '', password: '' });
  const [confirmPassword, setConfirmPassword] = useState('');
  const [profileMsg, setProfileMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const passwordMatch = !confirmPassword || profileForm.password === confirmPassword;

  const handleProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    if (profileForm.password && profileForm.password !== confirmPassword) {
      setProfileMsg({ type: 'err', text: '새 비밀번호가 일치하지 않습니다.' });
      return;
    }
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
        setConfirmPassword('');
      },
      onError: (err: unknown) => {
        const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
        setProfileMsg({ type: 'err', text: msg || '저장 중 오류가 발생했습니다.' });
      },
    });
  };

  return (
    <div className="p-6">
      {/* 내보내기 확인 모달 */}
      {removeTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={() => setRemoveTarget(null)}>
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm mx-4 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-black text-gray-900 mb-1">직원 내보내기</h3>
            <p className="text-sm text-gray-500 mb-1">
              <span className="font-semibold text-gray-800">{removeTarget.name}</span> 님을 내보내시겠습니까?
            </p>
            <p className="text-xs text-gray-400 mb-6">{removeTarget.email}</p>
            <p className="text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 mb-6">
              내보낸 직원은 즉시 로그인이 차단됩니다. 해당 직원이 입력한 데이터는 유지됩니다.
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setRemoveTarget(null)}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-gray-100 text-gray-600"
              >
                취소
              </button>
              <button
                onClick={() => {
                  removeEmployee.mutate(removeTarget.id, {
                    onSuccess: () => setRemoveTarget(null),
                  });
                }}
                disabled={removeEmployee.isPending}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-red-500 text-white disabled:opacity-50"
              >
                {removeEmployee.isPending ? '처리 중...' : '내보내기'}
              </button>
            </div>
          </div>
        </div>
      )}
      <div className="mb-6">
        <h1 className="text-2xl font-black text-gray-900">설정</h1>
      </div>

      <div className={user?.role === 'OWNER' ? 'grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-4xl items-start' : 'max-w-md'}>
        {/* 왼쪽: 계정 + 정보 수정 */}
        <div>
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
                      onKeyDown={onKeyDown}
                      onKeyUp={onKeyUp}
                      onFocus={() => setFocusedField('current')}
                      onBlur={() => setFocusedField(null)}
                      className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#E8621A] focus:border-transparent"
                      placeholder="현재 비밀번호"
                    />
                    {capsLockOn && focusedField === 'current' && (
                      <p className="mt-1.5 text-xs text-amber-600">⚠ CapsLock이 켜져 있습니다</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">새 비밀번호 (6자 이상)</label>
                    <input
                      type="password"
                      minLength={6}
                      value={profileForm.password}
                      onChange={(e) => setProfileForm({ ...profileForm, password: e.target.value })}
                      onKeyDown={onKeyDown}
                      onKeyUp={onKeyUp}
                      onFocus={() => setFocusedField('new')}
                      onBlur={() => setFocusedField(null)}
                      className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#E8621A] focus:border-transparent"
                      placeholder="새 비밀번호"
                    />
                    {capsLockOn && focusedField === 'new' && (
                      <p className="mt-1.5 text-xs text-amber-600">⚠ CapsLock이 켜져 있습니다</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">새 비밀번호 확인</label>
                    <input
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      onKeyDown={onKeyDown}
                      onKeyUp={onKeyUp}
                      onFocus={() => setFocusedField('confirm')}
                      onBlur={() => setFocusedField(null)}
                      className={`w-full border rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:border-transparent ${
                        !passwordMatch ? 'border-red-400 focus:ring-red-400' : 'border-gray-300 focus:ring-[#E8621A]'
                      }`}
                      placeholder="새 비밀번호 재입력"
                    />
                    {capsLockOn && focusedField === 'confirm' && (
                      <p className="mt-1.5 text-xs text-amber-600">⚠ CapsLock이 켜져 있습니다</p>
                    )}
                    {!passwordMatch && (
                      <p className="mt-1 text-xs text-red-500">비밀번호가 일치하지 않습니다.</p>
                    )}
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={updateProfile.isPending || (!profileForm.name && !profileForm.password) || (!!profileForm.password && !passwordMatch)}
                className="w-full py-2.5 text-white text-sm font-bold rounded-xl disabled:opacity-40 transition-colors"
                style={{ backgroundColor: '#E8621A' }}
              >
                {updateProfile.isPending ? '저장 중...' : '변경 저장'}
              </button>
            </form>
          </div>
        </div>

        {/* 오른쪽: 회사 코드 + 승인 대기 + 직원 목록 (OWNER only) */}
        {user?.role === 'OWNER' && (
          <div>
            {/* 회사 코드 */}
            <div className="bg-white rounded-xl border border-gray-100 p-6 mb-4">
              <h2 className="font-bold text-gray-900 mb-1">회사 코드</h2>
              <p className="text-xs text-gray-500 mb-3">직원이 이 코드로 가입 신청할 수 있습니다.</p>
              {user.tenant.invite_code ? (
                <div className="flex items-center gap-2">
                  <span className="flex-1 font-mono text-lg font-black tracking-widest text-gray-900 bg-gray-50 rounded-xl px-4 py-3 text-center">
                    {user.tenant.invite_code}
                  </span>
                  <button
                    onClick={() => handleCopy(user.tenant.invite_code!)}
                    className="px-4 py-3 rounded-xl text-sm font-semibold text-white transition-colors"
                    style={{ backgroundColor: copied ? '#22c55e' : '#E8621A' }}
                  >
                    {copied ? '복사됨' : '복사'}
                  </button>
                </div>
              ) : (
                <p className="text-sm text-gray-400">코드 로딩 중...</p>
              )}
            </div>

            {/* 승인 대기 */}
            {(pendingEmployees.data?.length ?? 0) > 0 && (
              <div className="bg-white rounded-xl border border-orange-200 p-6 mb-4">
                <h2 className="font-bold text-gray-900 mb-1">가입 승인 대기</h2>
                <p className="text-xs text-gray-500 mb-3">{pendingEmployees.data!.length}명이 승인을 기다리고 있습니다.</p>
                <ul className="space-y-2">
                  {pendingEmployees.data!.map((emp: EmployeeUser) => (
                    <li key={emp.id} className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0">
                      <div>
                        <p className="text-sm font-medium text-gray-800">{emp.name}</p>
                        <p className="text-xs text-gray-400">{emp.email}</p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => approveEmployee.mutate(emp.id)}
                          disabled={approveEmployee.isPending}
                          className="text-xs px-3 py-1.5 rounded-lg text-white font-semibold disabled:opacity-50"
                          style={{ backgroundColor: '#E8621A' }}
                        >
                          승인
                        </button>
                        <button
                          onClick={() => rejectEmployee.mutate(emp.id)}
                          disabled={rejectEmployee.isPending}
                          className="text-xs px-3 py-1.5 rounded-lg bg-gray-100 text-gray-600 font-semibold disabled:opacity-50"
                        >
                          거부
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* 직원 목록 */}
            <div className="bg-white rounded-xl border border-gray-100 p-6 mb-4">
              <h2 className="font-bold text-gray-900 mb-3">등록된 직원</h2>
              {(employees.data?.length ?? 0) === 0 ? (
                <p className="text-sm text-gray-400">등록된 직원이 없습니다.</p>
              ) : (
                <ul className="space-y-2">
                  {employees.data!.map((emp: EmployeeUser) => (
                    <li key={emp.id} className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0">
                      <div>
                        <p className="text-sm font-medium text-gray-800">{emp.name}</p>
                        <p className="text-xs text-gray-400">{emp.email}</p>
                      </div>
                      <button
                        onClick={() => setRemoveTarget(emp)}
                        className="text-xs px-2.5 py-1 rounded-lg bg-gray-100 text-gray-500 font-semibold hover:bg-red-50 hover:text-red-500 transition-colors"
                      >
                        내보내기
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
