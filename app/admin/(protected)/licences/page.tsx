import LicencesClient from './LicencesClient'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Licences Locales — Demba Admin',
}

export default function AdminLicencesPage() {
  const hasSigningKey = Boolean(process.env.SIGGIE_LICENSE_PRIVATE_KEY_JWK?.trim())
  return <LicencesClient hasSigningKey={hasSigningKey} />
}
