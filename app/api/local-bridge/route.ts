import { NextResponse, type NextRequest } from 'next/server'
import { createClient as createSupabaseJsClient } from '@supabase/supabase-js'
import { createClient as createServerSupabase } from '@/utils/supabase/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const ALL_TENANT_TABLES: string[] = [
  'gies',
  'utilisateurs',
  'membres',
  'campagnes',
  'campagne_speculations',
  'campagne_intrants',
  'campagne_membres',
  'campagne_membre_speculations',
  'intrants',
  'achats_intrants',
  'distribution_intrants',
  'credits',
  'credit_lignes',
  'factures',
  'clients_externes',
  'paiements_clients',
  'remboursements',
  'stock_nature_initial',
  'sorties_stock_nature',
  'imputations',
  'comptes',
  'transactions',
  'budget_previsions',
  'bilan_saisies',
  'ristournes',
  'fournisseurs_externes',
  'journal_od',
  'materiels',
  'materiel_prestations',
  'materiel_consommations',
  'materiel_produits',
  'support_messages',
]

const STORE_MAPPINGS: { localStore: string; table: string; fields: Record<string, string>; defaults?: Record<string, any> }[] = [
  {
    localStore: 'membres',
    table: 'membres',
    fields: { nom: 'nom', prenom: 'prenom', telephone: 'telephone', village: 'village', superficie: 'superficie', statut: 'statut' },
  },
  {
    localStore: 'campagnes',
    table: 'campagnes',
    fields: {
      nom: 'nom',
      dateDebut: 'date_debut',
      dateFin: 'date_fin',
      statut: 'statut',
      produitCollecte: 'produit_collecte',
      prixCollecte: 'prix_collecte',
      modeRemboursement: 'mode_remboursement',
    },
  },
  {
    localStore: 'intrants',
    table: 'intrants',
    fields: {
      nom: 'nom',
      type: 'type_intrant',
      stock: 'quantite_stock',
      prixUnitaire: 'prix_unitaire',
      campagneId: 'campagne_id',
      description: 'description',
    },
  },
  {
    localStore: 'distributions',
    table: 'distribution_intrants',
    fields: {
      campagneId: 'campagne_id',
      membreId: 'membre_id',
      intrantId: 'intrant_id',
      quantite: 'quantite',
      prixUnitaire: 'prix_unitaire',
      date: 'date_distribution',
    },
  },
  {
    localStore: 'credits',
    table: 'credits',
    fields: {
      campagneId: 'campagne_id',
      membreId: 'membre_id',
      montant: 'montant_demande',
      but: 'but_credit',
      statut: 'statut',
      date: 'date_demande',
    },
  },
  {
    localStore: 'factures',
    table: 'factures',
    fields: {
      campagneId: 'campagne_id',
      membreId: 'membre_id',
      clientNom: 'client_nom',
      montantTotal: 'montant_total',
      montantPaye: 'montant_paye',
      statut: 'statut',
      date: 'date_emission',
    },
  },
  {
    localStore: 'remboursements',
    table: 'remboursements',
    fields: {
      campagneId: 'campagne_id',
      factureId: 'facture_id',
      membreId: 'membre_id',
      mode: 'type_remboursement',
      montant: 'montant_fcfa',
      quantiteNature: 'quantite_nature',
      date: 'date_paiement',
    },
  },
  {
    localStore: 'comptes',
    table: 'comptes',
    fields: { nom: 'nom', type: 'type', soldeInitial: 'solde_initial', soldeActuel: 'solde_actuel' },
  },
  {
    localStore: 'transactions',
    table: 'transactions',
    fields: {
      type: 'type_transaction',
      type_transaction: 'type_transaction',
      montant: 'montant',
      motif: 'motif',
      date: 'date_transaction',
      date_transaction: 'date_transaction',
      compteId: 'compte_id',
      compte_id: 'compte_id',
      campagneId: 'campagne_id',
      campagne_id: 'campagne_id',
      imputationId: 'imputation_id',
      imputation_id: 'imputation_id',
      typePiece: 'type_piece',
      type_piece: 'type_piece',
    },
  },
  {
    localStore: 'materiels',
    table: 'materiels',
    fields: {
      nom: 'nom',
      type: 'type',
      etat: 'etat',
      valeur: 'valeur_acquisition',
      dateAcquisition: 'date_acquisition',
    },
  },
  {
    localStore: 'prestations',
    table: 'materiel_prestations',
    fields: {
      materielId: 'materiel_id',
      campagneId: 'campagne_id',
      date: 'date_prestation',
      montant: 'montant',
      type: 'type_prestation',
      fournisseur: 'client_nom',
    },
    defaults: { nature: 'prestation' },
  },
  {
    localStore: 'consommations',
    table: 'materiel_consommations',
    fields: {
      materielId: 'materiel_id',
      campagneId: 'campagne_id',
      date: 'date_consommation',
      type: 'type_consommation',
      montant: 'montant',
      fournisseur: 'fournisseur',
      referencePiece: 'reference_piece',
    },
    defaults: { nature: 'consommation' },
  },
  {
    localStore: 'imputations',
    table: 'imputations',
    fields: {
      libelle: 'libelle',
      compte: 'compte',
      categorie: 'categorie',
      nature: 'nature',
      code: 'compte',
      type: 'nature',
    },
  },
  {
    localStore: 'clients_externes',
    table: 'clients_externes',
    fields: { nom: 'nom', telephone: 'telephone', code_client: 'code_client', solde_initial: 'solde_initial' },
  },
  {
    localStore: 'fournisseurs_externes',
    table: 'fournisseurs_externes',
    fields: { nom: 'nom', telephone: 'telephone', adresse: 'adresse', code_fournisseur: 'code_fournisseur', solde_initial: 'solde_initial' },
  },
  {
    localStore: 'journal_od',
    table: 'journal_od',
    fields: {
      date_operation: 'date_operation',
      libelle: 'libelle',
      montant: 'montant',
      tiers_type: 'tiers_type',
      tiers_id: 'tiers_id',
      tiers_nom: 'tiers_nom',
      campagne_id: 'campagne_id',
      imputation_id: 'imputation_id',
      reference_piece: 'reference_piece',
      sens: 'sens',
    },
  },
  {
    localStore: 'paiements_clients',
    table: 'paiements_clients',
    fields: { client_id: 'client_id', montant: 'montant', date_paiement: 'date_paiement', motif: 'motif' },
  },
  {
    localStore: 'budget_previsions',
    table: 'budget_previsions',
    fields: {
      campagneId: 'campagne_id',
      imputationId: 'imputation_id',
      libelle: 'libelle',
      montantPrevu: 'montant_prevu',
      type: 'type',
    },
  },
]

function corsHeaders(request: NextRequest): Record<string, string> {
  const origin = request.headers.get('origin') || ''
  const allowed =
    origin === 'https://www.dembasolution.com' ||
    origin === 'https://dembasolution.com' ||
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
      const msg = String(error?.message || '').toLowerCase()
      if (msg.includes('banned') || msg.includes('disabled') || msg.includes('désactiv')) {
        return { error: 'Compte utilisateur désactivé par l’administrateur.', status: 403 as const, disabled: true }
      }
      return { error: 'Email ou mot de passe SaaS invalide.', status: 401 as const }
    }
    const { data: uCheck } = await sb
      .from('utilisateurs')
      .select('statut')
      .eq('id', data.user.id)
      .maybeSingle()
    if (uCheck && (uCheck as any).statut === 'desactive') {
      return { error: 'Compte utilisateur désactivé par l’administrateur.', status: 403 as const, disabled: true }
    }
    return { sb, user: data.user }
  }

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

async function fetchAllTableRows(sb: any, table: string, tenantId: string | null): Promise<any[]> {
  const PAGE_SIZE = 1000
  const MAX_PAGES = 20

  const runPaged = async (filterByTenant: boolean): Promise<{ rows: any[]; ok: boolean }> => {
    const all: any[] = []
    for (let page = 0; page < MAX_PAGES; page++) {
      let q = sb.from(table).select('*').range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1)
      if (filterByTenant && tenantId) q = q.eq('gie_id', tenantId)
      const { data, error } = await q
      if (error) return { rows: [], ok: false }
      if (!Array.isArray(data) || data.length === 0) break
      all.push(...data)
      if (data.length < PAGE_SIZE) break
    }
    return { rows: all, ok: true }
  }

  // Try scoped by gie_id first; if the table doesn't have a gie_id column, fall back to RLS-scoped select
  if (tenantId) {
    if (table === 'gies') {
      const { data, error } = await sb.from('gies').select('*').eq('id', tenantId)
      if (!error && Array.isArray(data)) return data
    }
    const first = await runPaged(true)
    if (first.ok) return first.rows
  }
  const fallback = await runPaged(false)
  return fallback.ok ? fallback.rows : []
}

async function exportTenantData(sb: any, user: any) {
  const { tenantId, orgName } = await resolveTenantContext(sb, user.id)
  const rawTables: Record<string, any[]> = {}
  const counts: Record<string, number> = {}

  for (const tbl of ALL_TENANT_TABLES) {
    try {
      const rows = await fetchAllTableRows(sb, tbl, tenantId)
      rawTables[tbl] = rows
      if (rows.length > 0) counts[tbl] = rows.length
    } catch {
      rawTables[tbl] = []
    }
  }

  // Build intrant price lookup so distributions always have prixUnitaire
  const intrantPrices = new Map<string, number>()
  for (const intr of rawTables['intrants'] || []) {
    if (intr?.id) intrantPrices.set(String(intr.id), Number(intr.prix_unitaire || 0))
  }
  const compteNames = new Map<string, string>()
  for (const c of rawTables['comptes'] || []) {
    if (c?.id) compteNames.set(String(c.id), String(c.nom || c.type || 'Caisse'))
  }

  const stores: Record<string, any[]> = {}
  for (const m of STORE_MAPPINGS) {
    const rows = rawTables[m.table] || []
    const mapped = rows.map((row: any) => {
      const rec: Record<string, any> = {
        ...row,
        id: String(row.id || crypto.randomUUID()),
        updatedAt: String(row.updated_at || row.created_at || new Date().toISOString()),
        ...(m.defaults || {}),
      }
      for (const [localKey, dbCol] of Object.entries(m.fields)) {
        if (row[dbCol] !== undefined && row[dbCol] !== null) {
          rec[localKey] = row[dbCol]
        }
      }
      if (m.localStore === 'distributions' && !rec.prixUnitaire && rec.intrantId) {
        rec.prixUnitaire = intrantPrices.get(String(rec.intrantId)) || 0
      }
      if (m.localStore === 'transactions' && rec.compteId && compteNames.has(String(rec.compteId))) {
        rec.compte = compteNames.get(String(rec.compteId))
      }
      if (m.localStore === 'remboursements') {
        const modeRaw = String(rec.mode || '').toLowerCase()
        rec.mode = modeRaw.includes('nature') ? 'nature' : 'especes'
      }
      return rec
    })
    stores[m.localStore] = mapped
  }

  const totalRawRecords = Object.values(rawTables).reduce((s, arr) => s + (Array.isArray(arr) ? arr.length : 0), 0)

  return {
    ok: true,
    rawTables,
    app: 'siggie',
    organizationName: orgName,
    userEmail: user.email || '',
    userId: user.id || null,
    tenantId,
    stores,
    counts,
    totalRawRecords,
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
        const isUuid = typeof item.id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(item.id)
        if (isUuid) {
          row.id = item.id
          const { error } = await sb.from(m.table).upsert(row, { onConflict: 'id' })
          if (!error) okCount++
        } else {
          const { error } = await sb.from(m.table).insert(row)
          if (!error) okCount++
        }
      } catch { }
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
          const payload: Record<string, any> = { ...r, gie_id: tenantId }
          let attempt = 0
          while (attempt < 6) {
            const { error } = await sb.from(tbl).upsert(payload, { onConflict: 'id' })
            if (!error) {
              c++
              break
            }
            const msg = String(error.message || '')
            const colMatch =
              msg.match(/Could not find the '([^']+)' column/i) ||
              msg.match(/column "([^"]+)" of relation/i) ||
              msg.match(/column [^.]+\.([a-zA-Z0-9_]+) does not exist/i)
            if (colMatch && colMatch[1] && colMatch[1] in payload) {
              delete payload[colMatch[1]]
              attempt++
              continue
            }
            break
          }
        } catch { }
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
      return NextResponse.json({ ok: false, error: auth.error, disabled: Boolean((auth as any).disabled) }, { status: auth.status, headers })
    }
    if (body.action === 'status') {
      return NextResponse.json({ ok: true, active: true, userId: auth.user.id, email: auth.user.email }, { headers })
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
