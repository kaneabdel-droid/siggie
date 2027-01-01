import { createServerClient } from '@supabase/ssr'
import type { SupabaseClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { createLocalSupabaseServerClient } from '@/lib/local-engine/query-engine'
import { createNeonClient } from '@/lib/neon-engine/pg-client'
import { isNeonMode } from '@/lib/neon-engine/session'

export async function createClient(): Promise<SupabaseClient<any, 'public', any>> {
  if (process.env.DEMBA_LOCAL_MODE === '1') {
    return createLocalSupabaseServerClient() as unknown as SupabaseClient<any, 'public', any>
  }
  if (isNeonMode()) {
    return createNeonClient() as unknown as SupabaseClient<any, 'public', any>
  }
  const cookieStore = await cookies()

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {
            // The `setAll` method was called from a Server Component.
            // This can be ignored if you have middleware refreshing
            // user sessions.
          }
        },
      },
    }
  )
}
