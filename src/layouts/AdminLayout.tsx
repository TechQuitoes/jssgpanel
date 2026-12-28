import { useState } from "react"
import { Navigate, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom"
import { toast } from "sonner"
import { Crown, LogOut, Menu, Settings } from "lucide-react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { cn } from "@/lib/utils"
import { initials } from "@/lib/format"
import { ALL_PATHS, NAV_SECTIONS, type NavSection } from "@/config/navigation"
import { isGroupAdminRole, isSuperAdminRole } from "@/services/api/session"
import { getProfilePhotoUrl } from "@/services/api/profile"
import { useLanguage } from "@/lib/language"
import { useAuth } from "@/lib/auth"
import { NotificationPopover } from "@/components/NotificationPopover"
import { ErrorBoundary } from "@/components/ErrorBoundary"

function Logo() {
  const { t } = useLanguage()
  return (
    <div className="flex flex-col items-center justify-center gap-2 text-center">
      <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-[#3E2B1F]/70 border border-[#C5A059]/40 p-2 shadow-sm">
        <img
          src="/hand_icon.png"
          alt="Hand Icon"
          className="size-8 object-contain select-none"
        />
      </div>
      <p className="text-[11px] font-semibold tracking-[0.16em] text-[#E8DCC8] uppercase">
        {t("ADMINISTRATION PORTAL")}
      </p>
    </div>
  )
}

function visibleSections(user: ReturnType<typeof useAuth>["user"]): NavSection[] {
  if (isGroupAdminRole(user)) {
    return NAV_SECTIONS.map((section) => ({
      ...section,
      items: section.items.filter((item) => item.path === "/admin/advertisements"),
    })).filter((section) => section.items.length > 0)
  }
  const superAdmin = isSuperAdminRole(user)
  return NAV_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter((item) => !item.superAdminOnly || superAdmin),
  })).filter((section) => section.items.length > 0)
}

function NavContent({ onNavigate }: { onNavigate?: () => void }) {
  const { pathname } = useLocation()
  const { t } = useLanguage()
  const { user } = useAuth()
  const sections = visibleSections(user)

  return (
    <div className="sidebar-nav flex min-h-0 flex-1 flex-col gap-3 px-3 py-3">
      {sections.map((section, idx) => (
        <div key={section.title} className="space-y-1">
          {idx > 0 && (
            <p className="px-2 pt-2 text-[10px] font-semibold tracking-wider text-[#C5A059]/70 uppercase">
              {t(section.title)}
            </p>
          )}
          {section.items.map((item) => {
            const isActive =
              item.path === "/admin/dashboard"
                ? pathname === item.path
                : pathname.startsWith(item.path)
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={onNavigate}
                className={cn(
                  "sidebar-item group flex items-center gap-3 rounded-xl px-3 py-2 text-xs sm:text-sm font-medium transition-all duration-150",
                  isActive
                    ? "active font-semibold text-white bg-[#3E2B1F] border border-[#C5A059]/30 shadow-md shadow-black/20"
                    : "text-[#D5C7B8] hover:bg-white/5 hover:text-white"
                )}
              >
                <item.icon
                  className={cn(
                    "size-4 shrink-0 transition-colors",
                    isActive ? "text-[#E8DCC8]" : "text-[#B8A796] group-hover:text-white"
                  )}
                />
                <span className="truncate">{t(item.title)}</span>
              </NavLink>
            )
          })}
        </div>
      ))}
    </div>
  )
}

function SidebarFooter() {
  return (
    <div className="mt-auto border-t border-white/10 px-3 pt-4 pb-6 text-center select-none">
      <div className="flex flex-col items-center justify-center gap-2.5 text-[#C5A059]">
        <img
          src="/fedration_logo.png"
          alt="Akhil Bhartiya Jain Shwetamber Social Groups Federation"
          className="h-16 w-auto object-contain drop-shadow-sm select-none"
        />
        <p className="text-sm font-semibold leading-snug tracking-wide text-[#E8DCC8]">
          Akhil Bhartiya Jain Shwetamber Social Groups Federation
        </p>
      </div>
    </div>
  )
}

function formatRoleLabel(roleName?: string | null): string {
  if (!roleName) return ""
  return roleName
    .trim()
    .replace(/[_-]+/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
}

export function AdminLayout() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { user, profile, signOut } = useAuth()
  const { t } = useLanguage()
  const [mobileOpen, setMobileOpen] = useState(false)

  const name = profile?.full_name || user?.full_name || t("Admin")
  const avatarUrl = getProfilePhotoUrl(profile)
  const roleLabel = formatRoleLabel(user?.role?.name)
  const groupAdminOutsideAds =
    isGroupAdminRole(user) &&
    !pathname.startsWith("/admin/advertisements") &&
    !pathname.startsWith("/admin/account-settings")

  const handleSignOut = () => {
    navigate("/login", { replace: true, state: null })
    signOut()
    toast.success(t("Signed out"))
  }

  if (groupAdminOutsideAds) {
    return <Navigate to="/admin/advertisements" replace />
  }

  return (
    <div className="dashboard-background min-h-dvh">
      {/* Desktop Sidebar */}
      <aside className="sidebar fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-white/10 lg:flex shadow-xl shadow-black/10">
        <div className="flex items-center justify-center border-b border-white/10 px-5 py-4">
          <Logo />
        </div>
        <NavContent />
        <SidebarFooter />
      </aside>

      <div className="lg:pl-64">
        {/* Top Header Navbar */}
        <header className="sticky top-0 z-30 flex h-16 sm:h-[72px] items-center justify-between gap-1.5 sm:gap-3 border-b border-[#ECE5D8] bg-white/95 px-3 backdrop-blur sm:px-6 shadow-[0_1px_4px_rgba(43,30,22,0.02)]">
          {/* Left section: Mobile menu + Admin Profile Identity */}
          <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-3">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="lg:hidden shrink-0 text-[#2B1E16]"
                  aria-label={t("Open menu")}
                >
                  <Menu className="size-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="sidebar w-72 gap-0 border-0 p-0">
                <SheetTitle className="sr-only">{t("Navigation")}</SheetTitle>
                <div className="flex items-center justify-center border-b border-white/10 px-5 py-4">
                  <Logo />
                </div>
                <NavContent onNavigate={() => setMobileOpen(false)} />
                <SidebarFooter />
              </SheetContent>
            </Sheet>

            <button
              type="button"
              onClick={() => navigate("/admin/account-settings")}
              className="flex min-w-0 items-center gap-2.5 sm:gap-3.5 rounded-xl py-1 pr-1 sm:pr-2.5 text-left transition-colors hover:bg-[#FAF6EE]/80 cursor-pointer"
              title={t("Account settings")}
            >
              <Avatar className="size-10 sm:size-12 shrink-0 rounded-full border-2 border-[#C5A059]/45 bg-[#2B1E16] text-white shadow-2xs">
                {avatarUrl && <AvatarImage src={avatarUrl} alt={name} className="object-cover" />}
                <AvatarFallback className="bg-[#2B1E16] text-xs sm:text-sm font-semibold text-white">
                  {initials(name) || "AD"}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="font-serif-display text-xs sm:text-[15px] font-bold leading-tight text-amber-700">
                  {t("Jai Jinendra")}
                </p>
                <div className="mt-0.5 flex flex-wrap items-center gap-2">
                  <span className="truncate text-[13px] sm:text-[15px] font-bold leading-tight text-[#2B1E16]">
                    {name}
                  </span>
                  {roleLabel && (
                    <span className="hidden sm:inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 transition-colors hover:text-amber-800">
                      <Crown className="size-3 text-amber-600" />
                      {roleLabel}
                    </span>
                  )}
                </div>
              </div>
            </button>
          </div>

          {/* Right section: Settings + Notification Bell + Sign Out */}
          <div className="flex shrink-0 items-center gap-0.5 sm:gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => navigate("/admin/account-settings")}
              className={cn(
                "size-9 sm:size-10 rounded-xl text-[#8C6D46] hover:bg-[#FAF6EE] hover:text-[#3D2B1F] cursor-pointer",
                pathname.startsWith("/admin/account-settings") && "bg-[#FAF6EE] text-amber-700"
              )}
              aria-label={t("Settings")}
              title={t("Settings")}
            >
              <Settings className="size-5 sm:size-6" strokeWidth={2.1} />
            </Button>

            <NotificationPopover />

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleSignOut}
              className="h-9 gap-1.5 rounded-xl px-2 sm:px-2.5 text-xs sm:text-sm font-medium text-[#2B1E16] hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
              aria-label={t("Sign Out")}
            >
              <LogOut className="size-4 text-[#8C6D46]" />
              <span className="hidden md:inline">{t("Sign Out")}</span>
            </Button>
          </div>
        </header>

        {/* Main Content Area */}
        <main className={cn("main-content w-full px-3 py-4 sm:px-6 sm:py-6 lg:py-8")}>
          <ErrorBoundary key={pathname}>
            <div className="animate-in fade-in slide-in-from-bottom-1 duration-200">
              <Outlet />
            </div>
          </ErrorBoundary>
        </main>
      </div>
    </div>
  )
}

export { ALL_PATHS }
