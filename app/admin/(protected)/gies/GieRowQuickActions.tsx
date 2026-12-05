'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { PauseCircle, PlayCircle, Trash2 } from 'lucide-react'
import { verrouillerCompte, deverrouillerCompte, supprimerGie } from './actions'

export default function GieRowQuickActions({
  gieId,
  nomGie,
  verrouille,
}: {
  gieId: string
  nomGie: string
  verrouille: boolean
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  function handleToggleSuspend() {
    const actionLabel = verrouille ? 'réactiver' : 'suspendre'
    if (!confirm(`Voulez-vous vraiment ${actionLabel} le GIE « ${nomGie} » ?`)) return

    startTransition(async () => {
      const res = verrouille
        ? await deverrouillerCompte(gieId)
        : await verrouillerCompte(gieId)
      if (res?.error) {
        alert(`Erreur : ${res.error}`)
      } else {
        router.refresh()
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
      const res = await supprimerGie(gieId)
      if (res?.error) {
        alert(`Erreur : ${res.error}`)
      } else {
        router.refresh()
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
