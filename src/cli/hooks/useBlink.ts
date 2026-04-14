import { useState, useEffect } from 'react'

const DEFAULT_INTERVAL = 600

/**
 * Synchronized blink animation hook.
 * Returns whether the element should be visible in the current blink phase.
 */
export function useBlink(enabled: boolean, intervalMs: number = DEFAULT_INTERVAL): boolean {
  const [visible, setVisible] = useState(true)

  useEffect(() => {
    if (!enabled) {
      setVisible(true)
      return
    }

    const id = setInterval(() => {
      setVisible((v) => !v)
    }, intervalMs)

    return () => clearInterval(id)
  }, [enabled, intervalMs])

  return enabled ? visible : true
}
