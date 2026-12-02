'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';
import { DeskNav } from '@/components/DeskNav';

export default function DeskLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    }
  }, [loading, user, router]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#090b0f] text-sm text-[#9aa4b6]">
        Loading Cerebrium workspace...
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="min-h-screen bg-[#090b0f]">
      <DeskNav />
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">{children}</main>
    </div>
  );
}
