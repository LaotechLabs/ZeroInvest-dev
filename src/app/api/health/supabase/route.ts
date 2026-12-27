import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import {
  getSupabaseAnonKey,
  getSupabaseServiceRoleKey,
  getSupabaseUrl,
  hasLiveSupabaseConfig,
} from '@/server/env';

export async function GET() {
  if (!hasLiveSupabaseConfig()) {
    return NextResponse.json({
      connected: false,
      mode: 'in-memory-fallback',
      message:
        'Supabase keys in .env.local are still placeholders. Add SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY to connect.',
    });
  }

  const url = getSupabaseUrl()!;
  const serviceRoleKey = getSupabaseServiceRoleKey();
  const key = serviceRoleKey ?? getSupabaseAnonKey()!;
  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const [offeringsRes, repsRes, settingsRes] = await Promise.all([
    supabase.from('offerings').select('id', { count: 'exact', head: true }),
    supabase.from('representatives').select('id', { count: 'exact', head: true }),
    supabase.from('platform_settings').select('id', { count: 'exact', head: true }),
  ]);

  if (offeringsRes.error || repsRes.error || settingsRes.error) {
    return NextResponse.json(
      {
        connected: false,
        mode: 'schema-missing-or-error',
        error:
          offeringsRes.error?.message ||
          repsRes.error?.message ||
          settingsRes.error?.message,
      },
      { status: 500 }
    );
  }

  return NextResponse.json({
    connected: true,
    mode: 'supabase-live',
    hasServiceRole: Boolean(serviceRoleKey),
    counts: {
      offerings: offeringsRes.count ?? 0,
      representatives: repsRes.count ?? 0,
      platform_settings: settingsRes.count ?? 0,
    },
  });
}
