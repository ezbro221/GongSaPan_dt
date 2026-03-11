'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import ThemeToggle from './ThemeToggle';

const navItems = [
  { href: '/dashboard', label: '대시보드', icon: '📊' },
  { href: '/sites', label: '현장', icon: '🏗️' },
  { href: '/workers', label: '작업자', icon: '👷' },
  { href: '/attendance', label: '출근 관리', icon: '📋' },
  { href: '/payroll', label: '급여', icon: '💰' },
  { href: '/materials', label: '자재비', icon: '📦' },
  { href: '/settings', label: '설정', icon: '⚙️' },
];

export default function Sidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();

  return (
    <aside
      className="w-56 min-h-screen flex flex-col shrink-0"
      style={{ backgroundColor: 'var(--sidebar-bg)' }}
    >
      {/* Logo */}
      <div className="px-5 py-5" style={{ borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
        <Link href="/dashboard" className="block text-lg font-black tracking-tight text-white hover:opacity-80 transition-opacity">
          공사판
        </Link>
        <div className="text-xs mt-0.5 truncate" style={{ color: 'rgba(255,255,255,0.5)' }}>
          {user?.tenant?.name}
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 flex flex-col px-2 py-4 gap-0.5">
        {navItems.map(({ href, label, icon }) => {
          const active = pathname === href || (href !== '/dashboard' && pathname.startsWith(href));
          return (
            <Link
              key={href}
              href={href}
              className={`sidebar-link${active ? ' active' : ''}`}
            >
              <span className="text-base leading-none">{icon}</span>
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Bottom */}
      <div className="px-4 py-4 space-y-3" style={{ borderTop: '1px solid rgba(255,255,255,0.1)' }}>
        <div className="flex items-center justify-between">
          <span className="text-xs" style={{ color: 'rgba(255,255,255,0.5)' }}>테마</span>
          <ThemeToggle />
        </div>
        <div>
          <div className="text-sm truncate text-white">{user?.name}</div>
          <button
            onClick={() => { if (window.confirm('로그아웃 하시겠습니까?')) logout(); }}
            className="text-xs mt-0.5 transition-colors hover:text-white"
            style={{ color: 'rgba(255,255,255,0.5)' }}
          >
            로그아웃
          </button>
        </div>
      </div>
    </aside>
  );
}
