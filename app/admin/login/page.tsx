import { redirect } from 'next/navigation'
import { ShieldCheck } from 'lucide-react'
import { getSharedAdminUser } from '@/utils/supabase/admin-identity'
import { isAdminEmail } from '@/lib/admin/auth'
import AdminLoginForm from './AdminLoginForm'

export const dynamic = 'force-dynamic'

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ message?: string; next?: string }>
}) {
  const { message, next } = await searchParams

  // Si le superadmin est déjà connecté, le rediriger directement sans redemander ses identifiants
  const currentAdmin = await getSharedAdminUser()
  if (isAdminEmail(currentAdmin?.email)) {
    const target = next && next.startsWith('/') && !next.startsWith('//') ? next : '/admin'
    redirect(target)
  }

  return (
    <div className="flex min-h-screen flex-col justify-center px-6 py-12 lg:px-8 bg-surface">
      <div className="sm:mx-auto sm:w-full sm:max-w-sm text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 mb-4">
          <ShieldCheck className="h-6 w-6 text-primary" />
        </div>
        <h2 className="text-2xl font-bold leading-9 tracking-tight text-foreground">
          Administration Demba Solution
        </h2>
        <p className="mt-2 text-sm text-foreground-muted">
          Accès réservé à l&apos;équipe Demba Solution — donne accès à tous les produits
        </p>
      </div>

      <AdminLoginForm initialMessage={message} next={next} />
    </div>
  )
}
