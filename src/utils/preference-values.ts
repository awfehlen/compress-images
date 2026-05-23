export interface CompressPreferenceValues {
  jpegQuality: string;
  pngCompressionLevel: string;
  alwaysReplace: boolean;
  stripMetadata: boolean;
}

export const DEFAULT_PREFERENCES: CompressPreferenceValues = {
  jpegQuality: "80",
  pngCompressionLevel: "9",
  alwaysReplace: false,
  stripMetadata: true,
};

function clampInt(value: string, min: number, max: number, fallback: number): number {
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, parsed));
}

export function resolveCompressPreferences(prefs: CompressPreferenceValues): CompressPreferenceValues & {
  jpegQualityNum: number;
  pngCompressionLevelNum: number;
} {
  return {
    ...prefs,
    jpegQualityNum: clampInt(prefs.jpegQuality, 1, 100, 80),
    pngCompressionLevelNum: clampInt(prefs.pngCompressionLevel, 0, 9, 9),
  };
}
