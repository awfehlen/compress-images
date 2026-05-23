# Compress Images — Raycast Extension

Compress images selected in Finder locally. Uses **jpegoptim**, **pngquant**, **oxipng**, and **Sharp** — no cloud services, no ImageOptim CLI.

## Usage

1. Select one or more images in Finder.
2. Open Raycast and run **Compress Images**.
3. Press Enter — files are compressed in place (replaced only when smaller).

## Compression engines

| Format | Balanced / Maximum | Fast preset |
|--------|-------------------|-------------|
| JPEG | jpegoptim (+ Sharp on Maximum) | Sharp |
| PNG | pngquant → oxipng, or oxipng only (lossless mode) | Sharp |
| WebP, HEIC, AVIF, TIFF | Sharp | Sharp |

## Preferences

- **Compression Preset** — Fast (Sharp only), Balanced, or Maximum (slower, smaller files)
- **PNG Mode** — Maximum (pngquant + oxipng) or Lossless (oxipng only, exact colors)
- **JPEG / WebP Quality** — default 75
- **PNG Quality Min/Max** — pngquant range (default 70–90)
- **Always Replace** — replace even when larger
- **Strip Metadata** — remove EXIF (default on)

## Setup (development)

Requires Node.js 22+, Raycast, and **Homebrew** (one-time, to bundle arm64 binaries).

```bash
nvm use 22
npm install
npm run fetch-binaries   # downloads oxipng; extracts pngquant/jpegoptim from Homebrew bottles
npm run dev
```

Import in Raycast → Extensions → `+` → Import Extension.

`sharp` is external and synced via `npm run sync-deps` (runs automatically on `npm run dev`).

## Licenses

Bundled CLI tools include GPL-licensed **pngquant** and **jpegoptim**. Oxipng is MIT. For private local use this is fine; review licenses before redistributing.

## Privacy

All processing runs on your Mac. No network calls during compression.
