import { useCallback, useEffect, useState } from "react"
import { useNavigate, useParams } from "react-router-dom"
import { toast } from "sonner"
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  CreditCard,
  Download,
  History,
  IndianRupee,
  ReceiptText,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  Users,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { StatusBadge } from "@/components/StatusBadge"
import { useData } from "@/lib/useData"
import { formatCurrency, formatDateTime } from "@/lib/format"
import { getErrorMessage } from "@/lib/apiClient"
import { loadRazorpayScript } from "@/lib/razorpay"
import { triggerPaymentNotification } from "@/lib/notifications"
import {
  createGroupCheckoutOrder,
  getGroupObligationDetail,
  getReceiptDownloadUrl,
  verifyGroupCheckoutPayment,
} from "@/services/api/payments"
import type { GroupObligationRecord } from "@/types"

export default function GroupPayPage() {
  const { groupId } = useParams<{ groupId: string }>()
  const navigate = useNavigate()

  const detailData = useData(
    useCallback(() => {
      if (!groupId) throw new Error("Group ID is required")
      return getGroupObligationDetail(groupId)
    }, [groupId]),
    groupId,
    { key: `group-obligation-detail:${groupId}` }
  )

  const group: GroupObligationRecord | undefined = detailData.data?.obligation
  const transactions = detailData.data?.transactions ?? []

  const memberCount =
    typeof group?.member_count === "number" && !Number.isNaN(group.member_count)
      ? group.member_count
      : typeof (group as any)?.member_count_snapshot === "number"
      ? (group as any).member_count_snapshot
      : group?.expected_amount && group?.rate_per_member
      ? Math.round(group.expected_amount / group.rate_per_member)
      : 0

  const [amountToPay, setAmountToPay] = useState<number>(0)
  const [submitting, setSubmitting] = useState(false)
  const [paymentSuccess, setPaymentSuccess] = useState<boolean>(false)
  const [lastPaymentAmount, setLastPaymentAmount] = useState<number>(0)
  const [transactionsOpen, setTransactionsOpen] = useState<boolean>(false)

  // Initialize selected amount to the entire pending balance once loaded
  useEffect(() => {
    if (group && group.pending_amount > 0 && amountToPay === 0 && !paymentSuccess) {
      setAmountToPay(group.pending_amount)
    }
  }, [group, amountToPay, paymentSuccess])

  const pendingAmount = group?.pending_amount ?? 0
  const expectedAmount = group?.expected_amount ?? 0
  const collectedAmount = group?.collected_amount ?? 0

  // Quick preset selections
  const setPercentageAmount = (pct: number) => {
    if (!pendingAmount) return
    const calculated = Math.round((pendingAmount * pct) / 100)
    setAmountToPay(Math.max(1, calculated))
  }

  // Handle manual input change
  const handleAmountChange = (valStr: string) => {
    const parsed = Number(valStr)
    if (Number.isNaN(parsed)) {
      setAmountToPay(0)
      return
    }
    // Cap at pending amount
    if (parsed > pendingAmount) {
      setAmountToPay(pendingAmount)
      toast.info(`Amount capped at outstanding balance of ${formatCurrency(pendingAmount)}`)
    } else {
      setAmountToPay(parsed)
    }
  }

  // Calculated metrics
  const currentCollectionPct = expectedAmount > 0 ? (collectedAmount / expectedAmount) * 100 : 0
  const newPaymentPct = expectedAmount > 0 ? (amountToPay / expectedAmount) * 100 : 0
  const projectedCollected = collectedAmount + amountToPay
  const projectedPct = expectedAmount > 0 ? Math.min(100, (projectedCollected / expectedAmount) * 100) : 0
  const remainingAfterPayment = Math.max(0, expectedAmount - projectedCollected)

  // Proceed with Payment
  const handleProceedPayment = async () => {
    if (!group || !groupId) return
    if (amountToPay <= 0) {
      toast.error("Please enter a valid amount greater than ₹0.")
      return
    }
    if (amountToPay > pendingAmount) {
      toast.error(`Amount cannot exceed the pending balance of ${formatCurrency(pendingAmount)}.`)
      return
    }

    setSubmitting(true)
    try {
      // 1. Ensure Razorpay Checkout script is loaded
      const isLoaded = await loadRazorpayScript()
      if (!isLoaded || !window.Razorpay) {
        toast.error("Could not load Razorpay SDK. Please check your internet connection.")
        setSubmitting(false)
        return
      }

      // 2. Create Razorpay order on backend for the SELECTED amount
      const order = await createGroupCheckoutOrder(groupId, {
        amount: amountToPay,
        billingPeriod: group.billing_period,
      })

      // 3. Open Razorpay Checkout modal
      const options = {
        key: order.razorpay_key_id,
        amount: Math.round(order.amount * 100),
        currency: order.currency,
        name: "JSSG Federation",
        description: `Group Contribution - ${order.group_name}`,
        order_id: order.razorpay_order_id,
        handler: async (response: {
          razorpay_payment_id: string
          razorpay_order_id: string
          razorpay_signature: string
        }) => {
          try {
            toast.loading("Verifying payment with gateway...", { id: "checkout-verify" })
            await verifyGroupCheckoutPayment(groupId, {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            })
            toast.dismiss("checkout-verify")
            triggerPaymentNotification({
              category: "group_payment",
              title: "Group Payment Received",
              message: `Payment of ${formatCurrency(order.amount)} received from ${order.group_name || group?.group_name}`,
              amount: order.amount,
              groupName: order.group_name || group?.group_name,
              transactionId: response.razorpay_payment_id,
              orderId: response.razorpay_order_id,
              link: `/admin/payments/pay/${groupId}`,
            })
            setLastPaymentAmount(order.amount)
            setPaymentSuccess(true)
            detailData.reload()
          } catch (err) {
            toast.error(getErrorMessage(err, "Payment signature verification failed."), {
              id: "checkout-verify",
            })
          } finally {
            setSubmitting(false)
          }
        },
        prefill: {
          name: "Super Admin",
          email: "admin@jssg.org",
        },
        theme: {
          color: "#0f5132",
        },
        modal: {
          ondismiss: () => {
            setSubmitting(false)
            toast.info("Payment checkout cancelled.")
          },
        },
      }

      const rzp = new window.Razorpay(options)
      rzp.on("payment.failed", (response: any) => {
        toast.error(`Payment failed: ${response.error?.description || "Unknown error"}`)
        setSubmitting(false)
      })
      rzp.open()
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not initiate payment order."))
      setSubmitting(false)
    }
  }

  if (detailData.loading && !group) {
    return (
      <div className="w-full space-y-6 py-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => navigate("/admin/payments")}>
            <ArrowLeft className="size-4 mr-1" /> Back
          </Button>
          <div className="h-6 w-48 animate-pulse rounded bg-muted" />
        </div>
        <Card className="animate-pulse">
          <CardHeader className="h-28 bg-muted/40" />
          <CardContent className="h-72" />
        </Card>
      </div>
    )
  }

  if (detailData.error || !group) {
    return (
      <div className="mx-auto max-w-2xl space-y-4 py-12 text-center">
        <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <AlertCircle className="size-6" />
        </div>
        <h2 className="text-xl font-semibold">Group Not Found or Error Loading Obligation</h2>
        <p className="text-sm text-muted-foreground">
          {detailData.error ? getErrorMessage(detailData.error) : "Unable to retrieve group payment details."}
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <Button variant="outline" onClick={() => navigate("/admin/payments")}>
            <ArrowLeft className="size-4 mr-1" /> Return to Payments
          </Button>
          <Button onClick={detailData.reload}>
            <RefreshCw className="size-4 mr-1" /> Retry
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="w-full space-y-6 pb-12">
      {/* Top Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Complete Group Payment
          </h1>
          <p className="text-xs text-muted-foreground">
            Super Admin Checkout &bull; FY {group.billing_period}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <StatusBadge status={group.status} />
        </div>
      </div>

      {/* Success Notification Banner if payment was completed */}
      {paymentSuccess && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 shadow-xs dark:border-emerald-800 dark:bg-emerald-950/30">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="size-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div className="flex-1">
              <h3 className="font-semibold text-emerald-900 dark:text-emerald-200">
                Payment Captured Successfully!
              </h3>
              <p className="text-xs text-emerald-800 dark:text-emerald-300 mt-0.5">
                A payment of <strong>{formatCurrency(lastPaymentAmount)}</strong> has been credited to the common ledger for {group.group_name}.
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                className="bg-white hover:bg-emerald-100 text-emerald-900 border-emerald-300"
                onClick={() => {
                  setPaymentSuccess(false)
                  setAmountToPay(group.pending_amount)
                }}
              >
                Pay Another Amount
              </Button>
              <Button
                size="sm"
                className="bg-emerald-700 hover:bg-emerald-800 text-white"
                onClick={() => navigate("/admin/payments")}
              >
                Done
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Group Information Header Card */}
      <Card className="overflow-hidden border-border/80 shadow-xs">
        <CardHeader className="bg-muted/30 pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <CardTitle className="text-lg font-bold">{group.group_name}</CardTitle>
              <CardDescription className="flex items-center gap-2 pt-1 text-xs">
                <Users className="size-3.5 text-muted-foreground" />
                <span>{memberCount} eligible members</span>
                <span>&bull;</span>
                <span>₹{group.rate_per_member} / member</span>
                <span>&bull;</span>
                <span>FY {group.billing_period}</span>
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        {/* Current Financial Status Bar */}
        <CardContent className="space-y-3 pt-4">
          <div className="grid grid-cols-3 gap-3 rounded-lg border bg-card p-3 text-center sm:gap-4">
            <div>
              <p className="text-xs text-muted-foreground">Total Expected</p>
              <p className="text-base font-bold sm:text-lg">{formatCurrency(group.expected_amount)}</p>
            </div>
            <div className="border-x border-border/60">
              <p className="text-xs text-muted-foreground">Already Collected</p>
              <p className="text-base font-bold text-emerald-600 dark:text-emerald-400 sm:text-lg">
                {formatCurrency(group.collected_amount)}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Outstanding (Pending)</p>
              <p className="text-base font-bold text-rose-600 dark:text-rose-400 sm:text-lg">
                {formatCurrency(group.pending_amount)}
              </p>
            </div>
          </div>

          {/* Member Calculation Formula */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/30 border px-3 py-2 text-xs">
            <span className="text-muted-foreground font-medium">Annual Contribution Formula:</span>
            <span className="font-mono text-foreground">
              <strong>{memberCount}</strong> members × <strong>₹{group.rate_per_member}</strong>/member = <strong className="text-primary font-bold">{formatCurrency(group.expected_amount)}</strong>
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Main Payment Amount Selection & Progress Section */}
      {group.pending_amount <= 0 ? (
        <Card className="border-emerald-300 bg-emerald-50/50 dark:bg-emerald-950/20 text-center py-8">
          <CardContent className="space-y-3">
            <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300">
              <Check className="size-6" />
            </div>
            <h3 className="text-lg font-bold text-foreground">Obligation Fully Paid!</h3>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              There is no outstanding balance for {group.group_name} in fiscal period {group.billing_period}.
            </p>
            <div className="pt-2">
              <Button onClick={() => navigate("/admin/payments")}>
                Return to Payment Module
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Column: Amount Selection (7 cols) */}
          <div className="space-y-6 lg:col-span-7">
            <Card>
              <CardHeader>
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <IndianRupee className="size-4 text-primary" />
                  Select Amount to Pay
                </CardTitle>
                <CardDescription>
                  You can pay the full outstanding balance or choose a custom partial contribution amount.
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-5">
                {/* Quick Selection Buttons */}
                <div className="space-y-2">
                  <label className="text-xs font-medium text-muted-foreground">
                    Quick Preset Amounts:
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    <Button
                      type="button"
                      variant={amountToPay === pendingAmount ? "default" : "outline"}
                      size="sm"
                      onClick={() => setPercentageAmount(100)}
                      className="text-xs flex flex-col h-auto py-2"
                    >
                      <span className="font-semibold">100%</span>
                      <span className="text-[10px] opacity-80">{formatCurrency(pendingAmount)}</span>
                    </Button>
                    <Button
                      type="button"
                      variant={amountToPay === Math.round(pendingAmount * 0.75) ? "default" : "outline"}
                      size="sm"
                      onClick={() => setPercentageAmount(75)}
                      className="text-xs flex flex-col h-auto py-2"
                    >
                      <span className="font-semibold">75%</span>
                      <span className="text-[10px] opacity-80">{formatCurrency(Math.round(pendingAmount * 0.75))}</span>
                    </Button>
                    <Button
                      type="button"
                      variant={amountToPay === Math.round(pendingAmount * 0.5) ? "default" : "outline"}
                      size="sm"
                      onClick={() => setPercentageAmount(50)}
                      className="text-xs flex flex-col h-auto py-2"
                    >
                      <span className="font-semibold">50%</span>
                      <span className="text-[10px] opacity-80">{formatCurrency(Math.round(pendingAmount * 0.5))}</span>
                    </Button>
                    <Button
                      type="button"
                      variant={amountToPay === Math.round(pendingAmount * 0.25) ? "default" : "outline"}
                      size="sm"
                      onClick={() => setPercentageAmount(25)}
                      className="text-xs flex flex-col h-auto py-2"
                    >
                      <span className="font-semibold">25%</span>
                      <span className="text-[10px] opacity-80">{formatCurrency(Math.round(pendingAmount * 0.25))}</span>
                    </Button>
                  </div>
                </div>

                {/* Amount Numeric Input Box */}
                <div className="space-y-2">
                  <label className="text-xs font-medium text-foreground">
                    Custom Amount to Pay (₹):
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-2.5 text-base font-semibold text-muted-foreground">
                      ₹
                    </span>
                    <Input
                      type="number"
                      min={1}
                      max={pendingAmount}
                      value={amountToPay || ""}
                      onChange={(e) => handleAmountChange(e.target.value)}
                      className="pl-8 text-lg font-bold text-foreground h-11"
                      placeholder="Enter amount"
                    />
                  </div>
                  <div className="flex justify-between text-[11px] text-muted-foreground pt-0.5">
                    <span>Min: ₹1</span>
                    <span>Max Outstanding: {formatCurrency(pendingAmount)}</span>
                  </div>
                </div>

                {/* Range Slider for Smooth Drag Selection */}
                <div className="space-y-1.5 pt-1">
                  <input
                    type="range"
                    min={1}
                    max={pendingAmount}
                    value={amountToPay || 0}
                    onChange={(e) => setAmountToPay(Number(e.target.value))}
                    className="w-full accent-[#0f5132] cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-muted-foreground">
                    <span>₹1</span>
                    <span>50% ({formatCurrency(Math.round(pendingAmount / 2))})</span>
                    <span>100% ({formatCurrency(pendingAmount)})</span>
                  </div>
                </div>

                {/* Gateway & Payment Security Note */}
                <div className="rounded-lg border bg-muted/20 p-3 text-xs text-muted-foreground space-y-1">
                  <div className="flex items-center gap-1.5 font-medium text-foreground">
                    <ShieldCheck className="size-4 text-emerald-600 dark:text-emerald-400" />
                    Razorpay Gateway Secured
                  </div>
                  <p className="leading-relaxed">
                    Supports instant payment capture via UPI (Google Pay, PhonePe, Paytm), Net Banking, and Cards. Upon successful verification, the common ledger and group collection percentage will be updated immediately.
                  </p>
                </div>
              </CardContent>

              <CardFooter className="flex flex-col gap-3 border-t bg-muted/10 pt-4">
                <Button
                  size="lg"
                  className="w-full font-semibold gap-2 bg-[#0f5132] hover:bg-[#0c4027] text-white"
                  disabled={submitting || amountToPay <= 0 || amountToPay > pendingAmount}
                  onClick={handleProceedPayment}
                >
                  <CreditCard className="size-5" />
                  {submitting
                    ? "Opening Payment Gateway..."
                    : `Proceed to Pay ${formatCurrency(amountToPay)}`}
                </Button>
                <p className="text-center text-[11px] text-muted-foreground">
                  By clicking Proceed, you will be redirected to the secure Razorpay payment gateway modal.
                </p>
              </CardFooter>
            </Card>
          </div>

          {/* Right Column: Live Collection Progress Visualization (5 cols) */}
          <div className="space-y-6 lg:col-span-5">
            <Card className="border-primary/20 shadow-xs">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <TrendingUp className="size-4 text-primary" />
                  Live Collection Progress
                </CardTitle>
                <CardDescription>
                  Preview how this payment will impact the group's collection percentage in real-time.
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-5">
                {/* Visual Progress Bar (Multi-color: Existing + This Payment) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-muted-foreground">Overall Progress</span>
                    <span className="font-bold text-foreground">
                      {currentCollectionPct.toFixed(1)}% &rarr;{" "}
                      <span className="text-emerald-600 dark:text-emerald-400 font-extrabold">
                        {projectedPct.toFixed(1)}%
                      </span>
                    </span>
                  </div>

                  {/* Dual Fill Progress Bar */}
                  <div className="relative h-4 w-full overflow-hidden rounded-full bg-muted border">
                    {/* 1. Already Collected Bar (Green) */}
                    <div
                      className="absolute left-0 top-0 h-full bg-emerald-600 transition-all duration-300"
                      style={{ width: `${currentCollectionPct}%` }}
                      title={`Already Collected: ${currentCollectionPct.toFixed(1)}%`}
                    />
                    {/* 2. New Payment Portion Bar (Indigo/Blue Accent) */}
                    <div
                      className="absolute top-0 h-full bg-[#123f24] opacity-90 transition-all duration-300"
                      style={{
                        left: `${currentCollectionPct}%`,
                        width: `${newPaymentPct}%`,
                      }}
                      title={`Paying Now: +${newPaymentPct.toFixed(1)}%`}
                    />
                  </div>

                  {/* Legend below the bar */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                    <div className="flex items-center gap-1.5">
                      <div className="size-2.5 rounded-full bg-emerald-600" />
                      <span className="text-muted-foreground">
                        Collected: {currentCollectionPct.toFixed(1)}%
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <div className="size-2.5 rounded-full bg-[#123f24]" />
                      <span className="font-semibold text-primary">
                        +Paying Now: +{newPaymentPct.toFixed(1)}%
                      </span>
                    </div>
                  </div>
                </div>

                {/* Calculation Detail Breakdown Cards */}
                <div className="space-y-2.5 rounded-xl border bg-muted/20 p-3.5">
                  <h4 className="text-xs font-semibold text-foreground uppercase tracking-wider">
                    Breakdown Calculation
                  </h4>

                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Total Expected:</span>
                      <span className="font-medium">{formatCurrency(expectedAmount)}</span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Already Collected:</span>
                      <span className="font-medium text-emerald-600 dark:text-emerald-400">
                        {formatCurrency(collectedAmount)} ({currentCollectionPct.toFixed(1)}%)
                      </span>
                    </div>

                    <div className="flex items-center justify-between border-t pt-2">
                      <span className="font-medium text-foreground flex items-center gap-1">
                        <span className="size-1.5 rounded-full bg-[#123f24]" />
                        This Payment:
                      </span>
                      <span className="font-bold text-[#123f24] dark:text-[#a88a38]">
                        +{formatCurrency(amountToPay)} (+{newPaymentPct.toFixed(1)}%)
                      </span>
                    </div>

                    <div className="flex items-center justify-between border-t pt-2 bg-background/50 p-2 rounded-lg font-semibold">
                      <span>Projected Collection:</span>
                      <span className="text-emerald-600 dark:text-emerald-400">
                        {formatCurrency(projectedCollected)} ({projectedPct.toFixed(1)}%)
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-1 text-xs">
                      <span className="text-muted-foreground">Remaining Balance After:</span>
                      <span className={remainingAfterPayment === 0 ? "font-bold text-emerald-600" : "font-semibold text-rose-600 dark:text-rose-400"}>
                        {remainingAfterPayment === 0 ? "₹0 (Fully Cleared 🎉)" : formatCurrency(remainingAfterPayment)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* View Ledger & History link */}
                <div className="pt-1 text-center">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full text-xs text-muted-foreground hover:text-foreground"
                    onClick={() => {
                      setTransactionsOpen(true)
                      document.getElementById("ledger-history-section")?.scrollIntoView({ behavior: "smooth" })
                    }}
                  >
                    <History className="size-3.5 mr-1.5" />
                    View Ledger & Transactions ({transactions.length})
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* Group Payment Ledger & History Section (Pop-up Data Shown Directly on Page) */}
      <Card id="ledger-history-section" className="overflow-hidden border-border/80 shadow-xs">
        <CardHeader className="bg-muted/30 pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <History className="size-4 text-primary" />
                Group Payment Ledger & History
              </CardTitle>
              <CardDescription className="text-xs pt-1">
                Verified payment ledger, contribution breakdown, and transaction history for {group.group_name}
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-primary/10 text-primary font-medium text-xs px-2.5 py-1">
                {transactions.length} {transactions.length === 1 ? "Transaction" : "Transactions"}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => detailData.reload()}
                disabled={detailData.loading}
                className="h-8 gap-1.5 text-xs"
              >
                <RefreshCw className={`size-3.5 ${detailData.loading ? "animate-spin" : ""}`} />
                Refresh Ledger
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4 pt-4">
          {/* Active Payment Link (if any) */}
          {group.active_payment_link_url && (
            <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs">
              <div className="min-w-0 pr-2 space-y-0.5">
                <p className="font-semibold text-foreground flex items-center gap-1.5">
                  <ReceiptText className="size-3.5 text-primary" />
                  Active Payment Link
                </p>
                <p className="truncate font-mono text-muted-foreground max-w-lg">
                  {group.active_payment_link_url}
                </p>
              </div>
              <Button
                size="xs"
                variant="outline"
                onClick={() => {
                  navigator.clipboard.writeText(group.active_payment_link_url!)
                  toast.success("Active link copied!")
                }}
                className="gap-1 shrink-0"
              >
                <Copy className="size-3" />
                Copy Link
              </Button>
            </div>
          )}

          {/* Collapsible Payment Transactions Card */}
          <div className="rounded-xl border bg-card overflow-hidden">
            <button
              type="button"
              onClick={() => setTransactionsOpen((open) => !open)}
              aria-expanded={transactionsOpen}
              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-muted/40 transition-colors"
            >
              <div className="flex items-center gap-2">
                <ReceiptText className="size-4 text-primary shrink-0" />
                <span className="text-sm font-semibold text-foreground">
                  Payment Transactions ({transactions.length})
                </span>
                {detailData.loading && (
                  <span className="text-xs text-muted-foreground">Refreshing…</span>
                )}
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span>{transactionsOpen ? "Hide" : "View"}</span>
                {transactionsOpen ? (
                  <ChevronDown className="size-4 shrink-0 text-foreground" />
                ) : (
                  <ChevronRight className="size-4 shrink-0 text-foreground" />
                )}
              </div>
            </button>

            {transactionsOpen && (
              <div className="border-t p-3.5 bg-muted/10">
                {transactions.length === 0 ? (
                  <div className="rounded-lg border border-dashed py-8 text-center text-sm text-muted-foreground space-y-1 bg-card">
                    <ReceiptText className="size-7 mx-auto text-muted-foreground/50 mb-1.5" />
                    <p className="font-medium">No verified payments recorded yet for this group.</p>
                    <p className="text-xs">When payments are completed via Razorpay checkout or payment links, they will be listed here.</p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {transactions.map((tx) => {
                      const txRef = tx.razorpay_payment_id ?? tx.provider_transaction_id ?? tx.id
                      return (
                        <div
                          key={tx.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border bg-card p-3.5 text-sm hover:border-primary/40 transition-colors shadow-2xs"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-semibold text-foreground">
                                {tx.transaction_type.replaceAll("_", " ")}
                              </p>
                              {tx.payment_method && (
                                <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] uppercase font-mono font-semibold text-muted-foreground">
                                  {tx.payment_method}
                                </span>
                              )}
                              {tx.receipt_no && (
                                <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-mono font-semibold text-primary">
                                  {tx.receipt_no}
                                </span>
                              )}
                              <StatusBadge status={tx.status} />
                            </div>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground font-mono">
                              <span>Txn: {txRef}</span>
                              {tx.razorpay_order_id && (
                                <>
                                  <span>•</span>
                                  <span>Order: {tx.razorpay_order_id}</span>
                                </>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard.writeText(txRef)
                                  toast.success("Transaction ID copied!")
                                }}
                                className="text-primary hover:underline font-sans text-[11px] inline-flex items-center gap-0.5 ml-1"
                                title="Copy transaction reference"
                              >
                                <Copy className="size-3" />
                                Copy
                              </button>
                            </div>
                            <p className="text-xs text-muted-foreground">
                              {tx.paid_at ? formatDateTime(tx.paid_at) : formatDateTime(tx.created_at)}
                            </p>
                          </div>

                          <div className="flex items-center sm:flex-col sm:items-end justify-between sm:justify-center gap-1.5 border-t sm:border-t-0 pt-2 sm:pt-0">
                            {tx.amount !== null && (
                              <span className="text-base font-bold text-emerald-600 dark:text-emerald-400">
                                {formatCurrency(tx.amount)}
                              </span>
                            )}
                            {tx.status === "SUCCESS" && tx.payment_id ? (
                              <Button
                                type="button"
                                size="xs"
                                variant="outline"
                                className="h-7 gap-1 text-xs"
                                onClick={() =>
                                  window.open(
                                    tx.receipt_url || getReceiptDownloadUrl(tx.payment_id),
                                    "_blank",
                                    "noopener,noreferrer"
                                  )
                                }
                              >
                                <Download className="size-3" />
                                Receipt PDF
                              </Button>
                            ) : (
                              <span className="text-[10px] text-muted-foreground">Verified Gateway Capture</span>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
