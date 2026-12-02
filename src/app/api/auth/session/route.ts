import { NextRequest, NextResponse } from 'next/server';
import { requireUser, UnauthorizedError } from '@/lib/firebase-admin';
import { ensureUserRecord } from '@/lib/supabase-admin';

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser(req);
    await ensureUserRecord(user);
    return NextResponse.json({ user });
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: err.message }, { status: 401 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Session error' },
      { status: 500 }
    );
  }
}
