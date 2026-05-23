import { stat, unlink } from "fs/promises";
import { BinaryUnavailableError } from "./run-binary";
import { runBinary } from "./run-binary";
import { isBinaryAvailable } from "./binaries";
import { oxipngLevelForPreset, type ResolvedPreferences } from "../utils/preference-values";
import { compressWithSharp } from "./compress-sharp";
import { tempPathFor, tempPathWithSuffix } from "./temp-path";

async function oxipngToFile(source: string, destination: string, level: string): Promise<void> {
  await runBinary("oxipng", ["--strip", "safe", "-o", level, "--out", destination, source]);
}

export async function compressPngToTemp(
  filePath: string,
  prefs: ResolvedPreferences,
): Promise<{ outputPath: string; usedFallback: boolean }> {
  if (prefs.compressionPreset === "fast" || !isBinaryAvailable("oxipng")) {
    return { outputPath: await compressWithSharp(filePath, prefs), usedFallback: true };
  }

  const level = oxipngLevelForPreset(prefs.compressionPreset);
  const outputPath = tempPathFor(filePath);

  try {
    if (prefs.pngCompressionMode === "lossless") {
      await oxipngToFile(filePath, outputPath, level);
      return { outputPath, usedFallback: false };
    }

    return { outputPath: await compressPngMaximum(filePath, prefs, level), usedFallback: false };
  } catch (error) {
    if (error instanceof BinaryUnavailableError) {
      return { outputPath: await compressWithSharp(filePath, prefs), usedFallback: true };
    }
    throw error;
  }
}

async function compressPngMaximum(filePath: string, prefs: ResolvedPreferences, level: string): Promise<string> {
  const quantOutput = tempPathWithSuffix(filePath, "quant");
  const finalOutput = tempPathFor(filePath);

  let usedPngquant = false;

  if (isBinaryAvailable("pngquant")) {
    try {
      await runBinary("pngquant", [
        `--quality=${prefs.pngQualityMinNum}-${prefs.pngQualityMaxNum}`,
        "--skip-if-larger",
        "--force",
        "--output",
        quantOutput,
        filePath,
      ]);
      usedPngquant = true;
    } catch {
      await unlink(quantOutput).catch(() => undefined);
    }
  }

  const oxipngInput = usedPngquant ? quantOutput : filePath;
  await oxipngToFile(oxipngInput, finalOutput, level);

  if (usedPngquant) {
    await unlink(quantOutput).catch(() => undefined);
  }

  const originalSize = (await stat(filePath)).size;
  const finalSize = (await stat(finalOutput)).size;

  if (finalSize >= originalSize) {
    const losslessOnly = tempPathWithSuffix(filePath, "oxi");
    await oxipngToFile(filePath, losslessOnly, level);
    const losslessSize = (await stat(losslessOnly)).size;
    if (losslessSize < finalSize) {
      await unlink(finalOutput).catch(() => undefined);
      return losslessOnly;
    }
    await unlink(losslessOnly).catch(() => undefined);
  }

  return finalOutput;
}
