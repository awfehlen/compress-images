# Compress Images — Raycast Extension

Compress images selected in Finder locally with [Sharp](https://sharp.pixelplumbing.com). Replaces originals only when the compressed file is smaller (configurable).

## Usage

1. Select one or more images in Finder.
2. Open Raycast and run **Compress Images**.
3. Press Enter — files are compressed in place.

## Supported formats

JPEG, PNG, WebP, HEIC, HEIF, TIFF, AVIF

## Finder selection

Raycast reads the Finder selection via `getSelectedFinderItems()`, with an AppleScript fallback when Finder is not the frontmost app. If both fail, focus Finder, keep your selection, and run the command again.

## Preferences

- **JPEG / WebP Quality** — 1–100 (default: 80)
- **PNG Compression Level** — 0–9 (default: 9)
- **Always Replace** — replace originals even when larger
- **Strip Metadata** — remove EXIF and similar metadata (default: on)

## Development

Requires Node.js 22+ and [Raycast](https://raycast.com).

```bash
nvm use 22
npm install
npm run dev
```

`sharp` is marked as an `external` dependency in `package.json` so Raycast does not bundle its native binaries (which causes the "Could not load the sharp module using the darwin-arm64 runtime" error). After `npm install`, restart development mode (`npm run dev`) and reload the extension in Raycast.

Import the extension in Raycast → Extensions → `+` → Import Extension → select this folder.

## Privacy

All processing runs on your Mac. No network requests.
