'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/hooks/useAuth';
import { useCapsLock } from '@/hooks/useCapsLock';

export default function RegisterPage() {
  const { register } = useAuth();
  const { capsLockOn, onKeyDown, onKeyUp } = useCapsLock();
  const [form, setForm] = useState({
    company_name: '',
    name: '',
    email: '',
    password: '',
  });
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');

  const passwordMatch = !confirmPassword || form.password === confirmPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (form.password !== confirmPassword) {
      setError('비밀번호가 일치하지 않습니다.');
      return;
    }
    register.mutate(form, {
      onError: (err: unknown) => {
        const msg = (err as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message;
        const text = Array.isArray(msg) ? msg[0] : msg;
        setError(text || '회원가입 중 오류가 발생했습니다.');
      },
    });
  };

  return (
    <div className="min-h-screen flex">
      {/* Left: Brand panel */}
      <div className="hidden lg:flex lg:w-1/2 bg-[#1B2B4D] flex-col justify-between p-12">
        <div>
          <span className="text-2xl font-black text-white tracking-tight">공사판</span>
        </div>
        <div>
          <h2 className="text-4xl font-black text-white leading-tight mb-6">
            지금 바로<br />
            <span className="text-[#E8621A]">무료로 시작</span>하세요
          </h2>
          <p className="text-white/70 text-base leading-relaxed mb-10">
            회원가입 후 즉시 현장 등록부터<br />
            급여 정산까지 사용할 수 있습니다.
          </p>
          <ul className="space-y-4">
            {[
              '무료로 시작, 신용카드 불필요',
              '현장 수 제한 없이 등록 가능',
              '작업자·자재·급여 통합 관리',
            ].map((item) => (
              <li key={item} className="flex items-center gap-3 text-white/80 text-sm">
                <span className="w-5 h-5 rounded-full bg-[#E8621A] flex items-center justify-center text-white text-xs font-bold flex-shrink-0">✓</span>
                {item}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-white/30 text-xs">© 2026 공사판. All rights reserved.</p>
      </div>

      {/* Right: Form panel */}
      <div className="flex-1 flex items-center justify-center p-8 bg-[var(--bg)]">
        <div className="w-full max-w-sm">
          {/* Mobile logo */}
          <div className="lg:hidden mb-8 text-center">
            <span className="text-2xl font-black text-[#1B2B4D]">공사판</span>
          </div>

          <h1 className="text-2xl font-black text-[var(--fg)] mb-1">회사 등록</h1>
          <p className="text-sm text-[var(--fg-subtle)] mb-8">건설현장 관리를 시작하세요.</p>

          {error && (
            <div className="mb-4 bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl px-4 py-3">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-[var(--fg)] mb-2">회사명</label>
              <input
                type="text"
                required
                value={form.company_name}
                onChange={(e) => setForm({ ...form, company_name: e.target.value })}
                className="w-full border border-[var(--border-input)] rounded-xl px-4 py-3 text-sm bg-[var(--bg-input)] text-[var(--fg)] focus:outline-none focus:ring-2 focus:ring-[#E8621A] focus:border-transparent transition-all"
                placeholder="(주)삼성건설"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-[var(--fg)] mb-2">담당자 이름</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full border border-[var(--border-input)] rounded-xl px-4 py-3 text-sm bg-[var(--bg-input)] text-[var(--fg)] focus:outline-none focus:ring-2 focus:ring-[#E8621A] focus:border-transparent transition-all"
                placeholder="홍길동"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-[var(--fg)] mb-2">이메일</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full border border-[var(--border-input)] rounded-xl px-4 py-3 text-sm bg-[var(--bg-input)] text-[var(--fg)] focus:outline-none focus:ring-2 focus:ring-[#E8621A] focus:border-transparent transition-all"
                placeholder="admin@company.com"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-[var(--fg)] mb-2">비밀번호</label>
              <input
                type="password"
                required
                minLength={6}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                onKeyDown={onKeyDown}
                onKeyUp={onKeyUp}
                className="w-full border border-[var(--border-input)] rounded-xl px-4 py-3 text-sm bg-[var(--bg-input)] text-[var(--fg)] focus:outline-none focus:ring-2 focus:ring-[#E8621A] focus:border-transparent transition-all"
                placeholder="6자 이상 입력"
              />
              {capsLockOn && (
                <p className="mt-1.5 text-xs text-amber-600 flex items-center gap-1">
                  ⚠ CapsLock이 켜져 있습니다
                </p>
              )}
            </div>
            <div>
              <label className="block text-sm font-semibold text-[var(--fg)] mb-2">비밀번호 확인</label>
              <input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                onKeyDown={onKeyDown}
                onKeyUp={onKeyUp}
                className={`w-full border rounded-xl px-4 py-3 text-sm bg-[var(--bg-input)] text-[var(--fg)] focus:outline-none focus:ring-2 focus:border-transparent transition-all ${
                  !passwordMatch ? 'border-red-400 focus:ring-red-400' : 'border-[var(--border-input)] focus:ring-[#E8621A]'
                }`}
                placeholder="비밀번호 재입력"
              />
              {!passwordMatch && (
                <p className="mt-1 text-xs text-red-500">비밀번호가 일치하지 않습니다.</p>
              )}
            </div>
            <button
              type="submit"
              disabled={register.isPending || !passwordMatch || !confirmPassword}
              className="w-full bg-[#E8621A] hover:bg-[#d0561a] text-white rounded-xl py-3 text-sm font-bold transition-colors disabled:opacity-50 shadow-md mt-2"
            >
              {register.isPending ? '등록 중...' : '무료로 시작하기'}
            </button>
          </form>

          <p className="mt-8 text-center text-sm text-[var(--fg-subtle)]">
            이미 계정이 있으신가요?{' '}
            <Link href="/login" className="text-[#E8621A] font-semibold hover:underline">
              로그인
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
