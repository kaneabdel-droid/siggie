import { NextResponse, type NextRequest } from 'next/server'
import { getSharedAdminUser } from '@/utils/supabase/admin-identity'
import { createAdminClient } from '@/utils/supabase/admin'
import { isAdminEmail } from '@/lib/admin/auth'
import { defaultPermissionsForRole, sanitizePermissions, type PermissionMap } from '@/lib/permissions'
import { genererEmailSynthetique } from '@/lib/auth-identifier'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const BAN_DUREE_DESACTIVATION = '87600h'

async function refuserSiCompteAdmin(utilisateurId: string): Promise<string | null> {
  const { data, error } = await createAdminClient().auth.admin.getUserById(utilisateurId)
  if (error) return error.message
  return isAdminEmail(data.user?.email)
    ? "Ce compte est un compte super-admin : il ne peut pas être désactivé ni retiré d'un GIE."
    : null
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSharedAdminUser()
    if (!isAdminEmail(user?.email)) {
      return NextResponse.json({ error: 'Non autorisé — veuillez vous reconnecter sur /admin/login.' }, { status: 401 })
    }

    const { id: gieId } = await context.params
    const body = await request.json().catch(() => null)
    const identifiant = String(body?.identifiant || '').trim()
    const password = String(body?.password || '')
    const role = String(body?.role || 'employe').trim() || 'employe'
    const permissions = (body?.permissions as PermissionMap | null) ?? null
    const emailOpt = String(body?.email || '').trim()
    const telephone = String(body?.telephone || '').trim()
    const nomComplet = String(body?.nomComplet || '').trim()

    if (!identifiant) return NextResponse.json({ error: "L'identifiant est requis" }, { status: 400 })
    if (!password || password.length < 6) {
      return NextResponse.json({ error: 'Le mot de passe doit contenir au moins 6 caractères' }, { status: 400 })
    }

    const supabase = createAdminClient()
    let authEmail = emailOpt
    if (!authEmail) {
      authEmail = identifiant.includes('@') ? identifiant.toLowerCase() : genererEmailSynthetique(identifiant)
    }

    const { data: created, error } = await supabase.auth.admin.createUser({
      email: authEmail,
      password,
      email_confirm: true,
      user_metadata: {
        existing_gie_id: gieId,
        role,
        identifiant: !identifiant.includes('@') ? identifiant : null,
        telephone: telephone || null,
        nom_complet: nomComplet || null,
      },
    })
    if (error) return NextResponse.json({ error: error.message }, { status: 400 })

    if (created.user) {
      const effectivePerms =
        role.toLowerCase() === 'admin'
          ? null
          : permissions
            ? sanitizePermissions(permissions)
            : defaultPermissionsForRole(role)
      const updatePayload: Record<string, any> = { permissions: effectivePerms }
      if (!identifiant.includes('@')) updatePayload.identifiant = identifiant
      if (telephone) updatePayload.telephone = telephone
      if (nomComplet) updatePayload.nom_complet = nomComplet
      await supabase.from('utilisateurs').update(updatePayload).eq('id', created.user.id)
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erreur serveur lors de la création du compte.' },
      { status: 500 }
    )
  }
}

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
    const body = await request.json().catch(() => null)
    const action = String(body?.action || '')
    const utilisateurId = String(body?.utilisateurId || '').trim()

    if (!utilisateurId) return NextResponse.json({ error: 'Utilisateur manquant.' }, { status: 400 })

    const supabase = createAdminClient()

    if (action === 'changerRole') {
      const role = String(body?.role || '').trim()
      if (!role) return NextResponse.json({ error: 'Le rôle ne peut pas être vide' }, { status: 400 })
      const { error } = await supabase.from('utilisateurs').update({ role }).eq('id', utilisateurId).eq('gie_id', gieId)
      if (error) return NextResponse.json({ error: error.message }, { status: 400 })
      return NextResponse.json({ success: true })
    }

    if (action === 'changerPermissions') {
      const perms = body?.permissions ? sanitizePermissions(body.permissions) : null
      const { error } = await supabase.from('utilisateurs').update({ permissions: perms }).eq('id', utilisateurId).eq('gie_id', gieId)
      if (error) return NextResponse.json({ error: error.message }, { status: 400 })
      return NextResponse.json({ success: true })
    }

    if (action === 'desactiver') {
      const refus = await refuserSiCompteAdmin(utilisateurId)
      if (refus) return NextResponse.json({ error: refus }, { status: 403 })
      const { error } = await supabase.auth.admin.updateUserById(utilisateurId, { ban_duration: BAN_DUREE_DESACTIVATION })
      if (error) return NextResponse.json({ error: error.message }, { status: 400 })
      return NextResponse.json({ success: true })
    }

    if (action === 'reactiver') {
      const { error } = await supabase.auth.admin.updateUserById(utilisateurId, { ban_duration: 'none' })
      if (error) return NextResponse.json({ error: error.message }, { status: 400 })
      return NextResponse.json({ success: true })
    }

    return NextResponse.json({ error: 'Action utilisateur invalide.' }, { status: 400 })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erreur serveur.' },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSharedAdminUser()
    if (!isAdminEmail(user?.email)) {
      return NextResponse.json({ error: 'Non autorisé — veuillez vous reconnecter sur /admin/login.' }, { status: 401 })
    }

    const { id: gieId } = await context.params
    const utilisateurId = String(request.nextUrl.searchParams.get('utilisateurId') || '').trim()
    if (!utilisateurId) return NextResponse.json({ error: 'Utilisateur manquant.' }, { status: 400 })

    const refus = await refuserSiCompteAdmin(utilisateurId)
    if (refus) return NextResponse.json({ error: refus }, { status: 403 })

    const supabase = createAdminClient()
    const { error } = await supabase.from('utilisateurs').delete().eq('id', utilisateurId).eq('gie_id', gieId)
    if (error) return NextResponse.json({ error: error.message }, { status: 400 })

    await supabase.auth.admin.updateUserById(utilisateurId, { ban_duration: BAN_DUREE_DESACTIVATION }).catch(() => {})
    return NextResponse.json({ success: true })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erreur serveur.' },
      { status: 500 }
    )
  }
}
