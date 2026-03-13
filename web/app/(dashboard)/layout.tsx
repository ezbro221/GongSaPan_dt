'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Cookies from 'js-cookie';
import Sidebar from '@/components/Sidebar';
import { useAuth } from '@/hooks/useAuth';
import { Toaster } from 'sonner';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading && !user && !Cookies.get('token')) {
      router.push('/');
    }
  }, [user, isLoading, router]);

  if (isLoading) return null;

  if (!user) return null;

  return (
    <>
      <Toaster position="top-right" richColors closeButton />
      <div className="flex min-h-screen">
        <Sidebar />
        <main className="flex-1 overflow-auto pt-12 md:pt-0 pb-16 md:pb-0">
          {children}
        </main>
      </div>
    </>
  );
}
