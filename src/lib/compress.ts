import sharp from "sharp";
import { stat, unlink } from "fs/promises";
import { extname } from "path";
import { resolveCompressPreferences } from "../utils/preference-values";
import { replaceIfBeneficial } from "./replace";
import type { CompressFileResult } from "./types";

function tempPathFor(originalPath: string): string {
  const ext = extname(originalPath);
  const base = originalPath.slice(0, -ext.length);
  return `${base}.compress${ext}`;
}

type OutputFormat = "jpeg" | "png" | "webp" | "avif" | "tiff" | "heif";

function outputFormatForExtension(ext: string): OutputFormat | null {
  switch (ext) {
    case ".jpg":
    case ".jpeg":
      return "jpeg";
    case ".png":
      return "png";
    case ".webp":
      return "webp";
    case ".avif":
      return "avif";
    case ".tiff":
    case ".tif":
      return "tiff";
    case ".heic":
    case ".heif":
      return "heif";
    default:
      return null;
  }
}

type ResolvedPreferences = ReturnType<typeof resolveCompressPreferences>;

async function buildPipeline(
  inputPath: string,
  format: OutputFormat,
  prefs: ResolvedPreferences,
): Promise<{ pipeline: sharp.Sharp; outputPath: string }> {
  const ext = extname(inputPath).toLowerCase();
  const outputPath = tempPathFor(inputPath);

  let pipeline = sharp(inputPath, { failOn: "error" });
  if (!prefs.stripMetadata) {
    pipeline = pipeline.withMetadata();
  }

  switch (format) {
    case "jpeg":
      pipeline = pipeline.jpeg({ quality: prefs.jpegQualityNum, mozjpeg: true });
      break;
    case "png":
      pipeline = pipeline.png({
        compressionLevel: prefs.pngCompressionLevelNum,
        palette: true,
        effort: 10,
      });
      break;
    case "webp":
      pipeline = pipeline.webp({ quality: prefs.jpegQualityNum });
      break;
    case "avif":
      pipeline = pipeline.avif({ quality: prefs.jpegQualityNum });
      break;
    case "tiff":
      pipeline = pipeline.tiff({ quality: prefs.jpegQualityNum, compression: "lzw" });
      break;
    case "heif":
      pipeline = pipeline.heif({ quality: prefs.jpegQualityNum });
      break;
    default:
      throw new Error(`Unsupported format: ${ext}`);
  }

  return { pipeline, outputPath };
}

export async function compressImageFile(filePath: string, prefs: ResolvedPreferences): Promise<CompressFileResult> {
  const ext = extname(filePath).toLowerCase();
  const format = outputFormatForExtension(ext);

  if (!format) {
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
    const { pipeline, outputPath } = await buildPipeline(filePath, format, prefs);
    await pipeline.toFile(outputPath);

    const compressedStat = await stat(outputPath);
    const compressedSize = compressedStat.size;

    const outcome = await replaceIfBeneficial(filePath, outputPath, originalSize, compressedSize, prefs.alwaysReplace);

    return {
      path: filePath,
      outcome,
      originalSize,
      compressedSize: outcome === "replaced" ? compressedSize : originalSize,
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

const CONCURRENCY = 4;

export async function compressImages(paths: string[], prefs: ResolvedPreferences): Promise<CompressFileResult[]> {
  const results: CompressFileResult[] = [];
  let index = 0;

  async function worker(): Promise<void> {
    while (index < paths.length) {
      const current = paths[index];
      index += 1;
      results.push(await compressImageFile(current, prefs));
    }
  }

  const workers = Array.from({ length: Math.min(CONCURRENCY, paths.length) }, () => worker());
  await Promise.all(workers);

  return results;
}
