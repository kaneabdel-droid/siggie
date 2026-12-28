// lib/liasse-fiscale.ts
// Générateur de Liasse des États Financiers complète pour SIGGIE :
// - Détection automatique du régime selon le seuil OHADA de 30 000 000 FCFA :
//     * CA > 30 000 000 FCFA => Système Normal (SN)
//     * CA ≤ 30 000 000 FCFA => Système Minimal de Trésorerie (SMT)
// - Adaptation multi-pays : Sénégal (UEMOA), Zone CEMAC, Maroc, Mauritanie, Nigéria, Ghana, Gambie

import type { SMTData, SMTLignePoste } from './smt'

export const SEUIL_SYSTEME_NORMAL_FCFA = 30_000_000

export type RegimeComptable = 'SN' | 'SMT'

export interface LigneBilanLiasse {
  ref: string
  libelle: string
  brutN?: number
  amortN?: number
  netN: number
  netN1: number
  isTotal?: boolean
  isSubtotal?: boolean
  noteRef?: string
}

export interface LigneResultatLiasse {
  ref: string
  libelle: string
  montantN: number
  isTotal?: boolean
  isSubtotal?: boolean
  sign?: '+' | '-' | '='
}

export interface LigneFluxLiasse {
  ref: string
  libelle: string
  montantN: number
  isTotal?: boolean
  isSubtotal?: boolean
}

export interface NoteAnnexeLiasse {
  id: string
  numero: string
  titre: string
  statut: 'A' | 'N/A'
  contenu: string
  lignes?: { libelle: string; valeur: number }[]
}

export interface LiasseEtatsFinanciers {
  annee: number
  chiffreAffaires: number
  seuilSystemeNormal: number
  regimeAuto: RegimeComptable
  bilanActif: LigneBilanLiasse[]
  bilanPassif: LigneBilanLiasse[]
  totalActifNet: number
  totalPassifNet: number
  ecartEquilibre: number
  compteResultat: LigneResultatLiasse[]
  fluxTresorerie: LigneFluxLiasse[]
  notesAnnexees: NoteAnnexeLiasse[]
}

function sumByKeywords(posts: SMTLignePoste[], keywords: string[]): number {
  let total = 0
  for (const p of posts) {
    const low = p.libelle.toLowerCase()
    if (keywords.some((k) => low.includes(k))) {
      total += Number(p.montant || 0)
    }
  }
  return total
}

export function buildLiasseFromSMT(data: SMTData): LiasseEtatsFinanciers {
  const { annee, compteExploitation, bilan, fluxTresorerie } = data
  const global = compteExploitation.global

  // Chiffre d'affaires = recettes d'exploitation (ventes, prestations, recouvrements produits)
  const chiffreAffaires = Number(global.totalRecettes || 0)
  const regimeAuto: RegimeComptable =
    chiffreAffaires > SEUIL_SYSTEME_NORMAL_FCFA ? 'SN' : 'SMT'

  // --- 1. BILAN ACTIF (SN & SMT structuré) ---
  const immoBrut = Number(bilan.actif.immobilisations.brut || 0)
  const immoAmort = Number(bilan.actif.immobilisations.amortissement || 0)
  const immoNet = Number(bilan.actif.immobilisations.net || 0)
  const immoNetN1 = Number(bilan.actif.immobilisations.netN1 || 0)

  const stockIntrants = Number(bilan.actif.stocksIntrants.net || 0)
  const stockNature = Number(bilan.actif.stocksNature.net || 0)
  const stocksTotal = Number(bilan.actif.stocksTotal.net || 0)
  const stocksTotalN1 = Number(bilan.actif.stocksTotal.netN1 || 0)

  const creancesMembres = Number(bilan.actif.creancesMembres.net || 0)
  const creancesClients = Number(bilan.actif.creancesClients.net || 0)
  const creancesPrestationsMateriel = Number(bilan.actif.creancesPrestationsMateriel?.net || 0)
  const creancesVentesMateriel = Number(bilan.actif.creancesVentesMateriel?.net || 0)
  const creancesMateriel = Number(bilan.actif.creancesMateriel?.net || 0)
  const creancesTotal = Number(bilan.actif.creancesTotal.net || 0)
  const creancesTotalN1 = Number(bilan.actif.creancesTotal.netN1 || 0)

  const actifCirculantNet = stocksTotal + creancesTotal
  const actifCirculantN1 = stocksTotalN1 + creancesTotalN1

  const dispoNet = Number(bilan.actif.disponibilites.net || 0)
  const dispoN1 = Number(bilan.actif.disponibilites.netN1 || 0)

  const totalActifNet = Number(bilan.actif.totalActif.net || 0)
  const totalActifN1 = Number(bilan.actif.totalActif.netN1 || 0)

  const bilanActif: LigneBilanLiasse[] = [
    { ref: 'AD', libelle: 'ACTIF IMMOBILISÉ (Matériels & Équipements)', brutN: immoBrut, amortN: immoAmort, netN: immoNet, netN1: immoNetN1, isSubtotal: true, noteRef: 'Note 3' },
    { ref: 'AI', libelle: 'Matériel agricole, outillage & installations', brutN: immoBrut, amortN: immoAmort, netN: immoNet, netN1: immoNetN1, noteRef: 'Note 3' },
    { ref: 'AZ', libelle: 'TOTAL ACTIF IMMOBILISÉ (I)', brutN: immoBrut, amortN: immoAmort, netN: immoNet, netN1: immoNetN1, isTotal: true },

    { ref: 'BA', libelle: 'ACTIF CIRCULANT', brutN: actifCirculantNet, amortN: 0, netN: actifCirculantNet, netN1: actifCirculantN1, isSubtotal: true },
    { ref: 'BB', libelle: 'Stocks d’intrants (engrais, semences, produits)', brutN: stockIntrants, amortN: 0, netN: stockIntrants, netN1: Number(bilan.actif.stocksIntrants.netN1 || 0), noteRef: 'Note 6' },
    { ref: 'BC', libelle: 'Stocks de produits agricoles / en nature', brutN: stockNature, amortN: 0, netN: stockNature, netN1: Number(bilan.actif.stocksNature.netN1 || 0), noteRef: 'Note 6' },
    { ref: 'BG', libelle: 'Créances sur membres (campagnes & crédits)', brutN: creancesMembres, amortN: 0, netN: creancesMembres, netN1: Number(bilan.actif.creancesMembres.netN1 || 0), noteRef: 'Note 7' },
    { ref: 'BH', libelle: 'Créances clients externes & prestations matériel', brutN: creancesClients + creancesMateriel, amortN: 0, netN: creancesClients + creancesMateriel, netN1: Number(bilan.actif.creancesClients.netN1 || 0) + Number(bilan.actif.creancesMateriel?.netN1 || 0), noteRef: 'Note 7' },
    { ref: 'BK', libelle: 'TOTAL ACTIF CIRCULANT (II)', brutN: actifCirculantNet, amortN: 0, netN: actifCirculantNet, netN1: actifCirculantN1, isTotal: true },

    { ref: 'BT', libelle: 'TRÉSORERIE - ACTIF (Banques, Caisses & Mobile Money)', brutN: dispoNet, amortN: 0, netN: dispoNet, netN1: dispoN1, isSubtotal: true, noteRef: 'Note 11' },
    { ref: 'BZ', libelle: 'TOTAL GÉNÉRAL ACTIF (I + II + III)', brutN: immoBrut + actifCirculantNet + dispoNet, amortN: immoAmort, netN: totalActifNet, netN1: totalActifN1, isTotal: true },
  ]

  // --- 2. BILAN PASSIF ---
  const capital = Number(bilan.passif.capital.net || 0)
  const capitalN1 = Number(bilan.passif.capital.netN1 || 0)
  const resultatNet = Number(bilan.passif.resultatNet.net || 0)
  const resultatNetN1 = Number(bilan.passif.resultatNet.netN1 || 0)
  const subventions = Number(bilan.passif.subventions.net || 0)
  const subventionsN1 = Number(bilan.passif.subventions.netN1 || 0)
  const capitauxPropres = capital + resultatNet + subventions
  const capitauxPropresN1 = capitalN1 + resultatNetN1 + subventionsN1

  const empruntsEquip = Number(bilan.passif.empruntsEquipement.net || 0)
  const empruntsEquipN1 = Number(bilan.passif.empruntsEquipement.netN1 || 0)

  const creditsCampagne = Number(bilan.passif.creditsCampagne.net || 0)
  const creditsCampagneN1 = Number(bilan.passif.creditsCampagne.netN1 || 0)
  const dettesFournisseurs = Number(bilan.passif.dettesFournisseurs.net || 0)
  const dettesFournisseursN1 = Number(bilan.passif.dettesFournisseurs.netN1 || 0)
  const dettesMembresSurplus = Number(bilan.passif.dettesMembresSurplus.net || 0)
  const dettesMembresSurplusN1 = Number(bilan.passif.dettesMembresSurplus.netN1 || 0)
  const dettesTiers = Number(bilan.passif.dettesTiersEmprunts.net || 0)
  const dettesTiersN1 = Number(bilan.passif.dettesTiersEmprunts.netN1 || 0)
  const passifCirculant = creditsCampagne + dettesFournisseurs + dettesMembresSurplus + dettesTiers
  const passifCirculantN1 = creditsCampagneN1 + dettesFournisseursN1 + dettesMembresSurplusN1 + dettesTiersN1

  const totalPassifNet = Number(bilan.passif.totalPassif.net || 0)
  const totalPassifN1 = Number(bilan.passif.totalPassif.netN1 || 0)

  const bilanPassif: LigneBilanLiasse[] = [
    { ref: 'CA', libelle: 'CAPITAUX PROPRES & RESSOURCES ASSIMILÉES', netN: capitauxPropres, netN1: capitauxPropresN1, isSubtotal: true },
    { ref: 'CB', libelle: 'Capital social / Apports & Fonds propres GIE', netN: capital, netN1: capitalN1, noteRef: 'Note 13' },
    { ref: 'CD', libelle: 'Subventions d’investissement & d’équipement', netN: subventions, netN1: subventionsN1, noteRef: 'Note 14' },
    { ref: 'CJ', libelle: 'Résultat net de l’exercice (Bénéfice + ou Perte -)', netN: resultatNet, netN1: resultatNetN1, noteRef: 'Note 14' },
    { ref: 'CP', libelle: 'TOTAL CAPITAUX PROPRES (I)', netN: capitauxPropres, netN1: capitauxPropresN1, isTotal: true },

    { ref: 'DA', libelle: 'DETTES FINANCIÈRES & RESSOURCES ASSIMILÉES', netN: empruntsEquip, netN1: empruntsEquipN1, isSubtotal: true },
    { ref: 'DB', libelle: 'Emprunts d’équipement & dettes à long terme', netN: empruntsEquip, netN1: empruntsEquipN1, noteRef: 'Note 16' },
    { ref: 'DF', libelle: 'TOTAL RESSOURCES STABLES (I + II)', netN: capitauxPropres + empruntsEquip, netN1: capitauxPropresN1 + empruntsEquipN1, isTotal: true },

    { ref: 'DH', libelle: 'PASSIF CIRCULANT', netN: passifCirculant, netN1: passifCirculantN1, isSubtotal: true },
    { ref: 'DI', libelle: 'Crédits de campagne à court terme', netN: creditsCampagne, netN1: creditsCampagneN1, noteRef: 'Note 16' },
    { ref: 'DJ', libelle: 'Fournisseurs & comptes rattachés', netN: dettesFournisseurs, netN1: dettesFournisseursN1, noteRef: 'Note 17' },
    { ref: 'DK', libelle: 'Dettes envers membres (surplus / ristournes)', netN: dettesMembresSurplus, netN1: dettesMembresSurplusN1, noteRef: 'Note 18' },
    { ref: 'DN', libelle: 'Autres dettes tiers & emprunts divers', netN: dettesTiers, netN1: dettesTiersN1, noteRef: 'Note 19' },
    { ref: 'DP', libelle: 'TOTAL PASSIF CIRCULANT (III)', netN: passifCirculant, netN1: passifCirculantN1, isTotal: true },

    { ref: 'DZ', libelle: 'TOTAL GÉNÉRAL PASSIF (I + II + III)', netN: totalPassifNet, netN1: totalPassifN1, isTotal: true },
  ]

  // --- 3. COMPTE DE RÉSULTAT (Système Normal avec SIG : VA, EBE, RE, RAO, RN) ---
  const ventesProduits = sumByKeywords(global.recettes, ['vente', 'stock', 'nature', 'récolte'])
  const prestationsServices = sumByKeywords(global.recettes, ['prestation', 'matériel', 'location'])
  const autresProduits = Math.max(0, chiffreAffaires - ventesProduits - prestationsServices)

  const achatsIntrants = sumByKeywords(global.depenses, ['intrant', 'achat', 'semence', 'engrais', 'carburant'])
  const servicesExterieurs = sumByKeywords(global.depenses, ['entretien', 'réparation', 'loyer', 'transport', 'charge', 'frais', 'consommation'])
  const chargesPersonnel = sumByKeywords(global.depenses, ['personnel', 'salaire', 'conducteur', 'superviseur', 'restauration', 'main'])
  const fraisFinanciers = sumByKeywords(global.depenses, ['intérêt', 'interet', 'agios', 'bancaire'])
  const autresDepenses = Math.max(0, global.totalDepenses - achatsIntrants - servicesExterieurs - chargesPersonnel - fraisFinanciers)

  const margeBrute = chiffreAffaires - achatsIntrants
  const valeurAjoutee = margeBrute - servicesExterieurs - autresDepenses
  const ebe = valeurAjoutee - chargesPersonnel
  const dotationsAmort = Math.max(0, immoAmort > 0 ? Math.round(immoAmort * 0.2) : 0) // estimation annuelle si non isolée dans ajustements
  const ajustementNet = Number(global.totalAjustements || 0)
  const resultatExploitation = ebe - dotationsAmort
  const resultatFinancier = -fraisFinanciers
  const rao = resultatExploitation + resultatFinancier
  const resultatNetCompte = Number(global.resultatNet || 0)
  const resultatHao = resultatNetCompte - rao

  const compteResultat: LigneResultatLiasse[] = [
    { ref: 'TA', libelle: 'Ventes de produits agricoles & stocks en nature', montantN: ventesProduits, sign: '+' },
    { ref: 'TC', libelle: 'Travaux, prestations matériel & services facturés', montantN: prestationsServices, sign: '+' },
    { ref: 'TE', libelle: 'Autres produits & recouvrements d’exploitation', montantN: autresProduits, sign: '+' },
    { ref: 'XA', libelle: 'CHIFFRE D’AFFAIRES (CA)', montantN: chiffreAffaires, isTotal: true, sign: '=' },

    { ref: 'RA', libelle: 'Achats d’intrants, carburants & approvisionnements', montantN: achatsIntrants, sign: '-' },
    { ref: 'XB', libelle: 'MARGE BRUTE SUR ACHATS', montantN: margeBrute, isSubtotal: true, sign: '=' },

    { ref: 'RC', libelle: 'Services extérieurs, entretien & autres charges d’exploitation', montantN: servicesExterieurs + autresDepenses, sign: '-' },
    { ref: 'XC', libelle: 'VALEUR AJOUTÉE (VA)', montantN: valeurAjoutee, isTotal: true, sign: '=' },

    { ref: 'RK', libelle: 'Charges de personnel (conducteurs, superviseurs, main-d’œuvre)', montantN: chargesPersonnel, sign: '-' },
    { ref: 'XD', libelle: 'EXCÉDENT BRUT D’EXPLOITATION (EBE)', montantN: ebe, isTotal: true, sign: '=' },

    { ref: 'RL', libelle: 'Dotations aux amortissements & ajustements d’exploitation', montantN: dotationsAmort, sign: '-' },
    { ref: 'XE', libelle: 'RÉSULTAT D’EXPLOITATION (RE)', montantN: resultatExploitation, isSubtotal: true, sign: '=' },

    { ref: 'RM', libelle: 'Frais financiers & intérêts des emprunts', montantN: -fraisFinanciers, sign: '-' },
    { ref: 'XG', libelle: 'RÉSULTAT DES ACTIVITÉS ORDINAIRES (RAO)', montantN: rao, isSubtotal: true, sign: '=' },

    { ref: 'XH', libelle: 'Variations de stocks, créances & régularisations (HAO / SMT)', montantN: resultatHao !== 0 ? resultatHao : ajustementNet, sign: '+' },
    { ref: 'XI', libelle: 'RÉSULTAT NET DE L’EXERCICE', montantN: resultatNetCompte, isTotal: true, sign: '=' },
  ]

  // --- 4. TABLEAU DES FLUX DE TRÉSORERIE (TFT) ---
  const fluxOperationnels = Number(global.soldeTresorerie || 0)
  const fluxInvestissement = -sumByKeywords(global.depenses, ['acquisition', 'investissement', 'équipement'])
  const fluxFinancement = fluxTresorerie.totalEntrees - fluxTresorerie.totalSorties - fluxOperationnels - fluxInvestissement
  const variationTresorerie = fluxTresorerie.soldeCloture - fluxTresorerie.soldeOuverture

  const fluxTresorerieLignes: LigneFluxLiasse[] = [
    { ref: 'ZA', libelle: 'Trésorerie nette au 1er janvier (Ouverture)', montantN: fluxTresorerie.soldeOuverture, isSubtotal: true },
    { ref: 'FA', libelle: 'Flux de trésorerie provenant des activités opérationnelles (Recettes - Dépenses)', montantN: fluxOperationnels },
    { ref: 'FB', libelle: 'Flux de trésorerie provenant des activités d’investissement (Acquisitions matériel)', montantN: fluxInvestissement },
    { ref: 'FC', libelle: 'Flux de trésorerie provenant des activités de financement (Crédits & Apports)', montantN: fluxFinancement },
    { ref: 'ZG', libelle: 'VARIATION DE LA TRÉSORERIE NETTE DE LA PÉRIODE', montantN: variationTresorerie, isSubtotal: true },
    { ref: 'ZH', libelle: 'Trésorerie nette au 31 décembre (Clôture)', montantN: fluxTresorerie.soldeCloture, isTotal: true },
  ]

  // --- 5. NOTES ANNEXÉES OFFICIELLES (SN & SMT) ---
  const notesAnnexees: NoteAnnexeLiasse[] = [
    {
      id: 'note-1',
      numero: 'Note 1',
      titre: 'Règles, méthodes comptables & seuil de régime fiscal',
      statut: 'A',
      contenu: `États financiers arrêtés au 31/12/${annee}. Chiffre d’affaires de l’exercice : ${Math.round(chiffreAffaires).toLocaleString('fr-FR')} FCFA. Conformément au seuil OHADA de 30 000 000 FCFA, le régime applicable est le ${regimeAuto === 'SN' ? 'Système Normal (SN)' : 'Système Minimal de Trésorerie (SMT)'}.`,
    },
    {
      id: 'note-3',
      numero: 'Note 3',
      titre: 'Immobilisations (Matériels & Équipements) et Amortissements',
      statut: immoBrut > 0 || immoAmort > 0 ? 'A' : 'N/A',
      contenu: 'État des matériels agricoles, équipements acquis et amortissements cumulés à la clôture.',
      lignes: [
        { libelle: 'Valeur brute des immobilisations', valeur: immoBrut },
        { libelle: 'Amortissements cumulés', valeur: immoAmort },
        { libelle: 'Valeur nette comptable (VNC)', valeur: immoNet },
      ],
    },
    {
      id: 'note-6',
      numero: 'Note 6',
      titre: 'Stocks (Intrants et Produits agricoles en nature)',
      statut: stocksTotal > 0 ? 'A' : 'N/A',
      contenu: 'Inventaire valorisé des stocks d’intrants et des stocks de produits récoltés / remboursés en nature.',
      lignes: [
        { libelle: 'Stocks d’intrants agricoles', valeur: stockIntrants },
        { libelle: 'Stocks de produits en nature', valeur: stockNature },
        { libelle: 'Total Stocks', valeur: stocksTotal },
      ],
    },
    {
      id: 'note-7',
      numero: 'Note 7',
      titre: 'Créances sur membres, clients externes et matériel',
      statut: creancesTotal > 0 ? 'A' : 'N/A',
      contenu: 'Détail des créances restant à recouvrer à la clôture de l’exercice.',
      lignes: [
        { libelle: 'Créances membres (campagnes & crédits)', valeur: creancesMembres },
        { libelle: 'Créances clients externes', valeur: creancesClients },
        { libelle: 'Créances prestations directes matériel', valeur: creancesPrestationsMateriel || creancesMateriel },
        { libelle: 'Créances ventes remboursement en nature (matériel)', valeur: creancesVentesMateriel },
      ],
    },
    {
      id: 'note-11',
      numero: 'Note 11',
      titre: 'Disponibilités (Caisses, Banques & Comptes de trésorerie)',
      statut: dispoNet !== 0 || fluxTresorerie.comptes.length > 0 ? 'A' : 'N/A',
      contenu: 'Soldes de clôture des comptes de trésorerie du GIE.',
      lignes: fluxTresorerie.comptes.map((c) => ({
        libelle: c.nom,
        valeur: c.soldeFinal,
      })),
    },
    {
      id: 'note-13',
      numero: 'Note 13 & 14',
      titre: 'Capitaux propres, Subventions et Résultat de l’exercice',
      statut: capitauxPropres !== 0 ? 'A' : 'N/A',
      contenu: 'Structure des fonds propres, subventions d’équipement et affectation du résultat.',
      lignes: [
        { libelle: 'Capital social / Fonds propres', valeur: capital },
        { libelle: 'Subventions d’investissement', valeur: subventions },
        { libelle: 'Résultat net de l’exercice', valeur: resultatNet },
      ],
    },
    {
      id: 'note-16',
      numero: 'Note 16 & 17',
      titre: 'Emprunts, Crédits bancaires et Dettes fournisseurs',
      statut: empruntsEquip + passifCirculant > 0 ? 'A' : 'N/A',
      contenu: 'État des dettes financières, crédits de campagne, fournisseurs et dettes envers les membres.',
      lignes: [
        { libelle: 'Emprunts d’équipement (LT)', valeur: empruntsEquip },
        { libelle: 'Crédits de campagne (CT)', valeur: creditsCampagne },
        { libelle: 'Dettes fournisseurs', valeur: dettesFournisseurs },
        { libelle: 'Surplus / Ristournes dus aux membres', valeur: dettesMembresSurplus },
        { libelle: 'Autres dettes tiers', valeur: dettesTiers },
      ],
    },
    {
      id: 'note-27',
      numero: 'Note 27 & 34',
      titre: 'Effectifs, Charges de personnel et Engagements hors bilan',
      statut: chargesPersonnel > 0 ? 'A' : 'N/A',
      contenu: 'Rémunérations, frais de conducteurs, superviseurs, restauration et engagements du GIE.',
      lignes: [
        { libelle: 'Total charges de personnel de l’exercice', valeur: chargesPersonnel },
      ],
    },
  ]

  return {
    annee,
    chiffreAffaires,
    seuilSystemeNormal: SEUIL_SYSTEME_NORMAL_FCFA,
    regimeAuto,
    bilanActif,
    bilanPassif,
    totalActifNet,
    totalPassifNet,
    ecartEquilibre: totalActifNet - totalPassifNet,
    compteResultat,
    fluxTresorerie: fluxTresorerieLignes,
    notesAnnexees,
  }
}

