import { existsSync, mkdirSync } from "node:fs"
import { spawn } from "node:child_process"
import * as path from "node:path"
import * as os from "node:os"

export interface LocalModelCheckResult {
  ready: boolean
  /** Default model name to pre-fill in the download prompt */
  defaultModel: string
  /** "mlx" or "gguf" */
  format: "mlx" | "gguf"
}

/** GGUF download base (unsloth mirrors on HuggingFace). */
const GGUF_BASE = "https://huggingface.co/unsloth"

/**
 * Check whether a local model file is present on disk.
 * Returns the default model name and format for the current platform.
 */
export function checkLocalModelReady(): LocalModelCheckResult {
  const platform = process.platform
  const home = os.homedir()

  if (platform === "darwin") {
    const model = "mlx-community/Qwen3.5-4B-4bit"
    const cacheDir = path.join(home, ".cache", "huggingface", "hub")
    const hfDir = path.join(cacheDir, `models--${model.replace("/", "--")}`)
    return { ready: existsSync(hfDir), defaultModel: model, format: "mlx" }
  }

  // Windows / Linux — GGUF
  const defaultModel = "Qwen3.5-4B-Q4_0"
  const modelFile = `${defaultModel}.gguf`
  const modelPath =
    platform === "win32"
      ? path.join(process.env.LOCALAPPDATA ?? "", "itertron", "models", modelFile)
      : path.join(home, ".itertron", "models", modelFile)

  return { ready: existsSync(modelPath), defaultModel, format: "gguf" }
}

export interface DownloadProgress {
  status: "downloading" | "done" | "error"
  message: string
}

/**
 * Download a local model. Calls `onProgress` with status updates.
 *
 * - MLX (macOS): runs `python3 -c "from mlx_lm import load; load('<model>')"` which
 *   caches the model weights in ~/.cache/huggingface/.
 * - GGUF (Linux/Windows): runs `curl` to download the .gguf file into the models dir.
 */
export function downloadLocalModel(
  modelName: string,
  format: "mlx" | "gguf",
  onProgress: (p: DownloadProgress) => void,
): void {
  if (format === "mlx") {
    downloadMlxModel(modelName, onProgress)
  } else {
    downloadGgufModel(modelName, onProgress)
  }
}

function downloadMlxModel(model: string, onProgress: (p: DownloadProgress) => void): void {
  const home = os.homedir()
  const venvPython = path.join(home, ".itertron", "bin", "mlx-venv", "bin", "python3")
  const pythonBin = existsSync(venvPython) ? venvPython : "python3"

  onProgress({ status: "downloading", message: `Downloading MLX model ${model}...` })

  const child = spawn(pythonBin, ["-c", `from mlx_lm import load; load('${model}')`], {
    stdio: ["ignore", "pipe", "pipe"],
  })

  let stderr = ""
  child.stderr?.on("data", (chunk: Buffer) => {
    stderr += chunk.toString()
    // HuggingFace hub shows progress lines on stderr
    const lines = stderr.split("\n")
    const last = lines.filter((l) => l.trim()).pop()
    if (last) {
      onProgress({ status: "downloading", message: last.slice(0, 80) })
    }
  })

  child.on("close", (code) => {
    if (code === 0) {
      onProgress({ status: "done", message: `Model ${model} downloaded successfully.` })
    } else {
      onProgress({
        status: "error",
        message: `Download failed (exit ${code}). Is mlx-lm installed?`,
      })
    }
  })

  child.on("error", (err) => {
    onProgress({ status: "error", message: `Failed to start download: ${err.message}` })
  })
}

function downloadGgufModel(model: string, onProgress: (p: DownloadProgress) => void): void {
  const home = os.homedir()
  const platform = process.platform
  const modelFile = `${model}.gguf`
  // e.g. Qwen3.5-4B-Q4_0 → Qwen3.5-4B-GGUF
  const repoName = model.replace(/-Q\d.*$/, "-GGUF")
  const url = `${GGUF_BASE}/${repoName}/resolve/main/${modelFile}`

  const modelsDir =
    platform === "win32"
      ? path.join(process.env.LOCALAPPDATA ?? "", "itertron", "models")
      : path.join(home, ".itertron", "models")

  mkdirSync(modelsDir, { recursive: true })
  const modelPath = path.join(modelsDir, modelFile)

  onProgress({ status: "downloading", message: `Downloading ${modelFile}...` })

  const child = spawn("curl", ["-fSL", "-C", "-", "-o", modelPath, url], {
    stdio: ["ignore", "pipe", "pipe"],
  })

  child.stderr?.on("data", (chunk: Buffer) => {
    // curl progress output goes to stderr
    const line = chunk.toString().trim()
    if (line) {
      onProgress({ status: "downloading", message: line.slice(0, 80) })
    }
  })

  child.on("close", (code) => {
    if (code === 0) {
      onProgress({ status: "done", message: `Model ${modelFile} downloaded to ${modelsDir}` })
    } else {
      onProgress({ status: "error", message: `Download failed (curl exit ${code}).` })
    }
  })

  child.on("error", (err) => {
    onProgress({ status: "error", message: `Failed to start curl: ${err.message}` })
  })
}
