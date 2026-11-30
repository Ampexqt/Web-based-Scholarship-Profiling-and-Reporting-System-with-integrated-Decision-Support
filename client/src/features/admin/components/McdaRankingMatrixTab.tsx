import { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Scale,
  AlertTriangle,
  Sliders,
  Search,
  ExternalLink,
} from "lucide-react"
import { academicStructure } from "@/features/application/data/academicStructure"
import { cn } from "@/lib/utils"
import McdaRankingKpiRow from "./McdaRankingKpiRow"
import McdaRankingTable from "./McdaRankingTable"
import McdaDecisionDialog from "./McdaDecisionDialog"
import type {
  McdaRankingsResponse,
  McdaTrackKey,
  McdaTrackOption,
  RankedApplicant,
} from "../types/decisionSupport"

interface McdaRankingMatrixTabProps {
  data: McdaRankingsResponse | null
  tracks: McdaTrackOption[]
  isLoading: boolean
  selectedTrack: McdaTrackKey
  quota: number
  selectedCollege: string
  onTrackChange: (track: McdaTrackKey) => void
  onQuotaChange: (quota: number) => void
  onCollegeChange: (college: string) => void
  onRefresh: () => void
  onEditWeights: () => void
  onInspectFlags: () => void
}

type StatusFilter = "all" | "recommended" | "waitlisted" | "decided"

export default function McdaRankingMatrixTab({
  data,
  tracks,
  isLoading,
  selectedTrack,
  quota,
  selectedCollege,
  onTrackChange,
  onQuotaChange,
  onCollegeChange,
  onRefresh,
  onEditWeights,
  onInspectFlags,
}: McdaRankingMatrixTabProps) {
  const [quotaInput, setQuotaInput] = useState(String(quota))
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all")
  const [activeApplicant, setActiveApplicant] = useState<RankedApplicant | null>(null)

  useEffect(() => {
    setQuotaInput(String(quota))
  }, [quota])

  const customTrackOption = tracks.find((t) => t.key === "custom")
  const customTag = customTrackOption
    ? `${customTrackOption.weights.gwaWeight} / ${customTrackOption.weights.incomeWeight} / ${customTrackOption.weights.householdWeight} / ${customTrackOption.weights.priorityWeight}`
    : "Admin Defined"

  const trackOptions: ReadonlyArray<{ key: McdaTrackKey; label: string; tag: string }> = [
    { key: "balanced", label: "Balanced Composite", tag: "35 / 30 / 15 / 20" },
    { key: "needs-based", label: "Needs-Based / Equity", tag: "10 / 45 / 15 / 30" },
    { key: "merit", label: "Merit / Academic", tag: "60 / 20 / 10 / 10" },
    { key: "custom", label: "Custom Track", tag: customTag },
  ]

  const handleQuotaSubmit = (val: string) => {
    setQuotaInput(val)
    const parsed = Number.parseInt(val, 10)
    if (Number.isFinite(parsed) && parsed > 0) {
      onQuotaChange(parsed)
    }
  }

  const summary = data?.summary ?? {
    totalEvaluated: 0,
    recommendedCount: 0,
    waitlistedCount: 0,
    flaggedCount: 0,
    averageScore: 0,
  }
  const weights = data?.weights ?? {
    gwaWeight: 35,
    incomeWeight: 30,
    householdWeight: 15,
    priorityWeight: 20,
  }

  const selectedCollegeLabel =
    selectedCollege === "all"
      ? "All Colleges"
      : (() => {
          const found = academicStructure.find((c) => c.abbr === selectedCollege)
          return found ? `${found.abbr} — ${found.name}` : selectedCollege
        })()

  const filteredRankings = useMemo(() => {
    const list = data?.rankings ?? []
    const needle = searchTerm.trim().toLowerCase()
    return list.filter((item) => {
      const matchesSearch =
        !needle ||
        item.fullName.toLowerCase().includes(needle) ||
        item.referenceNumber.toLowerCase().includes(needle) ||
        item.college.toLowerCase().includes(needle)

      if (!matchesSearch) return false
      if (statusFilter === "recommended") return item.recommendation === "Recommended for Award"
      if (statusFilter === "waitlisted") return item.recommendation === "Waitlisted"
      if (statusFilter === "decided") {
        return item.decision !== null || item.status === "Approved" || item.status === "Accepted"
      }
      return true
    })
  }, [data?.rankings, searchTerm, statusFilter])

  const decidedCount = useMemo(
    () =>
      (data?.rankings ?? []).filter(
        (item) => item.decision !== null || item.status === "Approved" || item.status === "Accepted"
      ).length,
    [data?.rankings]
  )

  const hasActiveFilters =
    searchTerm.trim().length > 0 || statusFilter !== "all" || selectedCollege !== "all"

  const clearFilters = () => {
    setSearchTerm("")
    setStatusFilter("all")
    onCollegeChange("all")
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Dashboard-Matched 4-KPI Summary Row */}
      <McdaRankingKpiRow
        totalEvaluated={summary.totalEvaluated}
        recommendedCount={summary.recommendedCount}
        waitlistedCount={summary.waitlistedCount}
        flaggedCount={summary.flaggedCount}
        averageScore={summary.averageScore}
        decidedCount={decidedCount}
        quota={quota}
        onInspectFlags={onInspectFlags}
      />

      {/* Evaluation Track & Quota Controls */}
      <Card className="border-border shadow-none">
        <CardHeader className="pb-4 border-b border-border/60">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="flex flex-col gap-0.5">
              <CardTitle className="text-base font-sans font-semibold flex items-center gap-2 text-foreground">
                <Scale className="size-4 text-primary" />
                Evaluation Track & Quota Allocation
              </CardTitle>
              <CardDescription className="text-xs">
                Simple Additive Weighting (SAW) normalizes merit and socio-economic need on a 0–100 scale.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
                <Badge variant="outline">GWA {weights.gwaWeight}%</Badge>
                <Badge variant="outline">Income {weights.incomeWeight}%</Badge>
                <Badge variant="outline">HH {weights.householdWeight}%</Badge>
                <Badge variant="outline">Priority {weights.priorityWeight}%</Badge>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onEditWeights}
                className="h-7 text-xs"
              >
                <Sliders data-icon="inline-start" />
                Edit Weights
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="pt-5 flex flex-col gap-5">
          {/* 4 Track Selector Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {trackOptions.map((track) => {
              const active = selectedTrack === track.key
              return (
                <button
                  key={track.key}
                  type="button"
                  onClick={() => onTrackChange(track.key)}
                  aria-pressed={active}
                  className={cn(
                    "text-left p-3 rounded-lg border transition-colors flex flex-col gap-1 cursor-pointer",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? "border-primary bg-primary/[0.04] ring-1 ring-primary/15"
                      : "border-border bg-background hover:bg-muted/40 hover:border-primary/40"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-foreground">{track.label}</span>
                    {active && (
                      <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                        Active
                      </Badge>
                    )}
                  </div>
                  <span className="text-[11px] font-mono tabular-nums text-muted-foreground">
                    {track.tag}
                  </span>
                </button>
              )
            })}
          </div>

          {/* Quota & College Filter Row */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="mcda-quota" className="text-xs font-medium text-muted-foreground">
                Intake Quota (Award Slots)
              </Label>
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  id="mcda-quota"
                  type="number"
                  min={1}
                  max={5000}
                  value={quotaInput}
                  onChange={(e) => handleQuotaSubmit(e.target.value)}
                  className="h-9 font-mono tabular-nums w-28"
                />
                {[5, 25, 50].map((preset) => (
                  <Button
                    key={preset}
                    type="button"
                    size="sm"
                    variant={quota === preset ? "default" : "outline"}
                    onClick={() => handleQuotaSubmit(String(preset))}
                    className="h-9 font-mono text-xs"
                  >
                    Top {preset}
                  </Button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="mcda-college-filter" className="text-xs font-medium text-muted-foreground">
                Filter by College
              </Label>
              <Select
                value={selectedCollege}
                onValueChange={(val) => {
                  if (val) onCollegeChange(val)
                }}
              >
                <SelectTrigger id="mcda-college-filter" className="w-full h-9 bg-background">
                  <SelectValue>{selectedCollegeLabel}</SelectValue>
                </SelectTrigger>
                <SelectContent align="start">
                  <SelectGroup>
                    <SelectItem value="all">All Colleges</SelectItem>
                    {academicStructure.map((college) => (
                      <SelectItem key={college.abbr} value={college.abbr}>
                        {college.abbr} — {college.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Main Ranked Applicant Matrix Card */}
      <Card className="border-border shadow-none overflow-hidden">
        <CardHeader className="pb-4 border-b border-border/60 bg-background/50 flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex flex-col gap-0.5">
              <CardTitle className="text-base font-sans font-semibold text-foreground">
                Ranked Applicant Matrix
              </CardTitle>
              <CardDescription className="text-xs">
                Ranks #1–#{quota} are marked Recommended for Award. Committee members retain final authority to confirm or override with justification.
              </CardDescription>
            </div>
            <Badge variant="outline" className="font-mono text-xs w-fit">
              {filteredRankings.length} of {data?.rankings.length ?? 0} shown
            </Badge>
          </div>

          {/* Search + Status Quick Filter Toolbar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 bg-muted/50 p-1 rounded-lg border border-border/60 w-fit">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "recommended", label: `Recommended (${summary.recommendedCount})` },
                  { id: "waitlisted", label: `Waitlisted (${summary.waitlistedCount})` },
                  { id: "decided", label: `Decided (${decidedCount})` },
                ] as const
              ).map((filter) => (
                <button
                  key={filter.id}
                  type="button"
                  onClick={() => setStatusFilter(filter.id)}
                  className={cn(
                    "px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer",
                    statusFilter === filter.id
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {filter.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <Input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search name or Ref #..."
                className="pl-9 h-9 bg-background text-sm"
              />
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <McdaRankingTable
            applicants={filteredRankings}
            isLoading={isLoading}
            quota={quota}
            hasActiveFilters={hasActiveFilters}
            showQuotaCutoff={searchTerm.trim().length === 0 && statusFilter === "all"}
            onClearFilters={clearFilters}
            onSelectApplicant={setActiveApplicant}
          />
        </CardContent>
      </Card>

      {/* Flagged Hold Section */}
      {data && data.flaggedHold.length > 0 && (
        <Card className="border-destructive/30 shadow-none">
          <CardHeader className="pb-3 border-b border-destructive/15">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex flex-col gap-0.5">
                <CardTitle className="text-base font-sans font-semibold flex items-center gap-2 text-destructive">
                  <AlertTriangle className="size-4" />
                  Excluded from Ranking — Flagged Cross-Reference Hold ({data.flaggedHold.length})
                </CardTitle>
                <CardDescription className="text-xs">
                  These applicants matched external masterlists and require manual clearance before receiving a quota slot.
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onInspectFlags}
                className="w-fit text-xs"
              >
                Manage in Step 1
              </Button>
            </div>
          </CardHeader>
          <CardContent className="pt-4 flex flex-col gap-2">
            {data.flaggedHold.map((item) => (
              <div
                key={item.referenceNumber}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-lg border border-border bg-background text-sm"
              >
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-mono text-xs text-muted-foreground">
                    {item.referenceNumber}
                  </span>
                  <span className="font-medium text-foreground">{item.fullName}</span>
                  <Badge
                    variant="destructive"
                    className="bg-destructive/10 text-destructive border-destructive/20 text-[11px]"
                  >
                    {item.flagReasons[0] || "Cross-Match Hold"}
                  </Badge>
                </div>
                <Link
                  to={`/admin/applications/${item.referenceNumber}`}
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                >
                  Inspect Flag
                  <ExternalLink className="size-3" />
                </Link>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Human-in-the-Loop Confirm / Override Dialog */}
      <McdaDecisionDialog
        applicant={activeApplicant}
        selectedTrack={selectedTrack}
        onClose={() => setActiveApplicant(null)}
        onSaved={onRefresh}
      />
    </div>
  )
}
