import { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { AlertTriangle, CheckCircle2, ExternalLink, ShieldCheck } from "lucide-react"
import { apiClient } from "@/lib/axios"
import { getAcronym } from "@/lib/utils"
import type { McdaTrackKey, RankedApplicant } from "../types/decisionSupport"

interface McdaDecisionDialogProps {
  applicant: RankedApplicant | null
  selectedTrack: McdaTrackKey
  onClose: () => void
  onSaved: () => void
}

interface DecisionOption {
  readonly value: "CONFIRMED_AWARD" | "OVERRIDE_AWARD" | "OVERRIDE_WAITLIST" | "OVERRIDE_REJECT"
  readonly label: string
  readonly hint: string
}

const ALL_DECISION_OPTIONS: Readonly<Record<DecisionOption["value"], DecisionOption>> = {
  CONFIRMED_AWARD: {
    value: "CONFIRMED_AWARD",
    label: "Confirm & Approve Award",
    hint: "Approves this application (Status → Approved) as recommended by MCDA.",
  },
  OVERRIDE_AWARD: {
    value: "OVERRIDE_AWARD",
    label: "Override — Grant Award (Approve)",
    hint: "Approves this waitlisted application (Status → Approved) despite ranking below quota. Justification required.",
  },
  OVERRIDE_WAITLIST: {
    value: "OVERRIDE_WAITLIST",
    label: "Override — Move to Waitlist",
    hint: "Keeps or returns application to Pending Review instead of approving. Justification required.",
  },
  OVERRIDE_REJECT: {
    value: "OVERRIDE_REJECT",
    label: "Override — Reject Applicant",
    hint: "Marks application as Rejected and removes it from the active ranking pool. Justification required.",
  },
}

export default function McdaDecisionDialog({
  applicant,
  selectedTrack,
  onClose,
  onSaved,
}: McdaDecisionDialogProps) {
  const [decisionType, setDecisionType] = useState<string>("CONFIRMED_AWARD")
  const [remarks, setRemarks] = useState<string>("")
  const [isSaving, setIsSaving] = useState<boolean>(false)

  const isRecommended = applicant?.recommendation === "Recommended for Award"
  const isAlreadyApproved =
    applicant?.status === "Approved" || applicant?.status === "Accepted"

  const availableOptions = useMemo<DecisionOption[]>(() => {
    if (!applicant) return []
    if (isRecommended) {
      return [
        ALL_DECISION_OPTIONS.CONFIRMED_AWARD,
        ALL_DECISION_OPTIONS.OVERRIDE_WAITLIST,
        ALL_DECISION_OPTIONS.OVERRIDE_REJECT,
      ]
    }
    const waitlistOptions: DecisionOption[] = [ALL_DECISION_OPTIONS.OVERRIDE_AWARD]
    if (isAlreadyApproved || applicant.decision?.decision === "OVERRIDE_AWARD") {
      waitlistOptions.push(ALL_DECISION_OPTIONS.OVERRIDE_WAITLIST)
    }
    waitlistOptions.push(ALL_DECISION_OPTIONS.OVERRIDE_REJECT)
    return waitlistOptions
  }, [applicant, isRecommended, isAlreadyApproved])

  useEffect(() => {
    if (!applicant) return
    const existing = applicant.decision?.decision
    const validExisting = availableOptions.some((opt) => opt.value === existing)
    setDecisionType(
      validExisting && existing
        ? existing
        : isRecommended
          ? "CONFIRMED_AWARD"
          : "OVERRIDE_AWARD"
    )
    setRemarks(applicant.decision?.remarks || "")
  }, [applicant, availableOptions, isRecommended])

  const isOverride = decisionType.startsWith("OVERRIDE_")
  const isApprovingAction =
    decisionType === "CONFIRMED_AWARD" || decisionType === "OVERRIDE_AWARD"
  const trimmedRemarks = remarks.trim()
  const needsMoreChars = isOverride && trimmedRemarks.length < 5
  const selectedOption = availableOptions.find((opt) => opt.value === decisionType)

  const hasUnverifiedDocs = Boolean(
    applicant?.documents &&
      applicant.documents.total > 0 &&
      applicant.documents.verified < applicant.documents.total
  )

  const handleSave = async () => {
    if (!applicant) return
    if (needsMoreChars) {
      toast.error("Enter justification remarks (at least 5 characters) for an override.")
      return
    }

    setIsSaving(true)
    try {
      await apiClient.post("/decision-support/override", {
        referenceNumber: applicant.referenceNumber,
        decision: decisionType,
        trackKey: selectedTrack,
        compositeScore: applicant.compositeScore,
        remarks: trimmedRemarks,
        syncApplicationStatus: true,
      })
      toast.success(`Decision saved for ${applicant.fullName} and recorded in audit log.`)
      onClose()
      onSaved()
    } catch (error) {
      console.error("Failed to record MCDA decision:", error)
      toast.error("Could not save decision. Check remarks and try again.")
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <AlertDialog open={!!applicant} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent className="sm:max-w-lg p-6">
        <AlertDialogHeader>
          <AlertDialogTitle className="font-serif text-xl font-bold tracking-tight">
            Committee Award Decision
          </AlertDialogTitle>
          <AlertDialogDescription className="text-xs leading-relaxed">
            Confirm the MCDA recommendation or record an override. Changes automatically update the application&apos;s official status and write a permanent audit entry.
          </AlertDialogDescription>
        </AlertDialogHeader>

        {applicant && (
          <div className="rounded-lg border border-border bg-muted/30 p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col gap-0.5 min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-semibold text-primary">
                  #{applicant.rank}
                </span>
                <span className="text-sm font-semibold text-foreground truncate">
                  {applicant.fullName}
                </span>
              </div>
              <span className="text-xs font-mono text-muted-foreground">
                {applicant.referenceNumber} · {getAcronym(applicant.college)}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="secondary" className="font-mono text-xs">
                Score {applicant.compositeScore.toFixed(2)}
              </Badge>
              <Badge variant="outline" className="text-[11px]">
                {applicant.recommendation}
              </Badge>
            </div>
          </div>
        )}

        {applicant && isAlreadyApproved && !applicant.decision && (
          <div className="rounded-lg border border-primary/25 bg-primary/[0.04] px-3.5 py-2.5 flex items-center gap-2 text-xs text-foreground">
            <CheckCircle2 className="size-4 text-primary shrink-0" />
            <span>
              This application is already marked <strong>Approved</strong> via Applications Management. Saving here records an official MCDA committee decision alongside it.
            </span>
          </div>
        )}

        {applicant && hasUnverifiedDocs && isApprovingAction && (
          <div className="rounded-lg border border-destructive/25 bg-destructive/5 px-3.5 py-2.5 flex flex-col gap-1.5 text-xs">
            <div className="flex items-center gap-2 font-medium text-destructive">
              <AlertTriangle className="size-4 shrink-0" />
              <span>
                Unverified documents ({applicant.documents?.verified} of {applicant.documents?.total} verified)
              </span>
            </div>
            <p className="text-muted-foreground leading-relaxed">
              Review uploaded requirements before approving, or proceed if the committee has already verified hard copies.{" "}
              <Link
                to={`/admin/applications/${applicant.referenceNumber}`}
                className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
              >
                Inspect documents
                <ExternalLink className="size-3" />
              </Link>
            </p>
          </div>
        )}

        <div className="flex flex-col gap-4 py-1">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="mcda-decision-select" className="text-xs font-medium text-foreground">
              Committee Action
            </Label>
            <Select
              value={decisionType}
              onValueChange={(val) => {
                if (val) setDecisionType(val)
              }}
            >
              <SelectTrigger id="mcda-decision-select" className="w-full h-9 bg-background">
                <SelectValue>{selectedOption?.label ?? "Select decision"}</SelectValue>
              </SelectTrigger>
              <SelectContent align="start">
                <SelectGroup>
                  {availableOptions.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            {selectedOption && (
              <p className="text-[11px] text-muted-foreground">{selectedOption.hint}</p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="mcda-override-remarks" className="text-xs font-medium text-foreground">
                Justification Remarks{" "}
                <span className={isOverride ? "text-destructive" : "text-muted-foreground font-normal"}>
                  {isOverride ? "(Required)" : "(Optional)"}
                </span>
              </Label>
              {isOverride && (
                <span className="text-[11px] font-mono text-muted-foreground">
                  {trimmedRemarks.length}/5 min chars
                </span>
              )}
            </div>
            <Textarea
              id="mcda-override-remarks"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              aria-invalid={needsMoreChars}
              placeholder="State the committee basis for confirming or overriding this recommendation..."
              rows={3}
            />
          </div>

          <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
            <ShieldCheck className="size-3.5 text-primary shrink-0" />
            <span>Logged with your account, active track ({selectedTrack}), and composite score.</span>
          </div>
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isSaving}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            disabled={isSaving || needsMoreChars}
            onClick={(e) => {
              e.preventDefault()
              handleSave()
            }}
          >
            {isSaving ? "Saving..." : "Save Decision"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
