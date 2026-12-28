import { useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"
import {
  Building2,
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Mail,
  Phone,
  Shield,
} from "lucide-react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { FormField } from "@/components/FormField"
import { PageHeader } from "@/components/PageHeader"
import { PhotoCropDialog } from "@/components/PhotoCropDialog"
import { getErrorMessage } from "@/lib/apiClient"
import { useAuth } from "@/lib/auth"
import { formatDateTime, initials } from "@/lib/format"
import { useLanguage } from "@/lib/language"
import {
  changeMyPassword,
  getProfilePhotoUrl,
  uploadMyProfilePhoto,
} from "@/services/api/profile"

export default function AccountSettingsPage() {
  const { user, profile, profileLoading, refreshProfile } = useAuth()
  const { t } = useLanguage()

  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const [cropFile, setCropFile] = useState<File | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showCurrent, setShowCurrent] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [changingPassword, setChangingPassword] = useState(false)

  useEffect(() => {
    void refreshProfile()
  }, [refreshProfile])

  const displayName = profile?.full_name || user?.full_name || t("Admin")
  const displayEmail = profile?.email || user?.email || null
  const displayPhone = profile?.phone_number || user?.phone_number || null
  const avatarUrl = getProfilePhotoUrl(profile)

  const groupLabels = useMemo(() => {
    const names = new Set<string>()
    if (profile?.group_name) names.add(profile.group_name)
    for (const g of profile?.groups ?? []) {
      if (g.group_name) names.add(g.group_name)
    }
    for (const gm of profile?.group_memberships ?? []) {
      if (gm.group_name) names.add(gm.group_name)
    }
    if (names.size === 0 && user?.group_name) names.add(user.group_name)
    if (names.size === 0 && profile?.social_group_name) names.add(profile.social_group_name)
    return Array.from(names)
  }, [profile, user])

  const handlePhotoSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null
    e.target.value = ""
    if (!file) return
    if (!file.type.startsWith("image/")) {
      toast.error(t("Please select a valid image file."))
      return
    }
    setCropFile(file)
  }

  const handleCroppedUpload = async (croppedFile: File) => {
    setUploadingPhoto(true)
    try {
      await uploadMyProfilePhoto(croppedFile)
      await refreshProfile()
      toast.success(t("Profile photo updated"))
    } catch (error) {
      toast.error(getErrorMessage(error, t("Could not upload profile photo.")))
    } finally {
      setUploadingPhoto(false)
    }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentPassword) {
      toast.error(t("Current password is required"))
      return
    }
    if (!newPassword || newPassword.length < 8) {
      toast.error(t("New password must be at least 8 characters"))
      return
    }
    if (newPassword !== confirmPassword) {
      toast.error(t("Passwords do not match"))
      return
    }

    setChangingPassword(true)
    try {
      await changeMyPassword({
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      })
      setCurrentPassword("")
      setNewPassword("")
      setConfirmPassword("")
      toast.success(t("Password updated successfully"))
    } catch (error) {
      toast.error(getErrorMessage(error, t("Could not change password.")))
    } finally {
      setChangingPassword(false)
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        title={t("Account Settings")}
        description={t("View your profile and update your photo or account password")}
      />

      {/* Profile Overview Card */}
      <Card className="border-[#E8DFD1] bg-white shadow-xs">
        <CardContent className="pt-6">
          {profileLoading && !profile ? (
            <div className="flex items-center gap-4">
              <Skeleton className="size-20 rounded-full" />
              <div className="space-y-2">
                <Skeleton className="h-5 w-48" />
                <Skeleton className="h-4 w-64" />
                <Skeleton className="h-4 w-40" />
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <div className="relative w-fit">
                  <Avatar className="size-20 rounded-full border-2 border-[#C5A059]/40 bg-[#2B1E16] text-white shadow-sm">
                    {avatarUrl && (
                      <AvatarImage src={avatarUrl} alt={displayName} className="object-cover" />
                    )}
                    <AvatarFallback className="bg-[#2B1E16] text-lg font-semibold text-white">
                      {initials(displayName) || "AD"}
                    </AvatarFallback>
                  </Avatar>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadingPhoto}
                    aria-label={t("Change profile photo")}
                    className="absolute -right-1 -bottom-1 flex size-8 items-center justify-center rounded-full border border-[#E8DFD1] bg-white text-[#2B1E16] shadow-sm transition-colors hover:bg-[#FAF6EE] disabled:opacity-50"
                  >
                    {uploadingPhoto ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Camera className="size-4" />
                    )}
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={handlePhotoSelected}
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-serif-display text-xl font-semibold text-[#2B1E16]">
                      {displayName}
                    </h2>
                    {user?.role?.name && (
                      <Badge
                        variant="outline"
                        className="border-[#C5A059]/50 bg-[#FAF6EE] text-[#8C6D46]"
                      >
                        <Shield className="mr-1 size-3" />
                        {user.role.name}
                      </Badge>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    {displayEmail && (
                      <span className="inline-flex items-center gap-1.5">
                        <Mail className="size-3.5 text-[#8C6D46]" />
                        {displayEmail}
                        {user?.is_email_verified && (
                          <CheckCircle2
                            className="size-3.5 text-emerald-600"
                            aria-label="Email verified"
                          />
                        )}
                      </span>
                    )}
                    {displayPhone && (
                      <span className="inline-flex items-center gap-1.5">
                        <Phone className="size-3.5 text-[#8C6D46]" />
                        {displayPhone}
                        {user?.is_phone_verified && (
                          <CheckCircle2
                            className="size-3.5 text-emerald-600"
                            aria-label="Phone verified"
                          />
                        )}
                      </span>
                    )}
                  </div>

                  {groupLabels.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <Building2 className="size-3.5 text-[#8C6D46]" />
                      {groupLabels.map((g) => (
                        <Badge key={g} variant="secondary" className="text-[11px] font-normal">
                          {g}
                        </Badge>
                      ))}
                    </div>
                  )}

                  {user?.last_login_at && (
                    <p className="text-[11px] text-muted-foreground">
                      {t("Last login")}: {formatDateTime(user.last_login_at)}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingPhoto}
                  className="border-[#E8DFD1]"
                >
                  {uploadingPhoto ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Camera className="size-4" />
                  )}
                  {avatarUrl ? t("Change Photo") : t("Upload Photo")}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Change Password Card */}
      <Card className="border-[#E8DFD1] bg-white shadow-xs">
        <CardHeader>
          <CardTitle>{t("Change Password")}</CardTitle>
          <CardDescription>
            {t("Update your login password. Use at least 8 characters.")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleChangePassword} className="max-w-md space-y-4">
            <FormField label={t("Current password")} required>
              <div className="relative">
                <Input
                  type={showCurrent ? "text" : "password"}
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent((v) => !v)}
                  aria-label={showCurrent ? t("Hide password") : t("Show password")}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showCurrent ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </FormField>

            <FormField label={t("New password")} required>
              <div className="relative">
                <Input
                  type={showNew ? "text" : "password"}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowNew((v) => !v)}
                  aria-label={showNew ? t("Hide password") : t("Show password")}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showNew ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </FormField>

            <FormField label={t("Confirm new password")} required>
              <div className="relative">
                <Input
                  type={showConfirm ? "text" : "password"}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  aria-label={showConfirm ? t("Hide password") : t("Show password")}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showConfirm ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </FormField>

            <div className="pt-2">
              <Button type="submit" disabled={changingPassword}>
                {changingPassword ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <KeyRound className="size-4" />
                )}
                {t("Update Password")}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <PhotoCropDialog
        open={cropFile !== null}
        file={cropFile}
        title={t("Crop profile photo")}
        aspect={1}
        outputWidth={512}
        outputHeight={512}
        onOpenChange={(open) => {
          if (!open) setCropFile(null)
        }}
        onCropped={handleCroppedUpload}
      />
    </div>
  )
}
