/**
 * Utilitaire de détection et prévention des doublons de remboursements
 * Règle métier : (même membre + même montant) ET (même campagne OU même date OU même référence pièce) = doublon
 */

export interface DoublonCheckParams {
  gieId: string
  membreId?: string | null
  clientId?: string | null
  montant: number
  datePaiement?: string | null
  referencePiece?: string | null
  factureId?: string | null
  campagneId?: string | null
  excludeRemboursementId?: string | null
}

export interface DoublonResult {
  isDoublon: boolean
  existingId?: string
  reason?: string
}

export async function findDoublonRemboursement(
  supabase: any,
  params: DoublonCheckParams
): Promise<DoublonResult> {
  if ((!params.membreId && !params.clientId) || !params.montant || params.montant <= 0) {
    return { isDoublon: false }
  }

  // Requête des remboursements existants pour ce tiers (membre ou client) avec le montant identique
  let query = supabase
    .from('remboursements')
    .select('id, date_paiement, reference_piece, facture_id, montant_fcfa, created_at, factures(id, campagne_id)')
    .eq('gie_id', params.gieId)
    .eq('montant_fcfa', params.montant)

  if (params.membreId) {
    query = query.eq('membre_id', params.membreId)
  } else if (params.clientId) {
    query = query.eq('client_id', params.clientId)
  }

  if (params.excludeRemboursementId) {
    query = query.neq('id', params.excludeRemboursementId)
  }

  const { data: candidates, error } = await query

  if (error || !candidates || candidates.length === 0) {
    return { isDoublon: false }
  }

  const cleanDate = params.datePaiement ? params.datePaiement.slice(0, 10) : ''
  const cleanRef = params.referencePiece ? params.referencePiece.trim().toLowerCase() : ''

  for (const c of candidates) {
    const cDate = c.date_paiement
      ? c.date_paiement.slice(0, 10)
      : c.created_at
      ? c.created_at.slice(0, 10)
      : ''
    const cRef = c.reference_piece ? c.reference_piece.trim().toLowerCase() : ''
    const cFacture = Array.isArray((c as any).factures) ? (c as any).factures[0] : ((c as any).factures || (c as any).facture)
    const cCampagneId = cFacture?.campagne_id || null

    // 1. Même référence de pièce (si renseignée des deux côtés)
    if (cleanRef && cRef && cleanRef === cRef) {
      return {
        isDoublon: true,
        existingId: c.id,
        reason: `Même référence de pièce (${params.referencePiece}) et même montant (${params.montant.toLocaleString('fr-FR')} FCFA)`,
      }
    }

    // 2. Même date de versement
    if (cleanDate && cDate && cleanDate === cDate) {
      return {
        isDoublon: true,
        existingId: c.id,
        reason: `Même date (${cleanDate}) et même montant (${params.montant.toLocaleString('fr-FR')} FCFA)`,
      }
    }

    // 3. Même facture ciblée
    if (params.factureId && c.facture_id && params.factureId === c.facture_id) {
      return {
        isDoublon: true,
        existingId: c.id,
        reason: `Remboursement identique de ${params.montant.toLocaleString('fr-FR')} FCFA déjà enregistré sur cette facture`,
      }
    }

    // 4. Même campagne de rattachement
    if (params.campagneId && cCampagneId && params.campagneId === cCampagneId) {
      return {
        isDoublon: true,
        existingId: c.id,
        reason: `Remboursement identique de ${params.montant.toLocaleString('fr-FR')} FCFA déjà enregistré sur cette campagne`,
      }
    }
  }

  return { isDoublon: false }
}

export async function findDoublonTransaction(
  supabase: any,
  params: {
    gieId: string
    montant: number
    dateTransaction?: string | null
    referencePiece?: string | null
    tiersNom?: string | null
  }
): Promise<DoublonResult> {
  const cleanRef = params.referencePiece ? params.referencePiece.trim().toLowerCase() : ''
  const cleanDate = params.dateTransaction ? params.dateTransaction.slice(0, 10) : ''
  const cleanTiers = params.tiersNom ? params.tiersNom.trim().toLowerCase() : ''
  if (!params.montant || params.montant <= 0 || !cleanDate || !cleanRef || !cleanTiers) {
    return { isDoublon: false }
  }

  const { data: candidates } = await supabase
    .from('transactions')
    .select('id, montant, date_transaction, motif')
    .eq('gie_id', params.gieId)
    .eq('montant', params.montant)

  for (const t of candidates || []) {
    const tDate = t.date_transaction ? String(t.date_transaction).slice(0, 10) : ''
    if (tDate !== cleanDate) continue
    const m = String(t.motif || '').toLowerCase()
    const refMatch = m.match(/\[ref:([^\]]+)\]/)
    const tiersMatch = m.match(/\[tiers:([^\]]+)\]/)
    const tRef = refMatch ? refMatch[1].trim() : ''
    const tTiers = tiersMatch ? tiersMatch[1].trim() : ''
    if (tRef === cleanRef && (tTiers === cleanTiers || m.includes(cleanTiers))) {
      return {
        isDoublon: true,
        existingId: t.id,
        reason: `Même montant (${params.montant.toLocaleString('fr-FR')} FCFA), même date (${cleanDate}), même référence (${params.referencePiece}) et même tiers (${params.tiersNom})`,
      }
    }
  }
  return { isDoublon: false }
}
