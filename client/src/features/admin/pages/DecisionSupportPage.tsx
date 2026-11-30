import { useState, useEffect, useCallback, useRef } from "react"
import { Button } from "@/components/ui/button"
import { HelpCircle, X } from "lucide-react"
import { apiClient as api } from "@/lib/axios"
import DecisionWorkflowStepper, {
  type DecisionStageId,
} from "../components/DecisionWorkflowStepper"
import MasterlistCrossRefTab from "../components/MasterlistCrossRefTab"
import McdaRankingMatrixTab from "../components/McdaRankingMatrixTab"
import McdaWeightConfigTab from "../components/McdaWeightConfigTab"
import type {
  FlaggedApplicationRecord,
  McdaRankingsResponse,
  McdaTrackKey,
  McdaWeightsResponse,
  OfficialUploadRecord,
} from "../types/decisionSupport"

const GUIDE_STORAGE_KEY = "zppsu-ds-guide-dismissed:v1"
const ACTIVE_STAGE_STORAGE_KEY = "zppsu-ds-active-stage:v1"
const VALID_STAGES: ReadonlyArray<DecisionStageId> = ["cross-reference", "weights", "rankings"]

const DEFAULT_WEIGHTS = {
  gwaWeight: 35,
  incomeWeight: 30,
  householdWeight: 15,
  priorityWeight: 20,
}

export default function DecisionSupportPage() {
  const [activeStage, setActiveStageState] = useState<DecisionStageId>(() => {
    try {
      const saved = localStorage.getItem(ACTIVE_STAGE_STORAGE_KEY)
      if (saved && VALID_STAGES.includes(saved as DecisionStageId)) {
        return saved as DecisionStageId
      }
    } catch {
      // Ignore storage access errors
    }
    return "cross-reference"
  })

  const setActiveStage = useCallback((stage: DecisionStageId) => {
    setActiveStageState(stage)
    try {
      localStorage.setItem(ACTIVE_STAGE_STORAGE_KEY, stage)
    } catch {
      // Ignore storage quota errors
    }
  }, [])
  const [uploads, setUploads] = useState<OfficialUploadRecord[]>([])
  const [flags, setFlags] = useState<FlaggedApplicationRecord[]>([])

  const [selectedTrack, setSelectedTrack] = useState<McdaTrackKey>("balanced")
  const [quota, setQuota] = useState<number>(50)
  const [selectedCollege, setSelectedCollege] = useState<string>("all")
  const [rankingsData, setRankingsData] = useState<McdaRankingsResponse | null>(null)
  const [weightsData, setWeightsData] = useState<McdaWeightsResponse | null>(null)
  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(true)
  const [isLoadingRankings, setIsLoadingRankings] = useState<boolean>(false)
  const hasSyncedInitialTrackRef = useRef<boolean>(false)

  const [showGuide, setShowGuide] = useState<boolean>(() => {
    try {
      return localStorage.getItem(GUIDE_STORAGE_KEY) !== "true"
    } catch {
      return true
    }
  })

  const userRole = (localStorage.getItem("userRole") || "").toLowerCase()
  const isAdmin = userRole === "admin"

  const dismissGuide = () => {
    setShowGuide(false)
    try {
      localStorage.setItem(GUIDE_STORAGE_KEY, "true")
    } catch {
      // Ignore storage quota errors
    }
  }

  const fetchCrossRefData = useCallback(async () => {
    try {
      const [uploadsRes, flagsRes] = await Promise.all([
        api.get("/decision-support/history"),
        api.get("/decision-support/flags"),
      ])
      setUploads(Array.isArray(uploadsRes) ? (uploadsRes as OfficialUploadRecord[]) : [])
      setFlags(Array.isArray(flagsRes) ? (flagsRes as FlaggedApplicationRecord[]) : [])
    } catch (error) {
      console.error("Failed to fetch decision support cross-reference data", error)
    }
  }, [])

  const fetchWeights = useCallback(async () => {
    try {
      const res = (await api.get("/decision-support/weights")) as McdaWeightsResponse
      if (res?.success) {
        setWeightsData(res)
        if (!hasSyncedInitialTrackRef.current && res.activeTrack) {
          hasSyncedInitialTrackRef.current = true
          setSelectedTrack(res.activeTrack)
        }
      }
    } catch (error) {
      console.error("Failed to fetch MCDA weights", error)
    }
  }, [])

  const fetchRankings = useCallback(async () => {
    setIsLoadingRankings(true)
    try {
      const params = new URLSearchParams({
        track: selectedTrack,
        quota: String(quota),
      })
      if (selectedCollege && selectedCollege !== "all") {
        params.set("college", selectedCollege)
      }
      const res = (await api.get(
        `/decision-support/rankings?${params.toString()}`
      )) as McdaRankingsResponse
      if (res?.success) {
        setRankingsData(res)
      }
    } catch (error) {
      console.error("Failed to fetch MCDA rankings", error)
    } finally {
      setIsLoadingRankings(false)
    }
  }, [selectedTrack, quota, selectedCollege])

  // Load all three stage summaries in parallel on mount for zero-click visibility
  useEffect(() => {
    let active = true
    const loadInitial = async () => {
      setIsInitialLoading(true)
      await Promise.all([fetchCrossRefData(), fetchWeights()])
      if (active) {
        setIsInitialLoading(false)
      }
    }
    loadInitial()
    return () => {
      active = false
    }
  }, [fetchCrossRefData, fetchWeights])

  // Keep rankings synchronized whenever track, quota, or college filter changes
  useEffect(() => {
    fetchRankings()
  }, [fetchRankings])

  const handleWeightsSaved = () => {
    fetchWeights()
    if (selectedTrack === "custom") {
      fetchRankings()
    } else {
      setSelectedTrack("custom")
    }
    setActiveStage("rankings")
  }

  const handleApplyPresetAndRank = (trackKey: McdaTrackKey) => {
    setSelectedTrack(trackKey)
    setActiveStage("rankings")
  }

  const activeWeights = rankingsData?.weights ?? weightsData?.activeWeights ?? DEFAULT_WEIGHTS

  return (
    <div className="flex flex-col gap-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl font-serif font-bold tracking-tight text-foreground">
            Decision Support
          </h1>
          <p className="text-sm text-muted-foreground">
            Screen duplicate beneficiaries, calibrate evaluation weights, and rank applicants for scholarship quotas using SAW analysis.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setShowGuide((prev) => !prev)}
          className="w-fit shrink-0 text-xs"
        >
          <HelpCircle data-icon="inline-start" />
          {showGuide ? "Hide Quick Guide" : "How It Works"}
        </Button>
      </div>

      {/* Optional First-Time Orientation Strip */}
      {showGuide && (
        <div className="rounded-xl border border-border bg-card p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-primary font-sans">
              Quick Guide — How Scholarship Selection Works
            </span>
            <button
              type="button"
              onClick={dismissGuide}
              aria-label="Dismiss quick guide"
              className="inline-flex items-center justify-center rounded-md size-7 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
            >
              <X className="size-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-muted-foreground leading-relaxed">
            <div className="rounded-lg bg-muted/40 p-3">
              <p className="font-semibold text-foreground mb-0.5">1. Screen Duplicates First</p>
              Upload official TES, CHED, or UniFAST lists so existing grantees are automatically held out of available slots.
            </div>
            <div className="rounded-lg bg-muted/40 p-3">
              <p className="font-semibold text-foreground mb-0.5">2. Check or Tune Weights</p>
              Use a standard AHP preset (Balanced, Needs-Based, Merit) or customize criteria weights totaling 100%.
            </div>
            <div className="rounded-lg bg-muted/40 p-3">
              <p className="font-semibold text-foreground mb-0.5">3. Review Ranks & Decide</p>
              Set the intake quota to separate Recommended scholars from Waitlisted applicants, then confirm or override with audit remarks.
            </div>
          </div>
        </div>
      )}

      {/* Interactive 3-Stage Workflow Stepper (replaces hidden gray tabs) */}
      <DecisionWorkflowStepper
        activeStage={activeStage}
        onStageChange={setActiveStage}
        uploadsCount={uploads.length}
        flagsCount={flags.length}
        selectedTrack={selectedTrack}
        activeWeights={activeWeights}
        totalEvaluated={rankingsData?.summary.totalEvaluated ?? 0}
        recommendedCount={rankingsData?.summary.recommendedCount ?? 0}
        quota={quota}
        isInitialLoading={isInitialLoading && !rankingsData}
      />

      {/* Active Stage Panel */}
      <div
        role="tabpanel"
        id={`ds-panel-${activeStage}`}
        aria-labelledby={`ds-tab-${activeStage}`}
      >
        {activeStage === "cross-reference" && (
          <MasterlistCrossRefTab
            uploads={uploads}
            flags={flags}
            onRefresh={() => {
              fetchCrossRefData()
              fetchRankings()
            }}
            onGoToWeights={() => setActiveStage("weights")}
            onGoToRankings={() => setActiveStage("rankings")}
          />
        )}

        {activeStage === "weights" && (
          <McdaWeightConfigTab
            tracks={weightsData?.tracks ?? []}
            activeWeights={weightsData?.activeWeights ?? DEFAULT_WEIGHTS}
            isAdmin={isAdmin}
            onSaved={handleWeightsSaved}
            onApplyPresetAndRank={handleApplyPresetAndRank}
            onGoToRankings={() => setActiveStage("rankings")}
          />
        )}

        {activeStage === "rankings" && (
          <McdaRankingMatrixTab
            data={rankingsData}
            tracks={weightsData?.tracks ?? []}
            isLoading={isLoadingRankings}
            selectedTrack={selectedTrack}
            quota={quota}
            selectedCollege={selectedCollege}
            onTrackChange={setSelectedTrack}
            onQuotaChange={setQuota}
            onCollegeChange={setSelectedCollege}
            onRefresh={fetchRankings}
            onEditWeights={() => setActiveStage("weights")}
            onInspectFlags={() => setActiveStage("cross-reference")}
          />
        )}
      </div>
    </div>
  )
}
