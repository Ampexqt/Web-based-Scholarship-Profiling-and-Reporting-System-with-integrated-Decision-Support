import { useEffect, useState } from "react"
import { toast } from "sonner"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import {
  Sliders,
  RotateCcw,
  Save,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Lock,
} from "lucide-react"
import { apiClient } from "@/lib/axios"
import { cn } from "@/lib/utils"
import type { McdaTrackKey, McdaTrackOption, McdaWeights } from "../types/decisionSupport"

interface McdaWeightConfigTabProps {
  tracks: McdaTrackOption[]
  activeWeights: McdaWeights
  isAdmin: boolean
  onSaved: () => void
  onApplyPresetAndRank: (trackKey: McdaTrackKey) => void
  onGoToRankings: () => void
}

const CRITERIA_META = [
  {
    key: "gwaWeight" as const,
    shortLabel: "GWA",
    label: "Academic Merit (Previous GWA)",
    type: "Benefit · Inverted 1.00–5.00",
    description: "Rewards stronger academic standing on the Philippine grading scale.",
    barClass: "bg-primary",
  },
  {
    key: "incomeWeight" as const,
    shortLabel: "Income",
    label: "Monthly Household Income",
    type: "Cost · Lower = Higher Priority",
    description: "Directs financial assistance toward lower-income applicant households.",
    barClass: "bg-foreground",
  },
  {
    key: "householdWeight" as const,
    shortLabel: "Household",
    label: "Household Dependency Size",
    type: "Benefit · Higher = Higher Priority",
    description: "Accounts for the total number of dependents sharing household resources.",
    barClass: "bg-muted-foreground/70",
  },
  {
    key: "priorityWeight" as const,
    shortLabel: "Priority",
    label: "Priority Sector / Special Circumstances",
    type: "Benefit · Affirmative Action",
    description: "Weights Indigent/4Ps, PWD, Solo Parent, Indigenous Peoples, and Athletics/Arts.",
    barClass: "bg-accent",
  },
] as const

const PRESETS: ReadonlyArray<{
  key: McdaTrackKey
  label: string
  summary: string
  weights: McdaWeights
}> = [
  {
    key: "balanced",
    label: "Balanced Composite",
    summary: "Blends academic merit and financial need for general university grants.",
    weights: { gwaWeight: 35, incomeWeight: 30, householdWeight: 15, priorityWeight: 20 },
  },
  {
    key: "needs-based",
    label: "Needs-Based / Equity",
    summary: "Prioritizes low-income households and vulnerable priority sectors.",
    weights: { gwaWeight: 10, incomeWeight: 45, householdWeight: 15, priorityWeight: 30 },
  },
  {
    key: "merit",
    label: "Merit / Academic",
    summary: "Prioritizes top academic performers with strong GWA standing.",
    weights: { gwaWeight: 60, incomeWeight: 20, householdWeight: 10, priorityWeight: 10 },
  },
]

function weightsMatch(a: McdaWeights, b: McdaWeights) {
  return (
    a.gwaWeight === b.gwaWeight &&
    a.incomeWeight === b.incomeWeight &&
    a.householdWeight === b.householdWeight &&
    a.priorityWeight === b.priorityWeight
  )
}

export default function McdaWeightConfigTab({
  tracks,
  activeWeights,
  isAdmin,
  onSaved,
  onApplyPresetAndRank,
  onGoToRankings,
}: McdaWeightConfigTabProps) {
  const [weights, setWeights] = useState<McdaWeights>(activeWeights)
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    const customTrack = tracks.find((t) => t.key === "custom")
    if (customTrack) {
      setWeights(customTrack.weights)
    } else {
      setWeights(activeWeights)
    }
  }, [tracks, activeWeights])

  const totalWeight =
    weights.gwaWeight +
    weights.incomeWeight +
    weights.householdWeight +
    weights.priorityWeight
  const isValidTotal = Math.abs(totalWeight - 100) <= 0.01
  const remainingDelta = 100 - totalWeight

  const updateCriterion = (key: keyof McdaWeights, rawVal: string) => {
    const parsed = Number.parseFloat(rawVal)
    const clamped = Number.isFinite(parsed) ? Math.max(0, Math.min(100, parsed)) : 0
    setWeights((prev) => ({ ...prev, [key]: clamped }))
  }

  const handleSave = async () => {
    if (!isAdmin) {
      toast.error("Admin privileges are required to save custom institutional weights.")
      return
    }
    if (!isValidTotal) {
      toast.error(`Criteria weights must sum to 100%. Current total: ${totalWeight.toFixed(0)}%.`)
      return
    }

    setIsSaving(true)
    try {
      await apiClient.post("/decision-support/weights", {
        trackKey: "custom",
        label: "Custom Institutional Track",
        ...weights,
        setAsActive: true,
      })
      toast.success("Custom MCDA weights saved — switching to Ranked Applicant Matrix.")
      onSaved()
    } catch (error) {
      console.error("Failed to save weights:", error)
      toast.error("Failed to update MCDA weights. Admin privileges are required.")
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left: AHP Reference Presets */}
      <Card className="xl:col-span-4 border-border shadow-none">
        <CardHeader className="pb-4 border-b border-border/60">
          <CardTitle className="text-base font-sans font-semibold text-foreground">
            AHP Reference Presets
          </CardTitle>
          <CardDescription className="text-xs leading-relaxed">
            Pick an Analytic Hierarchy Process baseline to load into the editor or apply directly in the ranking matrix.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-4 flex flex-col gap-3">
          {PRESETS.map((preset) => {
            const isMatchingEditor = weightsMatch(weights, preset.weights)
            return (
              <div
                key={preset.key}
                className={cn(
                  "rounded-xl border p-3.5 transition-colors flex flex-col gap-2.5",
                  isMatchingEditor
                    ? "border-primary bg-primary/[0.03]"
                    : "border-border bg-background hover:border-primary/40"
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-sm font-semibold text-foreground">{preset.label}</span>
                    <span className="text-xs text-muted-foreground leading-snug">
                      {preset.summary}
                    </span>
                  </div>
                  {isMatchingEditor && (
                    <Badge variant="secondary" className="text-[10px] shrink-0">
                      Loaded
                    </Badge>
                  )}
                </div>

                {/* Mini 4-segment bar */}
                <div className="w-full h-1.5 rounded-full bg-muted overflow-hidden flex">
                  <div className="bg-primary h-full" style={{ width: `${preset.weights.gwaWeight}%` }} />
                  <div className="bg-foreground h-full" style={{ width: `${preset.weights.incomeWeight}%` }} />
                  <div className="bg-muted-foreground/70 h-full" style={{ width: `${preset.weights.householdWeight}%` }} />
                  <div className="bg-accent h-full" style={{ width: `${preset.weights.priorityWeight}%` }} />
                </div>

                <div className="grid grid-cols-2 gap-1 text-[11px] font-mono tabular-nums text-muted-foreground">
                  <span>GWA: {preset.weights.gwaWeight}%</span>
                  <span>Income: {preset.weights.incomeWeight}%</span>
                  <span>Household: {preset.weights.householdWeight}%</span>
                  <span>Priority: {preset.weights.priorityWeight}%</span>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  {isAdmin && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="flex-1 h-8 text-xs"
                      onClick={() => setWeights(preset.weights)}
                    >
                      Load to Edit
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant={isAdmin ? "secondary" : "default"}
                    className="flex-1 h-8 text-xs"
                    onClick={() => onApplyPresetAndRank(preset.key)}
                  >
                    Rank Now
                    <ArrowRight data-icon="inline-end" />
                  </Button>
                </div>
              </div>
            )
          })}
        </CardContent>
      </Card>

      {/* Right: Interactive Weight Editor */}
      <Card className="xl:col-span-8 border-border shadow-none">
        <CardHeader className="pb-4 border-b border-border/60">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex flex-col gap-0.5">
              <CardTitle className="text-base font-sans font-semibold flex items-center gap-2 text-foreground">
                <Sliders className="size-4 text-primary" />
                Custom Criteria Weight Configuration
              </CardTitle>
              <CardDescription className="text-xs">
                Adjust the relative importance of each criterion. All four weights must total exactly 100%.
              </CardDescription>
            </div>

            <Badge
              variant={isValidTotal ? "secondary" : "destructive"}
              className={cn(
                "font-mono text-xs px-3 py-1 flex items-center gap-1.5 w-fit tabular-nums",
                isValidTotal && "bg-primary/10 text-primary border-primary/20",
                !isValidTotal && "bg-destructive/10 text-destructive border-destructive/20"
              )}
            >
              {isValidTotal ? (
                <CheckCircle2 className="size-3.5" />
              ) : (
                <AlertCircle className="size-3.5" />
              )}
              Total: {totalWeight.toFixed(0)}%
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="pt-5 flex flex-col gap-5">
          {!isAdmin && (
            <div className="rounded-lg border border-border bg-muted/40 px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs text-muted-foreground">
                <Lock className="size-4 text-primary shrink-0" />
                <span>
                  <strong className="text-foreground">View-only mode:</strong> Only Admin accounts can modify and save the Custom Institutional Track. You can still select any standard AHP preset on the left.
                </span>
              </div>
            </div>
          )}

          {/* Live Proportional Allocation Visualizer */}
          <div className="rounded-xl border border-border bg-muted/20 p-4 flex flex-col gap-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-foreground">Live Weight Mix</span>
              <span className="font-mono tabular-nums text-muted-foreground">
                {isValidTotal
                  ? "Balanced at 100%"
                  : remainingDelta > 0
                    ? `${remainingDelta.toFixed(0)}% unallocated`
                    : `${Math.abs(remainingDelta).toFixed(0)}% over 100%`}
              </span>
            </div>

            <div className="w-full h-3 rounded-full bg-muted overflow-hidden flex border border-border/50 p-0.5 gap-0.5">
              {CRITERIA_META.map((criterion) => {
                const value = weights[criterion.key]
                const widthPct = totalWeight > 0 ? (value / Math.max(100, totalWeight)) * 100 : 0
                if (value <= 0) return null
                return (
                  <div
                    key={criterion.key}
                    className={cn("h-full first:rounded-l-full last:rounded-r-full transition-all duration-200", criterion.barClass)}
                    style={{ width: `${widthPct}%` }}
                    title={`${criterion.label}: ${value}%`}
                  />
                )
              })}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono tabular-nums text-muted-foreground">
              {CRITERIA_META.map((criterion) => (
                <span key={criterion.key} className="inline-flex items-center gap-1.5">
                  <span className={cn("size-2 rounded-full shrink-0", criterion.barClass)} />
                  <span>{criterion.shortLabel}:</span>
                  <strong className="text-foreground">{weights[criterion.key]}%</strong>
                </span>
              ))}
            </div>
          </div>

          {/* 4 Criteria Controls */}
          <div className="flex flex-col gap-4">
            {CRITERIA_META.map((criterion) => (
              <div
                key={criterion.key}
                className="rounded-lg border border-border/70 bg-background p-3.5 flex flex-col gap-2.5"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex flex-col gap-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={cn("size-2 rounded-full shrink-0", criterion.barClass)} />
                      <Label
                        htmlFor={`weight-${criterion.key}`}
                        className="text-sm font-semibold text-foreground"
                      >
                        {criterion.label}
                      </Label>
                      <Badge variant="outline" className="text-[10px] font-normal text-muted-foreground">
                        {criterion.type}
                      </Badge>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {criterion.description}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Input
                      id={`weight-${criterion.key}`}
                      type="number"
                      min={0}
                      max={100}
                      step={5}
                      disabled={!isAdmin}
                      value={weights[criterion.key]}
                      onChange={(e) => updateCriterion(criterion.key, e.target.value)}
                      className="w-20 h-9 text-right font-mono font-semibold tabular-nums"
                    />
                    <span className="text-xs font-mono text-muted-foreground">%</span>
                  </div>
                </div>

                <input
                  type="range"
                  aria-label={`${criterion.label} slider`}
                  min={0}
                  max={100}
                  step={5}
                  disabled={!isAdmin}
                  value={weights[criterion.key]}
                  onChange={(e) => updateCriterion(criterion.key, e.target.value)}
                  className="w-full accent-[var(--color-primary)] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                />
              </div>
            ))}
          </div>

          <Separator />

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span
              className={cn(
                "text-xs",
                isValidTotal ? "text-muted-foreground" : "text-destructive font-medium"
              )}
            >
              {isValidTotal
                ? "Valid distribution. Saving activates Custom Track and opens Ranked Applicant Matrix."
                : remainingDelta > 0
                  ? `Add ${remainingDelta.toFixed(0)}% across criteria to reach 100%.`
                  : `Reduce weights by ${Math.abs(remainingDelta).toFixed(0)}% to reach 100%.`}
            </span>

            <div className="flex flex-wrap items-center gap-2">
              {isAdmin ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setWeights(PRESETS[0].weights)}
                    disabled={isSaving}
                  >
                    <RotateCcw data-icon="inline-start" />
                    Reset Balanced
                  </Button>
                  <Button
                    type="button"
                    onClick={handleSave}
                    disabled={!isValidTotal || isSaving}
                  >
                    <Save data-icon="inline-start" />
                    {isSaving ? "Saving..." : "Save & View Rankings"}
                  </Button>
                </>
              ) : (
                <Button type="button" onClick={onGoToRankings}>
                  Continue to Rank & Award
                  <ArrowRight data-icon="inline-end" />
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
