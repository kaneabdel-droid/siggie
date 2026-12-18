import DassongSuperAdminPanel from './DassongSuperAdminPanel'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'D-ASSONG (Associations & ONG) — Demba Admin' }

export default function AdminDassongPage() {
  const hasSigningKey = Boolean(process.env.DASSONG_LICENSE_PRIVATE_KEY_JWK?.trim())
  return <DassongSuperAdminPanel hasSigningKey={hasSigningKey} />
}

