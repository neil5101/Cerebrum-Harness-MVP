'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Activity, Newspaper, Scale, LogOut } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';

const TABS = [
  { href: '/today', label: 'Today', icon: Newspaper },
  { href: '/monitor', label: 'Monitor', icon: Activity },
  { href: '/council', label: 'Council', icon: Scale },
] as const;

export function DeskNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();

  async function handleLogout() {
    await logout();
    router.replace('/login');
  }

  return (
    <header className="sticky top-0 z-30 border-b border-[#232a37] bg-[#090b0f]/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link href="/today" className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-sky-500/15 text-xs font-bold tracking-wider text-sky-400 ring-1 ring-sky-500/30">
              CB
            </span>
            <span className="text-sm font-semibold tracking-tight text-white">Cerebrium</span>
          </Link>

          <nav className="flex items-center gap-1" aria-label="Workspace">
            {TABS.map(({ href, label, icon: Icon }) => {
              const active = pathname === href || pathname.startsWith(`${href}/`);
              return (
                <Link
                  key={href}
                  href={href}
                  className={`flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[#171c26] text-white ring-1 ring-[#2a3344]'
                      : 'text-[#9aa4b6] hover:bg-[#11151d] hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {user && (
            <span className="rounded-full bg-[#11151d] px-2.5 py-1 text-xs font-medium text-[#9aa4b6] ring-1 ring-[#232a37]">
              @{user.username}
            </span>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-[#9aa4b6] hover:bg-[#171c26] hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
}
