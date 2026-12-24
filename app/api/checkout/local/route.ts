import crypto from 'crypto'
import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/utils/supabase/server'
import { createAdminClient } from '@/utils/supabase/admin'
import { initiateMaketouPayment } from '@/lib/payments/maketou'
import { siteUrl } from '@/lib/payments/config'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type LocalPlan = 'standard' | 'medium' | 'premium'
type LocalFormule = 'unlimited_full' | 'unlimited_tranche1' | 'annual'
type LocalMethod = 'maketou' | 'caisse'

const LOCAL_PRICES: Record<LocalPlan, Record<LocalFormule, number>> = {
  standard: {
    unlimited_full: 150000,
    unlimited_tranche1: 75000,
    annual: 40000,
  },
  medium: {
    unlimited_full: 250000,
    unlimited_tranche1: 125000,
    annual: 60000,
  },
  premium: {
    unlimited_full: 300000,
    unlimited_tranche1: 150000,
    annual: 75000,
  },
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null)
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ ok: false, error: 'Requête JSON invalide.' }, { status: 400 })
    }

    const plan = String(body.plan || 'standard') as LocalPlan
    const formule = String(body.formule || 'unlimited_full') as LocalFormule
    const method = String(body.method || 'maketou') as LocalMethod
    const gieName = String(body.gieName || '').trim()
    const email = String(body.email || '').trim()
    const phoneLocal = String(body.phoneLocal || '').trim()
    const maxDevices = Math.max(1, Math.min(500, parseInt(String(body.maxDevices || '1'), 10) || 1))

    if (!['standard', 'medium', 'premium'].includes(plan)) {
      return NextResponse.json({ ok: false, error: 'Palier invalide.' }, { status: 400 })
    }
    if (!['unlimited_full', 'unlimited_tranche1', 'annual'].includes(formule)) {
      return NextResponse.json({ ok: false, error: 'Formule locale invalide.' }, { status: 400 })
    }
    if (!['maketou', 'caisse'].includes(method)) {
      return NextResponse.json({ ok: false, error: 'Moyen de paiement invalide.' }, { status: 400 })
    }
    if (!gieName) {
      return NextResponse.json({ ok: false, error: 'Veuillez indiquer le nom de votre GIE ou structure.' }, { status: 400 })
    }
    if (!email || !email.includes('@')) {
      return NextResponse.json({ ok: false, error: 'Veuillez saisir une adresse e-mail valide pour recevoir votre clé.' }, { status: 400 })
    }
    if (!phoneLocal) {
      return NextResponse.json({ ok: false, error: 'Veuillez renseigner votre numéro de téléphone.' }, { status: 400 })
    }

    const montant = LOCAL_PRICES[plan][formule]
    const reference = `LOC-${crypto.randomBytes(4).toString('hex').toUpperCase()}`
    const admin = createAdminClient()

    // Si l'utilisateur est connecté à un GIE SIGGIE, on trace aussi la commande dans abonnement_paiements
    let paymentRowId: string | null = null
    try {
      const supabase = await createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        const { data: userData } = await supabase
          .from('utilisateurs')
          .select('gie_id')
          .eq('id', user.id)
          .single()
        if (userData?.gie_id) {
          const { data: inserted } = await admin
            .from('abonnement_paiements')
            .insert({
              gie_id: userData.gie_id,
              niveau: plan,
              montant,
              provider: method === 'maketou' ? 'maketou' : 'virement',
              moyen_paiement: method === 'maketou' ? 'maketou' : 'caisse',
              devise: 'XOF',
              statut: 'pending',
              provider_reference: reference,
            })
            .select('id')
            .single()
          paymentRowId = inserted?.id ?? null
        }
      }
    } catch {
      // Commande visiteur sans compte SaaS : on poursuit normalement
    }

    if (method === 'caisse') {
      return NextResponse.json({
        ok: true,
        caisse: true,
        reference,
        montant,
        plan,
        formule,
        gieName,
        maxDevices,
      })
    }

    // Paiement en ligne via Maketou
    const { data: produit } = await admin
      .from('maketou_produits')
      .select('product_id')
      .eq('montant', montant)
      .maybeSingle()

    const maketouProductId = produit?.product_id || process.env.MAKETOU_PRODUCT_ID || null
    if (!maketouProductId) {
      return NextResponse.json(
        {
          ok: false,
          error: `Aucun produit Maketou n’est encore configuré pour ${montant.toLocaleString('fr-FR')} FCFA. Vous pouvez régler par Paiement direct caisse ou configurer ce montant dans Admin → Configuration → Maketou.`,
        },
        { status: 400 }
      )
    }

    const returnUrl = `${siteUrl}/checkout?mode=local&paid=1&ref=${encodeURIComponent(reference)}&plan=${encodeURIComponent(plan)}&formule=${encodeURIComponent(formule)}&montant=${montant}&client=${encodeURIComponent(gieName)}&email=${encodeURIComponent(email)}&tel=${encodeURIComponent(phoneLocal)}&postes=${maxDevices}`
    const result = await initiateMaketouPayment({
      productId: maketouProductId,
      reference: paymentRowId || reference,
      phoneLocal,
      countryCode: 'SN',
      customerEmail: email,
      returnUrl,
      montantAttendu: montant,
    })

    if (!result.ok) {
      if (paymentRowId) {
        await admin.from('abonnement_paiements').update({ statut: 'failed' }).eq('id', paymentRowId)
      }
      return NextResponse.json({ ok: false, error: result.error }, { status: 400 })
    }

    if (paymentRowId) {
      await admin
        .from('abonnement_paiements')
        .update({ provider_reference: result.providerTransactionId, checkout_url: result.checkoutUrl })
        .eq('id', paymentRowId)
    }

    return NextResponse.json({
      ok: true,
      checkoutUrl: result.checkoutUrl,
      reference,
    })
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Erreur serveur lors du paiement local.' },
      { status: 500 }
    )
  }
}
