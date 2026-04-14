import path from "path"
import fs from "fs"

/**
 * Returns the shell to use for execSync/exec.
 * On Windows, uses PowerShell for better command compatibility.
 * On other platforms, returns undefined (system default bash/sh).
 */
export function resolveShell(): string | undefined {
  if (process.platform !== "win32") return undefined

  // On Windows, use cmd.exe — PowerShell has ~500ms+ startup overhead per invocation
  // which compounds across multiple execSync calls and is especially slow on ARM.
  return "cmd.exe"
}

/**
 * Returns the git executable path for git operations specifically.
 * On Windows, this uses MinGit if available, falls back to system git.
 * On other platforms, returns "git" (system default).
 */
export function resolveGitShell(): string | undefined {
  if (process.platform !== "win32") return undefined

  const home = process.env.ITERTRON_HOME
    ?? (process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, "itertron") : "")

  if (home) {
    const gitDir = path.join(home, "mingit")
    const gitPath = path.join(gitDir, "cmd", "git.exe")

    if (fs.existsSync(gitPath)) {
      return gitPath
    }
  }

  // Fallback to system git
  return undefined
}
