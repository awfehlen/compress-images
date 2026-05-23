import { stat, unlink } from "fs/promises";
import { extname } from "path";
import type { ResolvedPreferences } from "../utils/preference-values";
import { replaceIfBeneficial } from "./replace";
import type { CompressFileResult } from "./types";
import { compressJpegToTemp } from "./compress-jpeg";
import { compressPngToTemp } from "./compress-png";
import { compressWithSharp, sharpFormatForExtension } from "./compress-sharp";
import { tempPathFor } from "./temp-path";

type ImageKind = "jpeg" | "png" | "sharp";

function imageKindForExtension(ext: string): ImageKind | null {
  switch (ext) {
    case ".jpg":
    case ".jpeg":
      return "jpeg";
    case ".png":
      return "png";
    case ".webp":
    case ".avif":
    case ".tiff":
    case ".tif":
    case ".heic":
    case ".heif":
      return "sharp";
    default:
      return null;
  }
}

function usesCliTools(kind: ImageKind, prefs: ResolvedPreferences): boolean {
  if (prefs.compressionPreset === "fast") {
    return false;
  }
  return kind === "jpeg" || kind === "png";
}

async function compressToTemp(
  filePath: string,
  kind: ImageKind,
  prefs: ResolvedPreferences,
): Promise<{ outputPath: string; usedFallback: boolean }> {
  try {
    switch (kind) {
      case "jpeg":
        return await compressJpegToTemp(filePath, prefs);
      case "png":
        return await compressPngToTemp(filePath, prefs);
      case "sharp":
        return { outputPath: await compressWithSharp(filePath, prefs), usedFallback: false };
    }
  } catch {
    if (kind === "sharp") {
      throw new Error("Sharp compression failed");
    }
    const outputPath = await compressWithSharp(filePath, prefs);
    return { outputPath, usedFallback: true };
  }
}

export async function compressImageFile(filePath: string, prefs: ResolvedPreferences): Promise<CompressFileResult> {
  const ext = extname(filePath).toLowerCase();
  const kind = imageKindForExtension(ext);

  if (!kind) {
    return {
      path: filePath,
      outcome: "failed",
      originalSize: 0,
      compressedSize: 0,
      error: `Unsupported extension: ${ext}`,
    };
  }

  if (kind === "sharp" && !sharpFormatForExtension(ext)) {
    return {
      path: filePath,
      outcome: "failed",
      originalSize: 0,
      compressedSize: 0,
      error: `Unsupported extension: ${ext}`,
    };
  }

  const originalStat = await stat(filePath);
  const originalSize = originalStat.size;
  const tempPath = tempPathFor(filePath);

  try {
    const { outputPath, usedFallback } = await compressToTemp(filePath, kind, prefs);
    const compressedSize = (await stat(outputPath)).size;

    const outcome = await replaceIfBeneficial(filePath, outputPath, originalSize, compressedSize, prefs.alwaysReplace);

    return {
      path: filePath,
      outcome,
      originalSize,
      compressedSize: outcome === "replaced" ? compressedSize : originalSize,
      usedFallback,
    };
  } catch (error) {
    try {
      await unlink(tempPath);
    } catch {
      // ignore cleanup errors
    }

    const message = error instanceof Error ? error.message : String(error);
    return {
      path: filePath,
      outcome: "failed",
      originalSize,
      compressedSize: 0,
      error: message,
    };
  }
}

function concurrencyForPaths(paths: string[], prefs: ResolvedPreferences): number {
  const usesCli = paths.some((p) => {
    const kind = imageKindForExtension(extname(p).toLowerCase());
    return kind !== null && usesCliTools(kind, prefs);
  });
  return usesCli ? 2 : 4;
}

export async function compressImages(paths: string[], prefs: ResolvedPreferences): Promise<CompressFileResult[]> {
  const results: CompressFileResult[] = [];
  let index = 0;
  const concurrency = concurrencyForPaths(paths, prefs);

  async function worker(): Promise<void> {
    while (index < paths.length) {
      const current = paths[index];
      index += 1;
      results.push(await compressImageFile(current, prefs));
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, paths.length) }, () => worker());
  await Promise.all(workers);

  return results;
}
