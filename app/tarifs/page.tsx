import Link from 'next/link'
import { ArrowLeft, CheckCircle2, HardDrive, ShieldCheck, WifiOff } from 'lucide-react'
import LanguageSelector from '@/components/LanguageSelector'
import { getDictionary, getLocale } from '@/dictionaries'

export const metadata = {
  title: 'Tarifs — SIGGIE',
}

export default async function TarifsSiggiePage() {
  const locale = await getLocale()
  const dict = await getDictionary(locale)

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
          </div>
        </section>

        <section className="py-16 bg-background">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid md:grid-cols-3 gap-8 max-w-6xl mx-auto">
              {/* Standard */}
              <div className="rounded-3xl border border-surface-border p-8 bg-surface flex flex-col hover:shadow-xl transition-shadow">
                <h3 className="text-2xl font-bold mb-2">Standard</h3>
                <div className="mb-8">
                  <span className="text-4xl font-extrabold">50.000</span>
                  <span className="text-foreground-muted font-medium"> {dict.landing.pricing.per_year}</span>
                </div>
                <ul className="space-y-4 mb-8 flex-1">
                  <li className="flex items-center gap-3"><CheckCircle2 className="w-5 h-5 text-success" /> <span>{dict.landing.pricing.feature_membres}</span></li>
                  <li className="flex items-center gap-3"><CheckCircle2 className="w-5 h-5 text-success" /> <span>{dict.landing.pricing.feature_campagnes}</span></li>
                </ul>
                <Link href="/checkout?plan=standard" className="w-full rounded-xl bg-background border-2 border-primary text-primary px-4 py-3 font-bold text-center hover:bg-primary hover:text-white transition-colors">
                  {dict.landing.pricing.choose_standard}
                </Link>
              </div>

              {/* Medium */}
              <div className="rounded-3xl border-2 border-primary p-8 bg-primary/5 flex flex-col relative transform md:-translate-y-4 shadow-2xl">
                <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-primary text-white px-4 py-1 rounded-full text-sm font-bold uppercase tracking-wide">{dict.landing.pricing.popular_badge}</div>
                <h3 className="text-2xl font-bold mb-2 text-primary">Medium</h3>
                <div className="mb-8">
                  <span className="text-4xl font-extrabold text-primary">75.000</span>
                  <span className="text-foreground-muted font-medium"> {dict.landing.pricing.per_year}</span>
                </div>
                <ul className="space-y-4 mb-8 flex-1">
                  <li className="flex items-center gap-3"><CheckCircle2 className="w-5 h-5 text-primary" /> <span>{dict.landing.pricing.feature_all_standard}</span></li>
                  <li className="flex items-center gap-3"><CheckCircle2 className="w-5 h-5 text-primary" /> <strong>{dict.landing.pricing.feature_materiel}</strong></li>
                </ul>
                <Link href="/checkout?plan=medium" className="w-full rounded-xl bg-primary text-white px-4 py-3 font-bold text-center hover:bg-primary-hover transition-colors shadow-lg shadow-primary/25">
                  {dict.landing.pricing.choose_medium}
                </Link>
              </div>

              {/* Premium */}
              <div className="rounded-3xl border border-surface-border p-8 bg-surface flex flex-col hover:shadow-xl transition-shadow">
                <h3 className="text-2xl font-bold mb-2">Premium</h3>
                <div className="mb-8">
                  <span className="text-4xl font-extrabold">100.000</span>
                  <span className="text-foreground-muted font-medium"> {dict.landing.pricing.per_year}</span>
                </div>
                <ul className="space-y-4 mb-8 flex-1">
                  <li className="flex items-center gap-3"><CheckCircle2 className="w-5 h-5 text-success" /> <span>{dict.landing.pricing.feature_all_medium}</span></li>
                  <li className="flex items-center gap-3"><CheckCircle2 className="w-5 h-5 text-success" /> <strong>{dict.landing.pricing.feature_etats}</strong></li>
                </ul>
                <div className="space-y-2">
                  <Link href="/checkout?plan=premium" className="w-full block rounded-xl bg-background border-2 border-foreground text-foreground px-4 py-3 font-bold text-center hover:bg-foreground hover:text-background transition-colors">
                    {dict.landing.pricing.choose_premium}
                  </Link>
                  <Link href="/decouvrir-siggie" className="w-full flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold text-primary hover:underline">
                    Tester la démo Premium en direct →
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Offre Complémentaire : Licence Locale Installable (Illimitée, sans Supabase) */}
        <section className="py-16 bg-surface/60 border-t border-surface-border">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl mx-auto text-center mb-12">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-primary mb-3">
                <HardDrive className="w-3.5 h-3.5" />
                Version Installable — Sans Internet requis
              </span>
              <h2 className="text-3xl md:text-4xl font-bold font-heading text-foreground">
                Licences Locales Illimitées SIGGIE
              </h2>
              <p className="mt-3 text-base text-foreground-muted leading-relaxed">
                Installez SIGGIE directement sur vos appareils (PC, Android, iOS, tablette) sans abonnement annuel. Utilisable hors-ligne et en réseau (Wi-Fi local, Bluetooth, synchronisation chiffrée), avec nombre de postes défini à l&apos;émission.
              </p>
              <div className="mt-4 inline-flex flex-wrap items-center justify-center gap-3 text-xs font-medium text-foreground-muted">
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-surface-border bg-background px-3 py-1.5">
                  <ShieldCheck className="w-4 h-4 text-success" />
                  Paiement intégral ou en 2 tranches (suspension possible jusqu&apos;au solde)
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-surface-border bg-background px-3 py-1.5">
                  <WifiOff className="w-4 h-4 text-primary" />
                  100 % autonome &amp; mises à jour simplifiées
                </span>
              </div>
            </div>

            <div className="grid md:grid-cols-3 gap-8 max-w-6xl mx-auto">
              {/* Standard Local */}
              <div className="rounded-3xl border border-surface-border p-8 bg-background flex flex-col hover:shadow-xl transition-shadow">
                <span className="text-xs font-bold uppercase tracking-wider text-foreground-muted mb-1">Licence illimitée</span>
                <h3 className="text-2xl font-bold mb-2">Standard Local</h3>
                <div className="mb-2">
                  <span className="text-4xl font-extrabold">150.000</span>
                  <span className="text-foreground-muted font-medium"> FCFA</span>
                </div>
                <p className="text-xs text-foreground-muted mb-6">
                  Ou <strong>2 tranches de 75.000 FCFA</strong> (suspension possible tant que le paiement n&apos;est pas intégral)
                </p>
                <ul className="space-y-3 mb-8 flex-1 text-sm">
                  <li className="flex items-center gap-3"><CheckCircle2 className="w-5 h-5 text-success shrink-0" /> <span>{dict.landing.pricing.feature_membres}</span></li>
                  <li className="flex items-center gap-3"><CheckCircle2 className="w-5 h-5 text-success shrink-0" /> <span>{dict.landing.pricing.feature_campagnes}</span></li>
                  <li className="flex items-center gap-3"><CheckCircle2 className="w-5 h-5 text-success shrink-0" /> <span>Installation locale &amp; réseau (Bluetooth, LAN, Cloud)</span></li>
                  <li className="flex items-center gap-3"><CheckCircle2 className="w-5 h-5 text-success shrink-0" /> <span>Clé signée ECDSA — postes définis à l&apos;émission</span></li>
                </ul>
                <Link href="/support?objet=licence-locale-standard" className="w-full rounded-xl bg-surface border-2 border-primary text-primary px-4 py-3 font-bold text-center hover:bg-primary hover:text-white transition-colors">
                  Commander Standard Local
                </Link>
              </div>

              {/* Medium Local */}
              <div className="rounded-3xl border-2 border-primary p-8 bg-primary/5 flex flex-col relative shadow-xl">
                <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-primary text-white px-4 py-1 rounded-full text-xs font-bold uppercase tracking-wide">
                  Recommandé
                </div>
                <span className="text-xs font-bold uppercase tracking-wider text-primary mb-1">Licence illimitée</span>
                <h3 className="text-2xl font-bold mb-2 text-primary">Medium Local</h3>
                <div className="mb-2">
                  <span className="text-4xl font-extrabold text-primary">250.000</span>
                  <span className="text-foreground-muted font-medium"> FCFA</span>
                </div>
                <p className="text-xs text-foreground-muted mb-6">
                  Ou <strong>2 tranches de 125.000 FCFA</strong> (suspension possible tant que le paiement n&apos;est pas intégral)
                </p>
                <ul className="space-y-3 mb-8 flex-1 text-sm">
                  <li className="flex items-center gap-3"><CheckCircle2 className="w-5 h-5 text-primary shrink-0" /> <span>{dict.landing.pricing.feature_all_standard}</span></li>
                  <li className="flex items-center gap-3"><CheckCircle2 className="w-5 h-5 text-primary shrink-0" /> <strong>{dict.landing.pricing.feature_materiel}</strong></li>
                  <li className="flex items-center gap-3"><CheckCircle2 className="w-5 h-5 text-primary shrink-0" /> <span>Synchro multi-postes (Wi-Fi / Bluetooth / Fichier)</span></li>
                  <li className="flex items-center gap-3"><CheckCircle2 className="w-5 h-5 text-primary shrink-0" /> <span>Mises à jour simplifiées sans perte de données</span></li>
                </ul>
                <Link href="/support?objet=licence-locale-medium" className="w-full rounded-xl bg-primary text-white px-4 py-3 font-bold text-center hover:bg-primary-hover transition-colors shadow-lg shadow-primary/25">
                  Commander Medium Local
                </Link>
              </div>

              {/* Premium Local */}
              <div className="rounded-3xl border border-surface-border p-8 bg-background flex flex-col hover:shadow-xl transition-shadow">
                <span className="text-xs font-bold uppercase tracking-wider text-foreground-muted mb-1">Licence illimitée</span>
                <h3 className="text-2xl font-bold mb-2">Premium Local</h3>
                <div className="mb-2">
                  <span className="text-4xl font-extrabold">300.000</span>
                  <span className="text-foreground-muted font-medium"> FCFA</span>
                </div>
                <p className="text-xs text-foreground-muted mb-6">
                  Ou <strong>2 tranches de 150.000 FCFA</strong> (suspension possible tant que le paiement n&apos;est pas intégral)
                </p>
                <ul className="space-y-3 mb-8 flex-1 text-sm">
                  <li className="flex items-center gap-3"><CheckCircle2 className="w-5 h-5 text-success shrink-0" /> <span>{dict.landing.pricing.feature_all_medium}</span></li>
                  <li className="flex items-center gap-3"><CheckCircle2 className="w-5 h-5 text-success shrink-0" /> <strong>{dict.landing.pricing.feature_etats}</strong></li>
                  <li className="flex items-center gap-3"><CheckCircle2 className="w-5 h-5 text-success shrink-0" /> <span>Budget Exploitation &amp; Matériel, Multi-spéculations</span></li>
                  <li className="flex items-center gap-3"><CheckCircle2 className="w-5 h-5 text-success shrink-0" /> <span>Clé illimitée sécurisée — postes définis à l&apos;émission</span></li>
                </ul>
                <Link href="/support?objet=licence-locale-premium" className="w-full rounded-xl bg-surface border-2 border-foreground text-foreground px-4 py-3 font-bold text-center hover:bg-foreground hover:text-background transition-colors">
                  Commander Premium Local
                </Link>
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
