"use client";

/**
 * DEMBA SUPER ADMIN — Composant autonome d'administration D-lices
 * -----------------------------------------------------------------------------
 * Zéro dépendance interne à D-lices (uniquement React + Lucide + Tailwind CSS).
 * À monter dans une page ou un onglet de Demba Super Admin :
 *
 *   import DlicesSuperAdminPanel from "@/components/DlicesSuperAdminPanel";
 *   export default function SuperAdminDlicesPage() {
 *     return <DlicesSuperAdminPanel proxyEndpoint="/api/super-admin/d-lices" />;
 *   }
 */

import { useCallback, useEffect, useState } from "react";
import {
  Ban,
  CheckCircle2,
  Copy,
  KeyRound,
  MessageCircle,
  PackageCheck,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";

type TierCode = "starter" | "pro" | "enterprise" | "network";
type PayChannel = "maketou" | "direct_cash" | "direct_transfer";

interface IssuedLicense {
  id: string;
  rawKey: string;
  maskedKey: string;
  tierCode: TierCode;
  maxDevices: number;
  buyerName: string;
  buyerPhone: string;
  paymentChannel: PayChannel;
  referenceCode: string;
  status: "active" | "revoked";
  issuedAt: string;
}

interface PurchaseOrder {
  id: string;
  referenceCode: string;
  tierCode: TierCode;
  paymentChannel: PayChannel;
  buyerName: string;
  buyerPhone: string;
  proofNote?: string;
  amountFcfa: number;
  status: "pending" | "issued" | "rejected";
  issuedKey?: string;
  createdAt: string;
}

interface UpdateRelease {
  code: string;
  version: string;
  title: string;
  deltaSizeKb: number;
  changelog: string[];
}

interface LedgerPayload {
  licenses: IssuedLicense[];
  orders: PurchaseOrder[];
  customReleases: UpdateRelease[];
}

const OFFICIAL_TIERS: { code: TierCode; label: string; seats: number; priceFcfa: number }[] = [
  { code: "starter", label: "Starter", seats: 2, priceFcfa: 50000 },
  { code: "pro", label: "Pro", seats: 5, priceFcfa: 75000 },
  { code: "enterprise", label: "Entreprise", seats: 15, priceFcfa: 100000 },
  { code: "network", label: "Réseau", seats: 50, priceFcfa: 200000 },
];

const CHANNEL_LABEL: Record<PayChannel, string> = {
  maketou: "Maketou",
  direct_cash: "Direct Caisse",
  direct_transfer: "Virement Bancaire",
};

function fmtFcfa(val: number): string {
  return `${Math.round(val).toLocaleString("fr-FR")} FCFA`;
}

function buildWhatsAppUrl(phone: string, buyer: string, key: string, tier: string): string {
  const digits = phone.replace(/[^\d]/g, "");
  const text = encodeURIComponent(
    `Bonjour ${buyer},\n\nVoici votre clé d'installation officielle D-lices (durée illimitée · niveau ${tier.toUpperCase()}) :\n\n*${key}*\n\n1. Ouvrez https://dembasolution.com et installez D-lices.\n2. Allez dans Licence & Mises à jour > Activer une nouvelle clé.\n\nSupport Demba Solution : +221 70 848 42 98 · support@dembasolution.com`
  );
  return digits ? `https://wa.me/${digits}?text=${text}` : `https://wa.me/?text=${text}`;
}

export default function DlicesSuperAdminPanel({
  proxyEndpoint = "/api/super-admin/d-lices",
}: {
  proxyEndpoint?: string;
}) {
  const [ledger, setLedger] = useState<LedgerPayload | null>(null);
  const [builtinReleases, setBuiltinReleases] = useState<UpdateRelease[]>([]);
  const [actor, setActor] = useState("Demba Super Admin");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<"orders" | "licenses" | "updates">("orders");
  const [banner, setBanner] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  // Formulaire émission directe
  const [mintTier, setMintTier] = useState<TierCode>("pro");
  const [mintBuyer, setMintBuyer] = useState("");
  const [mintPhone, setMintPhone] = useState("");
  const [mintChannel, setMintChannel] = useState<PayChannel>("direct_cash");

  // Formulaire publication MAJ
  const [relMajor, setRelMajor] = useState("2");
  const [relMinor, setRelMinor] = useState("6");
  const [relTitle, setRelTitle] = useState("");
  const [relNotes, setRelNotes] = useState("Améliorations caisse & performances\nZéro donnée client altérée");

  const flash = (kind: "ok" | "err", text: string) => {
    setBanner({ kind, text });
    setTimeout(() => setBanner(null), 6000);
  };

  const loadLedger = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(proxyEndpoint, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        flash("err", data.error || "Impossible de charger le registre D-lices.");
        return;
      }
      setLedger(data.ledger);
      setBuiltinReleases(data.builtinReleases || []);
      if (data.actor) setActor(data.actor);
    } catch {
      flash("err", "Connexion au pont API D-lices impossible.");
    } finally {
      setLoading(false);
    }
  }, [proxyEndpoint]);

  useEffect(() => {
    loadLedger();
  }, [loadLedger]);

  const callAction = async (payload: Record<string, unknown>, successMsg: string) => {
    setBusy(true);
    try {
      const res = await fetch(proxyEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        flash("err", data.error || "Action refusée.");
        return null;
      }
      if (data.ledger) setLedger(data.ledger);
      flash("ok", successMsg);
      return data;
    } catch {
      flash("err", "Erreur réseau vers D-lices.");
      return null;
    } finally {
      setBusy(false);
    }
  };

  const handleMint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mintBuyer.trim() || !mintPhone.trim()) return;
    const res = await callAction(
      {
        action: "mint_license",
        tierCode: mintTier,
        buyerName: mintBuyer.trim(),
        buyerPhone: mintPhone.trim(),
        paymentChannel: mintChannel,
      },
      "Clé d'installation signée HMAC-SHA256 générée avec succès !"
    );
    if (res) {
      setMintBuyer("");
      setMintPhone("");
    }
  };

  const handlePublishUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!relTitle.trim()) return;
    const res = await callAction(
      {
        action: "create_release",
        major: Number(relMajor) || 2,
        minor: Number(relMinor) || 6,
        title: relTitle.trim(),
        deltaSizeKb: 42,
        changelog: relNotes
          .split("\n")
          .map((l) => l.trim())
          .filter(Boolean),
      },
      "Nouveau code de mise à jour delta officiel publié !"
    );
    if (res) setRelTitle("");
  };

  const pendingOrders = ledger?.orders.filter((o) => o.status === "pending") || [];
  const activeLicenses = ledger?.licenses.filter((l) => l.status === "active") || [];
  const revokedLicenses = ledger?.licenses.filter((l) => l.status === "revoked") || [];
  const allReleases = [...(ledger?.customReleases || []), ...builtinReleases];
  const issuedRevenueFcfa = (ledger?.orders || [])
    .filter((o) => o.status === "issued")
    .reduce((sum, o) => sum + (o.amountFcfa || 0), 0);

  const exportCsv = () => {
    if (!ledger) return;
    const rows = [
      ["Type", "Reference", "Client", "Telephone", "Niveau", "Canal", "Montant_FCFA", "Statut", "Cle_ou_Date"],
      ...ledger.orders.map((o) => [
        "COMMANDE",
        o.referenceCode,
        o.buyerName,
        o.buyerPhone,
        o.tierCode,
        o.paymentChannel,
        String(o.amountFcfa),
        o.status,
        o.issuedKey || o.createdAt,
      ]),
      ...ledger.licenses.map((l) => [
        "LICENCE",
        l.referenceCode,
        l.buyerName,
        l.buyerPhone,
        l.tierCode,
        l.paymentChannel,
        String(OFFICIAL_TIERS.find((t) => t.code === l.tierCode)?.priceFcfa || 0),
        l.status,
        l.rawKey,
      ]),
    ];
    const csv = rows
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(";"))
      .join("\n");
    const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `demba-dlices-licences-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    flash("ok", "Export CSV licences & recettes D-lices téléchargé.");
  };

  return (
    <div className="space-y-6 rounded-2xl border border-stone-200 bg-stone-50 p-5 text-stone-900">
      {/* En-tête intégré Demba Super Admin */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-700" />
            <h2 className="text-lg font-bold">Module D-lices — Licences, Paiements &amp; Mises à jour</h2>
          </div>
          <p className="mt-0.5 text-xs text-stone-500">
            Connecté via Pont Sécurisé Demba Super Admin ({actor}) · Recettes validées :{" "}
            <strong className="text-emerald-700">{fmtFcfa(issuedRevenueFcfa)}</strong>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportCsv}
            disabled={!ledger}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100 disabled:opacity-50"
          >
            Export CSV
          </button>
          <button
            type="button"
            onClick={loadLedger}
            disabled={loading || busy}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Actualiser
          </button>
        </div>
      </div>

      {banner && (
        <div
          className={`rounded-xl px-4 py-2.5 text-xs font-semibold ${
            banner.kind === "ok"
              ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border border-red-200 bg-red-50 text-red-800"
          }`}
        >
          {banner.text}
        </div>
      )}

      {/* KPIs rapides */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <p className="text-[11px] font-medium uppercase text-stone-500">Commandes en attente</p>
          <p className="mt-1 text-2xl font-bold text-amber-700">{pendingOrders.length}</p>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <p className="text-[11px] font-medium uppercase text-stone-500">Clés actives</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">{activeLicenses.length}</p>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <p className="text-[11px] font-medium uppercase text-stone-500">Clés révoquées</p>
          <p className="mt-1 text-2xl font-bold text-red-700">{revokedLicenses.length}</p>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <p className="text-[11px] font-medium uppercase text-stone-500">Codes MAJ publiés</p>
          <p className="mt-1 text-2xl font-bold text-stone-900">{allReleases.length}</p>
        </div>
      </div>

      {/* Onglets */}
      <div className="flex flex-wrap gap-2">
        {[
          ["orders", `Commandes & Paiements (${pendingOrders.length})`],
          ["licenses", `Clés & Anti-Piratage (${ledger?.licenses.length || 0})`],
          ["updates", `Mises à jour UPD (${allReleases.length})`],
        ].map(([id, lbl]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id as "orders" | "licenses" | "updates")}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
              tab === id
                ? "bg-stone-900 text-amber-200"
                : "border border-stone-200 bg-white text-stone-600 hover:bg-stone-100"
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {/* ONGLET 1 : COMMANDES MAKETOU & PAIEMENTS DIRECTS */}
      {tab === "orders" && (
        <div className="space-y-3">
          {(ledger?.orders || []).map((ord) => (
            <div
              key={ord.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-stone-200 bg-white p-4"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-stone-900">{ord.referenceCode}</span>
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-amber-900">
                    {ord.tierCode} · {fmtFcfa(ord.amountFcfa)}
                  </span>
                  <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-medium text-stone-700">
                    {CHANNEL_LABEL[ord.paymentChannel]}
                  </span>
                </div>
                <p className="mt-1 text-sm font-semibold">{ord.buyerName}</p>
                <p className="text-xs text-stone-500">
                  {ord.buyerPhone} {ord.proofNote ? `· ${ord.proofNote}` : ""}
                </p>
                {ord.issuedKey && (
                  <p className="mt-1 font-mono text-xs font-bold text-emerald-700">
                    Clé émise : {ord.issuedKey}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {ord.status === "pending" && (
                  <>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        callAction(
                          { action: "approve_order", orderId: ord.id },
                          `Commande ${ord.referenceCode} validée et clé générée !`
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Valider &amp; Émettre Clé
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        callAction(
                          { action: "reject_order", orderId: ord.id },
                          `Commande ${ord.referenceCode} rejetée.`
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
                    >
                      <XCircle className="h-3.5 w-3.5" /> Rejeter
                    </button>
                  </>
                )}
                {ord.status === "issued" && ord.issuedKey && (
                  <a
                    href={buildWhatsAppUrl(ord.buyerPhone, ord.buyerName, ord.issuedKey, ord.tierCode)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                  >
                    <MessageCircle className="h-3.5 w-3.5" /> Envoyer Clé WhatsApp
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ONGLET 2 : ÉMISSION DE CLÉS & KILL-SWITCH ANTI-PIRATAGE */}
      {tab === "licenses" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <form
            onSubmit={handleMint}
            className="space-y-3 rounded-xl border border-stone-200 bg-white p-4 lg:col-span-5"
          >
            <h3 className="flex items-center gap-1.5 text-sm font-bold">
              <KeyRound className="h-4 w-4 text-amber-700" /> Émettre une Clé Illimitée
            </h3>
            <select
              value={mintTier}
              onChange={(e) => setMintTier(e.target.value as TierCode)}
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs font-medium"
            >
              {OFFICIAL_TIERS.map((t) => (
                <option key={t.code} value={t.code}>
                  {t.label} · {t.seats} postes — {fmtFcfa(t.priceFcfa)}
                </option>
              ))}
            </select>
            <select
              value={mintChannel}
              onChange={(e) => setMintChannel(e.target.value as PayChannel)}
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs font-medium"
            >
              <option value="direct_cash">Paiement Direct (Caisse)</option>
              <option value="direct_transfer">Virement Bancaire</option>
              <option value="maketou">Maketou</option>
            </select>
            <input
              type="text"
              required
              value={mintBuyer}
              onChange={(e) => setMintBuyer(e.target.value)}
              placeholder="Nom de la boulangerie / client"
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs"
            />
            <input
              type="tel"
              required
              value={mintPhone}
              onChange={(e) => setMintPhone(e.target.value)}
              placeholder="Téléphone WhatsApp (ex: +221 70 848 42 98)"
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-stone-900 py-2.5 text-xs font-semibold text-amber-200 hover:bg-stone-800 disabled:opacity-50"
            >
              Générer Clé Signée HMAC-SHA256
            </button>
          </form>

          <div className="space-y-2.5 lg:col-span-7">
            {(ledger?.licenses || []).map((lic) => (
              <div
                key={lic.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white p-3.5"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <code className="font-mono text-xs font-bold text-stone-900">{lic.rawKey}</code>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        lic.status === "active"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-red-100 text-red-800"
                      }`}
                    >
                      {lic.status === "active" ? "Active" : "Révoquée"}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-stone-600">
                    {lic.buyerName} · {lic.tierCode.toUpperCase()} ({lic.maxDevices} postes) · {lic.buyerPhone}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(lic.rawKey);
                      flash("ok", "Clé copiée dans le presse-papiers.");
                    }}
                    className="rounded-lg border border-stone-200 p-1.5 text-stone-600 hover:bg-stone-100"
                    title="Copier"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  <a
                    href={buildWhatsAppUrl(lic.buyerPhone, lic.buyerName, lic.rawKey, lic.tierCode)}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-lg bg-emerald-50 p-1.5 text-emerald-700 hover:bg-emerald-100"
                    title="Envoyer via WhatsApp"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                  </a>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      callAction(
                        { action: "toggle_revoke_license", licenseId: lic.id },
                        lic.status === "active"
                          ? "Kill-Switch activé : clé révoquée !"
                          : "Clé réactivée."
                      )
                    }
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold ${
                      lic.status === "active"
                        ? "bg-red-50 text-red-700 hover:bg-red-100"
                        : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                    }`}
                  >
                    {lic.status === "active" ? (
                      <>
                        <Ban className="h-3 w-3" /> Révoquer
                      </>
                    ) : (
                      <>
                        <ShieldAlert className="h-3 w-3" /> Réactiver
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ONGLET 3 : PUBLICATION DE CODES DE MISE À JOUR UPD-... */}
      {tab === "updates" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <form
            onSubmit={handlePublishUpdate}
            className="space-y-3 rounded-xl border border-stone-200 bg-white p-4 lg:col-span-5"
          >
            <h3 className="flex items-center gap-1.5 text-sm font-bold">
              <Sparkles className="h-4 w-4 text-amber-700" /> Publier un Code MAJ Delta
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min={1}
                max={9}
                value={relMajor}
                onChange={(e) => setRelMajor(e.target.value)}
                placeholder="Majeure (ex: 2)"
                className="rounded-xl border border-stone-300 px-3 py-2 text-xs"
              />
              <input
                type="number"
                min={0}
                max={9}
                value={relMinor}
                onChange={(e) => setRelMinor(e.target.value)}
                placeholder="Mineure (ex: 6)"
                className="rounded-xl border border-stone-300 px-3 py-2 text-xs"
              />
            </div>
            <input
              type="text"
              required
              value={relTitle}
              onChange={(e) => setRelTitle(e.target.value)}
              placeholder="Titre (ex: Nouveau rapport boulangerie)"
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs"
            />
            <textarea
              rows={3}
              value={relNotes}
              onChange={(e) => setRelNotes(e.target.value)}
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-stone-900 py-2.5 text-xs font-semibold text-amber-200 hover:bg-stone-800 disabled:opacity-50"
            >
              Publier Code UPD Signé
            </button>
          </form>

          <div className="space-y-2.5 lg:col-span-7">
            {allReleases.map((rel) => (
              <div
                key={rel.code}
                className="rounded-xl border border-stone-200 bg-white p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <PackageCheck className="h-4 w-4 text-emerald-700" />
                    <code className="font-mono text-xs font-bold text-stone-900">{rel.code}</code>
                    <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold">
                      v{rel.version} · {rel.deltaSizeKb} Ko
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(rel.code);
                      flash("ok", `Code ${rel.code} copié.`);
                    }}
                    className="rounded-lg border border-stone-200 p-1 text-stone-600 hover:bg-stone-100"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="mt-1 text-xs font-semibold">{rel.title}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
