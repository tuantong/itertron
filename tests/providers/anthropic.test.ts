import { describe, it, expect } from "vitest"
import { ProviderRegistry } from "../../src/providers/registry.js"
import { createAnthropicProvider } from "../../src/providers/anthropic.js"
import { createOpenAIProvider } from "../../src/providers/openai.js"

describe("ProviderRegistry", () => {
  it("resolves claude models to anthropic provider", () => {
    const registry = new ProviderRegistry()
    const anthropic = createAnthropicProvider("test-key")
    registry.register(anthropic)

    expect(registry.resolve("claude-opus-4-6")?.id).toBe("anthropic")
    expect(registry.resolve("claude-sonnet-4-6")?.id).toBe("anthropic")
    expect(registry.resolve("claude-haiku-4-5-20251001")?.id).toBe("anthropic")
  })

  it("returns undefined for unknown model IDs", () => {
    const registry = new ProviderRegistry()
    const anthropic = createAnthropicProvider("test-key")
    registry.register(anthropic)

    expect(registry.resolve("gpt-5.2")).toBeUndefined()
    expect(registry.resolve("unknown-model")).toBeUndefined()
    expect(registry.resolve("")).toBeUndefined()
  })

  it("resolves openai models to openai provider", () => {
    const registry = new ProviderRegistry()
    registry.register(createOpenAIProvider("test-key"))

    expect(registry.resolve("gpt-5.2")?.id).toBe("openai")
    expect(registry.resolve("gpt-4.1")?.id).toBe("openai")
    expect(registry.resolve("o3")?.id).toBe("openai")
    expect(registry.resolve("o4-mini")?.id).toBe("openai")
  })

  it("resolves to first matching provider when multiple registered", () => {
    const registry = new ProviderRegistry()
    registry.register(createAnthropicProvider("test-key"))
    registry.register(createOpenAIProvider("test-key"))

    expect(registry.resolve("claude-sonnet-4-6")?.id).toBe("anthropic")
    expect(registry.resolve("gpt-4.1")?.id).toBe("openai")
  })

  it("returns undefined for unknown model when multiple providers registered", () => {
    const registry = new ProviderRegistry()
    registry.register(createAnthropicProvider("test-key"))
    registry.register(createOpenAIProvider("test-key"))

    expect(registry.resolve("llama-3")).toBeUndefined()
  })

  it("all() returns all registered providers", () => {
    const registry = new ProviderRegistry()
    registry.register(createAnthropicProvider("test-key"))
    registry.register(createOpenAIProvider("test-key"))

    const all = registry.all()
    expect(all).toHaveLength(2)
    expect(all.map((p) => p.id)).toContain("anthropic")
    expect(all.map((p) => p.id)).toContain("openai")
  })
})

describe("createAnthropicProvider", () => {
  it("returns provider with correct id and name", () => {
    const provider = createAnthropicProvider("test-key")
    expect(provider.id).toBe("anthropic")
    expect(provider.name).toBe("Anthropic")
  })

  it("has expected models list", () => {
    const provider = createAnthropicProvider("test-key")
    expect(provider.models).toContain("claude-opus-4-6")
    expect(provider.models).toContain("claude-sonnet-4-6")
    expect(provider.models).toContain("claude-haiku-4-5-20251001")
  })

  it("exposes a stream function", () => {
    const provider = createAnthropicProvider("test-key")
    expect(typeof provider.stream).toBe("function")
  })
})

describe("createOpenAIProvider", () => {
  it("returns provider with correct id and name", () => {
    const provider = createOpenAIProvider("test-key")
    expect(provider.id).toBe("openai")
    expect(provider.name).toBe("OpenAI")
  })

  it("has expected models list", () => {
    const provider = createOpenAIProvider("test-key")
    expect(provider.models).toContain("gpt-*")
    expect(provider.models).toContain("o3")
    expect(provider.models).toContain("o4-mini")
  })

  it("exposes a stream function", () => {
    const provider = createOpenAIProvider("test-key")
    expect(typeof provider.stream).toBe("function")
  })
})
