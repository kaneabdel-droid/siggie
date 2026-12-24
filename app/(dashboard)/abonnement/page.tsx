import { createClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Shield, CheckCircle2, ArrowRight, Clock, AlertTriangle, Download, HardDrive, Cloud } from 'lucide-react'
import { getDictionary, getLocale } from '@/dictionaries'
import { montantUsd } from '@/lib/payments/dollars'
import { FacturePaiementButton } from '@/components/FacturePaiementButton'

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
    .select('gie_id, gies(nom, subscription_tier, essai_expire_le, devise)')
    .eq('id', user.id)
    .single()

  const gie = Array.isArray(userData?.gies) ? userData.gies[0] : userData?.gies
  const { data: paiements } = userData?.gie_id
    ? await supabase
      .from('abonnement_paiements')
      .select('id, niveau, montant, devise, provider, provider_reference, statut, created_at')
      .eq('gie_id', userData.gie_id)
      .order('created_at', { ascending: false })
      .limit(20)
    : { data: [] }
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
      localUnlimited: 150000,
      localAnnual: 40000,
      features: t.plans.standard.features,
      color: 'border-surface-border'
    },
    {
      id: 'medium',
      name: t.plans.medium.name,
      price: `${prix(75000)} / an`,
      value: 75000,
      localUnlimited: 250000,
      localAnnual: 60000,
      features: t.plans.medium.features,
      color: 'border-primary'
    },
    {
      id: 'premium',
      name: t.plans.premium.name,
      price: `${prix(100000)} / an`,
      value: 100000,
      localUnlimited: 300000,
      localAnnual: 75000,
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
              className={`bg-surface rounded-3xl p-7 border-2 flex flex-col ${isCurrent ? 'border-primary shadow-lg relative' : 'border-surface-border shadow-sm hover:border-primary/30 transition-colors'}`}
            >
              {isCurrent && (
                <div className="absolute top-0 right-8 transform -translate-y-1/2">
                  <span className="bg-primary text-white text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider">
                    {t.current_badge}
                  </span>
                </div>
              )}

              <h3 className="text-xl font-bold font-heading mb-4">{plan.name}</h3>

              <ul className="space-y-3 mb-6 flex-1">
                {plan.features.map((feature, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5" />
                    <span className="text-sm font-medium">{feature}</span>
                  </li>
                ))}
              </ul>

              {/* Partie 1 : Option SaaS */}
              <div className="rounded-2xl border border-surface-border bg-background p-4 mb-3">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary mb-1.5">
                  <Cloud className="w-3.5 h-3.5" />
                  Option SaaS (Cloud)
                </div>
                <div className="mb-3">
                  <span className="text-2xl font-black">{prix(plan.value)}</span>
                  <span className="text-xs text-foreground-muted font-medium"> / an</span>
                </div>
                {isCurrent ? (
                  <button disabled className="w-full rounded-xl bg-surface border border-surface-border text-foreground-muted px-4 py-2.5 text-sm font-bold text-center opacity-70 cursor-not-allowed">
                    {t.current_plan_btn}
                  </button>
                ) : isDowngrade ? (
                  <button disabled className="w-full rounded-xl bg-surface border border-surface-border text-foreground-muted px-4 py-2.5 text-sm font-bold text-center opacity-50 cursor-not-allowed">
                    {t.lower_tier}
                  </button>
                ) : (
                  <Link
                    href={`/checkout?plan=${plan.id}&upgrade=true`}
                    className="w-full flex items-center justify-center gap-2 rounded-xl bg-primary text-white px-4 py-2.5 text-sm font-bold text-center hover:bg-primary-hover transition-colors"
                  >
                    {t.pay_prefix} {prix(upgradeCost)} <ArrowRight className="w-4 h-4" />
                  </Link>
                )}
              </div>

              {/* Partie 2 : Option Local */}
              <div className="rounded-2xl border border-primary/25 bg-background/80 p-4">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-foreground mb-2.5">
                  <HardDrive className="w-3.5 h-3.5 text-primary" />
                  Option Local (Installable)
                </div>
                <div className="space-y-2 text-xs mb-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-foreground-muted font-medium">Licence illimitée</span>
                    <span className="text-sm font-extrabold text-foreground">{prix(plan.localUnlimited)}</span>
                  </div>
                  <p className="text-[11px] text-foreground-muted -mt-1">
                    Ou 2 tranches de <strong>{prix(Math.round(plan.localUnlimited / 2))}</strong>
                  </p>
                  <div className="flex items-baseline justify-between gap-2 pt-1.5 border-t border-surface-border">
                    <span className="text-foreground-muted font-medium">Abonnement annuel</span>
                    <span className="text-sm font-extrabold text-primary">{prix(plan.localAnnual)} / an</span>
                  </div>
                </div>
                <Link
                  href={`/checkout?mode=local&plan=${plan.id}`}
                  className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-primary bg-surface text-primary px-4 py-2 text-xs font-bold hover:bg-primary hover:text-white transition-colors"
                >
                  Commander {plan.name} Local <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          )
        })}
      </div>

      {/* Historique des paiements & Factures */}
      {paiements && paiements.length > 0 && (
        <div className="mt-10 rounded-2xl border border-surface-border bg-surface overflow-hidden shadow-sm">
          <div className="px-6 py-4 border-b border-surface-border">
            <h2 className="text-lg font-bold font-heading">Historique des paiements &amp; Factures</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-background/70 text-foreground-muted text-xs uppercase">
                <tr>
                  <th className="px-4 py-3 text-left">Date</th>
                  <th className="px-4 py-3 text-left">Offre</th>
                  <th className="px-4 py-3 text-right">Montant</th>
                  <th className="px-4 py-3 text-left">Statut</th>
                  <th className="px-4 py-3 text-left">Facture</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {paiements.map((p: any) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3 whitespace-nowrap">{new Date(p.created_at).toLocaleDateString('fr-FR')}</td>
                    <td className="px-4 py-3 capitalize font-medium">{p.niveau}</td>
                    <td className="px-4 py-3 text-right tabular-nums font-semibold">
                      {Number(p.montant || 0).toLocaleString('fr-FR')} {p.devise === 'USD' ? 'USD' : 'FCFA'}
                    </td>
                    <td className="px-4 py-3">
                      {p.statut === 'completed' ? (
                        <span className="text-success font-semibold">Payé</span>
                      ) : p.statut === 'failed' ? (
                        <span className="text-danger font-semibold">Échoué</span>
                      ) : (
                        <span className="text-warning font-semibold">En attente</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {p.statut !== 'failed' && (
                        <FacturePaiementButton
                          variant="compact"
                          label={p.statut === 'completed' ? 'Facture' : 'Proforma'}
                          data={{
                            reference: p.provider_reference || p.id,
                            dateEmission: p.created_at,
                            produit: 'SIGGIE',
                            type: 'saas',
                            offre: `Abonnement SaaS ${p.niveau}`,
                            montant: Number(p.montant || 0),
                            devise: p.devise || 'FCFA',
                            moyenPaiement: p.provider || 'maketou',
                            statut: p.statut === 'completed' ? 'paye' : 'en_attente',
                            clientNom: gie?.nom || 'Client SIGGIE',
                            clientEmail: user.email ?? null,
                          }}
                        />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Bandeau téléchargement SIGGIE Local */}
      <div className="mt-10 rounded-2xl border border-surface-border bg-surface p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-primary mb-2">
            <HardDrive className="w-3.5 h-3.5" />
            Version Installable — Sans Internet requis
          </span>
          <h2 className="text-lg font-bold font-heading">Télécharger SIGGIE Local (Windows / Mac / Linux / Mobile)</h2>
          <p className="text-xs text-foreground-muted mt-1">
            Utilisable hors-ligne, en LAN, Bluetooth ou Cloud chiffré. Nombre de postes défini à l&apos;émission de la licence.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/downloads/SIGGIE-Local-Setup.exe"
            download="SIGGIE-Local-Setup.exe"
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-primary-hover transition-colors"
          >
            <Download className="w-4 h-4" />
            Windows (.exe)
          </a>
          <a
            href="/downloads/SIGGIE-Local-Installer-Mac.command"
            download="SIGGIE-Local-Installer-Mac.command"
            className="inline-flex items-center gap-1.5 rounded-xl border border-primary bg-background px-3.5 py-2.5 text-xs font-bold text-primary hover:bg-primary hover:text-white transition-colors"
          >
            macOS (1 clic)
          </a>
          <a
            href="/downloads/SIGGIE-Local-Installer-Linux.sh"
            download="SIGGIE-Local-Installer-Linux.sh"
            className="inline-flex items-center gap-1.5 rounded-xl border border-primary bg-background px-3.5 py-2.5 text-xs font-bold text-primary hover:bg-primary hover:text-white transition-colors"
          >
            Linux (.sh)
          </a>
          <a
            href="/downloads/siggie-local-v1.0.0.zip"
            download="siggie-local-v1.0.0.zip"
            className="inline-flex items-center gap-1.5 rounded-xl border border-surface-border bg-background px-3.5 py-2.5 text-xs font-semibold text-foreground hover:border-primary transition-colors"
          >
            Archive (.zip)
          </a>
          <a
            href="/local-app/index.html"
            className="inline-flex items-center gap-1.5 rounded-xl border border-surface-border bg-background px-3.5 py-2.5 text-xs font-semibold text-foreground hover:border-primary transition-colors"
          >
            Mobile Android / iOS
          </a>
        </div>
      </div>
    </div>
  )
}
