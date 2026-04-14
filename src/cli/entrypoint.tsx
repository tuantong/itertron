import React from "react"
import { render } from "ink"
import { REPL } from "./screens/REPL.js"
import { shutdownLocalLLM } from "../core.js"

function cleanup() {
  shutdownLocalLLM()
}

process.on("SIGINT", () => { cleanup(); process.exit(0) })
process.on("SIGTERM", () => { cleanup(); process.exit(0) })
process.on("exit", cleanup)

const args = process.argv.slice(2)
const initialPrompt = args.join(" ") || undefined
const { waitUntilExit } = render(<REPL initialPrompt={initialPrompt} />)
waitUntilExit().then(() => { cleanup(); process.exit(0) })
