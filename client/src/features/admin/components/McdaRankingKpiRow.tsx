import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Award, ShieldAlert, Users, Clock } from "lucide-react"
import { cn } from "@/lib/utils"

interface McdaRankingKpiRowProps {
  totalEvaluated: number
  recommendedCount: number
  waitlistedCount: number
  flaggedCount: number
  averageScore: number
  decidedCount: number
  quota: number
  onInspectFlags: () => void
}

export default function McdaRankingKpiRow({
  totalEvaluated,
  recommendedCount,
  waitlistedCount,
  flaggedCount,
  averageScore,
  decidedCount,
  quota,
  onInspectFlags,
}: McdaRankingKpiRowProps) {
  const quotaFillRate =
    quota > 0 ? Math.min(100, Math.round((recommendedCount / quota) * 100)) : 0

  return (
    <section
      aria-label="Ranking Pool Summary"
      className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
    >
      {/* KPI 1: Qualified Pool */}
      <Card className="border-border shadow-none transition-colors hover:border-primary/40">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground font-sans">
            Qualified Pool
          </CardTitle>
          <div className="size-8 rounded-md bg-muted flex items-center justify-center text-primary">
            <Users className="size-4" />
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-3xl font-bold font-mono tabular-nums tracking-tight text-foreground">
              {totalEvaluated}
            </span>
            <Badge
              variant="outline"
              className="font-mono text-[11px] font-medium text-muted-foreground"
            >
              Avg {averageScore.toFixed(1)}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground">
            {decidedCount} committee decision{decidedCount === 1 ? "" : "s"} recorded
          </p>
        </CardContent>
      </Card>

      {/* KPI 2: Recommended for Award */}
      <Card className="border-border shadow-none transition-colors hover:border-primary/40">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground font-sans">
            Recommended for Award
          </CardTitle>
          <div className="size-8 rounded-md bg-muted flex items-center justify-center text-primary">
            <Award className="size-4" />
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-3xl font-bold font-mono tabular-nums tracking-tight text-primary">
              {recommendedCount}
            </span>
            <Badge variant="secondary" className="font-mono text-[11px] font-medium">
              {recommendedCount} / {quota} slots
            </Badge>
          </div>
          <div className="w-full h-1.5 rounded-full bg-muted overflow-hidden">
            <div
              className="h-full bg-primary transition-all duration-300 ease-out"
              style={{ width: `${quotaFillRate}%` }}
            />
          </div>
        </CardContent>
      </Card>

      {/* KPI 3: Waitlisted */}
      <Card className="border-border shadow-none transition-colors hover:border-primary/40">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground font-sans">
            Waitlisted
          </CardTitle>
          <div className="size-8 rounded-md bg-muted flex items-center justify-center text-primary">
            <Clock className="size-4" />
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-3xl font-bold font-mono tabular-nums tracking-tight text-foreground">
              {waitlistedCount}
            </span>
            <Badge
              variant="outline"
              className="font-mono text-[11px] font-medium text-muted-foreground"
            >
              Below #{quota}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground">
            Eligible if slots open or overridden
          </p>
        </CardContent>
      </Card>

      {/* KPI 4: Flagged Hold */}
      <Card
        className={cn(
          "border-border shadow-none transition-colors",
          flaggedCount > 0 ? "hover:border-destructive/50" : "hover:border-primary/40"
        )}
      >
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground font-sans">
            Flagged Hold
          </CardTitle>
          <div
            className={cn(
              "size-8 rounded-md flex items-center justify-center",
              flaggedCount > 0
                ? "bg-destructive/10 text-destructive"
                : "bg-muted text-primary"
            )}
          >
            <ShieldAlert className="size-4" />
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-2">
            <span
              className={cn(
                "text-3xl font-bold font-mono tabular-nums tracking-tight",
                flaggedCount > 0 ? "text-destructive" : "text-foreground"
              )}
            >
              {flaggedCount}
            </span>
            <button
              type="button"
              onClick={onInspectFlags}
              className="text-xs font-medium text-primary hover:underline cursor-pointer"
            >
              Open Step 1
            </button>
          </div>
          <p className="text-xs text-muted-foreground">
            {flaggedCount > 0
              ? "Excluded from quota until cleared"
              : "No applicants currently on duplicate hold"}
          </p>
        </CardContent>
      </Card>
    </section>
  )
}
