import { getRentabiliteMateriels } from '../actions'
import { getDictionary, getLocale } from '@/dictionaries'
import { getTenantContext } from '@/utils/supabase/tenant'
import RapportPrestationsClient from './RapportPrestationsClient'

export default async function RapportPrestationsPage() {
  let data: any = null
  let error: string | null = null

  try {
    data = await getRentabiliteMateriels()
  } catch (err: any) {
    error = err.message
  }

  const locale = await getLocale()
  const dict = await getDictionary(locale)
  const tenant = await getTenantContext()

  if (error) {
    return <div className="p-4 bg-danger/10 text-danger rounded-md">Erreur: {error}</div>
  }

  return (
    <RapportPrestationsClient
      materiels={data?.rentabilite || []}
      prestations={data?.prestations || []}
      consommations={data?.consommations || []}
      campagnes={data?.campagnes || []}
      gieName={tenant?.gieName || 'Mon GIE'}
      locale={locale}
      dict={dict}
    />
  )
}

