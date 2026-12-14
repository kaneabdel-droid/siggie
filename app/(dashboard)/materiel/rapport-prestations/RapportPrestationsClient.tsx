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
  if (t.includes('personnel') || t.includes('salaire') || t.includes('prime') || t.includes('main d\'oeuvre')) return 'autre_personnel'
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

    // 1. Superficie par type de prestation
    const prestaMap = new Map<string, { type: string; superficieHa: number; autresQte: number; uniteAutre: string; montant: number; count: number }>()
    let totalSurfaceHa = 0
    for (const p of pList) {
      const type = String(p.type_prestation || 'Autre prestation').trim()
      const key = type.toLowerCase()
      const ha = getPrestationHa(p)
      totalSurfaceHa += ha
      const cur = prestaMap.get(key) || { type, superficieHa: 0, autresQte: 0, uniteAutre: p.unite || 'ha', montant: 0, count: 0 }
      cur.superficieHa += ha
      if (ha === 0 && p.quantite_traitee) {
        cur.autresQte += Number(p.quantite_traitee || 0)
        cur.uniteAutre = p.unite || 'u'
      }
      cur.montant += Number(p.montant_facture || 0)
      cur.count += 1
      prestaMap.set(key, cur)
    }

    // 2. Consommations carburant & huiles + charges personnel + autres exploitation
    let carburantQte = 0
    let carburantMontant = 0
    let huileQte = 0
    let huileMontant = 0

    let conducteurMontant = 0
    let superviseurMontant = 0
    let restaurationMontant = 0
    let autrePersonnelMontant = 0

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
      } else if (cat === 'autre_personnel') {
        autrePersonnelMontant += mt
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
    const totalPersonnel = conducteurMontant + superviseurMontant + restaurationMontant + autrePersonnelMontant
    const totalChargesExploitation = totalCarburantHuilesMontant + totalPersonnel + autresExploitTotal

    const perHa = (val: number) => (totalSurfaceHa > 0 ? val / totalSurfaceHa : 0)

    return {
      matId,
      matNom,
      prestationsParType: Array.from(prestaMap.values()).sort((a, b) => b.superficieHa - a.superficieHa),
      totalSurfaceHa,
      carburant: { qte: carburantQte, qteParHa: perHa(carburantQte), montant: carburantMontant, coutParHa: perHa(carburantMontant) },
      huile: { qte: huileQte, qteParHa: perHa(huileQte), montant: huileMontant, coutParHa: perHa(huileMontant) },
      totalCarburantHuiles: {
        qte: totalCarburantHuilesQte,
        qteParHa: perHa(totalCarburantHuilesQte),
        montant: totalCarburantHuilesMontant,
        coutParHa: perHa(totalCarburantHuilesMontant),
      },
      personnel: {
        conducteur: { montant: conducteurMontant, coutParHa: perHa(conducteurMontant) },
        superviseur: { montant: superviseurMontant, coutParHa: perHa(superviseurMontant) },
        restauration: { montant: restaurationMontant, coutParHa: perHa(restaurationMontant) },
        autre: { montant: autrePersonnelMontant, coutParHa: perHa(autrePersonnelMontant) },
        total: { montant: totalPersonnel, coutParHa: perHa(totalPersonnel) },
      },
      autresExploit: Array.from(autresExploitMap.values()),
      autresExploitTotal: { montant: autresExploitTotal, coutParHa: perHa(autresExploitTotal) },
      totalChargesExploitation: {
        montant: totalChargesExploitation,
        coutParHa: perHa(totalChargesExploitation),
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
                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <span className="rounded-md bg-primary/10 px-2.5 py-1 font-semibold text-primary border border-primary/20">
                    Surface totale traitée : {fmtNum(rep.totalSurfaceHa)} ha
                  </span>
                  <span className="rounded-md bg-danger/10 px-2.5 py-1 font-semibold text-danger border border-danger/20">
                    Charges d&apos;exploitation : {fmtMoney(rep.totalChargesExploitation.montant)} ({fmtMoney(rep.totalChargesExploitation.coutParHa)} / ha)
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
                    <span className="text-xs font-bold text-primary">{fmtNum(rep.totalSurfaceHa)} ha</span>
                  </div>
                  <table className="min-w-full divide-y divide-surface-border text-xs">
                    <thead className="bg-background/30">
                      <tr>
                        <th className="px-4 py-2 text-left font-medium text-foreground-muted">Type de prestation</th>
                        <th className="px-4 py-2 text-right font-medium text-foreground-muted">Superficie (ha)</th>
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
                        <td className="px-4 py-2 text-foreground">Surface totale traitée</td>
                        <td className="px-4 py-2 text-right font-mono text-primary">{fmtNum(rep.totalSurfaceHa)} ha</td>
                        <td className="px-4 py-2 text-right font-mono text-success">
                          {fmtMoney(rep.prestationsParType.reduce((s, x) => s + x.montant, 0))}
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
                        <th className="px-4 py-2 text-right font-medium text-foreground-muted">Qté / ha</th>
                        <th className="px-4 py-2 text-right font-medium text-foreground-muted">Montant</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-surface-border">
                      <tr>
                        <td className="px-4 py-2 font-medium text-foreground">Carburant</td>
                        <td className="px-4 py-2 text-right font-mono">{fmtNum(rep.carburant.qte)} L</td>
                        <td className="px-4 py-2 text-right font-mono text-primary">{fmtNum(rep.carburant.qteParHa)} L/ha</td>
                        <td className="px-4 py-2 text-right font-mono text-danger">{fmtMoney(rep.carburant.montant)}</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2 font-medium text-foreground">Huiles / Lubrifiants</td>
                        <td className="px-4 py-2 text-right font-mono">{fmtNum(rep.huile.qte)} L</td>
                        <td className="px-4 py-2 text-right font-mono text-primary">{fmtNum(rep.huile.qteParHa)} L/ha</td>
                        <td className="px-4 py-2 text-right font-mono text-danger">{fmtMoney(rep.huile.montant)}</td>
                      </tr>
                      <tr className="bg-background/60 font-bold">
                        <td className="px-4 py-2 text-foreground">Total Carburant & Huiles</td>
                        <td className="px-4 py-2 text-right font-mono">{fmtNum(rep.totalCarburantHuiles.qte)} L</td>
                        <td className="px-4 py-2 text-right font-mono text-primary">{fmtNum(rep.totalCarburantHuiles.qteParHa)} L/ha</td>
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
                        <th className="px-4 py-2 text-right font-medium text-foreground-muted">Coût / ha</th>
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
                      {rep.personnel.autre.montant > 0 && (
                        <tr>
                          <td className="px-4 py-2 font-medium text-foreground">Autres charges personnel</td>
                          <td className="px-4 py-2 text-right font-mono">{fmtMoney(rep.personnel.autre.montant)}</td>
                          <td className="px-4 py-2 text-right font-mono text-primary">{fmtMoney(rep.personnel.autre.coutParHa)}</td>
                        </tr>
                      )}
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
                        <th className="px-4 py-2 text-right font-medium text-foreground-muted">Valeur / ha</th>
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
                            {fmtMoney(rep.totalSurfaceHa > 0 ? a.montant / rep.totalSurfaceHa : 0)}
                          </td>
                        </tr>
                      ))}
                      <tr className="bg-danger/10 font-bold">
                        <td className="px-4 py-2.5 text-foreground">TOTAL CHARGES D&apos;EXPLOITATION</td>
                        <td className="px-4 py-2.5 text-right font-mono text-danger">{fmtMoney(rep.totalChargesExploitation.montant)}</td>
                        <td className="px-4 py-2.5 text-right font-mono text-danger">{fmtMoney(rep.totalChargesExploitation.coutParHa)} / ha</td>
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

