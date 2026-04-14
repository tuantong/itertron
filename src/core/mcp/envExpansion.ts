/**
 * Expands environment variable references in a string.
 *
 * Supports:
 *   ${VAR}          — replaced with env[VAR], or left as-is and added to missingVars
 *   ${VAR:-default} — replaced with env[VAR] if set, otherwise with the default value
 *
 * The default value is split only on the first ":-", so defaults may themselves
 * contain ":-" (e.g. "${URL:-http://localhost:-3000}" → "http://localhost:-3000").
 *
 * Uses the provided env map (not process.env) for testability and Worker compatibility.
 */
export function expandEnvVars(
  value: string,
  env: Record<string, string | undefined>,
): { expanded: string; missingVars: string[] } {
  const missingVars: string[] = []

  const expanded = value.replace(/\$\{([^}]+)\}/g, (_match, inner: string) => {
    // Split on the first ":-" only
    const separatorIndex = inner.indexOf(":-")
    if (separatorIndex !== -1) {
      const varName = inner.slice(0, separatorIndex)
      const defaultValue = inner.slice(separatorIndex + 2)
      const envValue = env[varName]
      return envValue !== undefined ? envValue : defaultValue
    }

    // No default — use env value or leave as-is and record as missing
    const varName = inner
    const envValue = env[varName]
    if (envValue !== undefined) {
      return envValue
    }
    missingVars.push(varName)
    return _match
  })

  return { expanded, missingVars }
}
