'use client'

import { useState, useMemo } from 'react'
import { Search, UserPlus, Phone, Tag, Eye, FileSpreadsheet, Pencil, X } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import FicheClientModal from '@/components/FicheClientModal'
import AddClientModal from '@/app/(dashboard)/bilans/releve-client/AddClientModal'
import { renameClient, updateClientSoldeInitial } from '@/app/(dashboard)/bilans/releve-client/actions'

type ClientItem = {
  id: string
  nom: string
  telephone: string | null
  code_client?: string | null
  solde_initial?: number | null
}

export default function ClientsListTab({
  initialClients,
  gieName,
  dict,
  locale = 'fr',
}: {
  initialClients: ClientItem[]
  gieName: string
  dict: any
  locale?: string
}) {
  const router = useRouter()
  const [clients, setClients] = useState<ClientItem[]>(initialClients)
  const [query, setQuery] = useState('')
  const [editingClient, setEditingClient] = useState<ClientItem | null>(null)
  const [editNom, setEditNom] = useState('')
  const [editTel, setEditTel] = useState('')
  const [editSoldeInitial, setEditSoldeInitial] = useState('0')
  const [savingRename, setSavingRename] = useState(false)
  const [renameError, setRenameError] = useState('')

  const handleOpenRename = (c: ClientItem) => {
    setEditingClient(c)
    setEditNom(c.nom)
    setEditTel(c.telephone || '')
    setEditSoldeInitial(String(Number(c.solde_initial || 0)))
    setRenameError('')
  }

  const handleSaveRename = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingClient) return
    setSavingRename(true)
    setRenameError('')
    const res = await renameClient(editingClient.id, editNom, editTel)
    if ((res as any)?.error) {
      setSavingRename(false)
      setRenameError((res as any).error)
      return
    }
    const newSolde = Number(editSoldeInitial || 0)
    const soldeRes = await updateClientSoldeInitial(editingClient.id, newSolde)
    setSavingRename(false)
    if ((soldeRes as any)?.error) {
      setRenameError((soldeRes as any).error)
      return
    }
    setClients((prev) =>
      prev
        .map((c) =>
          c.id === editingClient.id
            ? {
              ...c,
              nom: (res as any).nom || editNom.trim(),
              telephone: (res as any).telephone ?? (editTel.trim() || null),
              solde_initial: newSolde,
            }
            : c
        )
        .sort((a, b) => a.nom.localeCompare(b.nom))
    )
    setEditingClient(null)
    router.refresh()
  }

  const handleClientCreated = (newClient: ClientItem) => {
    setClients((prev) => [...prev, newClient].sort((a, b) => a.nom.localeCompare(b.nom)))
  }

  const filteredClients = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return clients
    return clients.filter((c) => {
      const nom = (c.nom || '').toLowerCase()
      const code = (c.code_client || '').toLowerCase()
      const tel = (c.telephone || '').toLowerCase()
      return nom.includes(q) || code.includes(q) || tel.includes(q)
    })
  }, [clients, query])

  return (
    <div className="space-y-6">
      {/* Controls: Search & Add button */}
      <div className="sm:flex sm:items-center sm:justify-between gap-4">
        <div className="relative max-w-sm w-full">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
            <Search className="h-4 w-4 text-foreground-muted" />
          </div>
          <input
            type="text"
            className="block w-full rounded-md border border-surface-border py-2 pl-9 pr-3 bg-background text-foreground placeholder:text-foreground-muted focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary sm:text-sm shadow-xs"
            placeholder="Rechercher par nom, code (CLI-...), téléphone..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="mt-4 sm:mt-0 flex items-center gap-3">
          <Link
            href="/tiers-od/releve-client"
            className="inline-flex items-center gap-1.5 rounded-md border border-surface-border bg-surface px-3 py-2 text-xs font-semibold text-foreground hover:bg-background transition-colors"
          >
            <FileSpreadsheet className="h-4 w-4 text-primary" />
            <span>Relevés de comptes clients</span>
          </Link>
          <AddClientModal onCreated={handleClientCreated} dict={dict} />
        </div>
      </div>

      {/* Table */}
      <div className="flow-root">
        <div className="-mx-4 -my-2 overflow-x-auto sm:-mx-6 lg:-mx-8">
          <div className="inline-block min-w-full py-2 align-middle sm:px-6 lg:px-8">
            <div className="overflow-hidden shadow-xs ring-1 ring-surface-border sm:rounded-lg bg-surface">
              <table className="min-w-full divide-y divide-surface-border">
                <thead className="bg-background/50">
                  <tr>
                    <th scope="col" className="py-3.5 pl-4 pr-2 text-left text-xs font-semibold text-foreground-muted sm:pl-6 w-14">
                      N°
                    </th>
                    <th scope="col" className="py-3.5 pl-3 pr-3 text-left text-sm font-semibold text-foreground">
                      Code client (cliquable)
                    </th>
                    <th scope="col" className="py-3.5 pl-3 pr-3 text-left text-sm font-semibold text-foreground">
                      Nom du client
                    </th>
                    <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-foreground">
                      Téléphone
                    </th>
                    <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-foreground">
                      Type
                    </th>
                    <th scope="col" className="relative py-3.5 pl-3 pr-4 sm:pr-6 text-right text-sm font-semibold text-foreground">
                      Fiche & Relevé
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-border bg-surface">
                  {filteredClients.length > 0 ? (
                    filteredClients.map((client, index) => {
                      const displayCode = client.code_client || `CLI-${client.id ? client.id.slice(0, 4).toUpperCase() : String(index + 1).padStart(3, '0')}`
                      return (
                        <tr key={client.id} className="hover:bg-background/50 transition-colors">
                          <td className="whitespace-nowrap py-4 pl-4 pr-2 text-xs font-mono font-semibold text-foreground-muted sm:pl-6">
                            {String(index + 1).padStart(2, '0')}
                          </td>
                          <td className="whitespace-nowrap py-4 pl-3 pr-3 text-sm">
                            <FicheClientModal
                              client={{ ...client, code_client: displayCode }}
                              gieName={gieName}
                              dict={dict}
                              locale={locale}
                            />
                          </td>
                          <td className="whitespace-nowrap py-4 pl-3 pr-3 text-sm font-medium text-foreground">
                            {client.nom}
                          </td>
                          <td className="whitespace-nowrap px-3 py-4 text-sm text-foreground-muted font-mono">
                            {client.telephone ? (
                              <span className="flex items-center gap-1.5">
                                <Phone className="h-3.5 w-3.5 text-foreground-muted" />
                                {client.telephone}
                              </span>
                            ) : (
                              '-'
                            )}
                          </td>
                          <td className="whitespace-nowrap px-3 py-4 text-sm text-foreground-muted">
                            <span className="inline-flex items-center rounded-full bg-secondary/10 px-2 py-0.5 text-xs font-medium text-secondary border border-secondary/20">
                              Client externe
                            </span>
                          </td>
                          <td className="relative whitespace-nowrap py-4 pl-3 pr-4 text-right text-sm font-medium sm:pr-6">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => handleOpenRename(client)}
                                className="inline-flex items-center justify-center p-1.5 rounded-md bg-surface hover:bg-background text-foreground border border-surface-border shadow-2xs transition-colors"
                                title="Modifier ce client"
                                aria-label="Modifier ce client"
                              >
                                <Pencil className="w-4 h-4 text-amber-600" />
                              </button>
                              <FicheClientModal
                                client={{ ...client, code_client: displayCode }}
                                gieName={gieName}
                                dict={dict}
                                locale={locale}
                                triggerButton={
                                  <button
                                    type="button"
                                    className="inline-flex items-center justify-center p-1.5 rounded-md bg-surface hover:bg-background text-foreground border border-surface-border shadow-2xs transition-colors"
                                    title="Voir la fiche et toutes les données"
                                    aria-label="Voir la fiche et toutes les données"
                                  >
                                    <Eye className="w-4 h-4 text-primary" />
                                  </button>
                                }
                              />
                            </div>
                          </td>
                        </tr>
                      )
                    })
                  ) : (
                    <tr>
                      <td colSpan={6} className="whitespace-nowrap py-8 text-center text-sm text-foreground-muted">
                        Aucun client trouvé.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
      {editingClient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setEditingClient(null)}>
          <div className="w-full max-w-md rounded-xl border border-surface-border bg-surface p-5 shadow-xl space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-surface-border pb-3">
              <h3 className="text-base font-semibold text-foreground">Modifier le compte client</h3>
              <button type="button" onClick={() => setEditingClient(null)} className="text-foreground-muted hover:text-foreground">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveRename} className="space-y-3">
              {renameError && <div className="rounded-md bg-danger/10 p-2.5 text-xs text-danger">{renameError}</div>}
              <div>
                <label className="block text-xs font-medium text-foreground mb-1">Nom / Raison sociale *</label>
                <input
                  type="text"
                  required
                  value={editNom}
                  onChange={(e) => setEditNom(e.target.value)}
                  className="w-full rounded-md border border-surface-border bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-foreground mb-1">Téléphone</label>
                <input
                  type="text"
                  value={editTel}
                  onChange={(e) => setEditTel(e.target.value)}
                  className="w-full rounded-md border border-surface-border bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-foreground mb-1">Solde initial reporté</label>
                <input
                  type="number"
                  step="any"
                  value={editSoldeInitial}
                  onChange={(e) => setEditSoldeInitial(e.target.value)}
                  className="w-full rounded-md border border-surface-border bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setEditingClient(null)} className="rounded-md border border-surface-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-background">
                  Annuler
                </button>
                <button type="submit" disabled={savingRename} className="rounded-md bg-primary px-4 py-1.5 text-xs font-semibold text-white hover:bg-primary/90 disabled:opacity-50">
                  {savingRename ? 'Enregistrement...' : 'Enregistrer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
