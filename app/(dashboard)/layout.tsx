import { redirect } from 'next/navigation'
import { getTenantContext } from '@/utils/supabase/tenant'
import ClientLayout from './ClientLayout'
import { getDictionary, getLocale } from '@/dictionaries'
import { readLocalDb } from '@/lib/local-engine/store'

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const tenant = await getTenantContext()

  if (!tenant) {
    redirect('/login')
  }

  if (process.env.DEMBA_LOCAL_MODE === '1') {
    const localDb = readLocalDb()
    const activeUser = (localDb.tables['utilisateurs'] || []).find((u) => u.id === tenant.userId)
    const isDisabled = Boolean(localDb.saasMeta?.accountDisabled) || activeUser?.statut === 'desactive'
    if (isDisabled) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background p-6">
          <div className="max-w-md w-full rounded-2xl border border-danger/40 bg-surface p-8 text-center shadow-xl space-y-4">
            <h1 className="text-xl font-bold text-danger">Accès verrouillé</h1>
            <p className="text-sm text-foreground-muted">
              {localDb.saasMeta?.disabledReason ||
                'Votre compte utilisateur a été désactivé par l’administrateur. Les données locales ne sont plus accessibles.'}
            </p>
            <a
              href="/logout"
              className="inline-flex items-center justify-center rounded-lg bg-danger px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
            >
              Se déconnecter
            </a>
          </div>
        </div>
      )
    }
  }

  const locale = await getLocale()
  const dict = await getDictionary(locale)

  return (
    <ClientLayout
      subscriptionTier={tenant.subscriptionTier}
      role={tenant.role}
      identifiant={tenant.identifiant}
      nomComplet={tenant.nomComplet}
      permissions={tenant.permissions}
      gieName={tenant.gieName}
      devise={tenant.devise}
      dict={dict}
      locale={locale}
    >
      {children}
    </ClientLayout>
  )
}
