export interface ServerEnv {
  supabaseUrl: string;
  supabaseServiceRoleKey: string;
  geminiApiKey: string;
  geminiModel: string;
  exaApiKey: string;
  firebaseProjectId: string;
  firebaseClientEmail: string;
  firebasePrivateKey: string;
  lsegApiBaseUrl?: string;
  lsegApiKey?: string;
  devAuthBypass: boolean;
}

export function getOptionalEnv(name: string): string | undefined {
  const val = process.env[name]?.trim();
  return val && val.length > 0 ? val : undefined;
}

export function requireEnv(name: string): string {
  const val = getOptionalEnv(name);
  if (!val) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return val;
}

export function getGeminiModel(): string {
  return getOptionalEnv('GEMINI_MODEL') ?? 'gemini-3.8-flash';
}

export function getUsernameEmailDomain(): string {
  return getOptionalEnv('NEXT_PUBLIC_USERNAME_EMAIL_DOMAIN') ?? 'cerebrium.local';
}

export function usernameToFirebaseEmail(username: string): string {
  const cleaned = username.trim().toLowerCase();
  if (cleaned.includes('@')) {
    return cleaned;
  }
  const safe = cleaned.replace(/[^a-z0-9._-]/g, '');
  if (!safe) {
    throw new Error('Username must contain letters or numbers.');
  }
  return `${safe}@${getUsernameEmailDomain()}`;
}

export function firebaseEmailToUsername(email?: string | null): string {
  if (!email) return 'user';
  const [local] = email.split('@');
  return local || email;
}

export function validateProductionEnv(): { ok: boolean; missing: string[] } {
  const required = [
    'SUPABASE_URL',
    'SUPABASE_SERVICE_ROLE_KEY',
    'GEMINI_API_KEY',
    'EXA_API_KEY',
    'FIREBASE_PROJECT_ID',
    'FIREBASE_CLIENT_EMAIL',
    'FIREBASE_PRIVATE_KEY',
    'NEXT_PUBLIC_FIREBASE_API_KEY',
    'NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN',
    'NEXT_PUBLIC_FIREBASE_PROJECT_ID',
  ];
  const missing = required.filter((k) => !getOptionalEnv(k));
  return { ok: missing.length === 0, missing };
}
