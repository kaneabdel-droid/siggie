import { NextRequest, NextResponse } from 'next/server'
import { getSharedAdminUser } from '@/utils/supabase/admin-identity'
import { isAdminEmail } from '@/lib/admin/auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const DLICES_BASE = (
  process.env.DLICES_INTERNAL_URL ||
  process.env.NEXT_PUBLIC_DLICES_URL ||
  'https://d-lices.dembasolution.com'
).replace(/\/+$/, '')

const BRIDGE_SECRET = process.env.DEMBA_SUPER_ADMIN_BRIDGE_SECRET || ''

async function forwardToDlices(req: NextRequest, method: 'GET' | 'POST') {
  const user = await getSharedAdminUser()
  if (!isAdminEmail(user?.email)) {
    return NextResponse.json(
      { ok: false, error: 'Accès réservé à Demba Super Admin.' },
      { status: 401 }
    )
  }

  if (!BRIDGE_SECRET) {
    return NextResponse.json(
      {
        ok: false,
        error: 'Variable DEMBA_SUPER_ADMIN_BRIDGE_SECRET manquante sur Vercel (SIGGIE).',
      },
      { status: 500 }
    )
  }

  const bodyText = method === 'POST' ? await req.text() : undefined

  try {
    const upstream = await fetch(`${DLICES_BASE}/api/editor`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'X-Demba-Super-Admin-Key': BRIDGE_SECRET,
        'X-Demba-Admin-Actor': user?.email || 'Demba Super Admin',
      },
      body: bodyText,
      cache: 'no-store',
      signal: AbortSignal.timeout(15000),
    })

    const data = await upstream.json()
    return NextResponse.json(data, { status: upstream.status })
  } catch {
    return NextResponse.json(
      {
        ok: false,
        error: `Impossible de joindre le service D-lices sur ${DLICES_BASE}/api/editor.`,
      },
      { status: 502 }
    )
  }
}

export async function GET(req: NextRequest) {
  return forwardToDlices(req, 'GET')
}

export async function POST(req: NextRequest) {
  return forwardToDlices(req, 'POST')
}

