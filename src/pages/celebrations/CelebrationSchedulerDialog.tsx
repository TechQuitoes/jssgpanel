import { useState } from "react"
import { toast } from "sonner"
import {
  Bell,
  Clock,
  Eye,
  MessageSquare,
  Play,
  RefreshCw,
  Save,
} from "lucide-react"
import { ConfirmDialog } from "@/components/ConfirmDialog"
import { FormField } from "@/components/FormField"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { getErrorMessage } from "@/lib/apiClient"
import { formatDate } from "@/lib/format"
import {
  runCelebrationAutoWish,
  updateCelebrationSettings,
} from "@/services/api/celebrations"
import type {
  CelebrationAutoWishRunResult,
  CelebrationSettings,
  CelebrationSettingsUpdate,
} from "@/types"

type SchedulerFields = Pick<
  CelebrationSettings,
  | "auto_wish_enabled"
  | "auto_wish_time"
  | "send_via_whatsapp"
  | "send_via_push_notification"
>

interface CelebrationSchedulerDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  settings: CelebrationSettings
  hasData: boolean
  loading: boolean
  error: Error | null
  onRetry: () => void
  onSaved: (updated: CelebrationSettings) => void
  onAutoWishRunComplete: () => void
}

function extractSchedulerFields(settings: CelebrationSettings): SchedulerFields {
  return {
    auto_wish_enabled: settings.auto_wish_enabled,
    auto_wish_time: settings.auto_wish_time,
    send_via_whatsapp: settings.send_via_whatsapp,
    send_via_push_notification: settings.send_via_push_notification,
  }
}

export function CelebrationSchedulerDialog({
  open,
  onOpenChange,
  settings,
  hasData,
  loading,
  error,
  onRetry,
  onSaved,
  onAutoWishRunComplete,
}: CelebrationSchedulerDialogProps) {
  const [draft, setDraft] = useState<SchedulerFields | null>(null)
  const [saving, setSaving] = useState(false)
  const [runBusy, setRunBusy] = useState(false)
  const [confirmLiveRunOpen, setConfirmLiveRunOpen] = useState(false)
  const [lastRunResult, setLastRunResult] =
    useState<CelebrationAutoWishRunResult | null>(null)

  const form: SchedulerFields = draft ?? extractSchedulerFields(settings)

  const updateForm = (
    updater:
      | SchedulerFields
      | ((prev: SchedulerFields) => SchedulerFields)
  ) => {
    setDraft((prevDraft) => {
      const base = prevDraft ?? extractSchedulerFields(settings)
      return typeof updater === "function" ? updater(base) : updater
    })
  }

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setDraft(null)
    }
    onOpenChange(nextOpen)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.auto_wish_time.trim()) {
      toast.error("Please select a daily schedule time.")
      return
    }
    setSaving(true)
    try {
      const payload: CelebrationSettingsUpdate = hasData
        ? { ...settings, ...form }
        : form
      const updated = await updateCelebrationSettings(payload)
      toast.success("Automatic wish scheduler & channel settings saved!")
      setDraft(null)
      onSaved(updated)
      onOpenChange(false)
    } catch (err) {
      toast.error(getErrorMessage(err, "Could not save scheduler settings."))
    } finally {
      setSaving(false)
    }
  }

  const executeAutoWish = async (dryRun: boolean) => {
    setRunBusy(true)
    try {
      const res = await runCelebrationAutoWish({ dry_run: dryRun })
      setLastRunResult(res)
      if (res.skipped) {
        toast.info(res.skip_reason || "Auto-wish skipped.")
      } else if (dryRun) {
        toast.success(
          `Dry run: ${res.processed} of ${res.total_celebrations} celebration(s) ready to wish.`
        )
      } else {
        toast.success(
          `Auto-wish finished: ${res.processed} processed, ${res.in_app_saved_count} in-app, ${res.push_sent_count} push, ${res.whatsapp_sent_count} WhatsApp.`
        )
        onAutoWishRunComplete()
      }
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to run auto-wish job."))
    } finally {
      setRunBusy(false)
    }
  }

  const showSkeleton = loading && !hasData
  const showError = Boolean(error) && !hasData

  return (
    <>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[740px]">
          <DialogHeader>
            <div className="flex flex-wrap items-start justify-between gap-2 pr-8">
              <div>
                <DialogTitle className="flex items-center gap-2 text-lg font-bold text-[#2B1E16]">
                  <Clock className="size-5 text-[#8C6D46]" />
                  Automatic Wish Scheduler & Channels
                </DialogTitle>
                <DialogDescription className="mt-1">
                  Even when Auto-Wish is turned OFF, manual wishes sent from the mobile app continue using your saved templates.
                </DialogDescription>
              </div>
              <Badge
                variant="outline"
                className={
                  form.auto_wish_enabled
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-amber-200 bg-amber-50 text-amber-800"
                }
              >
                {form.auto_wish_enabled ? "Auto-Wish ON" : "Auto-Wish OFF"}
              </Badge>
            </div>
          </DialogHeader>

          {showSkeleton ? (
            <div className="space-y-4 py-2">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Skeleton className="h-24 w-full rounded-xl" />
                <Skeleton className="h-24 w-full rounded-xl" />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Skeleton className="h-24 w-full rounded-xl" />
                <Skeleton className="h-24 w-full rounded-xl" />
              </div>
            </div>
          ) : showError ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/40 bg-destructive/5 p-4">
              <p className="text-sm text-destructive">{error?.message}</p>
              <Button type="button" size="sm" variant="outline" onClick={onRetry}>
                <RefreshCw />
                Retry
              </Button>
            </div>
          ) : (
            <form
              id="celebration-scheduler-form"
              onSubmit={handleSave}
              className="space-y-4"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex items-center justify-between gap-4 rounded-xl border border-[#EFE8DC] bg-[#FAF7F2]/60 p-4">
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-[#2B1E16]">
                      Enable Daily Auto-Wishes
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Automatically wish members & spouses every day at the scheduled IST time.
                    </p>
                  </div>
                  <Switch
                    checked={form.auto_wish_enabled}
                    onCheckedChange={(checked) =>
                      updateForm((prev) => ({ ...prev, auto_wish_enabled: checked }))
                    }
                  />
                </div>

                <div className="rounded-xl border border-[#EFE8DC] bg-[#FAF7F2]/60 p-4">
                  <FormField
                    label="Daily Schedule Time (IST)"
                    hint="24-hour Indian Standard Time (e.g. 08:00 AM)"
                    required
                  >
                    <Input
                      type="time"
                      value={form.auto_wish_time}
                      onChange={(e) =>
                        updateForm((prev) => ({
                          ...prev,
                          auto_wish_time: e.target.value || "08:00",
                        }))
                      }
                      className="max-w-44 border-[#E2D7C6] bg-white"
                    />
                  </FormField>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex items-center justify-between gap-4 rounded-xl border border-[#EFE8DC] bg-white p-4">
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-800">
                      <Bell className="size-4" />
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-[#2B1E16]">
                        Send via Push & In-App Notification
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Sends FCM push notification and saves in-app notification with category "celebration".
                      </p>
                    </div>
                  </div>
                  <Switch
                    checked={form.send_via_push_notification}
                    onCheckedChange={(checked) =>
                      updateForm((prev) => ({
                        ...prev,
                        send_via_push_notification: checked,
                      }))
                    }
                  />
                </div>

                <div className="flex items-center justify-between gap-4 rounded-xl border border-[#EFE8DC] bg-white p-4">
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                      <MessageSquare className="size-4" />
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-[#2B1E16]">
                        Send via WhatsApp Business API
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Triggers approved Meta WhatsApp template messages when server credentials are configured.
                      </p>
                    </div>
                  </div>
                  <Switch
                    checked={form.send_via_whatsapp}
                    onCheckedChange={(checked) =>
                      updateForm((prev) => ({
                        ...prev,
                        send_via_whatsapp: checked,
                      }))
                    }
                  />
                </div>
              </div>

              {lastRunResult && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E8DFD1] bg-[#FAF7F2] px-4 py-3 text-xs">
                  <div className="space-y-0.5">
                    <p className="font-semibold text-[#2B1E16]">
                      Last Manual Trigger ({lastRunResult.dry_run ? "Dry Run" : "Live Run"} —{" "}
                      {formatDate(lastRunResult.wish_date)})
                    </p>
                    <p className="text-muted-foreground">
                      {lastRunResult.skipped
                        ? `Skipped: ${lastRunResult.skip_reason}`
                        : `Celebrations: ${lastRunResult.total_celebrations} | Processed: ${lastRunResult.processed} | Skipped duplicates: ${lastRunResult.skipped_duplicate} | In-App: ${lastRunResult.in_app_saved_count} | Push: ${lastRunResult.push_sent_count} | WhatsApp: ${lastRunResult.whatsapp_sent_count} | Failed: ${lastRunResult.failed_count}`}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setLastRunResult(null)}
                  >
                    Dismiss
                  </Button>
                </div>
              )}
            </form>
          )}

          <DialogFooter className="sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void executeAutoWish(true)}
                disabled={runBusy || saving || !hasData}
              >
                <Eye />
                Dry Run Today
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setConfirmLiveRunOpen(true)}
                disabled={runBusy || saving || !hasData}
                className="border-[#C5A059]/60 text-[#5B412D] hover:bg-[#FAF6EE]"
              >
                <Play />
                Run Auto-Wish Now
              </Button>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleOpenChange(false)}
                disabled={saving}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                form="celebration-scheduler-form"
                size="sm"
                disabled={saving || runBusy || !hasData}
                className="min-w-36 bg-[#0f5132] text-white hover:bg-[#0c4027]"
              >
                <Save />
                {saving ? "Saving..." : "Save Settings"}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmLiveRunOpen}
        onOpenChange={setConfirmLiveRunOpen}
        title="Run Celebration Auto-Wishes Now?"
        description="This will send today's birthday and anniversary push/in-app/WhatsApp wishes according to your saved settings. Members who already received a wish today will be skipped automatically."
        confirmLabel="Send Auto-Wishes"
        loading={runBusy}
        onConfirm={() => void executeAutoWish(false)}
      />
    </>
  )
}
