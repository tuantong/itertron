// src/cli/screens/REPL.tsx
import React, { useState, useEffect } from "react"
import { Box, Text } from "ink"
import { createStore, createInitialAppState } from "../../core/index.js"
import type { AppState, Store, VendorId } from "../../core/index.js"
import { createCoreServices, type CoreServices } from "../../core.js"
import { StoreProvider } from "../state/context.js"
import { createCliAppState } from "../dispatch.js"
import { App } from "../components/App.js"
import { KeybindingSetup } from "../components/KeybindingSetup.js"
import { readModelsForVendor } from "../../config/vendor.js"

interface REPLProps {
  initialPrompt?: string
}

export function REPL({ initialPrompt }: REPLProps) {
  const [store] = useState<Store<AppState>>(() =>
    createStore<AppState>(createCliAppState(createInitialAppState())),
  )
  const [services, setServices] = useState<CoreServices | null>(null)
  const [bootError, setBootError] = useState<string | null>(null)

  useEffect(() => {
    createCoreServices({
      onStatus: (message) => {
        store.setState((s) => ({ ...s, statusMessage: message }))
      },
    })
      .then(async (svc) => {
        // Check for a persisted vendor choice from a previous session
        let vendor = svc.config.vendor
        let modelConfig = { ...svc.config.model }
        try {
          const saved = await svc.db.getSetting("app", "lastVendor")
          if (saved?.value && typeof saved.value === "string") {
            const savedVendor = saved.value as VendorId
            const models = readModelsForVendor(savedVendor)
            if (models.default) {
              vendor = savedVendor
              modelConfig = models
            }
          }
        } catch {
          // Ignore — use boot defaults
        }

        store.setState((s) => ({
          ...s,
          statusMessage: "",
          mainLoopModel: modelConfig.default,
          vendor,
          modelConfig,
          bootVendor: svc.config.vendor,
          bootModelConfig: { ...svc.config.model },
        }))
        setServices(svc)
      })
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : String(err)
        setBootError(msg)
      })
  }, [store])

  if (bootError) {
    return (
      <Box>
        <Text color="red">Failed to initialize: {bootError}</Text>
      </Box>
    )
  }

  return (
    <StoreProvider store={store}>
      <KeybindingSetup>
        <App services={services} initialPrompt={initialPrompt} />
      </KeybindingSetup>
    </StoreProvider>
  )
}
