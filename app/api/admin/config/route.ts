import { NextResponse, type NextRequest } from 'next/server'
import { getSharedAdminUser } from '@/utils/supabase/admin-identity'
import { createAdminClient } from '@/utils/supabase/admin'
import { isAdminEmail } from '@/lib/admin/auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  try {
    const user = await getSharedAdminUser()
    if (!isAdminEmail(user?.email)) {
      return NextResponse.json({ error: 'Non autorisé — veuillez vous reconnecter sur /admin/login.' }, { status: 401 })
    }

    const body = await request.json().catch(() => null)
    const provider = body?.provider === 'chariow' ? 'chariow' : body?.provider === 'maketou' ? 'maketou' : null
    const montant = parseInt(String(body?.montant || ''), 10)
    const productId = String(body?.productId || '').trim()

    if (!provider) return NextResponse.json({ error: 'Prestataire invalide.' }, { status: 400 })
    if (!montant || !productId) return NextResponse.json({ error: 'Montant et identifiant produit requis.' }, { status: 400 })

    const admin = createAdminClient()
    const { error } =
      provider === 'chariow'
        ? await admin
            .from('chariow_produits')
            .upsert({ montant, product_id: productId, updated_at: new Date().toISOString() })
        : await admin.from('maketou_produits').upsert({ montant, product_id: productId })
    if (error) return NextResponse.json({ error: error.message }, { status: 400 })

    return NextResponse.json({ success: true })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erreur serveur lors de la sauvegarde.' },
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
    const provider = searchParams.get('provider') === 'chariow' ? 'chariow' : searchParams.get('provider') === 'maketou' ? 'maketou' : null
    const montant = parseInt(String(searchParams.get('montant') || ''), 10)

    if (!provider || !montant) {
      return NextResponse.json({ error: 'Paramètres invalides.' }, { status: 400 })
    }

    const admin = createAdminClient()
    const table = provider === 'chariow' ? 'chariow_produits' : 'maketou_produits'
    const { error } = await admin.from(table).delete().eq('montant', montant)
    if (error) return NextResponse.json({ error: error.message }, { status: 400 })

    return NextResponse.json({ success: true })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erreur serveur lors de la suppression.' },
      { status: 500 }
    )
  }
}
