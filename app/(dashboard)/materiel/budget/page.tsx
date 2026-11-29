import Link from 'next/link'
import { Lock, Tags } from 'lucide-react'
import { createClient } from '@/utils/supabase/server'
import { getTenantContext } from '@/utils/supabase/tenant'
import { getDictionary, getLocale } from '@/dictionaries'
import PrintSectionButton from '@/components/PrintSectionButton'
import BudgetMaterielClient from './BudgetMaterielClient'

export default async function BudgetMaterielPage() {
  const supabase = await createClient()
  const tenant = await getTenantContext()
  const locale = await getLocale()
  const dict = await getDictionary(locale)

  const isPremium = tenant?.subscriptionTier === 'premium'

  if (!isPremium) {
    return (
      <div className="flex items-start gap-3 rounded-lg border border-surface-border bg-surface px-4 py-5 sm:px-6 shadow-sm">
        <Lock className="h-5 w-5 text-foreground-muted shrink-0 mt-0.5" aria-hidden="true" />
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-foreground">Budget Matériel (Premium)</h3>
          <p className="mt-1 text-sm text-foreground-muted break-words">
            {dict.campagnes_detail.config.budget.premium_required}
          </p>
          <Link href="/abonnement" className="mt-2 inline-block text-sm font-medium text-primary hover:text-primary-hover">
            {dict.campagnes_detail.config.budget.premium_upgrade_link}
          </Link>
        </div>
      </div>
    )
  }

  const [
    { data: campagnes },
    { data: materiels },
    { data: imputations },
    { data: budgetPrevisions },
    { data: prestations },
    { data: consommations },
  ] = await Promise.all([
    supabase
      .from('campagnes')
      .select('id, nom, statut, date_debut, date_fin')
      .order('date_debut', { ascending: false, nullsFirst: false }),
    supabase
      .from('materiels')
      .select('id, nom')
      .order('nom'),
    supabase
      .from('imputations')
      .select('id, libelle, compte, nature, categorie')
      .not('compte', 'ilike', 'SPEC:%')
      .order('libelle'),
    supabase
      .from('budget_previsions')
      .select('campagne_id, imputation_id, montant_prevu'),
    supabase
      .from('materiel_prestations')
      .select('id, materiel_id, campagne_id, type_prestation, montant_facture, date_prestation'),
    supabase
      .from('materiel_consommations')
      .select('id, materiel_id, campagne_id, type_consommation, montant_total, date_consommation'),
  ])

  const defaultCampagneId =
    (campagnes || []).find((c) => c.statut === 'en_cours')?.id ??
    (campagnes || [])[0]?.id ??
    'all'

  return (
    <div id="materiel-budget-print">
      <div className="sm:flex sm:items-center sm:justify-between sm:gap-4 mb-6">
        <div className="min-w-0">
          <h3 className="text-xl font-bold leading-7 text-foreground break-words">
            {dict.campagnes_detail.config.budget.materiel_title || 'Budget Matériel'}
          </h3>
          <p className="mt-1 text-sm text-foreground-muted break-words">
            Définissez les prévisions de recettes et dépenses par équipement, et suivez le réalisé par matériel, campagne et période.
          </p>
        </div>
        <div className="mt-4 sm:mt-0 sm:flex-none flex items-center gap-2 print:hidden">
          <Link
            href="/campagnes/imputations"
            className="inline-flex items-center gap-2 rounded-md border border-surface-border bg-surface px-3 py-2 text-sm font-semibold text-foreground shadow-sm hover:bg-background hover:border-primary/40 transition-colors"
            title="Gérer les rubriques budgétaires (imputations)"
          >
            <Tags className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>{dict.tresorerie?.tabs?.imputations || 'Imputations'}</span>
          </Link>
          <PrintSectionButton sectionId="materiel-budget-print" label={dict.common.print} />
        </div>
      </div>

      <div className="hidden print:block mb-4">
        <h2 className="text-xl font-bold text-foreground">{tenant?.gieName || 'Mon GIE'}</h2>
        <p className="text-sm text-foreground-muted">
          {dict.campagnes_detail.config.budget.materiel_title || 'Budget Matériel'}
        </p>
      </div>

      <BudgetMaterielClient
        campagnes={campagnes || []}
        defaultCampagneId={defaultCampagneId}
        materiels={materiels || []}
        rubriquesMateriel={(imputations || []).filter((i) => i.categorie === 'materiel')}
        allImputations={imputations || []}
        budgetPrevisions={(budgetPrevisions || []).map((p) => ({
          campagne_id: p.campagne_id,
          imputation_id: p.imputation_id,
          montant_prevu: Number(p.montant_prevu) || 0,
        }))}
        prestations={prestations || []}
        consommations={consommations || []}
        dict={dict}
        locale={locale}
      />
    </div>
  )
}

