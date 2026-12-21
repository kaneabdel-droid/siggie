'use server'

import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'
import { requirePermission } from '@/utils/supabase/permissions'

function extractSoldeInitial(nom?: string | null): number {
  if (!nom) return 0
  const m = String(nom).match(/\[SOLDE_INIT:(\d+(?:\.\d+)?)\]/)
  return m ? Number(m[1]) : 0
}

function cleanTiersNom(nom?: string | null): string {
  if (!nom) return ''
  return nom.replace(/\[SOLDE_INIT:.*?\]/g, '').replace(/^\[FOURNISSEUR\]\s*/i, '').trim()
}

export interface FournisseurSummary {
  id: string
  nom: string
  telephone: string | null
  adresse?: string | null
  code_fournisseur: string
  total_dette: number
  total_regle: number
  solde_actuel: number
}

export interface MouvementFournisseur {
  id: string
  date: string
  type: 'dette' | 'reglement'
  nature: 'achat_intrant' | 'consommation_materiel' | 'acquisition_materiel' | 'reglement_tresorerie' | 'od_charge' | 'od_reglement' | 'autre'
  designation: string
  quantite: number | null
  unite?: string | null
  prix_unitaire: number | null
  montant: number
  debit: number // Dette (+)
  credit: number // Règlement (-)
  solde: number // Solde progressif restant dû
  piece_ref?: string | null
  compte_nom?: string | null
  raw?: any
}

export async function getFournisseurs(): Promise<{ fournisseurs?: FournisseurSummary[]; error?: string }> {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: "Non authentifié" }

  const { data: userData } = await supabase
    .from('utilisateurs')
    .select('gie_id')
    .eq('id', user.id)
    .single()

  if (!userData) return { error: "Utilisateur introuvable" }

  // 1. Essayer de charger la table fournisseurs_externes si elle existe
  let tableFournisseurs: any[] = []
  try {
    const tableRes = await supabase
      .from('fournisseurs_externes')
      .select('id, nom, telephone, adresse, code_fournisseur, solde_initial')
      .eq('gie_id', userData.gie_id)
      .order('nom', { ascending: true })

    if (!tableRes.error && tableRes.data) {
      tableFournisseurs = tableRes.data
    }
  } catch (_) { }

  // 1b. Charger les fournisseurs enregistrés de façon pérenne dans clients_externes (tagués [FOURNISSEUR])
  try {
    const clientsRes = await supabase
      .from('clients_externes')
      .select('id, nom, telephone')
      .eq('gie_id', userData.gie_id)
      .ilike('nom', '[FOURNISSEUR]%')
      .order('nom', { ascending: true })

    if (clientsRes.data) {
      for (const cf of clientsRes.data) {
        const cleanNom = cf.nom.replace(/^\[FOURNISSEUR\]\s*/i, '').trim()
        let tel = cf.telephone
        let adr = null
        if (tel && tel.includes('|')) {
          const parts = tel.split('|').map((s: string) => s.trim())
          tel = parts[0] || null
          adr = parts[1] || null
        }
        tableFournisseurs.push({
          id: cf.id,
          nom: cleanTiersNom(cf.nom),
          telephone: tel,
          adresse: adr,
          code_fournisseur: null,
          solde_initial: Number((cf as any).solde_initial || 0) || extractSoldeInitial(cf.nom),
        })
      }
    }
  } catch (_) { }

  // 2. Découvrir dynamiquement tous les fournisseurs mentionnés dans les achats, consommations et règlements
  const [achatsRes, consommationsRes, materielsRes, transactionsRes, journalOdRes] = await Promise.all([
    supabase
      .from('achats_intrants')
      .select('fournisseur, montant_total')
      .eq('gie_id', userData.gie_id),
    supabase
      .from('materiel_consommations')
      .select('fournisseur, montant_total')
      .eq('gie_id', userData.gie_id),
    supabase
      .from('materiels')
      .select('fournisseur, valeur_acquisition')
      .eq('gie_id', userData.gie_id),
    supabase
      .from('transactions')
      .select('id, motif, montant, type_transaction, type_piece, date_transaction')
      .eq('gie_id', userData.gie_id),
    supabase
      .from('journal_od')
      .select('id, tiers, montant, type_operation, date_operation, libelle, compte_id')
      .eq('gie_id', userData.gie_id),
  ])

  // Déduplication insensible à la casse
  const fournisseursMap = new Map<string, {
    id: string
    nom: string
    telephone: string | null
    adresse: string | null
    code_fournisseur: string
    total_dette: number
    total_regle: number
  }>()

  // Initialiser avec les fournisseurs enregistrés
  tableFournisseurs.forEach((f, idx) => {
    const key = f.nom.trim().toLowerCase()
    fournisseursMap.set(key, {
      id: f.id,
      nom: f.nom.trim(),
      telephone: f.telephone || null,
      adresse: f.adresse || null,
      code_fournisseur: f.code_fournisseur || `FRN-${String(idx + 1).padStart(3, '0')}`,
      total_dette: Number(f.solde_initial || 0),
      total_regle: 0,
    })
  })

  // Agréger les achats d'intrants (dettes)
  for (const a of achatsRes.data || []) {
    const nom = String(a.fournisseur || '').trim()
    if (!nom || nom === '-') continue
    const key = nom.toLowerCase()
    if (!fournisseursMap.has(key)) {
      fournisseursMap.set(key, {
        id: `fournisseur-${encodeURIComponent(key)}`,
        nom,
        telephone: null,
        adresse: null,
        code_fournisseur: `FRN-${String(fournisseursMap.size + 1).padStart(3, '0')}`,
        total_dette: 0,
        total_regle: 0,
      })
    }
    const item = fournisseursMap.get(key)!
    item.total_dette += Number(a.montant_total || 0)
  }

  // Agréger les consommations matériel (dettes)
  for (const c of consommationsRes.data || []) {
    const nom = String(c.fournisseur || '').trim()
    if (!nom || nom === '-') continue
    const key = nom.toLowerCase()
    if (!fournisseursMap.has(key)) {
      fournisseursMap.set(key, {
        id: `fournisseur-${encodeURIComponent(key)}`,
        nom,
        telephone: null,
        adresse: null,
        code_fournisseur: `FRN-${String(fournisseursMap.size + 1).padStart(3, '0')}`,
        total_dette: 0,
        total_regle: 0,
      })
    }
    const item = fournisseursMap.get(key)!
    item.total_dette += Number(c.montant_total || 0)
  }

  // Agréger les acquisitions de matériel (dettes)
  for (const m of materielsRes.data || []) {
    const nom = String(m.fournisseur || '').trim()
    if (!nom || nom === '-') continue
    const key = nom.toLowerCase()
    if (!fournisseursMap.has(key)) {
      fournisseursMap.set(key, {
        id: `fournisseur-${encodeURIComponent(key)}`,
        nom,
        telephone: null,
        adresse: null,
        code_fournisseur: `FRN-${String(fournisseursMap.size + 1).padStart(3, '0')}`,
        total_dette: 0,
        total_regle: 0,
      })
    }
    const item = fournisseursMap.get(key)!
    item.total_dette += Number(m.valeur_acquisition || 0)
  }

  // Agréger les règlements et charges de trésorerie / OD
  for (const tx of transactionsRes.data || []) {
    const motifStr = String(tx.motif || '')
    const motifLower = motifStr.toLowerCase()
    const isOD = tx.type_piece === 'od' || motifLower.includes('[od]')

    // Vérifier si un des fournisseurs est mentionné dans le motif ou le tag [TIERS:nom]
    for (const [key, item] of fournisseursMap.entries()) {
      const matchTiers = motifLower.includes(`[tiers:${key}]`) || motifLower.includes(`tiers:${key}`)
      const matchName = motifLower.includes(key)
      const isFournisseurPiece = tx.type_piece === 'facture_fournisseur' || tx.type_piece === 'reglement_fournisseur'

      if (matchTiers || (matchName && (isFournisseurPiece || motifLower.includes('fournisseur') || motifLower.includes('achat') || motifLower.includes('règlement') || motifLower.includes('paiement')))) {
        if (isOD) {
          // IMPORTANT: Une charge au Journal OD (facture fournisseur, charge diverse) avec ce fournisseur en tiers
          // est une DETTE (augmentation de ce qui est dû), JAMAIS un règlement de trésorerie !
          if (motifLower.includes('[type_op:charge]') || tx.type_transaction === 'sortie') {
            item.total_dette += Number(tx.montant || 0)
          } else if (motifLower.includes('[type_op:produit]') || tx.type_transaction === 'entree') {
            // Avoir fournisseur / produit divers
            item.total_regle += Number(tx.montant || 0)
          }
        } else {
          // Transaction normale de trésorerie (Caisse / Banque) : sortie = paiement / règlement
          if (tx.type_transaction === 'sortie') {
            item.total_regle += Number(tx.montant || 0)
          }
        }
        break
      }
    }
  }

  // Agréger les écritures directes du journal_od (notamment en mode local sans compte de trésorerie)
  const txOdList = (transactionsRes.data || []).filter((tx: any) => {
    const mLow = String(tx.motif || '').toLowerCase()
    return tx.type_piece === 'od' || mLow.includes('[od]')
  })
  for (const od of (!journalOdRes.error && journalOdRes.data ? journalOdRes.data : [])) {
    const tiersLower = String(od.tiers || '').trim().toLowerCase()
    if (!tiersLower) continue
    if (od.compte_id) {
      const alreadyInTx = txOdList.some((tx: any) =>
        Number(tx.montant || 0) === Number(od.montant || 0) &&
        String(tx.date_transaction || '').slice(0, 10) === String(od.date_operation || '').slice(0, 10) &&
        String(tx.motif || '').toLowerCase().includes(`[tiers:${tiersLower}]`)
      )
      if (alreadyInTx) continue
    }
    for (const [key, item] of fournisseursMap.entries()) {
      if (tiersLower === key || tiersLower.includes(key) || key.includes(tiersLower)) {
        if (od.type_operation === 'produit') {
          item.total_regle += Number(od.montant || 0)
        } else {
          item.total_dette += Number(od.montant || 0)
        }
        break
      }
    }
  }

  const fournisseurs: FournisseurSummary[] = Array.from(fournisseursMap.values()).map((f) => ({
    ...f,
    solde_actuel: f.total_dette - f.total_regle,
  }))

  fournisseurs.sort((a, b) => a.nom.localeCompare(b.nom))

  return { fournisseurs }
}

export async function addFournisseur(nom: string, telephone?: string, adresse?: string, solde_initial?: number) {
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
  if (!nom.trim()) return { error: "Le nom du fournisseur est obligatoire." }

  const cleanNom = nom.trim()
  const telStr = telephone?.trim() || ''
  const adrStr = adresse?.trim() || ''
  const combinedTel = telStr && adrStr ? `${telStr} | ${adrStr}` : (telStr || adrStr || null)
  const sInit = Number(solde_initial || 0)

  // 1. Tenter d'abord dans la table fournisseurs_externes si elle existe
  try {
    const { data: insertedExt } = await supabase
      .from('fournisseurs_externes')
      .insert({
        gie_id: userData.gie_id,
        nom: cleanNom,
        telephone: telStr || null,
        adresse: adrStr || null,
        solde_initial: sInit,
      })
      .select('id, nom, telephone, adresse, code_fournisseur, solde_initial')
      .maybeSingle()

    if (insertedExt?.id) {
      revalidatePath('/bilans/releve-fournisseur')
      return {
        success: true,
        fournisseur: {
          ...insertedExt,
          total_dette: sInit > 0 ? sInit : 0,
          total_regle: sInit < 0 ? Math.abs(sInit) : 0,
          solde_actuel: sInit,
        }
      }
    }
  } catch (_) { }

  // 2. Persistance garantie et pérenne dans clients_externes (avec tag [FOURNISSEUR])
  let insertedClient: any = null
  try {
    const { data: c1 } = await supabase
      .from('clients_externes')
      .insert({
        gie_id: userData.gie_id,
        nom: `[FOURNISSEUR] ${cleanNom}`,
        telephone: combinedTel,
        solde_initial: sInit,
      })
      .select('id, nom, telephone, solde_initial')
      .single()
    insertedClient = c1
  } catch (_) {
    const { data: c2, error: c2Err } = await supabase
      .from('clients_externes')
      .insert({
        gie_id: userData.gie_id,
        nom: `[FOURNISSEUR] ${cleanNom}`,
        telephone: combinedTel,
      })
      .select('id, nom, telephone')
      .single()
    if (c2Err) return { error: c2Err.message }
    insertedClient = c2
  }

  const generatedCode = `FRN-${insertedClient.id.slice(0, 4).toUpperCase()}`
  const fournisseur = {
    id: insertedClient.id,
    nom: cleanNom,
    telephone: telStr || null,
    adresse: adrStr || null,
    code_fournisseur: generatedCode,
    total_dette: sInit > 0 ? sInit : 0,
    total_regle: sInit < 0 ? Math.abs(sInit) : 0,
    solde_actuel: sInit,
  }

  revalidatePath('/bilans/releve-fournisseur')
  return { success: true, fournisseur }
}

export async function getReleveFournisseur(fournisseurNomOrId: string) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: "Non authentifié" }

  const { data: userData } = await supabase
    .from('utilisateurs')
    .select('gie_id')
    .eq('id', user.id)
    .single()

  if (!userData) return { error: "Utilisateur introuvable" }

  // Résoudre le nom propre du fournisseur
  let targetNom = fournisseurNomOrId.trim()
  let telephone: string | null = null
  let adresse: string | null = null
  let codeFournisseur = 'FRN-001'
  let resolvedId = fournisseurNomOrId

  let soldeInitial = 0
  // 1. Vérifier si c'est dans fournisseurs_externes
  try {
    const { data: fExt } = await supabase
      .from('fournisseurs_externes')
      .select('id, nom, telephone, adresse, code_fournisseur, solde_initial')
      .or(`id.eq.${fournisseurNomOrId},nom.ilike.${fournisseurNomOrId}`)
      .maybeSingle()

    if (fExt) {
      targetNom = fExt.nom
      telephone = fExt.telephone || null
      adresse = fExt.adresse || null
      codeFournisseur = fExt.code_fournisseur || 'FRN-001'
      resolvedId = fExt.id
      soldeInitial = Number(fExt.solde_initial || 0)
    }
  } catch (_) { }

  // 2. Si non trouvé dans fExt, chercher dans clients_externes (fournisseurs créés)
  if (targetNom === fournisseurNomOrId.trim()) {
    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(fournisseurNomOrId)
    let cQuery = supabase.from('clients_externes').select('id, nom, telephone').eq('gie_id', userData.gie_id)
    if (isUUID) {
      cQuery = cQuery.eq('id', fournisseurNomOrId)
    } else {
      cQuery = cQuery.or(`nom.ilike.[FOURNISSEUR] ${fournisseurNomOrId},nom.ilike.${fournisseurNomOrId}`)
    }
    const { data: cExt } = await cQuery.maybeSingle()
    if (cExt) {
      const rawNom = cExt.nom || ''
      targetNom = cleanTiersNom(rawNom)
      resolvedId = cExt.id
      codeFournisseur = `FRN-${cExt.id.slice(0, 4).toUpperCase()}`
      soldeInitial = Number((cExt as any).solde_initial || 0) || extractSoldeInitial(rawNom)
      if (cExt.telephone) {
        if (cExt.telephone.includes('|')) {
          const parts = cExt.telephone.split('|')
          telephone = parts[0]?.trim() || null
          adresse = parts[1]?.trim() || null
        } else {
          telephone = cExt.telephone.trim()
        }
      }
    } else if (targetNom.startsWith('fournisseur-')) {
      targetNom = decodeURIComponent(targetNom.replace('fournisseur-', ''))
    }
  }

  const targetNomLower = targetNom.toLowerCase()

  // 1. Récupérer toutes les factures / dettes du fournisseur
  const [achatsRes, consommationsRes, materielsRes, transactionsRes, comptesRes, journalOdRes] = await Promise.all([
    supabase
      .from('achats_intrants')
      .select('*, intrant:intrant_id(nom, unite_mesure)')
      .eq('gie_id', userData.gie_id)
      .order('date_achat', { ascending: true }),
    supabase
      .from('materiel_consommations')
      .select('*, materiel:materiel_id(nom)')
      .eq('gie_id', userData.gie_id)
      .order('date_consommation', { ascending: true }),
    supabase
      .from('materiels')
      .select('id, nom, fournisseur, valeur_acquisition, date_acquisition')
      .eq('gie_id', userData.gie_id),
    supabase
      .from('transactions')
      .select('id, montant, date_transaction, motif, type_piece, type_transaction, compte_id')
      .eq('gie_id', userData.gie_id)
      .order('date_transaction', { ascending: true }),
    supabase
      .from('comptes')
      .select('id, nom, type_compte')
      .eq('gie_id', userData.gie_id),
    supabase
      .from('journal_od')
      .select('id, date_operation, tiers, reference_piece, montant, libelle, type_operation, compte_id')
      .eq('gie_id', userData.gie_id)
      .order('date_operation', { ascending: true }),
  ])

  const comptesMap = new Map<string, string>()
  for (const cp of comptesRes.data || []) {
    comptesMap.set(cp.id, cp.nom)
  }

  const mouvements: MouvementFournisseur[] = []

  // A. Achats d'intrants (Dettes)
  for (const a of achatsRes.data || []) {
    const fName = String(a.fournisseur || '').trim().toLowerCase()
    if (fName !== targetNomLower) continue

    const intrantNom = a.intrant?.nom || 'Intrant'
    const unite = a.intrant?.unite_mesure || 'unité'
    const refFacture = a.numero_facture ? ` (Facture N° ${a.numero_facture})` : ''
    const montant = Number(a.montant_total || (Number(a.quantite || 0) * Number(a.prix_unitaire || 0)) || 0)

    mouvements.push({
      id: `achat-${a.id}`,
      date: a.date_achat || new Date().toISOString().slice(0, 10),
      type: 'dette',
      nature: 'achat_intrant',
      designation: `Achat intrant : ${a.quantite || ''} ${unite} de ${intrantNom}${refFacture}`,
      quantite: a.quantite ? Number(a.quantite) : null,
      unite,
      prix_unitaire: a.prix_unitaire ? Number(a.prix_unitaire) : null,
      montant,
      debit: montant,
      credit: 0,
      solde: 0,
      piece_ref: a.numero_facture || null,
      compte_nom: null,
      raw: a,
    })
  }

  // B. Consommations Matériel (Dettes)
  for (const c of consommationsRes.data || []) {
    const fName = String(c.fournisseur || '').trim().toLowerCase()
    if (fName !== targetNomLower) continue

    const matNom = c.materiel?.nom ? ` (${c.materiel.nom})` : ''
    const refFacture = c.numero_facture ? ` - N° ${c.numero_facture}` : ''
    const montant = Number(c.montant_total || 0)

    mouvements.push({
      id: `consommation-${c.id}`,
      date: c.date_consommation || new Date().toISOString().slice(0, 10),
      type: 'dette',
      nature: 'consommation_materiel',
      designation: `Dépense matériel : ${c.type_consommation || 'Consommable'}${matNom}${refFacture}`,
      quantite: c.quantite ? Number(c.quantite) : null,
      unite: c.unite || null,
      prix_unitaire: c.prix_unitaire ? Number(c.prix_unitaire) : null,
      montant,
      debit: montant,
      credit: 0,
      solde: 0,
      piece_ref: c.numero_facture || null,
      compte_nom: null,
      raw: c,
    })
  }

  // C. Acquisitions Matériel (Dettes)
  for (const m of materielsRes.data || []) {
    const fName = String(m.fournisseur || '').trim().toLowerCase()
    if (fName !== targetNomLower) continue

    const montant = Number(m.valeur_acquisition || 0)
    if (montant <= 0) continue

    mouvements.push({
      id: `materiel-${m.id}`,
      date: m.date_acquisition || new Date().toISOString().slice(0, 10),
      type: 'dette',
      nature: 'acquisition_materiel',
      designation: `Acquisition équipement : ${m.nom}`,
      quantite: 1,
      unite: 'matériel',
      prix_unitaire: montant,
      montant,
      debit: montant,
      credit: 0,
      solde: 0,
      piece_ref: null,
      compte_nom: null,
      raw: m,
    })
  }

  // D. Mouvements de trésorerie et Journal OD (Règlements vs Charges engagées)
  for (const tx of transactionsRes.data || []) {
    const motifStr = String(tx.motif || '')
    const motifLower = motifStr.toLowerCase()
    const isOD = tx.type_piece === 'od' || motifLower.includes('[od]')

    const matchTiers = motifLower.includes(`[tiers:${targetNomLower}]`) || motifLower.includes(`tiers:${targetNomLower}`)
    const matchName = motifLower.includes(targetNomLower)
    const isFournisseurPiece = tx.type_piece === 'facture_fournisseur' || tx.type_piece === 'reglement_fournisseur'

    if (!matchTiers && !(matchName && (isFournisseurPiece || motifLower.includes('fournisseur') || motifLower.includes('achat') || motifLower.includes('règlement') || motifLower.includes('paiement')))) {
      continue
    }

    const cleanMotif = motifStr.replace(/\[[^\]]*\]/g, '').trim()
    const compteNom = tx.compte_id ? (comptesMap.get(tx.compte_id) || 'Compte') : (isOD ? 'Journal OD (Opération diverse)' : 'Caisse / Banque')
    const montant = Number(tx.montant || 0)

    // Extraire numéro de référence ou de pièce si présent
    const refMatch = motifStr.match(/\[REF:([^\]]+)\]/)
    const pieceRef = refMatch ? refMatch[1].trim() : null

    if (isOD) {
      // Une écriture au Journal OD rattachée à ce fournisseur :
      // - Si c'est une CHARGE (achat, facture, prestation reçue à crédit) => C'est une DETTE (débit)
      // - Si c'est un PRODUIT (avoir fournisseur, escompte, annulation) => C'est une réduction de dette (crédit)
      const isProduit = motifLower.includes('[type_op:produit]')
      if (isProduit) {
        mouvements.push({
          id: `od-${tx.id}`,
          date: tx.date_transaction || new Date().toISOString().slice(0, 10),
          type: 'reglement',
          nature: 'reglement_tresorerie',
          designation: cleanMotif ? `Avoir / Régularisation OD : ${cleanMotif}` : `Opération diverse (Avoir fournisseur)`,
          quantite: null,
          unite: null,
          prix_unitaire: null,
          montant,
          debit: 0,
          credit: montant,
          solde: 0,
          piece_ref: pieceRef,
          compte_nom: compteNom,
          raw: tx,
        })
      } else {
        mouvements.push({
          id: `od-${tx.id}`,
          date: tx.date_transaction || new Date().toISOString().slice(0, 10),
          type: 'dette',
          nature: 'od_charge',
          designation: cleanMotif ? `Charge / Facture OD : ${cleanMotif}` : `Opération diverse (Dette fournisseur)`,
          quantite: null,
          unite: null,
          prix_unitaire: null,
          montant,
          debit: montant,
          credit: 0,
          solde: 0,
          piece_ref: pieceRef,
          compte_nom: compteNom,
          raw: tx,
        })
      }
    } else {
      // Règlement réel de trésorerie (Caisse / Banque)
      if (tx.type_transaction === 'sortie') {
        mouvements.push({
          id: `tx-${tx.id}`,
          date: tx.date_transaction || new Date().toISOString().slice(0, 10),
          type: 'reglement',
          nature: 'reglement_tresorerie',
          designation: cleanMotif ? `Règlement fournisseur : ${cleanMotif}` : `Règlement fournisseur (${compteNom})`,
          quantite: null,
          unite: null,
          prix_unitaire: null,
          montant,
          debit: 0,
          credit: montant,
          solde: 0,
          piece_ref: pieceRef,
          compte_nom: compteNom,
          raw: tx,
        })
      } else if (tx.type_transaction === 'entree') {
        mouvements.push({
          id: `tx-${tx.id}`,
          date: tx.date_transaction || new Date().toISOString().slice(0, 10),
          type: 'reglement',
          nature: 'reglement_tresorerie',
          designation: cleanMotif ? `Remboursement reçu du fournisseur : ${cleanMotif}` : `Remboursement fournisseur (${compteNom})`,
          quantite: null,
          unite: null,
          prix_unitaire: null,
          montant,
          debit: 0,
          credit: montant,
          solde: 0,
          piece_ref: pieceRef,
          compte_nom: compteNom,
          raw: tx,
        })
      }
    }
  }

  // E. Écritures directes du journal_od (ex: mode local sans compte de trésorerie)
  for (const od of (!journalOdRes.error && journalOdRes.data ? journalOdRes.data : [])) {
    const tiersLower = String(od.tiers || '').trim().toLowerCase()
    if (!tiersLower) continue
    if (!(tiersLower === targetNomLower || tiersLower.includes(targetNomLower) || targetNomLower.includes(tiersLower))) {
      continue
    }
    if (od.compte_id) {
      const alreadyInTx = (transactionsRes.data || []).some((tx: any) =>
        (tx.type_piece === 'od' || String(tx.motif || '').toLowerCase().includes('[od]')) &&
        Number(tx.montant || 0) === Number(od.montant || 0) &&
        String(tx.date_transaction || '').slice(0, 10) === String(od.date_operation || '').slice(0, 10) &&
        String(tx.motif || '').toLowerCase().includes(`[tiers:${tiersLower}]`)
      )
      if (alreadyInTx) continue
    }
    const montant = Number(od.montant || 0)
    const compteNom = od.compte_id ? (comptesMap.get(od.compte_id) || 'Compte') : 'Journal OD (Opération diverse)'
    if (od.type_operation === 'produit') {
      mouvements.push({
        id: `jod-${od.id}`,
        date: od.date_operation || new Date().toISOString().slice(0, 10),
        type: 'reglement',
        nature: 'reglement_tresorerie',
        designation: od.libelle ? `Avoir / Régularisation OD : ${od.libelle}` : 'Opération diverse (Avoir fournisseur)',
        quantite: null,
        unite: null,
        prix_unitaire: null,
        montant,
        debit: 0,
        credit: montant,
        solde: 0,
        piece_ref: od.reference_piece || null,
        compte_nom: compteNom,
        raw: od,
      })
    } else {
      mouvements.push({
        id: `jod-${od.id}`,
        date: od.date_operation || new Date().toISOString().slice(0, 10),
        type: 'dette',
        nature: 'od_charge',
        designation: od.libelle ? `Charge / Facture OD : ${od.libelle}` : 'Opération diverse (Dette fournisseur)',
        quantite: null,
        unite: null,
        prix_unitaire: null,
        montant,
        debit: montant,
        credit: 0,
        solde: 0,
        piece_ref: od.reference_piece || null,
        compte_nom: compteNom,
        raw: od,
      })
    }
  }

  // Solde initial reporté du fournisseur
  if (soldeInitial > 0) {
    mouvements.unshift({
      id: `solde-initial-${resolvedId}`,
      date: '2025-01-01',
      type: 'dette',
      nature: 'od_charge',
      designation: 'Solde initial (Dette reportée)',
      quantite: null,
      unite: null,
      prix_unitaire: null,
      montant: soldeInitial,
      debit: soldeInitial,
      credit: 0,
      solde: soldeInitial,
      piece_ref: null,
      compte_nom: null,
    })
  } else if (soldeInitial < 0) {
    const montantAvoir = Math.abs(soldeInitial)
    mouvements.unshift({
      id: `solde-initial-${resolvedId}`,
      date: '2025-01-01',
      type: 'reglement',
      nature: 'reglement_tresorerie',
      designation: 'Solde initial (Avoir reporté)',
      quantite: null,
      unite: null,
      prix_unitaire: null,
      montant: montantAvoir,
      debit: 0,
      credit: montantAvoir,
      solde: -montantAvoir,
      piece_ref: null,
      compte_nom: null,
    })
  }

  // Trier chronologiquement (date croissante)
  mouvements.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())

  // Calcul du Grand Livre (solde progressif de la dette)
  let soldeProgressif = 0
  let totalDette = 0
  let totalRegle = 0

  const journal = mouvements.map((m) => {
    if (m.type === 'dette') {
      soldeProgressif += m.montant
      totalDette += m.montant
    } else {
      soldeProgressif -= m.montant
      totalRegle += m.montant
    }
    return {
      ...m,
      solde: soldeProgressif,
    }
  })

  return {
    fournisseur: {
      id: resolvedId || `fournisseur-${encodeURIComponent(targetNomLower)}`,
      nom: targetNom,
      telephone,
      adresse,
      code_fournisseur: codeFournisseur,
      total_dette: totalDette,
      total_regle: totalRegle,
      solde_actuel: soldeProgressif,
      solde_initial: soldeInitial,
    },
    journal: journal.reverse(), // Du plus récent au plus ancien pour l'affichage
    totalDette,
    totalRegle,
    soldeActuel: soldeProgressif,
  }
}

/**
 * Modifier le solde initial d'un fournisseur
 */
export async function updateFournisseurSoldeInitial(fournisseurId: string, solde_initial: number): Promise<{ success?: boolean; error?: string }> {
  const denied = await requirePermission('tresorerie', 'update')
  if (denied) return denied as never
  const supabase = await createClient()

  const sInit = Number(solde_initial || 0)

  // 1. Tenter dans fournisseurs_externes
  try {
    const { error: fErr } = await supabase
      .from('fournisseurs_externes')
      .update({ solde_initial: sInit })
      .eq('id', fournisseurId)
    if (!fErr) {
      revalidatePath('/bilans/releve-fournisseur')
      return { success: true }
    }
  } catch (_) { }

  // 2. Tenter dans clients_externes direct column
  try {
    const { error: cErr } = await supabase
      .from('clients_externes')
      .update({ solde_initial: sInit })
      .eq('id', fournisseurId)
    if (!cErr) {
      revalidatePath('/bilans/releve-fournisseur')
      return { success: true }
    }
  } catch (_) { }

  // 3. Fallback résilient dans nom clients_externes
  try {
    const { data: current } = await supabase
      .from('clients_externes')
      .select('nom')
      .eq('id', fournisseurId)
      .single()

    if (current) {
      const baseClean = cleanTiersNom(current.nom)
      const isFourn = current.nom?.startsWith('[FOURNISSEUR]')
      const prefix = isFourn ? '[FOURNISSEUR] ' : ''
      const newNom = sInit > 0 ? `${prefix}${baseClean} [SOLDE_INIT:${sInit}]` : `${prefix}${baseClean}`
      await supabase.from('clients_externes').update({ nom: newNom }).eq('id', fournisseurId)
    }
  } catch (_) { }

  revalidatePath('/bilans/releve-fournisseur')
  return { success: true }
}

export async function getContextePaiementFournisseur() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { comptes: [] }

  const { data: userData } = await supabase
    .from('utilisateurs')
    .select('gie_id')
    .eq('id', user.id)
    .single()

  if (!userData) return { comptes: [] }

  const { data: comptes } = await supabase
    .from('comptes')
    .select('id, nom, type_compte')
    .eq('gie_id', userData.gie_id)
    .order('nom', { ascending: true })

  return {
    comptes: comptes || [],
  }
}

export async function addPaiementFournisseur(input: {
  fournisseur_nom: string
  montant: number
  compte_id: string
  date_paiement?: string
  mode_paiement?: 'espece' | 'cheque' | 'virement' | 'bon' | 'mobile_money' | 'autre'
  reference_piece?: string | null
  motif?: string | null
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

  const montant = Number(input.montant || 0)
  if (!montant || montant <= 0) return { error: "Montant de règlement invalide." }
  if (!input.compte_id) return { error: "Veuillez sélectionner le compte de trésorerie de décaissement." }
  if (!input.fournisseur_nom.trim()) return { error: "Fournisseur non spécifié." }

  const datePaiement = input.date_paiement || new Date().toISOString().slice(0, 10)
  const mode = input.mode_paiement || 'espece'
  const ref = input.reference_piece?.trim() || null
  const userMotif = input.motif?.trim() || ''

  let motifHumain = userMotif || `Règlement fournisseur - ${input.fournisseur_nom}`
  if (mode === 'cheque') {
    motifHumain = `Paiement par chèque${ref ? ` N° ${ref}` : ''} - ${input.fournisseur_nom}${userMotif ? ` (${userMotif})` : ''}`
  } else if (mode === 'virement') {
    motifHumain = `Virement bancaire${ref ? ` Réf: ${ref}` : ''} - ${input.fournisseur_nom}${userMotif ? ` (${userMotif})` : ''}`
  } else if (mode === 'mobile_money') {
    motifHumain = `Paiement Mobile Money${ref ? ` Réf: ${ref}` : ''} - ${input.fournisseur_nom}${userMotif ? ` (${userMotif})` : ''}`
  } else if (mode === 'bon') {
    motifHumain = `Paiement par bon${ref ? ` N° ${ref}` : ''} - ${input.fournisseur_nom}${userMotif ? ` (${userMotif})` : ''}`
  }

  // Tags structurés pour compatibilité et traçabilité
  const metaTags = [
    `[TIERS:${input.fournisseur_nom.trim()}]`,
    ref ? `[REF:${ref}]` : '',
    `[MODE:${mode}]`,
    `[TYPE:reglement_fournisseur]`,
  ].filter(Boolean).join(' ')

  const safeMotif = `${motifHumain} ${metaTags}`.trim()

  const { error } = await supabase.from('transactions').insert({
    gie_id: userData.gie_id,
    compte_id: input.compte_id,
    type_transaction: 'sortie',
    montant,
    motif: safeMotif,
    type_piece: 'facture_fournisseur',
    date_transaction: datePaiement,
  })

  if (error) {
    return { error: error.message }
  }

  revalidatePath('/bilans/releve-fournisseur')
  revalidatePath('/tresorerie')
  revalidatePath('/tresorerie/journaux')
  revalidatePath('/bilans')
  revalidatePath('/dashboard')

  return { success: true }
}

export async function renameFournisseur(
  fournisseurId: string,
  oldNom: string,
  newNom: string,
  newTelephone?: string,
  newAdresse?: string
) {
  const denied = await requirePermission('tresorerie', 'update')
  if (denied) return denied as never

  const cleanNew = newNom.trim()
  const cleanOld = oldNom.trim()
  if (!cleanNew) return { error: 'Le nom du fournisseur est requis.' }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Non authentifié' }

  const { data: userData } = await supabase
    .from('utilisateurs')
    .select('gie_id')
    .eq('id', user.id)
    .single()

  if (!userData?.gie_id) return { error: 'GIE introuvable' }
  const gieId = userData.gie_id

  if (!fournisseurId.startsWith('fournisseur-')) {
    const { data: ext } = await supabase
      .from('fournisseurs_externes')
      .select('id, nom')
      .eq('id', fournisseurId)
      .maybeSingle()

    if (ext) {
      const upd: Record<string, any> = { nom: cleanNew }
      if (newTelephone !== undefined) upd.telephone = newTelephone.trim() || null
      if (newAdresse !== undefined) upd.adresse = newAdresse.trim() || null
      const { error } = await supabase.from('fournisseurs_externes').update(upd).eq('id', fournisseurId)
      if (error) return { error: error.message }
    } else {
      const { data: cliExt } = await supabase
        .from('clients_externes')
        .select('id, nom')
        .eq('id', fournisseurId)
        .maybeSingle()

      if (cliExt) {
        const soldeMatch = String(cliExt.nom || '').match(/\[SOLDE_INIT:[^\]]+\]/i)
        const finalNom = `[FOURNISSEUR] ${cleanNew}${soldeMatch ? ` ${soldeMatch[0]}` : ''}`
        const upd: Record<string, any> = { nom: finalNom }
        if (newTelephone !== undefined) upd.telephone = newTelephone.trim() || null
        const { error } = await supabase.from('clients_externes').update(upd).eq('id', fournisseurId)
        if (error) return { error: error.message }
      }
    }
  } else {
    // Fournisseur dynamique: créer une fiche fournisseurs_externes pour persister le nouveau nom/contact
    await supabase.from('fournisseurs_externes').insert({
      gie_id: gieId,
      nom: cleanNew,
      telephone: newTelephone?.trim() || null,
      adresse: newAdresse?.trim() || null,
    })
  }

  // Propager le renommage dans les tables liées par nom
  if (cleanOld && cleanOld.toLowerCase() !== cleanNew.toLowerCase()) {
    const tablesWithFournisseur = ['achats_intrants', 'materiel_consommations', 'materiels']
    for (const tbl of tablesWithFournisseur) {
      try {
        const { data: rows } = await supabase
          .from(tbl)
          .select('id, fournisseur')
          .eq('gie_id', gieId)
          .ilike('fournisseur', cleanOld)
        for (const r of rows || []) {
          if (String(r.fournisseur || '').trim().toLowerCase() === cleanOld.toLowerCase()) {
            await supabase.from(tbl).update({ fournisseur: cleanNew }).eq('id', r.id)
          }
        }
      } catch {}
    }

    const { data: txs } = await supabase
      .from('transactions')
      .select('id, motif')
      .eq('gie_id', gieId)
      .ilike('motif', `%[TIERS:${cleanOld}]%`)

    const escaped = cleanOld.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const re = new RegExp(`\\[TIERS:${escaped}\\]`, 'gi')
    for (const tx of txs || []) {
      if (tx.motif) {
        await supabase
          .from('transactions')
          .update({ motif: tx.motif.replace(re, `[TIERS:${cleanNew}]`) })
          .eq('id', tx.id)
      }
    }
  }

  revalidatePath('/tiers-od/fournisseurs')
  revalidatePath('/tiers-od/releve-fournisseur')
  revalidatePath('/bilans/releve-fournisseur')
  revalidatePath('/tresorerie/journaux')
  return { success: true, nom: cleanNew }
}

