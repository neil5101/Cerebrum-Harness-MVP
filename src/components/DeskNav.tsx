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
    <header className="sticky top-0 z-30 border-b border-[#23262e] bg-[#0b0c0e]/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-7">
          <Link href="/today" className="flex items-center gap-2.5">
            {/* Minimalist Renaissance Vitruvian Emblem */}
            <svg viewBox="0 0 28 28" className="h-7 w-7 text-[#C9A86A]" fill="none">
              <circle cx="14" cy="14" r="12" stroke="currentColor" strokeWidth="1" />
              <rect x="6.5" y="6.5" width="15" height="15" stroke="currentColor" strokeOpacity="0.65" strokeWidth="1" />
              <circle cx="14" cy="14" r="2" fill="currentColor" />
            </svg>
            <span className="font-display text-lg font-semibold tracking-wide text-[#F2EFE9]">
              Cerebrium
            </span>
          </Link>

          <nav className="flex items-center gap-1" aria-label="Workspace">
            {TABS.map(({ href, label, icon: Icon }) => {
              const active = pathname === href || pathname.startsWith(`${href}/`);
              return (
                <Link
                  key={href}
                  href={href}
                  className={`flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-medium tracking-wide transition-colors ${
                    active
                      ? 'border border-[#3A352A] bg-[#14161B] text-[#C9A86A]'
                      : 'text-[#9E9A90] hover:bg-[#121418] hover:text-[#F2EFE9]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {user && (
            <span className="rounded-full border border-[#23262E] bg-[#121418] px-2.5 py-1 font-mono text-[11px] text-[#9E9A90]">
              @{user.username}
            </span>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-[#9E9A90] hover:bg-[#121418] hover:text-[#F2EFE9]"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
}
