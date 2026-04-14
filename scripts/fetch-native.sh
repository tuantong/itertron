#!/bin/bash
# Fetch prebuilt better-sqlite3 native addon for a target platform/arch.
# Usage: ./scripts/fetch-native.sh <os> <arch> <output-dir> [node-version]
#   os:   darwin | linux | win32
#   arch: arm64 | x64
set -euo pipefail

OS="${1:?Usage: fetch-native.sh <os> <arch> <output-dir> [node-version]}"
ARCH="${2:?Usage: fetch-native.sh <os> <arch> <output-dir> [node-version]}"
OUT_DIR="${3:?Usage: fetch-native.sh <os> <arch> <output-dir> [node-version]}"
NODE_VERSION="${4:-$(node -v)}"

# better-sqlite3 version — keep in sync with package.json
BS3_VERSION="12.6.2"

# Derive NODE_ABI from major version
# Node 22.x = ABI 127, Node 23.x = ABI 131, Node 24.x = ABI 135, Node 25.x = ABI 141
NODE_MAJOR="${NODE_VERSION#v}"
NODE_MAJOR="${NODE_MAJOR%%.*}"
case "$NODE_MAJOR" in
  22) NODE_ABI="127" ;;
  23) NODE_ABI="131" ;;
  24) NODE_ABI="135" ;;
  25) NODE_ABI="141" ;;
  *)  echo "Error: Unknown Node.js major version ${NODE_MAJOR} — add ABI mapping to fetch-native.sh"; exit 1 ;;
esac

# Use glibc variant for Linux (works on Ubuntu, Debian, Fedora, WSL1, WSL2, etc.)
# The musl variant only works on Alpine/musl-based distros.
PLATFORM="${OS}"

BASE_URL="https://github.com/WiseLibs/better-sqlite3/releases/download"
FILENAME="better-sqlite3-v${BS3_VERSION}-node-v${NODE_ABI}-${PLATFORM}-${ARCH}.tar.gz"
URL="${BASE_URL}/v${BS3_VERSION}/${FILENAME}"

echo "Downloading ${FILENAME}..."
mkdir -p "$OUT_DIR"

TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

curl --fail --silent --show-error --location --connect-timeout 30 --max-time 300 "$URL" -o "$TMP/addon.tar.gz"
tar -xzf "$TMP/addon.tar.gz" -C "$TMP"

cp "$TMP/build/Release/better_sqlite3.node" "$OUT_DIR/better_sqlite3.node"
echo "Saved to ${OUT_DIR}/better_sqlite3.node"
