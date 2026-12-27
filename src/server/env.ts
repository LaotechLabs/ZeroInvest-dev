/**
 * Typed Server Environment Loader for ZeroInvest Platform
 * Zero hardcoded secrets — reads from process.env with safe placeholder detection.
 */

function nonPlaceholder(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;
  if (trimmed.includes('your-project-ref') || trimmed.includes('your-supabase-')) {
    return undefined;
  }
  return trimmed;
}

export function getSupabaseUrl(): string | undefined {
  return nonPlaceholder(process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL);
}

export function getSupabaseAnonKey(): string | undefined {
  return nonPlaceholder(process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

export function getSupabaseServiceRoleKey(): string | undefined {
  return nonPlaceholder(process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export function hasLiveSupabaseConfig(): boolean {
  const url = getSupabaseUrl();
  const key = getSupabaseServiceRoleKey() || getSupabaseAnonKey();
  if (!url || !key) return false;
  return url.startsWith('https://') || url.startsWith('http://');
}

export function getZeroInvestMode(): 'dev' | 'prod' {
  const raw = process.env.ZEROINVEST_MODE?.trim().toLowerCase();
  if (raw === 'prod' || raw === 'production') return 'prod';
  if (raw === 'dev' || raw === 'development') return 'dev';
  if (process.env.OPENROUTER_FORCE_LIVE === 'true') return 'prod';
  if (process.env.ZEROINVEST_DEV_MODE === 'true' || process.env.DISABLE_OPENROUTER === 'true') {
    return 'dev';
  }
  return process.env.NODE_ENV === 'development' ? 'dev' : 'prod';
}

export function isOpenRouterDevMode(): boolean {
  return getZeroInvestMode() === 'dev';
}

export function getOpenRouterApiKey(): string | undefined {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key || key.startsWith('sk-or-v1-your-')) return undefined;
  return key;
}

export function getOpenRouterModel(): string {
  return process.env.OPENROUTER_MODEL || 'google/gemini-2.5-flash';
}

export function getDefaultCalIdUrl(): string {
  return process.env.DEFAULT_CAL_ID_URL || 'https://cal.id/divyam/discovery-call';
}

export const PRIMARY_ADMIN_EMAIL = 'divyam096@gmail.com';

export function getAdminEmails(): Set<string> {
  const raw = process.env.ADMIN_EMAILS || PRIMARY_ADMIN_EMAIL;
  const emails = raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  emails.push(PRIMARY_ADMIN_EMAIL);
  return new Set(emails);
}
