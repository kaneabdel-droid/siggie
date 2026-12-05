import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { isAdminEmail } from '@/lib/admin/auth'
import {
  ADMIN_SESSION_COOKIE_NAME,
  createAdminSessionToken,
  getAdminSessionCookieOptions,
  isDembaDomainHost,
} from '@/lib/admin/session'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function safeNextUrl(next: string | null | undefined): string {
  if (!next) return '/admin'
  if (next.startsWith('/') && !next.startsWith('//')) return next
  try {
    const url = new URL(next)
    if (url.hostname === 'dembasolution.com' || url.hostname.endsWith('.dembasolution.com')) {
      return url.toString()
    }
  } catch {
    // ignore invalid URL
  }
  return '/admin'
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null)
    const email = String(body?.email || '').trim()
    const password = String(body?.password || '')
    const next = safeNextUrl(body?.next)

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Veuillez renseigner votre adresse e-mail et votre mot de passe.' },
        { status: 400 }
      )
    }

    const host = request.headers.get('host')
    const onDembaDomain = isDembaDomainHost(host)
    const isLocal = Boolean(host && (host.startsWith('localhost') || host.startsWith('127.0.0.1')))

    const supabaseUrl = process.env.ADMIN_IDENTITY_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL!
    const supabaseAnonKey =
      process.env.ADMIN_IDENTITY_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

    const cookiesToApply: Array<{ name: string; value: string; options: any }> = []

    const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
      cookieOptions: {
        name: 'sb-demba-admin',
        sameSite: 'lax',
        secure: !isLocal,
        ...(onDembaDomain ? { domain: '.dembasolution.com' } : {}),
      },
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach((c) => cookiesToApply.push(c))
        },
      },
    })

    const { data, error } = await supabase.auth.signInWithPassword({ email, password })

    if (error) {
      const message =
        error.code === 'invalid_credentials'
          ? 'Identifiant ou mot de passe incorrect'
          : `Connexion impossible : ${error.message}${error.code ? ` (${error.code})` : ''}`
      return NextResponse.json({ error: message }, { status: 401 })
    }

    if (!isAdminEmail(data.user?.email)) {
      await supabase.auth.signOut().catch(() => {})
      return NextResponse.json(
        { error: "Ce compte n'a pas accès à l'administration." },
        { status: 403 }
      )
    }

    const sessionToken = await createAdminSessionToken(data.user!.email!)
    const response = NextResponse.json({ success: true, next })

    // Applique les cookies SSO Supabase
    for (const { name, value, options } of cookiesToApply) {
      response.cookies.set(name, value, options)
    }

    // Pose le cookie de session SuperAdmin signé (30 jours, jusqu'à déconnexion explicite)
    response.cookies.set(
      ADMIN_SESSION_COOKIE_NAME,
      sessionToken,
      getAdminSessionCookieOptions(host)
    )

    return response
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erreur serveur lors de la connexion.' },
      { status: 500 }
    )
  }
}
