'use client'

import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { Folder, CornerDownRight, X, RotateCcw, ListFilter } from 'lucide-react'
import { getSuiviBudgetaire, type Ligne } from './actions'
import PrintSectionButton from '@/components/PrintSectionButton'
import { useUnite } from '@/components/DeviseProvider'

type Totals = { prevu: number; realise: number; ecart: number }
type Groupe = { lignes: Ligne[]; totals: Totals }
type CategorieData = { recettes: Groupe; depenses: Groupe; solde: Totals }

type SuiviData = {
  exploitation: CategorieData
  materiel: CategorieData
  consolide: CategorieData
}

const TABS = ['exploitation', 'materiel', 'consolide'] as const
type Tab = typeof TABS[number]

const formatFCFA = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 0 })
const ecartColor = (ecart: number) => (ecart >= 0 ? 'text-success' : 'text-danger')

function tauxColor(taux: number | null, nature: 'recette' | 'depense') {
  if (taux === null) return 'text-foreground-muted'
  if (nature === 'recette') {
    if (taux >= 100) return 'text-success'
    if (taux >= 80) return 'text-warning'
    return 'text-danger'
  }
  if (taux > 100) return 'text-danger'
  if (taux >= 80) return 'text-warning'
  return 'text-success'
}

function GroupeTable({
  title,
  groupe,
  nature,
  t,
  onSelectLigne,
}: {
  title: string
  groupe: Groupe
  nature: 'recette' | 'depense'
  t: any
  onSelectLigne: (ligne: Ligne) => void
}) {
  const rubriquesGroupes = useMemo(() => {
    const groups: {
      rubrique: string
      lignes: Ligne[]
      totals: { prevu: number; realise: number; ecart: number; taux: number | null }
    }[] = []
    const map = new Map<string, typeof groups[0]>()

    for (const l of groupe.lignes) {
      const rNom = (l.libelle || 'Autres').trim()
      if (!map.has(rNom)) {
        const g = {
          rubrique: rNom,
          lignes: [] as Ligne[],
          totals: { prevu: 0, realise: 0, ecart: 0, taux: null as number | null },
        }
        map.set(rNom, g)
        groups.push(g)
      }
      const g = map.get(rNom)!
      g.lignes.push(l)
      g.totals.prevu += l.prevu
      g.totals.realise += l.realise
      g.totals.ecart += l.ecart
    }

    for (const g of groups) {
      g.totals.taux = g.totals.prevu > 0 ? (g.totals.realise / g.totals.prevu) * 100 : null
    }

    return groups
  }, [groupe.lignes])

  if (groupe.lignes.length === 0) {
    return null
  }

  const grandTotalTaux =
    groupe.totals.prevu > 0 ? (groupe.totals.realise / groupe.totals.prevu) * 100 : null

  return (
    <div>
      <h4 className="text-sm font-semibold text-foreground mb-2">{title}</h4>
      <div className="overflow-x-auto rounded-lg border border-surface-border bg-surface shadow">
        <table className="min-w-full divide-y divide-surface-border">
          <thead className="bg-background">
            <tr>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-foreground-muted uppercase tracking-wider">
                {t.headers?.sous_rubrique || 'Poste budgétaire'}
              </th>
              <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-foreground-muted uppercase tracking-wider">
                {t.headers?.prevu || 'Prévu'}
              </th>
              <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-foreground-muted uppercase tracking-wider">
                {t.headers?.realise || 'Réalisé'}
              </th>
              <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-foreground-muted uppercase tracking-wider">
                {t.headers?.ecart || 'Écart'}
              </th>
              <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-foreground-muted uppercase tracking-wider">
                {t.headers?.taux || 'Taux'}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-border bg-surface">
            {rubriquesGroupes.map((rg) => (
              <React.Fragment key={rg.rubrique}>
                <tr className="bg-background/80 font-semibold border-t border-b border-surface-border">
                  <td className="px-6 py-2.5 text-xs uppercase tracking-wider text-primary font-bold">
                    <div className="flex items-center gap-2">
                      <Folder className="w-3.5 h-3.5 text-primary shrink-0" />
                      <span>{rg.rubrique}</span>
                      <span className="text-[10px] font-normal text-foreground-muted bg-surface px-1.5 py-0.5 rounded border border-surface-border">
                        {rg.lignes.length} {rg.lignes.length > 1 ? 'postes' : 'poste'}
                      </span>
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-6 py-2.5 text-xs text-right font-bold text-foreground">
                    {formatFCFA(rg.totals.prevu)}
                  </td>
                  <td className="whitespace-nowrap px-6 py-2.5 text-xs text-right font-bold text-foreground">
                    {formatFCFA(rg.totals.realise)}
                  </td>
                  <td className={`whitespace-nowrap px-6 py-2.5 text-xs text-right font-bold ${ecartColor(rg.totals.ecart)}`}>
                    {formatFCFA(rg.totals.ecart)}
                  </td>
                  <td className={`whitespace-nowrap px-6 py-2.5 text-xs text-right font-bold ${tauxColor(rg.totals.taux, nature)}`}>
                    {rg.totals.taux === null ? '-' : `${Math.round(rg.totals.taux)}%`}
                  </td>
                </tr>

                {rg.lignes.map((l) => (
                  <tr
                    key={l.imputation_id}
                    onClick={() => onSelectLigne(l)}
                    title="Cliquer pour voir le détail des opérations réalisées"
                    className="hover:bg-primary/5 cursor-pointer transition-colors group"
                  >
                    <td className="whitespace-nowrap px-6 py-3 text-sm text-foreground pl-10">
                      <div className="flex items-center gap-2">
                        <CornerDownRight className="w-3.5 h-3.5 text-foreground-muted/60 shrink-0" />
                        <span className="font-medium group-hover:text-primary group-hover:underline underline-offset-2">
                          {l.compte}
                        </span>
                        <span className="text-[10px] text-foreground-muted opacity-0 group-hover:opacity-100 transition-opacity print:hidden">
                          ({l.operations?.length || 0} op.)
                        </span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-6 py-3 text-sm text-right text-foreground">
                      {formatFCFA(l.prevu)}
                    </td>
                    <td className="whitespace-nowrap px-6 py-3 text-sm text-right font-medium text-foreground">
                      {formatFCFA(l.realise)}
                    </td>
                    <td className={`whitespace-nowrap px-6 py-3 text-sm text-right font-medium ${ecartColor(l.ecart)}`}>
                      {formatFCFA(l.ecart)}
                    </td>
                    <td className={`whitespace-nowrap px-6 py-3 text-sm text-right font-medium ${tauxColor(l.taux, nature)}`}>
                      {l.taux === null ? '-' : `${Math.round(l.taux)}%`}
                    </td>
                  </tr>
                ))}
              </React.Fragment>
            ))}

            <tr className="bg-background/90 font-bold border-t-2 border-surface-border">
              <td className="px-6 py-4 text-sm text-foreground italic">{t.total}</td>
              <td className="whitespace-nowrap px-6 py-4 text-sm text-right text-foreground">{formatFCFA(groupe.totals.prevu)}</td>
              <td className="whitespace-nowrap px-6 py-4 text-sm text-right text-foreground">{formatFCFA(groupe.totals.realise)}</td>
              <td className={`whitespace-nowrap px-6 py-4 text-sm text-right ${ecartColor(groupe.totals.ecart)}`}>{formatFCFA(groupe.totals.ecart)}</td>
              <td className={`whitespace-nowrap px-6 py-4 text-sm text-right font-bold ${tauxColor(grandTotalTaux, nature)}`}>
                {grandTotalTaux === null ? '-' : `${Math.round(grandTotalTaux)}%`}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default function SuiviBudgetaireClient({
  campagnes,
  materiels = [],
  defaultCampagneId,
  dict,
  gieName,
}: {
  campagnes: { id: string; nom: string; statut: string }[]
  materiels?: { id: string; nom: string }[]
  defaultCampagneId: string
  dict: any
  gieName: string
}) {
  const unite = useUnite()
  const [selectedCampagne, setSelectedCampagne] = useState(defaultCampagneId || 'all')
  const [selectedMaterielId, setSelectedMaterielId] = useState<string>('all')
  const [dateDebut, setDateDebut] = useState('')
  const [dateFin, setDateFin] = useState('')
  const [activeTab, setActiveTab] = useState<Tab>('exploitation')
  const [data, setData] = useState<SuiviData | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [selectedLigne, setSelectedLigne] = useState<Ligne | null>(null)
  const t = dict.suivi_budgetaire

  const fetchData = useCallback(async () => {
    setLoading(true)
    const res = await getSuiviBudgetaire(
      selectedCampagne,
      dateDebut || undefined,
      dateFin || undefined,
      activeTab === 'materiel' ? selectedMaterielId : 'all'
    )
    setLoading(false)
    if (res?.error) {
      setError(res.error)
      setData(null)
    } else {
      setError('')
      setData(res as SuiviData)
    }
  }, [selectedCampagne, dateDebut, dateFin, activeTab, selectedMaterielId])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedLigne(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const categorieData = data ? data[activeTab] : null
  const isEmpty = categorieData
    ? categorieData.recettes.lignes.length === 0 && categorieData.depenses.lignes.length === 0
    : false
  const selectedCampagneNom =
    selectedCampagne === 'all'
      ? 'Toutes les campagnes'
      : campagnes.find((c) => c.id === selectedCampagne)?.nom || ''

  const selectedOpsTotal = useMemo(() => {
    if (!selectedLigne?.operations) return 0
    return selectedLigne.operations.reduce((sum, op) => sum + Number(op.montant || 0), 0)
  }, [selectedLigne])

  return (
    <div className="space-y-6">
      {/* Filtres Campagne & Période */}
      <div className="rounded-xl border border-surface-border bg-surface p-4 shadow-xs print:hidden">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[220px] flex-1">
            <label htmlFor="campagne" className="block text-xs font-medium text-foreground-muted mb-1">
              {t.select_campaign}
            </label>
            <select
              id="campagne"
              value={selectedCampagne}
              onChange={(e) => setSelectedCampagne(e.target.value)}
              className="block w-full rounded-md border border-surface-border bg-background px-3 py-2 text-foreground shadow-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary text-xs sm:text-sm"
            >
              <option value="all">Toutes les campagnes</option>
              {campagnes.map((c) => (
                <option key={c.id} value={c.id}>{c.nom}</option>
              ))}
            </select>
          </div>
          {activeTab === 'materiel' && materiels.length > 0 && (
            <div className="min-w-[180px] flex-1">
              <label htmlFor="materiel-filter" className="block text-xs font-medium text-foreground-muted mb-1">
                Matériel
              </label>
              <select
                id="materiel-filter"
                value={selectedMaterielId}
                onChange={(e) => setSelectedMaterielId(e.target.value)}
                className="block w-full rounded-md border border-surface-border bg-background px-3 py-2 text-foreground shadow-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary text-xs sm:text-sm"
              >
                <option value="all">Tous les matériels</option>
                {materiels.map((m) => (
                  <option key={m.id} value={m.id}>{m.nom}</option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-foreground-muted mb-1">Période du</label>
            <input
              type="date"
              value={dateDebut}
              onChange={(e) => setDateDebut(e.target.value)}
              className="rounded-md border border-surface-border bg-background px-3 py-2 text-xs sm:text-sm text-foreground"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-foreground-muted mb-1">Au</label>
            <input
              type="date"
              value={dateFin}
              onChange={(e) => setDateFin(e.target.value)}
              className="rounded-md border border-surface-border bg-background px-3 py-2 text-xs sm:text-sm text-foreground"
            />
          </div>
          {(dateDebut || dateFin || selectedCampagne !== (defaultCampagneId || 'all') || selectedMaterielId !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSelectedCampagne(defaultCampagneId || 'all')
                setSelectedMaterielId('all')
                setDateDebut('')
                setDateFin('')
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-surface-border bg-background px-3 py-2 text-xs font-medium text-foreground-muted hover:text-foreground"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Réinitialiser
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`rounded-md px-3 py-2 text-sm font-medium border transition-colors ${activeTab === tab
                  ? 'bg-primary text-white border-primary'
                  : 'bg-surface text-foreground-muted hover:text-foreground border-surface-border'
                }`}
            >
              {t.tabs[tab]}
            </button>
          ))}
        </div>
        {categorieData && !isEmpty && (
          <PrintSectionButton sectionId="suivi-budgetaire-print" label={dict.common.print} />
        )}
      </div>

      <p className="text-xs text-foreground-muted print:hidden">
        Astuce : cliquez sur une ligne de poste budgétaire pour afficher le détail des opérations qui composent le montant réalisé.
      </p>

      {loading && <div className="text-foreground-muted animate-pulse">{t.loading}</div>}
      {error && <div className="text-danger">{error}</div>}

      {!loading && !error && categorieData && (
        isEmpty ? (
          <div className="text-center py-12 text-foreground-muted bg-surface rounded-lg border border-surface-border">
            {t.empty}
          </div>
        ) : (
          <div className="space-y-6" id="suivi-budgetaire-print">
            <div className="hidden print:block mb-4">
              <h2 className="text-xl font-bold text-foreground">{gieName}</h2>
              <p className="text-sm text-foreground-muted">
                {t.title} — {selectedCampagneNom}
                {dateDebut || dateFin ? ` (${dateDebut || '...'} → ${dateFin || '...'})` : ''} — {t.tabs[activeTab]}
              </p>
            </div>
            <GroupeTable
              title={t.recettes_title}
              groupe={categorieData.recettes}
              nature="recette"
              t={t}
              onSelectLigne={setSelectedLigne}
            />
            <GroupeTable
              title={t.depenses_title}
              groupe={categorieData.depenses}
              nature="depense"
              t={t}
              onSelectLigne={setSelectedLigne}
            />

            <div className="rounded-lg border border-surface-border bg-primary/5 px-4 py-4 sm:px-6">
              <h4 className="text-sm font-semibold text-foreground mb-3">{t.solde_title}</h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <p className="text-xs text-foreground-muted">{t.headers.prevu}</p>
                  <p className="text-lg font-semibold text-foreground">{formatFCFA(categorieData.solde.prevu)}{unite}</p>
                </div>
                <div>
                  <p className="text-xs text-foreground-muted">{t.headers.realise}</p>
                  <p className="text-lg font-semibold text-foreground">{formatFCFA(categorieData.solde.realise)}{unite}</p>
                </div>
                <div>
                  <p className="text-xs text-foreground-muted">{t.headers.ecart}</p>
                  <p className={`text-lg font-semibold ${ecartColor(categorieData.solde.ecart)}`}>{formatFCFA(categorieData.solde.ecart)}{unite}</p>
                </div>
              </div>
            </div>
          </div>
        )
      )}

      {/* Fenêtre flottante des opérations du poste budgétaire (se masque au clic extérieur) */}
      {selectedLigne && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setSelectedLigne(null)}
        >
          <div
            className="w-full max-w-3xl max-h-[85vh] flex flex-col rounded-xl border border-surface-border bg-surface shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-surface-border bg-background/70">
              <div>
                <div className="flex items-center gap-2">
                  <ListFilter className="h-4 w-4 text-primary" />
                  <h3 className="text-base font-bold text-foreground">{selectedLigne.compte}</h3>
                  <span className="text-[11px] rounded bg-primary/10 px-2 py-0.5 font-medium text-primary">
                    {selectedLigne.libelle}
                  </span>
                </div>
                <p className="text-xs text-foreground-muted mt-0.5">
                  Réalisé : <strong className="text-foreground">{formatFCFA(selectedLigne.realise)} {unite}</strong> — {selectedLigne.operations?.length || 0} opération(s)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLigne(null)}
                className="rounded-md p-1 text-foreground-muted hover:bg-surface-hover hover:text-foreground"
                title="Fermer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="overflow-y-auto flex-1">
              {!selectedLigne.operations || selectedLigne.operations.length === 0 ? (
                <div className="p-8 text-center text-sm text-foreground-muted">
                  Aucune opération enregistrée pour ce poste sur la sélection.
                </div>
              ) : (
                <table className="min-w-full divide-y divide-surface-border text-xs">
                  <thead className="bg-background sticky top-0">
                    <tr>
                      <th className="px-4 py-2.5 text-left font-semibold text-foreground-muted uppercase">Journal</th>
                      <th className="px-4 py-2.5 text-left font-semibold text-foreground-muted uppercase">Date</th>
                      <th className="px-4 py-2.5 text-left font-semibold text-foreground-muted uppercase">Intitulé</th>
                      <th className="px-4 py-2.5 text-right font-semibold text-foreground-muted uppercase">Montant</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-border bg-surface">
                    {selectedLigne.operations.map((op) => (
                      <tr key={op.id} className="hover:bg-surface-hover">
                        <td className="px-4 py-2.5 whitespace-nowrap font-medium text-primary">{op.journal}</td>
                        <td className="px-4 py-2.5 whitespace-nowrap font-mono text-foreground-muted">
                          {op.date ? op.date.slice(0, 10) : '-'}
                        </td>
                        <td className="px-4 py-2.5 text-foreground">{op.intitule}</td>
                        <td className="px-4 py-2.5 whitespace-nowrap text-right font-mono font-semibold text-foreground">
                          {formatFCFA(op.montant)} {unite}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-background/90 border-t-2 border-surface-border font-bold">
                    <tr>
                      <td colSpan={3} className="px-4 py-3 text-right text-foreground">
                        Total des opérations (Réalisé du poste) :
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-right font-mono text-primary">
                        {formatFCFA(selectedOpsTotal)} {unite}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
