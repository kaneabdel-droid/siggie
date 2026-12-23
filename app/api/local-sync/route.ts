import { NextResponse, type NextRequest } from 'next/server'
import { readLocalDb, writeLocalDb, replaceAllTablesFromSaas, getLocalDataDir } from '@/lib/local-engine/store'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const DEFAULT_SAAS_ORIGIN = 'https://www.dembasolution.com'

function encodeSyncCreds(email: string, password: string): string {
  return Buffer.from(JSON.stringify({ email, password }), 'utf8').toString('base64')
}

function decodeSyncCreds(encoded?: string): { email: string; password: string } | null {
  if (!encoded) return null
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64').toString('utf8'))
    if (parsed?.email && parsed?.password) return parsed
  } catch {}
  return null
}

function buildPushPayload(db: ReturnType<typeof readLocalDb>) {
  const rawTables: Record<string, any[]> = {}
  for (const [tbl, rows] of Object.entries(db.tables || {})) {
    if (tbl === 'gies' || tbl === 'utilisateurs') continue
    if (Array.isArray(rows) && rows.length > 0) rawTables[tbl] = rows
  }
  return rawTables
}

export async function GET() {
  if (process.env.DEMBA_LOCAL_MODE !== '1') {
    return NextResponse.json({ error: 'Local mode disabled' }, { status: 404 })
  }
  const db = readLocalDb()
  const tableCounts: Record<string, number> = {}
  let totalRows = 0
  for (const [tbl, rows] of Object.entries(db.tables || {})) {
    const n = Array.isArray(rows) ? rows.length : 0
    tableCounts[tbl] = n
    totalRows += n
  }
  const activeGie = (db.tables['gies'] || []).find((g) => g.id === db.activeGieId)
  const safeMeta = db.saasMeta
    ? {
        lastPullAt: db.saasMeta.lastPullAt,
        lastPushAt: db.saasMeta.lastPushAt,
        organizationName: db.saasMeta.organizationName,
        userEmail: db.saasMeta.userEmail,
        saasOrigin: db.saasMeta.saasOrigin,
        autoSyncEnabled: db.saasMeta.autoSyncEnabled,
        accountDisabled: db.saasMeta.accountDisabled,
        disabledReason: db.saasMeta.disabledReason,
      }
    : null
  return NextResponse.json({
    ok: true,
    organizationName: activeGie?.nom || db.saasMeta?.organizationName || 'SIGGIE Local',
    dataDir: getLocalDataDir(),
    updatedAt: db.updatedAt,
    saasMeta: safeMeta,
    totalRows,
    tableCounts,
  })
}

export async function POST(request: NextRequest) {
  if (process.env.DEMBA_LOCAL_MODE !== '1') {
    return NextResponse.json({ error: 'Local mode disabled' }, { status: 404 })
  }
  try {
    const body = await request.json()
    const action = String(body.action || 'pull')
    const dbCurrent = readLocalDb()
    const saasOrigin = String(body.saasOrigin || dbCurrent.saasMeta?.saasOrigin || DEFAULT_SAAS_ORIGIN).trim().replace(/\/+$/, '')

    if (action === 'backup') {
      return NextResponse.json({ ok: true, backup: dbCurrent })
    }

    if (action === 'restore' && body.backup && typeof body.backup === 'object' && body.backup.tables) {
      writeLocalDb(body.backup)
      return NextResponse.json({ ok: true, restored: true })
    }

    if (action === 'toggle-auto-sync') {
      dbCurrent.saasMeta = {
        ...(dbCurrent.saasMeta || {}),
        autoSyncEnabled: Boolean(body.enabled),
      }
      writeLocalDb(dbCurrent)
      return NextResponse.json({ ok: true, autoSyncEnabled: dbCurrent.saasMeta.autoSyncEnabled })
    }

    if (action === 'auto-sync') {
      const creds = decodeSyncCreds(dbCurrent.saasMeta?.syncCreds)
      if (!dbCurrent.saasMeta?.autoSyncEnabled || !creds) {
        return NextResponse.json({ ok: true, skipped: true })
      }
      const businessTables = Object.entries(dbCurrent.tables || {}).filter(([k]) => k !== 'gies' && k !== 'utilisateurs')
      const businessCount = businessTables.reduce((s, [, r]) => s + (Array.isArray(r) ? r.length : 0), 0)

      // 1. Si base locale vierge (nouvel appareil), récupération automatique depuis le Cloud
      if (businessCount === 0) {
        const res = await fetch(`${saasOrigin}/api/local-bridge`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'export', email: creds.email, password: creds.password }),
        })
        const data = await res.json().catch(() => null)
        if (res.status === 403 || data?.disabled) {
          dbCurrent.saasMeta = { ...(dbCurrent.saasMeta || {}), accountDisabled: true, disabledReason: data?.error || 'Compte désactivé' }
          writeLocalDb(dbCurrent)
          return NextResponse.json({ ok: false, disabled: true, error: dbCurrent.saasMeta.disabledReason }, { status: 403 })
        }
        if (res.ok && data?.ok) {
          replaceAllTablesFromSaas({
            rawTables: data.rawTables || {},
            tenantId: data.tenantId,
            organizationName: data.organizationName,
            userEmail: data.userEmail || creds.email,
            userId: data.userId,
          })
          const refreshed = readLocalDb()
          refreshed.saasMeta = {
            ...(refreshed.saasMeta || {}),
            saasOrigin,
            autoSyncEnabled: true,
            syncCreds: dbCurrent.saasMeta.syncCreds,
            accountDisabled: false,
            disabledReason: undefined,
          }
          writeLocalDb(refreshed)
          return NextResponse.json({ ok: true, mode: 'auto-pull', restored: true })
        }
        return NextResponse.json({ ok: false, error: data?.error || 'Échec auto-pull' })
      }

      // 2. Sinon, sauvegarde continue Local -> Cloud si modifications depuis le dernier push
      const needsPush = !dbCurrent.saasMeta?.lastPushAt || (dbCurrent.updatedAt > dbCurrent.saasMeta.lastPushAt)
      if (needsPush) {
        const rawTables = buildPushPayload(dbCurrent)
        const res = await fetch(`${saasOrigin}/api/local-bridge`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'import', email: creds.email, password: creds.password, stores: {}, rawTables }),
        })
        const data = await res.json().catch(() => null)
        if (res.status === 403 || data?.disabled) {
          dbCurrent.saasMeta = { ...(dbCurrent.saasMeta || {}), accountDisabled: true, disabledReason: data?.error || 'Compte désactivé' }
          writeLocalDb(dbCurrent)
          return NextResponse.json({ ok: false, disabled: true, error: dbCurrent.saasMeta.disabledReason }, { status: 403 })
        }
        if (res.ok && data?.ok) {
          dbCurrent.saasMeta = { ...(dbCurrent.saasMeta || {}), lastPushAt: new Date().toISOString(), accountDisabled: false, disabledReason: undefined }
          writeLocalDb(dbCurrent)
          return NextResponse.json({ ok: true, mode: 'auto-push' })
        }
        return NextResponse.json({ ok: false, error: data?.error || 'Échec auto-push' })
      }

      // 3. Vérification périodique du statut actif du compte
      const statusRes = await fetch(`${saasOrigin}/api/local-bridge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'status', email: creds.email, password: creds.password }),
      })
      const statusData = await statusRes.json().catch(() => null)
      if (statusRes.status === 403 || statusData?.disabled) {
        dbCurrent.saasMeta = { ...(dbCurrent.saasMeta || {}), accountDisabled: true, disabledReason: statusData?.error || 'Compte désactivé' }
        writeLocalDb(dbCurrent)
        return NextResponse.json({ ok: false, disabled: true, error: dbCurrent.saasMeta.disabledReason }, { status: 403 })
      }
      return NextResponse.json({ ok: true, mode: 'checked' })
    }

    const email = String(body.email || '').trim()
    const password = String(body.password || '')
    if (!email || !password) {
      return NextResponse.json({ ok: false, error: 'Veuillez renseigner votre email et mot de passe SaaS.' }, { status: 400 })
    }

    if (action === 'pull') {
      const res = await fetch(`${saasOrigin}/api/local-bridge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'export', email, password }),
      })
      const data = await res.json().catch(() => null)
      if (res.status === 403 || data?.disabled) {
        dbCurrent.saasMeta = { ...(dbCurrent.saasMeta || {}), accountDisabled: true, disabledReason: data?.error || 'Compte désactivé' }
        writeLocalDb(dbCurrent)
      }
      if (!res.ok || !data?.ok) {
        return NextResponse.json({ ok: false, error: data?.error || `Erreur SaaS (${res.status})` }, { status: res.status || 500 })
      }
      const imported = replaceAllTablesFromSaas({
        rawTables: data.rawTables || {},
        tenantId: data.tenantId,
        organizationName: data.organizationName,
        userEmail: data.userEmail || email,
        userId: data.userId,
      })
      const refreshed = readLocalDb()
      refreshed.saasMeta = {
        ...(refreshed.saasMeta || {}),
        saasOrigin,
        autoSyncEnabled: true,
        syncCreds: encodeSyncCreds(email, password),
        accountDisabled: false,
        disabledReason: undefined,
      }
      writeLocalDb(refreshed)
      return NextResponse.json({
        ok: true,
        organizationName: data.organizationName,
        totalRows: imported.totalRows,
        tableCounts: imported.tableCounts,
      })
    }

    if (action === 'push') {
      const rawTables = buildPushPayload(dbCurrent)
      const res = await fetch(`${saasOrigin}/api/local-bridge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'import', email, password, stores: {}, rawTables }),
      })
      const data = await res.json().catch(() => null)
      if (res.status === 403 || data?.disabled) {
        dbCurrent.saasMeta = { ...(dbCurrent.saasMeta || {}), accountDisabled: true, disabledReason: data?.error || 'Compte désactivé' }
        writeLocalDb(dbCurrent)
      }
      if (!res.ok || !data?.ok) {
        return NextResponse.json({ ok: false, error: data?.error || `Erreur SaaS (${res.status})` }, { status: res.status || 500 })
      }
      dbCurrent.saasMeta = {
        ...(dbCurrent.saasMeta || {}),
        lastPushAt: new Date().toISOString(),
        saasOrigin,
        userEmail: email,
        autoSyncEnabled: true,
        syncCreds: encodeSyncCreds(email, password),
        accountDisabled: false,
        disabledReason: undefined,
      }
      writeLocalDb(dbCurrent)
      const counts = (data.importedCounts || {}) as Record<string, number>
      const totalPushed = Object.values(counts).reduce((s, n) => s + Number(n || 0), 0)
      return NextResponse.json({
        ok: true,
        organizationName: data.organizationName,
        totalPushed,
        importedCounts: counts,
      })
    }

    return NextResponse.json({ ok: false, error: 'Action inconnue' }, { status: 400 })
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Erreur réseau vers le SaaS' },
      { status: 500 }
    )
  }
}

