'use client';

import { useTheme } from './ThemeProvider';

export default function ThemeToggle() {
  const { theme, toggle } = useTheme();

  return (
    <button
      onClick={toggle}
      title={theme === 'dark' ? '라이트 모드' : '다크 모드'}
      className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white/10 transition-colors text-base"
    >
      {theme === 'dark' ? '☀️' : '🌙'}
    </button>
  );
}
