import { describe, it, expect, beforeEach, afterEach } from "vitest"
import { createIsolatedWorkdir, cleanupIsolatedWorkdir } from "../../src/agents/isolation.js"
import { mkdirSync, rmSync, existsSync, writeFileSync } from "fs"
import { execSync } from "child_process"
import { join } from "path"
import { tmpdir } from "os"

describe("isolation", () => {
  describe("createIsolatedWorkdir — non-git (temp dir)", () => {
    let dir: string

    beforeEach(() => {
      dir = join(tmpdir(), `itertron-test-iso-${Date.now()}`)
      mkdirSync(dir, { recursive: true })
      writeFileSync(join(dir, "file.txt"), "hello")
    })

    afterEach(() => {
      rmSync(dir, { recursive: true, force: true })
    })

    it("creates a temp directory for non-git repos", async () => {
      const workdir = await createIsolatedWorkdir(dir, "test-slug")
      expect(workdir.isTempDir).toBe(true)
      expect(workdir.isWorktree).toBe(false)
      expect(existsSync(workdir.path)).toBe(true)
      expect(workdir.branch).toBeUndefined()
      await cleanupIsolatedWorkdir(workdir, false)
      expect(existsSync(workdir.path)).toBe(false)
    })

    it("always deletes temp dir on cleanup regardless of hasChanges", async () => {
      const workdir = await createIsolatedWorkdir(dir, "test-slug-2")
      const result = await cleanupIsolatedWorkdir(workdir, true)
      expect(result.kept).toBe(false)
      expect(existsSync(workdir.path)).toBe(false)
    })
  })

  describe("createIsolatedWorkdir — git repo (worktree)", () => {
    let dir: string

    beforeEach(() => {
      dir = join(tmpdir(), `itertron-test-git-${Date.now()}`)
      mkdirSync(dir, { recursive: true })
      execSync("git init && git commit --allow-empty -m 'init'", {
        cwd: dir,
        stdio: "ignore",
      })
    })

    afterEach(() => {
      try {
        execSync("git worktree prune", { cwd: dir, stdio: "ignore" })
      } catch {}
      rmSync(dir, { recursive: true, force: true })
    })

    it("creates a git worktree for git repos", async () => {
      const workdir = await createIsolatedWorkdir(dir, "test-wt")
      expect(workdir.isWorktree).toBe(true)
      expect(workdir.isTempDir).toBe(false)
      expect(workdir.branch).toBe("itertron/test-wt")
      expect(existsSync(workdir.path)).toBe(true)
      expect(workdir.headCommit).toBeTruthy()
      const result = await cleanupIsolatedWorkdir(workdir, false)
      expect(result.kept).toBe(false)
    })

    it("keeps worktree when hasChanges is true", async () => {
      const workdir = await createIsolatedWorkdir(dir, "test-wt-keep")
      writeFileSync(join(workdir.path, "new-file.txt"), "changes")
      const result = await cleanupIsolatedWorkdir(workdir, true)
      expect(result.kept).toBe(true)
      expect(existsSync(workdir.path)).toBe(true)
      execSync(`git worktree remove "${workdir.path}" --force`, { cwd: dir, stdio: "ignore" })
      try {
        execSync(`git branch -D "${workdir.branch}"`, { cwd: dir, stdio: "ignore" })
      } catch {}
    })
  })
})
