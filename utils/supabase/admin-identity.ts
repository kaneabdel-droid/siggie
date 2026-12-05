import { createServerClient } from '@supabase/ssr'
import { cookies, headers } from 'next/headers'
import { cache } from 'react'
import type { NextRequest, NextResponse } from 'next/server'
import type { User } from '@supabase/supabase-js'
import {
  ADMIN_SESSION_COOKIE_NAME,
  isDembaDomainHost,
  verifyAdminSessionToken,
} from '@/lib/admin/session'

// Client Supabase dédié à l'identité admin partagée entre produits DembaSolution
// (SIGGIE, D-QUINCA, ...) — projet Supabase de SIGGIE (source d'identité admin
// commune), cookie à domaine .dembasolution.com pour qu'il soit lisible par tous
// les produits hébergés sous ce domaine. Distinct du client habituel de
// utils/supabase/server.ts, qui reste scopé aux données du produit courant.
function buildAdminCookieOptions(host?: string | null) {
  const onDembaDomain = isDembaDomainHost(host)
  const isLocal = Boolean(host && (host.startsWith('localhost') || host.startsWith('127.0.0.1')))
  return {
    name: 'sb-demba-admin',
    sameSite: 'lax' as const,
    secure: !isLocal,
    ...(onDembaDomain ? { domain: '.dembasolution.com' } : {}),
  }
}

// Pour Server Components / Server Actions.
export async function createAdminIdentityClient() {
  const cookieStore = await cookies()
  const hdrs = await headers()
  const host = hdrs.get('host')

  return createServerClient(
    process.env.ADMIN_IDENTITY_SUPABASE_URL!,
    process.env.ADMIN_IDENTITY_SUPABASE_ANON_KEY!,
    {
      cookieOptions: buildAdminCookieOptions(host),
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
            // Appelé depuis un Server Component : sans effet si le middleware
            // rafraîchit déjà la session (même contrat que utils/supabase/server.ts).
          }
        },
      },
    }
  )
}

// Vérifie d'abord le cookie de session SuperAdmin signé (local, 0 appel réseau,
// insensible aux rotations de refresh token lors des prefetches Next.js).
// Retombe sur Supabase Auth (sb-demba-admin) uniquement si le cookie signé est absent
// (ex: connexion SSO depuis un autre produit DembaSolution).
export const getSharedAdminUser = cache(async (): Promise<User | null> => {
  try {
    const cookieStore = await cookies()
    const sessionToken = cookieStore.get(ADMIN_SESSION_COOKIE_NAME)?.value
    const verified = await verifyAdminSessionToken(sessionToken)
    if (verified) {
      return {
        id: `superadmin:${verified.email}`,
        email: verified.email,
        aud: 'authenticated',
        app_metadata: {},
        user_metadata: {},
        created_at: new Date(verified.iat * 1000).toISOString(),
      } as User
    }
  } catch {
    // Poursuit vers la vérification Supabase SSO
  }

  try {
    const supabase = await createAdminIdentityClient()
    const { data: { user } } = await supabase.auth.getUser()
    return user
  } catch {
    return null
  }
})

// Pour le middleware — mêmes options de cookie, branchées sur request/response.
export function createAdminIdentityMiddlewareClient(
  request: NextRequest,
  response: NextResponse
) {
  if (!process.env.ADMIN_IDENTITY_SUPABASE_URL || !process.env.ADMIN_IDENTITY_SUPABASE_ANON_KEY) {
    return { auth: { getUser: async () => ({ data: { user: null }, error: null }) } } as any;
  }
  const host = request.headers.get('host')
  return createServerClient(
    process.env.ADMIN_IDENTITY_SUPABASE_URL!,
    process.env.ADMIN_IDENTITY_SUPABASE_ANON_KEY!,
    {
      cookieOptions: buildAdminCookieOptions(host),
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          )
        },
      },
    }
  )
}
