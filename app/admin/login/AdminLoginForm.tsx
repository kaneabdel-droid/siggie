'use client'

import { useState } from 'react'
import PasswordInput from '@/components/PasswordInput'

export default function AdminLoginForm({
  initialMessage,
  next,
}: {
  initialMessage?: string
  next?: string
}) {
  const [error, setError] = useState<string | null>(initialMessage || null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const fd = new FormData(e.currentTarget)
    const email = String(fd.get('email') || '').trim()
    const password = String(fd.get('password') || '')

    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, next }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok || !data?.success) {
        setError(data?.error || `Erreur de connexion (HTTP ${res.status}).`)
        setLoading(false)
        return
      }
      // Navigation complète pour envoyer immédiatement les nouveaux cookies et charger la dernière version
      window.location.assign(data.next || '/admin')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur réseau lors de la connexion.')
      setLoading(false)
    }
  }

  return (
    <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-sm">
      {error && (
        <div className="mb-6 p-4 rounded-md text-sm font-medium text-center bg-danger/10 text-danger border border-danger/20">
          {error}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-6 bg-background p-6 rounded-2xl border border-surface-border shadow-sm"
      >
        <div>
          <label htmlFor="email" className="block text-sm font-medium leading-6 text-foreground">
            Adresse e-mail
          </label>
          <div className="mt-2">
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              disabled={loading}
              className="block w-full rounded-md border-0 py-1.5 px-3 bg-surface text-foreground shadow-sm ring-1 ring-inset ring-foreground-muted focus:ring-2 focus:ring-inset focus:ring-primary sm:text-sm sm:leading-6"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="password" className="block text-sm font-medium leading-6 text-foreground">
              Mot de passe
            </label>
            <a href="/forgot-password?admin=1" className="text-sm font-semibold text-primary hover:text-primary-hover">
              Mot de passe oublié ?
            </a>
          </div>
          <div className="mt-2">
            <PasswordInput
              id="password"
              name="password"
              autoComplete="current-password"
              required
              disabled={loading}
              className="block w-full rounded-md border-0 py-1.5 px-3 bg-surface text-foreground shadow-sm ring-1 ring-inset ring-foreground-muted focus:ring-2 focus:ring-inset focus:ring-primary sm:text-sm sm:leading-6"
            />
          </div>
        </div>

        <div>
          <button
            type="submit"
            disabled={loading}
            className="flex w-full justify-center rounded-md bg-primary px-3 py-1.5 text-sm font-semibold leading-6 text-white shadow-sm hover:bg-primary-hover disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {loading ? 'Connexion...' : 'Se connecter'}
          </button>
        </div>
      </form>

      <p className="mt-6 text-center text-xs text-foreground-muted">
        Ceci n&apos;est pas l&apos;espace de connexion des GIE.{' '}
        <a href="/login" className="font-semibold text-primary hover:text-primary-hover">
          Connexion client
        </a>
      </p>
    </div>
  )
}
