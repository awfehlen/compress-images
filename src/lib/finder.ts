import { getSelectedFinderItems } from "@raycast/api";
import { execFile } from "child_process";
import { promisify } from "util";
import { extname } from "path";
import { stat } from "fs/promises";

const execFileAsync = promisify(execFile);

const SUPPORTED_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".heic", ".heif", ".tiff", ".tif", ".avif"]);

const APPLESCRIPT = `
tell application "Finder"
  set selectedItems to selection
  set pathList to {}
  repeat with anItem in selectedItems
    try
      if class of anItem is document file then
        set end of pathList to POSIX path of (anItem as alias)
      end if
    end try
  end repeat
end tell
set AppleScript's text item delimiters to linefeed
return pathList as text
`;

export interface FinderSelectionResult {
  imagePaths: string[];
  unsupportedPaths: string[];
}

function isSupportedExtension(filePath: string): boolean {
  return SUPPORTED_EXTENSIONS.has(extname(filePath).toLowerCase());
}

async function getPathsViaAppleScript(): Promise<string[]> {
  const { stdout } = await execFileAsync("osascript", ["-e", APPLESCRIPT], {
    timeout: 10_000,
  });

  return stdout
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && line.startsWith("/"));
}

async function isRegularFile(filePath: string): Promise<boolean> {
  try {
    const info = await stat(filePath);
    return info.isFile();
  } catch {
    return false;
  }
}

export async function getSelectedImagePaths(): Promise<FinderSelectionResult> {
  let rawPaths: string[] = [];

  try {
    const items = await getSelectedFinderItems();
    rawPaths = items.map((item) => item.path);
  } catch {
    try {
      rawPaths = await getPathsViaAppleScript();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(
        `Could not read Finder selection. Select images in Finder and try again, or focus Finder before running. (${message})`,
      );
    }
  }

  const imagePaths: string[] = [];
  const unsupportedPaths: string[] = [];

  for (const filePath of rawPaths) {
    if (!(await isRegularFile(filePath))) {
      continue;
    }

    if (isSupportedExtension(filePath)) {
      imagePaths.push(filePath);
    } else {
      unsupportedPaths.push(filePath);
    }
  }

  return { imagePaths, unsupportedPaths };
}
