import { createClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Shield, CheckCircle2, ArrowRight, Clock, AlertTriangle, Download, HardDrive } from 'lucide-react'
import { getDictionary, getLocale } from '@/dictionaries'
import { montantUsd } from '@/lib/payments/dollars'

export default async function AbonnementPage({
  searchParams,
}: {
  searchParams?: Promise<{ essai_expire?: string }>
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const locale = await getLocale()
  const dict = await getDictionary(locale)
  const t = dict.abonnement

  const params = await searchParams
  const essaiVerrouille = params?.essai_expire === '1'

  const { data: userData } = await supabase
    .from('utilisateurs')
    .select('gies(nom, subscription_tier, essai_expire_le, devise)')
    .eq('id', user.id)
    .single()

  const gie = Array.isArray(userData?.gies) ? userData.gies[0] : userData?.gies
  const currentTier = gie?.subscription_tier || 'standard'
  // GIE d'un autre pays (devise « sans unité ») : prix affichés et payés en dollars US
  const enDollars = gie?.devise === 'AUCUNE'
  const prix = (fcfa: number) => (enDollars ? `${montantUsd(fcfa).toLocaleString('en-US')} $` : `${fcfa.toLocaleString(locale === 'fr' ? 'fr-FR' : 'en-US')} FCFA`)
  const maintenant = new Date()
  const essaiExpireLe = gie?.essai_expire_le ? new Date(gie.essai_expire_le) : null
  const essaiExpire = essaiExpireLe ? essaiExpireLe < maintenant : false
  const joursRestants = essaiExpireLe && !essaiExpire
    ? Math.max(0, Math.ceil((essaiExpireLe.getTime() - maintenant.getTime()) / (1000 * 60 * 60 * 24)))
    : null

  const plans = [
    {
      id: 'standard',
      name: t.plans.standard.name,
      price: `${prix(50000)} / an`,
      value: 50000,
      features: t.plans.standard.features,
      color: 'border-surface-border'
    },
    {
      id: 'medium',
      name: t.plans.medium.name,
      price: `${prix(75000)} / an`,
      value: 75000,
      features: t.plans.medium.features,
      color: 'border-primary'
    },
    {
      id: 'premium',
      name: t.plans.premium.name,
      price: `${prix(100000)} / an`,
      value: 100000,
      features: t.plans.premium.features,
      color: 'border-success'
    }
  ]

  const currentPlanIndex = plans.findIndex(p => p.id === currentTier)
  const currentPlan = plans[currentPlanIndex]

  return (
    <div className="py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold font-heading">{t.title}</h1>
        <p className="text-foreground-muted mt-2">{t.manage_desc} {gie?.nom}</p>
      </div>

      {(essaiExpire || essaiVerrouille) && (
        <div className="mb-8 flex items-start gap-3 p-4 rounded-xl bg-danger/10 border border-danger/20 text-danger">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <p className="text-sm font-medium">
            {t.trial_locked}
          </p>
        </div>
      )}

      {!essaiExpire && joursRestants !== null && (
        <div className="mb-8 flex items-start gap-3 p-4 rounded-xl bg-primary/10 border border-primary/20 text-primary">
          <Clock className="w-5 h-5 shrink-0 mt-0.5" />
          <p className="text-sm font-medium">
            {t.trial_remaining_prefix} {joursRestants} {joursRestants > 1 ? t.trial_remaining_days : t.trial_remaining_day} {t.trial_remaining_suffix}
          </p>
        </div>
      )}

      <div className="bg-surface rounded-2xl p-6 border border-surface-border shadow-sm mb-12">
        <div className="flex items-center gap-4 mb-4">
          <div className="p-3 bg-primary/10 text-primary rounded-xl">
            <Shield className="w-8 h-8" />
          </div>
          <div>
            <h2 className="text-xl font-bold">{t.current_plan} {currentPlan.name}</h2>
            <p className="text-foreground-muted">{t.renewal} {currentPlan.price}</p>
          </div>
        </div>
      </div>

      <h2 className="text-2xl font-bold font-heading mb-6">{t.upgrade_title}</h2>
      <p className="text-foreground-muted mb-8">
        {t.upgrade_desc}
      </p>

      <div className="grid md:grid-cols-3 gap-6">
        {plans.map((plan, index) => {
          const isCurrent = plan.id === currentTier
          const isDowngrade = index < currentPlanIndex
          let upgradeCost = plan.value - currentPlan.value
          if (upgradeCost < 0) upgradeCost = 0

          return (
            <div 
              key={plan.id} 
              className={`bg-surface rounded-3xl p-8 border-2 ${isCurrent ? 'border-primary shadow-lg relative' : 'border-surface-border shadow-sm hover:border-primary/30 transition-colors'}`}
            >
              {isCurrent && (
                <div className="absolute top-0 right-8 transform -translate-y-1/2">
                  <span className="bg-primary text-white text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider">
                    {t.current_badge}
                  </span>
                </div>
              )}
              
              <h3 className="text-xl font-bold font-heading mb-2">{plan.name}</h3>
              <div className="mb-6">
                <span className="text-3xl font-black">{prix(plan.value)}</span>
              </div>
              
              <ul className="space-y-4 mb-8">
                {plan.features.map((feature, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-success shrink-0" />
                    <span className="text-sm font-medium">{feature}</span>
                  </li>
                ))}
              </ul>
              
              {isCurrent ? (
                <button disabled className="w-full rounded-xl bg-surface border-2 border-surface-border text-foreground-muted px-4 py-3 font-bold text-center opacity-70 cursor-not-allowed">
                  {t.current_plan_btn}
                </button>
              ) : isDowngrade ? (
                <button disabled className="w-full rounded-xl bg-surface border-2 border-surface-border text-foreground-muted px-4 py-3 font-bold text-center opacity-50 cursor-not-allowed">
                  {t.lower_tier}
                </button>
              ) : (
                <Link
                  href={`/checkout?plan=${plan.id}&upgrade=true`}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-primary text-white px-4 py-3 font-bold text-center hover:bg-primary-hover transition-colors"
                >
                  {t.pay_prefix} {prix(upgradeCost)} <ArrowRight className="w-4 h-4" />
                </Link>
              )}
            </div>
          )
        })}
      </div>

      {/* Section complémentaire : Licences Locales Illimitées (Version installable sans internet) */}
      <div className="mt-14 pt-10 border-t border-surface-border">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-primary mb-2">
              <HardDrive className="w-3.5 h-3.5" />
              Version Installable — Sans Supabase
            </span>
            <h2 className="text-2xl font-bold font-heading">Licences Locales Illimitées SIGGIE</h2>
            <p className="text-sm text-foreground-muted mt-1">
              Payables globalement ou en 2 tranches (avec possibilité de suspension tant que le paiement n&apos;est pas intégral). Nombre de postes défini à l&apos;émission.
            </p>
          </div>
          <a
            href="/downloads/siggie-local-v1.0.0.zip"
            download="siggie-local-v1.0.0.zip"
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-primary-hover transition-colors"
          >
            <Download className="w-4 h-4" />
            Télécharger SIGGIE Local (v1.0.0)
          </a>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {[
            { id: 'standard', name: 'Standard Local', amount: 150000, features: t.plans.standard.features, border: 'border-surface-border' },
            { id: 'medium', name: 'Medium Local', amount: 250000, features: t.plans.medium.features, border: 'border-primary' },
            { id: 'premium', name: 'Premium Local', amount: 300000, features: t.plans.premium.features, border: 'border-success' },
          ].map((loc) => (
            <div key={loc.id} className={`bg-surface rounded-3xl p-7 border-2 ${loc.border} shadow-sm flex flex-col`}>
              <span className="text-xs font-bold uppercase tracking-wider text-primary mb-1">Licence illimitée</span>
              <h3 className="text-xl font-bold font-heading mb-1">{loc.name}</h3>
              <div className="mb-1">
                <span className="text-3xl font-black">{prix(loc.amount)}</span>
              </div>
              <p className="text-xs text-foreground-muted mb-6">
                Ou 2 tranches de <strong>{prix(Math.round(loc.amount / 2))}</strong>
              </p>
              <ul className="space-y-3 mb-8 flex-1">
                {loc.features.map((feature, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5" />
                    <span className="text-sm">{feature}</span>
                  </li>
                ))}
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  <span className="text-sm font-medium">Hors-ligne, LAN, Bluetooth, Cloud chiffré &amp; MAJ simplifiées</span>
                </li>
              </ul>
              <Link
                href={`/support?objet=licence-locale-${loc.id}`}
                className="w-full flex items-center justify-center gap-2 rounded-xl border-2 border-primary bg-background text-primary px-4 py-2.5 text-sm font-bold hover:bg-primary hover:text-white transition-colors"
              >
                Commander {loc.name} <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
