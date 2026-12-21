'use client'

import React, { useState, useMemo } from 'react'
import { Globe, Download, CheckCircle2, AlertTriangle, FileText } from 'lucide-react'
import type { SMTData } from '@/lib/smt'
import {
  buildLiasseFromSMT,
  SEUIL_SYSTEME_NORMAL_FCFA,
  type RegimeComptable,
} from '@/lib/liasse-fiscale'
import {
  LISTE_REFERENTIELS_PAYS,
  getReferentielPays,
  detecterPaysParDevise,
  type CodePays,
} from '@/lib/comptabilite/referentielsPays'
import PrintSectionButton from '@/components/PrintSectionButton'

export default function LiasseCompleteTab({
  data,
  gieName,
  devise = 'XOF',
  unite,
  locale = 'fr',
}: {
  data: SMTData
  gieName: string
  devise?: string
  unite: string
  locale?: string
}) {
  const liasse = useMemo(() => buildLiasseFromSMT(data), [data])

  const [paysActif, setPaysActif] = useState<CodePays>(() => detecterPaysParDevise(devise))
  const [regimeForce, setRegimeForce] = useState<'auto' | RegimeComptable>('auto')
  const [idFiscal, setIdFiscal] = useState<string>('')
  const [masquerNA, setMasquerNA] = useState<boolean>(true)
  const [notesStatut, setNotesStatut] = useState<Record<string, 'A' | 'N/A'>>(() => {
    const init: Record<string, 'A' | 'N/A'> = {}
    liasse.notesAnnexees.forEach((n) => {
      init[n.id] = n.statut
    })
    return init
  })

  const referentiel = getReferentielPays(paysActif)
  const regimeActif: RegimeComptable =
    regimeForce === 'auto' ? liasse.regimeAuto : regimeForce
  const isSN = regimeActif === 'SN'

  const dateLocale = locale === 'fr' ? 'fr-FR' : 'en-US'
  const fmt = (v?: number | null) => {
    if (v === undefined || v === null) return '-'
    return Math.round(Number(v)).toLocaleString(dateLocale)
  }

  const toggleNote = (id: string) => {
    setNotesStatut((prev) => ({
      ...prev,
      [id]: prev[id] === 'A' ? 'N/A' : 'A',
    }))
  }

  const handleExportCsv = () => {
    const rows: string[] = [
      `Liasse Financiere;${referentiel.nom};${isSN ? referentiel.systemeNormalLabel : referentiel.systemeSmtLabel};Exercice ${liasse.annee}`,
      `Entite;${gieName};${referentiel.labelIdFiscal};${idFiscal || '-'}`,
      `Chiffre d'affaires;${Math.round(liasse.chiffreAffaires)};Seuil SN;${SEUIL_SYSTEME_NORMAL_FCFA}`,
      '',
      'BILAN ACTIF;Ref;Libelle;Brut N;Amort N;Net N;Net N-1',
      ...liasse.bilanActif.map(
        (l) => `ACTIF;${l.ref};"${l.libelle}";${Math.round(l.brutN || 0)};${Math.round(l.amortN || 0)};${Math.round(l.netN)};${Math.round(l.netN1)}`
      ),
      '',
      'BILAN PASSIF;Ref;Libelle;Net N;Net N-1',
      ...liasse.bilanPassif.map(
        (l) => `PASSIF;${l.ref};"${l.libelle}";${Math.round(l.netN)};${Math.round(l.netN1)}`
      ),
      '',
      'COMPTE DE RESULTAT;Ref;Libelle;Montant N',
      ...liasse.compteResultat.map(
        (l) => `RESULTAT;${l.ref};"${l.libelle}";${Math.round(l.montantN)}`
      ),
      '',
      'FLUX DE TRESORERIE;Ref;Libelle;Montant N',
      ...liasse.fluxTresorerie.map(
        (l) => `TFT;${l.ref};"${l.libelle}";${Math.round(l.montantN)}`
      ),
    ]
    const blob = new Blob(['\uFEFF' + rows.join('\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `Liasse_${paysActif}_${regimeActif}_${liasse.annee}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const documentsList = isSN ? referentiel.documentsDeposesSN : referentiel.documentsDeposesSMT
  const equilibreOk = Math.abs(liasse.ecartEquilibre) < 5

  return (
    <div className="space-y-6" id="liasse-complete-print">
      {/* Barre de configuration (masquée à l'impression) */}
      <div className="rounded-xl border border-surface-border bg-surface p-4 shadow-sm space-y-4 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-primary" />
              <label htmlFor="pays-ref" className="text-xs font-semibold text-foreground">
                Référentiel / Pays :
              </label>
              <select
                id="pays-ref"
                value={paysActif}
                onChange={(e) => setPaysActif(e.target.value as CodePays)}
                className="rounded-lg border border-surface-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground"
              >
                {LISTE_REFERENTIELS_PAYS.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.drapeau} {p.nom}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="regime-sel" className="text-xs font-semibold text-foreground">
                Régime :
              </label>
              <select
                id="regime-sel"
                value={regimeForce}
                onChange={(e) => setRegimeForce(e.target.value as any)}
                className="rounded-lg border border-surface-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground"
              >
                <option value="auto">
                  Automatique ({liasse.regimeAuto === 'SN' ? 'Système Normal' : 'SMT'})
                </option>
                <option value="SN">Système Normal (Liasse complète)</option>
                <option value="SMT">Système Minimal de Trésorerie (SMT)</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-surface-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-surface"
            >
              <Download className="h-3.5 w-3.5 text-primary" />
              Export CSV
            </button>
            <PrintSectionButton sectionId="liasse-complete-print" label="Imprimer la liasse" />
          </div>
        </div>

        {/* Bandeau statut seuil 30 000 000 FCFA */}
        <div className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-2.5 text-xs ${
          isSN
            ? 'border-primary/30 bg-primary/10 text-foreground'
            : 'border-amber-500/30 bg-amber-500/10 text-foreground'
        }`}>
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-primary shrink-0" />
            <span>
              <strong>Chiffre d&apos;affaires {liasse.annee} :</strong>{' '}
              <span className="font-mono font-bold">{fmt(liasse.chiffreAffaires)} {unite}</span>
              {' '}(Seuil légal OHADA : <strong>30 000 000 FCFA</strong>) →{' '}
              <strong className={isSN ? 'text-primary' : 'text-amber-700 dark:text-amber-300'}>
                {isSN ? referentiel.systemeNormalLabel : referentiel.systemeSmtLabel}
              </strong>
            </span>
          </div>
          <div className="flex items-center gap-3">
            <input
              type="text"
              value={idFiscal}
              onChange={(e) => setIdFiscal(e.target.value)}
              placeholder={referentiel.placeholderIdFiscal}
              className="rounded border border-surface-border bg-background px-2.5 py-1 text-xs text-foreground w-48"
              title={referentiel.labelIdFiscal}
            />
            <span className={`inline-flex items-center gap-1 font-semibold ${equilibreOk ? 'text-success' : 'text-danger'}`}>
              {equilibreOk ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}
              {equilibreOk ? 'Bilan équilibré' : `Écart: ${fmt(liasse.ecartEquilibre)}`}
            </span>
          </div>
        </div>
      </div>

      {/* 1. PAGE DE GARDE / FICHE SIGNALÉTIQUE */}
      <div className="rounded-xl border border-surface-border bg-surface p-6 shadow-sm space-y-4">
        <div className="text-center border-b border-surface-border pb-4 space-y-1">
          <p className="text-[11px] font-bold uppercase tracking-wider text-foreground-muted">
            {referentiel.paysOfficiel} — {referentiel.ministere}
          </p>
          <p className="text-xs font-semibold text-primary">{referentiel.directionFiscale}</p>
          <h2 className="text-base sm:text-lg font-bold text-foreground pt-2">
            {referentiel.titres.liasse}
          </h2>
          <p className="text-xs text-foreground-muted">{referentiel.titres.sousTitreLiasse}</p>
          <div className="pt-2">
            <span className="inline-block rounded-full bg-primary/10 border border-primary/30 px-3 py-1 text-xs font-bold text-primary">
              {isSN ? referentiel.systemeNormalLabel : referentiel.systemeSmtLabel}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="space-y-1.5 rounded-lg border border-surface-border bg-background/50 p-3">
            <div><span className="text-foreground-muted">Dénomination :</span> <strong className="text-foreground">{gieName}</strong></div>
            <div><span className="text-foreground-muted">Exercice clos le :</span> <strong>31/12/{liasse.annee}</strong></div>
            <div><span className="text-foreground-muted">{referentiel.labelIdFiscal} :</span> <strong>{idFiscal || 'Non renseigné'}</strong></div>
            <div><span className="text-foreground-muted">Référentiel :</span> <strong>{referentiel.referentielComptable}</strong></div>
          </div>
          <div className="space-y-1 rounded-lg border border-surface-border bg-background/50 p-3">
            <div className="font-bold text-foreground mb-1">Documents de la liasse déposés :</div>
            <ul className="list-disc pl-4 space-y-0.5 text-foreground-muted">
              {documentsList.map((doc) => (
                <li key={doc}>{doc}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* 2. BILAN (ACTIF & PASSIF) */}
      <div className="rounded-xl border border-surface-border bg-surface shadow-sm overflow-hidden">
        <div className="bg-background/70 px-6 py-3 border-b border-surface-border flex items-center justify-between">
          <h3 className="text-sm font-bold text-foreground">{referentiel.titres.bilan}</h3>
          <span className="text-xs text-foreground-muted">Devise : {unite}</span>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-surface-border">
          {/* ACTIF */}
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-surface-border text-xs">
              <thead className="bg-background/40">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold text-foreground-muted">Réf</th>
                  <th className="px-3 py-2 text-left font-semibold text-foreground-muted">ACTIF</th>
                  {isSN && <th className="px-3 py-2 text-right font-semibold text-foreground-muted">Brut</th>}
                  {isSN && <th className="px-3 py-2 text-right font-semibold text-foreground-muted">Amort.</th>}
                  <th className="px-3 py-2 text-right font-semibold text-foreground-muted">Net {liasse.annee}</th>
                  <th className="px-3 py-2 text-right font-semibold text-foreground-muted">Net {liasse.annee - 1}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {liasse.bilanActif.map((l) => (
                  <tr
                    key={l.ref}
                    className={
                      l.isTotal
                        ? 'bg-primary/10 font-bold'
                        : l.isSubtotal
                          ? 'bg-background/60 font-semibold'
                          : ''
                    }
                  >
                    <td className="px-3 py-2 font-mono text-foreground-muted">{l.ref}</td>
                    <td className="px-3 py-2 text-foreground">{l.libelle}</td>
                    {isSN && <td className="px-3 py-2 text-right font-mono">{fmt(l.brutN)}</td>}
                    {isSN && <td className="px-3 py-2 text-right font-mono">{fmt(l.amortN)}</td>}
                    <td className="px-3 py-2 text-right font-mono text-foreground">{fmt(l.netN)}</td>
                    <td className="px-3 py-2 text-right font-mono text-foreground-muted">{fmt(l.netN1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* PASSIF */}
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-surface-border text-xs">
              <thead className="bg-background/40">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold text-foreground-muted">Réf</th>
                  <th className="px-3 py-2 text-left font-semibold text-foreground-muted">PASSIF</th>
                  <th className="px-3 py-2 text-right font-semibold text-foreground-muted">Net {liasse.annee}</th>
                  <th className="px-3 py-2 text-right font-semibold text-foreground-muted">Net {liasse.annee - 1}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {liasse.bilanPassif.map((l) => (
                  <tr
                    key={l.ref}
                    className={
                      l.isTotal
                        ? 'bg-primary/10 font-bold'
                        : l.isSubtotal
                          ? 'bg-background/60 font-semibold'
                          : ''
                    }
                  >
                    <td className="px-3 py-2 font-mono text-foreground-muted">{l.ref}</td>
                    <td className="px-3 py-2 text-foreground">{l.libelle}</td>
                    <td className="px-3 py-2 text-right font-mono text-foreground">{fmt(l.netN)}</td>
                    <td className="px-3 py-2 text-right font-mono text-foreground-muted">{fmt(l.netN1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 3. COMPTE DE RÉSULTAT */}
      <div className="rounded-xl border border-surface-border bg-surface shadow-sm overflow-hidden">
        <div className="bg-background/70 px-6 py-3 border-b border-surface-border flex items-center justify-between">
          <h3 className="text-sm font-bold text-foreground">{referentiel.titres.compteResultat}</h3>
          <span className="text-xs text-foreground-muted">Exercice {liasse.annee} ({unite})</span>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-surface-border text-xs">
            <thead className="bg-background/40">
              <tr>
                <th className="px-4 py-2 text-left font-semibold text-foreground-muted w-16">Réf</th>
                <th className="px-4 py-2 text-left font-semibold text-foreground-muted">Libellé du poste / Soldes Intermédiaires de Gestion</th>
                <th className="px-4 py-2 text-right font-semibold text-foreground-muted">Exercice {liasse.annee}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border">
              {liasse.compteResultat.map((l) => (
                <tr
                  key={l.ref}
                  className={
                    l.isTotal
                      ? 'bg-primary/10 font-bold'
                      : l.isSubtotal
                        ? 'bg-background/60 font-semibold'
                        : ''
                  }
                >
                  <td className="px-4 py-2 font-mono text-foreground-muted">{l.ref}</td>
                  <td className="px-4 py-2 text-foreground">{l.libelle}</td>
                  <td className={`px-4 py-2 text-right font-mono ${l.montantN < 0 ? 'text-danger' : 'text-foreground'}`}>
                    {fmt(l.montantN)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. TABLEAU DES FLUX DE TRÉSORERIE */}
      <div className="rounded-xl border border-surface-border bg-surface shadow-sm overflow-hidden">
        <div className="bg-background/70 px-6 py-3 border-b border-surface-border flex items-center justify-between">
          <h3 className="text-sm font-bold text-foreground">{referentiel.titres.fluxTresorerie}</h3>
          <span className="text-xs text-foreground-muted">Exercice {liasse.annee} ({unite})</span>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-surface-border text-xs">
            <thead className="bg-background/40">
              <tr>
                <th className="px-4 py-2 text-left font-semibold text-foreground-muted w-16">Réf</th>
                <th className="px-4 py-2 text-left font-semibold text-foreground-muted">Flux de trésorerie</th>
                <th className="px-4 py-2 text-right font-semibold text-foreground-muted">Montant ({unite})</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border">
              {liasse.fluxTresorerie.map((l) => (
                <tr
                  key={l.ref}
                  className={
                    l.isTotal
                      ? 'bg-primary/10 font-bold'
                      : l.isSubtotal
                        ? 'bg-background/60 font-semibold'
                        : ''
                  }
                >
                  <td className="px-4 py-2 font-mono text-foreground-muted">{l.ref}</td>
                  <td className="px-4 py-2 text-foreground">{l.libelle}</td>
                  <td className="px-4 py-2 text-right font-mono text-foreground">{fmt(l.montantN)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5. NOTES ANNEXÉES & ÉTATS COMPLÉMENTAIRES */}
      <div className="rounded-xl border border-surface-border bg-surface shadow-sm overflow-hidden">
        <div className="bg-background/70 px-6 py-3 border-b border-surface-border flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-foreground">{referentiel.titres.notesAnnexees}</h3>
          <label className="inline-flex items-center gap-2 text-xs text-foreground-muted cursor-pointer print:hidden">
            <input
              type="checkbox"
              checked={masquerNA}
              onChange={(e) => setMasquerNA(e.target.checked)}
              className="rounded border-surface-border"
            />
            Masquer les notes non applicables (N/A)
          </label>
        </div>
        <div className="divide-y divide-surface-border">
          {liasse.notesAnnexees
            .filter((n) => !masquerNA || notesStatut[n.id] !== 'N/A')
            .map((note) => {
              const st = notesStatut[note.id] || note.statut
              return (
                <div key={note.id} className="p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-bold text-foreground">
                      {note.numero} — {note.titre}
                    </h4>
                    <button
                      type="button"
                      onClick={() => toggleNote(note.id)}
                      className={`rounded px-2 py-0.5 text-[10px] font-bold border print:hidden ${
                        st === 'A'
                          ? 'bg-primary/10 text-primary border-primary/30'
                          : 'bg-background text-foreground-muted border-surface-border'
                      }`}
                    >
                      {st}
                    </button>
                  </div>
                  <p className="text-xs text-foreground-muted">{note.contenu}</p>
                  {note.lignes && note.lignes.length > 0 && (
                    <div className="rounded-lg border border-surface-border overflow-hidden mt-2">
                      <table className="min-w-full divide-y divide-surface-border text-xs">
                        <tbody className="divide-y divide-surface-border">
                          {note.lignes.map((lig) => (
                            <tr key={lig.libelle}>
                              <td className="px-3 py-1.5 text-foreground">{lig.libelle}</td>
                              <td className="px-3 py-1.5 text-right font-mono font-semibold text-foreground">
                                {fmt(lig.valeur)} {unite}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )
            })}
        </div>
      </div>

      {/* Pied de page certification */}
      <div className="rounded-xl border border-surface-border bg-surface p-4 text-xs text-foreground-muted flex flex-wrap justify-between gap-4">
        <div>
          <p className="font-semibold text-foreground">{referentiel.titres.certification}</p>
          <p>{referentiel.titres.piedPage}</p>
        </div>
        <div className="text-right">
          <p className="font-semibold text-foreground">{referentiel.titres.adminFiscale}</p>
          <p>{referentiel.centreDepot}</p>
        </div>
      </div>
    </div>
  )
}

