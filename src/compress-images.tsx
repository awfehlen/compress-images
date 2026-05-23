import { closeMainWindow, showHUD, showToast, Toast } from "@raycast/api";

async function showFailure(message: string): Promise<void> {
  await showToast({ style: Toast.Style.Failure, title: "Compress Images", message });
}
import { getSelectedImagePaths } from "./lib/finder";
import { compressImages } from "./lib/compress";
import { buildSuccessMessage, summarizeResults } from "./lib/summary";
import { getCompressPreferences } from "./utils/preferences";

export default async function Command() {
  await closeMainWindow();

  let imagePaths: string[];
  let unsupportedCount = 0;

  try {
    const selection = await getSelectedImagePaths();
    imagePaths = selection.imagePaths;
    unsupportedCount = selection.unsupportedPaths.length;
  } catch (error) {
    await showFailure(error instanceof Error ? error.message : String(error));
    return;
  }

  if (imagePaths.length === 0) {
    await showFailure(
      unsupportedCount > 0
        ? "No supported images selected. Supported: JPEG, PNG, WebP, HEIC, TIFF, AVIF."
        : "No images selected in Finder.",
    );
    return;
  }

  const toast = await showToast({
    style: Toast.Style.Animated,
    title: `Compressing ${imagePaths.length} image${imagePaths.length === 1 ? "" : "s"}…`,
  });

  const results = await compressImages(imagePaths, getCompressPreferences());
  const summary = summarizeResults(results, unsupportedCount);
  const message = buildSuccessMessage(summary);

  if (summary.replaced === 0 && summary.failed > 0) {
    toast.style = Toast.Style.Failure;
    toast.title = "Compression failed";
    toast.message = summary.errors[0] ?? message;
    return;
  }

  if (summary.failed > 0) {
    toast.style = Toast.Style.Animated;
    toast.title = "Compression finished with errors";
    toast.message = message;
    await showHUD(message);
    return;
  }

  toast.style = Toast.Style.Success;
  toast.title = "Compression complete";
  toast.message = message;
  await showHUD(message);
}
