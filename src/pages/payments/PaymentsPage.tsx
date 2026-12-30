import { useCallback, useMemo, useState } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { toast } from "sonner"
import {
  AlertCircle,
  CreditCard,
  Download,
  FileSpreadsheet,
  Filter,
  Printer,
  ReceiptText,
  RefreshCw,
  Search,
  Settings,
  Users,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { PageHeader } from "@/components/PageHeader"
import { StatusBadge } from "@/components/StatusBadge"
import { memoryCache } from "@/lib/cache"
import { useData } from "@/lib/useData"
import { downloadCSV } from "@/lib/csv"
import { formatCurrency, formatDate, formatDateTime } from "@/lib/format"
import { getErrorMessage } from "@/lib/apiClient"
import { PaymentSettingsTab } from "./PaymentSettingsTab"
import {
  getPaymentDashboardSummary,
  getReceiptDownloadUrl,
  listAdminAnnualPayments,
  listGroupObligations,
} from "@/services/api/payments"

const PAYMENT_TAB_TRIGGER_CLASS =
  "shrink-0 rounded-lg px-3 sm:px-4 text-xs font-semibold text-white/85 hover:text-white data-[state=active]:bg-white data-[state=active]:text-[#2B1E16] data-[state=active]:shadow-sm"
const SEARCH_ICON_CLASS =
  "pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-black/70"
const SEARCH_INPUT_CLASS =
  "border-[#C5A059]/70 bg-white pl-9 text-black shadow-2xs placeholder:text-neutral-500 focus-visible:border-[#3D2B1F] focus-visible:ring-[#C5A059]/30"

declare global {
  interface Window {
    Razorpay?: any
  }
}

export default function PaymentsPage() {
  const summary = useData(useCallback(() => getPaymentDashboardSummary(), []), 0, {
    key: "payments:dashboard-summary",
  })
  const [searchParams, setSearchParams] = useSearchParams()
  const rawTab = searchParams.get("tab")
  const activeTab =
    rawTab === "reports" || rawTab === "receipts" || rawTab === "settings"
      ? rawTab
      : "status"
  const [refreshKey, setRefreshKey] = useState(0)

  const setActiveTab = useCallback(
    (tab: string) => {
      if (tab === "status") {
        setSearchParams({})
      } else {
        setSearchParams({ tab })
      }
    },
    [setSearchParams]
  )

  const handleSettingsUpdated = () => {
    memoryCache.invalidate("payments")
    summary.reload()
    setRefreshKey((k) => k + 1)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payment Module"
        description="Dual-workflow group payment collection, settings configuration, and transaction ledger"
        actions={
          <Button
            variant={activeTab === "settings" ? "default" : "outline"}
            size="sm"
            onClick={() =>
              setActiveTab(activeTab === "settings" ? "status" : "settings")
            }
          >
            <Settings className="size-4" />
            Payment Settings
          </Button>
        }
      />

      {/* Global Dashboard Statistics */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-4">
        <Mini
          label="Expected"
          value={summary.loading ? "…" : formatCurrency(summary.data?.total_expected ?? 0)}
        />
        <Mini
          label="Collected"
          value={summary.loading ? "…" : formatCurrency(summary.data?.total_collected ?? 0)}
          tone="text-emerald-600 dark:text-emerald-400"
        />
        <Mini
          label="Outstanding"
          value={summary.loading ? "…" : formatCurrency(summary.data?.total_outstanding ?? 0)}
          tone="text-rose-600 dark:text-rose-400"
        />
        <Mini
          label="Transactions"
          value={summary.loading ? "…" : String(summary.data?.total_transactions ?? 0)}
        />
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="no-scrollbar flex h-10 w-full max-w-full justify-start overflow-x-auto rounded-xl border border-[#3D2B1F] bg-[#3D2B1F] p-1 shadow-sm sm:inline-flex sm:w-fit">
          <TabsTrigger value="status" className={PAYMENT_TAB_TRIGGER_CLASS}>
            Group-wise Status
          </TabsTrigger>
          <TabsTrigger value="reports" className={PAYMENT_TAB_TRIGGER_CLASS}>
            Payment Reports
          </TabsTrigger>
          <TabsTrigger value="receipts" className={PAYMENT_TAB_TRIGGER_CLASS}>
            Annual Fee Receipts
          </TabsTrigger>
        </TabsList>
        <TabsContent value="status" className="pt-2">
          <GroupStatusTab key={`status-${refreshKey}`} onLedgerUpdated={summary.reload} />
        </TabsContent>
        <TabsContent value="reports" className="pt-2">
          <GroupReportsTab key={`reports-${refreshKey}`} onLedgerUpdated={summary.reload} />
        </TabsContent>
        <TabsContent value="receipts" className="pt-2">
          <AnnualFeeReceiptsTab key={`receipts-${refreshKey}`} />
        </TabsContent>
        <TabsContent value="settings" className="pt-2">
          <PaymentSettingsTab onSettingsUpdated={handleSettingsUpdated} />
        </TabsContent>
      </Tabs>
    </div>
  )
}

function GroupStatusTab({ onLedgerUpdated }: { onLedgerUpdated: () => void }) {
  const navigate = useNavigate()
  const [search, setSearch] = useState("")

  const groupsData = useData(
    useCallback(
      () => listGroupObligations({ pageSize: 100, fetchAll: true }),
      []
    ),
    0,
    { key: "payments:group-obligations" }
  )

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setSearch((s) => s.trim())
  }

  const handleRefresh = () => {
    memoryCache.invalidate("payments")
    memoryCache.invalidate("groups")
    groupsData.reload()
    onLedgerUpdated()
  }

  const allRows = groupsData.data?.obligations
  const searchQuery = search.trim()
  const rows = useMemo(() => {
    const list = allRows ?? []
    if (!searchQuery) return list
    const q = searchQuery.toLowerCase()
    return list.filter((g) => (g.group_name ?? "").toLowerCase().includes(q))
  }, [allRows, searchQuery])

  return (
    <div className="space-y-4">
      {/* Search & Actions Toolbar */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
        <form onSubmit={handleSearchSubmit} className="flex w-full items-center gap-2 sm:max-w-sm sm:flex-1">
          <div className="relative min-w-0 flex-1">
            <Search className={SEARCH_ICON_CLASS} />
            <Input
              type="search"
              placeholder="Search groups by name…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={SEARCH_INPUT_CLASS}
            />
          </div>
          <Button type="submit" variant="secondary" size="sm" className="shrink-0">
            Search
          </Button>
          {searchQuery && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="shrink-0"
              onClick={() => setSearch("")}
            >
              Clear
            </Button>
          )}
        </form>

        <Button
          variant="outline"
          size="sm"
          className="self-start sm:self-auto"
          onClick={handleRefresh}
          disabled={groupsData.loading}
        >
          <RefreshCw className={groupsData.loading ? "animate-spin" : ""} />
          Refresh Groups
        </Button>
      </div>

      {groupsData.error && (
        <div className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <p className="flex-1">{getErrorMessage(groupsData.error, "Could not load group obligations.")}</p>
          <Button variant="ghost" size="sm" onClick={groupsData.reload}>
            Retry
          </Button>
        </div>
      )}

      {groupsData.loading && !groupsData.data ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i} className="animate-pulse">
              <CardHeader className="h-20 bg-muted/30" />
              <CardContent className="h-28 py-3" />
            </Card>
          ))}
        </div>
      ) : rows.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center gap-2 py-12 text-center">
            <div className="flex size-10 items-center justify-center rounded-full bg-muted">
              <ReceiptText className="size-5 text-muted-foreground" />
            </div>
            <p className="font-medium">No groups found</p>
            <p className="max-w-md text-sm text-muted-foreground">
              {searchQuery
                ? `No group matched "${searchQuery}". Try a different name.`
                : "Active groups will appear here once configured."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((group) => {
            const isPaid = group.status === "PAID"
            const isNotApplicable = group.status === "NOT_APPLICABLE"
            const canCollect = !isPaid && !isNotApplicable && group.pending_amount > 0
            const memberCount =
              typeof group.member_count === "number" && !Number.isNaN(group.member_count)
                ? group.member_count
                : typeof (group as any).member_count_snapshot === "number"
                ? (group as any).member_count_snapshot
                : group.expected_amount && group.rate_per_member
                ? Math.round(group.expected_amount / group.rate_per_member)
                : 0

            return (
              <Card key={group.id} className="flex flex-col justify-between overflow-hidden shadow-xs hover:border-primary/40 transition-colors">
                <CardHeader className="p-3.5 pb-2">
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0 flex-1">
                      <CardTitle
                        className="font-semibold text-sm sm:text-base leading-snug line-clamp-2 min-h-[2.5rem] sm:min-h-[2.75rem] break-words"
                        title={group.group_name}
                      >
                        {group.group_name}
                      </CardTitle>
                    </div>
                    <StatusBadge status={group.status} className="shrink-0" />
                  </div>
                </CardHeader>

                <CardContent className="p-3.5 pt-0 space-y-2.5">
                  {/* Total Members & Calculation Formula */}
                  <div className="rounded-md bg-muted/40 p-2 text-xs space-y-1 border">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-muted-foreground font-medium text-[11px]">
                        <Users className="size-3 text-primary" />
                        Total Members:
                      </span>
                      <span className="font-semibold text-foreground text-xs">{memberCount}</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] border-t border-border/50 pt-1">
                      <span className="text-muted-foreground">Calculation:</span>
                      <span className="font-mono text-foreground font-medium">
                        {memberCount} × ₹{group.rate_per_member} = <span className="font-bold text-primary">{formatCurrency(group.expected_amount)}</span>
                      </span>
                    </div>
                  </div>

                  {/* Financial Metrics */}
                  <div className="grid grid-cols-3 gap-1 rounded-md bg-muted/20 p-2 text-center text-xs">
                    <div>
                      <p className="text-[10px] text-muted-foreground">Expected</p>
                      <p className="font-semibold text-xs">{formatCurrency(group.expected_amount)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-muted-foreground">Collected</p>
                      <p className="font-semibold text-xs text-emerald-600 dark:text-emerald-400">
                        {formatCurrency(group.collected_amount)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-muted-foreground">Outstanding</p>
                      <p className="font-semibold text-xs text-rose-600 dark:text-rose-400">
                        {formatCurrency(group.pending_amount)}
                      </p>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                      <span>Collection</span>
                      <span className="font-medium text-foreground">{group.collection_percentage}%</span>
                    </div>
                    <Progress value={group.collection_percentage} className="h-1.5" />
                  </div>
                </CardContent>

                <CardFooter className="p-3 pt-2 border-t bg-muted/10">
                  <Button
                    size="sm"
                    disabled={!canCollect}
                    className="w-full h-8 text-xs bg-[#0f5132] hover:bg-[#0c4027] text-white gap-1.5 disabled:opacity-50"
                    onClick={() => navigate(`/admin/payments/pay/${group.group_id}`)}
                  >
                    <CreditCard className="size-3.5" />
                    {isPaid ? "Paid" : isNotApplicable ? "Not Applicable" : "Pay Now"}
                  </Button>
                </CardFooter>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}

function GroupReportsTab({ onLedgerUpdated }: { onLedgerUpdated: () => void }) {
  const navigate = useNavigate()
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("ALL")

  const groupsData = useData(
    useCallback(
      () => listGroupObligations({ pageSize: 100, fetchAll: true }),
      []
    ),
    0,
    { key: "payments:group-reports-obligations" }
  )

  const allObligations = groupsData.data?.obligations ?? []

  // Filter groups according to status and search query
  const filteredGroups = useMemo(() => {
    let list = allObligations
    if (statusFilter !== "ALL") {
      list = list.filter((g) => g.status === statusFilter)
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      list = list.filter((g) => g.group_name.toLowerCase().includes(q))
    }
    return list
  }, [allObligations, statusFilter, search])

  // Count per status category for pill counters
  const statusCounts = useMemo(() => {
    const counts = { ALL: allObligations.length, PAID: 0, UNPAID: 0, PARTIAL: 0, NOT_APPLICABLE: 0 }
    for (const g of allObligations) {
      if (g.status === "PAID") counts.PAID += 1
      else if (g.status === "UNPAID") counts.UNPAID += 1
      else if (g.status === "PARTIAL") counts.PARTIAL += 1
      else if (g.status === "NOT_APPLICABLE") counts.NOT_APPLICABLE += 1
    }
    return counts
  }, [allObligations])

  // Summary aggregates of filtered records
  const totals = useMemo(() => {
    return filteredGroups.reduce(
      (acc, g) => {
        const count =
          typeof g.member_count === "number" && !Number.isNaN(g.member_count)
            ? g.member_count
            : typeof (g as any).member_count_snapshot === "number"
            ? (g as any).member_count_snapshot
            : g.expected_amount && g.rate_per_member
            ? Math.round(g.expected_amount / g.rate_per_member)
            : 0

        acc.groupsCount += 1
        acc.membersCount += count
        acc.expected += Number(g.expected_amount) || 0
        acc.collected += Number(g.collected_amount) || 0
        acc.outstanding += Number(g.pending_amount) || 0
        return acc
      },
      { groupsCount: 0, membersCount: 0, expected: 0, collected: 0, outstanding: 0 }
    )
  }, [filteredGroups])

  // Excel / CSV Export (Exports ONLY filtered data!)
  const handleDownloadExcel = () => {
    if (filteredGroups.length === 0) {
      toast.warning("No records found to export with the selected filter.")
      return
    }

    const dateStr = new Date().toISOString().slice(0, 10)
    const filename = `Group_Payment_Report_${statusFilter}_${dateStr}.csv`
    const headers = [
      "S.No.",
      "Group Name",
      "Status",
      "Total Members",
      "Rate Per Member (Rs)",
      "Expected Amount (Rs)",
      "Collected Amount (Rs)",
      "Outstanding Amount (Rs)",
      "Collection %",
      "Billing Period",
    ]

    const rows = filteredGroups.map((g, index) => {
      const count =
        typeof g.member_count === "number" && !Number.isNaN(g.member_count)
          ? g.member_count
          : typeof (g as any).member_count_snapshot === "number"
          ? (g as any).member_count_snapshot
          : g.expected_amount && g.rate_per_member
          ? Math.round(g.expected_amount / g.rate_per_member)
          : 0

      return [
        index + 1,
        g.group_name,
        g.status,
        count,
        g.rate_per_member,
        g.expected_amount,
        g.collected_amount,
        g.pending_amount,
        `${g.collection_percentage}%`,
        g.billing_period,
      ]
    })

    // Append Totals row to the excel file
    rows.push([
      "TOTAL",
      `Total Groups: ${totals.groupsCount}`,
      "",
      totals.membersCount,
      "",
      totals.expected,
      totals.collected,
      totals.outstanding,
      totals.expected > 0 ? `${Math.round((totals.collected / totals.expected) * 100)}%` : "0%",
      "",
    ])

    downloadCSV(filename, headers, rows)
    toast.success(`Exported ${filteredGroups.length} filtered records to Excel!`)
  }

  // Print Report (Prints ONLY filtered data!)
  const handlePrint = () => {
    if (filteredGroups.length === 0) {
      toast.warning("No records to print with current filter.")
      return
    }

    const printWindow = window.open("", "_blank", "width=1000,height=800")
    if (!printWindow) {
      toast.error("Please allow popups in your browser to print the report.")
      return
    }

    const printDate = formatDateTime(new Date().toISOString())

    const rowsHtml = filteredGroups
      .map((g, idx) => {
        const count =
          typeof g.member_count === "number" && !Number.isNaN(g.member_count)
            ? g.member_count
            : typeof (g as any).member_count_snapshot === "number"
            ? (g as any).member_count_snapshot
            : g.expected_amount && g.rate_per_member
            ? Math.round(g.expected_amount / g.rate_per_member)
            : 0

        const statusColor =
          g.status === "PAID"
            ? "#0f5132"
            : g.status === "UNPAID"
            ? "#842029"
            : g.status === "PARTIAL"
            ? "#664d03"
            : "#495057"

        return `
          <tr>
            <td style="text-align: center;">${idx + 1}</td>
            <td style="font-weight: 600;">${g.group_name}</td>
            <td style="text-align: center;"><span style="color: ${statusColor}; font-weight: 700; font-size: 11px;">${g.status}</span></td>
            <td style="text-align: center;">${count}</td>
            <td style="text-align: right;">₹${Number(g.rate_per_member).toLocaleString("en-IN")}</td>
            <td style="text-align: right;">₹${Number(g.expected_amount).toLocaleString("en-IN")}</td>
            <td style="text-align: right; color: #0f5132; font-weight: 600;">₹${Number(g.collected_amount).toLocaleString("en-IN")}</td>
            <td style="text-align: right; color: #842029; font-weight: 600;">₹${Number(g.pending_amount).toLocaleString("en-IN")}</td>
            <td style="text-align: center; font-weight: 600;">${g.collection_percentage}%</td>
          </tr>
        `
      })
      .join("")

    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>JSSG Federation – Group Payment Report</title>
          <style>
            @page { size: A4 landscape; margin: 10mm; }
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; font-size: 11px; color: #111; margin: 0; padding: 12px; }
            .header { border-bottom: 2px solid #0f5132; padding-bottom: 8px; margin-bottom: 12px; display: flex; justify-content: space-between; align-items: flex-start; }
            .title { font-size: 18px; font-weight: bold; color: #0f5132; margin: 0; }
            .subtitle { font-size: 12px; color: #555; margin-top: 4px; }
            .meta { text-align: right; font-size: 11px; color: #444; }
            .summary-boxes { display: flex; gap: 8px; margin-bottom: 12px; }
            .box { border: 1px solid #ccc; border-radius: 6px; padding: 6px 10px; flex: 1; text-align: center; background: #fafafa; }
            .box-label { font-size: 10px; color: #666; text-transform: uppercase; }
            .box-val { font-size: 14px; font-weight: bold; margin-top: 2px; }
            table { width: 100%; border-collapse: collapse; margin-top: 5px; font-size: 11px; }
            th { background-color: #f1f5f2; color: #1e4620; text-align: left; padding: 6px 8px; border: 1px solid #ccc; font-weight: 700; font-size: 11px; }
            td { padding: 5px 8px; border: 1px solid #ddd; }
            tr:nth-child(even) { background-color: #fafafa; }
            .footer-row td { background-color: #e9ecef; font-weight: bold; border-top: 2px solid #0f5132; }
            @media print {
              body { padding: 0; }
            }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <h1 class="title">JSSG Federation – Group Payment Report</h1>
              <div class="subtitle">
                Filter Status: <strong>${statusFilter}</strong>
                ${search ? ` | Search: "${search}"` : ""}
                | FY: 2026-2027
              </div>
            </div>
            <div class="meta">
              <div>Printed On: ${printDate}</div>
              <div>Filtered Groups: <strong>${totals.groupsCount}</strong></div>
            </div>
          </div>

          <div class="summary-boxes">
            <div class="box">
              <div class="box-label">Filtered Groups</div>
              <div class="box-val">${totals.groupsCount}</div>
            </div>
            <div class="box">
              <div class="box-label">Total Members</div>
              <div class="box-val">${totals.membersCount}</div>
            </div>
            <div class="box">
              <div class="box-label">Expected Total</div>
              <div class="box-val">₹${totals.expected.toLocaleString("en-IN")}</div>
            </div>
            <div class="box">
              <div class="box-label" style="color: #0f5132;">Collected Total</div>
              <div class="box-val" style="color: #0f5132;">₹${totals.collected.toLocaleString("en-IN")}</div>
            </div>
            <div class="box">
              <div class="box-label" style="color: #842029;">Outstanding Total</div>
              <div class="box-val" style="color: #842029;">₹${totals.outstanding.toLocaleString("en-IN")}</div>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th style="width: 35px; text-align: center;">#</th>
                <th>Group Name</th>
                <th style="width: 80px; text-align: center;">Status</th>
                <th style="width: 65px; text-align: center;">Members</th>
                <th style="width: 80px; text-align: right;">Rate / Mbr</th>
                <th style="width: 95px; text-align: right;">Expected</th>
                <th style="width: 95px; text-align: right;">Collected</th>
                <th style="width: 95px; text-align: right;">Outstanding</th>
                <th style="width: 65px; text-align: center;">Collection %</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
              <tr class="footer-row">
                <td colspan="3" style="text-align: right; font-weight: bold;">TOTAL (${totals.groupsCount} Groups):</td>
                <td style="text-align: center;">${totals.membersCount}</td>
                <td></td>
                <td style="text-align: right;">₹${totals.expected.toLocaleString("en-IN")}</td>
                <td style="text-align: right; color: #0f5132;">₹${totals.collected.toLocaleString("en-IN")}</td>
                <td style="text-align: right; color: #842029;">₹${totals.outstanding.toLocaleString("en-IN")}</td>
                <td style="text-align: center;">${totals.expected > 0 ? Math.round((totals.collected / totals.expected) * 100) : 0}%</td>
              </tr>
            </tbody>
          </table>

          <script>
            window.onload = function() {
              setTimeout(function() {
                window.print();
              }, 300);
            }
          </script>
        </body>
      </html>
    `

    printWindow.document.write(html)
    printWindow.document.close()
  }

  return (
    <div className="space-y-4">
      {/* Filters & Action Bar */}
      <Card>
        <CardContent className="p-4 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* Status Filter Buttons */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-semibold text-muted-foreground mr-1 flex items-center gap-1">
                <Filter className="size-3.5" />
                Status:
              </span>
              {[
                { id: "ALL", label: "All Groups", count: statusCounts.ALL },
                { id: "PAID", label: "Paid", count: statusCounts.PAID },
                { id: "UNPAID", label: "Unpaid", count: statusCounts.UNPAID },
                { id: "PARTIAL", label: "Partial", count: statusCounts.PARTIAL },
                { id: "NOT_APPLICABLE", label: "N/A", count: statusCounts.NOT_APPLICABLE },
              ].map((tab) => {
                const isActive = statusFilter === tab.id
                return (
                  <Button
                    key={tab.id}
                    variant={isActive ? "default" : "outline"}
                    size="xs"
                    onClick={() => setStatusFilter(tab.id)}
                    className={`h-7 gap-1 text-xs ${
                      isActive
                        ? "bg-[#0f5132] hover:bg-[#0c4027] text-white"
                        : "bg-white text-black"
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                        isActive
                          ? "bg-white/20 text-white"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {tab.count}
                    </span>
                  </Button>
                )
              })}
            </div>

            {/* Export and Print Action Buttons */}
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handlePrint}
                className="gap-1.5 h-8 text-xs"
              >
                <Printer className="size-3.5" />
                Print Report
              </Button>
              <Button
                size="sm"
                onClick={handleDownloadExcel}
                className="gap-1.5 h-8 text-xs bg-[#0f5132] hover:bg-[#0c4027] text-white"
              >
                <FileSpreadsheet className="size-3.5" />
                Download Excel (CSV)
              </Button>
              <Button
                variant="outline"
                size="icon-sm"
                onClick={() => {
                  memoryCache.invalidate("payments")
                  memoryCache.invalidate("groups")
                  groupsData.reload()
                  onLedgerUpdated()
                }}
                disabled={groupsData.loading}
                title="Refresh report data"
                className="h-8 w-8"
              >
                <RefreshCw className={`size-3.5 ${groupsData.loading ? "animate-spin" : ""}`} />
              </Button>
            </div>
          </div>

          {/* Search bar & Live Filter indicator */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t text-xs">
            <div className="relative max-w-sm flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-black/70" />
              <Input
                type="search"
                placeholder="Search filtered groups by name…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-8 border-[#C5A059]/70 bg-white pl-8 text-xs text-black shadow-2xs placeholder:text-neutral-500 focus-visible:border-[#3D2B1F] focus-visible:ring-[#C5A059]/30"
              />
            </div>
            <div className="text-muted-foreground">
              Showing <strong>{filteredGroups.length}</strong> of <strong>{allObligations.length}</strong> groups
              {statusFilter !== "ALL" && (
                <span className="ml-1 text-primary font-medium">({statusFilter} only)</span>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Filtered Financial Metrics Summary */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <MiniCard label="Filtered Groups" value={String(totals.groupsCount)} />
        <MiniCard label="Total Members" value={totals.membersCount.toLocaleString("en-IN")} />
        <MiniCard label="Expected" value={formatCurrency(totals.expected)} />
        <MiniCard
          label="Collected"
          value={formatCurrency(totals.collected)}
          tone="text-emerald-600 dark:text-emerald-400"
        />
        <MiniCard
          label="Outstanding"
          value={formatCurrency(totals.outstanding)}
          tone="text-rose-600 dark:text-rose-400"
        />
      </div>

      {/* Report Table Card */}
      <Card className="overflow-hidden">
        <CardHeader className="bg-muted/30 p-3.5 pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-sm font-semibold">Group Payment Summary Report</CardTitle>
              <CardDescription className="text-xs">
                Active Billing Period 2026-2027 • {filteredGroups.length} records in this view
              </CardDescription>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Tip: Exporting or printing will reflect this exact filtered view.
            </p>
          </div>
        </CardHeader>

        {groupsData.loading && !groupsData.data ? (
          <div className="p-8 text-center text-sm text-muted-foreground flex items-center justify-center gap-2">
            <RefreshCw className="size-4 animate-spin" />
            Loading group payment report…
          </div>
        ) : filteredGroups.length === 0 ? (
          <div className="p-12 text-center text-sm text-muted-foreground space-y-1">
            <ReceiptText className="size-8 mx-auto text-muted-foreground/50 mb-2" />
            <p className="font-semibold text-foreground">No groups match the filter</p>
            <p className="text-xs">Try selecting a different status filter or clearing your search query.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-muted/40">
                <TableRow className="text-xs">
                  <TableHead className="w-12 text-center font-bold">#</TableHead>
                  <TableHead className="font-bold">Group Name</TableHead>
                  <TableHead className="w-28 text-center font-bold">Status</TableHead>
                  <TableHead className="w-24 text-center font-bold">Members</TableHead>
                  <TableHead className="w-28 text-right font-bold">Rate/Mbr</TableHead>
                  <TableHead className="w-32 text-right font-bold">Expected</TableHead>
                  <TableHead className="w-32 text-right font-bold">Collected</TableHead>
                  <TableHead className="w-32 text-right font-bold">Outstanding</TableHead>
                  <TableHead className="w-32 text-center font-bold">Progress</TableHead>
                  <TableHead className="w-24 text-right font-bold">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredGroups.map((g, idx) => {
                  const count =
                    typeof g.member_count === "number" && !Number.isNaN(g.member_count)
                      ? g.member_count
                      : typeof (g as any).member_count_snapshot === "number"
                      ? (g as any).member_count_snapshot
                      : g.expected_amount && g.rate_per_member
                      ? Math.round(g.expected_amount / g.rate_per_member)
                      : 0

                  return (
                    <TableRow key={g.id || g.group_id} className="text-xs hover:bg-muted/40 transition-colors">
                      <TableCell className="text-center font-mono text-muted-foreground text-[11px]">
                        {idx + 1}
                      </TableCell>
                      <TableCell className="font-medium text-foreground">
                        <div className="leading-tight">
                          <p className="font-semibold text-xs sm:text-sm line-clamp-2 max-w-xs break-words" title={g.group_name}>{g.group_name}</p>
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        <StatusBadge status={g.status} />
                      </TableCell>
                      <TableCell className="text-center font-mono font-medium">
                        {count}
                      </TableCell>
                      <TableCell className="text-right font-mono text-muted-foreground">
                        ₹{g.rate_per_member}
                      </TableCell>
                      <TableCell className="text-right font-mono font-medium">
                        {formatCurrency(g.expected_amount)}
                      </TableCell>
                      <TableCell className="text-right font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                        {formatCurrency(g.collected_amount)}
                      </TableCell>
                      <TableCell className="text-right font-mono font-semibold text-rose-600 dark:text-rose-400">
                        {formatCurrency(g.pending_amount)}
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="w-24 mx-auto space-y-1">
                          <div className="text-[10px] font-medium text-right text-muted-foreground">
                            {g.collection_percentage}%
                          </div>
                          <Progress value={g.collection_percentage} className="h-1.5" />
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="xs"
                          variant="ghost"
                          className="h-7 text-xs text-primary hover:text-primary/80"
                          onClick={() => navigate(`/admin/payments/pay/${g.group_id}`)}
                        >
                          View &rarr;
                        </Button>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
              <TableFooter className="bg-muted/60 font-semibold text-xs">
                <TableRow>
                  <TableCell colSpan={3} className="text-right font-bold uppercase tracking-wider text-muted-foreground">
                    Total ({totals.groupsCount} Groups):
                  </TableCell>
                  <TableCell className="text-center font-mono font-bold text-foreground">
                    {totals.membersCount}
                  </TableCell>
                  <TableCell />
                  <TableCell className="text-right font-mono font-bold text-foreground">
                    {formatCurrency(totals.expected)}
                  </TableCell>
                  <TableCell className="text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                    {formatCurrency(totals.collected)}
                  </TableCell>
                  <TableCell className="text-right font-mono font-bold text-rose-600 dark:text-rose-400">
                    {formatCurrency(totals.outstanding)}
                  </TableCell>
                  <TableCell className="text-center font-mono font-bold">
                    {totals.expected > 0 ? `${Math.round((totals.collected / totals.expected) * 100)}%` : "0%"}
                  </TableCell>
                  <TableCell />
                </TableRow>
              </TableFooter>
            </Table>
          </div>
        )}
      </Card>
    </div>
  )
}

function MiniCard({ label, value, tone = "text-foreground" }: { label: string; value: string; tone?: string }) {
  return (
    <Card size="sm" className="p-3">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className={`font-heading text-lg font-bold mt-0.5 ${tone}`}>{value}</p>
    </Card>
  )
}

function AnnualFeeReceiptsTab() {
  const [search, setSearch] = useState("")
  const [appliedSearch, setAppliedSearch] = useState("")
  const [page, setPage] = useState(1)

  const receiptsData = useData(
    useCallback(
      () =>
        listAdminAnnualPayments({
          page,
          pageSize: 20,
          search: appliedSearch || undefined,
          skipCache: true,
        }),
      [page, appliedSearch]
    ),
    [page, appliedSearch],
    { key: "payments:admin-annual-receipts" }
  )

  const items = receiptsData.data?.items ?? []
  const pagination = receiptsData.data?.pagination ?? null

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setPage(1)
    setAppliedSearch(search.trim())
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <form onSubmit={handleSearchSubmit} className="flex max-w-md flex-1 items-center gap-2">
          <div className="relative flex-1">
            <Search className={SEARCH_ICON_CLASS} />
            <Input
              type="search"
              placeholder="Search by group name, receipt no, or txn ID…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={SEARCH_INPUT_CLASS}
            />
          </div>
          <Button type="submit" variant="secondary" size="sm">
            Search
          </Button>
          {(search || appliedSearch) && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearch("")
                setAppliedSearch("")
                setPage(1)
              }}
            >
              Clear
            </Button>
          )}
        </form>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              downloadCSV(
                `JSSG_Annual_Fee_Receipts_${new Date().toISOString().slice(0, 10)}.csv`,
                ["Receipt No", "Group Name", "FY", "Members", "Rate", "Amount", "Paid By", "Mode", "Transaction ID", "Paid At"],
                items.map((r) => [
                  r.receipt_no ?? "",
                  r.group_name ?? "",
                  r.financial_year,
                  r.member_count ?? "",
                  r.rate_per_member ?? "",
                  r.amount,
                  r.paid_by_name ?? "",
                  r.payment_method ?? "",
                  r.transaction_id ?? r.order_id,
                  formatDateTime(r.paid_at ?? r.created_at),
                ])
              )
            }
            disabled={items.length === 0}
          >
            <FileSpreadsheet className="size-4" />
            Export CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => receiptsData.reload()}
            disabled={receiptsData.loading}
          >
            <RefreshCw className={receiptsData.loading ? "animate-spin" : ""} />
            Refresh
          </Button>
        </div>
      </div>

      {receiptsData.error && (
        <div className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <p className="flex-1">{getErrorMessage(receiptsData.error, "Could not load annual fee receipts.")}</p>
          <Button variant="ghost" size="sm" onClick={receiptsData.reload}>
            Retry
          </Button>
        </div>
      )}

      <Card className="overflow-hidden">
        <CardHeader className="bg-muted/30 p-3.5 pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-sm font-semibold">Annual Group Fee Transactions &amp; Receipts</CardTitle>
              <CardDescription className="text-xs">
                All groups&apos; annual federation fee receipts ({pagination?.total ?? items.length} total)
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        {receiptsData.loading && items.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground flex items-center justify-center gap-2">
            <RefreshCw className="size-4 animate-spin" />
            Loading annual fee receipts…
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center text-sm text-muted-foreground space-y-1">
            <ReceiptText className="size-8 mx-auto text-muted-foreground/50 mb-2" />
            <p className="font-semibold text-foreground">No annual fee receipts found</p>
            <p className="text-xs">Completed annual fee payments across all groups will appear here.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-muted/40">
                <TableRow className="text-xs">
                  <TableHead className="font-bold">Receipt No</TableHead>
                  <TableHead className="font-bold">Group Name</TableHead>
                  <TableHead className="font-bold">FY</TableHead>
                  <TableHead className="text-center font-bold">Breakdown</TableHead>
                  <TableHead className="text-right font-bold">Amount</TableHead>
                  <TableHead className="font-bold">Paid By &amp; Mode</TableHead>
                  <TableHead className="font-bold">Date</TableHead>
                  <TableHead className="text-right font-bold">Receipt</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => {
                  const downloadHref = item.receipt_url || getReceiptDownloadUrl(item.id)
                  return (
                    <TableRow key={item.id} className="text-xs hover:bg-muted/40 transition-colors">
                      <TableCell className="font-mono font-semibold text-primary">
                        {item.receipt_no || item.order_id}
                      </TableCell>
                      <TableCell className="font-medium text-foreground">
                        {item.group_name || "Social Group"}
                      </TableCell>
                      <TableCell className="font-mono text-muted-foreground">
                        {item.financial_year}
                      </TableCell>
                      <TableCell className="text-center font-mono text-muted-foreground">
                        {item.member_count && item.rate_per_member
                          ? `${item.member_count} × ₹${item.rate_per_member}`
                          : "—"}
                      </TableCell>
                      <TableCell className="text-right font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                        {formatCurrency(Number(item.amount || 0))}
                      </TableCell>
                      <TableCell>
                        <div className="font-medium text-foreground">{item.paid_by_name || "Group Admin"}</div>
                        <div className="text-[11px] uppercase text-muted-foreground">{item.payment_method || "ONLINE"}</div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {item.paid_at ? formatDate(item.paid_at) : "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="xs"
                          variant="outline"
                          className="h-7 gap-1 text-xs"
                          onClick={() => window.open(downloadHref, "_blank", "noopener,noreferrer")}
                        >
                          <Download className="size-3.5" />
                          PDF
                        </Button>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>

      {pagination && pagination.total_pages > 1 && (
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>
            Page {pagination.page} of {pagination.total_pages}
          </span>
          <div className="flex items-center gap-2">
            <Button
              size="xs"
              variant="outline"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button
              size="xs"
              variant="outline"
              disabled={page >= pagination.total_pages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

function Mini({ label, value, tone = "text-foreground" }: { label: string; value: string; tone?: string }) {
  return (
    <Card size="sm">
      <CardContent className="flex items-center gap-2.5 p-3 sm:gap-3 sm:p-4">
        <div className="flex size-8 sm:size-9 shrink-0 items-center justify-center rounded-lg bg-muted">
          <CreditCard className="size-4 text-muted-foreground" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-[11px] sm:text-xs text-muted-foreground">{label}</p>
          <p className={`font-heading truncate text-base sm:text-xl font-semibold ${tone}`}>{value}</p>
        </div>
      </CardContent>
    </Card>
  )
}
