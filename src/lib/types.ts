export type CompressOutcome = "replaced" | "skipped_larger" | "failed";

export interface CompressFileResult {
  path: string;
  outcome: CompressOutcome;
  originalSize: number;
  compressedSize: number;
  error?: string;
  usedFallback?: boolean;
}

export interface BatchSummary {
  replaced: number;
  skippedLarger: number;
  failed: number;
  unsupported: number;
  fallback: number;
  totalOriginalBytes: number;
  totalSavedBytes: number;
  errors: string[];
}
