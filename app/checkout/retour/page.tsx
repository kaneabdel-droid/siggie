import { createClient } from '@/utils/supabase/server'
import Link from 'next/link'
import { CheckCircle2, Clock, XCircle } from 'lucide-react'
import { getDictionary, getLocale } from '@/dictionaries'
import { FacturePaiementButton } from '@/components/FacturePaiementButton'

export default async function CheckoutRetourPage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string }>
}) {
  const { ref } = await searchParams
  const supabase = await createClient()
  const locale = await getLocale()
  const dict = await getDictionary(locale)
  const d = dict.checkout_extra.retour

  const { data: payment } = ref
    ? await supabase
        .from('abonnement_paiements')
        .select('id, statut, niveau, montant, devise, provider, provider_reference, created_at')
        .eq('id', ref)
        .maybeSingle()
    : { data: null }

  let clientNom = 'Client SIGGIE'
  let clientEmail: string | null = null
  const { data: { user } } = await supabase.auth.getUser()
  if (user) {
    clientEmail = user.email ?? null
    const { data: u } = await supabase.from('utilisateurs').select('gies(nom)').eq('id', user.id).maybeSingle()
    const g = Array.isArray(u?.gies) ? u.gies[0] : u?.gies
    if (g?.nom) clientNom = g.nom
  }

  const statut = payment?.statut ?? 'pending'

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
      <div className="bg-surface border border-surface-border p-8 rounded-2xl max-w-md w-full text-center shadow-lg">
        {statut === 'completed' ? (
          <>
            <CheckCircle2 className="w-16 h-16 text-success mx-auto mb-6" />
            <h2 className="text-2xl font-bold font-heading mb-2">{d.activated_title}</h2>
            <p className="text-foreground-muted mb-6">
              {d.activated_desc_prefix} {payment?.niveau} {d.activated_desc_suffix}
            </p>
            {payment && (
              <div className="mb-5">
                <FacturePaiementButton
                  variant="primary"
                  label="Télécharger / Imprimer la facture (PDF)"
                  className="w-full"
                  data={{
                    reference: payment.provider_reference || payment.id,
                    dateEmission: payment.created_at,
                    produit: 'SIGGIE',
                    type: 'saas',
                    offre: `Abonnement SaaS ${payment.niveau}`,
                    details: 'Abonnement annuel SIGGIE Cloud',
                    montant: Number(payment.montant || 0),
                    devise: payment.devise || 'FCFA',
                    moyenPaiement: payment.provider || 'maketou',
                    statut: 'paye',
                    clientNom,
                    clientEmail,
                  }}
                />
              </div>
            )}
            <Link href="/dashboard" className="text-primary font-semibold hover:text-primary-hover">
              {d.dashboard_link}
            </Link>
          </>
        ) : statut === 'failed' ? (
          <>
            <XCircle className="w-16 h-16 text-danger mx-auto mb-6" />
            <h2 className="text-2xl font-bold font-heading mb-2">{d.failed_title}</h2>
            <p className="text-foreground-muted mb-6">
              {d.failed_desc}
            </p>
            <Link href="/abonnement" className="text-primary font-semibold hover:text-primary-hover">
              {d.retry_link}
            </Link>
          </>
        ) : (
          <>
            <Clock className="w-16 h-16 text-primary mx-auto mb-6 animate-pulse" />
            <h2 className="text-2xl font-bold font-heading mb-2">{d.pending_title}</h2>
            <p className="text-foreground-muted mb-6">
              {d.pending_desc}
            </p>
            <Link href="/abonnement" className="text-primary font-semibold hover:text-primary-hover">
              {dict.checkout_extra.back_to_subscription}
            </Link>
          </>
        )}
      </div>
    </div>
  )
}
