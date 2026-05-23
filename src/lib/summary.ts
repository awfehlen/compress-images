import type { BatchSummary, CompressFileResult } from "./types";

export function formatBytes(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function summarizeResults(results: CompressFileResult[], unsupportedCount: number): BatchSummary {
  let replaced = 0;
  let skippedLarger = 0;
  let failed = 0;
  let fallback = 0;
  let totalOriginalBytes = 0;
  let totalSavedBytes = 0;
  const errors: string[] = [];

  for (const result of results) {
    if (result.usedFallback) {
      fallback += 1;
    }
    if (result.outcome === "replaced") {
      replaced += 1;
      totalOriginalBytes += result.originalSize;
      totalSavedBytes += result.originalSize - result.compressedSize;
    } else if (result.outcome === "skipped_larger") {
      skippedLarger += 1;
    } else {
      failed += 1;
      if (result.error) {
        errors.push(`${result.path}: ${result.error}`);
      }
    }
  }

  return {
    replaced,
    skippedLarger,
    failed,
    unsupported: unsupportedCount,
    fallback,
    totalOriginalBytes,
    totalSavedBytes,
    errors,
  };
}

export function buildSuccessMessage(summary: BatchSummary): string {
  const parts: string[] = [];

  if (summary.replaced > 0) {
    const pct =
      summary.totalOriginalBytes > 0 ? ((summary.totalSavedBytes / summary.totalOriginalBytes) * 100).toFixed(0) : "0";
    parts.push(
      `Compressed ${summary.replaced} image${summary.replaced === 1 ? "" : "s"} · saved ${formatBytes(summary.totalSavedBytes)} (${pct}%)`,
    );
  }

  if (summary.skippedLarger > 0) {
    parts.push(`${summary.skippedLarger} already optimal`);
  }

  if (summary.unsupported > 0) {
    parts.push(`${summary.unsupported} unsupported skipped`);
  }

  if (summary.fallback > 0) {
    parts.push(`${summary.fallback} used Sharp fallback`);
  }

  if (summary.failed > 0) {
    parts.push(`${summary.failed} failed`);
  }

  return parts.join(" · ") || "Nothing to compress";
}
