import { createServerClient } from '@supabase/ssr'
import { neon } from '@neondatabase/serverless'
import { NextResponse, type NextRequest } from 'next/server'
import { isAdminEmail } from '@/lib/admin/auth'
import {
  ADMIN_SESSION_COOKIE_NAME,
  createAdminSessionToken,
  getAdminSessionCookieOptions,
  isDembaDomainHost,
  verifyAdminSessionToken,
} from '@/lib/admin/session'
import { firstAllowedPath, hasPermission, moduleForPath, type PermissionMap } from '@/lib/permissions'
import {
  NEON_SESSION_COOKIE,
  getNeonDatabaseUrl,
  isNeonMode,
  verifyNeonSession,
} from '@/lib/neon-engine/session'


async function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      promise,
      new Promise<T>((resolve) => {
        timer = setTimeout(() => resolve(fallback), ms)
      }),
    ])
  } catch {
    return fallback
  } finally {
    if (timer) clearTimeout(timer)
  }
}

function createAdminIdentityMiddlewareClient(
  request: NextRequest,
  response: NextResponse
) {
  if (!process.env.ADMIN_IDENTITY_SUPABASE_URL || !process.env.ADMIN_IDENTITY_SUPABASE_ANON_KEY) {
    return { auth: { getUser: async () => ({ data: { user: null }, error: null }) } } as any;
  }
  const host = request.headers.get('host')
  const onDembaDomain = isDembaDomainHost(host)
  const isLocal = Boolean(host && (host.startsWith('localhost') || host.startsWith('127.0.0.1')))
  return createServerClient(
    process.env.ADMIN_IDENTITY_SUPABASE_URL!,
    process.env.ADMIN_IDENTITY_SUPABASE_ANON_KEY!,
    {
      cookieOptions: {
        name: 'sb-demba-admin',
        sameSite: 'lax' as const,
        secure: !isLocal,
        ...(onDembaDomain ? { domain: '.dembasolution.com' } : {}),
      },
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

export async function updateSession(request: NextRequest) {
  // En mode local autonome (SIGGIE Local), aucune redirection vers Supabase distant :
  // la racine `/` mène directement au tableau de bord `/dashboard`.
  if (process.env.DEMBA_LOCAL_MODE === '1') {
    if (request.nextUrl.pathname === '/' || request.nextUrl.pathname === '/login') {
      const url = request.nextUrl.clone()
      url.pathname = '/dashboard'
      return NextResponse.redirect(url)
    }
    return NextResponse.next({ request })
  }

  let supabaseResponse = NextResponse.next({
    request,
  })

  const { pathname } = request.nextUrl
  const host = request.headers.get('host') || ''

  // Mode Neon Postgres (sans Supabase Cloud)
  if (isNeonMode()) {
    if (
      pathname.startsWith('/api/webhooks') ||
      pathname.startsWith('/api/cron') ||
      pathname.startsWith('/api/admin') ||
      pathname.startsWith('/api/checkout/local') ||
      pathname.startsWith('/api/pg-db') ||
      pathname.startsWith('/api/pg-files') ||
      pathname.startsWith('/downloads') ||
      pathname.startsWith('/local-app') ||
      pathname === '/sw.js' ||
      pathname === '/manifest.json' ||
      pathname === '/admin/login' ||
      pathname === '/admin/logout'
    ) {
      return supabaseResponse
    }

    if (pathname.startsWith('/admin')) {
      const signedToken = request.cookies.get(ADMIN_SESSION_COOKIE_NAME)?.value
      const verifiedSession = await verifyAdminSessionToken(signedToken)
      if (verifiedSession && isAdminEmail(verifiedSession.email)) {
        return supabaseResponse
      }
      const url = request.nextUrl.clone()
      url.pathname = '/admin/login'
      url.search = pathname === '/admin' ? '' : `?next=${encodeURIComponent(pathname + request.nextUrl.search)}`
      return NextResponse.redirect(url)
    }

    if (pathname === '/' && (host.startsWith('siggie.') || host === 'siggie.dembasolution.com')) {
      const url = request.nextUrl.clone()
      url.pathname = '/decouvrir-siggie'
      return NextResponse.redirect(url)
    }

    const isPublicNeon =
      pathname === '/' ||
      pathname.startsWith('/login') ||
      pathname.startsWith('/signup') ||
      pathname.startsWith('/forgot-password') ||
      pathname.startsWith('/update-password') ||
      pathname.startsWith('/auth') ||
      pathname.startsWith('/decouvrir-siggie') ||
      pathname.startsWith('/guide') ||
      pathname.startsWith('/tarifs') ||
      pathname.startsWith('/recherche-medicament') ||
      pathname.startsWith('/api/super-admin') ||
      pathname.startsWith('/api/local-bridge') ||
      pathname === '/checkout'

    const neonToken = request.cookies.get(NEON_SESSION_COOKIE)?.value
    const neonSession = await verifyNeonSession(neonToken)

    if (!neonSession && !isPublicNeon) {
      const url = request.nextUrl.clone()
      url.pathname = '/login'
      url.search = ''
      url.searchParams.set('next', pathname + request.nextUrl.search)
      return NextResponse.redirect(url)
    }

    const exemptNeon =
      pathname.startsWith('/abonnement') ||
      pathname.startsWith('/checkout') ||
      pathname.startsWith('/logout') ||
      pathname.startsWith('/update-password') ||
      pathname.startsWith('/auth')

    if (neonSession && !exemptNeon) {
      const sql = neon(getNeonDatabaseUrl())
      const rows = (await withTimeout(
        sql.query(
          `SELECT u.role, u.permissions, g.essai_expire_le, g.compte_verrouille
           FROM public.utilisateurs u
           LEFT JOIN public.gies g ON g.id = u.gie_id
           WHERE u.id = $1 LIMIT 1`,
          [neonSession.sub]
        ),
        3500,
        [] as any[]
      )) as any[]
      const u = rows[0]
      if (u) {
        const essaiExpire = u.essai_expire_le ? new Date(u.essai_expire_le) < new Date() : false
        if (u.compte_verrouille || essaiExpire) {
          const url = request.nextUrl.clone()
          url.pathname = '/abonnement'
          url.searchParams.set('essai_expire', '1')
          return NextResponse.redirect(url)
        }
        const moduleKey = moduleForPath(pathname)
        if (moduleKey) {
          const role = u.role as string | undefined
          const permissions = (u.permissions as PermissionMap | null) ?? null
          if (!hasPermission(role, permissions, moduleKey, 'read')) {
            const url = request.nextUrl.clone()
            url.pathname = firstAllowedPath(role, permissions)
            url.search = ''
            if (url.pathname !== pathname) return NextResponse.redirect(url)
          }
        }
      }
    }

    return supabaseResponse
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!supabaseUrl || !supabaseAnonKey) {
    return supabaseResponse
  }

  const supabase = createServerClient(
    supabaseUrl,
    supabaseAnonKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // IMPORTANT: Avoid writing any logic between createServerClient and
  // supabase.auth.getUser(). A simple mistake could make it very hard to debug
  // issues with users being randomly logged out.

  // Les webhooks des prestataires de paiement (Bictorys, Moneroo, Chariow) et le cron
  // de réconciliation appellent ces routes serveur-à-serveur sans session utilisateur :
  // elles ne doivent jamais être redirigées vers /login, sous peine de casser la
  // confirmation des paiements (elles ont leur propre vérification de secret).
  if (
    pathname.startsWith('/api/webhooks') ||
    pathname.startsWith('/api/cron') ||
    pathname.startsWith('/api/admin') ||
    pathname.startsWith('/api/checkout/local') ||
    pathname.startsWith('/downloads') ||
    pathname.startsWith('/local-app') ||
    pathname === '/sw.js' ||
    pathname === '/manifest.json'
  ) {
    return supabaseResponse
  }

  // /admin/login et /admin/logout : jamais soumis aux redirections ci-dessous.
  if (pathname === '/admin/login' || pathname === '/admin/logout') {
    return supabaseResponse
  }

  // Espace admin plateforme : traité AVANT l'appel supabase.auth.getUser() client GIE
  // pour une navigation instantanée sans appel réseau inutile.
  // 1. Vérifie d'abord le cookie signé persistant `demba_superadmin_session` (local, < 1 ms).
  // 2. Sinon, vérifie le cookie SSO `sb-demba-admin` via Supabase et émet automatiquement
  //    `demba_superadmin_session` pour que toutes les navigations suivantes soient libres.
  if (pathname.startsWith('/admin')) {
    const signedToken = request.cookies.get(ADMIN_SESSION_COOKIE_NAME)?.value
    const verifiedSession = await verifyAdminSessionToken(signedToken)
    if (verifiedSession && isAdminEmail(verifiedSession.email)) {
      return supabaseResponse
    }

    let adminUser = null
    try {
      const adminRes: any = await withTimeout(
        createAdminIdentityMiddlewareClient(request, supabaseResponse).auth.getUser(),
        4000,
        { data: { user: null } }
      )
      adminUser = adminRes?.data?.user ?? null
    } catch {
      adminUser = null
    }

    if (isAdminEmail(adminUser?.email)) {
      try {
        const newToken = await createAdminSessionToken(adminUser.email)
        const host = request.headers.get('host')
        supabaseResponse.cookies.set(
          ADMIN_SESSION_COOKIE_NAME,
          newToken,
          getAdminSessionCookieOptions(host)
        )
      } catch {
        // Ignore si secret absent, la session Supabase reste valide
      }
      return supabaseResponse
    }

    const url = request.nextUrl.clone()
    url.pathname = '/admin/login'
    url.search = pathname === '/admin' ? '' : `?next=${encodeURIComponent(pathname + request.nextUrl.search)}`
    return NextResponse.redirect(url)
  }

  // Redirection dédiée pour le sous-domaine siggie.dembasolution.com :
  // Accéder à la racine mène directement sur la page d'accueil de SIGGIE (/decouvrir-siggie)
  if (pathname === '/' && (host.startsWith('siggie.') || host === 'siggie.dembasolution.com')) {
    const url = request.nextUrl.clone()
    url.pathname = '/decouvrir-siggie'
    return NextResponse.redirect(url)
  }

  const isPublicRoute =
    pathname === '/' ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/signup') ||
    pathname.startsWith('/forgot-password') ||
    pathname.startsWith('/update-password') ||
    pathname.startsWith('/auth') ||
    pathname.startsWith('/decouvrir-siggie') ||
    pathname.startsWith('/guide') ||
    pathname.startsWith('/tarifs') ||
    pathname.startsWith('/recherche-medicament') ||
    pathname.startsWith('/api/super-admin') ||
    pathname.startsWith('/api/local-bridge') ||
    pathname === '/checkout'

  const hasSupabaseCookie = request.cookies
    .getAll()
    .some((c) => c.name.startsWith('sb-'))

  // Aucun appel réseau Supabase sur les routes publiques sans session
  if (isPublicRoute && !hasSupabaseCookie) {
    return supabaseResponse
  }

  const authRes = await withTimeout(
    supabase.auth.getUser(),
    4500,
    { data: { user: null }, error: null } as any
  )
  const user = authRes?.data?.user ?? null

  if (!user && !isPublicRoute) {
    // no user, potentially respond by redirecting the user to the login page,
    // en gardant la page demandée pour y revenir après connexion.
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    url.search = ''
    url.searchParams.set('next', pathname + request.nextUrl.search)
    return NextResponse.redirect(url)
  }

  // Verrouillage après la période d'essai (ou verrouillage manuel admin) : un GIE
  // sans paiement confirmé est redirigé vers son espace abonnement pour régulariser,
  // sauf sur les pages nécessaires pour payer — et sur la réinitialisation du mot de
  // passe : le lien de récupération ouvre une session, qui sans cette exemption serait
  // aussitôt renvoyée vers /abonnement avant d'avoir pu saisir le nouveau mot de passe
  // (y compris pour le super-admin dont l'email est aussi membre d'un GIE expiré).
  const exemptFromTrialLock =
    pathname.startsWith('/abonnement') ||
    pathname.startsWith('/checkout') ||
    pathname.startsWith('/logout') ||
    pathname.startsWith('/update-password') ||
    pathname.startsWith('/auth')

  if (user && !exemptFromTrialLock) {
    const userRes: any = await withTimeout(
      Promise.resolve(
        supabase
          .from('utilisateurs')
          .select('role, permissions, gies(essai_expire_le, compte_verrouille)')
          .eq('id', user.id)
          .single()
      ),
      3500,
      { data: null } as any
    )
    const userData = userRes?.data

    const gie = Array.isArray(userData?.gies) ? userData.gies[0] : userData?.gies
    const essaiExpireLe = gie?.essai_expire_le as string | null | undefined
    const essaiExpire = essaiExpireLe ? new Date(essaiExpireLe) < new Date() : false

    if (gie?.compte_verrouille || essaiExpire) {
      const url = request.nextUrl.clone()
      url.pathname = '/abonnement'
      url.searchParams.set('essai_expire', '1')
      return NextResponse.redirect(url)
    }

    // Droits par page : un utilisateur sans "lecture" sur le module de cette URL
    // est renvoyé vers la première page qui lui est ouverte. Les server actions
    // d'écriture revérifient chacune leur droit (requirePermission).
    const moduleKey = moduleForPath(pathname)
    if (moduleKey) {
      const role = userData?.role as string | undefined
      const permissions = (userData?.permissions as PermissionMap | null) ?? null
      if (!hasPermission(role, permissions, moduleKey, 'read')) {
        const url = request.nextUrl.clone()
        url.pathname = firstAllowedPath(role, permissions)
        url.search = ''
        if (url.pathname !== pathname) return NextResponse.redirect(url)
      }
    }
  }

  // IMPORTANT: You *must* return the supabaseResponse object as it is. If you're
  // creating a new response object with NextResponse.next() make sure to:
  // 1. Pass the request in it, like so:
  //    const myNewResponse = NextResponse.next({ request })
  // 2. Copy over the cookies, like so:
  //    myNewResponse.cookies.setAll(supabaseResponse.cookies.getAll())
  // 3. Change the myNewResponse object to fit your needs, but avoid changing
  //    the cookies!
  // 4. Finally:
  //    return myNewResponse
  // If this is not done, you may be causing the browser and server to go out
  // of sync and terminate the user's session prematurely!

  return supabaseResponse
}
