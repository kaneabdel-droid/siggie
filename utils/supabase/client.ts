import { createBrowserClient } from '@supabase/ssr'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createLocalSupabaseBrowserClient } from '@/lib/local-engine/client-proxy'
import { createNeonBrowserClient } from '@/lib/neon-engine/client-proxy'

export function createClient(): SupabaseClient<any, 'public', any> {
  if (process.env.NEXT_PUBLIC_DEMBA_LOCAL_MODE === '1') {
    return createLocalSupabaseBrowserClient() as unknown as SupabaseClient<any, 'public', any>
  }
  if (process.env.NEXT_PUBLIC_USE_NEON === '1') {
    return createNeonBrowserClient() as unknown as SupabaseClient<any, 'public', any>
  }
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}
