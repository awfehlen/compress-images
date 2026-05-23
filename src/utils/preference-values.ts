export type PngCompressionMode = "lossless" | "maximum";
export type CompressionPreset = "fast" | "balanced" | "maximum";

export interface CompressPreferenceValues {
  jpegQuality: string;
  pngCompressionLevel: string;
  alwaysReplace: boolean;
  stripMetadata: boolean;
  pngCompressionMode: PngCompressionMode;
  pngQualityMin: string;
  pngQualityMax: string;
  compressionPreset: CompressionPreset;
}

export const DEFAULT_PREFERENCES: CompressPreferenceValues = {
  jpegQuality: "75",
  pngCompressionLevel: "9",
  alwaysReplace: false,
  stripMetadata: true,
  pngCompressionMode: "maximum",
  pngQualityMin: "70",
  pngQualityMax: "90",
  compressionPreset: "balanced",
};

function clampInt(value: string, min: number, max: number, fallback: number): number {
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, parsed));
}

export function oxipngLevelForPreset(preset: CompressionPreset): string {
  switch (preset) {
    case "fast":
      return "1";
    case "balanced":
      return "2";
    case "maximum":
      return "4";
    default:
      return "2";
  }
}

export function resolveCompressPreferences(prefs: CompressPreferenceValues): CompressPreferenceValues & {
  jpegQualityNum: number;
  pngCompressionLevelNum: number;
  pngQualityMinNum: number;
  pngQualityMaxNum: number;
} {
  const pngQualityMinNum = clampInt(prefs.pngQualityMin, 0, 100, 70);
  const pngQualityMaxNum = Math.max(pngQualityMinNum, clampInt(prefs.pngQualityMax, 0, 100, 90));

  return {
    ...prefs,
    jpegQualityNum: clampInt(prefs.jpegQuality, 1, 100, 75),
    pngCompressionLevelNum: clampInt(prefs.pngCompressionLevel, 0, 9, 9),
    pngQualityMinNum,
    pngQualityMaxNum,
  };
}

export type ResolvedPreferences = ReturnType<typeof resolveCompressPreferences>;
