import { execSync } from "node:child_process"
import * as fs from "node:fs"
import * as path from "node:path"
import * as os from "node:os"

export interface ClipboardImage {
  base64: string
  mediaType: string
}

/**
 * Read an image from the system clipboard.
 * Returns null if clipboard doesn't contain an image.
 */
export function getImageFromClipboard(): ClipboardImage | null {
  const platform = process.platform

  if (platform === "darwin") {
    return getImageDarwin()
  } else if (platform === "linux") {
    return getImageLinux()
  } else if (platform === "win32") {
    return getImageWin32()
  }

  return null
}

function getImageDarwin(): ClipboardImage | null {
  const tmpFile = path.join(os.tmpdir(), `itertron_clipboard_${Date.now()}.png`)

  try {
    // Check if clipboard has image data
    execSync("osascript -e 'the clipboard as «class PNGf»'", { stdio: "pipe" })

    // Save clipboard image to temp file
    execSync(
      `osascript -e 'set png_data to (the clipboard as «class PNGf»)' ` +
        `-e 'set fp to open for access POSIX file "${tmpFile}" with write permission' ` +
        `-e 'write png_data to fp' -e 'close access fp'`,
      { stdio: "pipe" },
    )

    const buffer = fs.readFileSync(tmpFile)
    if (buffer.length === 0) return null

    return {
      base64: buffer.toString("base64"),
      mediaType: detectMediaType(buffer),
    }
  } catch {
    return null
  } finally {
    try {
      fs.unlinkSync(tmpFile)
    } catch {
      // ignore cleanup errors
    }
  }
}

function getImageLinux(): ClipboardImage | null {
  const tmpFile = path.join(os.tmpdir(), `itertron_clipboard_${Date.now()}.png`)

  try {
    // Try xclip first, then wl-paste (Wayland)
    try {
      execSync(`xclip -selection clipboard -t image/png -o > "${tmpFile}"`, { stdio: "pipe" })
    } catch {
      execSync(`wl-paste --type image/png > "${tmpFile}"`, { stdio: "pipe" })
    }

    const buffer = fs.readFileSync(tmpFile)
    if (buffer.length === 0) return null

    return {
      base64: buffer.toString("base64"),
      mediaType: detectMediaType(buffer),
    }
  } catch {
    return null
  } finally {
    try {
      fs.unlinkSync(tmpFile)
    } catch {
      // ignore cleanup errors
    }
  }
}

function getImageWin32(): ClipboardImage | null {
  const tmpFile = path.join(os.tmpdir(), `itertron_clipboard_${Date.now()}.png`)

  try {
    execSync(
      `powershell -NoProfile -Command "$img = Get-Clipboard -Format Image; if ($img) { $img.Save('${tmpFile.replace(/\\/g, "\\\\")}', [System.Drawing.Imaging.ImageFormat]::Png) }"`,
      { stdio: "pipe" },
    )

    const buffer = fs.readFileSync(tmpFile)
    if (buffer.length === 0) return null

    return {
      base64: buffer.toString("base64"),
      mediaType: "image/png",
    }
  } catch {
    return null
  } finally {
    try {
      fs.unlinkSync(tmpFile)
    } catch {
      // ignore cleanup errors
    }
  }
}

const IMAGE_EXT_RE = /\.(png|jpe?g|gif|webp|bmp)$/i

/**
 * Check if text looks like an image file path and read it.
 * Handles quoted paths, shell-escaped paths, and drag-and-drop paths.
 * Returns the image data + the cleaned path, or null.
 */
export function tryReadImageFromPath(text: string): (ClipboardImage & { path: string }) | null {
  // Strip outer quotes and whitespace
  let cleaned = text.trim()
  if (
    (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
    (cleaned.startsWith("'") && cleaned.endsWith("'"))
  ) {
    cleaned = cleaned.slice(1, -1)
  }
  // Remove shell escape backslashes (macOS drag-and-drop: "path\ with\ spaces.png")
  if (process.platform !== "win32") {
    cleaned = cleaned.replace(/\\(.)/g, "$1")
  }

  if (!IMAGE_EXT_RE.test(cleaned)) return null

  // Resolve relative paths
  const resolved = path.isAbsolute(cleaned) ? cleaned : path.resolve(cleaned)

  try {
    const buffer = fs.readFileSync(resolved)
    if (buffer.length === 0) return null

    return {
      base64: buffer.toString("base64"),
      mediaType: detectMediaType(buffer),
      path: resolved,
    }
  } catch {
    return null
  }
}

/**
 * Get the text content of the clipboard (file path from copied file).
 */
export function getClipboardText(): string | null {
  try {
    if (process.platform === "darwin") {
      return execSync("pbpaste", { stdio: ["pipe", "pipe", "pipe"], encoding: "utf8" }).trim()
    } else if (process.platform === "linux") {
      try {
        return execSync("xclip -selection clipboard -o", { stdio: ["pipe", "pipe", "pipe"], encoding: "utf8" }).trim()
      } catch {
        return execSync("wl-paste", { stdio: ["pipe", "pipe", "pipe"], encoding: "utf8" }).trim()
      }
    } else if (process.platform === "win32") {
      return execSync('powershell -NoProfile -Command "Get-Clipboard"', { stdio: ["pipe", "pipe", "pipe"], encoding: "utf8" }).trim()
    }
  } catch {
    // ignore
  }
  return null
}

/** Detect image media type from magic bytes */
function detectMediaType(buffer: Buffer): string {
  if (buffer[0] === 0x89 && buffer[1] === 0x50) return "image/png"
  if (buffer[0] === 0xff && buffer[1] === 0xd8) return "image/jpeg"
  if (buffer[0] === 0x47 && buffer[1] === 0x49) return "image/gif"
  if (buffer[0] === 0x52 && buffer[1] === 0x49) return "image/webp"
  return "image/png"
}
