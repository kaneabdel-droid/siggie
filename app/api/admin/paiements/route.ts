import { NextResponse, type NextRequest } from 'next/server'
import { getSharedAdminUser } from '@/utils/supabase/admin-identity'
import { createAdminClient } from '@/utils/supabase/admin'
import { isAdminEmail } from '@/lib/admin/auth'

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
