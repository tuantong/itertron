import { z } from "zod/v4"
import { checkPermission } from "../permissions/engine.js"
import type { PermissionContext } from "../permissions/engine.js"
import type { PermissionResult } from "../permissions/types.js"
import type { Tool, ToolContext, ToolResult } from "./types.js"

const inputSchema = z.object({
  notebook_path: z.string().describe("Path to the Jupyter notebook file"),
  cell_index: z.number().describe("Index of the cell to edit"),
  new_source: z.string().describe("The new source content for the cell"),
  cell_type: z.string().optional().describe("Cell type (code or markdown)"),
})

type Input = z.infer<typeof inputSchema>

export const NotebookEditTool: Tool<Input> = {
  name: "NotebookEdit",
  description: "Edit a cell in a Jupyter notebook.",
  inputSchema,
  shouldDefer: true,
  searchHint: "notebook jupyter ipynb cell edit",
  maxResultSizeChars: 50_000,

  async execute(args: Input, _ctx: ToolContext): Promise<ToolResult> {
    const fs = await import("node:fs")
    const path = await import("node:path")

    const resolved = path.resolve(args.notebook_path)
    let raw: string
    try {
      raw = fs.readFileSync(resolved, "utf-8")
    } catch {
      return { data: { error: `Cannot read notebook at '${resolved}'` } }
    }

    let notebook: any
    try {
      notebook = JSON.parse(raw)
    } catch {
      return { data: { error: `Invalid JSON in notebook '${resolved}'` } }
    }

    if (!notebook.cells || !Array.isArray(notebook.cells)) {
      return { data: { error: "Notebook has no cells array" } }
    }

    if (args.cell_index < 0 || args.cell_index >= notebook.cells.length) {
      return { data: { error: `Cell index ${args.cell_index} out of range (0-${notebook.cells.length - 1})` } }
    }

    const cell = notebook.cells[args.cell_index]
    // ipynb stores source as an array of lines
    cell.source = args.new_source.split("\n").map((line: string, i: number, arr: string[]) =>
      i < arr.length - 1 ? line + "\n" : line
    )
    if (args.cell_type) {
      cell.cell_type = args.cell_type
    }

    fs.writeFileSync(resolved, JSON.stringify(notebook, null, 1) + "\n", "utf-8")
    return { data: { notebook_path: resolved, cell_index: args.cell_index, updated: true } }
  },

  checkPermissions(args: Input, ctx: PermissionContext): PermissionResult {
    return checkPermission("NotebookEdit", args.notebook_path, ctx)
  },

  isConcurrencySafe(): boolean { return false },
  isReadOnly(): boolean { return false },
  executionTarget(): "inline" { return "inline" },
}
