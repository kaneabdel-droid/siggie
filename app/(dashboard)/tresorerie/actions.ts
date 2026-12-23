'use server'

import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'
import { requirePermission } from '@/utils/supabase/permissions'
import { findDoublonRemboursement, findDoublonTransaction } from '@/lib/anti-doublons'
import { getCreditType } from '@/lib/credits-types'

export async function getComptes() {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error("Non authentifié")

  const { data: comptes, error } = await supabase
    .from('comptes')
    .select('*')
    .order('nom')

  if (error) {
    console.error(error)
    return { error: error.message }
  }

  // Pour chaque compte, on calcule le solde actuel (solde initial + entrees - sorties)
  const { data: transactions } = await supabase
    .from('transactions')
    .select('compte_id, type_transaction, montant')

  const comptesAvecSolde = comptes.map(compte => {
    let solde = Number(compte.solde_initial || 0)

    if (transactions) {
      const txs = transactions.filter(t => t.compte_id === compte.id)
      for (const t of txs) {
        if (t.type_transaction === 'entree') solde += Number(t.montant)
        else if (t.type_transaction === 'sortie') solde -= Number(t.montant)
      }
    }
    return {
      ...compte,
      solde_courant: solde,
      date_solde_initial: '01/01/2026',
    }
  })

  return { comptes: comptesAvecSolde }
}

export async function addCompte(nom: string, type_compte: string, solde_initial: number) {
  const denied = await requirePermission('tresorerie', 'create')
  if (denied) return denied as never
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: "Non authentifié" }

  const { data: userData } = await supabase
    .from('utilisateurs')
    .select('gie_id')
    .eq('id', user.id)
    .single()

  if (!userData) return { error: "Utilisateur introuvable" }

  const { error } = await supabase
    .from('comptes')
    .insert({
      gie_id: userData.gie_id,
      nom,
      type_compte,
      solde_initial
    })

  if (error) return { error: error.message }

  revalidatePath('/tresorerie')
  revalidatePath('/tresorerie/journaux')
  return { success: true }
}

function revalidateAllTiersPaths() {
  revalidatePath('/tresorerie')
  revalidatePath('/tresorerie/journaux')
  revalidatePath('/tresorerie/journal-od')
  revalidatePath('/bilans/releve-client')
  revalidatePath('/bilans/releve-fournisseur')
  revalidatePath('/bilans/releve-membre')
  revalidatePath('/bilans/bilan-annuel')
  revalidatePath('/bilans/suivi-budgetaire')
  revalidatePath('/remboursements')
  revalidatePath('/remboursements/stock-nature')
  revalidatePath('/facturation')
  revalidatePath('/credits')
}

export async function addTransaction(data: {
  compte_id: string
  type_transaction: string
  montant: number
  motif: string
  date_transaction?: string
  credit_id?: string
  type_piece?: string
  reference_piece?: string
  imputation_id?: string
  campagne_id?: string
  tiers_type?: string
  tiers_nom?: string
  tiers_id?: string
  compte_destination_id?: string
  materiel_id?: string
  materiel_nom?: string
  is_remboursement?: boolean
  mode_remboursement?: 'total' | 'partiel'
  montant_remboursement?: number
}) {
  const denied = await requirePermission('tresorerie', 'create')
  if (denied) return denied as never
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: "Non authentifié" }

  const { data: userData } = await supabase
    .from('utilisateurs')
    .select('gie_id')
    .eq('id', user.id)
    .single()

  if (!userData) return { error: "Utilisateur introuvable" }
  if (!data.montant || data.montant <= 0) return { error: "Montant invalide" }

  const dateTx = data.date_transaction || new Date().toISOString().slice(0, 10)

  // Cas spécial : Virement entre caisses / comptes (double imputation rigoureusement équilibrée)
  if (data.tiers_type === 'compte_transfert' && data.compte_destination_id) {
    if (data.compte_id === data.compte_destination_id) {
      return { error: "Le compte d'origine et le compte de destination doivent être distincts." }
    }

    const { data: comptesData } = await supabase
      .from('comptes')
      .select('id, nom')
      .in('id', [data.compte_id, data.compte_destination_id])

    const compteOrigine = comptesData?.find((c) => c.id === data.compte_id)
    const compteDest = comptesData?.find((c) => c.id === data.compte_destination_id)

    const nomOrigine = compteOrigine?.nom || 'Compte Origine'
    const nomDest = compteDest?.nom || 'Compte Destination'

    const refTag = data.reference_piece?.trim() ? ` [REF:${data.reference_piece.trim()}]` : ''
    const userComment = data.motif?.trim() ? ` (${data.motif.trim()})` : ''

    if (data.type_transaction === 'entree') {
      // Le compte courant reçoit le virement (entrée), l'autre compte est la source (sortie)
      const motifCurrent = `Virement reçu de ${nomDest}${userComment}${refTag} [TIERS:${nomDest}]`
      const motifOther = `Virement vers ${nomOrigine}${userComment}${refTag} [TIERS:${nomOrigine}]`

      const insertCurrent = await supabase.from('transactions').insert({
        gie_id: userData.gie_id,
        compte_id: data.compte_id,
        type_transaction: 'entree',
        montant: data.montant,
        motif: motifCurrent,
        type_piece: 'virement_interne',
        date_transaction: dateTx,
        campagne_id: data.campagne_id || null,
      })
      if (insertCurrent.error) return { error: insertCurrent.error.message }

      const insertOther = await supabase.from('transactions').insert({
        gie_id: userData.gie_id,
        compte_id: data.compte_destination_id,
        type_transaction: 'sortie',
        montant: data.montant,
        motif: motifOther,
        type_piece: 'virement_interne',
        date_transaction: dateTx,
        campagne_id: data.campagne_id || null,
      })
      if (insertOther.error) return { error: insertOther.error.message }
    } else {
      // Sortie sur le compte courant (décaissement), entrée sur le compte destination
      const motifSortie = `Virement vers ${nomDest}${userComment}${refTag} [TIERS:${nomDest}]`
      const motifEntree = `Virement reçu de ${nomOrigine}${userComment}${refTag} [TIERS:${nomOrigine}]`

      const insertSortie = await supabase.from('transactions').insert({
        gie_id: userData.gie_id,
        compte_id: data.compte_id,
        type_transaction: 'sortie',
        montant: data.montant,
        motif: motifSortie,
        type_piece: 'virement_interne',
        date_transaction: dateTx,
        campagne_id: data.campagne_id || null,
      })
      if (insertSortie.error) return { error: insertSortie.error.message }

      const insertEntree = await supabase.from('transactions').insert({
        gie_id: userData.gie_id,
        compte_id: data.compte_destination_id,
        type_transaction: 'entree',
        montant: data.montant,
        motif: motifEntree,
        type_piece: 'virement_interne',
        date_transaction: dateTx,
        campagne_id: data.campagne_id || null,
      })
      if (insertEntree.error) return { error: insertEntree.error.message }
    }

    revalidatePath('/tresorerie')
    revalidatePath('/tresorerie/journaux')
    return { success: true }
  }

  // Formatage du motif avec tags référence, tiers et matériel pour backward compatibility totale
  let safeMotif = data.motif?.trim() || 'Opération'
  if (data.reference_piece?.trim()) {
    safeMotif = `${safeMotif} [REF:${data.reference_piece.trim()}]`
  }
  if (data.tiers_nom?.trim()) {
    safeMotif = `${safeMotif} [TIERS:${data.tiers_nom.trim()}]`
  }
  if (data.materiel_nom?.trim()) {
    safeMotif = `${safeMotif} [MATERIEL:${data.materiel_nom.trim()}]`
  }

  // Contrôle anti-doublon global (même montant + même date + même référence + même tiers)
  const txDoublon = await findDoublonTransaction(supabase, {
    gieId: userData.gie_id,
    montant: Number(data.montant || 0),
    dateTransaction: dateTx,
    referencePiece: data.reference_piece?.trim() || null,
    tiersNom: data.tiers_nom?.trim() || null,
  })
  if (txDoublon.isDoublon) {
    return {
      error: `Déjà enregistré : risque de doublon (${txDoublon.reason}).`,
    }
  }

  // Traitement automatique du versement membre : Remboursement vs Crédit compte membre
  if (data.type_transaction === 'entree' && data.tiers_type === 'membre') {
    const montantTotal = Number(data.montant || 0)
    if (data.is_remboursement) {
      const numRemb = data.mode_remboursement === 'partiel'
        ? Math.min(Number(data.montant_remboursement || 0), montantTotal)
        : montantTotal
      const reliquatCredit = montantTotal - numRemb

      safeMotif = `${safeMotif} [REMBOURSEMENT:${numRemb}]`
      if (reliquatCredit > 0) {
        safeMotif = `${safeMotif} [CREDIT_MEMBRE:${reliquatCredit}]`
      }

      if (numRemb > 0 && data.tiers_id) {
        // Rechercher la facture impayée du membre rattachée à la campagne ou la plus récente
        let fQuery = supabase
          .from('factures')
          .select('id, montant_total, montant_interet, montant_paye, campagne_id')
          .eq('gie_id', userData.gie_id)
          .eq('membre_id', data.tiers_id)

        if (data.campagne_id) {
          fQuery = fQuery.eq('campagne_id', data.campagne_id)
        }

        const { data: facturesMembre } = await fQuery.order('date_emission', { ascending: false })
        const targetFacture = (facturesMembre || []).find(
          (f) => Number(f.montant_total || 0) + Number(f.montant_interet || 0) - Number(f.montant_paye || 0) > 0
        ) || facturesMembre?.[0]

        // Vérification anti-doublon trésorerie vs remboursements
        const doublon = await findDoublonRemboursement(supabase, {
          gieId: userData.gie_id,
          membreId: data.tiers_id,
          montant: numRemb,
          datePaiement: dateTx,
          referencePiece: data.reference_piece?.trim() || null,
          factureId: targetFacture?.id || null,
          campagneId: data.campagne_id || targetFacture?.campagne_id || null,
        })

        if (doublon.isDoublon) {
          return {
            error: `Déjà enregistré : risque de doublon (${doublon.reason}).`
          }
        }

        // 1. Enregistrer dans la table remboursements avec la date de transaction choisie
        const { error: rembError } = await supabase.from('remboursements').insert({
          gie_id: userData.gie_id,
          membre_id: data.tiers_id,
          facture_id: targetFacture?.id || null,
          type_remboursement: 'espece',
          montant_fcfa: numRemb,
          compte_id: data.compte_id,
          date_paiement: dateTx,
          reference_piece: data.reference_piece?.trim() || null,
        })

        if (rembError) {
          console.error("Erreur enregistrement remboursement automatique:", rembError)
        }

        // 2. Mettre à jour la facture si trouvée
        if (targetFacture) {
          const totalDu = Number(targetFacture.montant_total || 0) + Number(targetFacture.montant_interet || 0)
          const nouveauPaye = Number(targetFacture.montant_paye || 0) + numRemb
          let nouveauStatut = 'impayee'
          if (nouveauPaye > 0) nouveauStatut = 'partiellement_paye'
          if (nouveauPaye >= totalDu) nouveauStatut = 'payee'

          await supabase.from('factures').update({
            montant_paye: nouveauPaye,
            statut: nouveauStatut,
          }).eq('id', targetFacture.id)
        }
      }
    } else {
      // Non coché : tout le versement est au crédit de son compte membre (avance / apport / épargne)
      safeMotif = `${safeMotif} [CREDIT_MEMBRE:${montantTotal}]`
    }
  }

  // Insertion en utilisant exclusivement les colonnes réelles de la table transactions
  const { data: insertedTx, error } = await supabase
    .from('transactions')
    .insert({
      gie_id: userData.gie_id,
      compte_id: data.compte_id,
      type_transaction: data.type_transaction,
      montant: data.montant,
      motif: safeMotif,
      date_transaction: dateTx,
      credit_id: data.credit_id || null,
      type_piece: data.type_piece || null,
      imputation_id: data.imputation_id || null,
      campagne_id: data.campagne_id || null,
    })
    .select('id')
    .single()

  if (error) {
    console.error("Erreur insertion transaction:", error)
    return { error: error.message }
  }

  const txId = insertedTx?.id

  // Synchronisation automatique Paiement Client dans paiements_clients
  if (data.type_transaction === 'entree' && data.tiers_type === 'client' && data.tiers_id && txId) {
    try {
      await supabase.from('paiements_clients').insert({
        gie_id: userData.gie_id,
        client_id: data.tiers_id,
        montant: data.montant,
        date_paiement: dateTx,
        motif: `Règlement Trésorerie [MODE:espece] [TX_ID:${txId}] [COMPTE:${data.compte_id}] ${data.motif || ''}`.trim(),
      })
    } catch (pcErr) {
      console.error("Erreur synchro paiements_clients:", pcErr)
    }
  }

  revalidateAllTiersPaths()
  return { success: true }
}

export async function updateTransaction(
  id: string,
  data: {
    compte_id?: string
    type_transaction: string
    montant: number
    motif: string
    type_piece?: string
    imputation_id?: string
    campagne_id?: string
    date_transaction?: string
    reference_piece?: string
    tiers_type?: string
    tiers_nom?: string
    tiers_id?: string
    compte_destination_id?: string
    materiel_id?: string
    materiel_nom?: string
    is_remboursement?: boolean
    mode_remboursement?: 'total' | 'partiel'
    montant_remboursement?: number
  }
) {
  const denied = await requirePermission('tresorerie', 'update')
  if (denied) return denied as never
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: "Non authentifié" }

  const { data: userData } = await supabase
    .from('utilisateurs')
    .select('gie_id')
    .eq('id', user.id)
    .single()

  if (!userData) return { error: "Utilisateur introuvable" }

  // 1. Récupérer l'ancienne transaction pour conserver les métadonnées existantes si non spécifiées
  const { data: existingTx } = await supabase
    .from('transactions')
    .select('*')
    .eq('id', id)
    .single()

  // 2. Nettoyer le motif de tous les tags pour reconstruire proprement
  let safeMotif = (data.motif || '')
    .replace(/\[REF:.*?\]/g, '')
    .replace(/\[TIERS:.*?\]/g, '')
    .replace(/\[MATERIEL:.*?\]/g, '')
    .replace(/\[REMBOURSEMENT:.*?\]/g, '')
    .replace(/\[CREDIT_MEMBRE:.*?\]/g, '')
    .trim()

  if (!safeMotif) safeMotif = 'Opération'

  // Référence
  const ref = data.reference_piece?.trim()
  if (ref) {
    safeMotif = `${safeMotif} [REF:${ref}]`
  }

  // Tiers (priorité au tiers passé, sinon ancien tag tiers dans existingTx.motif)
  let finalTiersNom = data.tiers_nom?.trim()
  if (!finalTiersNom && existingTx?.motif) {
    const matchOldTiers = String(existingTx.motif).match(/\[TIERS:(.*?)\]/)
    if (matchOldTiers) finalTiersNom = matchOldTiers[1].trim()
  }
  if (finalTiersNom) {
    safeMotif = `${safeMotif} [TIERS:${finalTiersNom}]`
  }

  // Matériel
  let finalMatNom = data.materiel_nom?.trim()
  if (!finalMatNom && existingTx?.motif) {
    const matchOldMat = String(existingTx.motif).match(/\[MATERIEL:(.*?)\]/)
    if (matchOldMat) finalMatNom = matchOldMat[1].trim()
  }
  if (finalMatNom) {
    safeMotif = `${safeMotif} [MATERIEL:${finalMatNom}]`
  }

  // Gestion versement / remboursement membre
  const dateTx = data.date_transaction || existingTx?.date_transaction || new Date().toISOString().slice(0, 10)
  const montantTotal = Number(data.montant || 0)

  if (data.type_transaction === 'entree' && data.tiers_type === 'membre') {
    if (data.is_remboursement) {
      const numRemb = data.mode_remboursement === 'partiel'
        ? Math.min(Number(data.montant_remboursement || 0), montantTotal)
        : montantTotal
      const reliquatCredit = montantTotal - numRemb

      safeMotif = `${safeMotif} [REMBOURSEMENT:${numRemb}]`
      if (reliquatCredit > 0) {
        safeMotif = `${safeMotif} [CREDIT_MEMBRE:${reliquatCredit}]`
      }

      if (numRemb > 0 && data.tiers_id) {
        // Mettre à jour ou insérer dans remboursements
        const { data: existingRembs } = await supabase
          .from('remboursements')
          .select('id, facture_id, montant_fcfa')
          .eq('gie_id', userData.gie_id)
          .eq('membre_id', data.tiers_id)
          .order('created_at', { ascending: false })
          .limit(1)

        if (existingRembs && existingRembs.length > 0) {
          const rItem = existingRembs[0]
          const diff = numRemb - Number(rItem.montant_fcfa || 0)
          await supabase.from('remboursements').update({
            montant_fcfa: numRemb,
            date_paiement: dateTx,
            reference_piece: ref || null,
          }).eq('id', rItem.id)

          if (rItem.facture_id && diff !== 0) {
            const { data: fac } = await supabase
              .from('factures')
              .select('id, montant_total, montant_interet, montant_paye')
              .eq('id', rItem.facture_id)
              .single()

            if (fac) {
              const totalDu = Number(fac.montant_total || 0) + Number(fac.montant_interet || 0)
              const newPaye = Math.max(0, Number(fac.montant_paye || 0) + diff)
              let newStatut = 'impayee'
              if (newPaye > 0) newStatut = 'partiellement_paye'
              if (newPaye >= totalDu) newStatut = 'payee'
              await supabase.from('factures').update({
                montant_paye: newPaye,
                statut: newStatut,
              }).eq('id', fac.id)
            }
          }
        }
      }
    } else {
      safeMotif = `${safeMotif} [CREDIT_MEMBRE:${montantTotal}]`
    }
  }

  const updatePayload: any = {
    type_transaction: data.type_transaction,
    montant: data.montant,
    motif: safeMotif,
    type_piece: data.type_piece || null,
    imputation_id: data.imputation_id || null,
    campagne_id: data.campagne_id || null,
    date_transaction: dateTx,
  }

  if (data.compte_id) {
    updatePayload.compte_id = data.compte_id
  }

  const { error } = await supabase
    .from('transactions')
    .update(updatePayload)
    .eq('id', id)

  if (error) return { error: error.message }

  // Synchronisation automatique de mise à jour avec paiements_clients
  try {
    const { data: linkedPC } = await supabase
      .from('paiements_clients')
      .select('id, motif')
      .ilike('motif', `%[TX_ID:${id}]%`)
      .limit(1)
      .maybeSingle()

    if (linkedPC) {
      const cleanMotifBase = String(linkedPC.motif || '').replace(/\[TX_ID:.*?\]/g, '').trim()
      await supabase
        .from('paiements_clients')
        .update({
          montant: data.montant,
          date_paiement: dateTx,
          motif: `${cleanMotifBase} [TX_ID:${id}]`,
        })
        .eq('id', linkedPC.id)
    } else if (data.type_transaction === 'entree' && data.tiers_type === 'client' && data.tiers_id) {
      await supabase.from('paiements_clients').insert({
        gie_id: userData.gie_id,
        client_id: data.tiers_id,
        montant: data.montant,
        date_paiement: dateTx,
        motif: `Règlement Trésorerie [MODE:espece] [TX_ID:${id}] [COMPTE:${data.compte_id || ''}] ${data.motif || ''}`.trim(),
      })
    }
  } catch (errPC) {
    console.error("Erreur synchro update paiements_clients:", errPC)
  }

  revalidateAllTiersPaths()
  return { success: true }
}

export async function deleteTransaction(id: string) {
  const denied = await requirePermission('tresorerie', 'delete')
  if (denied) return denied as never
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: "Non authentifié" }

  const { data: userData } = await supabase
    .from('utilisateurs')
    .select('gie_id')
    .eq('id', user.id)
    .single()

  if (!userData) return { error: "Utilisateur introuvable" }

  // 1. Récupérer la transaction pour identifier les écritures liées
  const { data: tx } = await supabase
    .from('transactions')
    .select('*')
    .eq('id', id)
    .single()

  // 2. Synchronisation suppression : supprimer le paiement client lié si existant
  try {
    await supabase
      .from('paiements_clients')
      .delete()
      .ilike('motif', `%[TX_ID:${id}]%`)
  } catch (_) { }

  // 3. Synchronisation suppression : régulariser et supprimer le remboursement membre lié si existant
  if (tx && String(tx.motif || '').includes('[REMBOURSEMENT:')) {
    try {
      const rMatch = String(tx.motif).match(/\[REMBOURSEMENT:(\d+(?:\.\d+)?)\]/)
      const rembMontant = rMatch ? Number(rMatch[1]) : Number(tx.montant)

      const { data: rembs } = await supabase
        .from('remboursements')
        .select('id, facture_id, montant_fcfa')
        .eq('gie_id', userData.gie_id)
        .eq('montant_fcfa', rembMontant)
        .order('created_at', { ascending: false })
        .limit(1)

      if (rembs && rembs.length > 0) {
        const targetRemb = rembs[0]
        if (targetRemb.facture_id) {
          const { data: fac } = await supabase
            .from('factures')
            .select('id, montant_total, montant_interet, montant_paye')
            .eq('id', targetRemb.facture_id)
            .single()

          if (fac) {
            const totalDu = Number(fac.montant_total || 0) + Number(fac.montant_interet || 0)
            const newPaye = Math.max(0, Number(fac.montant_paye || 0) - Number(targetRemb.montant_fcfa || 0))
            let newStatut = 'impayee'
            if (newPaye > 0) newStatut = 'partiellement_paye'
            if (newPaye >= totalDu) newStatut = 'payee'

            await supabase.from('factures').update({
              montant_paye: newPaye,
              statut: newStatut,
            }).eq('id', fac.id)
          }
        }
        await supabase.from('remboursements').delete().eq('id', targetRemb.id)
      }
    } catch (rErr) {
      console.error("Erreur suppression remboursement lié:", rErr)
    }
  }

  // 4. Supprimer la transaction elle-même
  const { error } = await supabase
    .from('transactions')
    .delete()
    .eq('id', id)

  if (error) return { error: error.message }

  revalidateAllTiersPaths()
  return { success: true }
}

export async function getJournal(compteId: string) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: "Non authentifié" }

  const { data: userData } = await supabase
    .from('utilisateurs')
    .select('gie_id')
    .eq('id', user.id)
    .single()

  if (!userData) return { error: "Utilisateur introuvable" }

  let targetComptes: { id: string; nom: string; type_compte: string; solde_initial: number }[] = []
  let compteNom = 'Tous les comptes'
  let compteType = 'consolidé'
  let soldeInitialCumule = 0

  if (compteId === 'all') {
    const { data: allComptes } = await supabase
      .from('comptes')
      .select('id, nom, type_compte, solde_initial')
      .eq('gie_id', userData.gie_id)
      .order('nom', { ascending: true })

    targetComptes = (allComptes || []).map((c: any) => ({
      ...c,
      solde_initial: Number(c.solde_initial || 0),
    }))
    soldeInitialCumule = targetComptes.reduce((acc, c) => acc + c.solde_initial, 0)
  } else {
    const { data: compte } = await supabase
      .from('comptes')
      .select('id, solde_initial, nom, type_compte')
      .eq('id', compteId)
      .single()

    if (!compte) return { error: "Compte introuvable" }
    targetComptes = [{
      id: compte.id,
      nom: compte.nom,
      type_compte: compte.type_compte,
      solde_initial: Number(compte.solde_initial || 0),
    }]
    compteNom = compte.nom
    compteType = compte.type_compte
    soldeInitialCumule = Number(compte.solde_initial || 0)
  }

  const comptesMap = new Map<string, string>()
  for (const c of targetComptes) {
    comptesMap.set(c.id, c.nom)
  }

  const dateSoldeInitial = '01/01/2026'

  let txQuery = supabase
    .from('transactions')
    .select('*')
    .eq('gie_id', userData.gie_id)

  if (compteId !== 'all') {
    txQuery = txQuery.eq('compte_id', compteId)
  } else {
    txQuery = txQuery.not('compte_id', 'is', null)
  }

  const { data: transactions, error } = await txQuery

  if (error) return { error: error.message }

  // Tri chronologique rigoureux prenant en compte la date modifiable de l'opération
  const sortedTxs = (transactions || []).slice().sort((a, b) => {
    const da = a.date_transaction || (a.created_at ? a.created_at.slice(0, 10) : '')
    const db = b.date_transaction || (b.created_at ? b.created_at.slice(0, 10) : '')
    if (da !== db) return da.localeCompare(db)
    return (a.created_at || '').localeCompare(b.created_at || '')
  })

  let soldeCourant = soldeInitialCumule

  // Map to calculate equipment breakdown
  const matMap = new Map<string, { nom: string; entrees: number; sorties: number }>()

  const journal = sortedTxs.map(tx => {
    let entree = null
    let sortie = null
    const montant = Number(tx.montant || 0)

    if (tx.type_transaction === 'entree') {
      entree = montant
      soldeCourant += entree
    } else {
      sortie = montant
      soldeCourant -= sortie
    }

    const motifStr = String(tx.motif || '')

    // Extract reference from column or motif
    let referencePiece: string | null = (tx as any).reference_piece || null
    const matchRef = motifStr.match(/\[REF:(.*?)\]/)
    if (matchRef) {
      referencePiece = matchRef[1].trim()
    }

    // Extract tiers from column or motif
    let tiersNom = tx.tiers_nom || null
    if (!tiersNom) {
      const matchTiers = motifStr.match(/\[TIERS:(.*?)\]/)
      if (matchTiers) tiersNom = matchTiers[1].trim()
    }

    // Extract materiel from column or motif
    let materielNom: string | null = null
    const matchMat = motifStr.match(/\[MATERIEL:(.*?)\]/)
    if (matchMat) {
      materielNom = matchMat[1].trim()
      const existing = matMap.get(materielNom) || { nom: materielNom, entrees: 0, sorties: 0 }
      if (tx.type_transaction === 'entree') existing.entrees += montant
      else existing.sorties += montant
      matMap.set(materielNom, existing)
    }

    const cleanMotif = motifStr
      .replace(/\[TIERS:.*?\]/g, '')
      .replace(/\[MATERIEL:.*?\]/g, '')
      .replace(/\[REF:.*?\]/g, '')
      .replace(/\[REMBOURSEMENT:.*?\]/g, '')
      .replace(/\[CREDIT_MEMBRE:.*?\]/g, '')
      .trim()

    const compteTransactionNom = tx.compte_id ? (comptesMap.get(tx.compte_id) || 'Compte') : null

    return {
      ...tx,
      date_effective: tx.date_transaction || (tx.created_at ? tx.created_at.slice(0, 10) : new Date().toISOString().slice(0, 10)),
      motif_affiche: cleanMotif,
      tiers_affiche: tiersNom || '-',
      tiers_nom: tiersNom,
      materiel_nom: materielNom,
      reference_piece: referencePiece,
      compte_nom: compteTransactionNom,
      entree,
      sortie,
      solde: soldeCourant
    }
  })

  const repartitionMateriel = Array.from(matMap.values()).map(m => ({
    ...m,
    net: m.entrees - m.sorties
  }))

  return {
    journal: journal.reverse(),
    soldeInitial: soldeInitialCumule,
    dateSoldeInitial,
    compteNom,
    compteType,
    repartitionMateriel,
  }
}

export async function getRapprochement(campagneId: string, creditId?: string) {
  const supabase = await createClient()

  // 1. Récupérer les crédits liés à la campagne
  let query = supabase.from('credits').select('*').eq('campagne_id', campagneId)
  if (creditId) {
    query = query.eq('id', creditId)
  }
  const { data: credits, error: creditErr } = await query

  if (creditErr) return { error: creditErr.message }

  // Filtrer EXCLUSIVEMENT les crédits de campagne (trésorerie / court terme)
  // et exclure formellement les crédits d'équipement (matériel / moyen terme)
  const creditsCampagne = (credits || []).filter((c) => getCreditType(c) === 'campagne')

  if (creditsCampagne.length === 0) {
    const hasEquipement = (credits || []).some((c) => getCreditType(c) === 'equipement')
    if (hasEquipement) {
      return {
        error: "Cette campagne ne dispose pas de crédit de campagne (court terme). Le crédit rattaché est un crédit d'équipement (investissement matériel), suivi dans le module Matériel.",
      }
    }
    return { error: "Aucun crédit de campagne trouvé pour cette campagne." }
  }

  // Sélectionner le crédit de campagne demandé ou le crédit valide / premier par défaut
  const credit = (creditId ? creditsCampagne.find((c) => c.id === creditId) : undefined)
    || creditsCampagne.find((c) => c.statut === 'valide')
    || creditsCampagne[0]

  // 2. Récupérer les transactions liées à ce crédit
  const { data: transactions } = await supabase
    .from('transactions')
    .select('*, comptes(nom)')
    .eq('credit_id', credit.id)

  const montantAccorde = Number(credit.montant_accorde || 0)

  let totalPaiementsFournisseurs = 0
  let totalRetraits = 0

  const paiementsFournisseurs = []
  const retraits = []

  if (transactions) {
    for (const t of transactions) {
      if (t.type_piece === 'facture_fournisseur') {
        totalPaiementsFournisseurs += Number(t.montant)
        paiementsFournisseurs.push(t)
      } else if (t.type_piece === 'retrait_espece') {
        totalRetraits += Number(t.montant)
        retraits.push(t)
      }
    }
  }

  const soldeCredit = montantAccorde - (totalPaiementsFournisseurs + totalRetraits)

  return {
    credit,
    creditsCampagne: creditsCampagne.map((c) => ({
      id: c.id,
      banque_nom: c.banque_nom,
      montant_accorde: Number(c.montant_accorde || 0),
      but_credit: c.but_credit,
      statut: c.statut,
    })),
    paiementsFournisseurs,
    retraits,
    bilan: {
      montantAccorde,
      totalPaiementsFournisseurs,
      totalRetraits,
      soldeCredit
    }
  }
}

