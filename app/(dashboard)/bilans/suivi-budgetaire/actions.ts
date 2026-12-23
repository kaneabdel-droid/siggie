'use server'

import { createClient } from '@/utils/supabase/server'

export type OperationDetail = {
  id: string
  journal: string
  date: string
  intitule: string
  montant: number
}

export type Ligne = {
  imputation_id: string
  libelle: string
  compte: string
  categorie: string
  nature: string
  prevu: number
  realise: number
  ecart: number
  taux: number | null
  operations: OperationDetail[]
}

type Totals = { prevu: number; realise: number; ecart: number }

type Groupe = { lignes: Ligne[]; totals: Totals }

function buildTotals(lignes: Ligne[]): Totals {
  const prevu = lignes.reduce((sum, l) => sum + l.prevu, 0)
  const realise = lignes.reduce((sum, l) => sum + l.realise, 0)
  const ecart = lignes.reduce((sum, l) => sum + l.ecart, 0)
  return { prevu, realise, ecart }
}

function buildSolde(recettes: Totals, depenses: Totals): Totals {
  return {
    prevu: recettes.prevu - depenses.prevu,
    realise: recettes.realise - depenses.realise,
    ecart: recettes.ecart + depenses.ecart,
  }
}

function cleMateriel(nom: string, type: string) {
  const n = (v: string) => (v || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('fr')
  return `${n(nom)}::${n(type)}`
}

function cleanMotif(raw?: string | null): string {
  return String(raw || '')
    .replace(/\[(?:TIERS|REF|MODE|TYPE|MATERIEL|MATERIEL_ID|CREDIT_MEMBRE|REMBOURSEMENT|OD|TYPE_OP):[^\]]*\]/gi, '')
    .replace(/\[OD\]/gi, '')
    .replace(/\s+/g, ' ')
    .trim() || 'Opération'
}

export async function getSuiviBudgetaire(
  campagneId: string,
  dateDebut?: string,
  dateFin?: string,
  materielId?: string
) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Non authentifié' }

  const isAllCampagnes = !campagneId || campagneId === 'all'
  const hasMatFilter = Boolean(materielId && materielId !== 'all')

  let prevQuery = supabase.from('budget_previsions').select('imputation_id, montant_prevu')
  if (!isAllCampagnes) prevQuery = prevQuery.eq('campagne_id', campagneId)

  let txQuery = supabase
    .from('transactions')
    .select('id, imputation_id, type_transaction, montant, motif, date_transaction, type_piece, comptes(nom, type_compte)')
    .order('date_transaction', { ascending: false })
  if (!isAllCampagnes) txQuery = txQuery.eq('campagne_id', campagneId)
  if (dateDebut) txQuery = txQuery.gte('date_transaction', dateDebut)
  if (dateFin) txQuery = txQuery.lte('date_transaction', dateFin)

  let prestQuery = supabase
    .from('materiel_prestations')
    .select('id, materiel_id, type_prestation, montant_facture, date_prestation, client_nom')
    .order('date_prestation', { ascending: false })
  if (!isAllCampagnes) prestQuery = prestQuery.eq('campagne_id', campagneId)
  if (hasMatFilter) prestQuery = prestQuery.eq('materiel_id', materielId!)
  if (dateDebut) prestQuery = prestQuery.gte('date_prestation', dateDebut)
  if (dateFin) prestQuery = prestQuery.lte('date_prestation', dateFin)

  let consoQuery = supabase
    .from('materiel_consommations')
    .select('id, materiel_id, type_consommation, montant_total, date_consommation, fournisseur, reference_piece')
    .order('date_consommation', { ascending: false })
  if (!isAllCampagnes) consoQuery = consoQuery.eq('campagne_id', campagneId)
  if (hasMatFilter) consoQuery = consoQuery.eq('materiel_id', materielId!)
  if (dateDebut) consoQuery = consoQuery.gte('date_consommation', dateDebut)
  if (dateFin) consoQuery = consoQuery.lte('date_consommation', dateFin)

  const [
    { data: imputations, error: impError },
    { data: previsions },
    { data: transactions },
    { data: materiels },
    { data: prestations },
    { data: consommations },
  ] = await Promise.all([
    supabase.from('imputations').select('id, libelle, compte, categorie, nature').order('libelle'),
    prevQuery,
    txQuery,
    supabase.from('materiels').select('id, nom'),
    prestQuery,
    consoQuery,
  ])

  if (impError) return { error: impError.message }

  const previsionParImputation = new Map<string, number>()
  for (const p of previsions || []) {
    previsionParImputation.set(
      p.imputation_id,
      (previsionParImputation.get(p.imputation_id) || 0) + (Number(p.montant_prevu) || 0)
    )
  }

  // Opérations de trésorerie groupées par imputation_id
  const txOpsParImputation = new Map<string, { netSortie: number; ops: { tx: any; signedSortie: number }[] }>()
  for (const tx of transactions || []) {
    if (!tx.imputation_id) continue
    const entry = txOpsParImputation.get(tx.imputation_id) || { netSortie: 0, ops: [] }
    const montant = Number(tx.montant) || 0
    const signedSortie = tx.type_transaction === 'sortie' ? montant : tx.type_transaction === 'entree' ? -montant : 0
    entry.netSortie += signedSortie
    entry.ops.push({ tx, signedSortie })
    txOpsParImputation.set(tx.imputation_id, entry)
  }

  const nomMaterielParId = new Map((materiels || []).map((m) => [m.id, m.nom]))

  const realiseRecetteMateriel = new Map<string, { total: number; ops: OperationDetail[] }>()
  for (const p of prestations || []) {
    const nom = nomMaterielParId.get(p.materiel_id)
    if (!nom) continue
    const cle = cleMateriel(nom, p.type_prestation)
    const mt = Number(p.montant_facture) || 0
    const entry = realiseRecetteMateriel.get(cle) || { total: 0, ops: [] }
    entry.total += mt
    entry.ops.push({
      id: `prest-${p.id}`,
      journal: `Prestations Matériel (${nom})`,
      date: p.date_prestation || '',
      intitule: `${p.type_prestation || 'Prestation'}${p.client_nom ? ` — ${p.client_nom}` : ''}`,
      montant: mt,
    })
    realiseRecetteMateriel.set(cle, entry)
  }

  const realiseDepenseMateriel = new Map<string, { total: number; ops: OperationDetail[] }>()
  for (const c of consommations || []) {
    const nom = nomMaterielParId.get(c.materiel_id)
    if (!nom) continue
    const cle = cleMateriel(nom, c.type_consommation)
    const mt = Number(c.montant_total) || 0
    const entry = realiseDepenseMateriel.get(cle) || { total: 0, ops: [] }
    entry.total += mt
    entry.ops.push({
      id: `conso-${c.id}`,
      journal: `Consommations Matériel (${nom})`,
      date: c.date_consommation || '',
      intitule: `${c.type_consommation || 'Consommation'}${c.fournisseur ? ` — ${c.fournisseur}` : ''}${c.reference_piece ? ` (Réf: ${c.reference_piece})` : ''}`,
      montant: mt,
    })
    realiseDepenseMateriel.set(cle, entry)
  }

  function buildLigne(imp: { id: string; libelle: string; compte: string; categorie: string; nature: string }): Ligne | null {
    const prevu = previsionParImputation.get(imp.id) || 0
    let realise = 0
    let operations: OperationDetail[] = []

    if (imp.categorie === 'materiel') {
      const cle = cleMateriel(imp.libelle, imp.compte)
      const entry = imp.nature === 'recette' ? realiseRecetteMateriel.get(cle) : realiseDepenseMateriel.get(cle)
      realise = entry?.total || 0
      operations = entry?.ops || []
    } else {
      const entry = txOpsParImputation.get(imp.id)
      const netSortie = entry?.netSortie || 0
      realise = imp.nature === 'recette' ? -netSortie : netSortie
      operations = (entry?.ops || []).map(({ tx, signedSortie }) => {
        const compteObj = Array.isArray(tx.comptes) ? tx.comptes[0] : tx.comptes
        const isOd = tx.type_piece === 'od' || String(tx.motif || '').toLowerCase().includes('[od]')
        const journal = isOd ? 'Journal OD' : (compteObj?.nom || 'Trésorerie')
        const montantLigne = imp.nature === 'recette' ? -signedSortie : signedSortie
        return {
          id: `tx-${tx.id}`,
          journal,
          date: tx.date_transaction || '',
          intitule: cleanMotif(tx.motif),
          montant: montantLigne,
        }
      })
    }

    if (prevu === 0 && realise === 0) return null

    const ecart = imp.nature === 'recette' ? realise - prevu : prevu - realise

    return {
      imputation_id: imp.id,
      libelle: imp.libelle,
      compte: imp.compte,
      categorie: imp.categorie,
      nature: imp.nature,
      prevu,
      realise,
      ecart,
      taux: prevu > 0 ? (realise / prevu) * 100 : null,
      operations,
    }
  }

  // Regroupement de tout le matériel par poste budgétaire (compte)
  function regroupMaterielLignes(lignes: Ligne[]): Ligne[] {
    const map = new Map<string, Ligne>()
    for (const l of lignes) {
      const posteKey = `${l.nature}::${(l.compte || l.libelle || 'Autre').trim().toLowerCase()}`
      const existing = map.get(posteKey)
      if (!existing) {
        map.set(posteKey, {
          ...l,
          imputation_id: `mat-group-${posteKey}`,
          libelle: 'Budget Matériel (Tous matériels)',
          compte: l.compte || l.libelle,
          operations: [...l.operations],
        })
      } else {
        existing.prevu += l.prevu
        existing.realise += l.realise
        existing.ecart = existing.nature === 'recette'
          ? existing.realise - existing.prevu
          : existing.prevu - existing.realise
        existing.taux = existing.prevu > 0 ? (existing.realise / existing.prevu) * 100 : null
        existing.operations.push(...l.operations)
      }
    }
    return Array.from(map.values()).map((l) => ({
      ...l,
      operations: l.operations.sort((a, b) => b.date.localeCompare(a.date)),
    }))
  }

  function buildCategorie(categorie: 'exploitation' | 'materiel') {
    const selectedMatNom = hasMatFilter ? (materiels || []).find((m: any) => m.id === materielId)?.nom?.trim().toLowerCase() : ''
    const rawLignes = (imputations || [])
      .filter((imp) => {
        if (imp.categorie !== categorie) return false
        if (categorie === 'materiel' && hasMatFilter && selectedMatNom) {
          return String(imp.libelle || '').trim().toLowerCase() === selectedMatNom
        }
        return true
      })
      .map(buildLigne)
      .filter((l): l is Ligne => l !== null)

    const lignesCategorie = categorie === 'materiel' ? regroupMaterielLignes(rawLignes) : rawLignes

    const recetteLignes = lignesCategorie.filter((l) => l.nature === 'recette')
    const depenseLignes = lignesCategorie.filter((l) => l.nature === 'depense')

    const recettes: Groupe = { lignes: recetteLignes, totals: buildTotals(recetteLignes) }
    const depenses: Groupe = { lignes: depenseLignes, totals: buildTotals(depenseLignes) }
    const solde = buildSolde(recettes.totals, depenses.totals)

    return { recettes, depenses, solde }
  }

  const exploitation = buildCategorie('exploitation')
  const materiel = buildCategorie('materiel')

  const consolideRecetteLignes = [...exploitation.recettes.lignes, ...materiel.recettes.lignes]
  const consolideDepenseLignes = [...exploitation.depenses.lignes, ...materiel.depenses.lignes]
  const consolideRecettes: Groupe = { lignes: consolideRecetteLignes, totals: buildTotals(consolideRecetteLignes) }
  const consolideDepenses: Groupe = { lignes: consolideDepenseLignes, totals: buildTotals(consolideDepenseLignes) }
  const consolide = {
    recettes: consolideRecettes,
    depenses: consolideDepenses,
    solde: buildSolde(consolideRecettes.totals, consolideDepenses.totals),
  }

  return { exploitation, materiel, consolide }
}
