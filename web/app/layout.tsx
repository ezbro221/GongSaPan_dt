import type { Metadata } from 'next';
import './globals.css';
import { Providers } from '@/lib/providers';
import ThemeProvider from '@/components/ThemeProvider';

export const metadata: Metadata = {
  title: '공사판 - 건설현장 관리',
  description: '건설현장 통합 관리 솔루션',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" suppressHydrationWarning>
      <body className="antialiased">
        <ThemeProvider>
          <Providers>{children}</Providers>
        </ThemeProvider>
      </body>
    </html>
  );
}
