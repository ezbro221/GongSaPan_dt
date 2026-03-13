'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import ThemeToggle from './ThemeToggle';
import ConfirmModal from './ConfirmModal';

const navItems = [
  { href: '/dashboard', label: '대시보드', icon: '📊' },
  { href: '/sites', label: '현장', icon: '🏗️' },
  { href: '/workers', label: '작업자', icon: '👷' },
  { href: '/attendance', label: '출근 관리', icon: '📋' },
  { href: '/payroll', label: '급여', icon: '💰' },
  { href: '/materials', label: '자재비', icon: '📦' },
  { href: '/settings', label: '설정', icon: '⚙️' },
];

const bottomNavItems = [
  { href: '/dashboard', label: '홈', icon: '📊' },
  { href: '/sites', label: '현장', icon: '🏗️' },
  { href: '/attendance', label: '출근', icon: '📋' },
  { href: '/payroll', label: '급여', icon: '💰' },
];

export default function Sidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  const isActive = (href: string) =>
    pathname === href || (href !== '/dashboard' && pathname.startsWith(href));

  return (
    <>
      <ConfirmModal
        isOpen={showLogoutModal}
        title="로그아웃"
        message="로그아웃 하시겠습니까?"
        confirmLabel="로그아웃"
        variant="default"
        onConfirm={() => { setShowLogoutModal(false); logout(); }}
        onCancel={() => setShowLogoutModal(false)}
      />

      {/* ── 데스크톱 사이드바 ── */}
      <aside
        className="hidden md:flex w-56 min-h-screen flex-col shrink-0"
        style={{ backgroundColor: 'var(--sidebar-bg)' }}
      >
        <div className="px-5 py-5" style={{ borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
          <Link href="/dashboard" className="block text-lg font-black tracking-tight text-white hover:opacity-80 transition-opacity">
            공사판
          </Link>
          <div className="text-xs mt-0.5 truncate" style={{ color: 'rgba(255,255,255,0.5)' }}>
            {user?.tenant?.name}
          </div>
        </div>

        <nav className="flex-1 flex flex-col px-2 py-4 gap-0.5">
          {navItems.map(({ href, label, icon }) => (
            <Link
              key={href}
              href={href}
              className={`sidebar-link${isActive(href) ? ' active' : ''}`}
            >
              <span className="text-base leading-none">{icon}</span>
              <span>{label}</span>
            </Link>
          ))}
        </nav>

        <div className="px-4 py-4 space-y-3" style={{ borderTop: '1px solid rgba(255,255,255,0.1)' }}>
          <div className="flex items-center justify-between">
            <span className="text-xs" style={{ color: 'rgba(255,255,255,0.5)' }}>테마</span>
            <ThemeToggle />
          </div>
          <div>
            <div className="text-sm truncate text-white">{user?.name}</div>
            <button
              onClick={() => setShowLogoutModal(true)}
              className="text-xs mt-0.5 transition-colors hover:text-white"
              style={{ color: 'rgba(255,255,255,0.5)' }}
            >
              로그아웃
            </button>
          </div>
        </div>
      </aside>

      {/* ── 모바일 상단 헤더 ── */}
      <header
        className="md:hidden fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-4 py-3 border-b border-gray-200 bg-white"
      >
        <Link href="/dashboard" className="text-base font-black tracking-tight" style={{ color: '#E8621A' }}>
          공사판
        </Link>
        <span className="text-xs text-gray-500">{user?.tenant?.name}</span>
      </header>

      {/* ── 모바일 하단 네비게이션 ── */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-50 flex items-stretch border-t border-gray-200 bg-white"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        {bottomNavItems.map(({ href, label, icon }) => (
          <Link
            key={href}
            href={href}
            className={`flex flex-1 flex-col items-center justify-center py-2 gap-0.5 text-[10px] font-medium transition-colors ${
              isActive(href) ? 'text-[#E8621A]' : 'text-gray-500'
            }`}
          >
            <span className="text-xl leading-none">{icon}</span>
            <span>{label}</span>
          </Link>
        ))}
        <button
          onClick={() => setMoreOpen((v) => !v)}
          className={`flex flex-1 flex-col items-center justify-center py-2 gap-0.5 text-[10px] font-medium transition-colors ${
            moreOpen ? 'text-[#E8621A]' : 'text-gray-500'
          }`}
        >
          <span className="text-xl leading-none">☰</span>
          <span>더보기</span>
        </button>
      </nav>

      {/* ── 더보기 오버레이 ── */}
      {moreOpen && (
        <>
          <div
            className="md:hidden fixed inset-0 z-40 bg-black/30"
            onClick={() => setMoreOpen(false)}
          />
          <div
            className="md:hidden fixed bottom-14 left-0 right-0 z-50 bg-white border-t border-gray-200 rounded-t-2xl shadow-xl"
          >
            <div className="px-5 py-4 border-b border-gray-100">
              <div className="text-sm font-semibold text-gray-900">{user?.tenant?.name}</div>
              <div className="text-xs text-gray-500 mt-0.5">{user?.name}</div>
            </div>
            <div className="p-3 grid grid-cols-3 gap-2">
              {[
                { href: '/workers', label: '작업자', icon: '👷' },
                { href: '/materials', label: '자재비', icon: '📦' },
                { href: '/settings', label: '설정', icon: '⚙️' },
              ].map(({ href, label, icon }) => (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setMoreOpen(false)}
                  className={`flex flex-col items-center gap-1.5 py-3 rounded-xl text-xs font-medium transition-colors ${
                    isActive(href) ? 'bg-orange-50 text-[#E8621A]' : 'bg-gray-50 text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  <span className="text-2xl leading-none">{icon}</span>
                  <span>{label}</span>
                </Link>
              ))}
            </div>
            <div className="px-4 pb-4">
              <button
                onClick={() => { setMoreOpen(false); setShowLogoutModal(true); }}
                className="w-full py-2.5 text-sm text-red-500 border border-red-200 rounded-xl hover:bg-red-50 transition-colors"
              >
                로그아웃
              </button>
            </div>
          </div>
        </>
      )}
    </>
  );
}
