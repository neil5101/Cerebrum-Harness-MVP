'use client';

import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword, signOut, type Auth } from 'firebase/auth';

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export function isFirebaseConfigured(): boolean {
  return Boolean(firebaseConfig.apiKey && firebaseConfig.authDomain && firebaseConfig.projectId);
}

let cachedApp: FirebaseApp | null = null;

export function getFirebaseClientAuth(): Auth {
  if (!isFirebaseConfigured()) {
    throw new Error(
      'Firebase client environment variables are not configured. Set NEXT_PUBLIC_FIREBASE_* in .env.local.'
    );
  }
  if (!cachedApp) {
    cachedApp = getApps().length > 0 ? getApps()[0]! : initializeApp(firebaseConfig);
  }
  return getAuth(cachedApp);
}

export function usernameToClientEmail(username: string): string {
  const cleaned = username.trim().toLowerCase();
  if (cleaned.includes('@')) return cleaned;
  const domain = process.env.NEXT_PUBLIC_USERNAME_EMAIL_DOMAIN || 'cerebrium.local';
  return `${cleaned}@${domain}`;
}

export async function signInWithUsername(username: string, password: string) {
  const auth = getFirebaseClientAuth();
  const email = usernameToClientEmail(username);
  return signInWithEmailAndPassword(auth, email, password);
}

export async function signOutUser() {
  if (!isFirebaseConfigured()) return;
  const auth = getFirebaseClientAuth();
  await signOut(auth);
}
