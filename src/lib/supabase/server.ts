import { createServerClient, type CookieOptions } from '@supabase/ssr';
import type { NextRequest, NextResponse } from 'next/server';
import type { AuthUserSession } from '@/contracts/domain';
import {
  getAdminEmails,
  getSupabaseAnonKey,
  getSupabaseUrl,
  hasLiveSupabaseConfig,
} from '@/server/env';

/**
 * Creates a request-scoped Supabase SSR client for Route Handlers.
 * Reads cookies from the incoming NextRequest and (optionally) writes refreshed
 * auth cookies to an outgoing NextResponse.
 */
export function createSupabaseRouteClient(req: NextRequest, res?: NextResponse) {
  const url = getSupabaseUrl();
  const anonKey = getSupabaseAnonKey();
  if (!url || !anonKey || !hasLiveSupabaseConfig()) {
    return null;
  }

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return req.cookies.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
        if (!res) return;
        cookiesToSet.forEach(({ name, value, options }) => {
          res.cookies.set(name, value, options);
        });
      },
    },
  });
}

/**
 * Verifies the current Supabase Auth user on the server via `auth.getUser()`.
 * Never trusts unverified client-supplied email/user_id or user_metadata for admin checks.
 */
export async function getVerifiedSupabaseSession(
  req: NextRequest
): Promise<AuthUserSession | null> {
  const supabase = createSupabaseRouteClient(req);
  if (!supabase) return null;

  try {
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user || !user.email) {
      return null;
    }

    const email = user.email.trim().toLowerCase();
    const displayName =
      (typeof user.user_metadata?.full_name === 'string' && user.user_metadata.full_name.trim()) ||
      (typeof user.user_metadata?.name === 'string' && user.user_metadata.name.trim()) ||
      email.split('@')[0];

    return {
      id: user.id,
      email,
      name: displayName,
      isAdmin: getAdminEmails().has(email),
    };
  } catch {
    return null;
  }
}
