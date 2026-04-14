#!/bin/bash
# CI helper: build the obfuscated JS bundle once (platform-independent).
# The bundle is then reused by all 6 platform-specific package jobs.
set -euo pipefail

source "$(dirname "$0")/node-version.sh"

mkdir -p dist

# Build bundle (esbuild + obfuscation)
node scripts/build.mjs

echo "==> Obfuscated bundle ready at dist/itertron.mjs"
