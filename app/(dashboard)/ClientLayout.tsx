'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ThemeSwitcher } from '../components/ThemeSwitcher'
import LanguageSelector from '@/components/LanguageSelector'
import { OfflineSyncBar } from '@/components/offline/OfflineSyncBar'
import { warmAppOfflineCache } from '@/lib/offline/warmer'
import { hasPermission, moduleForPath, type PermissionMap } from '@/lib/permissions'
import { 
  LayoutDashboard, 
  Users, 
  Leaf, 
  Landmark, 
  Tractor,
  Banknote,
  ReceiptText,
  FileSpreadsheet,
  Menu,
  X,
  LogOut,
  PackageOpen,
  LifeBuoy,
  Shield,
  Settings,
  UploadCloud,
  CheckSquare,
  BookOpenCheck,
  RefreshCw,
} from 'lucide-react'
import { DeviseProvider } from '@/components/DeviseProvider'

const ROLE_LABELS: Record<string, string> = {
  president: 'Président',
  tresorier: 'Trésorier',
  comptable: 'Comptable',
  secretaire: 'Secrétaire',
  magasinier: 'Magasinier',
  gestionnaire: 'Gestionnaire',
  collaborateur: 'Collaborateur',
  employe: 'Employé',
}

export default function ClientLayout({
  children,
  subscriptionTier,
  role,
  identifiant,
  nomComplet,
  permissions,
  gieName,
  devise = 'XOF',
  dict,
  locale
}: {
  children: React.ReactNode
  subscriptionTier: string
  role: string
  identifiant?: string | null
  nomComplet?: string | null
  permissions: PermissionMap | null
  gieName: string
  devise?: string
  dict: any
  locale: string
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const pathname = usePathname()

  const roleNorm = (role || 'admin').trim().toLowerCase()
  const rawIdent = (identifiant || nomComplet || '').trim()
  const identBadge = rawIdent ? (rawIdent.startsWith('@') ? rawIdent : `@${rawIdent}`) : (dict?.header?.admin || 'Admin')
  const roleBadgeLabel =
    roleNorm === 'admin'
      ? identBadge
      : `${identBadge} · ${ROLE_LABELS[roleNorm] || role}`

  const navigation = [
    { key: 'dashboard', href: '/dashboard', icon: LayoutDashboard },
    { key: 'membres', href: '/membres', icon: Users },
    { key: 'campagnes', href: '/campagnes', icon: Leaf },
    { key: 'intrants', href: '/intrants', icon: Tractor },
    { key: 'distribution', href: '/distribution', icon: PackageOpen },
    { key: 'credits', href: '/credits', icon: Landmark },
    { key: 'facturation', href: '/facturation', icon: ReceiptText },
    { key: 'remboursements', href: '/remboursements', icon: Banknote },
    { key: 'tresorerie', href: '/tresorerie', icon: Landmark },
    { key: 'tiers_od', href: '/tiers-od', icon: BookOpenCheck },
    { key: 'materiel', href: '/materiel', icon: Tractor },
    { key: 'bilans', href: '/bilans', icon: FileSpreadsheet },
    { key: 'abonnement', href: '/abonnement', icon: Shield },
    { key: 'parametres', href: '/parametres', icon: Settings },
    { key: 'importDonnees', href: '/parametres/import', icon: UploadCloud },
    ...(process.env.NEXT_PUBLIC_DEMBA_LOCAL_MODE === '1'
      ? [{ key: 'localSync', href: '/local-sync', icon: RefreshCw }]
      : []),
    { key: 'support', href: '/support', icon: LifeBuoy },
  ]

  useEffect(() => {
    setSidebarOpen(false)
  }, [pathname])

  useEffect(() => {
    // En mode local autonome (DEMBA_LOCAL_MODE=1), le serveur tourne déjà sur 127.0.0.1 :
    // ne jamais lancer le pré-chargement de 13 routes en parallèle ni le SW SaaS.
    if (process.env.NEXT_PUBLIC_DEMBA_LOCAL_MODE === '1') {
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistrations().then((regs) => {
          regs.forEach((r) => r.unregister().catch(() => {}))
        }).catch(() => {})
      }

      const runAutoSync = async () => {
        if (typeof navigator !== 'undefined' && !navigator.onLine) return
        try {
          const res = await fetch('/api/local-sync', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'auto-sync' }),
          })
          const data = await res.json().catch(() => null)
          if (res.status === 403 || data?.disabled) {
            window.location.reload()
          }
        } catch {}
      }

      runAutoSync()
      const timer = setInterval(runAutoSync, 90_000)
      window.addEventListener('online', runAutoSync)
      return () => {
        clearInterval(timer)
        window.removeEventListener('online', runAutoSync)
      }
    }

    // S'assurer que le cookie hors-ligne est actif pour le Service Worker
    document.cookie = 'demba_offline_active=1; path=/; max-age=2592000; SameSite=Lax'

    // Notifier le Service Worker de la session active
    if (typeof navigator !== 'undefined' && navigator.serviceWorker?.controller) {
      navigator.serviceWorker.controller.postMessage({ type: 'SET_OFFLINE_SESSION', active: true })
    }

    // Réchauffer proactivement l'ensemble des modules pour une navigation hors-ligne fluide
    if (typeof navigator !== 'undefined' && navigator.onLine) {
      const routesToWarm = [
        '/dashboard',
        '/membres',
        '/campagnes',
        '/intrants',
        '/distribution',
        '/credits',
        '/facturation',
        '/remboursements',
        '/tresorerie',
        '/tiers-od',
        '/materiel',
        '/bilans',
        '/parametres',
      ]
      warmAppOfflineCache(routesToWarm, 'demba-offline-siggie-v4')
    }
  }, [])

  const filteredNavigation = navigation.filter(item => {
    if (subscriptionTier === 'standard') {
      if (item.href === '/materiel') return false
    }
    if (item.href === '/abonnement' && roleNorm !== 'admin') {
      return false
    }
    if (item.href === '/parametres/import' && !hasPermission(role, permissions, 'parametres', 'update')) {
      return false
    }
    const moduleKey = moduleForPath(item.href)
    if (moduleKey && !hasPermission(role, permissions, moduleKey, 'read')) return false
    return true
  })

  return (
    <div>
      {/* Mobile sidebar */}
      <div className={`relative z-50 lg:hidden ${sidebarOpen ? '' : 'hidden'}`}>
        <div className="fixed inset-0 bg-background/80" onClick={() => setSidebarOpen(false)} />
        
        <div className="fixed inset-0 flex">
          <div className="relative mr-16 flex w-full max-w-xs flex-1">
            <div className="absolute left-full top-0 flex w-16 justify-center pt-5">
              <button type="button" className="-m-2.5 p-2.5" onClick={() => setSidebarOpen(false)}>
                <span className="sr-only">{dict.header.close_sidebar}</span>
                <X className="h-6 w-6 text-white" aria-hidden="true" />
              </button>
            </div>
            
            {/* Sidebar component */}
            <div className="flex grow flex-col gap-y-5 overflow-y-auto bg-[var(--sidebar)] px-6 pb-4">
              <div className="flex h-16 shrink-0 items-center">
                <h1 className="text-2xl font-bold text-primary font-heading">SIGGIE</h1>
              </div>
              <nav className="flex flex-1 flex-col">
                <ul role="list" className="flex flex-1 flex-col gap-y-7">
                  <li>
                    <ul role="list" className="-mx-2 space-y-1">
                      {filteredNavigation.map((item) => (
                        <li key={item.key}>
                          <Link
                            href={item.href}
                            onClick={() => setSidebarOpen(false)}
                            className={`
                              group flex items-center gap-x-3 rounded-md p-2 text-sm leading-6 font-semibold
                              ${pathname === item.href
                                ? 'bg-primary text-white'
                                : 'text-foreground-muted hover:text-foreground hover:bg-black/5'
                              }
                            `}
                          >
                            <item.icon
                              className={`h-6 w-6 shrink-0 ${pathname === item.href ? 'text-white' : 'text-foreground-muted group-hover:text-foreground'}`}
                              aria-hidden="true"
                            />
                            <span className="truncate">{dict.sidebar[item.key] || (item.key === 'localSync' ? 'Synchro SaaS ↔ Local' : item.key)}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </li>
                </ul>
              </nav>
            </div>
          </div>
        </div>
      </div>

      {/* Static sidebar for desktop */}
      <div className="hidden lg:fixed lg:inset-y-0 lg:z-50 lg:flex lg:w-60 lg:flex-col">
        {/* Sidebar component */}
        <div className="flex grow flex-col gap-y-5 overflow-y-auto bg-[var(--sidebar)] border-r border-surface-border px-4 pb-4">
          <div className="flex h-16 shrink-0 items-center">
            <h1 className="text-3xl font-bold text-primary font-heading tracking-wide">SIGGIE</h1>
          </div>
          <nav className="flex flex-1 flex-col">
            <ul role="list" className="flex flex-1 flex-col gap-y-7">
              <li>
                <ul role="list" className="-mx-2 space-y-1">
                  {filteredNavigation.map((item) => (
                    <li key={item.key}>
                      <Link
                        href={item.href}
                        className={`
                          group flex items-center gap-x-3 rounded-md p-2 text-sm leading-6 font-semibold transition-colors
                          ${pathname === item.href
                            ? 'bg-primary text-white'
                            : 'text-foreground-muted hover:text-foreground hover:bg-black/5'
                          }
                        `}
                      >
                        <item.icon
                          className={`h-6 w-6 shrink-0 ${pathname === item.href ? 'text-white' : 'text-foreground-muted group-hover:text-foreground'}`}
                          aria-hidden="true"
                        />
                        <span className="truncate">{dict.sidebar[item.key] || (item.key === 'localSync' ? 'Synchro SaaS ↔ Local' : item.key)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </li>
              
              <li className="mt-auto">
                <a
                  href="/logout"
                  className="group -mx-2 flex gap-x-3 rounded-md p-2 text-sm font-semibold leading-6 text-foreground-muted hover:bg-black/5 hover:text-danger transition-colors"
                >
                  <LogOut className="h-6 w-6 shrink-0 text-foreground-muted group-hover:text-danger" aria-hidden="true" />
                  {dict.sidebar.logout}
                </a>
              </li>
            </ul>
          </nav>
        </div>
      </div>

      <div className="lg:pl-60 min-h-screen flex flex-col">
        <div className="sticky top-0 z-40 flex h-16 shrink-0 items-center gap-x-4 border-b border-surface-border bg-background px-4 shadow-sm sm:gap-x-6 sm:px-6 lg:px-8">
          <button type="button" className="-m-2.5 p-2.5 text-foreground-muted lg:hidden" onClick={() => setSidebarOpen(true)}>
            <span className="sr-only">{dict.header.open_sidebar}</span>
            <Menu className="h-6 w-6" aria-hidden="true" />
          </button>

          {/* Separator */}
          <div className="h-6 w-px bg-surface-border lg:hidden" aria-hidden="true" />

          <div className="flex flex-1 min-w-0 gap-x-4 self-stretch lg:gap-x-6">
            <div className="flex flex-1"></div>
            <div className="flex min-w-0 items-center gap-x-3 sm:gap-x-4 lg:gap-x-6">
              <OfflineSyncBar />
              <LanguageSelector currentLang={locale} />
              <ThemeSwitcher />
              <div className="min-w-0 max-w-[7rem] truncate text-sm font-semibold leading-6 text-foreground sm:max-w-[12rem] sm:text-base md:max-w-sm">
                {gieName} <span className="hidden sm:inline font-normal text-foreground-muted">({roleBadgeLabel})</span>
              </div>
            </div>
          </div>
        </div>

        <main className="flex-1 py-6 sm:py-10 overflow-y-auto">
          <div className="px-4 sm:px-6 lg:px-8">
            <DeviseProvider devise={devise}>{children}</DeviseProvider>
          </div>
        </main>
      </div>
    </div>
  )
}
