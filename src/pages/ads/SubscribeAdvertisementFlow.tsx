import { useCallback, useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  CreditCard,
  Crown,
  Info,
  Landmark,
  Loader2,
  Lock,
  Smartphone,
  Trash2,
  Upload,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { FormField } from "@/components/FormField"
import { DateInput } from "@/components/DateInput"
import { PhotoCropDialog } from "@/components/PhotoCropDialog"
import { useAuth } from "@/lib/auth"
import { getErrorMessage } from "@/lib/apiClient"
import { loadRazorpayScript } from "@/lib/razorpay"
import { triggerPaymentNotification } from "@/lib/notifications"
import { cn } from "@/lib/utils"
import type { AdPaymentMode, Advertisement, SubscriptionDurationOption } from "@/types"
import {
  createAdPaymentOrder,
  getAdvertisementConfig,
  getSubscriptionDurations,
  submitAdvertisementWithFiles,
  verifyAdPayment,
} from "@/services/api/ads"
import { getGroupOptions, type GroupOption } from "@/services/api/groups"
import { isGroupAdminRole } from "@/services/api/session"

interface SubscribeAdvertisementFlowProps {
  active?: boolean
  onSuccess: () => void
  onCreatedPending?: () => void
  onRazorpayOpenChange?: (open: boolean) => void
}

type StepNumber = 1 | 2 | 3
type PaymentMethodOption = "UPI" | "CARD" | "NET_BANKING"

interface ImageUploadItem {
  file: File | null
  preview: string | null
  fileName?: string
}

const COVER_IMAGE_WIDTH = 1200
const COVER_IMAGE_HEIGHT = 628
const COVER_IMAGE_ASPECT = COVER_IMAGE_WIDTH / COVER_IMAGE_HEIGHT

const STEPS: { step: StepNumber; label: string }[] = [
  { step: 1, label: "Choose Plan" },
  { step: 2, label: "Add Details" },
  { step: 3, label: "Payment" },
]

function todayIso(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`
}

function calculateEndDateForPlan(
  startDateStr: string,
  plan: SubscriptionDurationOption | null
): string {
  if (!startDateStr || !plan) return startDateStr || todayIso()
  const parts = startDateStr.split("-").map(Number)
  if (parts.length !== 3 || parts.some(isNaN)) return startDateStr
  const [year, month, day] = parts

  if (plan.duration_type === "DAYS" && plan.duration_value) {
    const dt = new Date(year, month - 1, day)
    dt.setDate(dt.getDate() + Number(plan.duration_value))
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`
  }

  const monthsCount = Number(plan.duration_value ?? plan.months ?? 1)
  const totalMonths = month - 1 + monthsCount
  const targetYear = year + Math.floor(totalMonths / 12)
  const targetMonth = totalMonths % 12
  const daysInTargetMonth = new Date(targetYear, targetMonth + 1, 0).getDate()
  const targetDay = Math.min(day, daysInTargetMonth)
  return `${targetYear}-${String(targetMonth + 1).padStart(2, "0")}-${String(targetDay).padStart(2, "0")}`
}

function formatPlanPrice(price: number | string, currency = "INR"): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(price || 0))
}

function formatDisplayDate(isoDate: string): string {
  const parts = isoDate.split("-")
  if (parts.length !== 3) return isoDate
  return `${parts[2]}/${parts[1]}/${parts[0]}`
}

function getPlanKey(plan: SubscriptionDurationOption): string {
  return plan.id || `${plan.duration_type || "MONTHS"}-${plan.duration_value ?? plan.months}-${plan.months}`
}

export function SubscribeAdvertisementFlow({
  active = true,
  onSuccess,
  onCreatedPending,
  onRazorpayOpenChange,
}: SubscribeAdvertisementFlowProps) {
  const { user } = useAuth()
  const groupLocked = isGroupAdminRole(user)

  const [step, setStep] = useState<StepNumber>(1)

  // Step 1: Plan & Config
  const [plans, setPlans] = useState<SubscriptionDurationOption[]>([])
  const [plansLoading, setPlansLoading] = useState(false)
  const [selectedPlanKey, setSelectedPlanKey] = useState("")
  const [paymentModeConfig, setPaymentModeConfig] = useState<AdPaymentMode>("RAZORPAY")

  // Step 2: Ad Details
  const [title, setTitle] = useState("")
  const [groupOptions, setGroupOptions] = useState<GroupOption[]>([])
  const [groupId, setGroupId] = useState("")
  const [mobileNumber, setMobileNumber] = useState("")
  const [startDate, setStartDate] = useState(todayIso())
  const [endDate, setEndDate] = useState(todayIso())
  const [personName, setPersonName] = useState("")

  const [coverImage, setCoverImage] = useState<ImageUploadItem>({ file: null, preview: null })
  const [coverCropFile, setCoverCropFile] = useState<File | null>(null)
  const [largeImage, setLargeImage] = useState<ImageUploadItem>({ file: null, preview: null })

  const coverInputRef = useRef<HTMLInputElement>(null)
  const largeInputRef = useRef<HTMLInputElement>(null)

  // Step 3: Payment
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodOption>("UPI")
  const [submitting, setSubmitting] = useState(false)
  const [createdAd, setCreatedAd] = useState<Advertisement | null>(null)

  const selectedPlan =
    plans.find((p) => getPlanKey(p) === selectedPlanKey) ?? plans[0] ?? null

  const loadInitialData = useCallback(async () => {
    setPlansLoading(true)
    try {
      const [fetchedPlans, fetchedGroups, cfg] = await Promise.all([
        getSubscriptionDurations(),
        getGroupOptions().catch(() => [] as GroupOption[]),
        getAdvertisementConfig().catch(() => null),
      ])

      setPlans(fetchedPlans)
      setGroupOptions(fetchedGroups)
      if (cfg?.payment_mode) {
        setPaymentModeConfig(cfg.payment_mode)
      }

      const defaultPlan =
        fetchedPlans.find((p) => p.is_default) || fetchedPlans[0] || null
      if (defaultPlan) {
        setSelectedPlanKey(getPlanKey(defaultPlan))
        setEndDate(calculateEndDateForPlan(todayIso(), defaultPlan))
      }

      setGroupId(user?.group_id || fetchedGroups[0]?.id || "")
    } catch {
      toast.error("Could not load subscription plans. Please try again.")
    } finally {
      setPlansLoading(false)
    }
  }, [user?.group_id])

  useEffect(() => {
    if (!active) return
    const today = todayIso()
    setStep(1)
    setTitle("")
    setPersonName(user?.full_name ?? "")
    setMobileNumber(user?.phone_number ? user.phone_number.replace(/\D/g, "").slice(-10) : "")
    setStartDate(today)
    setEndDate(today)
    setCoverImage({ file: null, preview: null })
    setCoverCropFile(null)
    setLargeImage({ file: null, preview: null })
    setPaymentMethod("UPI")
    setCreatedAd(null)
    setSubmitting(false)
    void loadInitialData()
  }, [active, user?.full_name, user?.phone_number, loadInitialData])

  const handleSelectPlan = (plan: SubscriptionDurationOption) => {
    setSelectedPlanKey(getPlanKey(plan))
    setEndDate(calculateEndDateForPlan(startDate, plan))
  }

  const handleStartDateChange = (nextStart: string) => {
    setStartDate(nextStart)
    if (nextStart) {
      setEndDate(calculateEndDateForPlan(nextStart, selectedPlan))
    }
  }

  const handleCoverSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return
    if (!["image/jpeg", "image/png", "image/jpg"].includes(file.type)) {
      toast.error("Please upload JPG or PNG for Cover Image.")
      return
    }
    setCoverCropFile(file)
  }

  const handleCoverCropped = (file: File) => {
    setCoverImage({
      file,
      preview: URL.createObjectURL(file),
      fileName: file.name,
    })
  }

  const handleLargeSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return
    if (!["image/jpeg", "image/png", "image/jpg"].includes(file.type)) {
      toast.error("Please upload JPG or PNG for Large Image.")
      return
    }
    setLargeImage({
      file,
      preview: URL.createObjectURL(file),
      fileName: file.name,
    })
  }

  const validateDetails = (): string | null => {
    if (!selectedPlan) return "Please select a subscription plan."
    if (!title.trim()) return "Advertisement title is required."
    if (!groupId) return "Please select a group."
    const cleanPhone = mobileNumber.replace(/\D/g, "")
    if (!cleanPhone || cleanPhone.length !== 10) {
      return "Please enter a valid 10-digit mobile number."
    }
    if (!startDate) return "Start date is required."
    if (!endDate) return "End date is required."
    if (new Date(startDate) > new Date(endDate)) {
      return "End date must be on or after start date."
    }
    if (!personName.trim()) return "Contact person name is required."
    if (!coverImage.file) return "Please upload a Cover Image."
    if (!largeImage.file) return "Please upload a Large Image."
    return null
  }

  const handleNextFromStep1 = () => {
    if (!selectedPlan) {
      toast.error("Please choose a subscription plan.")
      return
    }
    setEndDate(calculateEndDateForPlan(startDate, selectedPlan))
    setStep(2)
  }

  const handleNextFromStep2 = () => {
    const err = validateDetails()
    if (err) {
      toast.error(err)
      return
    }
    setStep(3)
  }

  const handlePayAndSubmit = async () => {
    const err = validateDetails()
    if (err || !selectedPlan) {
      toast.error(err || "Please complete all details.")
      return
    }

    setSubmitting(true)
    try {
      const cleanPhone = mobileNumber.replace(/\D/g, "")
      const planAmount = Number(selectedPlan.price)

      const ad =
        createdAd ??
        (await submitAdvertisementWithFiles({
          title: title.trim(),
          groupId: groupId || null,
          startDate,
          endDate,
          personName: personName.trim(),
          mobileNumber: cleanPhone,
          subscriptionMonths: selectedPlan.months || 1,
          amount: planAmount,
          coverImage: coverImage.file,
          largeImage: largeImage.file,
        }))

      if (!createdAd) {
        setCreatedAd(ad)
      }

      const adPayStatus = (ad.payment_status || "").toUpperCase()
      if (paymentModeConfig === "TEST_BYPASS" || adPayStatus === "TEST_BYPASS" || adPayStatus === "PAID") {
        toast.success("Advertisement submitted successfully!")
        onSuccess()
        return
      }

      const isLoaded = await loadRazorpayScript()
      if (!isLoaded || !(window as unknown as { Razorpay?: unknown }).Razorpay) {
        toast.error("Could not load Razorpay gateway. Your ad was saved as pending payment.")
        onCreatedPending?.()
        setSubmitting(false)
        return
      }

      const orderData = await createAdPaymentOrder(ad.id)
      const preferredMethod =
        paymentMethod === "UPI" ? "upi" : paymentMethod === "CARD" ? "card" : "netbanking"

      const RazorpayCtor = (
        window as unknown as {
          Razorpay: new (opts: Record<string, unknown>) => {
            open: () => void
            on?: (event: string, cb: (response: unknown) => void) => void
          }
        }
      ).Razorpay

      const rzp = new RazorpayCtor({
        key: orderData.razorpay_key_id,
        amount: Math.round(orderData.amount * 100),
        currency: orderData.currency || "INR",
        name: "JSSG Federation",
        description: `Advertisement: ${title.trim()} (${selectedPlan.label})`,
        order_id: orderData.razorpay_order_id,
        prefill: {
          name: personName.trim(),
          contact: cleanPhone,
          method: preferredMethod,
        },
        theme: { color: "#047857" },
        handler: async (response: {
          razorpay_order_id: string
          razorpay_payment_id: string
          razorpay_signature: string
        }) => {
          try {
            toast.loading("Verifying payment...")
            const verified = await verifyAdPayment(ad.id, {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            })
            toast.dismiss()
            triggerPaymentNotification({
              id: verified.id,
              category: "ad_payment",
              title: "Ad Payment Received",
              message: `Payment of ${formatPlanPrice(planAmount)} received for advertisement: "${title.trim()}"`,
              amount: planAmount,
              transactionId: response.razorpay_payment_id,
              orderId: response.razorpay_order_id,
              link: "/admin/advertisements",
            })
            onRazorpayOpenChange?.(false)
            toast.success("Advertisement subscribed and payment verified!")
            onSuccess()
          } catch (verifyErr) {
            onRazorpayOpenChange?.(false)
            toast.dismiss()
            toast.error(getErrorMessage(verifyErr, "Payment verification failed."))
          } finally {
            setSubmitting(false)
          }
        },
        modal: {
          ondismiss: () => {
            onRazorpayOpenChange?.(false)
            setSubmitting(false)
            toast.info("Payment window closed. Click Pay to try again or pay later from the list.")
            onCreatedPending?.()
          },
        },
      })

      rzp.on?.("payment.failed", () => {
        onRazorpayOpenChange?.(false)
        setSubmitting(false)
      })
      onRazorpayOpenChange?.(true)
      rzp.open()
    } catch (submitErr) {
      onRazorpayOpenChange?.(false)
      toast.error(getErrorMessage(submitErr, "Could not process advertisement."))
      setSubmitting(false)
    }
  }

  const hasExplicitDefault = plans.some((p) => p.is_default)

  return (
    <div className="space-y-5">
      {/* Top 3-Step Indicator inside the single card */}
      <div className="flex items-start justify-between px-2 pt-1">
        {STEPS.map((item, idx) => {
          const isCompleted = step > item.step
          const isCurrent = step === item.step
          return (
            <div key={item.step} className="flex flex-1 items-start last:flex-none">
              <div className="flex flex-col items-center gap-1.5">
                <div
                  className={cn(
                    "flex size-7 items-center justify-center rounded-full text-xs font-semibold transition-colors",
                    isCompleted || isCurrent
                      ? "bg-emerald-700 text-white"
                      : "border border-border bg-muted text-muted-foreground"
                  )}
                >
                  {isCompleted ? <Check className="size-3.5 stroke-[2.5]" /> : item.step}
                </div>
                <span
                  className={cn(
                    "text-[11px] whitespace-nowrap",
                    isCurrent
                      ? "font-semibold text-foreground"
                      : isCompleted
                        ? "font-medium text-emerald-700 dark:text-emerald-400"
                        : "text-muted-foreground"
                  )}
                >
                  {item.label}
                </span>
              </div>

              {idx < STEPS.length - 1 && (
                <div
                  className={cn(
                    "mx-2 mt-3.5 h-0.5 flex-1 rounded-full transition-colors",
                    step > item.step ? "bg-emerald-600" : "bg-border"
                  )}
                />
              )}
            </div>
          )
        })}
      </div>

      {/* STEP 1: CHOOSE PLAN */}
      {step === 1 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-foreground">
              Select Your Advertisement Plan
            </h2>
            <p className="text-xs text-muted-foreground">
              Choose a plan that fits your needs
            </p>
          </div>

          {plansLoading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-xs text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              Loading subscription plans…
            </div>
          ) : plans.length === 0 ? (
            <div className="rounded-xl border border-dashed p-6 text-center text-xs text-muted-foreground">
              No active subscription plans available right now.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {plans.map((plan) => {
                const key = getPlanKey(plan)
                const isSelected = selectedPlan ? getPlanKey(selectedPlan) === key : false
                const isPopular = hasExplicitDefault ? plan.is_default : plan.months === 2

                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleSelectPlan(plan)}
                    className={cn(
                      "relative flex flex-col rounded-xl border-2 p-4 text-left transition-all",
                      isSelected
                        ? "border-emerald-600 bg-emerald-50/70 shadow-xs dark:bg-emerald-950/30"
                        : "border-border/80 bg-card hover:border-emerald-300 hover:bg-muted/30"
                    )}
                  >
                    {isPopular && (
                      <span className="absolute -top-2.5 right-3 rounded-full bg-emerald-700 px-2.5 py-0.5 text-[10px] font-semibold text-white shadow-xs">
                        Most Popular
                      </span>
                    )}

                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          "flex size-4 shrink-0 items-center justify-center rounded-full border",
                          isSelected
                            ? "border-emerald-700 bg-emerald-700"
                            : "border-muted-foreground/50 bg-background"
                        )}
                      >
                        {isSelected && <span className="size-1.5 rounded-full bg-white" />}
                      </span>
                      <span className="text-sm font-semibold text-foreground">{plan.label}</span>
                    </div>

                    <div className="mt-2.5 text-xl font-bold tracking-tight tabular-nums text-emerald-800 dark:text-emerald-300">
                      {formatPlanPrice(plan.price, plan.currency || "INR")}
                    </div>

                    {plan.description && (
                      <p className="mt-1 text-xs leading-snug text-muted-foreground">
                        {plan.description}
                      </p>
                    )}
                  </button>
                )
              })}
            </div>
          )}

          <div className="flex items-center gap-2 rounded-lg border border-emerald-200/80 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
            <Info className="size-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
            <span>Choose a plan. You can update your details in next step.</span>
          </div>

          <Button
            type="button"
            disabled={plansLoading || !selectedPlan}
            onClick={handleNextFromStep1}
            className="h-10 w-full gap-2 bg-emerald-700 text-white hover:bg-emerald-800"
          >
            Next: Add Advertisement Details
            <ArrowRight className="size-4" />
          </Button>
        </div>
      )}

      {/* STEP 2: ADD DETAILS */}
      {step === 2 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-foreground">
              Add Advertisement Information
            </h2>
            <p className="text-xs text-muted-foreground">
              Fill in the details for your advertisement
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField label="Advertisement Title" required className="sm:col-span-2">
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Shop Offer, Business Promotion, Event"
              />
            </FormField>

            <FormField
              label="Post By (Group)"
              required
              hint={groupLocked ? "Your group is selected automatically." : undefined}
            >
              <Select value={groupId} onValueChange={setGroupId} disabled={groupLocked}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select group" />
                </SelectTrigger>
                <SelectContent className="max-h-60 overflow-y-auto">
                  {groupOptions.length > 0 ? (
                    groupOptions.map((g) => (
                      <SelectItem key={g.id} value={g.id}>
                        {g.name}
                      </SelectItem>
                    ))
                  ) : (
                    <SelectItem value="none" disabled>
                      Loading groups...
                    </SelectItem>
                  )}
                </SelectContent>
              </Select>
            </FormField>

            <FormField label="Mobile Number" required>
              <Input
                type="tel"
                maxLength={10}
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value.replace(/\D/g, ""))}
                placeholder="10-digit mobile number"
                className="font-mono"
              />
            </FormField>

            <FormField label="Start Date" required>
              <DateInput value={startDate} onChange={handleStartDateChange} />
            </FormField>

            <FormField label="End Date" required>
              <DateInput
                value={endDate}
                onChange={() => {}}
                disabled
                className="cursor-not-allowed bg-muted/40 opacity-85"
              />
            </FormField>

            <FormField label="Contact Person" required className="sm:col-span-2">
              <Input
                value={personName}
                onChange={(e) => setPersonName(e.target.value)}
                placeholder="Enter contact person name"
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {/* Cover Image */}
            <FormField label="Cover Image" required className="min-w-0">
              <input
                ref={coverInputRef}
                type="file"
                accept="image/png, image/jpeg, image/jpg"
                onChange={handleCoverSelect}
                className="hidden"
              />
              {coverImage.preview ? (
                <div className="flex items-center justify-between gap-2 rounded-lg border bg-muted/30 p-2.5">
                  <div className="flex min-w-0 items-center gap-2">
                    <img
                      src={coverImage.preview}
                      alt="Cover preview"
                      className="size-11 shrink-0 rounded-md border object-cover"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium">
                        {coverImage.fileName || "Cover Image"}
                      </p>
                      <span className="flex items-center gap-1 text-[11px] text-emerald-600">
                        <CheckCircle2 className="size-3" /> Ready
                      </span>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => coverInputRef.current?.click()}
                      className="h-7 px-2 text-xs"
                    >
                      Change
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => setCoverImage({ file: null, preview: null })}
                      className="text-destructive hover:bg-destructive/10"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => coverInputRef.current?.click()}
                  className="flex w-full cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed p-4 text-center transition-colors hover:bg-muted/30"
                >
                  <Upload className="mb-1.5 size-5 text-muted-foreground" />
                  <span className="text-xs font-medium text-foreground">Click to upload</span>
                  <span className="text-[11px] text-muted-foreground">(1200 × 628 px)</span>
                </button>
              )}
            </FormField>

            {/* Large Image */}
            <FormField label="Large Image" required className="min-w-0">
              <input
                ref={largeInputRef}
                type="file"
                accept="image/png, image/jpeg, image/jpg"
                onChange={handleLargeSelect}
                className="hidden"
              />
              {largeImage.preview ? (
                <div className="flex items-center justify-between gap-2 rounded-lg border bg-muted/30 p-2.5">
                  <div className="flex min-w-0 items-center gap-2">
                    <img
                      src={largeImage.preview}
                      alt="Large preview"
                      className="size-11 shrink-0 rounded-md border object-cover"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium">
                        {largeImage.fileName || "Large Image"}
                      </p>
                      <span className="flex items-center gap-1 text-[11px] text-emerald-600">
                        <CheckCircle2 className="size-3" /> Ready
                      </span>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => largeInputRef.current?.click()}
                      className="h-7 px-2 text-xs"
                    >
                      Change
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => setLargeImage({ file: null, preview: null })}
                      className="text-destructive hover:bg-destructive/10"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => largeInputRef.current?.click()}
                  className="flex w-full cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed p-4 text-center transition-colors hover:bg-muted/30"
                >
                  <Upload className="mb-1.5 size-5 text-muted-foreground" />
                  <span className="text-xs font-medium text-foreground">Click to upload</span>
                  <span className="text-[11px] text-muted-foreground">(1200 × 1800 px)</span>
                </button>
              )}
            </FormField>
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={() => setStep(1)}
              className="gap-1.5"
            >
              <ArrowLeft className="size-4" />
              Back
            </Button>
            <Button
              type="button"
              onClick={handleNextFromStep2}
              className="gap-2 bg-emerald-700 text-white hover:bg-emerald-800"
            >
              Next: Proceed to Payment
              <ArrowRight className="size-4" />
            </Button>
          </div>
        </div>
      )}

      {/* STEP 3: PAYMENT */}
      {step === 3 && selectedPlan && (
        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-foreground">
              Proceed to Payment
            </h2>
            <p className="text-xs text-muted-foreground">
              Review your details and complete the payment
            </p>
          </div>

          {/* Subscription Summary Box */}
          <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/70 p-4 space-y-2.5 dark:border-emerald-900/50 dark:bg-emerald-950/30">
            <div className="flex items-center gap-2 text-sm font-semibold text-emerald-900 dark:text-emerald-200">
              <Crown className="size-4 text-amber-500 fill-amber-400" />
              <span>Subscription Summary</span>
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Plan</span>
                <span className="font-semibold text-foreground">{selectedPlan.label}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Amount</span>
                <span className="font-bold text-foreground tabular-nums">
                  {formatPlanPrice(selectedPlan.price, selectedPlan.currency || "INR")}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Start Date</span>
                <span className="font-semibold text-foreground tabular-nums">
                  {formatDisplayDate(startDate)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">End Date</span>
                <span className="font-semibold text-foreground tabular-nums">
                  {formatDisplayDate(endDate)}
                </span>
              </div>
            </div>
          </div>

          {/* Payment Method */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
              <CreditCard className="size-3.5 text-muted-foreground" />
              Payment Method
            </p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setPaymentMethod("UPI")}
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors",
                  paymentMethod === "UPI"
                    ? "border-emerald-600 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                    : "border-border bg-card text-muted-foreground hover:bg-muted/40"
                )}
              >
                <Smartphone className="size-3.5" />
                UPI
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setPaymentMethod("CARD")}
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors",
                  paymentMethod === "CARD"
                    ? "border-emerald-600 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                    : "border-border bg-card text-muted-foreground hover:bg-muted/40"
                )}
              >
                <CreditCard className="size-3.5" />
                Card
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setPaymentMethod("NET_BANKING")}
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors",
                  paymentMethod === "NET_BANKING"
                    ? "border-emerald-600 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                    : "border-border bg-card text-muted-foreground hover:bg-muted/40"
                )}
              >
                <Landmark className="size-3.5" />
                Net Banking
              </button>
            </div>
          </div>

          {paymentModeConfig === "TEST_BYPASS" && (
            <div className="flex items-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50/70 px-3 py-2 text-xs text-indigo-800 dark:border-indigo-900/50 dark:bg-indigo-950/30 dark:text-indigo-300">
              <Info className="size-3.5 shrink-0" />
              <span>Test payment mode is enabled — submits without Razorpay charge.</span>
            </div>
          )}

          {/* Security banner */}
          <div className="flex items-center gap-2 rounded-lg border border-amber-200/80 bg-amber-50/70 px-3 py-2 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
            <Lock className="size-3.5 shrink-0 text-amber-600" />
            <span>Your payment is secure and encrypted</span>
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <Button
              type="button"
              variant="outline"
              disabled={submitting || Boolean(createdAd)}
              onClick={() => setStep(2)}
              className="gap-1.5"
            >
              <ArrowLeft className="size-4" />
              Back
            </Button>
            <Button
              type="button"
              disabled={submitting}
              onClick={() => void handlePayAndSubmit()}
              className="h-10 flex-1 gap-2 bg-emerald-700 text-white hover:bg-emerald-800"
            >
              {submitting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Lock className="size-4" />
              )}
              {submitting
                ? "Processing..."
                : `Pay ${formatPlanPrice(selectedPlan.price, selectedPlan.currency || "INR")}`}
            </Button>
          </div>
        </div>
      )}

      <PhotoCropDialog
        open={coverCropFile !== null}
        file={coverCropFile}
        title="Crop cover image"
        aspect={COVER_IMAGE_ASPECT}
        outputWidth={COVER_IMAGE_WIDTH}
        outputHeight={COVER_IMAGE_HEIGHT}
        onOpenChange={(open) => !open && setCoverCropFile(null)}
        onCropped={handleCoverCropped}
      />
    </div>
  )
}
