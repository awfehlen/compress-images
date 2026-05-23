import { getPreferenceValues } from "@raycast/api";
import { DEFAULT_PREFERENCES, type CompressPreferenceValues, resolveCompressPreferences } from "./preference-values";

export type { CompressPreferenceValues as Preferences };

export function getCompressPreferences(): ReturnType<typeof resolveCompressPreferences> {
  const prefs = getPreferenceValues<CompressPreferenceValues>();
  return resolveCompressPreferences({ ...DEFAULT_PREFERENCES, ...prefs });
}
