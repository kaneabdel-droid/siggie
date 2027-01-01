import { resetPasswordForEmail } from './actions'
import { getDictionary, getLocale } from '@/dictionaries'

export default async function ForgotPasswordPage({ searchParams }: { searchParams: Promise<{ message?: string; admin?: string }> }) {
  const params = await searchParams
  const locale = await getLocale()
  const dict = await getDictionary(locale)
  const d = dict.auth.forgot_password
  const isAdmin = params?.admin === '1'

  return (
    <div className="flex min-h-full flex-col justify-center px-6 py-12 lg:px-8 bg-background">
      <div className="sm:mx-auto sm:w-full sm:max-w-sm">
        <h2 className="mt-10 text-center text-2xl font-bold leading-9 tracking-tight text-primary">
          {d.title}
        </h2>
        <p className="mt-2 text-center text-sm text-foreground-muted">
          {d.desc}
        </p>
      </div>

      <div className="mt-10 sm:mx-auto sm:w-full sm:max-w-sm">
        <form className="space-y-6" action={resetPasswordForEmail}>
          {isAdmin && <input type="hidden" name="admin" value="1" />}
          {params?.message && (
            <p className="text-sm text-center bg-secondary/10 text-secondary p-3 rounded-md">
              {params.message}
            </p>
          )}

          <div>
            <label htmlFor="email" className="block text-sm font-medium leading-6 text-foreground">
              {d.email}
            </label>
            <div className="mt-2">
              <input
                id="email"
                name="email"
                type="text"
                autoComplete="username"
                placeholder="ex: amadou_caisse, 771234567 ou email@domaine.com"
                required
                className="block w-full rounded-md border-0 py-1.5 px-3 bg-surface text-foreground shadow-sm ring-1 ring-inset ring-foreground-muted focus:ring-2 focus:ring-inset focus:ring-primary sm:text-sm sm:leading-6"
              />
            </div>
          </div>

          <div>
            <button
              type="submit"
              className="flex w-full justify-center rounded-md bg-primary px-3 py-1.5 text-sm font-semibold leading-6 text-white shadow-sm hover:bg-primary-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {d.submit}
            </button>
          </div>
        </form>

        <p className="mt-10 text-center text-sm text-foreground-muted">
          <a href={isAdmin ? '/admin/login' : '/login'} className="font-semibold leading-6 text-primary hover:text-primary-hover">
            {d.back_to_login}
          </a>
        </p>
      </div>
    </div>
  )
}
