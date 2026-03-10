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
      className="w-56 min-h-screen flex flex-col"
      style={{ backgroundColor: 'var(--sidebar-bg)', color: 'var(--sidebar-text)' }}
    >
      {/* Logo */}
      <div className="px-5 py-5 border-b border-white/10">
        <div className="text-lg font-black tracking-tight" style={{ color: '#ffffff' }}>공사판</div>
        <div className="text-xs mt-0.5 truncate" style={{ color: 'var(--sidebar-text)', opacity: 0.6 }}>
          {user?.tenant?.name}
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-2 py-4 space-y-0.5">
        {navItems.map(({ href, label, icon }) => {
          const active = pathname === href || (href !== '/dashboard' && pathname.startsWith(href));
          return (
            <Link
              key={href}
              href={href}
              className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors"
              style={
                active
                  ? { backgroundColor: 'var(--sidebar-active)', color: '#ffffff', fontWeight: 600 }
                  : { color: 'var(--sidebar-text)' }
              }
              onMouseEnter={(e) => {
                if (!active) (e.currentTarget as HTMLElement).style.backgroundColor = 'var(--sidebar-hover)';
              }}
              onMouseLeave={(e) => {
                if (!active) (e.currentTarget as HTMLElement).style.backgroundColor = 'transparent';
              }}
            >
              <span>{icon}</span>
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Bottom: theme toggle + user */}
      <div className="px-4 py-4 border-t border-white/10 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs" style={{ color: 'var(--sidebar-text)', opacity: 0.7 }}>테마</span>
          <ThemeToggle />
        </div>
        <div>
          <div className="text-sm truncate" style={{ color: 'var(--sidebar-text)' }}>{user?.name}</div>
          <button
            onClick={logout}
            className="text-xs transition-colors hover:text-white mt-0.5"
            style={{ color: 'var(--sidebar-text)', opacity: 0.6 }}
          >
            로그아웃
          </button>
        </div>
      </div>
    </aside>
  );
}
