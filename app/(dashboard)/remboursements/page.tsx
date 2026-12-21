import { getFacturesPourRemboursement } from './actions'
import RemboursementsClient from './RemboursementsClient'
import { getDictionary, getLocale } from '@/dictionaries'
import { createClient } from '@/utils/supabase/server'
import { getTenantContext } from '@/utils/supabase/tenant'

export default async function RemboursementsPage() {
  const supabase = await createClient()
  const [{ factures, allSpeculations, error }, { data: comptes }, { data: campagnes }, tenant, locale] = await Promise.all([
    getFacturesPourRemboursement(),
    supabase.from('comptes').select('id, nom').order('nom', { ascending: true }),
    supabase.from('campagnes').select('id, nom, statut, date_debut').order('date_debut', { ascending: false }),
    getTenantContext(),
    getLocale(),
  ])
  const dict = await getDictionary(locale)
  const gieName = tenant?.gieName || 'Mon GIE'

  if (error) {
    return <div className="p-4 bg-danger/10 text-danger rounded-md">Erreur: {error}</div>
  }

  return (
    <RemboursementsClient
      factures={factures || []}
      comptes={comptes || []}
      campagnes={campagnes || []}
      speculations={allSpeculations || []}
      dict={dict}
      locale={locale}
      gieName={gieName}
    />
  )
}
