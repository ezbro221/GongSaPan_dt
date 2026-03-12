'use client';

import { useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useCapsLock } from '@/hooks/useCapsLock';

export default function SettingsPage() {
  const { user, updateProfile } = useAuth();
  const { capsLockOn, onKeyDown, onKeyUp } = useCapsLock();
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
      <div className="mb-6">
        <h1 className="text-2xl font-black text-gray-900">설정</h1>
      </div>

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
                    onKeyDown={onKeyDown}
                    onKeyUp={onKeyUp}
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
                    onKeyDown={onKeyDown}
                    onKeyUp={onKeyUp}
                    className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#E8621A] focus:border-transparent"
                    placeholder="새 비밀번호"
                  />
                  {capsLockOn && (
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
                    className={`w-full border rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:border-transparent ${
                      !passwordMatch ? 'border-red-400 focus:ring-red-400' : 'border-gray-300 focus:ring-[#E8621A]'
                    }`}
                    placeholder="새 비밀번호 재입력"
                  />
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
    </div>
  );
}
