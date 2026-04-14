import { describe, it, expect } from "vitest"
import { checkPermission, buildPermissionContext, type PermissionContext } from "../../src/permissions/engine.js"
import { matchRule, matchWildcard } from "../../src/permissions/rules.js"

// ──────────────────────────────────────────────
// matchWildcard
// ──────────────────────────────────────────────

describe("matchWildcard", () => {
  it("matches exact strings", () => {
    expect(matchWildcard("bash", "bash")).toBe(true)
    expect(matchWildcard("bash", "write")).toBe(false)
  })

  it("* matches zero or more characters", () => {
    expect(matchWildcard("git *", "git status")).toBe(true)
    expect(matchWildcard("git *", "git")).toBe(false)
    expect(matchWildcard("git *", "git ")).toBe(true)
    expect(matchWildcard("*", "anything")).toBe(true)
    expect(matchWildcard("*", "")).toBe(true)
  })

  it("? matches exactly one character", () => {
    expect(matchWildcard("ba?h", "bash")).toBe(true)
    expect(matchWildcard("ba?h", "bah")).toBe(false)
    expect(matchWildcard("ba?h", "baash")).toBe(false)
  })

  it("combined wildcards", () => {
    expect(matchWildcard("git *", "git commit -m 'hello'")).toBe(true)
    expect(matchWildcard("rm*", "rm -rf /")).toBe(true)
    expect(matchWildcard("rm*", "ls -la")).toBe(false)
  })

  it("is case-insensitive", () => {
    expect(matchWildcard("BASH", "bash")).toBe(true)
    expect(matchWildcard("bash", "BASH")).toBe(true)
  })
})

// ──────────────────────────────────────────────
// matchRule
// ──────────────────────────────────────────────

describe("matchRule", () => {
  it("matches when toolName and no ruleContent constraint", () => {
    expect(matchRule("Bash", undefined, { toolName: "Bash" })).toBe(true)
    expect(matchRule("Bash", "ls", { toolName: "Bash" })).toBe(true)
  })

  it("does not match when toolName differs", () => {
    expect(matchRule("Write", undefined, { toolName: "Bash" })).toBe(false)
  })

  it("wildcard toolName matches any tool", () => {
    expect(matchRule("Bash", undefined, { toolName: "*" })).toBe(true)
    expect(matchRule("Read", "some/path", { toolName: "*" })).toBe(true)
  })

  it("ruleContent pattern must match when present", () => {
    const rule = { toolName: "Bash", ruleContent: "git *" }
    expect(matchRule("Bash", "git status", rule)).toBe(true)
    expect(matchRule("Bash", "git commit -m 'msg'", rule)).toBe(true)
    expect(matchRule("Bash", "rm -rf /", rule)).toBe(false)
  })

  it("ruleContent rule does not match when no input provided", () => {
    const rule = { toolName: "Bash", ruleContent: "git *" }
    expect(matchRule("Bash", undefined, rule)).toBe(false)
  })
})

// ──────────────────────────────────────────────
// checkPermission — explicit rules
// ──────────────────────────────────────────────

describe("checkPermission — explicit rules", () => {
  it("allows a tool with an explicit allow rule", () => {
    const ctx: PermissionContext = {
      mode: "default",
      allowRules: [{ toolName: "Bash" }],
      denyRules: [],
      askRules: [],
    }
    const result = checkPermission("Bash", undefined, ctx)
    expect(result.behavior).toBe("allow")
  })

  it("denies a tool with an explicit deny rule", () => {
    const ctx: PermissionContext = {
      mode: "default",
      allowRules: [],
      denyRules: [{ toolName: "Bash" }],
      askRules: [],
    }
    const result = checkPermission("Bash", undefined, ctx)
    expect(result.behavior).toBe("deny")
  })

  it("deny takes priority over allow", () => {
    const ctx: PermissionContext = {
      mode: "bypassPermissions", // mode would allow, but deny rule should win
      allowRules: [{ toolName: "Bash" }],
      denyRules: [{ toolName: "Bash" }],
      askRules: [],
    }
    const result = checkPermission("Bash", undefined, ctx)
    expect(result.behavior).toBe("deny")
  })

  it("ask rule triggers ask behavior", () => {
    const ctx: PermissionContext = {
      mode: "bypassPermissions", // mode would allow, but ask rule should win
      allowRules: [],
      denyRules: [],
      askRules: [{ toolName: "Bash" }],
    }
    // ask rules are only checked after allow, but before mode defaults;
    // since allow list is empty, ask rule kicks in
    const result = checkPermission("Bash", undefined, ctx)
    expect(result.behavior).toBe("ask")
  })

  it("deny takes priority over ask", () => {
    const ctx: PermissionContext = {
      mode: "default",
      allowRules: [],
      denyRules: [{ toolName: "Bash" }],
      askRules: [{ toolName: "Bash" }],
    }
    const result = checkPermission("Bash", undefined, ctx)
    expect(result.behavior).toBe("deny")
  })
})

// ──────────────────────────────────────────────
// checkPermission — mode defaults
// ──────────────────────────────────────────────

describe("checkPermission — mode: default", () => {
  const ctx: PermissionContext = {
    mode: "default",
    allowRules: [],
    denyRules: [],
    askRules: [],
  }

  it("allows read-only tools", () => {
    expect(checkPermission("Read", undefined, ctx).behavior).toBe("allow")
    expect(checkPermission("Grep", undefined, ctx).behavior).toBe("allow")
    expect(checkPermission("Glob", undefined, ctx).behavior).toBe("allow")
  })

  it("asks for write tools", () => {
    expect(checkPermission("Bash", "ls", ctx).behavior).toBe("ask")
    expect(checkPermission("Write", undefined, ctx).behavior).toBe("ask")
    expect(checkPermission("Edit", undefined, ctx).behavior).toBe("ask")
  })

  it("asks for unknown tools", () => {
    expect(checkPermission("SomeMcpTool", undefined, ctx).behavior).toBe("ask")
  })
})

describe("checkPermission — mode: bypassPermissions", () => {
  const ctx: PermissionContext = {
    mode: "bypassPermissions",
    allowRules: [],
    denyRules: [],
    askRules: [],
  }

  it("allows everything when no rules match", () => {
    expect(checkPermission("Bash", "rm -rf /", ctx).behavior).toBe("allow")
    expect(checkPermission("Write", undefined, ctx).behavior).toBe("allow")
    expect(checkPermission("SomeTool", undefined, ctx).behavior).toBe("allow")
  })
})


describe("checkPermission — mode: plan", () => {
  const ctx: PermissionContext = {
    mode: "plan",
    allowRules: [],
    denyRules: [],
    askRules: [],
  }

  it("allows read-only tools", () => {
    expect(checkPermission("Read", undefined, ctx).behavior).toBe("allow")
    expect(checkPermission("Grep", undefined, ctx).behavior).toBe("allow")
    expect(checkPermission("WebSearch", undefined, ctx).behavior).toBe("allow")
  })

  it("denies write tools", () => {
    const r = checkPermission("Bash", "echo hi", ctx)
    expect(r.behavior).toBe("deny")
    expect(checkPermission("Write", undefined, ctx).behavior).toBe("deny")
    expect(checkPermission("Edit", undefined, ctx).behavior).toBe("deny")
  })

  it("asks for unknown tools", () => {
    expect(checkPermission("SomeMcpTool", undefined, ctx).behavior).toBe("ask")
  })
})

describe("checkPermission — mode: acceptEdits", () => {
  const ctx: PermissionContext = {
    mode: "acceptEdits",
    allowRules: [],
    denyRules: [],
    askRules: [],
  }

  it("allows read tools", () => {
    expect(checkPermission("Read", undefined, ctx).behavior).toBe("allow")
    expect(checkPermission("Glob", undefined, ctx).behavior).toBe("allow")
  })

  it("allows write tools", () => {
    expect(checkPermission("Bash", "ls", ctx).behavior).toBe("allow")
    expect(checkPermission("Write", undefined, ctx).behavior).toBe("allow")
    expect(checkPermission("Edit", undefined, ctx).behavior).toBe("allow")
  })

  it("asks for unknown tools", () => {
    expect(checkPermission("SomeMcpTool", undefined, ctx).behavior).toBe("ask")
  })
})

// ──────────────────────────────────────────────
// checkPermission — wildcard rules
// ──────────────────────────────────────────────

describe("checkPermission — wildcard rules", () => {
  it("wildcard allow rule matches all tools", () => {
    const ctx: PermissionContext = {
      mode: "default",
      allowRules: [{ toolName: "*" }],
      denyRules: [],
      askRules: [],
    }
    expect(checkPermission("Bash", "ls", ctx).behavior).toBe("allow")
    expect(checkPermission("Write", undefined, ctx).behavior).toBe("allow")
    expect(checkPermission("SomeTool", undefined, ctx).behavior).toBe("allow")
  })

  it("wildcard deny rule blocks all tools", () => {
    const ctx: PermissionContext = {
      mode: "bypassPermissions",
      allowRules: [],
      denyRules: [{ toolName: "*" }],
      askRules: [],
    }
    expect(checkPermission("Read", undefined, ctx).behavior).toBe("deny")
    expect(checkPermission("Bash", undefined, ctx).behavior).toBe("deny")
  })
})

// ──────────────────────────────────────────────
// checkPermission — ruleContent pattern matching
// ──────────────────────────────────────────────

describe("checkPermission — ruleContent pattern matching", () => {
  it("allows 'git *' but not 'rm -rf'", () => {
    const ctx: PermissionContext = {
      mode: "default",
      allowRules: [{ toolName: "Bash", ruleContent: "git *" }],
      denyRules: [],
      askRules: [],
    }

    expect(checkPermission("Bash", "git status", ctx).behavior).toBe("allow")
    expect(checkPermission("Bash", "git commit -m 'hello'", ctx).behavior).toBe("allow")
    // No allow rule matches "rm -rf /", falls through to mode default → ask
    expect(checkPermission("Bash", "rm -rf /", ctx).behavior).toBe("ask")
  })

  it("deny rule with content pattern only denies matching inputs", () => {
    const ctx: PermissionContext = {
      mode: "bypassPermissions",
      allowRules: [],
      denyRules: [{ toolName: "Bash", ruleContent: "rm*" }],
      askRules: [],
    }

    expect(checkPermission("Bash", "rm -rf /", ctx).behavior).toBe("deny")
    // Non-matching → falls through to mode → allow (bypassPermissions)
    expect(checkPermission("Bash", "ls -la", ctx).behavior).toBe("allow")
  })

  it("no ruleContent on rule matches all inputs for that tool", () => {
    const ctx: PermissionContext = {
      mode: "default",
      allowRules: [{ toolName: "Bash" }],
      denyRules: [],
      askRules: [],
    }
    expect(checkPermission("Bash", "anything here", ctx).behavior).toBe("allow")
    expect(checkPermission("Bash", undefined, ctx).behavior).toBe("allow")
  })
})

// ──────────────────────────────────────────────
// buildPermissionContext
// ──────────────────────────────────────────────

describe("buildPermissionContext", () => {
  it("builds context from config map", () => {
    const ctx = buildPermissionContext("default", {
      "*": "allow",
      Bash: "deny",
      Write: "ask",
    })

    expect(ctx.mode).toBe("default")
    expect(ctx.allowRules).toHaveLength(1)
    expect(ctx.allowRules[0].toolName).toBe("*")
    expect(ctx.denyRules).toHaveLength(1)
    expect(ctx.denyRules[0].toolName).toBe("Bash")
    expect(ctx.askRules).toHaveLength(1)
    expect(ctx.askRules[0].toolName).toBe("Write")
  })

  it("parses tool + content pattern from space-separated key", () => {
    const ctx = buildPermissionContext("default", {
      "Bash git *": "allow",
    })
    expect(ctx.allowRules[0].toolName).toBe("Bash")
    expect(ctx.allowRules[0].ruleContent).toBe("git *")
  })

  it("returns empty rule sets for empty config", () => {
    const ctx = buildPermissionContext("plan", {})
    expect(ctx.allowRules).toHaveLength(0)
    expect(ctx.denyRules).toHaveLength(0)
    expect(ctx.askRules).toHaveLength(0)
    expect(ctx.mode).toBe("plan")
  })

  it("config deny overrides mode allow in checkPermission", () => {
    const ctx = buildPermissionContext("bypassPermissions", { Bash: "deny" })
    expect(checkPermission("Bash", "anything", ctx).behavior).toBe("deny")
  })

  it("config allow overrides mode ask in checkPermission", () => {
    const ctx = buildPermissionContext("default", { Bash: "allow" })
    // default mode would ask for Bash, but config says allow
    expect(checkPermission("Bash", "ls", ctx).behavior).toBe("allow")
  })
})
