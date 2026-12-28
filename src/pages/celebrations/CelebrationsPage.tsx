import { useCallback, useRef, useState } from "react"
import { Navigate } from "react-router-dom"
import { toast } from "sonner"
import {
  Cake,
  ChevronLeft,
  ChevronRight,
  Eye,
  Heart,
  History,
  Phone,
  RefreshCw,
  RotateCcw,
  Save,
  Settings,
  Sparkles,
} from "lucide-react"
import { DateInput } from "@/components/DateInput"
import { PageHeader } from "@/components/PageHeader"
import { StatusBadge } from "@/components/StatusBadge"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { getErrorMessage } from "@/lib/apiClient"
import { useAuth } from "@/lib/auth"
import { formatDate } from "@/lib/format"
import { useData } from "@/lib/useData"
import {
  getCelebrationAnniversaries,
  getCelebrationBirthdays,
  getCelebrationSettings,
  getCelebrationWishLogs,
  updateCelebrationSettings,
} from "@/services/api/celebrations"
import { isSuperAdminRole } from "@/services/api/session"
import type {
  CelebrationSettings,
  CelebrationSettingsUpdate,
} from "@/types"
import { CelebrationSchedulerDialog } from "./CelebrationSchedulerDialog"

const DEFAULT_SETTINGS: CelebrationSettings = {
  auto_wish_enabled: true,
  auto_wish_time: "08:00",
  send_via_whatsapp: true,
  send_via_push_notification: true,
  birthday_template_hi:
    "🎂 प्रिय {name} जी,\n\nJSSG Unity Group की ओर से आपको जन्मदिन की हार्दिक शुभकामनाएँ! 🎉\n\nईश्वर से प्रार्थना है कि आपका जीवन खुशियों, अच्छे स्वास्थ्य, सुख और सफलता से भरा रहे। आपके सभी सपने पूरे हों और आने वाला वर्ष आपके लिए नई उमंग, तरक्की और यादगार पलों से भरा हो।\n\nआपका दिन हँसी, प्यार और अपनों के साथ ढेर सारी खुशियाँ लेकर आए। जन्मदिन की बहुत-बहुत बधाई! 🌸",
  birthday_template_en:
    "🎂 Dear {name} ji,\n\nWarmest birthday wishes to you from JSSG Unity Group! 🎉\n\nMay God bless your life with immense joy, good health, peace, and great success. May all your dreams come true and the coming year be filled with new achievements, happiness, and cherished memories.\n\nWishing you a very Happy Birthday! 🌸",
  anniversary_template_hi:
    "💐 प्रिय {names} जी,\n\nJSSG Unity Group की ओर से आपको और आपके जीवनसाथी को विवाह वर्षगांठ की हार्दिक शुभकामनाएँ! 💐\n\nआप दोनों का साथ प्रेम, विश्वास और आपसी समझ से हमेशा मजबूत बना रहे। ईश्वर आपके जीवन में सुख, शांति, समृद्धि और खुशियाँ बनाए रखे। आने वाले वर्ष आपके रिश्ते में और भी सुंदर यादें और खुशियाँ लेकर आएँ।\n\nआप दोनों को सुखद और मंगलमय विवाह वर्षगांठ की बहुत-बहुत बधाई! 🌸",
  anniversary_template_en:
    "💐 Dear {names} ji,\n\nHeartiest wedding anniversary wishes to you and your spouse from JSSG Unity Group! 💐\n\nMay your bond of love, trust, and mutual understanding grow stronger each day. May God bless your journey together with abundant happiness, peace, and prosperity.\n\nWishing you both a very Happy Wedding Anniversary! 🌸",
}

type TemplateKey =
  | "birthday_template_hi"
  | "birthday_template_en"
  | "anniversary_template_hi"
  | "anniversary_template_en"

type TemplateFields = Pick<CelebrationSettings, TemplateKey>

function extractTemplateFields(settings: CelebrationSettings): TemplateFields {
  return {
    birthday_template_hi: settings.birthday_template_hi,
    birthday_template_en: settings.birthday_template_en,
    anniversary_template_hi: settings.anniversary_template_hi,
    anniversary_template_en: settings.anniversary_template_en,
  }
}

const BIRTHDAY_PLACEHOLDERS = ["{name}", "{group_name}"]
const ANNIVERSARY_PLACEHOLDERS = ["{names}", "{years}", "{group_name}", "{name}"]

function renderPreview(template: string, kind: "birthday" | "anniversary"): string {
  const sample: Record<string, string> =
    kind === "birthday"
      ? {
          name: "Ramesh Jain",
          names: "Ramesh Jain",
          years: "",
          group_name: "JSSG Unity Group",
        }
      : {
          name: "Ramesh Jain",
          names: "Ramesh Jain & Sunita Jain",
          years: "10",
          group_name: "JSSG Unity Group",
        }
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key: string) =>
    key in sample ? sample[key] : match
  )
}

function todayIsoLocal(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, "0")
  const d = String(now.getDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
}

function formatOccasionLabel(occasion: string): string {
  if (occasion === "member_birthday") return "Member Birthday"
  if (occasion === "spouse_birthday") return "Spouse Birthday"
  if (occasion === "anniversary") return "Wedding Anniversary"
  return occasion
}

interface TemplateEditorCardProps {
  title: string
  subtitle: string
  fieldKey: TemplateKey
  value: string
  kind: "birthday" | "anniversary"
  placeholders: string[]
  showPreview: boolean
  onChange: (key: TemplateKey, next: string) => void
}

function TemplateEditorCard({
  title,
  subtitle,
  fieldKey,
  value,
  kind,
  placeholders,
  showPreview,
  onChange,
}: TemplateEditorCardProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)

  const insertPlaceholder = (token: string) => {
    const el = textareaRef.current
    if (!el) {
      onChange(fieldKey, `${value}${value.endsWith(" ") || !value ? "" : " "}${token}`)
      return
    }
    const start = el.selectionStart ?? value.length
    const end = el.selectionEnd ?? value.length
    const nextValue = value.slice(0, start) + token + value.slice(end)
    onChange(fieldKey, nextValue)
    requestAnimationFrame(() => {
      el.focus()
      const pos = start + token.length
      el.setSelectionRange(pos, pos)
    })
  }

  return (
    <Card className="border-[#E8DFD1] bg-white shadow-2xs">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle className="text-base font-semibold text-[#2B1E16]">{title}</CardTitle>
            <CardDescription className="text-xs">{subtitle}</CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {placeholders.map((token) => (
              <button
                key={token}
                type="button"
                onClick={() => insertPlaceholder(token)}
                className="rounded-md border border-[#E8DFD1] bg-[#FAF6EE] px-2 py-0.5 font-mono text-[11px] font-medium text-[#5B412D] transition-colors hover:bg-[#EFE6D5]"
                title={`Insert ${token}`}
              >
                + {token}
              </button>
            ))}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <Textarea
          ref={textareaRef}
          rows={7}
          value={value}
          onChange={(e) => onChange(fieldKey, e.target.value)}
          className="min-h-40 border-[#E2D7C6] bg-white text-sm leading-relaxed"
          placeholder="Enter wish template..."
        />
        {showPreview && (
          <div className="rounded-xl border border-[#E8DFD1] bg-[#FAF7F2] p-3">
            <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#8C6D46]">
              <Eye className="size-3.5" />
              Sample Preview
            </p>
            <p className="whitespace-pre-wrap text-xs leading-relaxed text-[#2B1E16]">
              {renderPreview(value, kind)}
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

export default function CelebrationsPage() {
  const { user } = useAuth()
  const isSuperAdmin = isSuperAdminRole(user)

  const [activeTab, setActiveTab] = useState("settings")
  const [templateDraft, setTemplateDraft] = useState<TemplateFields | null>(null)
  const [saving, setSaving] = useState(false)
  const [showPreviews, setShowPreviews] = useState(true)
  const [schedulerDialogOpen, setSchedulerDialogOpen] = useState(false)

  const [previewDate, setPreviewDate] = useState<string>(todayIsoLocal)
  const [previewVersion, setPreviewVersion] = useState(0)

  const [logDate, setLogDate] = useState<string>("")
  const [logOccasion, setLogOccasion] = useState<string>("ALL")
  const [logPage, setLogPage] = useState(1)
  const [logVersion, setLogVersion] = useState(0)

  const settingsState = useData(
    useCallback(
      () => (isSuperAdmin ? getCelebrationSettings() : Promise.resolve(DEFAULT_SETTINGS)),
      [isSuperAdmin]
    ),
    [isSuperAdmin],
    { key: "celebrations:settings" }
  )

  const savedSettings: CelebrationSettings = {
    ...DEFAULT_SETTINGS,
    ...(settingsState.data ?? {}),
  }

  const templateForm: TemplateFields =
    templateDraft ?? extractTemplateFields(savedSettings)

  const setTemplateForm = (
    updater: TemplateFields | ((prev: TemplateFields) => TemplateFields)
  ) => {
    setTemplateDraft((prevDraft) => {
      const base = prevDraft ?? extractTemplateFields(savedSettings)
      return typeof updater === "function" ? updater(base) : updater
    })
  }

  const previewData = useData(
    useCallback(async () => {
      if (!isSuperAdmin || activeTab !== "preview") {
        return { birthdays: [], anniversaries: [] }
      }
      const [birthdays, anniversaries] = await Promise.all([
        getCelebrationBirthdays(previewDate || undefined),
        getCelebrationAnniversaries(previewDate || undefined),
      ])
      return { birthdays, anniversaries }
    }, [isSuperAdmin, activeTab, previewDate]),
    [isSuperAdmin, activeTab, previewDate, previewVersion],
    { key: "celebrations:preview" }
  )

  const logsData = useData(
    useCallback(() => {
      if (!isSuperAdmin || activeTab !== "logs") {
        return Promise.resolve({
          items: [],
          total: 0,
          page: 1,
          pageSize: 20,
          totalPages: 1,
        })
      }
      return getCelebrationWishLogs({
        wishDate: logDate || undefined,
        occasion: logOccasion,
        page: logPage,
        pageSize: 20,
      })
    }, [isSuperAdmin, activeTab, logDate, logOccasion, logPage]),
    [isSuperAdmin, activeTab, logDate, logOccasion, logPage, logVersion],
    { key: "celebrations:wish-logs" }
  )

  if (!isSuperAdmin) {
    return <Navigate to="/admin/dashboard" replace />
  }

  const updateTemplate = (key: TemplateKey, next: string) => {
    setTemplateForm((prev) => ({ ...prev, [key]: next }))
  }

  const handleSaveTemplates = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    if (
      !templateForm.birthday_template_hi.trim() ||
      !templateForm.birthday_template_en.trim() ||
      !templateForm.anniversary_template_hi.trim() ||
      !templateForm.anniversary_template_en.trim()
    ) {
      toast.error("All four message templates must be non-empty.")
      return
    }
    setSaving(true)
    try {
      const payload: CelebrationSettingsUpdate = settingsState.data
        ? { ...savedSettings, ...templateForm }
        : templateForm
      const updated = await updateCelebrationSettings(payload)
      setTemplateDraft(extractTemplateFields({ ...DEFAULT_SETTINGS, ...updated }))
      toast.success("Celebration templates saved successfully!")
      settingsState.reload()
      setPreviewVersion((v) => v + 1)
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not save celebration templates."))
    } finally {
      setSaving(false)
    }
  }

  const handleResetDefaults = () => {
    setTemplateForm(extractTemplateFields(DEFAULT_SETTINGS))
    toast.info("Default templates restored in editor. Click Save Templates to apply.")
  }

  const birthdays = previewData.data?.birthdays ?? []
  const anniversaries = previewData.data?.anniversaries ?? []
  const logs = logsData.data?.items ?? []
  const logsTotal = logsData.data?.total ?? 0
  const logsTotalPages = Math.max(1, logsData.data?.totalPages ?? 1)

  return (
    <div className="space-y-6">
      <PageHeader
        title="Celebration Wishes & Auto-Wish"
        description="Control daily birthday & anniversary automatic wishes, schedule (IST), channels, and dynamic Hindi/English message templates"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSchedulerDialogOpen(true)}
            >
              <Settings />
              Settings
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setTemplateDraft(null)
                settingsState.reload()
                if (activeTab === "preview") setPreviewVersion((v) => v + 1)
                if (activeTab === "logs") setLogVersion((v) => v + 1)
              }}
              disabled={settingsState.loading}
            >
              <RefreshCw className={settingsState.loading ? "animate-spin" : undefined} />
              Refresh
            </Button>
          </div>
        }
      />

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="no-scrollbar flex h-10 w-full max-w-full justify-start overflow-x-auto rounded-xl border border-[#3D2B1F] bg-[#3D2B1F] p-1 shadow-sm sm:inline-flex sm:w-fit">
          <TabsTrigger
            value="settings"
            className="shrink-0 gap-1.5 rounded-lg px-3 sm:px-4 text-xs font-semibold text-white/85 hover:text-white data-[state=active]:bg-white data-[state=active]:text-[#2B1E16] data-[state=active]:shadow-sm"
          >
            <Sparkles className="size-4" />
            Settings & Templates
          </TabsTrigger>
          <TabsTrigger
            value="preview"
            className="shrink-0 gap-1.5 rounded-lg px-3 sm:px-4 text-xs font-semibold text-white/85 hover:text-white data-[state=active]:bg-white data-[state=active]:text-[#2B1E16] data-[state=active]:shadow-sm"
          >
            <Cake className="size-4" />
            Celebrations Preview
          </TabsTrigger>
          <TabsTrigger
            value="logs"
            className="shrink-0 gap-1.5 rounded-lg px-3 sm:px-4 text-xs font-semibold text-white/85 hover:text-white data-[state=active]:bg-white data-[state=active]:text-[#2B1E16] data-[state=active]:shadow-sm"
          >
            <History className="size-4" />
            Delivery Logs
          </TabsTrigger>
        </TabsList>

        {/* ── Tab 1: Dynamic Wish Templates ─────────────────────────── */}
        <TabsContent value="settings" className="space-y-6">
          {settingsState.error && (
            <Card className="border-destructive/40">
              <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
                <p className="text-sm text-destructive">{settingsState.error.message}</p>
                <Button size="sm" variant="outline" onClick={() => settingsState.reload()}>
                  <RefreshCw />
                  Retry
                </Button>
              </CardContent>
            </Card>
          )}

          {settingsState.loading && !settingsState.data ? (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <Skeleton className="h-64 w-full rounded-xl" />
              <Skeleton className="h-64 w-full rounded-xl" />
            </div>
          ) : (
            <form onSubmit={handleSaveTemplates} className="space-y-6">
              {/* Birthday Templates */}
              <div className="space-y-3">
                <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                  <div className="flex items-center gap-2">
                    <Cake className="size-4 text-[#8C6D46]" />
                    <h2 className="font-serif-display text-base sm:text-lg font-semibold text-[#2B1E16]">
                      Birthday Wish Templates
                    </h2>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="sm:border-transparent sm:bg-transparent sm:shadow-none sm:hover:bg-[#F2ECE0]"
                      onClick={() => setShowPreviews((p) => !p)}
                    >
                      {showPreviews ? "Hide Previews" : "Show Previews"}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleResetDefaults}
                      disabled={saving}
                    >
                      <RotateCcw />
                      Reset Default Templates
                    </Button>
                    <Button
                      type="submit"
                      size="sm"
                      disabled={saving}
                      className="w-full sm:w-auto sm:min-w-36 bg-[#0f5132] text-white hover:bg-[#0c4027]"
                    >
                      <Save />
                      {saving ? "Saving..." : "Save Templates"}
                    </Button>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <TemplateEditorCard
                    title="Birthday Template (Hindi)"
                    subtitle="Used for Hindi manual wishes & daily auto-wishes"
                    fieldKey="birthday_template_hi"
                    value={templateForm.birthday_template_hi}
                    kind="birthday"
                    placeholders={BIRTHDAY_PLACEHOLDERS}
                    showPreview={showPreviews}
                    onChange={updateTemplate}
                  />
                  <TemplateEditorCard
                    title="Birthday Template (English)"
                    subtitle="Used when user selects English in the mobile app"
                    fieldKey="birthday_template_en"
                    value={templateForm.birthday_template_en}
                    kind="birthday"
                    placeholders={BIRTHDAY_PLACEHOLDERS}
                    showPreview={showPreviews}
                    onChange={updateTemplate}
                  />
                </div>
              </div>

              {/* Anniversary Templates */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Heart className="size-4 text-[#8C6D46]" />
                  <h2 className="font-serif-display text-lg font-semibold text-[#2B1E16]">
                    Wedding Anniversary Wish Templates
                  </h2>
                </div>
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <TemplateEditorCard
                    title="Anniversary Template (Hindi)"
                    subtitle="Used for Hindi manual wishes & daily auto-wishes"
                    fieldKey="anniversary_template_hi"
                    value={templateForm.anniversary_template_hi}
                    kind="anniversary"
                    placeholders={ANNIVERSARY_PLACEHOLDERS}
                    showPreview={showPreviews}
                    onChange={updateTemplate}
                  />
                  <TemplateEditorCard
                    title="Anniversary Template (English)"
                    subtitle="Used when user selects English in the mobile app"
                    fieldKey="anniversary_template_en"
                    value={templateForm.anniversary_template_en}
                    kind="anniversary"
                    placeholders={ANNIVERSARY_PLACEHOLDERS}
                    showPreview={showPreviews}
                    onChange={updateTemplate}
                  />
                </div>
              </div>
            </form>
          )}
        </TabsContent>

        {/* ── Tab 2: Live Celebrations Preview ────────────────────────── */}
        <TabsContent value="preview" className="space-y-5">
          <Card className="border-[#E8DFD1] bg-white shadow-2xs">
            <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
              <div className="flex flex-wrap items-center gap-3">
                <label className="text-sm font-medium text-[#2B1E16]">Select Date:</label>
                <DateInput
                  value={previewDate}
                  onChange={setPreviewDate}
                  className="w-48"
                  aria-label="Select celebration preview date"
                />
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="secondary">{birthdays.length} Birthday(s)</Badge>
                <Badge variant="secondary">{anniversaries.length} Anniversary(s)</Badge>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setPreviewVersion((v) => v + 1)}
                  disabled={previewData.loading}
                >
                  <RefreshCw className={previewData.loading ? "animate-spin" : undefined} />
                  Reload
                </Button>
              </div>
            </CardContent>
          </Card>

          {previewData.loading ? (
            <div className="space-y-3">
              <Skeleton className="h-36 w-full rounded-xl" />
              <Skeleton className="h-36 w-full rounded-xl" />
            </div>
          ) : birthdays.length === 0 && anniversaries.length === 0 ? (
            <Card className="border-[#E8DFD1] bg-white">
              <CardContent className="py-12 text-center text-sm text-muted-foreground">
                No birthdays or anniversaries found for {previewDate ? formatDate(previewDate) : "today"}.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-6">
              {birthdays.length > 0 && (
                <div className="space-y-3">
                  <h3 className="font-serif-display text-base font-semibold text-[#2B1E16]">
                    Birthdays ({birthdays.length})
                  </h3>
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    {birthdays.map((item, idx) => (
                      <Card
                        key={`${item.member.id ?? idx}-${item.occasion}`}
                        className="border-[#E8DFD1] bg-white shadow-2xs"
                      >
                        <CardHeader className="pb-2">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <CardTitle className="text-base text-[#2B1E16]">
                                {item.occasion === "spouse_birthday"
                                  ? item.spouse?.full_name || "Spouse"
                                  : item.member.full_name || "Member"}
                              </CardTitle>
                              <CardDescription className="text-xs">
                                {formatOccasionLabel(item.occasion)} •{" "}
                                {item.group_name || "JSSG Unity Group"}
                              </CardDescription>
                            </div>
                            <Badge variant="outline" className="gap-1 font-mono text-[11px]">
                              <Phone className="size-3" />
                              {(item.occasion === "spouse_birthday"
                                ? item.spouse?.phone_number || item.member.phone_number
                                : item.member.phone_number) || "No phone"}
                            </Badge>
                          </div>
                        </CardHeader>
                        <CardContent className="space-y-2.5 text-xs">
                          <div className="rounded-lg border border-[#EFE8DC] bg-[#FAF7F2] p-2.5">
                            <p className="mb-1 font-semibold text-[#8C6D46]">Hindi Message</p>
                            <p className="whitespace-pre-wrap text-[#2B1E16]">
                              {item.wish_message_hi}
                            </p>
                          </div>
                          <div className="rounded-lg border border-[#EFE8DC] bg-[#FAF7F2]/50 p-2.5">
                            <p className="mb-1 font-semibold text-[#8C6D46]">English Message</p>
                            <p className="whitespace-pre-wrap text-[#2B1E16]">
                              {item.wish_message_en}
                            </p>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              )}

              {anniversaries.length > 0 && (
                <div className="space-y-3">
                  <h3 className="font-serif-display text-base font-semibold text-[#2B1E16]">
                    Anniversaries ({anniversaries.length})
                  </h3>
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    {anniversaries.map((item, idx) => (
                      <Card
                        key={`${item.member.id ?? idx}-anniversary`}
                        className="border-[#E8DFD1] bg-white shadow-2xs"
                      >
                        <CardHeader className="pb-2">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <CardTitle className="text-base text-[#2B1E16]">
                                {[item.member.full_name, item.spouse?.full_name]
                                  .filter(Boolean)
                                  .join(" & ") || "Couple"}
                              </CardTitle>
                              <CardDescription className="text-xs">
                                {item.years ? `${item.years} Years • ` : ""}
                                {item.group_name || "JSSG Unity Group"}
                              </CardDescription>
                            </div>
                            <Badge variant="outline" className="gap-1 font-mono text-[11px]">
                              <Phone className="size-3" />
                              {item.member.phone_number ||
                                item.spouse?.phone_number ||
                                "No phone"}
                            </Badge>
                          </div>
                        </CardHeader>
                        <CardContent className="space-y-2.5 text-xs">
                          <div className="rounded-lg border border-[#EFE8DC] bg-[#FAF7F2] p-2.5">
                            <p className="mb-1 font-semibold text-[#8C6D46]">Hindi Message</p>
                            <p className="whitespace-pre-wrap text-[#2B1E16]">
                              {item.wish_message_hi}
                            </p>
                          </div>
                          <div className="rounded-lg border border-[#EFE8DC] bg-[#FAF7F2]/50 p-2.5">
                            <p className="mb-1 font-semibold text-[#8C6D46]">English Message</p>
                            <p className="whitespace-pre-wrap text-[#2B1E16]">
                              {item.wish_message_en}
                            </p>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </TabsContent>

        {/* ── Tab 3: Daily Delivery Logs ──────────────────────────────── */}
        <TabsContent value="logs" className="space-y-4">
          <Card className="border-[#E8DFD1] bg-white shadow-2xs">
            <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
              <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
                <DateInput
                  value={logDate}
                  onChange={(val) => {
                    setLogPage(1)
                    setLogDate(val)
                  }}
                  className="w-full sm:w-48"
                  aria-label="Filter wish logs by date"
                />
                <Select
                  value={logOccasion}
                  onValueChange={(val) => {
                    setLogPage(1)
                    setLogOccasion(val)
                  }}
                >
                  <SelectTrigger className="w-full border-[#C5A059]/70 bg-white text-black sm:w-48">
                    <SelectValue placeholder="All occasions" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Occasions</SelectItem>
                    <SelectItem value="member_birthday">Member Birthday</SelectItem>
                    <SelectItem value="spouse_birthday">Spouse Birthday</SelectItem>
                    <SelectItem value="anniversary">Wedding Anniversary</SelectItem>
                  </SelectContent>
                </Select>
                {(logDate || logOccasion !== "ALL") && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setLogDate("")
                      setLogOccasion("ALL")
                      setLogPage(1)
                    }}
                  >
                    Clear Filters
                  </Button>
                )}
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setLogVersion((v) => v + 1)}
                disabled={logsData.loading}
              >
                <RefreshCw className={logsData.loading ? "animate-spin" : undefined} />
                Refresh
              </Button>
            </CardContent>
          </Card>

          <Card className="border-[#E8DFD1] bg-white shadow-2xs">
            <CardContent className="p-0">
              {logsData.loading ? (
                <div className="space-y-3 p-6">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : logs.length === 0 ? (
                <div className="py-12 text-center text-sm text-muted-foreground">
                  No automated wish delivery logs recorded yet.
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Wish Date</TableHead>
                      <TableHead>Occasion</TableHead>
                      <TableHead>Phone</TableHead>
                      <TableHead>Push</TableHead>
                      <TableHead>In-App</TableHead>
                      <TableHead>WhatsApp</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Notes</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {logs.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell className="font-mono text-xs">{formatDate(row.wish_date)}</TableCell>
                        <TableCell className="text-xs font-medium">
                          {formatOccasionLabel(row.occasion)}
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {row.recipient_phone || "—"}
                        </TableCell>
                        <TableCell className="text-xs">
                          {row.push_sent ? "Yes" : "No"}
                        </TableCell>
                        <TableCell className="text-xs">
                          {row.in_app_saved ? "Yes" : "No"}
                        </TableCell>
                        <TableCell className="text-xs">
                          {row.whatsapp_sent ? "Yes" : "No"}
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={row.status} />
                        </TableCell>
                        <TableCell className="max-w-xs truncate text-xs text-muted-foreground">
                          {row.error_details || "—"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          {logsTotal > 0 && (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-muted-foreground">
                Total {logsTotal} log record(s)
              </p>
              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="icon-sm"
                  disabled={logPage <= 1 || logsData.loading}
                  onClick={() => setLogPage((p) => Math.max(1, p - 1))}
                  aria-label="Previous page"
                >
                  <ChevronLeft />
                </Button>
                <span className="px-2 text-xs text-muted-foreground">
                  Page {logPage} of {logsTotalPages}
                </span>
                <Button
                  variant="outline"
                  size="icon-sm"
                  disabled={logPage >= logsTotalPages || logsData.loading}
                  onClick={() => setLogPage((p) => Math.min(logsTotalPages, p + 1))}
                  aria-label="Next page"
                >
                  <ChevronRight />
                </Button>
              </div>
            </div>
          )}
        </TabsContent>
      </Tabs>

      <CelebrationSchedulerDialog
        open={schedulerDialogOpen}
        onOpenChange={setSchedulerDialogOpen}
        settings={savedSettings}
        hasData={Boolean(settingsState.data)}
        loading={settingsState.loading}
        error={settingsState.error}
        onRetry={() => settingsState.reload()}
        onSaved={() => settingsState.reload()}
        onAutoWishRunComplete={() => setLogVersion((v) => v + 1)}
      />
    </div>
  )
}
