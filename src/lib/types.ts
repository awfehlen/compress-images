export type CompressOutcome = "replaced" | "skipped_larger" | "failed";

export interface CompressFileResult {
  path: string;
  outcome: CompressOutcome;
  originalSize: number;
  compressedSize: number;
  error?: string;
}

export interface BatchSummary {
  replaced: number;
  skippedLarger: number;
  failed: number;
  unsupported: number;
  totalOriginalBytes: number;
  totalSavedBytes: number;
  errors: string[];
}
