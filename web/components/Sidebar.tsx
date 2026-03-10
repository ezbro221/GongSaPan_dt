'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';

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
    <aside className="w-56 min-h-screen bg-gray-900 text-white flex flex-col">
      <div className="px-4 py-5 border-b border-gray-700">
        <div className="text-lg font-bold">공사판</div>
        <div className="text-xs text-gray-400 mt-0.5 truncate">{user?.tenant?.name}</div>
      </div>

      <nav className="flex-1 px-2 py-4 space-y-0.5">
        {navItems.map(({ href, label, icon }) => {
          const active = pathname === href || (href !== '/dashboard' && pathname.startsWith(href));
          return (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                active
                  ? 'bg-blue-600 text-white'
                  : 'text-gray-300 hover:bg-gray-800 hover:text-white'
              }`}
            >
              <span>{icon}</span>
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="px-4 py-4 border-t border-gray-700">
        <div className="text-sm text-gray-400 mb-1 truncate">{user?.name}</div>
        <button
          onClick={logout}
          className="text-xs text-gray-500 hover:text-white transition-colors"
        >
          로그아웃
        </button>
      </div>
    </aside>
  );
}
