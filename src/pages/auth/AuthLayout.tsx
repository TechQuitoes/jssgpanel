import { Link, Outlet, useLocation } from "react-router-dom"
import { LotusIcon } from "@/components/LotusIcon"
import { ShieldCheck, Lock } from "lucide-react"
import { COMPANY_CONFIG } from "@/config/company"

interface HeroBrandContentProps {
  variant: "desktop" | "mobile"
}

/** Shared branded hero typography and sacred quote overlay for desktop and mobile auth banners. */
function HeroBrandContent({ variant }: HeroBrandContentProps) {
  const isDesktop = variant === "desktop"

  return (
    <>
      {/* Federation Logo */}
      <div className={isDesktop ? "flex justify-center mb-3" : "flex justify-center mb-1.5"}>
        <img
          src="/fedration_logo.png"
          alt="ABJSSGF Federation Logo"
          className={
            isDesktop
              ? "h-36 xl:h-40 w-auto object-contain drop-shadow-sm select-none"
              : "h-20 sm:h-24 w-auto object-contain drop-shadow-sm select-none"
          }
        />
      </div>

      {/* Titles */}
      <h1
        className={
          isDesktop
            ? "font-serif-display text-2xl xl:text-3xl font-bold tracking-tight text-[#1C0511] drop-shadow-xs"
            : "font-serif-display text-xl sm:text-2xl font-bold tracking-tight text-[#1C0511] [text-shadow:0_1px_6px_rgba(255,255,255,0.95)]"
        }
      >
        ABJSSGF
      </h1>
      <p
        className={
          isDesktop
            ? "mt-1 text-sm xl:text-base font-bold text-[#520C24]"
            : "mt-0.5 text-xs sm:text-sm font-bold text-[#520C24] [text-shadow:0_1px_4px_rgba(255,255,255,0.95)]"
        }
      >
        Admin Panel
      </p>

      {/* Tagline */}
      <div
        className={
          isDesktop
            ? "mt-3.5 flex items-center justify-center gap-2 text-[10px] xl:text-[11px] font-bold tracking-[0.22em] text-[#BF791F] uppercase"
            : "mt-1.5 flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-[10px] font-bold tracking-[0.18em] sm:tracking-[0.22em] text-[#9E5E0D] uppercase [text-shadow:0_1px_4px_rgba(255,255,255,0.95)]"
        }
      >
        <span>UNITY</span>
        <span>•</span>
        <span>SERVICE</span>
        <span>•</span>
        <span>SPIRITUAL GROWTH</span>
      </div>

      {/* Sacred Jain Forgiveness Quote */}
      <div className={isDesktop ? "mt-6 pt-5 border-t border-[#D9CEBF]" : "mt-2.5"}>
        <p
          className={
            isDesktop
              ? "font-serif-display text-base xl:text-lg italic font-semibold text-[#1C0511]"
              : "font-serif-display text-sm sm:text-base italic font-semibold text-[#1C0511] [text-shadow:0_1px_6px_rgba(255,255,255,0.95)]"
          }
        >
          “Micchāmi Dukkaḍaṃ”
        </p>
        <p
          className={
            isDesktop
              ? "mt-1 text-xs xl:text-sm text-[#36272D] font-medium"
              : "mt-0.5 text-xs text-[#2B1E16] font-medium [text-shadow:0_1px_6px_rgba(255,255,255,0.95)]"
          }
        >
          May all be happy. May all be free from suffering.
        </p>
        <div
          className={
            isDesktop
              ? "mt-3 flex items-center justify-center gap-2 text-[#BF791F]"
              : "mt-2 flex items-center justify-center gap-2 text-[#BF791F]"
          }
        >
          <span className="h-px w-8 bg-[#BF791F]/50" />
          <LotusIcon className="size-3.5 text-[#BF791F]" />
          <span className="h-px w-8 bg-[#BF791F]/50" />
        </div>
      </div>
    </>
  )
}

export default function AuthLayout() {
  const { pathname } = useLocation()
  const isLoginPage = pathname === "/login"

  return (
    <div className="relative min-h-screen lg:h-screen w-full bg-[#FAF8F5] text-[#2B1E16] lg:overflow-hidden flex flex-col lg:flex-row">
      {/* =========================================================================
          LEFT PANE: Clean Temple Scenery + Crisp Vector HTML Typography Overlay
          The text NEVER cuts on any screen (1024px, 1080p, 4K, laptops, mobile).
         ========================================================================= */}
      <aside className="relative hidden lg:flex flex-col justify-between w-[52%] xl:w-[55%] h-full min-h-screen overflow-hidden select-none shrink-0 p-8 xl:p-12">
        {/* Clean Temple Scenery: object-left ensures the left part (pillar & temple) is shown */}
        <img
          src="/background_temple_image.png"
          alt="Jain Temple Scenery"
          className="absolute left-0 top-0 h-screen w-auto max-w-none object-fit  select-none"
        />

        {/* Smooth warm vignette & ivory fade towards the right login form */}
        <div className="absolute inset-0 bg-gradient-to-r from-black/10 via-transparent to-[#FAF8F5]/60 pointer-events-none" />

        {/* Top spacer */}
        <div className="relative z-10" />

        {/* Central Branded Typography Overlay (Shifted slightly upwards with matching rich colors) */}
        <div className="relative z-10 my-auto -translate-y-8 xl:-translate-y-12 ml-auto max-w-[420px] text-center pr-2 xl:pr-6">
          <HeroBrandContent variant="desktop" />
        </div>

        {/* Bottom subtle copyright note */}
        <div className="relative z-10 pt-4 border-t border-[#8C6D46]/25">
          <div className="flex items-center justify-between text-[10px] text-[#4A3828]/80 font-medium">
            <p>© {new Date().getFullYear()} {COMPANY_CONFIG.name}</p>
            <p>Federation Portal</p>
          </div>
        </div>
      </aside>

      {/* MOBILE TOP BANNER: For screens < 1024px */}
      <div className="w-full lg:hidden relative shrink-0 overflow-hidden bg-[#FAF8F5] border-b border-[#E8DFD1]/80">
        <img
          src="/background_temple_image.png"
          alt="ABJSSGF"
          className="absolute inset-0 size-full object-cover object-[28%_center] select-none"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#FAF8F5]/15 via-[#FAF8F5]/25 to-[#FAF8F5]/50 pointer-events-none" />
        <div className="relative z-10 max-w-[420px] mx-auto px-4 py-3.5 text-center">
          <HeroBrandContent variant="mobile" />
        </div>
      </div>

      {/* =========================================================================
          RIGHT PANE: 45% Width, 100vh Height (Login Card + Watermark)
         ========================================================================= */}
      <main className="relative flex-1 min-h-0 lg:min-h-screen lg:h-full flex flex-col justify-between p-3 sm:p-5 lg:p-8 bg-[#FAF8F5] overflow-y-auto">
        {/* Right side Ahimsa Hand Watermark (Using user's Login_backgorund_Hand.png) */}
        <div className="pointer-events-none absolute inset-y-0 right-0 w-[240px] sm:w-[320px] xl:w-[400px] hidden md:flex items-center justify-end pr-2 select-none opacity-85">
          <img
            src="/Login_backgorund_Hand.png"
            alt="Ahimsa Hand Watermark"
            className="max-h-[85%] w-auto object-contain select-none"
          />
        </div>

        {/* Top subtle compliance badge */}
        <div className="relative z-10 w-full flex items-center justify-between text-xs text-[#6E553F] shrink-0">
          <div className="flex items-center gap-1.5 text-[11px] text-[#2B1E16] font-medium">
            {/* <span className="inline-flex size-2 rounded-full bg-emerald-500 animate-pulse" /> */}
            {/* <span>Official Compliance Portal</span> */}
          </div>
          <div className="flex items-center gap-2 text-[11px] text-[#8C6D46]">
            <Lock className="size-3 text-emerald-600" />
            <span className="hidden sm:inline">256-Bit SSL Secured</span>
          </div>
        </div>

        {/* The Login Card container */}
        <div className="relative z-10 w-full max-w-[350px] sm:max-w-[380px] lg:max-w-[400px] my-auto mx-auto lg:ml-0 lg:mr-auto py-2 lg:py-4">
          <Outlet />
        </div>

        {/* Bottom compliance footer (accessible without login) */}
        <footer className="relative z-10 w-full pt-4 mt-auto border-t border-[#E8DFD1]/80 shrink-0">
          <div
            className={`flex flex-col items-center gap-2.5 text-[11px] text-[#6E553F] ${
              isLoginPage
                ? "md:flex-row justify-center md:justify-between"
                : "sm:flex-row justify-between"
            }`}
          >
            <div
              className={`${
                isLoginPage ? "hidden md:flex" : "flex"
              } flex-wrap items-center justify-center sm:justify-start gap-x-2.5 gap-y-1`}
            >
              <Link
                to="/privacy-policy"
                className="hover:text-[#2B1E16] hover:underline font-medium transition-colors"
              >
                Privacy Policy
              </Link>
              <span className="text-[#D0C5B4]">•</span>
              <Link
                to="/terms-and-conditions"
                className="hover:text-[#2B1E16] hover:underline font-medium transition-colors"
              >
                Terms &amp; Conditions
              </Link>
              <span className="text-[#D0C5B4]">•</span>
              <Link
                to="/refund-policy"
                className="hover:text-[#2B1E16] hover:underline font-medium transition-colors"
              >
                Refund Policy
              </Link>
              <span className="text-[#D0C5B4]">•</span>
              <Link
                to="/shipping-policy"
                className="hover:text-[#2B1E16] hover:underline font-medium transition-colors"
              >
                Shipping Policy
              </Link>
              <span className="text-[#D0C5B4]">•</span>
              <Link
                to="/contact-us"
                className="hover:text-[#2B1E16] hover:underline font-medium transition-colors"
              >
                Contact Us
              </Link>
            </div>
            <div className="flex items-center gap-1.5 text-[10px] text-[#8C7C6D] shrink-0">
              <ShieldCheck className="size-3.5 text-emerald-600" />
              <span>Secured by <strong>Razorpay</strong></span>
            </div>
          </div>
        </footer>
      </main>
    </div>
  )
}
