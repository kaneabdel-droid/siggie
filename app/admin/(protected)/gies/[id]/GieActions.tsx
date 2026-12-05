'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'

export default function GieActions({
  gieId,
  forfaitActuel,
  verrouille,
}: {
  gieId: string
  forfaitActuel: string
  verrouille: boolean
}) {
  const router = useRouter()
  const [forfait, setForfait] = useState(forfaitActuel)
  const [jours, setJours] = useState(7)
  const [isPending, startTransition] = useTransition()
  const [message, setMessage] = useState<string | null>(null)

  const runApi = (payload: Record<string, unknown>) => {
    setMessage(null)
    startTransition(async () => {
      try {
        const res = await fetch(`/api/admin/gies/${encodeURIComponent(gieId)}`, {
          method: 'PATCH',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        })
        const result = await res.json().catch(() => ({ error: `Erreur HTTP ${res.status}` }))
        if (!res.ok || result?.error) {
          setMessage(`Erreur : ${result?.error || `HTTP ${res.status}`}`)
        } else {
          setMessage('Effectué.')
          router.refresh()
        }
      } catch (err) {
        setMessage(`Erreur inattendue : ${err instanceof Error ? err.message : String(err)}`)
      }
    })
  }

  return (
    <div className="bg-background rounded-xl p-5 border border-surface-border">
      <h2 className="font-semibold mb-4">Actions</h2>

      {message && <p className="text-sm mb-4 text-foreground-muted">{message}</p>}

      <div className="flex flex-wrap items-end gap-6">
        <div>
          <label className="block text-xs text-foreground-muted mb-1">Changer le forfait</label>
          <div className="flex gap-2">
            <select value={forfait} onChange={(e) => setForfait(e.target.value)} className="rounded-md border border-surface-border bg-surface px-3 py-2 text-sm">
              <option value="standard">Standard</option>
              <option value="medium">Medium</option>
              <option value="premium">Premium</option>
            </select>
            <button
              disabled={isPending}
              onClick={() => runApi({ action: 'changerForfait', forfait })}
              className="rounded-md bg-primary text-white px-3 py-2 text-sm font-medium disabled:opacity-50"
            >
              Appliquer
            </button>
          </div>
        </div>

        <div>
          <label className="block text-xs text-foreground-muted mb-1">Prolonger l&apos;essai (jours)</label>
          <div className="flex gap-2">
            <input
              type="number"
              min={1}
              value={jours}
              onChange={(e) => setJours(parseInt(e.target.value, 10) || 1)}
              className="w-20 rounded-md border border-surface-border bg-surface px-3 py-2 text-sm"
            />
            <button
              disabled={isPending}
              onClick={() => runApi({ action: 'prolongerEssai', jours })}
              className="rounded-md bg-primary text-white px-3 py-2 text-sm font-medium disabled:opacity-50"
            >
              Prolonger
            </button>
          </div>
        </div>

        <div>
          <label className="block text-xs text-foreground-muted mb-1">Statut / Suspension</label>
          {verrouille ? (
            <button
              disabled={isPending}
              onClick={() => runApi({ action: 'reactivate' })}
              className="rounded-md bg-success text-white px-3 py-2 text-sm font-medium disabled:opacity-50"
            >
              Réactiver le GIE
            </button>
          ) : (
            <button
              disabled={isPending}
              onClick={() => runApi({ action: 'suspend' })}
              className="rounded-md bg-danger text-white px-3 py-2 text-sm font-medium disabled:opacity-50"
            >
              Suspendre le GIE
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
