import { execSync } from "child_process"
import { existsSync, mkdirSync, cpSync, rmSync } from "fs"
import { mkdtemp } from "fs/promises"
import { join } from "path"
import { tmpdir, homedir } from "os"

export interface IsolatedWorkdir {
  path: string
  branch?: string
  isWorktree: boolean
  isTempDir: boolean
  headCommit?: string
  parentDir: string
}

export async function createIsolatedWorkdir(
  directory: string,
  slug: string,
): Promise<IsolatedWorkdir> {
  const isGit = isGitRepo(directory)
  if (isGit) {
    return createWorktree(directory, slug)
  }
  return createTempDir(directory, slug)
}

export async function cleanupIsolatedWorkdir(
  workdir: IsolatedWorkdir,
  hasChanges: boolean,
): Promise<{ kept: boolean; reason: string }> {
  if (workdir.isTempDir) {
    rmSync(workdir.path, { recursive: true, force: true })
    return { kept: false, reason: "temp dir cleaned up" }
  }

  if (workdir.isWorktree) {
    if (hasChanges) {
      return {
        kept: true,
        reason: `worktree has changes at ${workdir.path} on branch ${workdir.branch}`,
      }
    }

    try {
      execSync(`git worktree remove "${workdir.path}"`, {
        cwd: workdir.parentDir,
        stdio: "ignore",
      })
    } catch {
      rmSync(workdir.path, { recursive: true, force: true })
      execSync("git worktree prune", { cwd: workdir.parentDir, stdio: "ignore" })
    }

    if (workdir.branch) {
      try {
        execSync(`git branch -d "${workdir.branch}"`, {
          cwd: workdir.parentDir,
          stdio: "ignore",
        })
      } catch {}
    }

    return { kept: false, reason: "no changes, worktree removed" }
  }

  return { kept: false, reason: "nothing to clean up" }
}

function isGitRepo(directory: string): boolean {
  try {
    execSync("git rev-parse --git-dir", { cwd: directory, stdio: "ignore" })
    return true
  } catch {
    return false
  }
}

function createWorktree(directory: string, slug: string): IsolatedWorkdir {
  const worktreeBase = join(homedir(), ".config", "itertron", "worktrees")
  mkdirSync(worktreeBase, { recursive: true })

  const worktreePath = join(worktreeBase, slug)
  const branch = `itertron/${slug}`

  const headCommit = execSync("git rev-parse HEAD", {
    cwd: directory,
    encoding: "utf8",
  }).trim()

  execSync(`git worktree add "${worktreePath}" -b "${branch}"`, {
    cwd: directory,
    stdio: "ignore",
  })

  return {
    path: worktreePath,
    branch,
    isWorktree: true,
    isTempDir: false,
    headCommit,
    parentDir: directory,
  }
}

async function createTempDir(directory: string, slug: string): Promise<IsolatedWorkdir> {
  const tempPath = await mkdtemp(join(tmpdir(), `itertron-${slug}-`))

  cpSync(directory, tempPath, {
    recursive: true,
    filter: (src) => {
      const name = src.split("/").pop() ?? ""
      return name !== "node_modules" && name !== ".git"
    },
  })

  return {
    path: tempPath,
    isWorktree: false,
    isTempDir: true,
    parentDir: directory,
  }
}
