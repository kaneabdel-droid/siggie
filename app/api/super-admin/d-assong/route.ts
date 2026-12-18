import crypto from 'crypto'
import { NextRequest, NextResponse } from 'next/server'
import { getSharedAdminUser } from '@/utils/supabase/admin-identity'
import { isAdminEmail } from '@/lib/admin/auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type DassongPlan = 'annuelle' | 'illimitee'
const PLAN_PRICES: Record<DassongPlan, number> = {
  annuelle: 100000,
  illimitee: 500000,
}

function base64UrlEncode(buf: Buffer): string {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function getPrivateKey(): crypto.KeyObject {
  const jwkRaw = process.env.DASSONG_LICENSE_PRIVATE_KEY_JWK?.trim()
  if (!jwkRaw) {
    throw new Error('Variable DASSONG_LICENSE_PRIVATE_KEY_JWK manquante sur le serveur (SIGGIE / Vercel).')
  }
  const jwk = JSON.parse(jwkRaw) as crypto.JsonWebKey
  return crypto.createPrivateKey({ key: jwk, format: 'jwk' })
}

export async function POST(req: NextRequest) {
  const user = await getSharedAdminUser()
  if (!isAdminEmail(user?.email)) {
    return NextResponse.json({ error: 'Accès réservé à Demba Super Admin.' }, { status: 401 })
  }

  try {
    const body = await req.json().catch(() => null)
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Requête JSON invalide.' }, { status: 400 })
    }

    const privateKey = getPrivateKey()

    if (body.kind === 'update') {
      const version = String(body.version || '').trim()
      const notes = String(body.notes || '').trim()
      if (!version) return NextResponse.json({ error: 'Numéro de version requis.' }, { status: 400 })
      const payload = {
        type: 'update',
        v: version,
        notes: notes || `Mise à jour D-ASSONG v${version}`,
        url: null,
        iat: new Date().toISOString().slice(0, 10),
      }
      const payloadB64 = base64UrlEncode(Buffer.from(JSON.stringify(payload), 'utf8'))
      const sigBuf = crypto.sign('sha256', Buffer.from(payloadB64, 'utf8'), { key: privateKey, dsaEncoding: 'ieee-p1363' })
      return NextResponse.json({ success: true, updateCode: `DASUPD-${payloadB64}.${base64UrlEncode(sigBuf)}`, payload })
    }

    const orgName = String(body.orgName || '').trim()
    const plan = String(body.plan || 'illimitee') as DassongPlan
    const maxDevices = Math.max(1, Math.min(500, parseInt(String(body.maxDevices || '1'), 10) || 1))
    const paymentStatus = String(body.paymentStatus || 'full') as 'full' | 'tranche_1' | 'suspended'
    const tranche1Paid = Number(body.tranche1Paid || 0)
    const tranche2DueDate = String(body.tranche2DueDate || '').trim() || null
    const boundDeviceHash = String(body.boundDeviceHash || '').trim() || null

    if (!orgName) return NextResponse.json({ error: "Le nom de l'association / ONG est obligatoire." }, { status: 400 })
    if (!['annuelle', 'illimitee'].includes(plan)) return NextResponse.json({ error: 'Formule invalide.' }, { status: 400 })

    const totalPrice = PLAN_PRICES[plan]
    const paidAmount = paymentStatus === 'full' ? totalPrice : Math.min(totalPrice, Math.max(0, tranche1Paid || Math.round(totalPrice / 2)))
    const remainingAmount = Math.max(0, totalPrice - paidAmount)
    const annualDue = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    const due = paymentStatus === 'tranche_1' ? tranche2DueDate : plan === 'annuelle' ? annualDue : null

    const payload = {
      v: 1,
      id: `DAS-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      org: orgName,
      plan,
      maxDevices,
      pay: paymentStatus,
      total: totalPrice,
      paid: paidAmount,
      rem: remainingAmount,
      due,
      dev: boundDeviceHash,
      iat: new Date().toISOString().slice(0, 10),
    }

    const payloadB64 = base64UrlEncode(Buffer.from(JSON.stringify(payload), 'utf8'))
    const sigBuf = crypto.sign('sha256', Buffer.from(payloadB64, 'utf8'), { key: privateKey, dsaEncoding: 'ieee-p1363' })
    const licenseKey = `DASG-${payloadB64}.${base64UrlEncode(sigBuf)}`

    return NextResponse.json({ success: true, licenseKey, payload })
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Erreur signature.' }, { status: 500 })
  }
}

