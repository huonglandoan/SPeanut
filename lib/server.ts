import { createServerClient } from '@supabase/ssr';
import type { User } from '@supabase/supabase-js';
import { cookies, headers } from 'next/headers';

function isValidSupabaseConfig(url: string | null, key: string | null): boolean {
  if (!url || !key) return false;
  const trimmedUrl = url.trim();
  const trimmedKey = key.trim();
  if (!trimmedKey.startsWith('eyJ') || trimmedKey.split('.').length !== 3) {
    return false;
  }
  try {
    const parsed = new URL(trimmedUrl);
    const host = parsed.hostname.toLowerCase();
    const isHttpsSupabase = parsed.protocol === 'https:' && host.endsWith('.supabase.co');
    const isLocalDev =
      process.env.NODE_ENV !== 'production' &&
      (host === 'localhost' || host === '127.0.0.1');
    return isHttpsSupabase || isLocalDev;
  } catch {
    return false;
  }
}

export async function createClient() {
  let url = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
  let anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'eyJplaceholder';

  try {
    const reqHeaders = await headers();
    const customUrl = reqHeaders.get('x-supabase-url');
    const customAnonKey = reqHeaders.get('x-supabase-anon-key');
    if (isValidSupabaseConfig(customUrl, customAnonKey)) {
      url = customUrl!.trim();
      anonKey = customAnonKey!.trim();
    }
  } catch {
    // Falls back to defaults during build or non-request execution
  }

  const cookieStore = await cookies();

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {}
      },
    },
  });
}

export function extractGoogleUserMetadata(user: User): {
  fullName: string;
  avatar: string | null;
} {
  const meta = (user.user_metadata || {}) as Record<string, unknown>;
  const rawName = String(meta.full_name || meta.name || '').trim();
  const rawAvatar = String(meta.avatar_url || meta.picture || '').trim();
  return {
    fullName: rawName || user.email?.split('@')[0] || 'User',
    avatar: rawAvatar || null,
  };
}

export async function ensureUserProfileExists(
  supabaseServer: Awaited<ReturnType<typeof createClient>>,
  user: User | null
) {
  if (!user) return;
  try {
    const { fullName, avatar } = extractGoogleUserMetadata(user);
    const { data: profile, error } = await supabaseServer
      .from('users')
      .select('id, full_name, avatar')
      .eq('id', user.id)
      .maybeSingle();

    if (!profile && !error) {
      const { error: insertError } = await supabaseServer.from('users').insert({
        id: user.id,
        email: user.email,
        full_name: fullName,
        avatar,
      });
      if (insertError) {
        console.error('[auth-sync] Lỗi tự động tạo profile:', insertError);
      }
      return;
    }

    if (profile) {
      const emailPrefix = user.email?.split('@')[0] || '';
      const updates: Record<string, unknown> = {};
      if (!profile.avatar && avatar) updates.avatar = avatar;
      if (
        (!profile.full_name || profile.full_name === emailPrefix || profile.full_name === 'User') &&
        fullName &&
        fullName !== emailPrefix
      ) {
        updates.full_name = fullName;
      }
      if (Object.keys(updates).length > 0) {
        await supabaseServer.from('users').update(updates).eq('id', user.id);
      }
    }
  } catch (err) {
    console.error('[auth-sync] Không thể đồng bộ profile người dùng:', err);
  }
}

export async function getAuthenticatedUserId() {
  const supabaseServer = await createClient();
  const {
    data: { user },
  } = await supabaseServer.auth.getUser();
  return user?.id || null;
}
