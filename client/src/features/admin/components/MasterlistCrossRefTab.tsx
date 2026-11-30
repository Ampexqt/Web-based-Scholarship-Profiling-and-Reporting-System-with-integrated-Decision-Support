import { useRef, useState } from "react"
import { Link } from "react-router-dom"
import { toast } from "sonner"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Upload,
  FileText,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  ArrowRight,
  ExternalLink,
} from "lucide-react"
import { apiClient as api } from "@/lib/axios"
import { cn } from "@/lib/utils"
import type {
  FlaggedApplicationRecord,
  OfficialUploadRecord,
} from "../types/decisionSupport"

interface MasterlistCrossRefTabProps {
  uploads: OfficialUploadRecord[]
  flags: FlaggedApplicationRecord[]
  onRefresh: () => void
  onGoToWeights: () => void
  onGoToRankings: () => void
}

export default function MasterlistCrossRefTab({
  uploads,
  flags,
  onRefresh,
  onGoToWeights,
  onGoToRankings,
}: MasterlistCrossRefTabProps) {
  const [isUploading, setIsUploading] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [programName, setProgramName] = useState("TES / CHED Official List")
  const fileInputRef = useRef<HTMLInputElement>(null)

  const totalScreenedRecords = uploads.reduce((sum, item) => sum + item.recordCount, 0)

  const handleUploadClick = () => {
    if (!isUploading) {
      fileInputRef.current?.click()
    }
  }

  const processFile = async (file: File) => {
    const formData = new FormData()
    formData.append("file", file)
    formData.append("scholarshipProgram", programName.trim() || "Official List")

    setIsUploading(true)
    try {
      await api.post("/decision-support/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      toast.success("Official masterlist processed and cross-referenced against pending applicants.")
      onRefresh()
    } catch (error) {
      console.error("Upload failed", error)
      toast.error("Failed to process uploaded file. Please verify the CSV, Excel, or PDF format.")
    } finally {
      setIsUploading(false)
      if (fileInputRef.current) {
        fileInputRef.current.value = ""
      }
    }
  }

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    await processFile(file)
  }

  const handleDrop = async (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setIsDragging(false)
    if (isUploading) return
    const file = event.dataTransfer.files?.[0]
    if (file) {
      await processFile(file)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left column: Upload + Recent Uploads */}
        <div className="xl:col-span-4 flex flex-col gap-6">
          <Card className="border-border shadow-none">
            <CardHeader className="pb-4 border-b border-border/60">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-base font-sans font-semibold flex items-center gap-2 text-foreground">
                  <Upload className="size-4 text-primary" />
                  Upload Official Masterlist
                </CardTitle>
                <Badge variant="outline" className="font-mono text-[11px] text-muted-foreground">
                  Max 5MB
                </Badge>
              </div>
              <CardDescription className="text-xs leading-relaxed">
                Upload grantee lists (TES, CHED, UniFAST) to automatically detect and hold duplicate beneficiaries.
              </CardDescription>
            </CardHeader>

            <CardContent className="pt-4 flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="program-source" className="text-xs font-medium text-muted-foreground">
                  Scholarship Program Source
                </Label>
                <Input
                  id="program-source"
                  value={programName}
                  onChange={(e) => setProgramName(e.target.value)}
                  placeholder="e.g., TES 2026-2027, CHED TDP"
                  className="h-9 text-sm"
                />
              </div>

              <input
                type="file"
                ref={fileInputRef}
                className="hidden"
                accept=".csv, .pdf, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel, application/pdf"
                onChange={handleFileChange}
              />

              <div
                onClick={handleUploadClick}
                onDragOver={(e) => {
                  e.preventDefault()
                  setIsDragging(true)
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                role="button"
                tabIndex={0}
                aria-label="Drop or click to select official masterlist file"
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault()
                    handleUploadClick()
                  }
                }}
                className={cn(
                  "border-2 border-dashed rounded-xl p-6 flex flex-col items-center justify-center text-center transition-colors cursor-pointer",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isDragging
                    ? "border-primary bg-primary/5"
                    : "border-border bg-muted/20 hover:bg-muted/40 hover:border-primary/40"
                )}
              >
                <div className="size-10 rounded-lg bg-muted flex items-center justify-center text-primary mb-3">
                  <Upload className="size-5" />
                </div>
                <p className="text-sm font-medium text-foreground">
                  {isDragging ? "Drop file to cross-reference" : "Drop masterlist here or click to browse"}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Supports CSV, Excel (.xlsx), or TES-format PDF
                </p>
              </div>

              <Button
                className="w-full"
                onClick={handleUploadClick}
                disabled={isUploading}
              >
                <Upload data-icon="inline-start" />
                {isUploading ? "Processing & Cross-Referencing..." : "Select Masterlist File"}
              </Button>
            </CardContent>
          </Card>

          <Card className="border-border shadow-none">
            <CardHeader className="pb-3 border-b border-border/60">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-base font-sans font-semibold text-foreground">
                  Recent Uploads
                </CardTitle>
                <Badge variant="secondary" className="font-mono text-[11px]">
                  {totalScreenedRecords.toLocaleString()} records
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="pt-4 flex flex-col gap-2.5">
              {uploads.length === 0 ? (
                <div className="py-6 px-3 text-center flex flex-col items-center gap-1.5">
                  <FileText className="size-5 text-muted-foreground/60" />
                  <p className="text-xs font-medium text-foreground">No lists uploaded yet</p>
                  <p className="text-xs text-muted-foreground">
                    Uploaded lists stay logged here for repeat cross-checks.
                  </p>
                </div>
              ) : (
                uploads.map((upload) => (
                  <div
                    key={upload.id}
                    className="flex items-center justify-between p-3 rounded-lg border border-border bg-background gap-3 transition-colors hover:border-primary/40"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="size-8 rounded-md bg-muted flex items-center justify-center shrink-0">
                        <FileText className="size-4 text-primary" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground truncate" title={upload.fileName}>
                          {upload.fileName}
                        </p>
                        <p className="text-xs text-muted-foreground font-mono tabular-nums">
                          {new Date(upload.uploadDate).toLocaleDateString()} · {upload.recordCount} records
                        </p>
                      </div>
                    </div>
                    <CheckCircle2 className="size-4 text-primary shrink-0" aria-label="Processed" />
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right column: Flagged Applications */}
        <Card className="xl:col-span-8 border-border shadow-none flex flex-col overflow-hidden">
          <CardHeader className="pb-4 border-b border-border/60 bg-background/50">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-col gap-0.5">
                <CardTitle className="text-base font-sans font-semibold flex items-center gap-2 text-foreground">
                  {flags.length > 0 ? (
                    <AlertTriangle className="size-4 text-destructive" />
                  ) : (
                    <ShieldCheck className="size-4 text-primary" />
                  )}
                  Flagged Applications
                </CardTitle>
                <CardDescription className="text-xs">
                  Applicants matching uploaded official masterlists are automatically held out of MCDA award quotas pending manual review.
                </CardDescription>
              </div>
              <Badge
                variant={flags.length > 0 ? "destructive" : "secondary"}
                className={cn(
                  "font-mono text-xs w-fit shrink-0",
                  flags.length > 0 && "bg-destructive/10 text-destructive border-destructive/20"
                )}
              >
                {flags.length > 0
                  ? `${flags.length} held from quota`
                  : "0 duplicate holds"}
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="p-0 flex-1 flex flex-col">
            {flags.length === 0 ? (
              <div className="py-14 px-6 flex flex-col items-center justify-center text-center gap-4">
                <div className="size-12 rounded-xl bg-secondary flex items-center justify-center text-secondary-foreground">
                  <ShieldCheck className="size-6" />
                </div>
                <div className="flex flex-col gap-1 max-w-md">
                  <h3 className="text-base font-sans font-semibold text-foreground">
                    {uploads.length > 0
                      ? "All clear — no duplicate beneficiaries detected"
                      : "Ready to screen applicants against official lists"}
                  </h3>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {uploads.length > 0
                      ? `All ${totalScreenedRecords.toLocaleString()} official records across ${uploads.length} uploaded masterlist${uploads.length === 1 ? "" : "s"} were checked. Every qualified applicant is cleared to enter the MCDA ranking pool.`
                      : "Upload a TES, CHED, or UniFAST masterlist on the left to catch duplicate grantees — or continue directly if screening is not required for this cycle."}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                  <Button type="button" onClick={onGoToRankings}>
                    Proceed to Rank & Award
                    <ArrowRight data-icon="inline-end" />
                  </Button>
                  <Button type="button" variant="outline" onClick={onGoToWeights}>
                    Configure Scoring Weights
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="relative w-full overflow-x-auto max-h-[560px]">
                  <Table>
                    <TableHeader className="bg-muted/30 sticky top-0">
                      <TableRow className="hover:bg-transparent border-b border-border">
                        <TableHead className="font-semibold text-muted-foreground pl-6">
                          Applicant
                        </TableHead>
                        <TableHead className="font-semibold text-muted-foreground">
                          Match Reason
                        </TableHead>
                        <TableHead className="font-semibold text-muted-foreground">
                          List Reference
                        </TableHead>
                        <TableHead className="font-semibold text-muted-foreground">
                          Date Flagged
                        </TableHead>
                        <TableHead className="text-right font-semibold text-muted-foreground pr-6">
                          Review
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {flags.map((flag) => (
                        <TableRow
                          key={flag.id}
                          className="hover:bg-muted/20 transition-colors border-b border-border"
                        >
                          <TableCell className="pl-6">
                            <div className="flex flex-col">
                              <span className="font-medium text-foreground">
                                {flag.application.givenName} {flag.application.lastName}
                              </span>
                              <span className="text-xs font-mono text-muted-foreground">
                                {flag.application.referenceNumber}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="destructive"
                              className="bg-destructive/10 text-destructive border-destructive/20 font-normal"
                            >
                              {flag.matchReason}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-muted-foreground text-sm">
                            {flag.officialRecord.listReference ||
                              flag.officialRecord.scholarshipProgram}
                          </TableCell>
                          <TableCell className="text-muted-foreground text-xs font-mono tabular-nums">
                            {new Date(flag.dateFlagged).toLocaleDateString()}
                          </TableCell>
                          <TableCell className="text-right pr-6">
                            <Link
                              to={`/admin/applications/${flag.application.referenceNumber || flag.application.id}`}
                              className="inline-flex items-center justify-center gap-1.5 rounded-md text-xs font-medium transition-colors bg-muted/60 hover:bg-primary/10 text-foreground hover:text-primary px-3 py-1.5"
                            >
                              <span>Inspect</span>
                              <ExternalLink className="size-3.5" />
                            </Link>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                <div className="p-4 border-t border-border bg-muted/10 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-muted-foreground font-mono">
                    Showing {flags.length} flagged application{flags.length === 1 ? "" : "s"} held out of quota
                  </span>
                  <div className="flex items-center gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={onGoToWeights}>
                      Next: Scoring Weights
                      <ArrowRight data-icon="inline-end" />
                    </Button>
                    <Button type="button" size="sm" onClick={onGoToRankings}>
                      Rank Cleared Pool
                      <ArrowRight data-icon="inline-end" />
                    </Button>
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
