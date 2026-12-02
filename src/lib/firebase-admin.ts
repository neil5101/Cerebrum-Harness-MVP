import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { NextRequest } from 'next/server';
import { firebaseEmailToUsername, getOptionalEnv, requireEnv } from '@/lib/env';

export interface AuthenticatedUser {
  uid: string;
  username: string;
  email: string | null;
}

export class UnauthorizedError extends Error {
  constructor(message = 'Unauthorized') {
    super(message);
    this.name = 'UnauthorizedError';
  }
}

let adminApp: App | null = null;

function getFirebaseAdminApp(): App {
  if (adminApp) return adminApp;
  const existing = getApps();
  if (existing.length > 0) {
    adminApp = existing[0]!;
    return adminApp;
  }

  const projectId = requireEnv('FIREBASE_PROJECT_ID');
  const clientEmail = requireEnv('FIREBASE_CLIENT_EMAIL');
  const privateKey = requireEnv('FIREBASE_PRIVATE_KEY').replace(/\\n/g, '\n');

  adminApp = initializeApp({
    credential: cert({ projectId, clientEmail, privateKey }),
  });
  return adminApp;
}

export interface TokenVerifier {
  verifyIdToken(token: string): Promise<{ uid: string; email?: string | null }>;
}

const defaultVerifier: TokenVerifier = {
  async verifyIdToken(token: string) {
    const app = getFirebaseAdminApp();
    const decoded = await getAuth(app).verifyIdToken(token);
    return { uid: decoded.uid, email: decoded.email ?? null };
  },
};

export function extractBearerToken(req: NextRequest | Request): string | null {
  const authHeader = req.headers.get('authorization');
  if (!authHeader) return null;
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  return match ? match[1]!.trim() : null;
}

export async function requireUser(
  req: NextRequest | Request,
  verifier: TokenVerifier = defaultVerifier
): Promise<AuthenticatedUser> {
  if (
    process.env.NODE_ENV !== 'production' &&
    getOptionalEnv('NEXT_PUBLIC_DEV_AUTH_BYPASS') === 'true'
  ) {
    return {
      uid: 'dev-pankhil',
      username: 'pankhil',
      email: 'pankhil@cerebrium.local',
    };
  }

  const token = extractBearerToken(req);
  if (!token) {
    throw new UnauthorizedError('Missing Bearer token');
  }

  try {
    const decoded = await verifier.verifyIdToken(token);
    return {
      uid: decoded.uid,
      username: firebaseEmailToUsername(decoded.email),
      email: decoded.email ?? null,
    };
  } catch {
    throw new UnauthorizedError('Invalid or expired Firebase ID token');
  }
}

export function assertResourceOwner(resourceUserId: string, requestingUserId: string): void {
  if (resourceUserId !== requestingUserId) {
    throw new UnauthorizedError('Forbidden: resource belongs to another user');
  }
}
