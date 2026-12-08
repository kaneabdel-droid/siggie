import { NextResponse, type NextRequest } from 'next/server'
import { createClient as createSupabaseJsClient } from '@supabase/supabase-js'
import { createClient as createServerSupabase } from '@/utils/supabase/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const ALL_TENANT_TABLES: string[] = ["membres","campagnes","campagne_speculations","campagne_intrants","campagne_membres","campagne_membre_speculations","intrants","achats_intrants","distribution_intrants","credits","credit_lignes","factures","clients_externes","paiements_clients","remboursements","stock_nature_initial","sorties_stock_nature","imputations","comptes","transactions","budget_previsions","bilan_saisies","ristournes","fournisseurs_externes","journal_od","materiels","materiel_prestations","materiel_consommations","materiel_produits"]

const STORE_MAPPINGS: { localStore: string; table: string; fields: Record<string, string> }[] = [
  {
    "localStore": "membres",
    "table": "membres",
    "fields": {
      "nom": "nom",
      "telephone": "telephone",
      "village": "village"
    }
  },
  {
    "localStore": "campagnes",
    "table": "campagnes",
    "fields": {
      "nom": "nom",
      "annee": "annee",
      "statut": "statut"
    }
  },
  {
    "localStore": "intrants",
    "table": "intrants",
    "fields": {
      "nom": "nom",
      "categorie": "categorie",
      "stock": "quantite_stock",
      "prixUnitaire": "prix_unitaire"
    }
  },
  {
    "localStore": "credits",
    "table": "credits",
    "fields": {
      "montant": "montant",
      "statut": "statut",
      "date": "date_octroi"
    }
  },
  {
    "localStore": "factures",
    "table": "factures",
    "fields": {
      "montant": "montant_total",
      "statut": "statut",
      "date": "date_facture"
    }
  },
  {
    "localStore": "tresorerie",
    "table": "transactions",
    "fields": {
      "type": "type",
      "libelle": "description",
      "montant": "montant",
      "date": "date_transaction"
    }
  },
  {
    "localStore": "materiels",
    "table": "materiels",
    "fields": {
      "nom": "nom",
      "etat": "etat"
    }
  }
]

function corsHeaders(request: NextRequest): Record<string, string> {
  const origin = request.headers.get('origin') || ''
  const allowed =
    origin === 'https://www.dembasolution.com' ||
    /^http:\/\/(127\.0\.0\.1|localhost):(4173|3000|3001|3005)$/.test(origin)
  return {
    'Access-Control-Allow-Origin': allowed ? origin : 'https://www.dembasolution.com',
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  }
}

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: corsHeaders(request) })
}

async function resolveAuthenticatedClient(body?: { email?: string; password?: string } | null) {
  // 1. Direct email/password auth (Desktop Local -> SaaS)
  if (body?.email && body?.password) {
    const sb = createSupabaseJsClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false } }
    )
    const { data, error } = await sb.auth.signInWithPassword({
      email: String(body.email).trim(),
      password: String(body.password),
    })
    if (error || !data.user) {
      return { error: 'Email ou mot de passe SaaS invalide.', status: 401 as const }
    }
    return { sb, user: data.user }
  }

  // 2. Active SaaS cookie session (Mobile /local-app same-origin)
  const sb = await createServerSupabase()
  const { data } = await sb.auth.getUser()
  if (!data?.user) {
    return { error: 'Session SaaS requise : connectez-vous avec votre email et mot de passe.', status: 401 as const }
  }
  return { sb, user: data.user }
}

async function resolveTenantContext(sb: any, userId: string) {
  let tenantId: string | null = null
  let orgName = 'SIGGIE'
  try {
    const { data: uRow } = await sb
      .from('utilisateurs')
      .select('gie_id')
      .eq('id', userId)
      .maybeSingle()
    tenantId = uRow?.['gie_id'] ?? null
    if (tenantId) {
      const { data: orgRow } = await sb
        .from('gies')
        .select('nom')
        .eq('id', tenantId)
        .maybeSingle()
      if (orgRow?.['nom']) orgName = String(orgRow['nom'])
    }
  } catch {
    // RLS still scopes queries cleanly
  }
  return { tenantId, orgName }
}

async function exportTenantData(sb: any, user: any) {
  const { tenantId, orgName } = await resolveTenantContext(sb, user.id)
  const stores: Record<string, any[]> = {}
  const counts: Record<string, number> = {}

  for (const m of STORE_MAPPINGS) {
    try {
      let q = sb.from(m.table).select('*').limit(500)
      if (tenantId) q = q.eq('gie_id', tenantId)
      const { data: rows, error } = await q
      if (error || !Array.isArray(rows)) continue
      const mapped = rows.map((row: any) => {
        const rec: Record<string, any> = {
          id: String(row.id || crypto.randomUUID()),
          updatedAt: String(row.updated_at || row.created_at || new Date().toISOString()),
        }
        for (const [localKey, dbCol] of Object.entries(m.fields)) {
          if (row[dbCol] !== undefined && row[dbCol] !== null) {
            rec[localKey] = row[dbCol]
          }
        }
        return rec
      })
      stores[m.localStore] = mapped
      counts[m.localStore] = mapped.length
    } catch {
      // Skip unavailable table without blocking other modules
    }
  }

  const rawTables: Record<string, any[]> = {}
  for (const tbl of ALL_TENANT_TABLES) {
    try {
      let q = sb.from(tbl).select('*').limit(500)
      const { data: rRows, error: rErr } = await q
      if (!rErr && Array.isArray(rRows)) {
        rawTables[tbl] = rRows
        counts[tbl] = rRows.length
      }
    } catch {}
  }

  return {
    ok: true,
    rawTables,
    app: 'siggie',
    organizationName: orgName,
    userEmail: user.email || '',
    tenantId,
    stores,
    counts,
    exportedAt: new Date().toISOString(),
  }
}

async function importLocalData(sb: any, user: any, incomingStores: Record<string, any[]>, incomingRawTables?: Record<string, any[]>) {
  const { tenantId, orgName } = await resolveTenantContext(sb, user.id)
  const importedCounts: Record<string, number> = {}
  const skippedTables: string[] = []

  for (const m of STORE_MAPPINGS) {
    const items = incomingStores?.[m.localStore]
    if (!Array.isArray(items) || items.length === 0) continue

    let okCount = 0
    for (const item of items) {
      if (!item || item.deleted) continue
      const row: Record<string, any> = {}
      if (tenantId) row['gie_id'] = tenantId
      for (const [localKey, dbCol] of Object.entries(m.fields)) {
        if (item[localKey] !== undefined && item[localKey] !== null && item[localKey] !== '') {
          row[dbCol] = item[localKey]
        }
      }
      if (Object.keys(row).length === 0) continue
      try {
        // Use idempotent upsert when local ID is a valid UUID
        const isUuid = typeof item.id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(item.id)
        if (isUuid) {
          row.id = item.id
          const { error } = await sb.from(m.table).upsert(row, { onConflict: 'id' })
          if (!error) okCount++
        } else {
          const { error } = await sb.from(m.table).insert(row)
          if (!error) okCount++
        }
      } catch {
        // Keep going for other rows
      }
    }
    importedCounts[m.localStore] = okCount
    if (okCount === 0 && items.length > 0) skippedTables.push(m.table)
  }

  if (incomingRawTables && typeof incomingRawTables === 'object') {
    for (const tbl of ALL_TENANT_TABLES) {
      const rows = incomingRawTables[tbl]
      if (!Array.isArray(rows) || rows.length === 0) continue
      let c = 0
      for (const r of rows) {
        if (!r || typeof r !== 'object') continue
        try {
          const payload = { ...r }
          const { error } = await sb.from(tbl).upsert(payload, { onConflict: 'id' })
          if (!error) c++
        } catch {}
      }
      if (c > 0) importedCounts[tbl] = c
    }
  }

  return {
    ok: true,
    app: 'siggie',
    organizationName: orgName,
    importedCounts,
    skippedTables,
    importedAt: new Date().toISOString(),
  }
}

export async function GET(request: NextRequest) {
  const headers = corsHeaders(request)
  try {
    const auth = await resolveAuthenticatedClient(null)
    if ('error' in auth) {
      return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status, headers })
    }
    const payload = await exportTenantData(auth.sb, auth.user)
    return NextResponse.json(payload, { headers })
  } catch {
    return NextResponse.json({ ok: false, error: 'Erreur serveur lors de la passerelle SaaS/Local.' }, { status: 500, headers })
  }
}

export async function POST(request: NextRequest) {
  const headers = corsHeaders(request)
  try {
    const body = await request.json().catch(() => null)
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ ok: false, error: 'JSON invalide' }, { status: 400, headers })
    }
    const auth = await resolveAuthenticatedClient(body)
    if ('error' in auth) {
      return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status, headers })
    }
    if (body.action === 'import') {
      const res = await importLocalData(auth.sb, auth.user, body.stores || {}, body.rawTables)
      return NextResponse.json(res, { headers })
    }
    const payload = await exportTenantData(auth.sb, auth.user)
    return NextResponse.json(payload, { headers })
  } catch {
    return NextResponse.json({ ok: false, error: 'Erreur serveur lors de la passerelle SaaS/Local.' }, { status: 500, headers })
  }
}
