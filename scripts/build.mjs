// scripts/build.mjs
import * as path from "node:path"
import * as fs from "node:fs"
import { fileURLToPath } from "node:url"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, "..")

const esbuild = await import("esbuild")

// Plugin to stub packages that cannot be bundled:
//   - react-devtools-core: dev-only, guarded by process.env.DEV
//   - bindings: used by better-sqlite3 to locate the native .node file;
//     db.ts always passes the `nativeBinding` path explicitly, so bindings()
//     is never actually called. Stubbing it avoids bundling the complex bindings
//     search logic which tries to walk the filesystem at require() time.
//   - file-uri-to-path: only used by the bindings stub
const stubIncompatiblePlugin = {
  name: "stub-incompatible",
  setup(build) {
    build.onResolve({ filter: /^react-devtools-core$/ }, () => ({
      path: "react-devtools-core-stub",
      namespace: "stub",
    }))
    build.onResolve({ filter: /^bindings$/ }, () => ({
      path: "bindings-stub",
      namespace: "stub",
    }))
    build.onResolve({ filter: /^file-uri-to-path$/ }, () => ({
      path: "file-uri-to-path-stub",
      namespace: "stub",
    }))
    build.onLoad({ filter: /.*/, namespace: "stub" }, (args) => {
      if (args.path === "react-devtools-core-stub") {
        return {
          contents: "export default { initialize() {}, connectToDevTools() {} }",
          loader: "js",
        }
      }
      if (args.path === "bindings-stub") {
        return {
          contents:
            'module.exports = function bindings(name) { throw new Error("bindings() is not available — pass nativeBinding option to Database()") };',
          loader: "js",
        }
      }
      if (args.path === "file-uri-to-path-stub") {
        return {
          contents:
            'module.exports = function fileUriToPath(uri) { return uri.replace(/^file:\\/\\//, ""); };',
          loader: "js",
        }
      }
    })
  },
}

// ── ESM bundle ──────────────────────────────────────────────────────────────
//
// The bundle includes better-sqlite3's JS wrapper so that the app can load
// entirely from a single JS file without needing to resolve 'better-sqlite3'
// from the filesystem.
//
// The banner injects a require() shim for CJS modules wrapped by esbuild
// (e.g. signal-exit requires "assert"). createRequire needs a file: URL.

await esbuild.build({
  entryPoints: [path.join(rootDir, "src/cli/entrypoint.tsx")],
  bundle: true,
  platform: "node",
  target: "node22",
  format: "esm",
  mainFields: ["module", "main"],
  outfile: path.join(rootDir, "dist/itertron.mjs"),
  minify: true,
  sourcemap: false,
  external: [],
  plugins: [stubIncompatiblePlugin],
  jsx: "automatic",
  jsxImportSource: "react",
  define: {
    "process.env.NODE_ENV": '"production"',
    "process.env.DEV": '"false"',
    "__APP_VERSION__": JSON.stringify(JSON.parse(fs.readFileSync(path.join(rootDir, "package.json"), "utf8")).version),
    // Compile-time feature gates (override via env: FEATURE_MEMORY_ARCH=true)
    "__FEATURE_MEMORY_ARCH__": process.env.FEATURE_MEMORY_ARCH ?? "false",
    "__FEATURE_AUTO_DREAM__": process.env.FEATURE_AUTO_DREAM ?? "false",
    // User type gating (override via env: USER_TYPE=dev)
    "__USER_TYPE__": JSON.stringify(process.env.USER_TYPE ?? "user"),
  },
  banner: {
    js: [
      "// Itertron - https://itertron.com",
      "import{createRequire as __cjsCreateReq}from'module';",
      "import{pathToFileURL as __pathToURL}from'url';",
      "let require;try{require=__cjsCreateReq(import.meta.url)}catch{require=__cjsCreateReq(__pathToURL(process.execPath))}",
    ].join("\n"),
  },
  logLevel: "info",
})

console.log("Bundle written to dist/itertron.mjs")

// ── Obfuscation ─────────────────────────────────────────────────────────────
//
// Apply javascript-obfuscator to the minified bundle for source code protection.
// This adds control flow flattening, string encryption, and dead code injection,
// making reverse engineering significantly harder.

const JavaScriptObfuscator = (await import("javascript-obfuscator")).default
const obfuscate = JavaScriptObfuscator.obfuscate.bind(JavaScriptObfuscator)
const bundlePath = path.join(rootDir, "dist/itertron.mjs")
const code = fs.readFileSync(bundlePath, "utf8")

console.log("Obfuscating bundle...")
const result = obfuscate(code, {
  compact: true,
  controlFlowFlattening: false,
  deadCodeInjection: false,
  stringArray: true,
  stringArrayEncoding: ["base64"],
  stringArrayThreshold: 0.5,
  splitStrings: false,
  identifierNamesGenerator: "hexadecimal",
  renameGlobals: false,
  selfDefending: false,
  target: "node",
  sourceMap: false,
})

fs.mkdirSync(path.dirname(bundlePath), { recursive: true })
fs.writeFileSync(bundlePath, result.getObfuscatedCode())
console.log("Obfuscation complete")
