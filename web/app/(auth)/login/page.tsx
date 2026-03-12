'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAuth } from '@/hooks/useAuth';
import { useCapsLock } from '@/hooks/useCapsLock';

const SAVED_EMAIL_KEY = 'gongsa_saved_email';

export default function LoginPage() {
  const { login, reapply } = useAuth();
  const [form, setForm] = useState({ email: '', password: '' });
  const [saveEmail, setSaveEmail] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState('');
  const { capsLockOn, onKeyDown, onKeyUp } = useCapsLock();

  // 재신청 단계 상태
  const [reapplyMode, setReapplyMode] = useState(false);
  const [inviteCode, setInviteCode] = useState('');
  const [pendingMsg, setPendingMsg] = useState('');

  useEffect(() => {
    const saved = localStorage.getItem(SAVED_EMAIL_KEY);
    if (saved) {
      setForm((f) => ({ ...f, email: saved }));
      setSaveEmail(true);
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (saveEmail) {
      localStorage.setItem(SAVED_EMAIL_KEY, form.email);
    } else {
      localStorage.removeItem(SAVED_EMAIL_KEY);
    }
    login.mutate({ ...form, rememberMe }, {
      onError: (err: unknown) => {
        const status = (err as { response?: { status?: number; data?: { message?: string } } })?.response?.status;
        const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
        if (status === 403 && msg?.includes('거부')) {
          // REJECTED 상태 → 재신청 단계로
          setReapplyMode(true);
          setError('');
        } else if (status === 403) {
          setError(msg || '접근이 거부되었습니다.');
        } else {
          setError('이메일 또는 비밀번호가 올바르지 않습니다.');
        }
      },
    });
  };

  const handleReapply = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    reapply.mutate({ email: form.email, password: form.password, invite_code: inviteCode }, {
      onSuccess: (data) => {
        setPendingMsg(data.message || '가입 신청이 완료되었습니다. 대표의 승인을 기다려주세요.');
      },
      onError: (err: unknown) => {
        const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
        setError(msg || '오류가 발생했습니다.');
      },
    });
  };

  // 재신청 완료 화면
  if (pendingMsg) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg)] p-8">
        <div className="w-full max-w-sm text-center">
          <div className="w-16 h-16 bg-orange-100 rounded-full flex items-center justify-center mx-auto mb-5">
            <svg className="w-8 h-8 text-[#E8621A]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h1 className="text-2xl font-black text-[var(--fg)] mb-3">가입 신청 완료</h1>
          <p className="text-sm text-[var(--fg-subtle)] mb-8">{pendingMsg}</p>
          <button
            onClick={() => { setPendingMsg(''); setReapplyMode(false); setInviteCode(''); }}
            className="inline-block w-full bg-[#E8621A] text-white rounded-xl py-3 text-sm font-bold text-center"
          >
            로그인 화면으로
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex">
      {/* Left: Brand panel */}
      <div className="hidden lg:flex lg:w-1/2 bg-[#1B2B4D] flex-col justify-between p-12">
        <div>
          <span className="text-2xl font-black text-white tracking-tight">공사판</span>
        </div>
        <div>
          <h2 className="text-4xl font-black text-white leading-tight mb-6">
            현장 정산의<br />
            <span className="text-[#E8621A]">새로운 판</span>
          </h2>
          <p className="text-white/70 text-base leading-relaxed mb-10">
            건설 현장의 노무와 자재 기록을<br />
            즉시 정산 가능한 데이터로 전환합니다.
          </p>
          <ul className="space-y-4">
            {[
              '노무비·자재비 통합 원가 관리',
              '자동 급여 정산 및 지급 내역',
              '현장별 비용 구조 실시간 파악',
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
          <div className="lg:hidden mb-8 text-center">
            <span className="text-2xl font-black text-[#1B2B4D]">공사판</span>
          </div>

          {reapplyMode ? (
            <>
              <button
                onClick={() => { setReapplyMode(false); setError(''); }}
                className="flex items-center gap-1 text-sm text-gray-400 hover:text-gray-600 mb-6"
              >
                ← 뒤로
              </button>
              <h1 className="text-2xl font-black text-[var(--fg)] mb-1">가입 재신청</h1>
              <p className="text-sm text-[var(--fg-subtle)] mb-6">새로 합류할 회사의 코드를 입력하세요.</p>

              {error && (
                <div className="mb-4 bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl px-4 py-3">
                  {error}
                </div>
              )}

              <form onSubmit={handleReapply} className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-[var(--fg)] mb-2">회사 코드</label>
                  <input
                    type="text"
                    required
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                    className="w-full border border-[var(--border-input)] rounded-xl px-4 py-3 text-sm bg-[var(--bg-input)] text-[var(--fg)] focus:outline-none focus:ring-2 focus:ring-[#E8621A] focus:border-transparent font-mono tracking-widest"
                    placeholder="XXXX-XXXX"
                    maxLength={9}
                  />
                </div>
                <button
                  type="submit"
                  disabled={reapply.isPending || !inviteCode}
                  className="w-full bg-[#E8621A] hover:bg-[#d0561a] text-white rounded-xl py-3 text-sm font-bold transition-colors disabled:opacity-50 shadow-md"
                >
                  {reapply.isPending ? '신청 중...' : '가입 신청하기'}
                </button>
              </form>
            </>
          ) : (
            <>
              <h1 className="text-2xl font-black text-[var(--fg)] mb-1">로그인</h1>
              <p className="text-sm text-[var(--fg-subtle)] mb-8">계정에 접속하여 현장을 관리하세요.</p>

              {error && (
                <div className="mb-4 bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl px-4 py-3">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-5">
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
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    onKeyDown={onKeyDown}
                    onKeyUp={onKeyUp}
                    className="w-full border border-[var(--border-input)] rounded-xl px-4 py-3 text-sm bg-[var(--bg-input)] text-[var(--fg)] focus:outline-none focus:ring-2 focus:ring-[#E8621A] focus:border-transparent transition-all"
                    placeholder="••••••••"
                  />
                  {capsLockOn && (
                    <p className="mt-1.5 text-xs text-amber-600 flex items-center gap-1">
                      ⚠ CapsLock이 켜져 있습니다
                    </p>
                  )}
                </div>

                {/* Checkboxes */}
                <div className="flex items-center justify-between text-sm">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={saveEmail}
                      onChange={(e) => setSaveEmail(e.target.checked)}
                      className="w-4 h-4 rounded accent-[#E8621A]"
                    />
                    <span className="text-[var(--fg-muted)]">아이디 저장</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="w-4 h-4 rounded accent-[#E8621A]"
                    />
                    <span className="text-[var(--fg-muted)]">로그인 유지</span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={login.isPending}
                  className="w-full bg-[#E8621A] hover:bg-[#d0561a] text-white rounded-xl py-3 text-sm font-bold transition-colors disabled:opacity-50 shadow-md"
                >
                  {login.isPending ? '로그인 중...' : '로그인'}
                </button>
              </form>

              <p className="mt-8 text-center text-sm text-[var(--fg-subtle)]">
                계정이 없으신가요?{' '}
                <Link href="/register" className="text-[#E8621A] font-semibold hover:underline">
                  무료로 시작하기
                </Link>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
