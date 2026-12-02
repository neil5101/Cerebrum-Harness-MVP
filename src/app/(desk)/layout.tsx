'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';
import { DeskNav } from '@/components/DeskNav';
import { AstrolabePulseLoader } from '@/components/RenaissanceLoaders';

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
      <div className="flex min-h-screen items-center justify-center">
        <AstrolabePulseLoader label="OPENING CEREBRIUM WORKSPACE" />
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="min-h-screen">
      <DeskNav />
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">{children}</main>
    </div>
  );
}
