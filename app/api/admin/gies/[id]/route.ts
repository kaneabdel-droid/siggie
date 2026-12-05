import { NextResponse, type NextRequest } from 'next/server'
import { getSharedAdminUser } from '@/utils/supabase/admin-identity'
import { createAdminClient } from '@/utils/supabase/admin'
import { isAdminEmail } from '@/lib/admin/auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSharedAdminUser()
    if (!isAdminEmail(user?.email)) {
      return NextResponse.json({ error: 'Non autorisé — veuillez vous reconnecter sur /admin/login.' }, { status: 401 })
    }

    const { id: gieId } = await context.params
    const body = await request.json().catch(() => ({}))
    const action = body?.action

    const supabase = createAdminClient()

    if (action === 'suspend') {
      const { error } = await supabase.from('gies').update({ compte_verrouille: true }).eq('id', gieId)
      if (error) return NextResponse.json({ error: error.message }, { status: 400 })
      return NextResponse.json({ success: true })
    }

    if (action === 'reactivate') {
      const { error } = await supabase.from('gies').update({ compte_verrouille: false, essai_expire_le: null }).eq('id', gieId)
      if (error) return NextResponse.json({ error: error.message }, { status: 400 })
      return NextResponse.json({ success: true })
    }

    if (action === 'changerForfait') {
      const niveau = String(body?.forfait || '').trim()
      if (!['standard', 'medium', 'premium'].includes(niveau)) {
        return NextResponse.json({ error: 'Forfait invalide.' }, { status: 400 })
      }
      const { error } = await supabase.from('gies').update({ subscription_tier: niveau }).eq('id', gieId)
      if (error) return NextResponse.json({ error: error.message }, { status: 400 })
      return NextResponse.json({ success: true })
    }

    if (action === 'prolongerEssai') {
      const jours = Math.max(1, parseInt(String(body?.jours || '7'), 10) || 7)
      const nouvelleDate = new Date(Date.now() + jours * 24 * 60 * 60 * 1000).toISOString()
      const { error } = await supabase.from('gies').update({ essai_expire_le: nouvelleDate }).eq('id', gieId)
      if (error) return NextResponse.json({ error: error.message }, { status: 400 })
      return NextResponse.json({ success: true })
    }

    return NextResponse.json({ error: 'Action invalide.' }, { status: 400 })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erreur serveur.' },
      { status: 500 }
    )
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSharedAdminUser()
    if (!isAdminEmail(user?.email)) {
      return NextResponse.json({ error: 'Non autorisé — veuillez vous reconnecter sur /admin/login.' }, { status: 401 })
    }

    const { id: gieId } = await context.params
    const supabase = createAdminClient()

    const { data: utilisateurs } = await supabase.from('utilisateurs').select('id').eq('gie_id', gieId)

    const { error } = await supabase.from('gies').delete().eq('id', gieId)
    if (error) return NextResponse.json({ error: error.message }, { status: 400 })

    const echecsSuppressionAuth: string[] = []
    for (const u of utilisateurs ?? []) {
      try {
        const { data: authInfo } = await supabase.auth.admin.getUserById(u.id)
        if (isAdminEmail(authInfo?.user?.email)) continue
        const { error: authDeleteError } = await supabase.auth.admin.deleteUser(u.id)
        if (authDeleteError) echecsSuppressionAuth.push(`${u.id} (${authDeleteError.message})`)
      } catch (e) {
        echecsSuppressionAuth.push(`${u.id} (${e instanceof Error ? e.message : String(e)})`)
      }
    }

    if (echecsSuppressionAuth.length > 0) {
      return NextResponse.json({
        success: true,
        warning: `GIE supprimé, mais ${echecsSuppressionAuth.length} compte(s) auth n'ont pas pu être supprimés.`,
      })
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erreur serveur lors de la suppression du GIE.' },
      { status: 500 }
    )
  }
}
