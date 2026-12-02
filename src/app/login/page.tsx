'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { signInWithUsername, isFirebaseConfigured } from '@/lib/firebase-client';

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await signInWithUsername(username, password);
      router.replace('/today');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid username or password.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0B0C0E] px-4">
      <div className="relative w-full max-w-sm rounded-xl border border-[#3A352A] bg-[#121418] p-8 shadow-2xl">
        <span className="pointer-events-none absolute top-2.5 left-2.5 h-3 w-3 border-t border-l border-[#C9A86A]/60" />
        <span className="pointer-events-none absolute top-2.5 right-2.5 h-3 w-3 border-t border-r border-[#C9A86A]/60" />
        <span className="pointer-events-none absolute bottom-2.5 left-2.5 h-3 w-3 border-b border-l border-[#C9A86A]/60" />
        <span className="pointer-events-none absolute right-2.5 bottom-2.5 h-3 w-3 border-r border-b border-[#C9A86A]/60" />

        <div className="mb-7 flex flex-col items-center text-center">
          <svg viewBox="0 0 48 48" className="mb-3 h-12 w-12 text-[#C9A86A]" fill="none">
            <circle cx="24" cy="24" r="20" stroke="currentColor" strokeWidth="1" />
            <rect x="10" y="10" width="28" height="28" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1" />
            <line x1="24" y1="4" x2="24" y2="44" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1" />
            <line x1="4" y1="24" x2="44" y2="24" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1" />
            <circle cx="24" cy="24" r="3" fill="currentColor" />
          </svg>
          <h1 className="font-display text-2xl font-semibold tracking-wide text-[#F2EFE9]">
            Cerebrium
          </h1>
          <p className="mt-0.5 font-mono text-[10px] tracking-[0.2em] text-[#9E9A90] uppercase">
            Investment Research Workstation
          </p>
        </div>

        {!isFirebaseConfigured() && (
          <div className="mb-4 rounded-lg border border-[#D99B38]/40 bg-[#D99B38]/10 p-3 text-xs text-[#D99B38]">
            Firebase client env vars are not configured yet.
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              className="mb-1.5 block font-mono text-[10px] tracking-widest text-[#9E9A90] uppercase"
              htmlFor="username"
            >
              Username
            </label>
            <input
              id="username"
              type="text"
              required
              autoComplete="username"
              placeholder="e.g. pankhil"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded-lg border border-[#23262E] bg-[#0B0C0E] px-3 py-2 text-sm text-[#F2EFE9] placeholder-[#69665F] focus:border-[#C9A86A] focus:outline-none"
            />
          </div>

          <div>
            <label
              className="mb-1.5 block font-mono text-[10px] tracking-widest text-[#9E9A90] uppercase"
              htmlFor="password"
            >
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-[#23262E] bg-[#0B0C0E] px-3 py-2 text-sm text-[#F2EFE9] placeholder-[#69665F] focus:border-[#C9A86A] focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-md border border-[#C85A5A]/40 bg-[#C85A5A]/10 px-3 py-2 text-xs text-[#E07A7A]">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-[#C9A86A] px-4 py-2 text-xs font-semibold tracking-wider text-[#0B0C0E] uppercase transition hover:bg-[#D8BA7E] disabled:opacity-50"
          >
            {submitting ? 'Entering Desk...' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
}
