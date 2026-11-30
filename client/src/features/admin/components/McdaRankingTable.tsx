import { Fragment } from "react"
import { Link } from "react-router-dom"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ExternalLink, Scale, CheckCircle2 } from "lucide-react"
import { cn, getAcronym } from "@/lib/utils"
import type { RankedApplicant } from "../types/decisionSupport"

interface McdaRankingTableProps {
  applicants: RankedApplicant[]
  isLoading: boolean
  quota: number
  hasActiveFilters: boolean
  showQuotaCutoff: boolean
  onClearFilters: () => void
  onSelectApplicant: (applicant: RankedApplicant) => void
}

const formatPeso = (amount: number) =>
  `₱${Math.round(amount).toLocaleString("en-PH")}`

function renderDecisionBadge(applicant: RankedApplicant) {
  if (applicant.decision) {
    const d = applicant.decision.decision
    if (d === "CONFIRMED_AWARD") {
      return (
        <Badge className="bg-primary text-primary-foreground font-medium gap-1">
          <CheckCircle2 className="size-3" />
          Confirmed Award
        </Badge>
      )
    }
    if (d === "OVERRIDE_AWARD") {
      return (
        <Badge variant="outline" className="border-primary text-primary font-medium">
          Override: Award
        </Badge>
      )
    }
    if (d === "OVERRIDE_WAITLIST") {
      return (
        <Badge variant="secondary" className="font-medium">
          Override: Waitlist
        </Badge>
      )
    }
    return (
      <Badge
        variant="destructive"
        className="bg-destructive/10 text-destructive border-destructive/20"
      >
        Override: Rejected
      </Badge>
    )
  }

  if (applicant.status === "Approved" || applicant.status === "Accepted") {
    return (
      <Badge className="bg-primary text-primary-foreground font-medium gap-1">
        <CheckCircle2 className="size-3" />
        Approved
      </Badge>
    )
  }

  if (applicant.recommendation === "Recommended for Award") {
    return (
      <Badge
        variant="outline"
        className="bg-primary/10 text-primary border-primary/25 font-medium"
      >
        Recommended
      </Badge>
    )
  }

  return (
    <Badge variant="secondary" className="font-normal text-muted-foreground">
      Waitlisted
    </Badge>
  )
}

export default function McdaRankingTable({
  applicants,
  isLoading,
  quota,
  hasActiveFilters,
  showQuotaCutoff,
  onClearFilters,
  onSelectApplicant,
}: McdaRankingTableProps) {
  if (isLoading) {
    return (
      <div className="p-6 flex flex-col gap-3">
        {[1, 2, 3, 4, 5].map((row) => (
          <Skeleton key={row} className="h-14 w-full rounded-lg" />
        ))}
      </div>
    )
  }

  if (applicants.length === 0) {
    return (
      <div className="py-12 px-6 flex flex-col items-center justify-center text-center gap-3">
        <div className="size-10 rounded-lg bg-muted flex items-center justify-center text-muted-foreground">
          <Scale className="size-5" />
        </div>
        <div className="flex flex-col gap-1 max-w-md">
          <p className="text-sm font-semibold text-foreground">
            {hasActiveFilters
              ? "No applicants match your current filter"
              : "No qualified applicants in this pool yet"}
          </p>
          <p className="text-xs text-muted-foreground">
            {hasActiveFilters
              ? "Try clearing your search term or switching back to All Colleges and All Statuses."
              : "Submitted applications that are not rejected or held by duplicate flags will automatically appear here for ranking."}
          </p>
        </div>
        {hasActiveFilters && (
          <Button type="button" variant="outline" size="sm" onClick={onClearFilters}>
            Reset filters
          </Button>
        )}
      </div>
    )
  }

  return (
    <div className="relative w-full overflow-x-auto">
      <Table>
        <TableHeader className="bg-muted/30">
          <TableRow className="hover:bg-transparent border-b border-border">
            <TableHead className="pl-5 w-16 font-semibold text-muted-foreground">Rank</TableHead>
            <TableHead className="font-semibold text-muted-foreground">Applicant</TableHead>
            <TableHead className="font-semibold text-muted-foreground">Raw Criteria</TableHead>
            <TableHead className="font-semibold text-muted-foreground min-w-[190px]">
              Score Breakdown (Pts)
            </TableHead>
            <TableHead className="font-semibold text-muted-foreground text-right">
              Composite
            </TableHead>
            <TableHead className="font-semibold text-muted-foreground">
              Recommendation
            </TableHead>
            <TableHead className="text-right pr-5 font-semibold text-muted-foreground">
              Action
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {applicants.map((item, idx) => {
            const prevItem = idx > 0 ? applicants[idx - 1] : null
            const showQuotaDivider =
              showQuotaCutoff &&
              prevItem !== null &&
              prevItem.rank <= quota &&
              item.rank > quota

            const isWithinQuota = item.rank <= quota

            return (
              <Fragment key={item.referenceNumber}>
                {showQuotaDivider && (
                  <TableRow className="bg-secondary/50 hover:bg-secondary/50 border-y border-primary/25">
                    <TableCell colSpan={7} className="py-2 px-5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-secondary-foreground font-mono">
                          Intake Quota Cutoff — Top {quota} Slot{quota === 1 ? "" : "s"} Above
                        </span>
                        <span className="text-muted-foreground">
                          Applicants below are placed on the waitlist unless overridden
                        </span>
                      </div>
                    </TableCell>
                  </TableRow>
                )}

                <TableRow
                  className={cn(
                    "border-b border-border transition-colors hover:bg-muted/20",
                    !isWithinQuota && "bg-muted/[0.08]"
                  )}
                >
                  <TableCell className="pl-5">
                    <span
                      className={cn(
                        "inline-flex items-center justify-center min-w-8 h-7 px-2 rounded-md font-mono text-xs font-bold tabular-nums",
                        isWithinQuota
                          ? "bg-primary/10 text-primary"
                          : "bg-muted text-muted-foreground"
                      )}
                    >
                      #{item.rank}
                    </span>
                  </TableCell>

                  <TableCell>
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-foreground">{item.fullName}</span>
                        <Badge variant="outline" className="text-[10px] font-mono">
                          {getAcronym(item.college)}
                        </Badge>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-mono text-muted-foreground">
                          {item.referenceNumber}
                        </span>
                        {item.metrics.priorityTags.map((tag) => (
                          <Badge
                            key={tag}
                            variant="secondary"
                            className="text-[10px] px-1.5 py-0"
                          >
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  </TableCell>

                  <TableCell>
                    <div className="flex flex-col gap-0.5 text-xs font-mono tabular-nums text-muted-foreground">
                      <span>
                        GWA:{" "}
                        <strong className="text-foreground">
                          {item.metrics.gwa !== null ? item.metrics.gwa.toFixed(2) : "N/A"}
                        </strong>
                      </span>
                      <span>
                        Income:{" "}
                        <strong className="text-foreground">
                          {formatPeso(item.metrics.monthlyIncome)}
                        </strong>
                      </span>
                      <span>
                        Household:{" "}
                        <strong className="text-foreground">
                          {item.metrics.householdSize}
                        </strong>
                      </span>
                    </div>
                  </TableCell>

                  <TableCell>
                    <div className="flex flex-col gap-1.5">
                      {/* Visual 4-segment proportional bar on 0–100 scale */}
                      <div
                        className="w-full h-2 rounded-full bg-muted/70 overflow-hidden flex border border-border/40"
                        title={`GWA ${item.weightedPoints.gwa.toFixed(1)} · Income ${item.weightedPoints.income.toFixed(1)} · Household ${item.weightedPoints.household.toFixed(1)} · Priority ${item.weightedPoints.priority.toFixed(1)}`}
                      >
                        <div
                          className="h-full bg-primary"
                          style={{ width: `${Math.min(100, item.weightedPoints.gwa)}%` }}
                        />
                        <div
                          className="h-full bg-foreground"
                          style={{ width: `${Math.min(100, item.weightedPoints.income)}%` }}
                        />
                        <div
                          className="h-full bg-muted-foreground/70"
                          style={{ width: `${Math.min(100, item.weightedPoints.household)}%` }}
                        />
                        <div
                          className="h-full bg-accent"
                          style={{ width: `${Math.min(100, item.weightedPoints.priority)}%` }}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[11px] font-mono tabular-nums">
                        <span className="text-muted-foreground flex items-center gap-1">
                          <span className="size-1.5 rounded-full bg-primary shrink-0" />
                          GWA <strong className="text-foreground">{item.weightedPoints.gwa.toFixed(1)}</strong>
                        </span>
                        <span className="text-muted-foreground flex items-center gap-1">
                          <span className="size-1.5 rounded-full bg-foreground shrink-0" />
                          Inc <strong className="text-foreground">{item.weightedPoints.income.toFixed(1)}</strong>
                        </span>
                        <span className="text-muted-foreground flex items-center gap-1">
                          <span className="size-1.5 rounded-full bg-muted-foreground/70 shrink-0" />
                          HH <strong className="text-foreground">{item.weightedPoints.household.toFixed(1)}</strong>
                        </span>
                        <span className="text-muted-foreground flex items-center gap-1">
                          <span className="size-1.5 rounded-full bg-accent shrink-0" />
                          Prio <strong className="text-foreground">{item.weightedPoints.priority.toFixed(1)}</strong>
                        </span>
                      </div>
                    </div>
                  </TableCell>

                  <TableCell className="text-right">
                    <div className="flex flex-col items-end">
                      <span className="text-lg font-bold font-mono tabular-nums text-foreground">
                        {item.compositeScore.toFixed(2)}
                      </span>
                      <span className="text-[10px] font-mono text-muted-foreground">/ 100</span>
                    </div>
                  </TableCell>

                  <TableCell>
                    <div className="flex flex-col gap-1 items-start">
                      {renderDecisionBadge(item)}
                      {!item.decision &&
                        (item.status === "Approved" || item.status === "Accepted") && (
                          <span className="text-[11px] text-muted-foreground">
                            Approved via Applications
                          </span>
                        )}
                      {item.documents && item.documents.total > 0 && (
                        <span
                          className={cn(
                            "text-[11px] font-mono tabular-nums",
                            item.documents.verified === item.documents.total
                              ? "text-primary"
                              : "text-muted-foreground"
                          )}
                        >
                          Docs {item.documents.verified}/{item.documents.total} verified
                        </span>
                      )}
                      {item.decision?.remarks && (
                        <span
                          className="text-[11px] text-muted-foreground max-w-[180px] truncate"
                          title={item.decision.remarks}
                        >
                          {item.decision.remarks}
                        </span>
                      )}
                    </div>
                  </TableCell>

                  <TableCell className="text-right pr-5">
                    <div className="flex items-center justify-end gap-1.5">
                      <Button
                        size="sm"
                        variant={
                          item.decision ||
                          item.status === "Approved" ||
                          item.status === "Accepted"
                            ? "outline"
                            : "default"
                        }
                        onClick={() => onSelectApplicant(item)}
                        className="h-8 text-xs"
                      >
                        {item.decision ||
                        item.status === "Approved" ||
                        item.status === "Accepted"
                          ? "Update"
                          : "Decide"}
                      </Button>
                      <Link
                        to={`/admin/applications/${item.referenceNumber}`}
                        className="inline-flex items-center justify-center rounded-md size-8 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                        title="Open full application profile"
                        aria-label={`Open full application for ${item.fullName}`}
                      >
                        <ExternalLink className="size-3.5" />
                      </Link>
                    </div>
                  </TableCell>
                </TableRow>
              </Fragment>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}
