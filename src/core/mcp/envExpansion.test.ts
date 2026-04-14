import { describe, it, expect } from "vitest"
import { expandEnvVars } from "./envExpansion.js"

describe("expandEnvVars", () => {
  it("expands ${VAR} from provided env map", () => {
    const result = expandEnvVars("${FOO}", { FOO: "bar" })
    expect(result.expanded).toBe("bar")
    expect(result.missingVars).toEqual([])
  })

  it("uses default value for ${VAR:-default}", () => {
    const result = expandEnvVars("${FOO:-hello}", {})
    expect(result.expanded).toBe("hello")
    expect(result.missingVars).toEqual([])
  })

  it("prefers env value over default", () => {
    const result = expandEnvVars("${FOO:-hello}", { FOO: "world" })
    expect(result.expanded).toBe("world")
    expect(result.missingVars).toEqual([])
  })

  it("tracks missing variables without defaults", () => {
    const result = expandEnvVars("${MISSING}", {})
    expect(result.expanded).toBe("${MISSING}")
    expect(result.missingVars).toEqual(["MISSING"])
  })

  it("handles multiple variables", () => {
    const result = expandEnvVars("${A} and ${B}", { A: "foo", B: "bar" })
    expect(result.expanded).toBe("foo and bar")
    expect(result.missingVars).toEqual([])
  })

  it("handles multiple variables with some missing", () => {
    const result = expandEnvVars("${A} and ${MISSING}", { A: "foo" })
    expect(result.expanded).toBe("foo and ${MISSING}")
    expect(result.missingVars).toEqual(["MISSING"])
  })

  it("handles string with no variables", () => {
    const result = expandEnvVars("no vars here", { FOO: "bar" })
    expect(result.expanded).toBe("no vars here")
    expect(result.missingVars).toEqual([])
  })

  it("handles empty string", () => {
    const result = expandEnvVars("", {})
    expect(result.expanded).toBe("")
    expect(result.missingVars).toEqual([])
  })

  it("preserves :- inside default values", () => {
    const result = expandEnvVars("${URL:-http://localhost:-3000}", {})
    expect(result.expanded).toBe("http://localhost:-3000")
    expect(result.missingVars).toEqual([])
  })

  it("does not add to missingVars when default is provided", () => {
    const result = expandEnvVars("${FOO:-default} ${BAR}", {})
    expect(result.expanded).toBe("default ${BAR}")
    expect(result.missingVars).toEqual(["BAR"])
  })

  it("handles undefined values in env map as missing", () => {
    const result = expandEnvVars("${FOO}", { FOO: undefined })
    expect(result.expanded).toBe("${FOO}")
    expect(result.missingVars).toEqual(["FOO"])
  })
})
