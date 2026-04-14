import { resolveEnv, applyModelDefaults } from "../utils/env.js"
import type { VendorId, ModelTierConfig } from "../core/state/AppState.js"

/**
 * Read model tiers for a vendor from env vars.
 * Merges .env (if it exists) with process.env — same precedence
 * as resolveConfig, so this works in dev and production.
 *
 * Defaults for all vendors (including local) are applied by
 * applyModelDefaults() in env.ts.
 */
export function readModelsForVendor(vendor: VendorId): ModelTierConfig {
  let env: Record<string, string | undefined>
  try {
    const resolved = resolveEnv("dev")
    // If requesting a different vendor than what's in env,
    // resolveEnv won't have applied that vendor's defaults — do it explicitly.
    if (resolved["LLM_VENDOR"] !== vendor) {
      const vendorEnv: Record<string, string> = { ...resolved, LLM_VENDOR: vendor }
      applyModelDefaults(vendorEnv)
      env = { ...vendorEnv, ...process.env }
    } else {
      env = { ...resolved, ...process.env }
    }
  } catch {
    env = { ...process.env }
  }
  const vUpper = vendor.toUpperCase()
  const result: ModelTierConfig = { default: "", large: "", medium: "", small: "" }

  for (const tier of ["DEFAULT", "LARGE", "MEDIUM", "SMALL"] as const) {
    const key = tier.toLowerCase() as keyof ModelTierConfig
    result[key] = env[`ITERTRON_${vUpper}_MODEL_${tier}`] ?? ""
  }

  return result
}
