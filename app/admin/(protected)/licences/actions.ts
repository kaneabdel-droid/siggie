'use server'

import crypto from 'crypto'
import { getSharedAdminUser } from '@/utils/supabase/admin-identity'
import { isAdminEmail } from '@/lib/admin/auth'

export type LocalLicenseTier = 'standard' | 'medium' | 'premium'
export type LocalPaymentStatus = 'full' | 'tranche_1' | 'suspended' | 'free'

const LOCAL_TIER_PRICES: Record<LocalLicenseTier, number> = {
  standard: 150000,
  medium: 250000,
  premium: 300000,
}

function base64UrlEncode(buf: Buffer): string {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function getPrivateKey(): crypto.KeyObject {
  const jwkRaw = process.env.SIGGIE_LICENSE_PRIVATE_KEY_JWK
  if (!jwkRaw) {
    throw new Error('SIGGIE_LICENSE_PRIVATE_KEY_JWK manquant dans les variables d’environnement serveur.')
  }
  const jwk = JSON.parse(jwkRaw)
  return crypto.createPrivateKey({ key: jwk, format: 'jwk' })
}

export async function genererCleLicenceLocale(formData: FormData) {
  const user = await getSharedAdminUser()
  if (!isAdminEmail(user?.email)) {
    return { error: 'Accès réservé à l’administrateur Demba Solution.' }
  }

  const gieName = String(formData.get('gieName') || '').trim()
  const tier = String(formData.get('tier') || 'standard') as LocalLicenseTier
  const maxDevices = Math.max(1, Math.min(500, parseInt(String(formData.get('maxDevices') || '1'), 10) || 1))
  const paymentStatus = String(formData.get('paymentStatus') || 'full') as LocalPaymentStatus
  const tranche1Paid = Number(formData.get('tranche1Paid') || 0)
  const tranche2DueDate = String(formData.get('tranche2DueDate') || '').trim() || null
  const boundDeviceHash = String(formData.get('boundDeviceHash') || '').trim() || null
  const existingLicenseId = String(formData.get('licenseId') || '').trim()

  if (!gieName) {
    return { error: 'Le nom du GIE / bénéficiaire est obligatoire.' }
  }
  if (!['standard', 'medium', 'premium'].includes(tier)) {
    return { error: 'Palier invalide.' }
  }
  if (paymentStatus === 'tranche_1' && !tranche2DueDate) {
    return { error: 'Veuillez préciser la date d’échéance de la 2e tranche (date de suspension si non soldée).' }
  }

  const totalPrice = paymentStatus === 'free' ? 0 : LOCAL_TIER_PRICES[tier]
  const paidAmount =
    paymentStatus === 'free'
      ? 0
      : paymentStatus === 'full'
        ? totalPrice
        : Math.min(totalPrice, Math.max(0, tranche1Paid || Math.round(totalPrice / 2)))
  const remainingAmount = Math.max(0, totalPrice - paidAmount)

  const payload = {
    v: 1,
    id: existingLicenseId || `SIG-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
    gie: gieName,
    tier,
    maxDevices,
    pay: paymentStatus,
    total: totalPrice,
    paid: paidAmount,
    rem: remainingAmount,
    due: paymentStatus === 'tranche_1' || paymentStatus === 'free' ? tranche2DueDate : null,
    dev: boundDeviceHash,
    iat: new Date().toISOString().slice(0, 10),
  }

  try {
    const privateKey = getPrivateKey()
    const payloadB64 = base64UrlEncode(Buffer.from(JSON.stringify(payload), 'utf8'))
    const sigBuf = crypto.sign('sha256', Buffer.from(payloadB64, 'utf8'), {
      key: privateKey,
      dsaEncoding: 'ieee-p1363',
    })
    const sigB64 = base64UrlEncode(sigBuf)
    const licenseKey = `SIGGIE-${payloadB64}.${sigB64}`

    return {
      success: true,
      licenseKey,
      payload,
    }
  } catch (err: any) {
    return { error: err?.message || 'Erreur lors de la signature de la clé.' }
  }
}

export async function genererCodeMiseAJour(formData: FormData) {
  const user = await getSharedAdminUser()
  if (!isAdminEmail(user?.email)) {
    return { error: 'Accès réservé à l’administrateur Demba Solution.' }
  }

  const version = String(formData.get('version') || '').trim()
  const notes = String(formData.get('notes') || '').trim()
  const bundleUrl = String(formData.get('bundleUrl') || '').trim() || null

  if (!version) {
    return { error: 'Indiquez le numéro de version (ex: 1.1.0).' }
  }

  const payload = {
    type: 'update',
    v: version,
    notes: notes || `Mise à jour SIGGIE Local v${version}`,
    url: bundleUrl,
    iat: new Date().toISOString().slice(0, 10),
  }

  try {
    const privateKey = getPrivateKey()
    const payloadB64 = base64UrlEncode(Buffer.from(JSON.stringify(payload), 'utf8'))
    const sigBuf = crypto.sign('sha256', Buffer.from(payloadB64, 'utf8'), {
      key: privateKey,
      dsaEncoding: 'ieee-p1363',
    })
    const sigB64 = base64UrlEncode(sigBuf)
    const updateCode = `SIGUPD-${payloadB64}.${sigB64}`
    return { success: true, updateCode, payload }
  } catch (err: any) {
    return { error: err?.message || 'Erreur lors de la génération du code de mise à jour.' }
  }
}
