'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Filter, RotateCcw } from 'lucide-react'
import { RubriqueSection, type Rubrique } from '@/app/(dashboard)/campagnes/[id]/config/BudgetPrevisionsManager'
import { useUnite } from '@/components/DeviseProvider'

type CampagneItem = {
  id: string
  nom: string
  statut?: string | null
  date_debut?: string | null
  date_fin?: string | null
}

type PrevisionRow = {
  campagne_id: string
  imputation_id: string
  montant_prevu: number
}

export default function BudgetMaterielClient({
  campagnes,
  defaultCampagneId,
  materiels,
  rubriquesMateriel,
  allImputations,
  budgetPrevisions,
  prestations,
  consommations,
  dict,
  locale,
}: {
  campagnes: CampagneItem[]
  defaultCampagneId: string
  materiels: { id: string; nom: string }[]
  rubriquesMateriel: Rubrique[]
  allImputations?: Rubrique[]
  budgetPrevisions: PrevisionRow[]
  prestations: any[]
  consommations: any[]
  dict: any
  locale: string
}) {
  const router = useRouter()
  const unite = useUnite()
  const dateLocale = locale === 'fr' ? 'fr-FR' : 'en-US'
  const t = dict.campagnes_detail.config.budget

  const [selectedMaterielId, setSelectedMaterielId] = useState<string>('all')
  const [selectedCampagneId, setSelectedCampagneId] = useState<string>(defaultCampagneId)
  const [dateDebut, setDateDebut] = useState<string>('')
  const [dateFin, setDateFin] = useState<string>('')

  const selectedMateriel = useMemo(
    () => materiels.find((m) => m.id === selectedMaterielId) || null,
    [materiels, selectedMaterielId]
  )

  // Campagnes incluses selon le filtre Campagne et le filtre Période
  const activeCampagneIds = useMemo(() => {
    if (selectedCampagneId !== 'all') {
      return new Set([selectedCampagneId])
    }
    const ids = new Set<string>()
    for (const c of campagnes) {
      const cDebut = c.date_debut ? String(c.date_debut).slice(0, 10) : ''
      const cFin = c.date_fin ? String(c.date_fin).slice(0, 10) : ''
      if (dateDebut && cFin && cFin < dateDebut) continue
      if (dateFin && cDebut && cDebut > dateFin) continue
      ids.add(c.id)
    }
    return ids
  }, [campagnes, selectedCampagneId, dateDebut, dateFin])

  // Rubriques filtrées par Matériel
  const filteredRubriques = useMemo(() => {
    if (!selectedMateriel) return rubriquesMateriel
    const targetNom = selectedMateriel.nom.trim().toLowerCase()
    return rubriquesMateriel.filter(
      (r) => (r.libelle || '').trim().toLowerCase() === targetNom
    )
  }, [rubriquesMateriel, selectedMateriel])

  // Prévisions agrégées sur les campagnes filtrées
  const previsionsMap = useMemo(() => {
    const map: Record<string, number> = {}
    for (const p of budgetPrevisions) {
      if (!activeCampagneIds.has(p.campagne_id)) continue
      map[p.imputation_id] = (map[p.imputation_id] || 0) + (Number(p.montant_prevu) || 0)
    }
    return map
  }, [budgetPrevisions, activeCampagneIds])

  // Réalisé (Prestations et Consommations) filtré par Matériel, Campagne et Période
  const realisations = useMemo(() => {
    let recettesRealisees = 0
    for (const p of prestations) {
      if (selectedMaterielId !== 'all' && p.materiel_id !== selectedMaterielId) continue
      if (selectedCampagneId !== 'all' && p.campagne_id !== selectedCampagneId) continue
      const d = p.date_prestation ? String(p.date_prestation).slice(0, 10) : ''
      if (dateDebut && (!d || d < dateDebut)) continue
      if (dateFin && (!d || d > dateFin)) continue
      recettesRealisees += Number(p.montant_facture || 0)
    }

    let depensesRealisees = 0
    for (const c of consommations) {
      if (selectedMaterielId !== 'all' && c.materiel_id !== selectedMaterielId) continue
      if (selectedCampagneId !== 'all' && c.campagne_id !== selectedCampagneId) continue
      const d = c.date_consommation ? String(c.date_consommation).slice(0, 10) : ''
      if (dateDebut && (!d || d < dateDebut)) continue
      if (dateFin && (!d || d > dateFin)) continue
      depensesRealisees += Number(c.montant_total || 0)
    }

    return {
      recettesRealisees,
      depensesRealisees,
      soldeRealise: recettesRealisees - depensesRealisees,
    }
  }, [prestations, consommations, selectedMaterielId, selectedCampagneId, dateDebut, dateFin])

  const totauxPrevus = useMemo(() => {
    let recettesPrevues = 0
    let depensesPrevues = 0
    for (const r of filteredRubriques) {
      const val = previsionsMap[r.id] || 0
      if (r.nature === 'recette') recettesPrevues += val
      else depensesPrevues += val
    }
    return {
      recettesPrevues,
      depensesPrevues,
      soldePrevu: recettesPrevues - depensesPrevues,
    }
  }, [filteredRubriques, previsionsMap])

  const hasActiveFilters =
    selectedMaterielId !== 'all' ||
    selectedCampagneId !== defaultCampagneId ||
    Boolean(dateDebut) ||
    Boolean(dateFin)

  function resetFilters() {
    setSelectedMaterielId('all')
    setSelectedCampagneId(defaultCampagneId)
    setDateDebut('')
    setDateFin('')
  }

  const formatAmount = (val: number) =>
    val.toLocaleString(dateLocale, { maximumFractionDigits: 0 })

  const inputClass =
    'block w-full rounded-md border border-surface-border bg-background px-3 py-2 text-sm text-foreground shadow-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary'

  const filteredMaterielsOptions = selectedMateriel ? [selectedMateriel] : materiels
  const isReadOnlyPrevisions = selectedCampagneId === 'all' || campagnes.length === 0

  return (
    <div className="space-y-5">
      {/* KPI Synthèse Prévu vs Réalisé */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-surface-border bg-surface p-4 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wider text-foreground-muted">
            Recettes prévues
          </p>
          <p className="mt-1 text-xl font-bold text-success">
            {formatAmount(totauxPrevus.recettesPrevues)}{unite}
          </p>
          <p className="mt-1 text-xs text-foreground-muted">
            Réalisé : <strong className="text-foreground">{formatAmount(realisations.recettesRealisees)}{unite}</strong>
          </p>
        </div>

        <div className="rounded-lg border border-surface-border bg-surface p-4 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wider text-foreground-muted">
            Dépenses prévues
          </p>
          <p className="mt-1 text-xl font-bold text-danger">
            {formatAmount(totauxPrevus.depensesPrevues)}{unite}
          </p>
          <p className="mt-1 text-xs text-foreground-muted">
            Réalisé : <strong className="text-foreground">{formatAmount(realisations.depensesRealisees)}{unite}</strong>
          </p>
        </div>

        <div className="rounded-lg border border-surface-border bg-surface p-4 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wider text-foreground-muted">
            Solde prévisionnel
          </p>
          <p className={`mt-1 text-xl font-bold ${totauxPrevus.soldePrevu >= 0 ? 'text-success' : 'text-danger'}`}>
            {formatAmount(totauxPrevus.soldePrevu)}{unite}
          </p>
          <p className="mt-1 text-xs text-foreground-muted">
            {selectedCampagneId === 'all'
              ? `Cumul (${activeCampagneIds.size} campagne${activeCampagneIds.size > 1 ? 's' : ''})`
              : campagnes.find((c) => c.id === selectedCampagneId)?.nom || 'Campagne'}
          </p>
        </div>

        <div className="rounded-lg border border-surface-border bg-surface p-4 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wider text-foreground-muted">
            Solde réalisé
          </p>
          <p className={`mt-1 text-xl font-bold ${realisations.soldeRealise >= 0 ? 'text-success' : 'text-danger'}`}>
            {formatAmount(realisations.soldeRealise)}{unite}
          </p>
          <p className="mt-1 text-xs text-foreground-muted">
            Prestations − Consommations
          </p>
        </div>
      </div>

      {/* Barre de filtres : Matériel - Campagne - Période */}
      <div className="rounded-lg border border-surface-border bg-surface p-4 shadow-sm space-y-3 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-foreground-muted">
            <Filter className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Filtres</span>
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Réinitialiser
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="filter-budget-materiel" className="block text-xs font-medium text-foreground-muted mb-1">
              Matériel
            </label>
            <select
              id="filter-budget-materiel"
              value={selectedMaterielId}
              onChange={(e) => setSelectedMaterielId(e.target.value)}
              className={inputClass}
            >
              <option value="all">Tous les matériels</option>
              {materiels.map((m) => (
                <option key={m.id} value={m.id}>{m.nom}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-budget-campagne" className="block text-xs font-medium text-foreground-muted mb-1">
              Campagne
            </label>
            <select
              id="filter-budget-campagne"
              value={selectedCampagneId}
              onChange={(e) => setSelectedCampagneId(e.target.value)}
              className={inputClass}
            >
              <option value="all">Toutes les campagnes (Cumul)</option>
              {campagnes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nom}{c.statut === 'en_cours' ? ' (En cours)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-budget-debut" className="block text-xs font-medium text-foreground-muted mb-1">
              Période (Du)
            </label>
            <input
              id="filter-budget-debut"
              type="date"
              value={dateDebut}
              onChange={(e) => setDateDebut(e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="filter-budget-fin" className="block text-xs font-medium text-foreground-muted mb-1">
              Période (Au)
            </label>
            <input
              id="filter-budget-fin"
              type="date"
              value={dateFin}
              min={dateDebut || undefined}
              onChange={(e) => setDateFin(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>
      </div>

      {/* Gestionnaire du Budget Matériel */}
      <RubriqueSection
        campagneId={selectedCampagneId === 'all' ? '' : selectedCampagneId}
        categorie="materiel"
        title={
          selectedMateriel
            ? `${t.materiel_title || 'Budget Matériel'} — ${selectedMateriel.nom}`
            : (t.materiel_title || 'Budget Matériel')
        }
        rubriques={filteredRubriques}
        allImputations={allImputations || rubriquesMateriel}
        previsions={previsionsMap}
        materiels={filteredMaterielsOptions}
        dict={dict}
        readOnlyPrevisions={isReadOnlyPrevisions}
        onRubriqueAdded={() => router.refresh()}
      />
    </div>
  )
}

