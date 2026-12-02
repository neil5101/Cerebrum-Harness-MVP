import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { requireEnv } from '@/lib/env';
import type { AuthenticatedUser } from '@/lib/firebase-admin';

let cachedClient: SupabaseClient | null = null;

export function getSupabaseAdmin(): SupabaseClient {
  if (cachedClient) return cachedClient;
  const url = requireEnv('SUPABASE_URL');
  const serviceKey = requireEnv('SUPABASE_SERVICE_ROLE_KEY');
  cachedClient = createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
  return cachedClient;
}

export async function ensureUserRecord(user: AuthenticatedUser): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('users').upsert(
    {
      firebase_uid: user.uid,
      username: user.username,
      display_name: user.username,
    },
    { onConflict: 'firebase_uid' }
  );
  if (error) {
    throw new Error(`Failed to upsert user profile: ${error.message}`);
  }
}
