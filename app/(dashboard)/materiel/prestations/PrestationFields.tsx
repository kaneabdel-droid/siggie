'use client'

import { useEffect, useRef, useState } from 'react'
import { MapPin } from 'lucide-react'
import { CampagneBudgetSelect, TypesBudgetDatalist, type ContexteBudgetMateriel } from '../BudgetCampagneChamps'

export type ProduitMateriel = { id: string; nom: string; unite: string; variete_obligatoire: boolean }

const champ =
  'mt-1 block w-full min-w-0 max-w-full rounded-md border border-surface-border bg-background px-3 py-2 text-foreground shadow-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary sm:text-sm'
const etiquette = 'block break-words text-sm font-medium text-foreground'
const section = 'min-w-0 space-y-4 rounded-md border border-surface-border p-3'
const titreSection = 'text-xs font-semibold uppercase tracking-wider text-foreground-muted'

function arrondi(n: number) {
  return Math.round(n * 100) / 100
}

/**
 * Champs du pointage d'une prestation : unité (ha, h, sacs ou autre), quantité traitée, client et téléphone,
 * quantité obtenue avec produit et variété (obligatoire selon le produit), paiement en argent ou en part de récolte.
 */
export default function PrestationFields({
  prestation,
  materiels,
  produits,
  varietes,
  budget,
  dict,
}: {
  prestation?: any
  materiels: any[]
  produits: ProduitMateriel[]
  varietes: Record<string, string[]>
  budget: ContexteBudgetMateriel
  dict: any
}) {
  const t = dict.materiel_pages.prestations.form
  const p = prestation ?? {}
  const membres = budget.membres ?? []
  const clients = budget.clients ?? []

  // Détection initiale du type de bénéficiaire (membre ou client externe)
  const initialMatchedMembre =
    p.membre_id
      ? membres.find((m) => m.id === p.membre_id)
      : p.client_nom
        ? membres.find((m) => `${m.prenom} ${m.nom}`.trim().toLowerCase() === String(p.client_nom).trim().toLowerCase())
        : undefined

  const initialMatchedClient =
    !initialMatchedMembre && p.client_id
      ? clients.find((c) => c.id === p.client_id)
      : !initialMatchedMembre && p.client_nom
        ? clients.find((c) => c.nom.trim().toLowerCase() === String(p.client_nom).trim().toLowerCase())
        : undefined

  const [tiersType, setTiersType] = useState<'membre' | 'client'>(
    p.tiers_type === 'membre' || initialMatchedMembre ? 'membre' : 'client'
  )
  const [membreId, setMembreId] = useState<string>(p.membre_id ?? initialMatchedMembre?.id ?? '')
  const [clientId, setClientId] = useState<string>(
    p.client_id ?? initialMatchedClient?.id ?? (p.client_nom && !initialMatchedMembre ? '__new__' : '')
  )
  const [clientNom, setClientNom] = useState<string>(p.client_nom ?? '')
  const [clientTel, setClientTel] = useState<string>(p.client_telephone ?? '')

  const [unite, setUnite] = useState<string>(p.unite ?? 'ha')
  const [quantite, setQuantite] = useState<string>(p.quantite_traitee ? String(p.quantite_traitee) : p.superficie ? String(p.superficie) : '')
  const [produitId, setProduitId] = useState<string>(p.produit_id ?? '')
  const [obtenue, setObtenue] = useState<string>(p.quantite_obtenue != null ? String(p.quantite_obtenue) : '')
  const [uniteObtenue, setUniteObtenue] = useState<string>(p.unite_obtenue ?? 'sac')
  const [mode, setMode] = useState<string>(p.mode_paiement ?? 'especes')
  const [tarif, setTarif] = useState<string>(p.tarif_unitaire != null ? String(p.tarif_unitaire) : '')
  const [taux, setTaux] = useState<string>(p.taux_part != null ? String(p.taux_part) : '')
  const [prixPart, setPrixPart] = useState<string>(p.prix_unitaire_part != null ? String(p.prix_unitaire_part) : '')
  const [montant, setMontant] = useState<string>(p.montant_facture != null ? String(p.montant_facture) : '')
  const [latitude, setLatitude] = useState<string>(p.latitude != null ? String(p.latitude) : '')
  const [longitude, setLongitude] = useState<string>(p.longitude != null ? String(p.longitude) : '')
  const [geoLoading, setGeoLoading] = useState(false)
  const [geoAccuracy, setGeoAccuracy] = useState<number | null>(null)
  const [geoError, setGeoError] = useState<string | null>(null)
  const [mapsInput, setMapsInput] = useState<string>('')
  const watchIdRef = useRef<number | null>(null)

  function appliquerLienOuCoordonnees(val: string) {
    setMapsInput(val)
    const m =
      val.match(/[?&](?:q|ll|query|center)=([+-]?\d+(?:\.\d+)?)\s*,\s*([+-]?\d+(?:\.\d+)?)/i) ||
      val.match(/@([+-]?\d+(?:\.\d+)?)\s*,\s*([+-]?\d+(?:\.\d+)?)/) ||
      val.match(/([+-]?\d{1,2}\.\d+)\s*[,;\s]\s*([+-]?\d{1,3}\.\d+)/)
    if (m) {
      const lat = Number(m[1])
      const lon = Number(m[2])
      if (lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180) {
        setLatitude(lat.toFixed(7))
        setLongitude(lon.toFixed(7))
        setGeoAccuracy(null)
        setGeoError(null)
      }
    }
  }
  const geoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const bestAccuracyRef = useRef<number>(Infinity)

  function arreterAcquisitionGps() {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current)
      watchIdRef.current = null
    }
    if (geoTimerRef.current !== null) {
      clearTimeout(geoTimerRef.current)
      geoTimerRef.current = null
    }
    setGeoLoading(false)
  }

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current)
      }
      if (geoTimerRef.current !== null) {
        clearTimeout(geoTimerRef.current)
      }
    }
  }, [])

  function capturerPosition() {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoError('La géolocalisation n’est pas prise en charge par ce navigateur.')
      return
    }
    arreterAcquisitionGps()
    setGeoLoading(true)
    setGeoError(null)
    setGeoAccuracy(null)
    bestAccuracyRef.current = Infinity

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const acc = Math.round(pos.coords.accuracy)
        if (acc <= bestAccuracyRef.current) {
          bestAccuracyRef.current = acc
          setLatitude(pos.coords.latitude.toFixed(7))
          setLongitude(pos.coords.longitude.toFixed(7))
          setGeoAccuracy(acc)
        }
        // Verrouillage haute précision atteint (<= 10 m)
        if (acc <= 10) {
          arreterAcquisitionGps()
        }
      },
      (err) => {
        if (bestAccuracyRef.current === Infinity) {
          if (err.code === 1) {
            setGeoError('Permission GPS refusée. Autorisez la localisation dans votre navigateur.')
          } else if (err.code === 2) {
            setGeoError('Signal GPS indisponible. Vérifiez que la localisation de l’appareil est activée.')
          } else if (err.code === 3) {
            setGeoError('Délai dépassé lors de la recherche GPS. Réessayez en extérieur.')
          } else {
            setGeoError(err.message || 'Impossible de récupérer la position GPS.')
          }
        }
        arreterAcquisitionGps()
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 }
    )

    // Affinage sur 10 secondes max puis conservation de la meilleure mesure
    geoTimerRef.current = setTimeout(() => {
      arreterAcquisitionGps()
    }, 10000)
  }

  const produit = produits.find((x) => x.id === produitId)
  const part = mode === 'part_recolte' && obtenue && taux ? arrondi((Number(obtenue) * Number(taux)) / 100) : null

  // Montant proposé : quantité × tarif, ou part de récolte × valeur unitaire. Le pointeur peut le corriger.
  function proposer(next: { quantite?: string; tarif?: string; obtenue?: string; taux?: string; prixPart?: string; mode?: string }) {
    const m = next.mode ?? mode
    if (m === 'especes') {
      const q = Number(next.quantite ?? quantite)
      const tf = next.tarif ?? tarif
      if (tf && q) setMontant(String(Math.round(q * Number(tf))))
    } else {
      const o = Number(next.obtenue ?? obtenue)
      const tx = Number(next.taux ?? taux)
      const px = next.prixPart ?? prixPart
      if (px && o && tx) setMontant(String(Math.round(((o * tx) / 100) * Number(px))))
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 [&>*]:min-w-0">
        <div>
          <label htmlFor="materiel_id" className={etiquette}>{t.equipment_label}</label>
          <select name="materiel_id" id="materiel_id" required defaultValue={p.materiel_id ?? ''} className={champ}>
            <option value="">{t.select_machine}</option>
            {materiels.map((mat) => (
              <option key={mat.id} value={mat.id}>{mat.nom}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="date_prestation" className={etiquette}>{t.date_label}</label>
          <input type="date" name="date_prestation" id="date_prestation" required defaultValue={p.date_prestation ?? ''} className={champ} />
        </div>
        <div className="sm:col-span-2">
          <CampagneBudgetSelect budget={budget} defaultValue={prestation ? p.campagne_id ?? null : undefined} dict={dict} />
        </div>
      </div>

      <fieldset className={section}>
        <legend className={titreSection}>{t.section_client} (Membre ou Client)</legend>
        <div className="flex flex-wrap gap-4 pb-1">
          <label className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
            <input
              type="radio"
              name="tiers_type"
              value="membre"
              checked={tiersType === 'membre'}
              onChange={() => {
                setTiersType('membre')
                if (membreId) {
                  const m = membres.find((x) => x.id === membreId)
                  if (m) {
                    setClientNom(`${m.prenom} ${m.nom}`.trim())
                    if (m.telephone) setClientTel(m.telephone)
                  }
                }
              }}
              className="text-primary focus:ring-primary"
            />
            <span className="font-medium">Membre du GIE</span>
            <span className="text-xs text-foreground-muted">(intégré au Relevé Membre)</span>
          </label>
          <label className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
            <input
              type="radio"
              name="tiers_type"
              value="client"
              checked={tiersType === 'client'}
              onChange={() => {
                setTiersType('client')
                if (clientId && clientId !== '__new__') {
                  const c = clients.find((x) => x.id === clientId)
                  if (c) {
                    setClientNom(c.nom)
                    if (c.telephone) setClientTel(c.telephone)
                  }
                }
              }}
              className="text-primary focus:ring-primary"
            />
            <span className="font-medium">Client externe</span>
            <span className="text-xs text-foreground-muted">(intégré au Relevé Client)</span>
          </label>
        </div>

        {tiersType === 'membre' ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 [&>*]:min-w-0">
            <div>
              <label htmlFor="membre_id" className={etiquette}>Membre du GIE *</label>
              <select
                name="membre_id"
                id="membre_id"
                required
                value={membreId}
                onChange={(e) => {
                  const id = e.target.value
                  setMembreId(id)
                  const m = membres.find((x) => x.id === id)
                  if (m) {
                    setClientNom(`${m.prenom} ${m.nom}`.trim())
                    setClientTel(m.telephone ?? '')
                  }
                }}
                className={champ}
              >
                <option value="">— Sélectionner un membre —</option>
                {membres.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.prenom} {m.nom} {m.code_membre ? `[${m.code_membre}]` : ''}
                  </option>
                ))}
              </select>
              <input type="hidden" name="client_nom" value={clientNom} />
            </div>
            <div>
              <label htmlFor="client_telephone" className={etiquette}>{t.phone_label}</label>
              <input
                type="tel"
                name="client_telephone"
                id="client_telephone"
                inputMode="tel"
                autoComplete="off"
                placeholder={t.phone_placeholder}
                value={clientTel}
                onChange={(e) => setClientTel(e.target.value)}
                className={champ}
                dir="ltr"
              />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 [&>*]:min-w-0">
            <div>
              <label htmlFor="client_id" className={etiquette}>Client externe *</label>
              <select
                name="client_id"
                id="client_id"
                value={clientId}
                onChange={(e) => {
                  const val = e.target.value
                  setClientId(val)
                  if (val && val !== '__new__') {
                    const c = clients.find((x) => x.id === val)
                    if (c) {
                      setClientNom(c.nom)
                      setClientTel(c.telephone ?? '')
                    }
                  } else if (val === '__new__') {
                    setClientNom('')
                  }
                }}
                className={champ}
              >
                <option value="__new__">+ Nouveau client / Saisie libre</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>{c.nom}</option>
                ))}
              </select>
              {(clientId === '__new__' || !clientId) ? (
                <div className="mt-2">
                  <input
                    type="text"
                    name="client_nom"
                    id="client_nom"
                    required
                    placeholder="Nom complet du client externe *"
                    value={clientNom}
                    onChange={(e) => setClientNom(e.target.value)}
                    className={champ}
                  />
                </div>
              ) : (
                <input type="hidden" name="client_nom" value={clientNom} />
              )}
            </div>
            <div>
              <label htmlFor="client_telephone" className={etiquette}>{t.phone_label} *</label>
              <input
                type="tel"
                name="client_telephone"
                id="client_telephone"
                required
                inputMode="tel"
                autoComplete="off"
                placeholder={t.phone_placeholder}
                value={clientTel}
                onChange={(e) => setClientTel(e.target.value)}
                className={champ}
                dir="ltr"
              />
            </div>
          </div>
        )}
      </fieldset>

      <fieldset className={section}>
        <legend className={titreSection}>{t.section_work}</legend>
        <div>
          <label htmlFor="type_prestation" className={etiquette}>{t.type_label}</label>
          <input type="text" name="type_prestation" id="type_prestation" list="types-budget-recette" placeholder={t.type_placeholder} required defaultValue={p.type_prestation ?? ''} className={champ} />
          <TypesBudgetDatalist id="types-budget-recette" types={budget.typesRecette} />
          <p className="mt-1 text-xs text-foreground-muted">{dict.materiel_pages.budget.type_hint}</p>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 [&>*]:min-w-0">
          <div>
            <label htmlFor="unite" className={etiquette}>{t.unit_label}</label>
            <select name="unite" id="unite" value={unite} onChange={(e) => setUnite(e.target.value)} className={champ}>
              {(['ha', 'h', 'sac', 'autre'] as const).map((u) => (
                <option key={u} value={u}>{t.unit_options[u]}</option>
              ))}
            </select>
          </div>
          {unite === 'autre' && (
            <div>
              <label htmlFor="unite_autre" className={etiquette}>{t.unit_other_label}</label>
              <input type="text" name="unite_autre" id="unite_autre" required placeholder={t.unit_other_placeholder} defaultValue={p.unite_autre ?? ''} className={champ} />
            </div>
          )}
          <div>
            <label htmlFor="quantite_traitee" className={etiquette}>{t.qty_labels[unite]}</label>
            <input
              type="number"
              name="quantite_traitee"
              id="quantite_traitee"
              required
              min="0.01"
              step="any"
              inputMode="decimal"
              value={quantite}
              onChange={(e) => {
                setQuantite(e.target.value)
                proposer({ quantite: e.target.value })
              }}
              className={champ}
            />
          </div>
        </div>
      </fieldset>

      <fieldset className={section}>
        <legend className={titreSection}>{t.section_output}</legend>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 [&>*]:min-w-0">
          <div>
            <label htmlFor="produit_id" className={etiquette}>{t.product_label}</label>
            <select
              name="produit_id"
              id="produit_id"
              value={produitId}
              onChange={(e) => {
                setProduitId(e.target.value)
                const choisi = produits.find((x) => x.id === e.target.value)
                if (choisi) setUniteObtenue(choisi.unite)
              }}
              className={champ}
            >
              <option value="">{t.no_product}</option>
              {produits.map((x) => (
                <option key={x.id} value={x.id}>{x.nom}</option>
              ))}
            </select>
          </div>
          {produit && (
            <div>
              <label htmlFor="variete" className={etiquette}>
                {t.variety_label}
                {produit.variete_obligatoire && <span className="font-normal text-foreground-muted"> * ({t.variety_required_hint})</span>}
              </label>
              <input
                type="text"
                name="variete"
                id="variete"
                required={produit.variete_obligatoire}
                list="varietes-pointees"
                defaultValue={p.produit_id === produit.id ? p.variete ?? '' : ''}
                key={produit.id}
                className={champ}
              />
              <datalist id="varietes-pointees">
                {(varietes[produit.id] ?? []).map((v) => (
                  <option key={v} value={v} />
                ))}
              </datalist>
            </div>
          )}
          <div>
            <label htmlFor="quantite_obtenue" className={etiquette}>
              {t.obtained_label}
              {mode === 'part_recolte' && ' *'}
            </label>
            <input
              type="number"
              name="quantite_obtenue"
              id="quantite_obtenue"
              min="0"
              step="any"
              inputMode="decimal"
              required={mode === 'part_recolte'}
              value={obtenue}
              onChange={(e) => {
                setObtenue(e.target.value)
                proposer({ obtenue: e.target.value })
              }}
              className={champ}
            />
          </div>
          <div>
            <label htmlFor="unite_obtenue" className={etiquette}>{t.obtained_unit_label}</label>
            <input type="text" name="unite_obtenue" id="unite_obtenue" value={uniteObtenue} onChange={(e) => setUniteObtenue(e.target.value)} className={champ} />
          </div>
        </div>
      </fieldset>

      <fieldset className={section}>
        <legend className={titreSection}>{t.section_payment}</legend>
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:gap-x-6">
          {(['especes', 'part_recolte'] as const).map((m) => (
            <label key={m} className="flex items-start gap-2 text-sm text-foreground">
              <input
                type="radio"
                name="mode_paiement"
                value={m}
                checked={mode === m}
                onChange={() => {
                  setMode(m)
                  proposer({ mode: m })
                }}
                className="mt-0.5 shrink-0 text-primary focus:ring-primary"
              />
              {m === 'especes' ? t.payment_cash : t.payment_share}
            </label>
          ))}
        </div>

        {mode === 'especes' ? (
          <div>
            <label htmlFor="tarif_unitaire" className={etiquette}>{t.rate_label}</label>
            <input
              type="number"
              name="tarif_unitaire"
              id="tarif_unitaire"
              min="0"
              inputMode="decimal"
              value={tarif}
              onChange={(e) => {
                setTarif(e.target.value)
                proposer({ tarif: e.target.value })
              }}
              className={champ}
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 [&>*]:min-w-0">
            <div>
              <label htmlFor="taux_part" className={etiquette}>{t.share_rate_label} *</label>
              <input
                type="number"
                name="taux_part"
                id="taux_part"
                required
                min="0.01"
                max="100"
                step="any"
                inputMode="decimal"
                value={taux}
                onChange={(e) => {
                  setTaux(e.target.value)
                  proposer({ taux: e.target.value })
                }}
                className={champ}
              />
            </div>
            <div>
              <label htmlFor="prix_unitaire_part" className={etiquette}>{t.share_price_label}</label>
              <input
                type="number"
                name="prix_unitaire_part"
                id="prix_unitaire_part"
                min="0"
                inputMode="decimal"
                value={prixPart}
                onChange={(e) => {
                  setPrixPart(e.target.value)
                  proposer({ prixPart: e.target.value })
                }}
                className={champ}
              />
            </div>
            {part !== null && (
              <p className="sm:col-span-2 rounded-md bg-background px-3 py-2 text-sm text-foreground">
                {t.share_qty} : <span className="font-semibold">{part.toLocaleString()} {uniteObtenue}</span>
              </p>
            )}
          </div>
        )}

        <div>
          <label htmlFor="montant_facture" className={etiquette}>{t.amount_label}</label>
          <input
            type="number"
            name="montant_facture"
            id="montant_facture"
            min="0"
            step="any"
            required
            inputMode="decimal"
            value={montant}
            onChange={(e) => setMontant(e.target.value)}
            className={champ}
          />
          <p className="mt-1 text-xs text-foreground-muted">{t.amount_auto_hint}</p>
        </div>
      </fieldset>

      <fieldset className={section}>
        <legend className={titreSection}>Géolocalisation de la parcelle / prestation (GPS)</legend>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={capturerPosition}
              disabled={geoLoading}
              className="inline-flex items-center gap-1.5 rounded-md border border-primary/40 bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/20 disabled:opacity-50"
            >
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              {geoLoading
                ? geoAccuracy !== null
                  ? `Affinage GPS (±${geoAccuracy} m)...`
                  : 'Acquisition GPS haute précision...'
                : 'Capturer ma position GPS'}
            </button>
            {geoLoading && geoAccuracy !== null && (
              <button
                type="button"
                onClick={arreterAcquisitionGps}
                className="rounded-md border border-surface-border bg-surface px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-background"
              >
                Valider (±{geoAccuracy} m)
              </button>
            )}
          </div>
          {latitude && longitude && !Number.isNaN(Number(latitude)) && !Number.isNaN(Number(longitude)) && (
            <a
              href={`https://www.google.com/maps?q=${encodeURIComponent(latitude)},${encodeURIComponent(longitude)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              Voir sur Google Maps
            </a>
          )}
        </div>
        {geoAccuracy !== null && !geoLoading && (
          <p className={`text-xs font-medium ${geoAccuracy <= 20 ? 'text-green-600' : geoAccuracy <= 80 ? 'text-amber-600' : 'text-red-600'}`}>
            Précision GPS mesurée : ±{geoAccuracy >= 1000 ? `${(geoAccuracy / 1000).toFixed(1)} km` : `${geoAccuracy} m`} (
            {geoAccuracy <= 20
              ? 'Excellente'
              : geoAccuracy <= 80
                ? 'Bonne'
                : geoAccuracy > 500
                  ? 'Localisation IP/réseau détectée (pas de GPS sur cet appareil) — utilisez un téléphone sur place ou collez un lien Google Maps ci-dessous'
                  : 'Approximative — réessayez en extérieur'}
            )
          </p>
        )}
        {geoError && <p className="text-xs text-danger">{geoError}</p>}
        <div>
          <label htmlFor="geo_maps_link" className={etiquette}>
            Coller un lien Google Maps / WhatsApp ou coordonnées (optionnel)
          </label>
          <input
            type="text"
            id="geo_maps_link"
            value={mapsInput}
            onChange={(e) => appliquerLienOuCoordonnees(e.target.value)}
            placeholder="Ex. https://maps.google.com/?q=16.2548,-16.1289 ou 16.2548, -16.1289"
            className={champ}
          />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="latitude" className={etiquette}>Latitude</label>
            <input
              type="number"
              step="any"
              name="latitude"
              id="latitude"
              value={latitude}
              onChange={(e) => setLatitude(e.target.value)}
              placeholder="Ex. 16.254810"
              className={champ}
            />
          </div>
          <div>
            <label htmlFor="longitude" className={etiquette}>Longitude</label>
            <input
              type="number"
              step="any"
              name="longitude"
              id="longitude"
              value={longitude}
              onChange={(e) => setLongitude(e.target.value)}
              placeholder="Ex. -16.128940"
              className={champ}
            />
          </div>
        </div>
      </fieldset>
    </div>
  )
}
