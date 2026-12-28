import { Suspense } from "react"
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom"
import { AdminLayout } from "@/layouts/AdminLayout"
import { Skeleton } from "@/components/ui/skeleton"
import { AuthProvider, RequireAdmin } from "@/lib/auth"
import { lazyWithRetry } from "@/lib/lazyWithRetry"
import { NotificationProvider } from "@/lib/notifications"
import { APP_DOWNLOAD_CONFIG } from "@/config/appDownload"

const AuthLayout = lazyWithRetry(() => import("@/pages/auth/AuthLayout"))
const LoginPage = lazyWithRetry(() => import("@/pages/auth/LoginPage"))
const SignupPage = lazyWithRetry(() => import("@/pages/auth/SignupPage"))
const DownloadAppPage = lazyWithRetry(() => import("@/pages/public/DownloadAppPage"))

const PublicLegalLayout = lazyWithRetry(() =>
  import("@/layouts/PublicLegalLayout").then((m) => ({ default: m.PublicLegalLayout }))
)
const PrivacyPolicyPage = lazyWithRetry(() => import("@/pages/legal/PrivacyPolicyPage"))
const TermsConditionsPage = lazyWithRetry(() => import("@/pages/legal/TermsConditionsPage"))
const RefundPolicyPage = lazyWithRetry(() => import("@/pages/legal/RefundPolicyPage"))
const ShippingPolicyPage = lazyWithRetry(() => import("@/pages/legal/ShippingPolicyPage"))
const ContactUsPage = lazyWithRetry(() => import("@/pages/legal/ContactUsPage"))

const DashboardPage = lazyWithRetry(() => import("@/pages/dashboard/DashboardPage"))
const MembersPage = lazyWithRetry(() => import("@/pages/members/MembersPage"))
const RegistrationsPage = lazyWithRetry(() => import("@/pages/registrations/RegistrationsPage"))
const PostHoldersPage = lazyWithRetry(() => import("@/pages/post-holders/PostHoldersPage"))
const FederationPostHoldersPage = lazyWithRetry(
  () => import("@/pages/federation-post-holders/FederationPostHoldersPage")
)
const GroupsPage = lazyWithRetry(() => import("@/pages/groups/GroupsPage"))
const LocationsPage = lazyWithRetry(() => import("@/pages/locations/LocationsPage"))
const CommunityInfoPage = lazyWithRetry(() => import("@/pages/community/CommunityInfoPage"))
const EventsPage = lazyWithRetry(() => import("@/pages/events/EventsPage"))
const JainTirthsPage = lazyWithRetry(() => import("@/pages/jain-tirths/JainTirthsPage"))
const NewsPage = lazyWithRetry(() => import("@/pages/news/NewsPage"))
const NotificationsPage = lazyWithRetry(() => import("@/pages/notifications/NotificationsPage"))
const AdvertisementsPage = lazyWithRetry(() => import("@/pages/ads/AdvertisementsPage"))
const CreateAdvertisementPage = lazyWithRetry(() => import("@/pages/ads/CreateAdvertisementPage"))
const RolesPage = lazyWithRetry(() => import("@/pages/roles/RolesPage"))
const ReportsPage = lazyWithRetry(() => import("@/pages/reports/ReportsPage"))
const FeesPage = lazyWithRetry(() => import("@/pages/fees/FeesPage"))
const PaymentsPage = lazyWithRetry(() => import("@/pages/payments/PaymentsPage"))
const GroupPayPage = lazyWithRetry(() => import("@/pages/payments/GroupPayPage"))
const PaymentReportsPage = lazyWithRetry(() => import("@/pages/payment-reports/PaymentReportsPage"))
const ContributionsPage = lazyWithRetry(() => import("@/pages/contributions/ContributionsPage"))
const CelebrationsPage = lazyWithRetry(() => import("@/pages/celebrations/CelebrationsPage"))
const AccountSettingsPage = lazyWithRetry(() => import("@/pages/account/AccountSettingsPage"))

/** Panel pages, keyed by their path below /admin. */
const ADMIN_PAGES: Record<string, React.ComponentType> = {
  dashboard: DashboardPage,
  members: MembersPage,
  registrations: RegistrationsPage,
  "post-holders": PostHoldersPage,
  "federation-post-holders": FederationPostHoldersPage,
  groups: GroupsPage,
  locations: LocationsPage,
  community: CommunityInfoPage,
  events: EventsPage,
  "jain-tirths": JainTirthsPage,
  news: NewsPage,
  notifications: NotificationsPage,
  advertisements: AdvertisementsPage,
  "advertisements/create": CreateAdvertisementPage,
  roles: RolesPage,
  reports: ReportsPage,
  fees: FeesPage,
  payments: PaymentsPage,
  "payments/pay/:groupId": GroupPayPage,
  "payment-reports": PaymentReportsPage,
  contributions: ContributionsPage,
  celebrations: CelebrationsPage,
  "account-settings": AccountSettingsPage,
}

function PageFallback() {
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <Skeleton className="h-7 w-52" />
        <Skeleton className="h-4 w-80" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
      <Skeleton className="h-80 w-full" />
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <NotificationProvider>
          <Routes>
          <Route path="/" element={<Navigate to="/admin/dashboard" replace />} />

          <Route element={<AuthLayout />}>
            <Route
              path="/login"
              element={
                <Suspense fallback={<PageFallback />}>
                  <LoginPage />
                </Suspense>
              }
            />
            <Route
              path="/signup"
              element={
                <Suspense fallback={<PageFallback />}>
                  <SignupPage />
                </Suspense>
              }
            />
          </Route>

          {/* Public Standalone Mobile App Download Page (kept separate from Admin Login) */}
          <Route
            path={APP_DOWNLOAD_CONFIG.route}
            element={
              <Suspense fallback={<PageFallback />}>
                <DownloadAppPage />
              </Suspense>
            }
          />
          <Route path="/download" element={<Navigate to={APP_DOWNLOAD_CONFIG.route} replace />} />
          <Route path="/app" element={<Navigate to={APP_DOWNLOAD_CONFIG.route} replace />} />

          {/* Public Legal & Compliance Routes (Required for Razorpay merchant activation) */}
          <Route
            element={
              <Suspense fallback={<PageFallback />}>
                <PublicLegalLayout />
              </Suspense>
            }
          >
            <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
            <Route path="/privacy" element={<Navigate to="/privacy-policy" replace />} />

            <Route path="/terms-and-conditions" element={<TermsConditionsPage />} />
            <Route path="/terms" element={<Navigate to="/terms-and-conditions" replace />} />
            <Route path="/terms-of-service" element={<Navigate to="/terms-and-conditions" replace />} />

            <Route path="/refund-policy" element={<RefundPolicyPage />} />
            <Route path="/refund-and-cancellation-policy" element={<Navigate to="/refund-policy" replace />} />
            <Route path="/cancellation-policy" element={<Navigate to="/refund-policy" replace />} />
            <Route path="/refund" element={<Navigate to="/refund-policy" replace />} />

            <Route path="/shipping-policy" element={<ShippingPolicyPage />} />
            <Route path="/shipping" element={<Navigate to="/shipping-policy" replace />} />
            <Route path="/delivery-policy" element={<Navigate to="/shipping-policy" replace />} />

            <Route path="/contact-us" element={<ContactUsPage />} />
            <Route path="/contact" element={<Navigate to="/contact-us" replace />} />
          </Route>

          {/* Every admin route sits behind <RequireAdmin>: signed out -> /login,
              signed in without the Admin role -> signed out with an explanation. */}
          <Route
            path="/admin"
            element={
              <RequireAdmin>
                <AdminLayout />
              </RequireAdmin>
            }
          >
            <Route index element={<Navigate to="/admin/dashboard" replace />} />
            {Object.entries(ADMIN_PAGES).map(([path, Page]) => (
              <Route
                key={path}
                path={path}
                element={
                  <Suspense fallback={<PageFallback />}>
                    <Page />
                  </Suspense>
                }
              />
            ))}
          </Route>

          {/* legacy panel links keep working */}
          {Object.keys(ADMIN_PAGES).map((path) => (
            <Route key={path} path={`/${path}`} element={<Navigate to={`/admin/${path}`} replace />} />
          ))}

          {/* the post holders used to be called trustees */}
          <Route path="/trustees" element={<Navigate to="/admin/post-holders" replace />} />
          <Route path="/admin/trustees" element={<Navigate to="/admin/post-holders" replace />} />

          <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
        </Routes>
        </NotificationProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
