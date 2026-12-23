'use client'

import { useMemo, useState } from 'react'
import PrintSectionButton from '@/components/PrintSectionButton'
import { useUnite } from '@/components/DeviseProvider'
import { RotateCcw, Tractor, TrendingUp, TrendingDown } from 'lucide-react'

export default function RentabiliteClient({
  materiels,
  prestations,
  consommations,
  campagnes,
  gieName,
  locale = 'fr',
  dict,
}: {
  materiels: any[]
  prestations: any[]
  consommations: any[]
  campagnes: any[]
  gieName: string
  locale?: string
  dict?: any
}) {
  const unite = useUnite()
  const [selectedMaterielId, setSelectedMaterielId] = useState<string>('all')
  const [selectedCampagneId, setSelectedCampagneId] = useState<string>('all')
  const [dateDebut, setDateDebut] = useState<string>('')
  const [dateFin, setDateFin] = useState<string>('')

  const fmtNum = (val: number, maxDec = 2) =>
    Number(val || 0).toLocaleString(locale === 'fr' ? 'fr-FR' : 'en-US', {
      minimumFractionDigits: 0,
      maximumFractionDigits: maxDec,
    })

  const fmtMoney = (val: number) => `${fmtNum(Math.round(val), 0)} ${unite}`

  const filteredPrestations = useMemo(() => {
    return (prestations || []).filter((p) => {
      if (selectedMaterielId !== 'all' && p.materiel_id !== selectedMaterielId) return false
      if (selectedCampagneId !== 'all' && p.campagne_id !== selectedCampagneId) return false
      const d = String(p.date_prestation || '').slice(0, 10)
      if (dateDebut && (!d || d < dateDebut)) return false
      if (dateFin && (!d || d > dateFin)) return false
      return true
    })
  }, [prestations, selectedMaterielId, selectedCampagneId, dateDebut, dateFin])

  const filteredConsommations = useMemo(() => {
    return (consommations || []).filter((c) => {
      if (selectedMaterielId !== 'all' && c.materiel_id !== selectedMaterielId) return false
      if (selectedCampagneId !== 'all' && c.campagne_id !== selectedCampagneId) return false
      const d = String(c.date_consommation || '').slice(0, 10)
      if (dateDebut && (!d || d < dateDebut)) return false
      if (dateFin && (!d || d > dateFin)) return false
      return true
    })
  }, [consommations, selectedMaterielId, selectedCampagneId, dateDebut, dateFin])

  const buildDetail = (matId: string | 'ALL', matNom: string, matObj?: any) => {
    const pList = matId === 'ALL' ? filteredPrestations : filteredPrestations.filter((p) => p.materiel_id === matId)
    const cList = matId === 'ALL' ? filteredConsommations : filteredConsommations.filter((c) => c.materiel_id === matId)

    const recMap = new Map<string, { label: string; unite: string; quantite: number; montant: number }>()
    let totalRecettes = 0
    for (const p of pList) {
      const label = String(p.type_prestation || 'Prestation').trim()
      const u = String(p.unite || 'ha')
      const key = `${label.toLowerCase()}::${u}`
      const qte = Number(p.quantite_traitee || p.superficie || 0)
      const mt = Number(p.montant_facture || 0)
      totalRecettes += mt
      const cur = recMap.get(key) || { label, unite: u, quantite: 0, montant: 0 }
      cur.quantite += qte
      cur.montant += mt
      recMap.set(key, cur)
    }

    const depMap = new Map<string, { label: string; quantite: number; montant: number }>()
    let totalDepenses = 0
    for (const c of cList) {
      const label = String(c.type_consommation || 'Dépense').trim()
      const key = label.toLowerCase()
      const qte = Number(c.quantite || 0)
      const mt = Number(c.montant_total || 0)
      totalDepenses += mt
      const cur = depMap.get(key) || { label, quantite: 0, montant: 0 }
      cur.quantite += qte
      cur.montant += mt
      depMap.set(key, cur)
    }

    const excedentExploitation = totalRecettes - totalDepenses

    // Calcul au prorata de la période sélectionnée (dates ou campagne) pour amortissement & intérêts
    const activeCamp = selectedCampagneId !== 'all' ? campagnes.find((c) => c.id === selectedCampagneId) : null
    const rawStart = dateDebut || activeCamp?.date_debut || ''
    const rawEnd = dateFin || activeCamp?.date_fin || ''
    const hasPeriodFilter = Boolean(rawStart || rawEnd)

    const calcForMat = (m: any) => {
      const annualAmort = Number(m?.amortissement_annuel || 0)
      const annualInt = Number(m?.interet_annuel_credit || 0)
      if (!hasPeriodFilter) {
        return { amort: annualAmort, interet: annualInt }
      }
      const pStartMs = rawStart ? new Date(rawStart).getTime() : Date.UTC(new Date().getFullYear(), 0, 1)
      const pEndMs = rawEnd ? new Date(rawEnd).getTime() + 86400000 - 1 : Date.UTC(new Date().getFullYear(), 11, 31, 23, 59, 59)
      if (Number.isNaN(pStartMs) || Number.isNaN(pEndMs) || pEndMs < pStartMs) {
        return { amort: annualAmort, interet: annualInt }
      }

      // Prorata amortissement sur la durée de vie économique à partir de date_acquisition
      let amort = 0
      if (annualAmort > 0) {
        const acqMs = m?.date_acquisition ? new Date(m.date_acquisition).getTime() : pStartMs
        const lifeYears = Number(m?.duree_vie_economique || 5)
        const lifeEndMs = acqMs + lifeYears * 365.25 * 86400000
        const ovStart = Math.max(pStartMs, acqMs)
        const ovEnd = Math.min(pEndMs, lifeEndMs)
        if (ovEnd > ovStart) {
          const days = (ovEnd - ovStart) / 86400000
          amort = annualAmort * (days / 365.25)
        }
      }

      // Prorata intérêts sur la période
      let interet = 0
      if (annualInt > 0) {
        const acqMs = m?.date_acquisition ? new Date(m.date_acquisition).getTime() : pStartMs
        const ovStart = Math.max(pStartMs, acqMs)
        if (pEndMs > ovStart) {
          const days = (pEndMs - ovStart) / 86400000
          interet = annualInt * (days / 365.25)
        }
      }
      return { amort, interet }
    }

    let interetsCredit = 0
    let amortissement = 0
    if (matId === 'ALL') {
      for (const m of materiels) {
        const r = calcForMat(m)
        amortissement += r.amort
        interetsCredit += r.interet
      }
    } else {
      const r = calcForMat(matObj)
      amortissement = r.amort
      interetsCredit = r.interet
    }
    const resultat = excedentExploitation - interetsCredit - amortissement

    return {
      id: matId,
      nom: matNom,
      valeurAcquisition: matObj?.valeur_acquisition || 0,
      recettesLines: Array.from(recMap.values()).map((r) => ({
        ...r,
        prixMoyen: r.quantite > 0 ? r.montant / r.quantite : 0,
      })),
      totalRecettes,
      depensesLines: Array.from(depMap.values()).map((d) => ({
        ...d,
        prixMoyen: d.quantite > 0 ? d.montant / d.quantite : 0,
      })),
      totalDepenses,
      excedentExploitation,
      interetsCredit,
      amortissement,
      resultat,
    }
  }

  const cards = useMemo(() => {
    if (selectedMaterielId !== 'all') {
      const m = materiels.find((x) => x.id === selectedMaterielId)
      return m ? [buildDetail(m.id, m.nom, m)] : []
    }
    const list = materiels.map((m) => buildDetail(m.id, m.nom, m))
    if (list.length > 1) {
      return [buildDetail('ALL', 'Synthèse Globale (Tous les matériels)'), ...list]
    }
    return list
  }, [materiels, selectedMaterielId, filteredPrestations, filteredConsommations])

  const globalSummary = cards[0]

  return (
    <div className="space-y-6" id="materiel-rentabilite-print">
      <div className="sm:flex sm:items-center sm:justify-between">
        <div>
          <h3 className="text-xl font-bold leading-7 text-foreground">
            {dict?.materiel_pages?.rentabilite?.title || 'Rentabilité détaillée du matériel'}
          </h3>
          <p className="mt-1 text-sm text-foreground-muted">
            Compte d&apos;exploitation détaillé : recettes et dépenses (quantité, prix moyen, montant), excédent d&apos;exploitation, intérêts crédit, amortissement et résultat net.
          </p>
        </div>
        <div className="mt-4 sm:mt-0 sm:flex-none">
          <PrintSectionButton sectionId="materiel-rentabilite-print" label={dict?.common?.print || 'Imprimer'} />
        </div>
      </div>

      <div className="hidden print:block mb-4">
        <h2 className="text-xl font-bold text-foreground">{gieName}</h2>
        <p className="text-sm text-foreground-muted">Rentabilité détaillée du matériel</p>
      </div>

      {/* Filtres */}
      <div className="rounded-xl border border-surface-border bg-surface p-4 shadow-xs print:hidden">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[180px] flex-1">
            <label className="block text-xs font-medium text-foreground-muted mb-1">Matériel</label>
            <select
              value={selectedMaterielId}
              onChange={(e) => setSelectedMaterielId(e.target.value)}
              className="w-full rounded-lg border border-surface-border bg-background px-3 py-2 text-xs font-medium text-foreground"
            >
              <option value="all">Tous les matériels</option>
              {materiels.map((m) => (
                <option key={m.id} value={m.id}>{m.nom}</option>
              ))}
            </select>
          </div>
          <div className="min-w-[180px] flex-1">
            <label className="block text-xs font-medium text-foreground-muted mb-1">Campagne</label>
            <select
              value={selectedCampagneId}
              onChange={(e) => setSelectedCampagneId(e.target.value)}
              className="w-full rounded-lg border border-surface-border bg-background px-3 py-2 text-xs font-medium text-foreground"
            >
              <option value="all">Toutes les campagnes</option>
              {campagnes.map((c) => (
                <option key={c.id} value={c.id}>{c.nom}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-foreground-muted mb-1">Du</label>
            <input
              type="date"
              value={dateDebut}
              onChange={(e) => setDateDebut(e.target.value)}
              className="rounded-lg border border-surface-border bg-background px-3 py-2 text-xs text-foreground"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-foreground-muted mb-1">Au</label>
            <input
              type="date"
              value={dateFin}
              onChange={(e) => setDateFin(e.target.value)}
              className="rounded-lg border border-surface-border bg-background px-3 py-2 text-xs text-foreground"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              setSelectedMaterielId('all')
              setSelectedCampagneId('all')
              setDateDebut('')
              setDateFin('')
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-surface-border bg-background px-3 py-2 text-xs font-medium text-foreground-muted hover:text-foreground"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Réinitialiser
          </button>
        </div>
      </div>

      {/* KPI Résumé */}
      {globalSummary && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6">
          <div className="bg-surface p-4 rounded-lg border border-surface-border shadow-xs">
            <p className="text-xs font-medium text-foreground-muted">Total Recettes</p>
            <p className="mt-1.5 text-lg font-bold text-success">{fmtMoney(globalSummary.totalRecettes)}</p>
          </div>
          <div className="bg-surface p-4 rounded-lg border border-surface-border shadow-xs">
            <p className="text-xs font-medium text-foreground-muted">Total Dépenses</p>
            <p className="mt-1.5 text-lg font-bold text-danger">{fmtMoney(globalSummary.totalDepenses)}</p>
          </div>
          <div className="bg-surface p-4 rounded-lg border border-surface-border shadow-xs">
            <p className="text-xs font-medium text-foreground-muted">Excédent d&apos;exploitation</p>
            <p className={`mt-1.5 text-lg font-bold ${globalSummary.excedentExploitation >= 0 ? 'text-success' : 'text-danger'}`}>
              {fmtMoney(globalSummary.excedentExploitation)}
            </p>
          </div>
          <div className="bg-surface p-4 rounded-lg border border-surface-border shadow-xs">
            <p className="text-xs font-medium text-foreground-muted">Intérêts crédit</p>
            <p className="mt-1.5 text-lg font-bold text-danger">-{fmtMoney(globalSummary.interetsCredit)}</p>
          </div>
          <div className="bg-surface p-4 rounded-lg border border-surface-border shadow-xs">
            <p className="text-xs font-medium text-foreground-muted">Amortissement</p>
            <p className="mt-1.5 text-lg font-bold text-warning">-{fmtMoney(globalSummary.amortissement)}</p>
          </div>
          <div className="bg-surface p-4 rounded-lg border border-surface-border shadow-xs ring-1 ring-primary/30">
            <p className="text-xs font-medium text-foreground-muted">Résultat Net</p>
            <p className={`mt-1.5 text-lg font-bold ${globalSummary.resultat >= 0 ? 'text-primary' : 'text-danger'}`}>
              {fmtMoney(globalSummary.resultat)}
            </p>
          </div>
        </div>
      )}

      {/* Détail par matériel */}
      <div className="space-y-8">
        {cards.map((c) => (
          <div key={c.id} className="rounded-xl border border-surface-border bg-surface shadow-sm overflow-hidden">
            <div className="bg-background/70 px-6 py-3.5 border-b border-surface-border flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Tractor className="h-5 w-5 text-primary" />
                <h4 className="text-base font-bold text-foreground">{c.nom}</h4>
                {c.valeurAcquisition > 0 && (
                  <span className="text-xs text-foreground-muted">
                    (Acquisition : {fmtMoney(c.valeurAcquisition)})
                  </span>
                )}
              </div>
              <span className={`text-sm font-bold ${c.resultat >= 0 ? 'text-primary' : 'text-danger'}`}>
                Résultat : {fmtMoney(c.resultat)}
              </span>
            </div>

            <div className="p-6 space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Recettes */}
                <div className="rounded-lg border border-surface-border overflow-hidden">
                  <div className="bg-success/10 px-4 py-2.5 border-b border-surface-border flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-success flex items-center gap-1.5">
                      <TrendingUp className="h-3.5 w-3.5" />
                      Recettes (Prestations)
                    </span>
                    <span className="text-xs font-bold text-success">{fmtMoney(c.totalRecettes)}</span>
                  </div>
                  <table className="min-w-full divide-y divide-surface-border text-xs">
                    <thead className="bg-background/40">
                      <tr>
                        <th className="px-4 py-2 text-left font-medium text-foreground-muted">Prestation</th>
                        <th className="px-4 py-2 text-right font-medium text-foreground-muted">Quantité</th>
                        <th className="px-4 py-2 text-right font-medium text-foreground-muted">Prix moyen</th>
                        <th className="px-4 py-2 text-right font-medium text-foreground-muted">Montant</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-surface-border">
                      {c.recettesLines.length === 0 ? (
                        <tr><td colSpan={4} className="px-4 py-4 text-center text-foreground-muted italic">Aucune recette</td></tr>
                      ) : (
                        c.recettesLines.map((r, idx) => (
                          <tr key={idx}>
                            <td className="px-4 py-2 font-medium text-foreground">{r.label}</td>
                            <td className="px-4 py-2 text-right font-mono">{fmtNum(r.quantite)} {r.unite}</td>
                            <td className="px-4 py-2 text-right font-mono text-foreground-muted">{fmtMoney(r.prixMoyen)}</td>
                            <td className="px-4 py-2 text-right font-mono font-semibold text-success">{fmtMoney(r.montant)}</td>
                          </tr>
                        ))
                      )}
                      <tr className="bg-background/60 font-bold">
                        <td colSpan={3} className="px-4 py-2 text-foreground">Total Recettes</td>
                        <td className="px-4 py-2 text-right font-mono text-success">{fmtMoney(c.totalRecettes)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Dépenses */}
                <div className="rounded-lg border border-surface-border overflow-hidden">
                  <div className="bg-danger/10 px-4 py-2.5 border-b border-surface-border flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-danger flex items-center gap-1.5">
                      <TrendingDown className="h-3.5 w-3.5" />
                      Dépenses (Consommations &amp; Charges)
                    </span>
                    <span className="text-xs font-bold text-danger">{fmtMoney(c.totalDepenses)}</span>
                  </div>
                  <table className="min-w-full divide-y divide-surface-border text-xs">
                    <thead className="bg-background/40">
                      <tr>
                        <th className="px-4 py-2 text-left font-medium text-foreground-muted">Poste</th>
                        <th className="px-4 py-2 text-right font-medium text-foreground-muted">Quantité</th>
                        <th className="px-4 py-2 text-right font-medium text-foreground-muted">Prix moyen</th>
                        <th className="px-4 py-2 text-right font-medium text-foreground-muted">Montant</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-surface-border">
                      {c.depensesLines.length === 0 ? (
                        <tr><td colSpan={4} className="px-4 py-4 text-center text-foreground-muted italic">Aucune dépense</td></tr>
                      ) : (
                        c.depensesLines.map((d, idx) => (
                          <tr key={idx}>
                            <td className="px-4 py-2 font-medium text-foreground">{d.label}</td>
                            <td className="px-4 py-2 text-right font-mono">{d.quantite > 0 ? fmtNum(d.quantite) : '-'}</td>
                            <td className="px-4 py-2 text-right font-mono text-foreground-muted">{d.quantite > 0 ? fmtMoney(d.prixMoyen) : '-'}</td>
                            <td className="px-4 py-2 text-right font-mono font-semibold text-danger">{fmtMoney(d.montant)}</td>
                          </tr>
                        ))
                      )}
                      <tr className="bg-background/60 font-bold">
                        <td colSpan={3} className="px-4 py-2 text-foreground">Total Dépenses</td>
                        <td className="px-4 py-2 text-right font-mono text-danger">{fmtMoney(c.totalDepenses)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Compte de résultat synthétique */}
              <div className="rounded-lg border border-surface-border bg-background/40 p-4">
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
                  <div className="flex flex-col">
                    <span className="text-foreground-muted">Excédent d&apos;exploitation</span>
                    <span className={`mt-1 text-sm font-bold font-mono ${c.excedentExploitation >= 0 ? 'text-success' : 'text-danger'}`}>
                      {fmtMoney(c.excedentExploitation)}
                    </span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-foreground-muted">Intérêts crédit (Annuel)</span>
                    <span className="mt-1 text-sm font-bold font-mono text-danger">-{fmtMoney(c.interetsCredit)}</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-foreground-muted">Amortissement (Annuel)</span>
                    <span className="mt-1 text-sm font-bold font-mono text-warning">-{fmtMoney(c.amortissement)}</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-foreground-muted font-semibold">Résultat Net</span>
                    <span className={`mt-1 text-base font-bold font-mono ${c.resultat >= 0 ? 'text-primary' : 'text-danger'}`}>
                      {fmtMoney(c.resultat)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

