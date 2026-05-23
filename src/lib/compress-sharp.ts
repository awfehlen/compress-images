import sharp from "sharp";
import { copyFile, stat, unlink } from "fs/promises";
import { extname } from "path";
import type { ResolvedPreferences } from "../utils/preference-values";
import { tempPathFor } from "./temp-path";

type SharpFormat = "jpeg" | "png" | "webp" | "avif" | "tiff" | "heif";

export function sharpFormatForExtension(ext: string): SharpFormat | null {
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

async function buildPipeline(
  inputPath: string,
  format: SharpFormat,
  prefs: ResolvedPreferences,
): Promise<{ pipeline: sharp.Sharp; outputPath: string }> {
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
      throw new Error(`Unsupported format: ${format}`);
  }

  return { pipeline, outputPath };
}

export async function compressWithSharp(filePath: string, prefs: ResolvedPreferences): Promise<string> {
  const ext = extname(filePath).toLowerCase();
  const format = sharpFormatForExtension(ext);
  if (!format) {
    throw new Error(`Unsupported extension: ${ext}`);
  }

  const { pipeline, outputPath } = await buildPipeline(filePath, format, prefs);
  await pipeline.toFile(outputPath);
  return outputPath;
}

export async function pickSmallestOutput(
  originalPath: string,
  candidates: string[],
): Promise<{ path: string; size: number }> {
  let bestPath = candidates[0];
  let bestSize = (await stat(bestPath)).size;

  for (const candidate of candidates.slice(1)) {
    const size = (await stat(candidate)).size;
    if (size < bestSize) {
      bestSize = size;
      bestPath = candidate;
    }
  }

  for (const candidate of candidates) {
    if (candidate !== bestPath) {
      await unlink(candidate).catch(() => undefined);
    }
  }

  return { path: bestPath, size: bestSize };
}

export async function copyToTempOutput(originalPath: string): Promise<string> {
  const outputPath = tempPathFor(originalPath);
  await copyFile(originalPath, outputPath);
  return outputPath;
}
