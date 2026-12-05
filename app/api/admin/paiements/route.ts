import { NextResponse, type NextRequest } from 'next/server'
import { getSharedAdminUser } from '@/utils/supabase/admin-identity'
import { createAdminClient } from '@/utils/supabase/admin'
import { isAdminEmail } from '@/lib/admin/auth'
import { applyPaymentResult } from '@/lib/payments/fulfill'

export async function PATCH(request: NextRequest) {
  try {
    const user = await getSharedAdminUser()
    if (!isAdminEmail(user?.email)) {
      return NextResponse.json({ error: 'Non autorisé — veuillez vous reconnecter sur /admin/login.' }, { status: 401 })
    }

    const body = await request.json().catch(() => ({}))
    const paymentId = String(body?.paymentId || '').trim()
    if (!paymentId) {
      return NextResponse.json({ error: 'ID du paiement manquant.' }, { status: 400 })
    }

    const admin = createAdminClient()
    const { data: paiement } = await admin
      .from('abonnement_paiements')
      .select('id, montant, provider, statut')
      .eq('id', paymentId)
      .maybeSingle()

    if (!paiement) return NextResponse.json({ error: 'Paiement introuvable' }, { status: 404 })
    if (paiement.provider !== 'virement') return NextResponse.json({ error: "Ce paiement n'est pas un virement" }, { status: 400 })
    if (paiement.statut !== 'pending') return NextResponse.json({ error: 'Ce paiement a déjà été traité' }, { status: 400 })

    await admin.from('abonnement_paiements').update({ provider_reference: paymentId }).eq('id', paymentId)

    const result = await applyPaymentResult('virement', {
      providerTransactionId: paymentId,
      status: 'completed',
    })

    return result.processed
      ? NextResponse.json({ success: true })
      : NextResponse.json({ error: 'Échec de la confirmation' }, { status: 400 })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erreur serveur lors de la confirmation.' },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const user = await getSharedAdminUser()
    if (!isAdminEmail(user?.email)) {
      return NextResponse.json({ error: 'Non autorisé — veuillez vous reconnecter sur /admin/login.' }, { status: 401 })
    }

    const { searchParams } = request.nextUrl
    const paymentId = searchParams.get('id')
    const deleteAllFailed = searchParams.get('failed') === '1'

    const admin = createAdminClient()

    if (deleteAllFailed) {
      const { error } = await admin
        .from('abonnement_paiements')
        .delete()
        .in('statut', ['failed', 'echoue'])
      if (error) return NextResponse.json({ error: error.message }, { status: 400 })
      return NextResponse.json({ success: true })
    }

    if (!paymentId) {
      return NextResponse.json({ error: 'ID du paiement manquant.' }, { status: 400 })
    }

    const { error } = await admin
      .from('abonnement_paiements')
      .delete()
      .eq('id', paymentId)
    if (error) return NextResponse.json({ error: error.message }, { status: 400 })

    return NextResponse.json({ success: true })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erreur serveur lors de la suppression du paiement.' },
      { status: 500 }
    )
  }
}
