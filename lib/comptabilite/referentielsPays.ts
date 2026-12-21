// lib/comptabilite/referentielsPays.ts
// Référentiels comptables et fiscaux multi-pays pour la liasse des états financiers
// Supporte :
// - Sénégal / UEMOA (SYSCOHADA Révisé : Système Normal > 30M FCFA ou SMT ≤ 30M FCFA)
// - Afrique Centrale / CEMAC (SYSCOHADA Révisé CEMAC)
// - Maroc (PCGM / CGNC - DGI Maroc)
// - Mauritanie (PCGM - DGI Mauritanie)
// - Nigéria (IFRS / CAMA - FIRS)
// - Ghana (GRA / IFRS for SMEs)
// - Gambie (GRA / Companies Act / GAAP)

export type CodePays = 'SN' | 'CEMAC' | 'MA' | 'MR' | 'NG' | 'GH' | 'GM'

export interface ReferentielPaysConfig {
  code: CodePays
  nom: string
  nomCourt: string
  drapeau: string
  referentielComptable: string
  systemeNormalLabel: string
  systemeSmtLabel: string
  paysOfficiel: string
  ministere: string
  directionFiscale: string
  centreDepot: string
  labelIdFiscal: string
  placeholderIdFiscal: string
  deviseCode: string
  deviseSymbole: string
  documentsDeposesSN: string[]
  documentsDeposesSMT: string[]
  titres: {
    liasse: string
    sousTitreLiasse: string
    bilan: string
    compteResultat: string
    fluxTresorerie: string
    notesAnnexees: string
    certification: string
    adminFiscale: string
    piedPage: string
  }
}

export const REFERENTIELS_PAYS: Record<CodePays, ReferentielPaysConfig> = {
  SN: {
    code: 'SN',
    nom: 'Sénégal (UEMOA / SYSCOHADA)',
    nomCourt: 'Sénégal',
    drapeau: '🇸🇳',
    referentielComptable: 'SYSCOHADA Révisé (UEMOA)',
    systemeNormalLabel: 'SYSTÈME NORMAL (CA > 30 000 000 FCFA)',
    systemeSmtLabel: 'SYSTÈME MINIMAL DE TRÉSORERIE — SMT (CA ≤ 30 000 000 FCFA)',
    paysOfficiel: 'RÉPUBLIQUE DU SÉNÉGAL',
    ministere: 'MINISTÈRE DES FINANCES ET DU BUDGET',
    directionFiscale: 'DIRECTION GÉNÉRALE DES IMPÔTS ET DES DOMAINES (DGID)',
    centreDepot: 'CENTRE DES SERVICES FISCAUX (CSF)',
    labelIdFiscal: 'N° NINEA (Identification Fiscale)',
    placeholderIdFiscal: '00123456-2K',
    deviseCode: 'XOF',
    deviseSymbole: 'FCFA',
    documentsDeposesSN: [
      'Fiche d’identification & renseignements divers',
      'Bilan du Système Normal (Actif & Passif)',
      'Compte de Résultat du Système Normal (SIG : VA, EBE, RE, RN)',
      'Tableau des Flux de Trésorerie (TFT)',
      'Notes Annexées officielles (SYSCOHADA Système Normal)',
    ],
    documentsDeposesSMT: [
      'Fiche d’identification du GIE / Entité',
      'Bilan simplifié du Système Minimal de Trésorerie (SMT)',
      'Compte d’Exploitation SMT (Recettes, Dépenses & Résultat)',
      'État de Trésorerie & Flux SMT',
      'Notes Annexées essentielles (SMT)',
    ],
    titres: {
      liasse: 'ÉTATS FINANCIERS NORMALISÉS DU SYSTÈME COMPTABLE OHADA (SYSCOHADA)',
      sousTitreLiasse: 'Liasse Fiscale Officielle Conforme aux Normes OHADA & DGID Sénégal',
      bilan: 'BILAN NORMALISÉ SYSCOHADA (ACTIF & PASSIF)',
      compteResultat: 'COMPTE DE RÉSULTAT',
      fluxTresorerie: 'TABLEAU DES FLUX DE TRÉSORERIE (TFT)',
      notesAnnexees: 'NOTES ANNEXÉES OFFICIELLES',
      certification: 'Certification de sincérité et de régularité (DGID Sénégal)',
      adminFiscale: 'Réservé à l’Administration Fiscale (DGID Sénégal)',
      piedPage: 'Liasse Fiscale SYSCOHADA — Direction Générale des Impôts et des Domaines (Sénégal)',
    },
  },

  CEMAC: {
    code: 'CEMAC',
    nom: 'Zone CEMAC (SYSCOHADA BEAC)',
    nomCourt: 'Zone CEMAC',
    drapeau: '🇨🇲',
    referentielComptable: 'SYSCOHADA Révisé Harmonisé CEMAC',
    systemeNormalLabel: 'SYSTÈME NORMAL CEMAC (CA > 30 000 000 FCFA)',
    systemeSmtLabel: 'SYSTÈME MINIMAL DE TRÉSORERIE CEMAC (CA ≤ 30 000 000 FCFA)',
    paysOfficiel: 'COMMUNAUTÉ ÉCONOMIQUE ET MONÉTAIRE DE L’AFRIQUE CENTRALE (CEMAC)',
    ministere: 'MINISTÈRE DES FINANCES ET DU BUDGET',
    directionFiscale: 'DIRECTION GÉNÉRALE DES IMPÔTS (DGI / CEMAC)',
    centreDepot: 'CENTRE DES IMPÔTS / DIRECTION DES MOYENNES ENTREPRISES',
    labelIdFiscal: 'N° NIU (Numéro d’Identifiant Unique)',
    placeholderIdFiscal: 'M012345678901A',
    deviseCode: 'XAF',
    deviseSymbole: 'FCFA',
    documentsDeposesSN: [
      'Fiche de Déclaration Statistique et Fiscale (DSF / DGI)',
      'Bilan Normalisé SYSCOHADA CEMAC (Actif & Passif)',
      'Compte de Résultat d’Exploitation & HAO',
      'Tableau des Flux de Trésorerie Harmonisé CEMAC',
      'Notes Annexées DSF CEMAC',
    ],
    documentsDeposesSMT: [
      'Fiche de Déclaration Simplifiée (SMT CEMAC)',
      'Bilan SMT CEMAC (Actif & Passif)',
      'Compte de Résultat / Exploitation SMT',
      'État de Trésorerie SMT',
      'Notes Annexées SMT CEMAC',
    ],
    titres: {
      liasse: 'ÉTATS FINANCIERS ET DÉCLARATION STATISTIQUE ET FISCALE (DSF / SYSCOHADA CEMAC)',
      sousTitreLiasse: 'Conforme aux Actes Uniformes OHADA et au Code Général des Impôts CEMAC',
      bilan: 'BILAN RÉVISÉ CEMAC / SYSCOHADA',
      compteResultat: 'COMPTE DE RÉSULTAT CEMAC',
      fluxTresorerie: 'TABLEAU DES FLUX DE TRÉSORERIE (TFT)',
      notesAnnexees: 'NOTES ANNEXÉES DSF CEMAC',
      certification: 'Attestation de conformité des états financiers (DGI CEMAC)',
      adminFiscale: 'Réservé aux Services Fiscaux (DGI CEMAC)',
      piedPage: 'Déclaration Statistique et Fiscale (DSF) — Zone CEMAC / OHADA',
    },
  },

  MA: {
    code: 'MA',
    nom: 'Maroc (PCGM / CGNC / DGI)',
    nomCourt: 'Maroc',
    drapeau: '🇲🇦',
    referentielComptable: 'Code Général de Normalisation Comptable (PCGM / CGNC)',
    systemeNormalLabel: 'MODÈLE NORMAL MAROCAIN (PCGM / CGNC)',
    systemeSmtLabel: 'MODÈLE SIMPLIFIÉ MAROCAIN (PCGM / CGNC)',
    paysOfficiel: 'ROYAUME DU MAROC',
    ministere: 'MINISTÈRE DE L’ÉCONOMIE ET DES FINANCES',
    directionFiscale: 'DIRECTION GÉNÉRALE DES IMPÔTS (DGI MAROC)',
    centreDepot: 'DIRECTION RÉGIONALE DES IMPÔTS',
    labelIdFiscal: 'ICE (Identifiant Commun de l’Entreprise) & IF',
    placeholderIdFiscal: '001234567000089 / IF: 40123456',
    deviseCode: 'MAD',
    deviseSymbole: 'DH',
    documentsDeposesSN: [
      'Bilan Normalisé (Actif & Passif - Modèle Normal Marocain)',
      'Compte de Produits et Charges (CPC)',
      'État des Soldes de Gestion (ESG - Formation du Résultat & CAF)',
      'Tableau de Financement de l’Exercice',
      'État des Informations Complémentaires (ETIC - Modèle Normal)',
    ],
    documentsDeposesSMT: [
      'Bilan Simplifié (Modèle Simplifié Marocain)',
      'Compte de Produits et Charges Simplifié (CPC)',
      'État de Trésorerie',
      'État des Informations Complémentaires Simplifié (ETIC)',
    ],
    titres: {
      liasse: 'LIASSE FISCALE OFFICIELLE DU ROYAUME DU MAROC (PCGM / CGNC)',
      sousTitreLiasse: 'Conforme au Code Général des Impôts & au Plan Comptable Général Marocain',
      bilan: 'BILAN (PCGM MAROCAIN - ACTIF / PASSIF)',
      compteResultat: 'COMPTE DE PRODUITS ET CHARGES (CPC - HORS TAXES)',
      fluxTresorerie: 'TABLEAU DE FINANCEMENT DE L’EXERCICE (EMPLOIS & RESSOURCES)',
      notesAnnexees: 'ÉTAT DES INFORMATIONS COMPLÉMENTAIRES (ETIC MAROC)',
      certification: 'Attestation de sincérité et visa (DGI Maroc)',
      adminFiscale: 'Réservé à l’Administration Fiscale (DGI Maroc)',
      piedPage: 'Liasse Fiscale Officielle — Direction Générale des Impôts (Royaume du Maroc)',
    },
  },

  MR: {
    code: 'MR',
    nom: 'Mauritanie (PCGM / DGI)',
    nomCourt: 'Mauritanie',
    drapeau: '🇲🇷',
    referentielComptable: 'Plan Comptable Général Mauritanien (PCGM)',
    systemeNormalLabel: 'SYSTÈME GÉNÉRAL MAURITANIEN (PCGM)',
    systemeSmtLabel: 'SYSTÈME SIMPLIFIÉ DE TRÉSORERIE MAURITANIEN',
    paysOfficiel: 'RÉPUBLIQUE ISLAMIQUE DE MAURITANIE',
    ministere: 'MINISTÈRE DES FINANCES',
    directionFiscale: 'DIRECTION GÉNÉRALE DES IMPÔTS (DGI MAURITANIE)',
    centreDepot: 'DIRECTION DES GRANDES ET MOYENNES ENTREPRISES (DGE / DME)',
    labelIdFiscal: 'NIF (Numéro d’Identification Fiscale)',
    placeholderIdFiscal: '00123456-MR',
    deviseCode: 'MRU',
    deviseSymbole: 'MRU',
    documentsDeposesSN: [
      'Fiche Signalétique de l’Entreprise (DGI Mauritanie)',
      'Bilan Général Mauritanien (Actif & Passif)',
      'Compte d’Exploitation Générale et de Pertes & Profits',
      'Tableau des Flux Financiers et Trésorerie',
      'Annexes Légales et Relevé des Amortissements & Provisions',
    ],
    documentsDeposesSMT: [
      'Fiche Signalétique Simplifiée (DGI Mauritanie)',
      'Bilan Simplifié (PCGM Mauritanie)',
      'Compte d’Exploitation Simplifié',
      'Annexes Essentielles (DGI Mauritanie)',
    ],
    titres: {
      liasse: 'DÉCLARATION FISCALE ET ÉTATS FINANCIERS DE MAURITANIE (PCGM)',
      sousTitreLiasse: 'Conforme au Plan Comptable Général Mauritanien & au Code Général des Impôts',
      bilan: 'BILAN GÉNÉRAL (PCGM MAURITANIE)',
      compteResultat: 'COMPTE D’EXPLOITATION GÉNÉRALE & RÉSULTAT',
      fluxTresorerie: 'TABLEAU DES FLUX FINANCIERS & TRÉSORERIE',
      notesAnnexees: 'ANNEXES STATISTIQUES ET FISCALES (DGI MAURITANIE)',
      certification: 'Visa fiscal et certification (DGI Mauritanie)',
      adminFiscale: 'Réservé à la Direction Générale des Impôts (Mauritanie)',
      piedPage: 'Liasse Fiscale Annuelle — Direction Générale des Impôts (Mauritanie)',
    },
  },

  NG: {
    code: 'NG',
    nom: 'Nigeria (IFRS / CAMA / FIRS)',
    nomCourt: 'Nigeria',
    drapeau: '🇳🇬',
    referentielComptable: 'IFRS / Companies and Allied Matters Act (CAMA 2020)',
    systemeNormalLabel: 'FULL IFRS / CAMA 2020 REPORTING',
    systemeSmtLabel: 'IFRS FOR SMEs / MICRO-ENTITY CASH BASIS',
    paysOfficiel: 'FEDERAL REPUBLIC OF NIGERIA',
    ministere: 'FEDERAL MINISTRY OF FINANCE, BUDGET AND NATIONAL PLANNING',
    directionFiscale: 'FEDERAL INLAND REVENUE SERVICE (FIRS)',
    centreDepot: 'LARGE / MEDIUM TAXPAYERS OFFICE',
    labelIdFiscal: 'TIN (Taxpayer Identification Number) & RC Number',
    placeholderIdFiscal: 'TIN: 20123456-0001 / RC: 1234567',
    deviseCode: 'NGN',
    deviseSymbole: '₦',
    documentsDeposesSN: [
      'Statement of Financial Position (Balance Sheet under IFRS)',
      'Statement of Profit or Loss and Other Comprehensive Income',
      'Statement of Cash Flows (Direct / Indirect Method)',
      'Notes to the Financial Statements and Significant Accounting Policies',
    ],
    documentsDeposesSMT: [
      'Simplified Statement of Financial Position (IFRS for SMEs)',
      'Income & Expenditure Account',
      'Cash Flow Summary',
      'Explanatory Notes to the Accounts',
    ],
    titres: {
      liasse: 'ANNUAL FINANCIAL STATEMENTS & TAX FILING (IFRS / CAMA)',
      sousTitreLiasse: 'Prepared in Accordance with International Financial Reporting Standards & FIRS Requirements',
      bilan: 'STATEMENT OF FINANCIAL POSITION (ASSETS & LIABILITIES)',
      compteResultat: 'STATEMENT OF PROFIT OR LOSS AND OTHER COMPREHENSIVE INCOME',
      fluxTresorerie: 'STATEMENT OF CASH FLOWS',
      notesAnnexees: 'NOTES TO THE FINANCIAL STATEMENTS (IFRS DISCLOSURES)',
      certification: 'Director’s Report & Independent Auditor’s Certification',
      adminFiscale: 'Official Stamp & Acknowledgment (Federal Inland Revenue Service)',
      piedPage: 'Annual Financial Statements — Federal Inland Revenue Service (Nigeria)',
    },
  },

  GH: {
    code: 'GH',
    nom: 'Ghana (GRA / IFRS for SMEs)',
    nomCourt: 'Ghana',
    drapeau: '🇬🇭',
    referentielComptable: 'Ghana Accounting Standards / IFRS for SMEs',
    systemeNormalLabel: 'GHANA NATIONAL STANDARDS / FULL IFRS',
    systemeSmtLabel: 'IFRS FOR SMEs / SIMPLIFIED CASH REPORTING',
    paysOfficiel: 'REPUBLIC OF GHANA',
    ministere: 'MINISTRY OF FINANCE AND ECONOMIC PLANNING',
    directionFiscale: 'GHANA REVENUE AUTHORITY (GRA)',
    centreDepot: 'LARGE / MEDIUM TAXPAYER OFFICE',
    labelIdFiscal: 'TIN / Ghana Card PIN & RGD Reg. No.',
    placeholderIdFiscal: 'GHA-001234567-8 / TIN: C0001234567',
    deviseCode: 'GHS',
    deviseSymbole: 'GH₵',
    documentsDeposesSN: [
      'Statement of Financial Position (Balance Sheet)',
      'Statement of Comprehensive Income (Profit and Loss Account)',
      'Statement of Cash Flows',
      'Explanatory Notes and Accounting Policies (GRA Returns)',
    ],
    documentsDeposesSMT: [
      'Simplified Balance Sheet (GRA)',
      'Income & Expenditure Statement',
      'Cash Flow Summary',
      'Explanatory Notes (GRA)',
    ],
    titres: {
      liasse: 'ANNUAL FINANCIAL STATEMENTS & TAX RETURN (GRA / IFRS)',
      sousTitreLiasse: 'Conforming to Ghana Revenue Authority (GRA) Guidelines & Companies Act 2019 (Act 992)',
      bilan: 'STATEMENT OF FINANCIAL POSITION',
      compteResultat: 'STATEMENT OF COMPREHENSIVE INCOME',
      fluxTresorerie: 'STATEMENT OF CASH FLOWS',
      notesAnnexees: 'EXPLANATORY NOTES TO THE FINANCIAL STATEMENTS',
      certification: 'Certification of True and Fair View by Directors and Auditors',
      adminFiscale: 'For Official Use Only (Ghana Revenue Authority)',
      piedPage: 'Annual Tax Returns & Accounts — Ghana Revenue Authority',
    },
  },

  GM: {
    code: 'GM',
    nom: 'The Gambia (GRA / Companies Act)',
    nomCourt: 'The Gambia',
    drapeau: '🇬🇲',
    referentielComptable: 'Gambia Companies Act 2013 / GRA Financial Guidelines',
    systemeNormalLabel: 'GRA STANDARD FINANCIAL REPORTING',
    systemeSmtLabel: 'GRA SIMPLIFIED SME / CASH REPORTING',
    paysOfficiel: 'REPUBLIC OF THE GAMBIA',
    ministere: 'MINISTRY OF FINANCE AND ECONOMIC AFFAIRS (MOFEA)',
    directionFiscale: 'GAMBIA REVENUE AUTHORITY (GRA)',
    centreDepot: 'LARGE & MEDIUM TAXPAYERS OFFICE (KANIFING / BANJUL)',
    labelIdFiscal: 'TIN (Tax Identification Number) & Business Reg.',
    placeholderIdFiscal: 'TIN: 1002345678',
    deviseCode: 'GMD',
    deviseSymbole: 'D',
    documentsDeposesSN: [
      'Balance Sheet (Financial Position as at Year End)',
      'Profit and Loss Account (Income Statement)',
      'Cash Flow Statement for the Period',
      'Notes and Accounting Policies Submitted to GRA',
    ],
    documentsDeposesSMT: [
      'Simplified Balance Sheet (GRA)',
      'Simplified Income & Expenditure Account',
      'Cash Flow Summary',
      'Notes to the Accounts (GRA)',
    ],
    titres: {
      liasse: 'ANNUAL FINANCIAL STATEMENTS & CORPORATE TAX RETURN (GRA)',
      sousTitreLiasse: 'In Accordance with the Companies Act 2013 & Gambia Revenue Authority Regulations',
      bilan: 'BALANCE SHEET (ASSETS, CAPITAL & LIABILITIES)',
      compteResultat: 'PROFIT AND LOSS ACCOUNT',
      fluxTresorerie: 'CASH FLOW STATEMENT',
      notesAnnexees: 'NOTES TO THE ACCOUNTS & TAX SCHEDULES',
      certification: 'Board of Directors Approval and Certification',
      adminFiscale: 'Received and Verified by Gambia Revenue Authority (GRA)',
      piedPage: 'Annual Tax Return & Financial Statements — Gambia Revenue Authority',
    },
  },
}

export const LISTE_REFERENTIELS_PAYS = Object.values(REFERENTIELS_PAYS)

export function getReferentielPays(code?: string): ReferentielPaysConfig {
  if (!code) return REFERENTIELS_PAYS.SN
  const upper = code.toUpperCase() as CodePays
  return REFERENTIELS_PAYS[upper] || REFERENTIELS_PAYS.SN
}

export function detecterPaysParDevise(devise?: string): CodePays {
  if (!devise) return 'SN'
  const d = devise.toUpperCase().trim()
  if (d === 'MAD' || d === 'DH') return 'MA'
  if (d === 'MRU') return 'MR'
  if (d === 'NGN' || d === '₦') return 'NG'
  if (d === 'GHS' || d === 'GH₵') return 'GH'
  if (d === 'GMD' || d === 'D') return 'GM'
  if (d === 'XAF') return 'CEMAC'
  return 'SN'
}

