'use client'

import { useTransition } from 'react'
import { PauseCircle, PlayCircle, Trash2 } from 'lucide-react'

export default function GieRowQuickActions({
  gieId,
  nomGie,
  verrouille,
}: {
  gieId: string
  nomGie: string
  verrouille: boolean
}) {
  const [isPending, startTransition] = useTransition()

  function handleToggleSuspend() {
    const actionLabel = verrouille ? 'réactiver' : 'suspendre'
    if (!confirm(`Voulez-vous vraiment ${actionLabel} le GIE « ${nomGie} » ?`)) return

    startTransition(async () => {
      try {
        const res = await fetch(`/api/admin/gies/${encodeURIComponent(gieId)}`, {
          method: 'PATCH',
          credentials: 'same-origin',
          cache: 'no-store',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: verrouille ? 'reactivate' : 'suspend' }),
        })
        const data = await res.json().catch(() => ({ error: `Erreur HTTP ${res.status}` }))
        if (!res.ok || data?.error) {
          alert(`Erreur : ${data?.error || `HTTP ${res.status}`}`)
        } else {
          window.location.reload()
        }
      } catch (err) {
        alert(`Erreur : ${err instanceof Error ? err.message : String(err)}`)
      }
    })
  }

  function handleDelete() {
    const typed = prompt(
      `Suppression définitive du GIE « ${nomGie} » (utilisateurs, campagnes, factures, paiements).\n\nTapez le nom exact du GIE (« ${nomGie} ») pour confirmer :`
    )
    if (typed === null) return
    if (typed.trim() !== nomGie) {
      alert('Le nom saisi ne correspond pas. Suppression annulée.')
      return
    }

    startTransition(async () => {
      try {
        const res = await fetch(`/api/admin/gies/${encodeURIComponent(gieId)}`, {
          method: 'DELETE',
          credentials: 'same-origin',
          cache: 'no-store',
        })
        const data = await res.json().catch(() => ({ error: `Erreur HTTP ${res.status}` }))
        if (!res.ok || data?.error) {
          alert(`Erreur : ${data?.error || `HTTP ${res.status}`}`)
        } else {
          if (data?.warning) alert(data.warning)
          window.location.reload()
        }
      } catch (err) {
        alert(`Erreur : ${err instanceof Error ? err.message : String(err)}`)
      }
    })
  }

  return (
    <div className="flex items-center justify-end gap-1.5">
      <button
        type="button"
        disabled={isPending}
        onClick={handleToggleSuspend}
        title={verrouille ? 'Réactiver ce GIE' : 'Suspendre ce GIE'}
        className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-50 ${
          verrouille
            ? 'bg-success/15 text-success hover:bg-success hover:text-white'
            : 'bg-warning/15 text-warning hover:bg-warning hover:text-white'
        }`}
      >
        {verrouille ? (
          <>
            <PlayCircle className="h-3.5 w-3.5" />
            <span>Réactiver</span>
          </>
        ) : (
          <>
            <PauseCircle className="h-3.5 w-3.5" />
            <span>Suspendre</span>
          </>
        )}
      </button>

      <button
        type="button"
        disabled={isPending}
        onClick={handleDelete}
        title="Supprimer définitivement ce GIE"
        className="inline-flex items-center gap-1 rounded-md bg-danger/10 px-2.5 py-1 text-xs font-medium text-danger hover:bg-danger hover:text-white transition-colors disabled:opacity-50"
      >
        <Trash2 className="h-3.5 w-3.5" />
        <span>Supprimer</span>
      </button>
    </div>
  )
}
