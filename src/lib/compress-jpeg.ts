import { copyFile } from "fs/promises";
import { BinaryUnavailableError } from "./run-binary";
import { runBinary } from "./run-binary";
import { isBinaryAvailable } from "./binaries";
import type { ResolvedPreferences } from "../utils/preference-values";
import { compressWithSharp, pickSmallestOutput } from "./compress-sharp";
import { tempPathFor } from "./temp-path";

export async function compressJpegToTemp(
  filePath: string,
  prefs: ResolvedPreferences,
): Promise<{ outputPath: string; usedFallback: boolean }> {
  if (prefs.compressionPreset === "fast" || !isBinaryAvailable("jpegoptim")) {
    return { outputPath: await compressWithSharp(filePath, prefs), usedFallback: true };
  }

  const candidates: string[] = [];

  try {
    const jpegoptimOutput = tempPathFor(filePath);
    await copyFile(filePath, jpegoptimOutput);
    await runBinary("jpegoptim", [
      "--strip-all",
      "--all-progressive",
      `--max=${prefs.jpegQualityNum}`,
      "--force",
      jpegoptimOutput,
    ]);
    candidates.push(jpegoptimOutput);
  } catch (error) {
    if (error instanceof BinaryUnavailableError) {
      return { outputPath: await compressWithSharp(filePath, prefs), usedFallback: true };
    }
    throw error;
  }

  if (prefs.compressionPreset === "maximum") {
    try {
      const sharpOutput = await compressWithSharp(filePath, prefs);
      candidates.push(sharpOutput);
    } catch {
      // keep jpegoptim result only
    }
  }

  if (candidates.length === 1) {
    return { outputPath: candidates[0], usedFallback: false };
  }

  const { path } = await pickSmallestOutput(filePath, candidates);
  return { outputPath: path, usedFallback: false };
}
