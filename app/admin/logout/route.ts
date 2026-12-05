import { NextResponse } from 'next/server'
import { createAdminIdentityClient } from '@/utils/supabase/admin-identity'
import { ADMIN_SESSION_COOKIE_NAME, isDembaDomainHost } from '@/lib/admin/session'

// Déconnexion explicite du superadmin : efface à la fois le cookie de session
// signé `demba_superadmin_session` ET le cookie SSO `sb-demba-admin`.
export async function GET(request: Request) {
  try {
    const supabase = await createAdminIdentityClient()
    await supabase.auth.signOut()
  } catch {
    // Poursuit l'effacement du cookie local même si Supabase échoue
  }

  const response = NextResponse.redirect(new URL('/admin/login', request.url))
  const host = request.headers.get('host')

  // Efface sur le host courant
  response.cookies.set(ADMIN_SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  })

  // Efface aussi sur .dembasolution.com si on est sur le domaine de prod
  if (isDembaDomainHost(host)) {
    response.cookies.set(ADMIN_SESSION_COOKIE_NAME, '', {
      httpOnly: true,
      sameSite: 'lax',
      secure: true,
      domain: '.dembasolution.com',
      path: '/',
      maxAge: 0,
    })
  }

  return response
}
