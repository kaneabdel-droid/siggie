'use client'

import { useState, useEffect } from 'react'
import { KeyRound, Copy, Check, ShieldAlert, Laptop, RefreshCw } from 'lucide-react'

type DassongPlan = 'annuelle' | 'illimitee'
const PLAN_PRICES: Record<DassongPlan, number> = {
  annuelle: 100000,
  illimitee: 500000,
}

export default function DassongSuperAdminPanel({ hasSigningKey = true }: { hasSigningKey?: boolean }) {
  const [plan, setPlan] = useState<DassongPlan>('illimitee')
  const [paymentStatus, setPaymentStatus] = useState<'full' | 'tranche_1' | 'suspended'>('full')
  const [maxDevices, setMaxDevices] = useState<number>(3)
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<{ licenseKey: string; payload: Record<string, unknown> } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const [updLoading, setUpdLoading] = useState(false)
  const [updCode, setUpdCode] = useState<string | null>(null)
  const [updError, setUpdError] = useState<string | null>(null)

  const [history, setHistory] = useState<{ id: string; org: string; plan: string; pay: string; key: string; at: string }[]>([])

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem('demba_superadmin_history_d-assong')
      if (raw) setHistory(JSON.parse(raw))
    } catch {}
  }, [])

  const totalPrice = PLAN_PRICES[plan]
  const defaultDue = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)

  async function handleGenerate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setResult(null)
    try {
      const fd = new FormData(e.currentTarget)
      const res = await fetch('/api/super-admin/d-assong', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'license',
          orgName: fd.get('orgName'),
          plan: fd.get('plan'),
          maxDevices: fd.get('maxDevices'),
          paymentStatus: fd.get('paymentStatus'),
          tranche1Paid: fd.get('tranche1Paid'),
          tranche2DueDate: fd.get('tranche2DueDate'),
          boundDeviceHash: fd.get('boundDeviceHash'),
        }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok || data?.error) {
        setError(data?.error || 'Erreur serveur.')
        return
      }
      setResult({ licenseKey: data.licenseKey, payload: data.payload })
      const entry = {
        id: String(data.payload.id),
        org: String(data.payload.org),
        plan: String(data.payload.plan),
        pay: String(data.payload.pay),
        key: String(data.licenseKey),
        at: new Date().toISOString().slice(0, 10),
      }
      setHistory((prev) => {
        const next = [entry, ...prev].slice(0, 50)
        try { window.localStorage.setItem('demba_superadmin_history_d-assong', JSON.stringify(next)) } catch {}
        return next
      })
    } finally {
      setLoading(false)
    }
  }

  async function handleGenerateUpdate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setUpdLoading(true)
    setUpdError(null)
    setUpdCode(null)
    try {
      const fd = new FormData(e.currentTarget)
      const res = await fetch('/api/super-admin/d-assong', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'update', version: fd.get('version'), notes: fd.get('notes') }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok || data?.error) setUpdError(data?.error || 'Erreur.')
      else setUpdCode(data.updateCode)
    } finally {
      setUpdLoading(false)
    }
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold font-heading">D-ASSONG (Associations & ONG) — Administration Licences</h1>
        <p className="text-sm text-foreground-muted mt-1">
          Génération de clés locales ECDSA P-256 (`DASG-...`) — Licence Annuelle 100 000 FCFA/an · Licence Illimitée 500 000 FCFA.
        </p>
      </div>

      {!hasSigningKey && (
        <div className="rounded-xl border border-danger/40 bg-danger/10 p-4 text-sm text-danger flex items-center gap-2">
          <ShieldAlert className="h-5 w-5 shrink-0" />
          <span>Variable <code>DASSONG_LICENSE_PRIVATE_KEY_JWK</code> manquante sur le serveur SIGGIE.</span>
        </div>
      )}

      <form onSubmit={handleGenerate} className="rounded-xl border border-surface-border bg-background p-6 space-y-4">
        <h2 className="font-semibold text-base">Émettre une licence D-ASSONG</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold uppercase text-foreground-muted mb-1">Nom de l’Association / ONG *</label>
            <input name="orgName" required placeholder="Ex: ONG Espoir Sahel" className="w-full rounded-lg border border-surface-border bg-surface px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-foreground-muted mb-1">Formule</label>
            <select name="plan" value={plan} onChange={(e) => setPlan(e.target.value as DassongPlan)} className="w-full rounded-lg border border-surface-border bg-surface px-3 py-2 text-sm">
              <option value="annuelle">Licence Annuelle — 100 000 FCFA / an</option>
              <option value="illimitee">Licence Illimitée (À vie) — 500 000 FCFA</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-foreground-muted mb-1">Max postes</label>
            <input name="maxDevices" type="number" min={1} max={500} value={maxDevices} onChange={(e) => setMaxDevices(Number(e.target.value))} className="w-full rounded-lg border border-surface-border bg-surface px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-foreground-muted mb-1">Statut Paiement</label>
            <select name="paymentStatus" value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value as 'full' | 'tranche_1' | 'suspended')} className="w-full rounded-lg border border-surface-border bg-surface px-3 py-2 text-sm">
              <option value="full">Payé intégralement ({totalPrice.toLocaleString('fr-FR')} FCFA)</option>
              <option value="tranche_1">Tranche 1 (paiement partiel)</option>
              <option value="suspended">Suspendue</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-foreground-muted mb-1">ID Poste Client (optionnel)</label>
            <input name="boundDeviceHash" placeholder="DEV-XXXXXXXX" className="w-full rounded-lg border border-surface-border bg-surface px-3 py-2 font-mono text-sm" />
          </div>
          {paymentStatus === 'tranche_1' && (
            <>
              <div>
                <label className="block text-xs font-semibold uppercase text-foreground-muted mb-1">Montant Tranche 1</label>
                <input name="tranche1Paid" type="number" defaultValue={Math.round(totalPrice / 2)} className="w-full rounded-lg border border-surface-border bg-surface px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-foreground-muted mb-1">Échéance Tranche 2</label>
                <input name="tranche2DueDate" type="date" defaultValue={defaultDue} className="w-full rounded-lg border border-surface-border bg-surface px-3 py-2 text-sm" />
              </div>
            </>
          )}
        </div>
        {error && <p className="text-sm text-danger">{error}</p>}
        <button disabled={loading} className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground">
          <KeyRound className="h-4 w-4" /> {loading ? 'Signature...' : 'Générer clé DASG-...'}
        </button>
      </form>

      {result && (
        <div className="rounded-xl border border-success/40 bg-success/5 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-bold text-success">Clé D-ASSONG générée</span>
            <button
              onClick={async () => {
                await navigator.clipboard.writeText(result.licenseKey)
                setCopied(true)
                setTimeout(() => setCopied(false), 2000)
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-surface px-3 py-1.5 text-xs font-semibold border border-surface-border"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copié' : 'Copier'}
            </button>
          </div>
          <pre className="overflow-x-auto rounded-lg bg-surface p-3 font-mono text-xs border border-surface-border">{result.licenseKey}</pre>
        </div>
      )}

      <form onSubmit={handleGenerateUpdate} className="rounded-xl border border-surface-border bg-background p-6 space-y-3">
        <h2 className="font-semibold text-base flex items-center gap-2"><RefreshCw className="h-4 w-4" /> Code de mise à jour (DASUPD-...)</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <input name="version" required placeholder="Version (ex: 1.1.0)" className="rounded-lg border border-surface-border bg-surface px-3 py-2 text-sm" />
          <input name="notes" placeholder="Notes de version" className="rounded-lg border border-surface-border bg-surface px-3 py-2 text-sm sm:col-span-2" />
        </div>
        {updError && <p className="text-sm text-danger">{updError}</p>}
        {updCode && <pre className="overflow-x-auto rounded-lg bg-surface p-3 font-mono text-xs border border-surface-border">{updCode}</pre>}
        <button disabled={updLoading} className="rounded-lg border border-surface-border bg-surface px-4 py-2 text-sm font-medium">
          {updLoading ? 'Génération...' : 'Générer code mise à jour'}
        </button>
      </form>

      {history.length > 0 && (
        <div className="rounded-xl border border-surface-border bg-background p-5 space-y-2">
          <h2 className="font-semibold flex items-center gap-2"><Laptop className="h-4 w-4" /> Historique des clés D-ASSONG</h2>
          <div className="divide-y divide-surface-border text-xs">
            {history.map((h) => (
              <div key={h.id} className="flex justify-between py-2">
                <span><strong>{h.org}</strong> · <code>{h.id}</code> · {h.plan} ({h.pay})</span>
                <span className="text-foreground-muted">{h.at}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

