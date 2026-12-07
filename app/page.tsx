import Link from 'next/link'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import {
  ArrowRight,
  Package,
  Smartphone,
  Zap,
  Shield,
  MonitorSmartphone,
  TrendingUp,
  X,
  Users,
  Store,
  Wheat,
  Phone,
  Mail,
  GraduationCap,
  Handshake,
  Activity,
  BedDouble,
  HeartPulse,
  Download,
  HardDrive,
  Croissant,
} from 'lucide-react'
import ClientNavbar from '@/components/ClientNavbar'
import LanguageSelector from '@/components/LanguageSelector'
import ContactProspectForm from '@/components/ContactProspectForm'
import { getDictionary, getLocale } from '@/dictionaries'

function FacebookIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
    </svg>
  )
}

export default async function LandingPage({
  searchParams,
}: {
  searchParams?: Promise<{ message?: string }>
}) {
  const headerList = await headers()
  const host = headerList.get('host') || ''
  if (host.startsWith('siggie.') || host === 'siggie.dembasolution.com') {
    redirect('/decouvrir-siggie')
  }

  const params = await searchParams
  const message = params?.message
  const locale = await getLocale()
  const dict = await getDictionary(locale)

  return (
    <div className="bg-background min-h-screen font-sans text-foreground">
      {message && (
        <div className="bg-danger text-white text-center py-2 px-4 font-medium text-sm">
          {message}
        </div>
      )}

      <ClientNavbar dict={dict} currentLang={locale} />

      <main>
        {/* Hero Section */}
        <section className="relative overflow-hidden py-20 lg:py-32 bg-gradient-to-br from-surface to-background">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
            <div className="text-center max-w-4xl mx-auto animate-float">
              <h1 className="text-5xl md:text-7xl font-bold font-heading tracking-tight text-foreground mb-6">
                {dict.landing.hero.title_1}{' '}
                <span className="text-primary inline-block animate-pulse-slow">
                  {dict.landing.hero.title_2}
                </span>
              </h1>
              <p className="mt-4 text-xl md:text-2xl text-foreground-muted mb-6 leading-relaxed">
                {dict.landing.hero.desc}
              </p>
            </div>
          </div>
          {/* Background decorative elements */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-primary/10 rounded-full blur-3xl -z-10 animate-pulse-slow"></div>
        </section>

        {/* Pourquoi choisir Demba Solution */}
        <section className="py-24 bg-background">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-bold font-heading mb-4">
                {dict.landing.features.title}
              </h2>
              <p className="text-lg text-foreground-muted max-w-2xl mx-auto">
                {dict.landing.features.desc}
              </p>
            </div>
            <div className="grid md:grid-cols-3 gap-8">
              {[
                {
                  icon: Zap,
                  title: dict.landing.features.f1_title,
                  desc: dict.landing.features.f1_desc,
                },
                {
                  icon: Shield,
                  title: dict.landing.features.f2_title,
                  desc: dict.landing.features.f2_desc,
                },
                {
                  icon: MonitorSmartphone,
                  title: dict.landing.features.f3_title,
                  desc: dict.landing.features.f3_desc,
                },
              ].map((feature, i) => (
                <div
                  key={i}
                  className="p-8 rounded-2xl bg-surface border border-surface-border hover:shadow-lg transition-all group"
                >
                  <div className="w-14 h-14 bg-primary/10 rounded-xl flex items-center justify-center mb-6 group-hover:bg-primary group-hover:text-white transition-colors">
                    <feature.icon className="w-7 h-7 text-primary group-hover:text-white" />
                  </div>
                  <h3 className="text-xl font-bold mb-3">{feature.title}</h3>
                  <p className="text-foreground-muted">{feature.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Roadmap / Nos Produits */}
        <section id="produits" className="py-24 bg-surface">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-bold font-heading mb-4">
                {dict.landing.products.title}
              </h2>
              <p className="text-lg text-foreground-muted max-w-2xl mx-auto">
                {dict.landing.products.desc}
              </p>
            </div>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
              {/* Produit 1 : SIGGIE */}
              <div className="relative overflow-hidden rounded-2xl bg-background border border-surface-border shadow-sm p-8">
                <div className="absolute top-0 right-0 bg-success text-white text-xs font-bold px-3 py-1 rounded-bl-lg">
                  {dict.landing.products.online_badge}
                </div>
                <Package className="w-10 h-10 text-primary mb-4" />
                <h3 className="text-2xl font-bold mb-2">SIGGIE</h3>
                <p className="text-foreground-muted mb-6">
                  {dict.landing.products.siggie_desc}
                </p>
                <Link
                  href="/decouvrir-siggie"
                  className="text-foreground font-semibold hover:underline flex items-center gap-1 mb-2"
                >
                  {dict.landing.products.discover_link}{' '}
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/decouvrir-siggie#video"
                  className="text-secondary font-semibold hover:underline flex items-center gap-1 mb-2"
                >
                  Vidéo de présentation (29 min){' '}
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/tarifs"
                  className="text-primary font-semibold hover:underline flex items-center gap-1 mb-3"
                >
                  {dict.landing.products.subscribe_link}{' '}
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <div className="pt-3 mt-3 border-t border-surface-border space-y-2">
                  <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                    <HardDrive className="w-3.5 h-3.5 text-primary shrink-0" />
                    <span>SIGGIE Local (Installable sans internet)</span>
                  </p>
                  <p className="text-[11px] text-foreground-muted">
                    Essai gratuit 7 jours · Licences illimitées 150k · 250k · 300k FCFA ou dès 40k F/an.
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href="/downloads/SIGGIE-Local-Setup.exe"
                      download="SIGGIE-Local-Setup.exe"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-primary/10 px-3 py-1.5 text-xs font-bold text-primary hover:bg-primary hover:text-white transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Windows (.exe)
                    </a>
                    <a
                      href="/downloads/SIGGIE-Local-Installer-Mac.command"
                      download="SIGGIE-Local-Installer-Mac.command"
                      className="inline-flex items-center gap-1 rounded-lg border border-primary/30 px-2.5 py-1.5 text-xs font-semibold text-primary hover:bg-primary hover:text-white transition-colors"
                    >
                      macOS
                    </a>
                    <a
                      href="/local-app/index.html"
                      className="inline-flex items-center gap-1 rounded-lg border border-surface-border px-2.5 py-1.5 text-xs font-semibold text-foreground hover:border-primary transition-colors"
                    >
                      Mobile Android / iOS
                    </a>
                  </div>
                </div>
              </div>

              {/* Produit 2 : D-HOTEL */}
              <div className="relative overflow-hidden rounded-2xl bg-amber-500/5 border border-amber-500/20 shadow-lg p-8 animate-float hover:shadow-amber-500/30 transition-shadow">
                <div className="absolute top-0 right-0 bg-success text-white text-xs font-bold px-3 py-1 rounded-bl-lg">
                  Nouveau
                </div>
                <div className="absolute -right-6 -top-6 w-24 h-24 bg-amber-500/10 rounded-full blur-2xl"></div>
                <BedDouble className="w-10 h-10 text-amber-600 mb-4 animate-pulse-slow" />
                <h3 className="text-2xl font-bold mb-2 text-amber-600">D-HOTEL</h3>
                <p className="text-foreground-muted mb-6">
                  Solution hôtelière intégrée : PMS planning des chambres, caisse tactile POS restaurant/bar, séminaires MICE, gouvernance et RevPAR.
                </p>
                <div className="flex flex-col gap-2">
                  <a
                    href="https://d-hotel.dembasolution.com/decouvrir-dhotel"
                    className="text-foreground font-semibold hover:underline flex items-center gap-1"
                  >
                    Découvrir & Démo interactive <ArrowRight className="w-4 h-4" />
                  </a>
                  <a
                    href="https://d-hotel.dembasolution.com/guide"
                    className="text-foreground-muted hover:text-foreground text-sm flex items-center gap-1"
                  >
                    Guide d&apos;utilisation <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                  <a
                    href="https://d-hotel.dembasolution.com/tarifs"
                    className="text-amber-600 font-semibold hover:underline flex items-center gap-1"
                  >
                    Tarifs & Formules <ArrowRight className="w-4 h-4" />
                  </a>
                  <a
                    href="https://d-hotel.dembasolution.com/login"
                    className="text-xs font-medium text-slate-500 hover:text-foreground flex items-center gap-1"
                  >
                    Espace Connexion <ArrowRight className="w-3 h-3" />
                  </a>
                </div>
              </div>

              {/* Produit 3 : D-SANTÉ */}
              <div className="relative overflow-hidden rounded-2xl bg-emerald-500/5 border border-emerald-500/20 shadow-lg p-8 animate-float hover:shadow-emerald-500/30 transition-shadow">
                <div className="absolute top-0 right-0 bg-success text-white text-xs font-bold px-3 py-1 rounded-bl-lg">
                  Nouveau
                </div>
                <div className="absolute -right-6 -top-6 w-24 h-24 bg-emerald-500/10 rounded-full blur-2xl"></div>
                <HeartPulse className="w-10 h-10 text-emerald-600 mb-4 animate-pulse-slow" />
                <h3 className="text-2xl font-bold mb-2 text-emerald-600">D-SANTÉ</h3>
                <p className="text-foreground-muted mb-6">
                  Système clinique & hospitalier : Dossier Patient Informatisé (DPI), triage, ordonnances sécurisées QR, lits et tiers-payant IPM automatisé.
                </p>
                <div className="flex flex-col gap-2">
                  <a
                    href="https://d-sante.dembasolution.com/decouvrir-dsante"
                    className="text-foreground font-semibold hover:underline flex items-center gap-1"
                  >
                    Découvrir & Démo clinique <ArrowRight className="w-4 h-4" />
                  </a>
                  <a
                    href="https://d-sante.dembasolution.com/guide"
                    className="text-foreground-muted hover:text-foreground text-sm flex items-center gap-1"
                  >
                    Guide d&apos;utilisation <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                  <a
                    href="https://d-sante.dembasolution.com/tarifs"
                    className="text-emerald-600 font-semibold hover:underline flex items-center gap-1"
                  >
                    Tarifs & Formules <ArrowRight className="w-4 h-4" />
                  </a>
                  <a
                    href="https://d-sante.dembasolution.com/login"
                    className="text-xs font-medium text-slate-500 hover:text-foreground flex items-center gap-1"
                  >
                    Espace Connexion <ArrowRight className="w-3 h-3" />
                  </a>
                </div>
              </div>

              {/* Produit 4 : D-QUINCA */}
              <div className="relative overflow-hidden rounded-2xl bg-background border border-surface-border shadow-sm p-8">
                <div className="absolute top-0 right-0 bg-success text-white text-xs font-bold px-3 py-1 rounded-bl-lg">
                  {dict.landing.products.online_badge}
                </div>
                <Store className="w-10 h-10 text-primary mb-4" />
                <h3 className="text-2xl font-bold mb-2">D-QUINCA</h3>
                <p className="text-foreground-muted mb-6">
                  {dict.landing.products.dquinca_desc}
                </p>
                <a
                  href="https://d-quinca.dembasolution.com/"
                  className="text-foreground font-semibold hover:underline flex items-center gap-1 mb-2"
                >
                  {dict.landing.products.discover_link_dquinca}{' '}
                  <ArrowRight className="w-4 h-4" />
                </a>
                <a
                  href="https://d-quinca.dembasolution.com/login"
                  className="text-primary font-semibold hover:underline flex items-center gap-1"
                >
                  {dict.landing.products.subscribe_link_dquinca}{' '}
                  <ArrowRight className="w-4 h-4" />
                </a>
              </div>

              {/* Produit 5 : D-INTRANTS */}
              <div className="relative overflow-hidden rounded-2xl bg-background border border-surface-border shadow-sm p-8">
                <div className="absolute top-0 right-0 bg-success text-white text-xs font-bold px-3 py-1 rounded-bl-lg">
                  {dict.landing.products.online_badge}
                </div>
                <Package className="w-10 h-10 text-primary mb-4" />
                <h3 className="text-2xl font-bold mb-2">D-INTRANTS</h3>
                <p className="text-foreground-muted mb-6">
                  {dict.landing.products.dintrants_desc}
                </p>
                <a
                  href="https://d-intrants.dembasolution.com/"
                  className="text-foreground font-semibold hover:underline flex items-center gap-1 mb-2"
                >
                  {dict.landing.products.discover_link_dintrants}{' '}
                  <ArrowRight className="w-4 h-4" />
                </a>
                <a
                  href="https://d-intrants.dembasolution.com/tarifs"
                  className="text-primary font-semibold hover:underline flex items-center gap-1"
                >
                  {dict.landing.products.subscribe_link_dintrants}{' '}
                  <ArrowRight className="w-4 h-4" />
                </a>
              </div>

              {/* Produit 6 : D-AGROBUSINESS */}
              <div className="relative overflow-hidden rounded-2xl bg-background border border-surface-border shadow-sm p-8">
                <div className="absolute top-0 right-0 bg-success text-white text-xs font-bold px-3 py-1 rounded-bl-lg">
                  {dict.landing.products.online_badge}
                </div>
                <Wheat className="w-10 h-10 text-primary mb-4" />
                <h3 className="text-2xl font-bold mb-2">D-AGROBUSINESS</h3>
                <p className="text-foreground-muted mb-6">
                  {dict.landing.products.dagrobusiness_desc}
                </p>
                <a
                  href="https://d-agro.dembasolution.com/decouvrir-dagrobusiness"
                  className="text-foreground font-semibold hover:underline flex items-center gap-1 mb-2"
                >
                  {dict.landing.products.discover_link_dagrobusiness}{' '}
                  <ArrowRight className="w-4 h-4" />
                </a>
                <a
                  href="https://d-agro.dembasolution.com/tarifs"
                  className="text-primary font-semibold hover:underline flex items-center gap-1"
                >
                  {dict.landing.products.subscribe_link_dagrobusiness}{' '}
                  <ArrowRight className="w-4 h-4" />
                </a>
              </div>

              {/* Produit 7 : D-SCHOLAR */}
              <div className="relative overflow-hidden rounded-2xl bg-background border border-surface-border shadow-sm p-8">
                <div className="absolute top-0 right-0 bg-success text-white text-xs font-bold px-3 py-1 rounded-bl-lg">
                  {dict.landing.products.online_badge}
                </div>
                <GraduationCap className="w-10 h-10 text-primary mb-4" />
                <h3 className="text-2xl font-bold mb-2">D-SCHOLAR</h3>
                <p className="text-foreground-muted mb-6">
                  {dict.landing.products.dscholar_desc}
                </p>
                <a
                  href="https://scholar.dembasolution.com/decouvrir-dscholar"
                  className="text-foreground font-semibold hover:underline flex items-center gap-1 mb-2"
                >
                  {dict.landing.products.discover_link_dscholar}{' '}
                  <ArrowRight className="w-4 h-4" />
                </a>
                <a
                  href="https://scholar.dembasolution.com/tarifs"
                  className="text-primary font-semibold hover:underline flex items-center gap-1"
                >
                  {dict.landing.products.subscribe_link_dscholar}{' '}
                  <ArrowRight className="w-4 h-4" />
                </a>
              </div>

              {/* Produit 8 : D-PHARMA */}
              <div className="relative overflow-hidden rounded-2xl bg-primary/5 border border-primary/20 shadow-lg p-8 animate-float hover:shadow-primary/30 transition-shadow">
                <div className="absolute top-0 right-0 bg-success text-white text-xs font-bold px-3 py-1 rounded-bl-lg">
                  Nouveau
                </div>
                <div className="absolute -right-6 -top-6 w-24 h-24 bg-primary/10 rounded-full blur-2xl"></div>
                <Activity className="w-10 h-10 text-primary mb-4 animate-pulse-slow" />
                <h3 className="text-2xl font-bold mb-2 text-primary">D-PHARMA</h3>
                <p className="text-foreground-muted mb-6">
                  Solution complète pour pharmacies : scan code-barres, stocks, facturation et interface labo/client.
                </p>
                <a
                  href="https://d-pharma.dembasolution.com/"
                  className="text-foreground font-semibold hover:underline flex items-center gap-1 mb-2"
                >
                  Découvrir D-Pharma <ArrowRight className="w-4 h-4" />
                </a>
                <a
                  href="https://d-pharma.dembasolution.com/tarifs"
                  className="text-primary font-semibold hover:underline flex items-center gap-1"
                >
                  Voir nos offres <ArrowRight className="w-4 h-4" />
                </a>
              </div>

              {/* Produit 9 : D-FERME */}
              <div className="relative overflow-hidden rounded-2xl bg-primary/5 border border-primary/20 shadow-lg p-8 animate-float hover:shadow-primary/30 transition-shadow">
                <div className="absolute top-0 right-0 bg-success text-white text-xs font-bold px-3 py-1 rounded-bl-lg">
                  Nouveau
                </div>
                <div className="absolute -right-6 -top-6 w-24 h-24 bg-primary/10 rounded-full blur-2xl"></div>
                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary mb-4 font-bold text-xl">
                  🐄
                </div>
                <h3 className="text-2xl font-bold mb-2 text-primary">D-FERME</h3>
                <p className="text-foreground-muted mb-6">
                  Solution multi-espèces (volailles, bovins, ruminants, porcins) : suivi des bandes, traçabilité par boucle, sécurité sanitaire et marges.
                </p>
                <a
                  href="https://d-ferme.dembasolution.com/"
                  className="text-foreground font-semibold hover:underline flex items-center gap-1 mb-2"
                >
                  Découvrir D-Ferme <ArrowRight className="w-4 h-4" />
                </a>
                <a
                  href="https://d-ferme.dembasolution.com/tarifs"
                  className="text-primary font-semibold hover:underline flex items-center gap-1"
                >
                  Voir nos offres <ArrowRight className="w-4 h-4" />
                </a>
              </div>

              {/* Produit 11 : D-LICES */}
              <div className="relative overflow-hidden rounded-2xl bg-amber-600/5 border border-amber-600/20 shadow-lg p-8 hover:shadow-amber-600/25 transition-shadow">
                <div className="absolute top-0 right-0 bg-success text-white text-xs font-bold px-3 py-1 rounded-bl-lg">
                  Nouveau
                </div>
                <Croissant className="w-10 h-10 text-amber-700 mb-4" />
                <h3 className="text-2xl font-bold mb-2 text-amber-700">D-LICES</h3>
                <p className="text-foreground-muted mb-6">
                  Gestion complète de boulangerie &amp; pâtisserie : caisse POS, fournil &amp; recettes (rendement 50 kg), cérémonies, kiosques, tickets thermiques, Rapport Z &amp; synchro QR/Bluetooth.
                </p>
                <div className="flex flex-col gap-2">
                  <a
                    href="https://d-lices.dembasolution.com/installer"
                    className="text-foreground font-semibold hover:underline flex items-center gap-1"
                  >
                    Découvrir &amp; Installer D-lices <ArrowRight className="w-4 h-4" />
                  </a>
                  <a
                    href="https://d-lices.dembasolution.com/installer#tarifs"
                    className="text-amber-700 font-semibold hover:underline flex items-center gap-1"
                  >
                    Licences illimitées dès 50 000 F <ArrowRight className="w-4 h-4" />
                  </a>
                  <a
                    href="https://d-lices.dembasolution.com/"
                    className="text-xs font-medium text-foreground-muted hover:text-foreground flex items-center gap-1"
                  >
                    Ouvrir l&apos;application PWA <ArrowRight className="w-3 h-3" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Astuces & Blog */}
        <section id="astuces" className="py-24 bg-surface border-t border-surface-border">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-bold font-heading mb-4">
                {dict.landing.tips.title}
              </h2>
            </div>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
              <div className="bg-background p-6 rounded-2xl border border-surface-border hover:shadow-md transition-all cursor-pointer">
                <div className="w-12 h-12 bg-info/10 rounded-lg flex items-center justify-center mb-4">
                  <Smartphone className="w-6 h-6 text-info" />
                </div>
                <h4 className="font-bold text-xl mb-2">{dict.landing.tips.tip1}</h4>
                <p className="text-foreground-muted">{dict.landing.tips.tip1_desc}</p>
              </div>
              <div className="bg-background p-6 rounded-2xl border border-surface-border hover:shadow-md transition-all cursor-pointer">
                <div className="w-12 h-12 bg-success/10 rounded-lg flex items-center justify-center mb-4">
                  <TrendingUp className="w-6 h-6 text-success" />
                </div>
                <h4 className="font-bold text-xl mb-2">{dict.landing.tips.tip2}</h4>
                <p className="text-foreground-muted">{dict.landing.tips.tip2_desc}</p>
              </div>
              <div className="bg-background p-6 rounded-2xl border border-surface-border hover:shadow-md transition-all cursor-pointer">
                <div className="w-12 h-12 bg-warning/10 rounded-lg flex items-center justify-center mb-4">
                  <Users className="w-6 h-6 text-warning" />
                </div>
                <h4 className="font-bold text-xl mb-2">{dict.landing.tips.tip3}</h4>
                <p className="text-foreground-muted">{dict.landing.tips.tip3_desc}</p>
              </div>
            </div>
          </div>
        </section>

        {/* Nous contacter (prospects) */}
        <section
          id="contact"
          className="py-24 bg-background border-t border-surface-border scroll-mt-16"
        >
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-12">
              <h2 className="text-3xl md:text-4xl font-bold font-heading mb-4">
                {dict.landing.contact.title}
              </h2>
              <p className="text-lg text-foreground-muted max-w-2xl mx-auto">
                {dict.landing.contact.desc}
              </p>
            </div>
            <div className="space-y-6 max-w-4xl mx-auto">
              <div className="grid gap-6 sm:grid-cols-2">
                <div className="flex items-start gap-4 bg-surface p-6 rounded-2xl border border-surface-border">
                  <div className="w-10 h-10 shrink-0 bg-primary/10 rounded-lg flex items-center justify-center">
                    <Phone className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">{dict.landing.contact.phone}</p>
                    <a
                      href="tel:+221708484298"
                      dir="ltr"
                      className="mt-1 block font-medium hover:text-primary transition-colors"
                    >
                      +221 70 848 42 98
                    </a>
                  </div>
                </div>
                <div className="flex items-start gap-4 bg-surface p-6 rounded-2xl border border-surface-border">
                  <div className="w-10 h-10 shrink-0 bg-primary/10 rounded-lg flex items-center justify-center">
                    <Mail className="w-5 h-5 text-primary" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{dict.landing.contact.email}</p>
                    <a
                      href="mailto:support@dembasolution.com"
                      dir="ltr"
                      className="mt-1 block font-medium hover:text-primary transition-colors"
                    >
                      support@dembasolution.com
                    </a>
                  </div>
                </div>
              </div>
              <div className="bg-surface p-6 sm:p-8 rounded-2xl border border-surface-border shadow-sm">
                <ContactProspectForm t={dict.landing.contact} />
              </div>
            </div>
          </div>
        </section>

        {/* Section Communauté & Page Facebook */}
        <section
          id="facebook-communaute"
          className="py-20 bg-surface border-t border-surface-border"
        >
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mx-auto text-center mb-10">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary/10 text-primary text-sm font-semibold mb-4">
                <FacebookIcon className="w-4 h-4" />
                Actualités & Réseau
              </div>
              <h2 className="text-3xl md:text-4xl font-bold font-heading mb-3">
                Rejoignez-nous sur Facebook
              </h2>
              <p className="text-foreground-muted text-base">
                Suivez en direct le déploiement de nos solutions au Sénégal et en Afrique de l&apos;Ouest, nos conseils de gestion et les retours d&apos;expérience de nos utilisateurs.
              </p>
            </div>

            <div className="w-full flex justify-center">
              <div className="w-full max-w-[540px] bg-background rounded-2xl p-4 sm:p-6 border border-surface-border shadow-sm flex flex-col items-center">
                <div className="w-full overflow-hidden rounded-xl flex justify-center bg-surface border border-surface-border/50">
                  <iframe
                    src="https://www.facebook.com/plugins/post.php?href=https%3A%2F%2Fweb.facebook.com%2Fpermalink.php%3Fstory_fbid%3Dpfbid02QKYcQXXdsajv3Wv1wZTpgsyTeXkJVGgW6QTjJeW14K4UcxcELpZ3tDSY1WpPsEmnl%26id%3D61594849708479&show_text=true&width=500"
                    width="100%"
                    height="304"
                    style={{ border: 'none', overflow: 'hidden' }}
                    scrolling="no"
                    frameBorder="0"
                    allowFullScreen={true}
                    allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
                    title="Publication Facebook DembaSolution"
                    className="max-w-[500px]"
                  />
                </div>
                <a
                  href="https://web.facebook.com/permalink.php?story_fbid=pfbid02QKYcQXXdsajv3Wv1wZTpgsyTeXkJVGgW6QTjJeW14K4UcxcELpZ3tDSY1WpPsEmnl&id=61594849708479"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline group"
                >
                  <FacebookIcon className="w-4 h-4" />
                  <span>Consulter notre page Facebook officielle</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-foreground text-background py-12">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <span className="text-2xl font-bold font-heading text-background mb-4 block">
            DEMBA SOLUTION
          </span>
          <p className="text-background/70 mb-8 max-w-md mx-auto">
            {dict.landing.footer.desc}
          </p>
          <div className="flex justify-center items-center gap-6 mb-8">
            <LanguageSelector currentLang={locale} />
            <a
              href="https://web.facebook.com/permalink.php?story_fbid=pfbid02QKYcQXXdsajv3Wv1wZTpgsyTeXkJVGgW6QTjJeW14K4UcxcELpZ3tDSY1WpPsEmnl&id=61594849708479"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Page Facebook DembaSolution"
              className="inline-flex items-center gap-2 text-sm text-background/80 hover:text-white transition-colors"
            >
              <FacebookIcon className="w-5 h-5" />
              <span>Facebook</span>
            </a>
          </div>
          <p className="text-background/50 text-sm">
            © {new Date().getFullYear()} Demba Solution.
          </p>
          <Link
            href="/admin"
            className="inline-block mt-3 text-sm text-background/70 underline underline-offset-2 hover:text-background transition-colors"
          >
            Administration
          </Link>
        </div>
      </footer>
    </div>
  )
}
