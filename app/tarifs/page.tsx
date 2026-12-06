import Link from 'next/link'
import { ArrowLeft, CheckCircle2, Cloud, Download, HardDrive, ShieldCheck, WifiOff } from 'lucide-react'
import LanguageSelector from '@/components/LanguageSelector'
import { getDictionary, getLocale } from '@/dictionaries'

export const metadata = {
  title: 'Tarifs — SIGGIE',
}

export default async function TarifsSiggiePage() {
  const locale = await getLocale()
  const dict = await getDictionary(locale)

  const tiers = [
    {
      id: 'standard',
      name: 'Standard',
      saasPrice: '50.000',
      localUnlimited: '150.000',
      localTranche: '75.000',
      localAnnual: '40.000',
      popular: false,
      features: [
        { text: dict.landing.pricing.feature_membres, bold: false },
        { text: dict.landing.pricing.feature_campagnes, bold: false },
      ],
      saasCta: dict.landing.pricing.choose_standard,
      cardClass: 'rounded-3xl border border-surface-border p-7 bg-surface flex flex-col hover:shadow-xl transition-shadow',
      titleClass: 'text-2xl font-bold mb-4',
      priceClass: 'text-3xl font-extrabold',
      iconClass: 'w-5 h-5 text-success shrink-0',
      saasBtnClass:
        'w-full block rounded-xl bg-background border-2 border-primary text-primary px-4 py-2.5 text-sm font-bold text-center hover:bg-primary hover:text-white transition-colors',
      localBtnClass:
        'w-full block rounded-xl bg-surface border border-primary/40 text-primary px-4 py-2.5 text-sm font-bold text-center hover:bg-primary hover:text-white transition-colors',
    },
    {
      id: 'medium',
      name: 'Medium',
      saasPrice: '75.000',
      localUnlimited: '250.000',
      localTranche: '125.000',
      localAnnual: '60.000',
      popular: true,
      features: [
        { text: dict.landing.pricing.feature_all_standard, bold: false },
        { text: dict.landing.pricing.feature_materiel, bold: true },
      ],
      saasCta: dict.landing.pricing.choose_medium,
      cardClass: 'rounded-3xl border-2 border-primary p-7 bg-primary/5 flex flex-col relative transform md:-translate-y-4 shadow-2xl',
      titleClass: 'text-2xl font-bold mb-4 text-primary',
      priceClass: 'text-3xl font-extrabold text-primary',
      iconClass: 'w-5 h-5 text-primary shrink-0',
      saasBtnClass:
        'w-full block rounded-xl bg-primary text-white px-4 py-2.5 text-sm font-bold text-center hover:bg-primary-hover transition-colors shadow-lg shadow-primary/25',
      localBtnClass:
        'w-full block rounded-xl bg-background border-2 border-primary text-primary px-4 py-2.5 text-sm font-bold text-center hover:bg-primary hover:text-white transition-colors',
    },
    {
      id: 'premium',
      name: 'Premium',
      saasPrice: '100.000',
      localUnlimited: '300.000',
      localTranche: '150.000',
      localAnnual: '75.000',
      popular: false,
      features: [
        { text: dict.landing.pricing.feature_all_medium, bold: false },
        { text: dict.landing.pricing.feature_etats, bold: true },
      ],
      saasCta: dict.landing.pricing.choose_premium,
      cardClass: 'rounded-3xl border border-surface-border p-7 bg-surface flex flex-col hover:shadow-xl transition-shadow',
      titleClass: 'text-2xl font-bold mb-4',
      priceClass: 'text-3xl font-extrabold',
      iconClass: 'w-5 h-5 text-success shrink-0',
      saasBtnClass:
        'w-full block rounded-xl bg-background border-2 border-foreground text-foreground px-4 py-2.5 text-sm font-bold text-center hover:bg-foreground hover:text-background transition-colors',
      localBtnClass:
        'w-full block rounded-xl bg-surface border border-foreground/30 text-foreground px-4 py-2.5 text-sm font-bold text-center hover:bg-foreground hover:text-background transition-colors',
    },
  ]

  return (
    <div className="bg-background min-h-screen font-sans text-foreground">
      <main>
        <section className="py-16 lg:py-20 bg-gradient-to-br from-surface to-background relative">
          <div className="absolute top-4 right-4">
            <LanguageSelector currentLang={locale} />
          </div>
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-4xl text-center">
            <Link href="/" className="text-sm font-medium text-foreground-muted hover:text-primary flex items-center justify-center gap-2 mb-6">
              <ArrowLeft className="w-4 h-4" /> Retour à l&apos;accueil
            </Link>
            <h1 className="text-4xl md:text-6xl font-bold font-heading tracking-tight mb-6">
              <span className="text-primary">SIGGIE</span>
            </h1>
            <p className="text-lg md:text-xl text-foreground-muted leading-relaxed">{dict.landing.pricing.desc}</p>
            <p className="mt-3 text-sm text-foreground-muted">
              Chaque niveau est disponible en <strong>Option SaaS (Cloud)</strong> ou en <strong>Option Local (Installable sans Internet)</strong>.
            </p>
          </div>
        </section>

        <section className="py-16 bg-background">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid md:grid-cols-3 gap-8 max-w-6xl mx-auto">
              {tiers.map((tier) => (
                <div key={tier.id} className={tier.cardClass}>
                  {tier.popular && (
                    <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-primary text-white px-4 py-1 rounded-full text-sm font-bold uppercase tracking-wide">
                      {dict.landing.pricing.popular_badge}
                    </div>
                  )}

                  <h3 className={tier.titleClass}>{tier.name}</h3>

                  {/* Fonctionnalités incluses pour ce niveau */}
                  <ul className="space-y-3 mb-6">
                    {tier.features.map((feat, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 text-sm">
                        <CheckCircle2 className={tier.iconClass} />
                        {feat.bold ? <strong>{feat.text}</strong> : <span>{feat.text}</span>}
                      </li>
                    ))}
                  </ul>

                  {/* Partie 1 : Option SaaS */}
                  <div className="rounded-2xl border border-surface-border bg-background p-4 mb-4">
                    <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary mb-2">
                      <Cloud className="w-4 h-4" />
                      Option SaaS (Cloud en ligne)
                    </div>
                    <div className="mb-3">
                      <span className={tier.priceClass}>{tier.saasPrice}</span>
                      <span className="text-foreground-muted text-sm font-medium"> {dict.landing.pricing.per_year}</span>
                    </div>
                    <Link href={`/checkout?plan=${tier.id}`} className={tier.saasBtnClass}>
                      {tier.saasCta}
                    </Link>
                    {tier.id === 'premium' && (
                      <Link href="/decouvrir-siggie" className="mt-2 w-full flex items-center justify-center gap-1.5 py-1 text-xs font-semibold text-primary hover:underline">
                        Tester la démo Premium en direct →
                      </Link>
                    )}
                  </div>

                  {/* Partie 2 : Option Local */}
                  <div className="rounded-2xl border border-primary/25 bg-background/80 p-4 mt-auto">
                    <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-foreground mb-3">
                      <HardDrive className="w-4 h-4 text-primary" />
                      Option Local (Installable hors-ligne)
                    </div>

                    <div className="space-y-2.5 mb-4">
                      <div className="rounded-xl bg-surface p-3 border border-surface-border">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-xs font-semibold text-foreground-muted">Licence illimitée</span>
                          <span className="text-lg font-extrabold text-foreground">{tier.localUnlimited} <span className="text-xs font-semibold text-foreground-muted">FCFA</span></span>
                        </div>
                        <p className="text-[11px] text-foreground-muted mt-1">
                          Ou 2 tranches de <strong>{tier.localTranche} FCFA</strong> (suspension possible jusqu&apos;au solde)
                        </p>
                      </div>

                      <div className="rounded-xl bg-surface p-3 border border-surface-border flex items-baseline justify-between gap-2">
                        <span className="text-xs font-semibold text-foreground-muted">Abonnement annuel</span>
                        <span className="text-lg font-extrabold text-primary">{tier.localAnnual} <span className="text-xs font-semibold text-foreground-muted">FCFA / an</span></span>
                      </div>
                    </div>

                    <Link href={`/checkout?mode=local&plan=${tier.id}`} className={tier.localBtnClass}>
                      Commander {tier.name} Local
                    </Link>
                  </div>
                </div>
              ))}
            </div>

            {/* Bandeau récapitulatif & téléchargement SIGGIE Local */}
            <div className="mt-14 max-w-5xl mx-auto rounded-3xl border border-surface-border bg-surface p-6 md:p-8 flex flex-col md:flex-row items-center justify-between gap-6">
              <div className="space-y-2 text-center md:text-left">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-primary">
                  <WifiOff className="w-3.5 h-3.5" />
                  SIGGIE Local — Web &amp; Mobile responsive sans Internet
                </span>
                <h2 className="text-xl font-bold font-heading text-foreground">
                  Installation directe sur PC, Mac, Linux, Android &amp; iOS
                </h2>
                <p className="text-sm text-foreground-muted flex flex-wrap items-center justify-center md:justify-start gap-x-4 gap-y-1">
                  <span className="inline-flex items-center gap-1">
                    <ShieldCheck className="w-4 h-4 text-success" /> Clé cryptographique ECDSA (postes définis à l&apos;émission)
                  </span>
                  <span>• Synchronisation LAN, Bluetooth &amp; Cloud chiffré • Mises à jour simplifiées</span>
                </p>
              </div>
              <div className="shrink-0 flex flex-col items-center gap-2">
                <a
                  href="/downloads/SIGGIE-Local-Setup.exe"
                  download="SIGGIE-Local-Setup.exe"
                  className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-bold text-white shadow-lg hover:bg-primary-hover transition-colors"
                >
                  <Download className="w-4 h-4" />
                  Installer sur Windows (.exe)
                </a>
                <div className="flex flex-wrap items-center justify-center gap-3 text-xs font-semibold">
                  <a
                    href="/downloads/SIGGIE-Local-Installer-Mac.command"
                    download="SIGGIE-Local-Installer-Mac.command"
                    className="text-primary hover:underline"
                  >
                    macOS (1-clic)
                  </a>
                  <span className="text-foreground-muted">·</span>
                  <a
                    href="/local-app/index.html"
                    className="text-primary hover:underline"
                  >
                    Mobile Android / iOS (Installer)
                  </a>
                  <span className="text-foreground-muted">·</span>
                  <a
                    href="/downloads/siggie-local-v1.0.0.zip"
                    download="siggie-local-v1.0.0.zip"
                    className="text-foreground-muted hover:text-primary"
                  >
                    Linux (.zip)
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-foreground text-background py-12">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <span className="text-2xl font-bold font-heading text-background mb-4 block">DEMBA SOLUTION</span>
          <p className="text-background/50 text-sm">© {new Date().getFullYear()} Demba Solution.</p>
        </div>
      </footer>
    </div>
  )
}
