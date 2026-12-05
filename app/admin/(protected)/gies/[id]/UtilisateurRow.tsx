'use client'

import { useState, useTransition } from 'react'
import PermissionsMatrix from './PermissionsMatrix'
import { fullPermissions, sanitizePermissions, type PermissionMap } from '@/lib/permissions'

export default function UtilisateurRow({
  gieId,
  utilisateurId,
  email,
  identifiant,
  nomComplet,
  telephone,
  roleActuel,
  permissionsActuelles,
  banni,
}: {
  gieId: string
  utilisateurId: string
  email: string
  identifiant?: string | null
  nomComplet?: string | null
  telephone?: string | null
  roleActuel: string
  permissionsActuelles: PermissionMap | null
  banni: boolean
}) {
  const [role, setRole] = useState(roleActuel)
  const [showPerms, setShowPerms] = useState(false)
  const [custom, setCustom] = useState(permissionsActuelles !== null)
  const [perms, setPerms] = useState<PermissionMap>(permissionsActuelles ?? fullPermissions())
  const [isPending, startTransition] = useTransition()
  const [message, setMessage] = useState<string | null>(null)

  const isSynthetic = email.endsWith('@auth.dembasolution.internal')
  const displayName = nomComplet || identifiant || (isSynthetic ? email.replace('@auth.dembasolution.internal', '') : email)

  const runPatch = (payload: Record<string, unknown>) => {
    setMessage(null)
    startTransition(async () => {
      try {
        const res = await fetch(`/api/admin/gies/${encodeURIComponent(gieId)}/users`, {
          method: 'PATCH',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ utilisateurId, ...payload }),
        })
        const result = await res.json().catch(() => ({ error: `Erreur HTTP ${res.status}` }))
        if (!res.ok || result?.error) setMessage(`Erreur : ${result?.error || `HTTP ${res.status}`}`)
        else window.location.reload()
      } catch (err) {
        setMessage(`Erreur inattendue : ${err instanceof Error ? err.message : String(err)}`)
      }
    })
  }

  const handleRetirer = () => {
    if (!confirm(`Retirer ${displayName} de ce GIE et désactiver son compte ? Cette action est difficile à annuler.`)) return
    setMessage(null)
    startTransition(async () => {
      try {
        const res = await fetch(
          `/api/admin/gies/${encodeURIComponent(gieId)}/users?utilisateurId=${encodeURIComponent(utilisateurId)}`,
          { method: 'DELETE', credentials: 'same-origin' }
        )
        const result = await res.json().catch(() => ({ error: `Erreur HTTP ${res.status}` }))
        if (!res.ok || result?.error) setMessage(`Erreur : ${result?.error || `HTTP ${res.status}`}`)
        else window.location.reload()
      } catch (err) {
        setMessage(`Erreur inattendue : ${err instanceof Error ? err.message : String(err)}`)
      }
    })
  }

  return (
    <li className="py-3 space-y-2">
      <div className="flex justify-between items-start gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-medium text-foreground">{displayName}</span>
            {identifiant && (
              <span className="text-xs bg-surface-border text-foreground-muted px-1.5 py-0.5 rounded font-mono">
                @{identifiant}
              </span>
            )}
            {telephone && (
              <span className="text-xs text-foreground-muted font-mono">
                📞 {telephone}
              </span>
            )}
          </div>
          {!isSynthetic && (
            <p className="text-xs text-foreground-muted truncate">{email}</p>
          )}
        </div>
        {banni && <span className="text-xs text-danger font-medium shrink-0">Désactivé</span>}
      </div>

      {message && <p className="text-xs text-danger">{message}</p>}

      <div className="flex flex-wrap items-center gap-2">
        <input
          value={role}
          onChange={(e) => setRole(e.target.value)}
          disabled={isPending}
          className="w-28 rounded-md border border-surface-border bg-surface px-2 py-1 text-xs"
        />
        <button
          disabled={isPending || role.trim() === roleActuel}
          onClick={() => runPatch({ action: 'changerRole', role })}
          className="rounded-md bg-primary text-white px-2 py-1 text-xs font-medium disabled:opacity-50"
        >
          Changer le rôle
        </button>

        {banni ? (
          <button
            disabled={isPending}
            onClick={() => runPatch({ action: 'reactiver' })}
            className="rounded-md bg-success text-white px-2 py-1 text-xs font-medium disabled:opacity-50"
          >
            Réactiver
          </button>
        ) : (
          <button
            disabled={isPending}
            onClick={() => runPatch({ action: 'desactiver' })}
            className="rounded-md bg-warning text-white px-2 py-1 text-xs font-medium disabled:opacity-50"
          >
            Désactiver
          </button>
        )}

        <button
          disabled={isPending}
          onClick={handleRetirer}
          className="rounded-md bg-danger text-white px-2 py-1 text-xs font-medium disabled:opacity-50"
        >
          Retirer du GIE
        </button>
        <button
          type="button"
          onClick={() => setShowPerms((v) => !v)}
          className="rounded-md bg-surface-border text-foreground px-2 py-1 text-xs font-medium"
        >
          Permissions {permissionsActuelles === null ? '(accès complet)' : '(personnalisées)'}
        </button>
      </div>

      {showPerms && (
        <div className="space-y-3 rounded-md border border-surface-border p-3">
          {roleActuel === 'admin' ? (
            <p className="text-xs text-foreground-muted">Le rôle « admin » a toujours accès à tout : les permissions ne s&apos;appliquent pas.</p>
          ) : (
            <>
              <label className="flex items-center gap-2 text-xs text-foreground">
                <input type="checkbox" checked={custom} disabled={isPending} onChange={(e) => setCustom(e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" />
                Restreindre l&apos;accès (sinon : accès complet à toutes les pages et actions)
              </label>
              {custom && <PermissionsMatrix value={perms} onChange={setPerms} disabled={isPending} />}
              <button
                type="button"
                disabled={isPending}
                onClick={() => runPatch({ action: 'changerPermissions', permissions: custom ? sanitizePermissions(perms) : null })}
                className="rounded-md bg-primary text-white px-3 py-1.5 text-xs font-medium disabled:opacity-50"
              >
                Enregistrer les permissions
              </button>
            </>
          )}
        </div>
      )}
    </li>
  )
}
