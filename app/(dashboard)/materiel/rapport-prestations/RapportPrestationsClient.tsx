'use client'

import { useMemo, useState } from 'react'
import PrintSectionButton from '@/components/PrintSectionButton'
import { useUnite } from '@/components/DeviseProvider'
import { Filter, RotateCcw, Tractor, Fuel, Users, Calculator } from 'lucide-react'

function norm(s?: string | null) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

function getPrestationHa(p: any): number {
  const sup = Number(p.superficie || 0)
  if (sup > 0) return sup
  if (p.unite === 'ha' || !p.unite) return Number(p.quantite_traitee || 0)
  return 0
}

function classifyConso(typeConso?: string | null) {
  const t = norm(typeConso)
  if (t.includes('amortissement') || t.includes('interet') || t.includes('emprunt')) return 'hors_exploitation'
  if (t.includes('carburant') || t.includes('gasoil') || t.includes('diesel') || t.includes('essence')) return 'carburant'
  if (t.includes('huile') || t.includes('lubrifiant')) return 'huile'
  if (t.includes('conducteur') || t.includes('chauffeur')) return 'conducteur'
  if (t.includes('superviseur') || t.includes('controleur')) return 'superviseur'
  if (t.includes('restauration') || t.includes('repas') || t.includes('nourriture')) return 'restauration'
  return 'autre_exploitation'
}

export default function RapportPrestationsClient({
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

  const buildReportForMateriel = (matId: string | 'ALL', matNom: string) => {
    const pList = matId === 'ALL' ? filteredPrestations : filteredPrestations.filter((p) => p.materiel_id === matId)
    const cList = matId === 'ALL' ? filteredConsommations : filteredConsommations.filter((c) => c.materiel_id === matId)

    // 1. Superficie / quantité par type de prestation et unité retenue
    const prestaMap = new Map<string, { type: string; superficieHa: number; autresQte: number; uniteAutre: string; montant: number; count: number }>()
    let totalSurfaceHa = 0
    let totalAutresQte = 0
    let totalPrestationsMontant = 0
    const unitCounts = new Map<string, number>()

    for (const p of pList) {
      const type = String(p.type_prestation || 'Autre prestation').trim()
      const key = type.toLowerCase()
      const ha = getPrestationHa(p)
      const qteAutre = ha === 0 ? Number(p.quantite_traitee || 0) : 0
      const uLabel = p.unite === 'autre' ? (p.unite_autre || 'u') : (p.unite || 'ha')
      if (ha > 0) {
        totalSurfaceHa += ha
        unitCounts.set('ha', (unitCounts.get('ha') || 0) + ha)
      } else if (qteAutre > 0) {
        totalAutresQte += qteAutre
        unitCounts.set(uLabel, (unitCounts.get(uLabel) || 0) + qteAutre)
      }
      const mt = Number(p.montant_facture || 0)
      totalPrestationsMontant += mt
      const cur = prestaMap.get(key) || { type, superficieHa: 0, autresQte: 0, uniteAutre: uLabel, montant: 0, count: 0 }
      cur.superficieHa += ha
      if (ha === 0 && qteAutre > 0) {
        cur.autresQte += qteAutre
        cur.uniteAutre = uLabel
      }
      cur.montant += mt
      cur.count += 1
      prestaMap.set(key, cur)
    }

    let unitLabel = 'ha'
    let totalUnits = totalSurfaceHa
    if (totalSurfaceHa === 0 && totalAutresQte > 0) {
      totalUnits = totalAutresQte
      let bestU = 'u'
      let bestV = -1
      for (const [u, v] of unitCounts.entries()) {
        if (v > bestV) { bestV = v; bestU = u }
      }
      unitLabel = bestU
    }

    // 2. Consommations carburant & huiles + charges personnel + autres exploitation
    let carburantQte = 0
    let carburantMontant = 0
    let huileQte = 0
    let huileMontant = 0

    let conducteurMontant = 0
    let superviseurMontant = 0
    let restaurationMontant = 0

    const autresExploitMap = new Map<string, { type: string; quantite: number; montant: number }>()
    let autresExploitTotal = 0

    for (const c of cList) {
      const cat = classifyConso(c.type_consommation)
      if (cat === 'hors_exploitation') continue
      const qte = Number(c.quantite || 0)
      const mt = Number(c.montant_total || 0)

      if (cat === 'carburant') {
        carburantQte += qte
        carburantMontant += mt
      } else if (cat === 'huile') {
        huileQte += qte
        huileMontant += mt
      } else if (cat === 'conducteur') {
        conducteurMontant += mt
      } else if (cat === 'superviseur') {
        superviseurMontant += mt
      } else if (cat === 'restauration') {
        restaurationMontant += mt
      } else {
        const typeLabel = String(c.type_consommation || 'Autre charge').trim()
        const k = typeLabel.toLowerCase()
        const prev = autresExploitMap.get(k) || { type: typeLabel, quantite: 0, montant: 0 }
        prev.quantite += qte
        prev.montant += mt
        autresExploitMap.set(k, prev)
        autresExploitTotal += mt
      }
    }

    const totalCarburantHuilesQte = carburantQte + huileQte
    const totalCarburantHuilesMontant = carburantMontant + huileMontant
    const totalPersonnel = conducteurMontant + superviseurMontant + restaurationMontant
    const totalChargesExploitation = totalCarburantHuilesMontant + totalPersonnel + autresExploitTotal

    const perUnit = (val: number) => (totalUnits > 0 ? val / totalUnits : 0)
    const valeurMoyenneUnite = perUnit(totalPrestationsMontant)
    const margeTotale = totalPrestationsMontant - totalChargesExploitation
    const margeUnite = perUnit(margeTotale)

    return {
      matId,
      matNom,
      unitLabel,
      totalUnits,
      prestationsParType: Array.from(prestaMap.values()).sort((a, b) => (b.superficieHa + b.autresQte) - (a.superficieHa + a.autresQte)),
      totalSurfaceHa,
      totalPrestationsMontant,
      valeurMoyenneUnite,
      margeTotale,
      margeUnite,
      carburant: { qte: carburantQte, qteParHa: perUnit(carburantQte), montant: carburantMontant, coutParHa: perUnit(carburantMontant) },
      huile: { qte: huileQte, qteParHa: perUnit(huileQte), montant: huileMontant, coutParHa: perUnit(huileMontant) },
      totalCarburantHuiles: {
        qte: totalCarburantHuilesQte,
        qteParHa: perUnit(totalCarburantHuilesQte),
        montant: totalCarburantHuilesMontant,
        coutParHa: perUnit(totalCarburantHuilesMontant),
      },
      personnel: {
        conducteur: { montant: conducteurMontant, coutParHa: perUnit(conducteurMontant) },
        superviseur: { montant: superviseurMontant, coutParHa: perUnit(superviseurMontant) },
        restauration: { montant: restaurationMontant, coutParHa: perUnit(restaurationMontant) },
        total: { montant: totalPersonnel, coutParHa: perUnit(totalPersonnel) },
      },
      autresExploit: Array.from(autresExploitMap.values()),
      autresExploitTotal: { montant: autresExploitTotal, coutParHa: perUnit(autresExploitTotal) },
      totalChargesExploitation: {
        montant: totalChargesExploitation,
        coutParHa: perUnit(totalChargesExploitation),
      },
      hasActivity: pList.length > 0 || cList.length > 0,
    }
  }

  const reports = useMemo(() => {
    if (selectedMaterielId !== 'all') {
      const mat = materiels.find((m) => m.id === selectedMaterielId)
      return mat ? [buildReportForMateriel(mat.id, mat.nom)] : []
    }
    const perMat = materiels
      .map((m) => buildReportForMateriel(m.id, m.nom))
      .filter((r) => r.hasActivity)
    if (perMat.length > 1) {
      return [buildReportForMateriel('ALL', 'Tous les matériels (Consolidé)'), ...perMat]
    }
    return perMat.length === 1 ? perMat : [buildReportForMateriel('ALL', 'Tous les matériels')]
  }, [materiels, selectedMaterielId, filteredPrestations, filteredConsommations])

  const resetFilters = () => {
    setSelectedMaterielId('all')
    setSelectedCampagneId('all')
    setDateDebut('')
    setDateFin('')
  }

  return (
    <div className="space-y-6" id="rapport-prestations-print">
      <div className="sm:flex sm:items-center sm:justify-between">
        <div>
          <h3 className="text-xl font-bold leading-7 text-foreground">Rapport de prestation par matériel</h3>
          <p className="mt-1 text-sm text-foreground-muted">
            Superficies réalisées par prestation, consommations carburant/huiles, charges de personnel et coût d&apos;exploitation à l&apos;hectare (hors amortissement et intérêts).
          </p>
        </div>
        <div className="mt-4 sm:mt-0">
          <PrintSectionButton sectionId="rapport-prestations-print" label={dict?.common?.print || 'Imprimer'} />
        </div>
      </div>

      <div className="hidden print:block mb-4">
        <h2 className="text-xl font-bold text-foreground">{gieName}</h2>
        <p className="text-sm text-foreground-muted">Rapport de prestation par matériel</p>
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
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 rounded-lg border border-surface-border bg-background px-3 py-2 text-xs font-medium text-foreground-muted hover:text-foreground"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Réinitialiser
          </button>
        </div>
      </div>

      {reports.length === 0 ? (
        <div className="rounded-xl border border-surface-border bg-surface p-8 text-center text-sm text-foreground-muted">
          Aucune prestation ni consommation trouvée pour les critères sélectionnés.
        </div>
      ) : (
        <div className="space-y-8">
          {reports.map((rep) => (
            <div key={rep.matId} className="rounded-xl border border-surface-border bg-surface shadow-sm overflow-hidden">
              <div className="bg-background/70 px-6 py-4 border-b border-surface-border flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-2.5">
                  <Tractor className="h-5 w-5 text-primary" />
                  <h4 className="text-base font-bold text-foreground">{rep.matNom}</h4>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-md bg-primary/10 px-2.5 py-1 font-semibold text-primary border border-primary/20">
                    Quantité traitée : {fmtNum(rep.totalUnits)} {rep.unitLabel}
                  </span>
                  <span className="rounded-md bg-success/10 px-2.5 py-1 font-semibold text-success border border-success/20">
                    Prestations : {fmtMoney(rep.totalPrestationsMontant)} ({fmtMoney(rep.valeurMoyenneUnite)} / {rep.unitLabel})
                  </span>
                  <span className="rounded-md bg-danger/10 px-2.5 py-1 font-semibold text-danger border border-danger/20">
                    Charges : {fmtMoney(rep.totalChargesExploitation.montant)} ({fmtMoney(rep.totalChargesExploitation.coutParHa)} / {rep.unitLabel})
                  </span>
                  <span className={`rounded-md px-2.5 py-1 font-bold border ${rep.margeTotale >= 0 ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20' : 'bg-danger/10 text-danger border-danger/20'}`}>
                    Marge : {fmtMoney(rep.margeTotale)} ({fmtMoney(rep.margeUnite)} / {rep.unitLabel})
                  </span>
                </div>
              </div>

              <div className="p-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* 1. Superficies réalisées par type de prestation */}
                <div className="rounded-lg border border-surface-border overflow-hidden">
                  <div className="bg-background/50 px-4 py-2.5 border-b border-surface-border flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-1.5">
                      <Filter className="h-3.5 w-3.5 text-primary" />
                      Superficie par type de prestation
                    </span>
                    <span className="text-xs font-bold text-primary">{fmtNum(rep.totalUnits)} {rep.unitLabel}</span>
                  </div>
                  <table className="min-w-full divide-y divide-surface-border text-xs">
                    <thead className="bg-background/30">
                      <tr>
                        <th className="px-4 py-2 text-left font-medium text-foreground-muted">Type de prestation</th>
                        <th className="px-4 py-2 text-right font-medium text-foreground-muted">Quantité ({rep.unitLabel})</th>
                        <th className="px-4 py-2 text-right font-medium text-foreground-muted">Recettes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-surface-border">
                      {rep.prestationsParType.length === 0 ? (
                        <tr><td colSpan={3} className="px-4 py-4 text-center text-foreground-muted italic">Aucune prestation</td></tr>
                      ) : (
                        rep.prestationsParType.map((pt) => (
                          <tr key={pt.type}>
                            <td className="px-4 py-2 font-medium text-foreground">{pt.type}</td>
                            <td className="px-4 py-2 text-right font-mono font-semibold text-foreground">
                              {pt.superficieHa > 0 ? `${fmtNum(pt.superficieHa)} ha` : `${fmtNum(pt.autresQte)} ${pt.uniteAutre}`}
                            </td>
                            <td className="px-4 py-2 text-right font-mono text-success">{fmtMoney(pt.montant)}</td>
                          </tr>
                        ))
                      )}
                      <tr className="bg-background/60 font-bold">
                        <td className="px-4 py-2 text-foreground">Total &amp; Valeur moyenne / {rep.unitLabel}</td>
                        <td className="px-4 py-2 text-right font-mono text-primary">{fmtNum(rep.totalUnits)} {rep.unitLabel}</td>
                        <td className="px-4 py-2 text-right font-mono text-success">
                          {fmtMoney(rep.totalPrestationsMontant)}
                          <span className="block text-[10px] text-foreground-muted font-normal">
                            Moy : {fmtMoney(rep.valeurMoyenneUnite)} / {rep.unitLabel}
                          </span>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* 2. Consommations en carburant-huiles */}
                <div className="rounded-lg border border-surface-border overflow-hidden">
                  <div className="bg-background/50 px-4 py-2.5 border-b border-surface-border flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-1.5">
                      <Fuel className="h-3.5 w-3.5 text-amber-600" />
                      Consommations Carburant & Huiles
                    </span>
                  </div>
                  <table className="min-w-full divide-y divide-surface-border text-xs">
                    <thead className="bg-background/30">
                      <tr>
                        <th className="px-4 py-2 text-left font-medium text-foreground-muted">Poste</th>
                        <th className="px-4 py-2 text-right font-medium text-foreground-muted">Qté totale</th>
                        <th className="px-4 py-2 text-right font-medium text-foreground-muted">Qté / {rep.unitLabel}</th>
                        <th className="px-4 py-2 text-right font-medium text-foreground-muted">Montant</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-surface-border">
                      <tr>
                        <td className="px-4 py-2 font-medium text-foreground">Carburant</td>
                        <td className="px-4 py-2 text-right font-mono">{fmtNum(rep.carburant.qte)} L</td>
                        <td className="px-4 py-2 text-right font-mono text-primary">{fmtNum(rep.carburant.qteParHa)} L/{rep.unitLabel}</td>
                        <td className="px-4 py-2 text-right font-mono text-danger">{fmtMoney(rep.carburant.montant)}</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2 font-medium text-foreground">Huiles / Lubrifiants</td>
                        <td className="px-4 py-2 text-right font-mono">{fmtNum(rep.huile.qte)} L</td>
                        <td className="px-4 py-2 text-right font-mono text-primary">{fmtNum(rep.huile.qteParHa)} L/{rep.unitLabel}</td>
                        <td className="px-4 py-2 text-right font-mono text-danger">{fmtMoney(rep.huile.montant)}</td>
                      </tr>
                      <tr className="bg-background/60 font-bold">
                        <td className="px-4 py-2 text-foreground">Total Carburant & Huiles</td>
                        <td className="px-4 py-2 text-right font-mono">{fmtNum(rep.totalCarburantHuiles.qte)} L</td>
                        <td className="px-4 py-2 text-right font-mono text-primary">{fmtNum(rep.totalCarburantHuiles.qteParHa)} L/{rep.unitLabel}</td>
                        <td className="px-4 py-2 text-right font-mono text-danger">{fmtMoney(rep.totalCarburantHuiles.montant)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* 3. Charges de personnel */}
                <div className="rounded-lg border border-surface-border overflow-hidden">
                  <div className="bg-background/50 px-4 py-2.5 border-b border-surface-border flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 text-secondary" />
                      Charges de personnel
                    </span>
                  </div>
                  <table className="min-w-full divide-y divide-surface-border text-xs">
                    <thead className="bg-background/30">
                      <tr>
                        <th className="px-4 py-2 text-left font-medium text-foreground-muted">Poste</th>
                        <th className="px-4 py-2 text-right font-medium text-foreground-muted">Valeur totale</th>
                        <th className="px-4 py-2 text-right font-medium text-foreground-muted">Coût / {rep.unitLabel}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-surface-border">
                      <tr>
                        <td className="px-4 py-2 font-medium text-foreground">Conducteur</td>
                        <td className="px-4 py-2 text-right font-mono">{fmtMoney(rep.personnel.conducteur.montant)}</td>
                        <td className="px-4 py-2 text-right font-mono text-primary">{fmtMoney(rep.personnel.conducteur.coutParHa)}</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2 font-medium text-foreground">Superviseur</td>
                        <td className="px-4 py-2 text-right font-mono">{fmtMoney(rep.personnel.superviseur.montant)}</td>
                        <td className="px-4 py-2 text-right font-mono text-primary">{fmtMoney(rep.personnel.superviseur.coutParHa)}</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2 font-medium text-foreground">Restauration</td>
                        <td className="px-4 py-2 text-right font-mono">{fmtMoney(rep.personnel.restauration.montant)}</td>
                        <td className="px-4 py-2 text-right font-mono text-primary">{fmtMoney(rep.personnel.restauration.coutParHa)}</td>
                      </tr>
                      <tr className="bg-background/60 font-bold">
                        <td className="px-4 py-2 text-foreground">Total charges de personnel</td>
                        <td className="px-4 py-2 text-right font-mono text-danger">{fmtMoney(rep.personnel.total.montant)}</td>
                        <td className="px-4 py-2 text-right font-mono text-primary">{fmtMoney(rep.personnel.total.coutParHa)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* 4. Synthèse des charges d'exploitation (hors amortissement - hors intérêts emprunt) */}
                <div className="rounded-lg border border-surface-border overflow-hidden">
                  <div className="bg-background/50 px-4 py-2.5 border-b border-surface-border flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-1.5">
                      <Calculator className="h-3.5 w-3.5 text-danger" />
                      Synthèse Charges d&apos;Exploitation (Hors amort. &amp; intérêts)
                    </span>
                  </div>
                  <table className="min-w-full divide-y divide-surface-border text-xs">
                    <thead className="bg-background/30">
                      <tr>
                        <th className="px-4 py-2 text-left font-medium text-foreground-muted">Catégorie de charge</th>
                        <th className="px-4 py-2 text-right font-medium text-foreground-muted">Valeur totale</th>
                        <th className="px-4 py-2 text-right font-medium text-foreground-muted">Valeur / {rep.unitLabel}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-surface-border">
                      <tr>
                        <td className="px-4 py-2 font-medium text-foreground">Carburant &amp; Huiles</td>
                        <td className="px-4 py-2 text-right font-mono">{fmtMoney(rep.totalCarburantHuiles.montant)}</td>
                        <td className="px-4 py-2 text-right font-mono text-primary">{fmtMoney(rep.totalCarburantHuiles.coutParHa)}</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2 font-medium text-foreground">Charges de personnel</td>
                        <td className="px-4 py-2 text-right font-mono">{fmtMoney(rep.personnel.total.montant)}</td>
                        <td className="px-4 py-2 text-right font-mono text-primary">{fmtMoney(rep.personnel.total.coutParHa)}</td>
                      </tr>
                      {rep.autresExploit.map((a) => (
                        <tr key={a.type}>
                          <td className="px-4 py-2 font-medium text-foreground">{a.type}</td>
                          <td className="px-4 py-2 text-right font-mono">{fmtMoney(a.montant)}</td>
                          <td className="px-4 py-2 text-right font-mono text-primary">
                            {fmtMoney(rep.totalUnits > 0 ? a.montant / rep.totalUnits : 0)}
                          </td>
                        </tr>
                      ))}
                      <tr className="bg-danger/10 font-bold">
                        <td className="px-4 py-2.5 text-foreground">TOTAL CHARGES D&apos;EXPLOITATION</td>
                        <td className="px-4 py-2.5 text-right font-mono text-danger">{fmtMoney(rep.totalChargesExploitation.montant)}</td>
                        <td className="px-4 py-2.5 text-right font-mono text-danger">{fmtMoney(rep.totalChargesExploitation.coutParHa)} / {rep.unitLabel}</td>
                      </tr>
                      <tr className="bg-success/10 font-bold">
                        <td className="px-4 py-2.5 text-foreground">TOTAL PRESTATIONS (VALEUR MOY.)</td>
                        <td className="px-4 py-2.5 text-right font-mono text-success">{fmtMoney(rep.totalPrestationsMontant)}</td>
                        <td className="px-4 py-2.5 text-right font-mono text-success">{fmtMoney(rep.valeurMoyenneUnite)} / {rep.unitLabel}</td>
                      </tr>
                      <tr className={`font-bold ${rep.margeTotale >= 0 ? 'bg-emerald-500/15' : 'bg-danger/15'}`}>
                        <td className="px-4 py-2.5 text-foreground">MARGE (PRESTATIONS - CHARGES)</td>
                        <td className={`px-4 py-2.5 text-right font-mono ${rep.margeTotale >= 0 ? 'text-emerald-600' : 'text-danger'}`}>{fmtMoney(rep.margeTotale)}</td>
                        <td className={`px-4 py-2.5 text-right font-mono ${rep.margeTotale >= 0 ? 'text-emerald-600' : 'text-danger'}`}>{fmtMoney(rep.margeUnite)} / {rep.unitLabel}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

