import { useEffect, useState } from "react"
import { toast } from "sonner"
import {
  ArrowRight,
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  CreditCard,
  Download,
  Image,
  Mail,
  MoreHorizontal,
  Phone,
  Settings,
  Share2,
  Smartphone,
  Users,
} from "lucide-react"
import { APP_DOWNLOAD_CONFIG, getShareableAppDownloadUrl } from "@/config/appDownload"
import { COMPANY_CONFIG } from "@/config/company"

const QUICK_MENU_ITEMS = [
  { label: "Members", icon: Users },
  { label: "Events", icon: Calendar },
  { label: "Groups", icon: Users },
  { label: "Payments", icon: CreditCard },
  { label: "Gallery", icon: Image },
  { label: "More", icon: MoreHorizontal },
] as const

const INSTALL_STEPS = [
  {
    step: "1",
    icon: Download,
    title: "Download APK",
    description: `Tap the Download button above to download the official JSSG Community APK.`,
  },
  {
    step: "2",
    icon: Settings,
    title: "Allow Installation",
    description: 'Open the downloaded APK and allow "Install from this source" if prompted.',
  },
  {
    step: "3",
    icon: CheckCircle2,
    title: "Install & Login",
    description: "Install the app, open it, and sign in using your registered member credentials.",
  },
] as const

const DISCLAIMER_ITEMS = [
  "Download the app only from the official JSSG website.",
  "The app is intended for authorized JSSG community members and official community activities.",
  "Keep your login credentials and OTPs confidential.",
  "Use member information responsibly and do not share it with unauthorized individuals.",
  "While reasonable security measures are in place, complete data security cannot be guaranteed. Report any suspicious activity to the JSSG administration.",
  "JSSG reserves the right to update app features, permissions, and usage guidelines.",
] as const

function GooglePlayLogo() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6 shrink-0">
      <path fill="#4285F4" d="M3.6 2.3A1.4 1.4 0 0 0 3 3.5v17a1.4 1.4 0 0 0 .6 1.2l.1.1 9.5-9.5v-.2L3.7 2.2l-.1.1Z" />
      <path fill="#34A853" d="m16.4 15.3-3.2-3.2v-.2l3.2-3.2.1.1 3.7 2.1c1.1.6 1.1 1.6 0 2.2l-3.7 2.1-.1.1Z" />
      <path fill="#FBBC05" d="M16.5 15.2 13.2 12 3.6 21.6c.4.4 1 .4 1.7.1l11.2-6.5Z" />
      <path fill="#EA4335" d="M16.5 8.8 5.3 2.3c-.7-.4-1.3-.3-1.7.1L13.2 12l3.3-3.2Z" />
    </svg>
  )
}

function AppleLogo() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6 shrink-0 fill-current">
      <path d="M16.4 12.7c0-2.1 1.7-3.1 1.8-3.2-1-1.4-2.5-1.6-3-1.6-1.3-.1-2.5.8-3.2.8-.7 0-1.7-.8-2.8-.7-1.4 0-2.7.8-3.5 2.1-1.5 2.6-.4 6.4 1 8.5.7 1 1.5 2.2 2.6 2.1 1 0 1.4-.7 2.7-.7 1.3 0 1.6.7 2.7.7 1.1 0 1.9-1 2.5-2.1.8-1.2 1.1-2.3 1.1-2.4-.1 0-2.1-.8-2.1-3.4ZM14.3 6.5c.6-.7 1-1.7.9-2.7-.9 0-1.9.6-2.5 1.3-.5.6-1 1.6-.9 2.6 1 .1 2-.5 2.5-1.2Z" />
    </svg>
  )
}

interface StoreBadgeProps {
  store: "google" | "apple"
  href: string
}

function StoreBadge({ store, href }: StoreBadgeProps) {
  const isGoogle = store === "google"
  const label = isGoogle ? "Google Play" : "App Store"
  const caption = isGoogle ? "GET IT ON" : "Download on the"

  const content = (
    <div className="flex items-center gap-2.5">
      {isGoogle ? <GooglePlayLogo /> : <AppleLogo />}
      <div className="text-left leading-tight">
        <div className="text-[9px] font-medium tracking-wider uppercase text-white/75">{caption}</div>
        <div className="text-sm font-semibold tracking-tight text-white">{label}</div>
      </div>
      {!href && (
        <span className="ml-1 rounded-full bg-white/15 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-[#F5D27A]">
          Soon
        </span>
      )}
    </div>
  )

  const baseClass =
    "inline-flex items-center justify-center rounded-xl border border-white/15 bg-[#151211] px-4 py-2 text-white shadow-md transition-all hover:-translate-y-0.5 hover:bg-[#241B17]"

  if (href) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={baseClass}>
        {content}
      </a>
    )
  }

  return (
    <button
      type="button"
      onClick={() =>
        toast.info(`${label} release is coming soon`, {
          description: "Use the official Android APK download button above to install the app right now.",
        })
      }
      className={baseClass}
    >
      {content}
    </button>
  )
}

function PhoneMockupShowcase() {
  return (
    <div className="relative mx-auto flex w-full max-w-[440px] items-center justify-center pt-2 lg:pt-0 select-none">
      {/* Subtle warm radial glow behind the phones */}
      <div className="pointer-events-none absolute inset-6 rounded-full bg-[#F5D27A]/30 blur-3xl" />

      <div className="relative mx-auto w-[305px] sm:w-[390px] h-[365px] sm:h-[440px]">
        {/* Back Right Phone: Home / Dashboard Screen */}
        <div className="absolute right-1 sm:right-2 top-3 sm:top-4 z-10 rotate-[5deg] w-[172px] sm:w-[218px] h-[325px] sm:h-[400px] rounded-[28px] sm:rounded-[32px] border-[5px] sm:border-[6px] border-[#1E1614] bg-[#FAF6F0] shadow-[0_24px_55px_rgba(38,27,20,0.3)] overflow-hidden">
          {/* Dynamic island & status bar */}
          <div className="bg-[#560D21] px-3 sm:px-3.5 pt-2 pb-2.5 text-white">
            <div className="flex items-center justify-between text-[8px] sm:text-[9px] font-semibold text-white/90 mb-1.5">
              <span>9:41</span>
              <span className="h-2.5 sm:h-3 w-10 sm:w-12 rounded-full bg-black/70" />
              <span>5G</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <div className="flex size-4 sm:size-5 items-center justify-center rounded-md bg-white/15 p-0.5">
                  <img src="/hand_icon.png" alt="" className="size-full object-contain" />
                </div>
                <span className="text-[10px] sm:text-[11px] font-bold tracking-tight">JSSG Community</span>
              </div>
              <Bell className="size-3 sm:size-3.5 text-[#F5D27A]" />
            </div>
          </div>

          {/* Temple hero banner inside app */}
          <div className="p-2 sm:p-2.5 space-y-2 sm:space-y-2.5">
            <div className="relative h-16 sm:h-24 overflow-hidden rounded-xl border border-[#E8DFD1] shadow-xs">
              <img
                src="/background_temple_image.png"
                alt="Jain Temple"
                className="size-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
            </div>

            {/* 3x2 Quick Menu Grid */}
            <div className="grid grid-cols-3 gap-1 sm:gap-1.5">
              {QUICK_MENU_ITEMS.map(({ label, icon: Icon }) => (
                <div
                  key={label}
                  className="flex flex-col items-center justify-center rounded-lg border border-[#EFE5D5] bg-white py-1.5 sm:py-2 px-1 shadow-[0_1px_3px_rgba(43,30,22,0.04)]"
                >
                  <div className="flex size-5 sm:size-6 items-center justify-center rounded-md bg-[#FAF1E2] text-[#6B1229]">
                    <Icon className="size-3 sm:size-3.5" />
                  </div>
                  <span className="mt-1 text-[7px] sm:text-[8px] font-semibold text-[#3D2B1F] truncate max-w-full">
                    {label}
                  </span>
                </div>
              ))}
            </div>

            {/* Upcoming Events Preview */}
            <div className="space-y-1 pt-0.5">
              <div className="flex items-center justify-between text-[8px] sm:text-[9px] font-bold text-[#3D2B1F]">
                <span>Upcoming Events</span>
                <span className="text-[#9E5E0D]">View All →</span>
              </div>
              <div className="rounded-xl border border-[#EFE5D5] bg-white p-1.5 sm:p-2 shadow-xs">
                <p className="text-[9px] sm:text-[10px] font-bold text-[#520C24]">JSSG Annual Meet</p>
                <p className="text-[7px] sm:text-[8px] text-[#7C6C5E]">Indore • Federation Gathering</p>
              </div>
            </div>
          </div>
        </div>

        {/* Front Left Phone: Branded Splash Screen */}
        <div className="absolute left-1 sm:left-2 bottom-2 sm:bottom-3 z-20 -rotate-[5deg] w-[182px] sm:w-[232px] h-[340px] sm:h-[422px] rounded-[30px] sm:rounded-[34px] border-[5px] sm:border-[6px] border-[#1A1311] bg-gradient-to-b from-[#6B1228] via-[#530C1E] to-[#3B0613] text-white shadow-[0_28px_65px_rgba(38,27,20,0.42)] overflow-hidden flex flex-col justify-between">
          {/* Status bar & notch */}
          <div className="px-3.5 sm:px-4 pt-2 sm:pt-2.5 flex items-center justify-between text-[8px] sm:text-[9px] font-semibold text-white/90">
            <span>9:41</span>
            <span className="h-3 sm:h-3.5 w-11 sm:w-14 rounded-full bg-black/75" />
            <span>100%</span>
          </div>

          {/* Center Emblem + Title */}
          <div className="relative z-10 px-3 sm:px-4 text-center -mt-4 sm:-mt-6">
            <div className="mx-auto mb-2.5 sm:mb-3 flex size-16 sm:size-24 items-center justify-center rounded-full bg-white/5 ring-1 ring-[#F2C96D]/25 p-2.5 sm:p-3">
              <img
                src="/hand_icon.png"
                alt="JSSG Ahimsa Hand"
                className="size-full object-contain drop-shadow-[0_4px_12px_rgba(242,201,109,0.35)]"
              />
            </div>
            <h2 className="font-serif-display text-xl sm:text-[26px] font-bold leading-tight tracking-tight text-white">
              JSSG
              <span className="block">Community</span>
            </h2>
            <p className="mt-1.5 sm:mt-2 text-[8px] sm:text-[10px] font-medium tracking-wider text-[#F5D27A]/90">
              Connect • Collaborate • Grow
            </p>
          </div>

          {/* Subtle Temple Silhouette at bottom of splash screen */}
          <div className="relative h-20 sm:h-28 w-full overflow-hidden">
            <img
              src="/jain_temple.png"
              alt=""
              className="mx-auto h-full w-auto object-contain opacity-25 mix-blend-luminosity translate-y-2"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#3B0613] via-transparent to-transparent" />
            <div className="absolute bottom-2 inset-x-0 flex justify-center">
              <span className="h-1 w-16 sm:w-20 rounded-full bg-white/35" />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function DownloadAppPage() {
  const [copied, setCopied] = useState(false)
  const [isDisclaimerOpen, setIsDisclaimerOpen] = useState(false)
  const shareUrl = getShareableAppDownloadUrl()

  useEffect(() => {
    const previousTitle = document.title
    document.title = "Download JSSG Jain Community Mobile App"
    return () => {
      document.title = previousTitle
    }
  }, [])

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl)
      setCopied(true)
      toast.success("App download link copied", {
        description: "Share this link directly with community members.",
      })
      window.setTimeout(() => setCopied(false), 2500)
    } catch {
      toast.error("Could not copy automatically", {
        description: `Please copy from the address bar: ${shareUrl}`,
      })
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF6EE] text-[#2B1E16] antialiased overflow-x-clip">
      {/* Hero Banner Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#FBF8F1] via-[#F7F1E5] to-[#F3E9D6]">
        {/* Right-side Temple Backdrop matching banner aesthetic */}
        <div className="pointer-events-none absolute inset-y-0 right-0 w-full lg:w-[62%] overflow-hidden">
          <img
            src="/background_temple_image.png"
            alt=""
            className="size-full object-cover object-center scale-x-[-1] opacity-35 sm:opacity-45 lg:opacity-65"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#FBF8F1] via-[#FBF8F1]/85 lg:via-[#FBF8F1]/45 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#FAF6EE] via-transparent to-[#FBF8F1]/40" />
        </div>

        {/* Clean Top Header Bar (No Admin Login Links) */}
        <header className="relative z-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 pt-4 sm:pt-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 sm:size-10 items-center justify-center rounded-xl bg-[#520C24] p-1.5 shadow-sm ring-1 ring-[#C5A059]/30">
              <img src="/hand_icon.png" alt="JSSG Logo" className="size-full object-contain" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#3D0A1B] leading-none">{COMPANY_CONFIG.shortName}</p>
              <p className="text-[11px] text-[#7C6C5E] mt-0.5">Official Mobile App Portal</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E4D5BE] bg-white/90 px-3.5 py-1.5 text-xs font-semibold text-[#520C24] shadow-xs backdrop-blur-xs transition-all hover:bg-white hover:border-[#C5A059]"
          >
            {copied ? <Check className="size-3.5 text-emerald-600" /> : <Share2 className="size-3.5" />}
            <span>{copied ? "Link Copied" : "Share App Link"}</span>
          </button>
        </header>

        {/* Main 2-Column Hero Content */}
        <div className="relative z-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 pt-8 pb-24 sm:pt-12 sm:pb-28 lg:pt-10 lg:pb-32">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-10 lg:gap-8">
            {/* Left Content */}
            <div className="min-w-0 lg:col-span-6 text-center lg:text-left">
              <h1 className="font-serif-display text-3xl sm:text-5xl lg:text-[52px] font-bold tracking-tight leading-[1.08] text-[#4A0B1E]">
                JSSG Jain Community
                <span className="block mt-1 font-sans font-extrabold text-[#DA9A22] tracking-tight">
                  Mobile App
                </span>
              </h1>

              <p className="mt-4 mx-auto lg:mx-0 max-w-xl text-sm sm:text-base text-[#4A3A31] leading-relaxed">
                Stay connected with your community, access member details, events, and more — anytime, anywhere.
              </p>

              {/* Primary APK Download CTA */}
              <div className="mt-7 flex flex-col items-center lg:items-start gap-2.5">
                <a
                  href={APP_DOWNLOAD_CONFIG.apkUrl}
                  download={APP_DOWNLOAD_CONFIG.apkFileName}
                  onClick={() =>
                    toast.success("Downloading JSSG Community App", {
                      description: `Saving ${APP_DOWNLOAD_CONFIG.apkFileName}`,
                    })
                  }
                  className="max-w-full inline-flex items-center justify-center gap-2.5 sm:gap-3 rounded-full bg-gradient-to-r from-[#6B1228] to-[#520C24] px-5 py-3 sm:px-8 sm:py-4 text-sm sm:text-base font-semibold text-white shadow-[0_14px_30px_rgba(82,12,36,0.3)] transition-all hover:-translate-y-0.5 hover:from-[#7A162F] hover:to-[#61102B] active:translate-y-0"
                >
                  <Download className="size-5 stroke-[2.2]" />
                  <span>Download JSSG Community App</span>
                  <ArrowRight className="size-4" />
                </a>

                <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2 text-xs text-[#6E5A4F]">
                  <span className="inline-flex items-center gap-1 font-medium text-[#520C24]">
                    <Smartphone className="size-3.5" />
                    {APP_DOWNLOAD_CONFIG.platform}
                  </span>
                  <span>•</span>
                  <span>Updated {APP_DOWNLOAD_CONFIG.releaseDate}</span>
                  <span>•</span>
                  <span>Official Release</span>
                </div>
              </div>

              {/* Available on Store Badges */}
              <div className="mt-7 max-w-md mx-auto lg:mx-0">
                <div className="flex items-center gap-3 text-xs font-medium text-[#6E5A4F]">
                  <span className="h-px flex-1 bg-[#D8CBB8]" />
                  <span>Available on</span>
                  <span className="h-px flex-1 bg-[#D8CBB8]" />
                </div>

                <div className="mt-3.5 flex flex-wrap items-center justify-center lg:justify-start gap-3">
                  <StoreBadge store="google" href={APP_DOWNLOAD_CONFIG.playStoreUrl} />
                  <StoreBadge store="apple" href={APP_DOWNLOAD_CONFIG.appStoreUrl} />
                </div>
              </div>
            </div>

            {/* Right Dual Phone Preview */}
            <div className="min-w-0 lg:col-span-6">
              <PhoneMockupShowcase />
            </div>
          </div>
        </div>

        {/* Flowing Gold & Maroon Bottom Wave */}
        <div className="pointer-events-none absolute bottom-0 inset-x-0 z-10 leading-none">
          <svg
            viewBox="0 0 1440 150"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="h-20 sm:h-28 lg:h-32 w-full"
          >
            <path
              fill="#E5B047"
              d="M0,74 C240,18 470,126 760,92 C1040,58 1240,12 1440,54 L1440,150 L0,150 Z"
            />
            <path
              fill="#5A0D23"
              d="M0,104 C280,52 540,136 850,102 C1100,74 1290,40 1440,78 L1440,150 L0,150 Z"
            />
            <path
              fill="#FAF6EE"
              d="M0,136 C380,122 980,122 1440,136 L1440,150 L0,150 Z"
            />
          </svg>
        </div>
      </section>

      {/* Overlapping Shareable Link Bar */}
      <section className="relative z-30 -mt-12 sm:-mt-16 px-4 sm:px-6 lg:px-10">
        <div className="max-w-5xl mx-auto rounded-2xl border border-[#EFE5D5] bg-white p-5 sm:p-6 shadow-[0_14px_38px_rgba(43,30,22,0.08)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <p className="text-sm font-bold text-[#3D0A1B]">
              Share this Download Page with Community Members
            </p>
            <p className="text-xs text-[#6E5A4F] break-all font-mono">{shareUrl}</p>
          </div>
          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#520C24] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#3E081A]"
          >
            {copied ? <Check className="size-4 text-emerald-300" /> : <Copy className="size-4" />}
            <span>{copied ? "Copied Link" : "Copy Download Link"}</span>
          </button>
        </div>
      </section>

      {/* Simple Android APK Installation Guide + Important Disclaimer */}
      <main className="flex-1 py-10 sm:py-14 px-4 sm:px-6 lg:px-10">
        <div className="max-w-5xl mx-auto space-y-8">
          <div className="text-center max-w-2xl mx-auto">
            <span className="inline-block rounded-full bg-[#F7EBCE] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#520C24]">
              Quick Setup Guide
            </span>
            <h2 className="mt-2.5 font-serif-display text-2xl sm:text-3xl font-bold text-[#2B1E16]">
              How to Install on Android
            </h2>
            <p className="mt-1.5 text-xs sm:text-sm text-[#7C6C5E]">
              Follow these three simple steps after tapping the download button above.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
            {INSTALL_STEPS.map(({ step, icon: Icon, title, description }) => (
              <div
                key={step}
                className="rounded-2xl border border-[#EFE5D5] bg-white p-5 shadow-[0_6px_20px_rgba(43,30,22,0.04)]"
              >
                <div className="flex items-center justify-between">
                  <div className="flex size-10 items-center justify-center rounded-xl bg-[#520C24] text-white">
                    <Icon className="size-5" />
                  </div>
                  <span className="text-xs font-bold uppercase tracking-wider text-[#C5A059]">
                    Step {step}
                  </span>
                </div>
                <h3 className="mt-4 text-base font-bold text-[#2B1E16]">{title}</h3>
                <p className="mt-1.5 text-xs sm:text-sm text-[#6E5A4F] leading-relaxed break-words">{description}</p>
              </div>
            ))}
          </div>

          {/* Collapsible Important Disclaimer Card */}
          <div className="rounded-2xl border border-[#E8D9C2] bg-[#F7F1E5] shadow-[0_6px_20px_rgba(43,30,22,0.04)] overflow-hidden">
            <button
              type="button"
              onClick={() => setIsDisclaimerOpen((prev) => !prev)}
              aria-expanded={isDisclaimerOpen}
              className="w-full p-5 sm:p-6 flex items-center justify-between gap-4 text-left transition-colors hover:bg-[#F3E9D6]/70"
            >
              <span className="text-sm sm:text-base font-bold text-[#3D0A1B]">
                Important Disclaimer
              </span>
              <ChevronRight
                aria-hidden="true"
                className={`size-5 shrink-0 text-[#520C24] transition-transform duration-200 ${
                  isDisclaimerOpen ? "rotate-90" : ""
                }`}
              />
            </button>

            {isDisclaimerOpen && (
              <div className="border-t border-[#E8D9C2] bg-white/75 px-5 py-4 sm:px-6 sm:py-5">
                <ul className="space-y-2 text-xs sm:text-sm text-[#4A3A31] leading-relaxed list-disc pl-5 marker:text-[#6B1228]">
                  {DISCLAIMER_ITEMS.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Clean Public Footer (Zero Admin Links) */}
      <footer className="border-t border-[#E8DFD1] bg-[#261B14] text-[#FAF6EE] py-7 px-4 sm:px-6 lg:px-10">
        <div className="max-w-5xl mx-auto flex flex-col items-center justify-center text-center gap-3 text-xs text-[#C9BD9A]">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-[#FAF6EE]">
              Need Help or Technical Support?
            </p>
            <p className="text-[#D8CBB8]">
              For any app-related issues, queries, or assistance, please contact:
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            <a href="mailto:hello@techquitoes.com" className="inline-flex items-center gap-1.5 hover:text-white">
              <Mail className="size-3.5 text-[#C5A059]" />
              <span>Email: hello@techquitoes.com</span>
            </a>
            <a href="tel:+917889822746" className="inline-flex items-center gap-1.5 hover:text-white">
              <Phone className="size-3.5 text-[#C5A059]" />
              <span>WhatsApp / Call: +91 78898 22746</span>
            </a>
          </div>
          <p className="pt-1 text-[#C9BD9A]/85">
            © 2026 Jain Social Groups Federation. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  )
}
