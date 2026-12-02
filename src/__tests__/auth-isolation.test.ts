import { describe, expect, it } from 'vitest';
import { usernameToFirebaseEmail } from '@/lib/env';
import { assertResourceOwner, requireUser, UnauthorizedError } from '@/lib/firebase-admin';

describe('Firebase Username Auth & Ownership Isolation Seam', () => {
  it('maps short usernames deterministically to Firebase email format', () => {
    expect(usernameToFirebaseEmail('Pankhil')).toBe('pankhil@cerebrium.local');
    expect(usernameToFirebaseEmail('neil@firm.com')).toBe('neil@firm.com');
  });

  it('rejects unauthenticated requests without a Bearer token', async () => {
    const req = new Request('http://localhost/api/monitors');
    await expect(
      requireUser(req, {
        verifyIdToken: async () => ({ uid: 'u1', email: 'pankhil@cerebrium.local' }),
      })
    ).rejects.toThrow(UnauthorizedError);
  });

  it('extracts authenticated user and blocks cross-user resource access', async () => {
    const req = new Request('http://localhost/api/monitors', {
      headers: { Authorization: 'Bearer valid-token' },
    });
    const user = await requireUser(req, {
      verifyIdToken: async () => ({ uid: 'uid-pankhil', email: 'pankhil@cerebrium.local' }),
    });
    expect(user.uid).toBe('uid-pankhil');
    expect(user.username).toBe('pankhil');

    expect(() => assertResourceOwner('uid-other', user.uid)).toThrow(UnauthorizedError);
    expect(() => assertResourceOwner('uid-pankhil', user.uid)).not.toThrow();
  });
});
