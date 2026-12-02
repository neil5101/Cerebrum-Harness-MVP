'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  getFirebaseClientAuth,
  isFirebaseConfigured,
  signOutUser,
} from '@/lib/firebase-client';

interface AuthContextValue {
  user: { uid: string; username: string } | null;
  loading: boolean;
  authFetch: (input: string, init?: RequestInit) => Promise<Response>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const DEV_BYPASS = process.env.NEXT_PUBLIC_DEV_AUTH_BYPASS === 'true';

function extractUsername(fbUser: User): string {
  const email = fbUser.email ?? '';
  return email.includes('@') ? email.split('@')[0]! : fbUser.uid.slice(0, 8);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [fbUser, setFbUser] = useState<User | null>(null);
  const [user, setUser] = useState<{ uid: string; username: string } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (DEV_BYPASS) {
      setUser({ uid: 'dev-pankhil', username: 'pankhil' });
      setLoading(false);
      return;
    }

    if (!isFirebaseConfigured()) {
      setLoading(false);
      return;
    }

    const auth = getFirebaseClientAuth();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setFbUser(nextUser);
      if (nextUser) {
        const mapped = { uid: nextUser.uid, username: extractUsername(nextUser) };
        setUser(mapped);
        try {
          const token = await nextUser.getIdToken();
          await fetch('/api/auth/session', {
            headers: { Authorization: `Bearer ${token}` },
          });
        } catch {
          // Non-fatal on initial mount
        }
      } else {
        setUser(null);
      }
      setLoading(false);
    });

    return () => unsub();
  }, []);

  const authFetch = useCallback(
    async (input: string, init?: RequestInit): Promise<Response> => {
      const headers = new Headers(init?.headers);
      if (!headers.has('Content-Type') && init?.body && typeof init.body === 'string') {
        headers.set('Content-Type', 'application/json');
      }
      if (!DEV_BYPASS && fbUser) {
        const token = await fbUser.getIdToken();
        headers.set('Authorization', `Bearer ${token}`);
      }
      return fetch(input, { ...init, headers });
    },
    [fbUser]
  );

  const logout = useCallback(async () => {
    if (!DEV_BYPASS) {
      await signOutUser();
    }
    setUser(null);
    setFbUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, authFetch, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
