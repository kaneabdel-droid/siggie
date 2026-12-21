import Link from 'next/link'
import {
  ArrowRight, ArrowLeft, UserPlus, LogIn, CreditCard, LayoutDashboard,
  Users, Calendar, Package, Truck, Landmark, Receipt, HandCoins, Wallet,
  Wrench, FileBarChart, CheckCircle2, Clock, Lock, BookOpen,
  Download, HardDrive, WifiOff, ShieldCheck, Phone, Mail, Cloud,
} from 'lucide-react'
import ClientNavbar from '@/components/ClientNavbar'
import SiggieVideoPlayer from '@/components/SiggieVideoPlayer'
import ContactProspectForm from '@/components/ContactProspectForm'
import { getDictionary, getLocale } from '@/dictionaries'
import { loginDemo } from './actions'

export const metadata = {
  title: 'Découvrir SIGGIE - Comment ça marche',
}

export default async function DecouvrirSiggiePage({
  searchParams,
}: {
  searchParams?: Promise<{ demo_error?: string }>
}) {
  const locale = await getLocale()
  const dict = await getDictionary(locale)
  const d = dict.decouvrir
  const params = await searchParams
  const demoError = params?.demo_error === '1'

  const modulesBase = [
    { icon: LayoutDashboard, label: d.modules.dashboard },
    { icon: Users, label: d.modules.membres },
    { icon: Calendar, label: d.modules.campagnes },
    { icon: Package, label: d.modules.intrants },
    { icon: Truck, label: d.modules.distribution },
    { icon: Landmark, label: d.modules.credits },
    { icon: Receipt, label: d.modules.facturation },
    { icon: HandCoins, label: d.modules.remboursements },
    { icon: Wallet, label: d.modules.tresorerie },
  ]

  const plans = [
    {
      id: 'standard',
      nom: 'Standard',
      prix: `50 000 ${dict.landing.pricing.per_year}`,
      localUnlimited: '150 000 FCFA',
      localTranche: '2 tranches de 75 000 FCFA',
      localAnnual: '40 000 FCFA / an',
      resume: d.plans.standard_resume,
      inclus: modulesBase,
      color: 'border-surface-border',
    },
    {
      id: 'medium',
      nom: 'Medium',
      prix: `75 000 ${dict.landing.pricing.per_year}`,
      localUnlimited: '250 000 FCFA',
      localTranche: '2 tranches de 125 000 FCFA',
      localAnnual: '60 000 FCFA / an',
      resume: d.plans.medium_resume,
      inclus: [
        ...modulesBase,
        { icon: Wrench, label: d.modules.materiel },
      ],
      color: 'border-primary',
      populaire: true,
    },
    {
      id: 'premium',
      nom: 'Premium',
      prix: `100 000 ${dict.landing.pricing.per_year}`,
      localUnlimited: '300 000 FCFA',
      localTranche: '2 tranches de 150 000 FCFA',
      localAnnual: '75 000 FCFA / an',
      resume: d.plans.premium_resume,
      inclus: [
        ...modulesBase,
        { icon: Wrench, label: d.modules.materiel },
        { icon: FileBarChart, label: d.modules.bilans },
      ],
      color: 'border-success',
    },
  ]

  return (
    <div className="bg-background min-h-screen font-sans text-foreground">
      <ClientNavbar dict={dict} currentLang={locale} isSiggieOnly={true} />

      <main>
        {/* Hero */}
        <section className="py-16 lg:py-24 bg-gradient-to-br from-surface to-background">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-4xl text-center">
            <Link href="/" className="text-sm font-medium text-foreground-muted hover:text-primary flex items-center justify-center gap-2 mb-6">
              <ArrowLeft className="w-4 h-4" /> {d.back_home}
            </Link>
            <h1 className="text-4xl md:text-6xl font-bold font-heading tracking-tight mb-6">
              {d.hero_title_prefix} <span className="text-primary">SIGGIE</span> ?
            </h1>
            <p className="text-lg md:text-xl text-foreground-muted leading-relaxed">
              {d.hero_desc}
            </p>
          </div>
        </section>

        {/* Présentation Vidéo de SIGGIE */}
        <section id="video" className="py-12 bg-background border-b border-surface-border">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-5xl">
            <SiggieVideoPlayer
              title="Présentation vidéo de SIGGIE"
              subtitle="Visite guidée et démonstration complète de la gestion des campagnes, membres, intrants, crédits, facturation et trésorerie."
              badge="Démonstration complète • 29 min"
              variant="hero"
            />
          </div>
        </section>

        {/* Guide de prise en main */}
        <section className="border-b border-surface-border bg-surface">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-4xl py-10 flex flex-col items-center gap-5 text-center md:flex-row md:justify-between md:text-start">
            <div className="flex items-center gap-4">
              <span className="hidden sm:flex w-12 h-12 shrink-0 rounded-full bg-primary text-white items-center justify-center">
                <BookOpen className="w-6 h-6" />
              </span>
              <div>
                <h2 className="text-xl font-bold font-heading">{dict.guide.meta.needHelp}</h2>
                <p className="mt-1 text-sm text-foreground-muted">{dict.guide.meta.needHelpText}</p>
              </div>
            </div>
            <Link href="/guide" className="shrink-0 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-white hover:bg-primary-hover transition-colors">
              {dict.guide.meta.readGuide}
            </Link>
          </div>
        </section>

        {/* Démo en direct */}
        <section className="py-16 bg-primary/5 border-y border-surface-border">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-2xl text-center">
            <h2 className="text-2xl md:text-3xl font-bold font-heading mb-3">{d.demo_title}</h2>
            <p className="text-foreground-muted mb-8">{d.demo_desc}</p>
            {demoError && (
              <p className="mb-6 text-sm bg-danger/10 text-danger p-3 rounded-md max-w-md mx-auto">{d.demo_error}</p>
            )}
            <form action={loginDemo}>
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-base font-semibold text-white shadow-lg hover:bg-primary-hover hover:scale-105 transition-all"
              >
                {d.demo_login_btn} <ArrowRight className="w-4 h-4" />
              </button>
            </form>
            <p className="mt-4 text-xs text-foreground-muted">{d.demo_note}</p>
          </div>
        </section>

        {/* Parcours : inscription, connexion, abonnement */}
        <section className="py-20 bg-background">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-5xl">
            <h2 className="text-3xl font-bold font-heading text-center mb-12">{d.steps_title}</h2>
            <div className="grid md:grid-cols-3 gap-8">
              <div className="rounded-2xl border border-surface-border bg-surface p-8">
                <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center mb-4">
                  <UserPlus className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-bold mb-2">{d.step1_title}</h3>
                <p className="text-foreground-muted mb-4">
                  {d.step1_desc_before} <strong>{d.step1_desc_strong}</strong> {d.step1_desc_after}
                </p>
                <Link href="/signup" className="text-primary font-semibold hover:underline flex items-center gap-1 text-sm">
                  {d.step1_link} <ArrowRight className="w-4 h-4" />
                </Link>
              </div>

              <div className="rounded-2xl border border-surface-border bg-surface p-8">
                <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center mb-4">
                  <LogIn className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-bold mb-2">{d.step2_title}</h3>
                <p className="text-foreground-muted mb-4">
                  {d.step2_desc}
                </p>
                <Link href="/login" className="text-primary font-semibold hover:underline flex items-center gap-1 text-sm">
                  {d.step2_link} <ArrowRight className="w-4 h-4" />
                </Link>
              </div>

              <div className="rounded-2xl border border-surface-border bg-surface p-8">
                <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center mb-4">
                  <CreditCard className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-bold mb-2">{d.step3_title}</h3>
                <p className="text-foreground-muted mb-4">
                  {d.step3_desc}
                </p>
              </div>
            </div>

            <div className="mt-10 flex items-start gap-3 bg-warning/10 border border-warning/20 text-warning rounded-xl p-4 max-w-2xl mx-auto">
              <Clock className="w-5 h-5 shrink-0 mt-0.5" />
              <p className="text-sm">
                {d.warning_before} <Lock className="inline w-4 h-4 -mt-1" /> {d.warning_after}
              </p>
            </div>
          </div>
        </section>

        {/* Fenêtres par niveau d'abonnement */}
        <section className="py-20 bg-surface border-t border-surface-border">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-6xl">
            <div className="text-center mb-12">
              <h2 className="text-3xl font-bold font-heading mb-4">{d.modules_title}</h2>
              <p className="text-lg text-foreground-muted max-w-2xl mx-auto">
                {d.modules_desc}
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-8">
              {plans.map((plan) => (
                <div
                  key={plan.id}
                  className={`rounded-3xl border-2 ${plan.color} bg-background p-8 flex flex-col relative ${plan.populaire ? 'shadow-xl md:-translate-y-2' : ''}`}
                >
                  {plan.populaire && (
                    <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-primary text-white px-4 py-1 rounded-full text-xs font-bold uppercase tracking-wide">
                      {dict.landing.pricing.popular_badge}
                    </div>
                  )}
                  <h3 className="text-2xl font-bold mb-1">{plan.nom}</h3>
                  <p className="text-sm text-foreground-muted mb-5">{plan.resume}</p>
                  <ul className="space-y-2.5 flex-1 mb-6">
                    {plan.inclus.map((m, i) => (
                      <li key={i} className="flex items-start gap-3 text-sm">
                        <CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5" />
                        <span>{m.label}</span>
                      </li>
                    ))}
                  </ul>

                  {/* Partie 1 : Option SaaS */}
                  <div className="rounded-2xl border border-surface-border bg-surface p-4 mb-3">
                    <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary mb-1.5">
                      <Cloud className="w-3.5 h-3.5" />
                      Option SaaS (Cloud)
                    </div>
                    <p className="text-xl font-extrabold text-foreground mb-3">{plan.prix}</p>
                    <Link
                      href={`/checkout?plan=${plan.id}`}
                      className="block w-full rounded-xl bg-primary text-white px-4 py-2.5 text-sm font-bold text-center hover:bg-primary-hover transition-colors"
                    >
                      {d.choose_prefix} {plan.nom} (SaaS)
                    </Link>
                  </div>

                  {/* Partie 2 : Option Local */}
                  <div className="rounded-2xl border border-primary/25 bg-surface/60 p-4">
                    <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-foreground mb-2.5">
                      <HardDrive className="w-3.5 h-3.5 text-primary" />
                      Option Local (Installable)
                    </div>
                    <div className="space-y-2 text-xs mb-3">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-foreground-muted font-medium">Licence illimitée</span>
                        <span className="text-sm font-extrabold text-foreground">{plan.localUnlimited}</span>
                      </div>
                      <p className="text-[11px] text-foreground-muted -mt-1">
                        ou {plan.localTranche}
                      </p>
                      <div className="flex items-baseline justify-between gap-2 pt-1.5 border-t border-surface-border">
                        <span className="text-foreground-muted font-medium">Abonnement annuel</span>
                        <span className="text-sm font-extrabold text-primary">{plan.localAnnual}</span>
                      </div>
                    </div>
                    <Link
                      href={`/checkout?mode=local&plan=${plan.id}`}
                      className="block w-full rounded-xl border border-primary text-primary bg-background px-4 py-2 text-xs font-bold text-center hover:bg-primary hover:text-white transition-colors"
                    >
                      Commander {plan.nom} Local
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Version Installable : SIGGIE Local (Sans Internet) */}
        <section id="siggie-local" className="py-20 bg-background border-t border-surface-border">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-6xl">
            <div className="text-center max-w-3xl mx-auto mb-12">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-primary mb-3">
                <HardDrive className="w-3.5 h-3.5" />
                Version Installable — Sans Internet requis
              </span>
              <h2 className="text-3xl font-bold font-heading mb-3">
                SIGGIE Local : installez SIGGIE sur tous vos appareils
              </h2>
              <p className="text-base text-foreground-muted leading-relaxed">
                Utilisable 100 % hors-ligne ou en réseau (Wi-Fi local, Bluetooth, synchronisation Cloud chiffrée), avec licences illimitées sécurisées par clé ECDSA, nombre de postes défini à l&apos;émission et mises à jour simplifiées sans perte de données.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <a
                  href="/downloads/SIGGIE-Local-Setup.exe"
                  download="SIGGIE-Local-Setup.exe"
                  className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-bold text-white shadow-lg hover:bg-primary-hover transition-all"
                >
                  <Download className="w-4 h-4" />
                  Windows (.exe — 1 clic)
                </a>
                <a
                  href="/downloads/SIGGIE-Local-Installer-Mac.command"
                  download="SIGGIE-Local-Installer-Mac.command"
                  className="inline-flex items-center gap-2 rounded-full border-2 border-primary bg-surface px-5 py-2.5 text-sm font-bold text-primary hover:bg-primary hover:text-white transition-colors"
                >
                  <Download className="w-4 h-4" />
                  macOS (1 clic)
                </a>
                <a
                  href="/downloads/SIGGIE-Local-Installer-Linux.sh"
                  download="SIGGIE-Local-Installer-Linux.sh"
                  className="inline-flex items-center gap-2 rounded-full border-2 border-primary bg-surface px-5 py-2.5 text-sm font-bold text-primary hover:bg-primary hover:text-white transition-colors"
                >
                  <Download className="w-4 h-4" />
                  Linux (.sh)
                </a>
                <a
                  href="/downloads/siggie-local-v1.0.0.zip"
                  download="siggie-local-v1.0.0.zip"
                  className="inline-flex items-center gap-2 rounded-full border border-surface-border bg-surface px-5 py-2.5 text-sm font-semibold text-foreground hover:border-primary transition-colors"
                >
                  <Download className="w-4 h-4" />
                  Archive (.zip)
                </a>
                <a
                  href="/local-app/index.html"
                  className="inline-flex items-center gap-2 rounded-full border border-surface-border bg-surface px-5 py-2.5 text-sm font-semibold text-foreground hover:border-primary transition-colors"
                >
                  Mobile Android / iOS (Installer)
                </a>
                <Link
                  href="/tarifs"
                  className="inline-flex items-center gap-2 rounded-full border border-surface-border bg-surface px-5 py-2.5 text-sm font-semibold text-foreground hover:border-primary transition-colors"
                >
                  Tarifs &amp; commander <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            <div className="grid md:grid-cols-3 gap-6">
              {[
                {
                  nom: 'Standard Local',
                  prix: '150 000 FCFA',
                  annuel: '40 000 FCFA / an',
                  tranche: 'ou 2 tranches de 75 000 FCFA',
                  desc: 'Tous les modules de base SIGGIE hors-ligne et en réseau local.',
                  border: 'border-surface-border',
                },
                {
                  nom: 'Medium Local',
                  prix: '250 000 FCFA',
                  annuel: '60 000 FCFA / an',
                  tranche: 'ou 2 tranches de 125 000 FCFA',
                  desc: 'Tout Standard + Gestion complète du Matériel (Inventaire, Prestations, Consommations).',
                  border: 'border-primary',
                  featured: true,
                },
                {
                  nom: 'Premium Local',
                  prix: '300 000 FCFA',
                  annuel: '75 000 FCFA / an',
                  tranche: 'ou 2 tranches de 150 000 FCFA',
                  desc: 'Tout Medium + Bilans, Relevés, Budgets Exploitation & Matériel et Multi-spéculations.',
                  border: 'border-success',
                },
              ].map((loc) => (
                <div
                  key={loc.nom}
                  className={`rounded-3xl border-2 ${loc.border} bg-surface p-7 flex flex-col justify-between ${loc.featured ? 'shadow-xl' : ''}`}
                >
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-primary">Option Local</span>
                    <h3 className="text-xl font-bold mt-1">{loc.nom}</h3>
                    <div className="mt-3 space-y-1">
                      <p className="text-2xl font-extrabold">{loc.prix} <span className="text-xs font-semibold text-foreground-muted">licence illimitée</span></p>
                      <p className="text-xs text-foreground-muted">{loc.tranche}</p>
                      <p className="text-sm font-bold text-primary pt-1">ou {loc.annuel} <span className="text-xs font-normal text-foreground-muted">(abonnement annuel)</span></p>
                    </div>
                    <p className="text-sm text-foreground-muted mt-4">{loc.desc}</p>
                  </div>
                  <div className="mt-6 pt-4 border-t border-surface-border space-y-2 text-xs text-foreground-muted">
                    <p className="flex items-center gap-1.5">
                      <WifiOff className="w-3.5 h-3.5 text-primary shrink-0" />
                      <span>Web &amp; Mobile responsive, LAN, Bluetooth, Cloud chiffré</span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-success shrink-0" />
                      <span>Suspension possible tant que le paiement n&apos;est pas intégral</span>
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Section Nous contacter */}
        <section id="contact" className="py-20 bg-surface border-t border-surface-border scroll-mt-20">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-5xl">
            <div className="text-center mb-12">
              <h2 className="text-3xl font-bold font-heading mb-3">{dict.landing.nav.contact}</h2>
              <p className="text-foreground-muted max-w-2xl mx-auto">
                Une question sur SIGGIE Cloud, une demande de clé de licence SIGGIE Local ou un accompagnement pour votre GIE ? Notre équipe vous répond rapidement.
              </p>
            </div>
            <div className="grid md:grid-cols-5 gap-8 items-start">
              <div className="md:col-span-2 space-y-4">
                <div className="rounded-2xl border border-surface-border bg-background p-6 space-y-4">
                  <h3 className="font-bold text-lg">Coordonnées directes</h3>
                  <a
                    href="tel:+221708484298"
                    className="flex items-center gap-3 text-sm font-medium text-foreground hover:text-primary transition-colors"
                  >
                    <span className="p-2 rounded-lg bg-primary/10 text-primary">
                      <Phone className="w-4 h-4" />
                    </span>
                    <span>+221 70 848 42 98</span>
                  </a>
                  <a
                    href="https://wa.me/221708484298?text=Bonjour%20Demba%20Solution%2C%20je%20souhaite%20des%20informations%20sur%20SIGGIE."
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 text-sm font-medium text-success hover:underline"
                  >
                    <span className="p-2 rounded-lg bg-success/10 text-success">
                      <Phone className="w-4 h-4" />
                    </span>
                    <span>Discuter sur WhatsApp</span>
                  </a>
                  <a
                    href="mailto:support@dembasolution.com"
                    className="flex items-center gap-3 text-sm font-medium text-foreground hover:text-primary transition-colors"
                  >
                    <span className="p-2 rounded-lg bg-primary/10 text-primary">
                      <Mail className="w-4 h-4" />
                    </span>
                    <span>support@dembasolution.com</span>
                  </a>
                  <p className="text-xs text-foreground-muted pt-2 border-t border-surface-border">
                    Assistance disponible du lundi au vendredi, de 9h à 18h (Dakar).
                  </p>
                </div>
              </div>
              <div className="md:col-span-3 rounded-2xl border border-surface-border bg-background p-6">
                <ContactProspectForm t={dict.landing.contact} />
              </div>
            </div>
          </div>
        </section>

        {/* CTA final */}
        <section className="py-16 bg-background text-center">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <Link href="/signup" className="inline-flex items-center gap-2 rounded-full bg-primary px-8 py-4 text-lg font-semibold text-white shadow-lg hover:bg-primary-hover hover:scale-105 transition-all">
              {d.cta_text} <ArrowRight className="w-5 h-5" />
            </Link>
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
