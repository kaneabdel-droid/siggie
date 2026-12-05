'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'

export default function ConfirmerVirementButton({ paymentId }: { paymentId: string }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  return (
    <button
      disabled={isPending}
      onClick={() =>
        startTransition(async () => {
          try {
            const res = await fetch('/api/admin/paiements', {
              method: 'PATCH',
              credentials: 'same-origin',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ paymentId }),
            })
            const result = await res.json().catch(() => ({ error: `Erreur HTTP ${res.status}` }))
            if (!res.ok || result?.error) alert(result?.error || `Erreur HTTP ${res.status}`)
            else router.refresh()
          } catch (err) {
            alert(`Erreur inattendue : ${err instanceof Error ? err.message : String(err)}`)
          }
        })
      }
      className="rounded-md bg-success text-white px-3 py-1.5 text-xs font-medium disabled:opacity-50"
    >
      {isPending ? 'Confirmation...' : 'Confirmer le virement'}
    </button>
  )
}
