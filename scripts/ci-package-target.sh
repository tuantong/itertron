#!/bin/bash
# CI helper: package a single target using pre-built obfuscated bundle from bundle stage.
# Usage: ci-package-target.sh <os> <arch>
set -euo pipefail

source "$(dirname "$0")/node-version.sh"

OS="${1:?}"
ARCH="${2:?}"
IS_WINDOWS=$( [ "$OS" = "win32" ] && echo 1 || echo 0 )

# Use a job-specific temp directory to avoid races between concurrent shell executor jobs
WORK_DIR=$(mktemp -d)
trap 'rm -rf "$WORK_DIR"' EXIT

echo "==> Packaging itertron for ${OS}-${ARCH}..."
PKG_DIR="${WORK_DIR}/pkg"
mkdir -p "$PKG_DIR"

# 1. Download target Node.js binary
if [ "$OS" = "linux" ]; then
  NODE_URL="https://nodejs.org/dist/${NODE_VERSION}/node-${NODE_VERSION}-linux-${ARCH}.tar.gz"
  echo "   => Downloading Node.js ${NODE_VERSION} for linux-${ARCH}..."
  curl --fail --silent --show-error --location --connect-timeout 30 --max-time 300 "$NODE_URL" -o "$WORK_DIR/node-target.tar.gz"
  tar -xzf "$WORK_DIR/node-target.tar.gz" -C "$WORK_DIR"
  cp "$WORK_DIR/node-${NODE_VERSION}-linux-${ARCH}/bin/node" "$PKG_DIR/node"
elif [ "$OS" = "win32" ]; then
  NODE_URL="https://nodejs.org/dist/${NODE_VERSION}/node-${NODE_VERSION}-win-${ARCH}.zip"
  echo "   => Downloading Node.js ${NODE_VERSION} for win-${ARCH}..."
  curl --fail --silent --show-error --location --connect-timeout 30 --max-time 300 "$NODE_URL" -o "$WORK_DIR/node-target.zip"
  unzip -q "$WORK_DIR/node-target.zip" -d "$WORK_DIR/node-target"
  cp "$WORK_DIR/node-target/node-${NODE_VERSION}-win-${ARCH}/node.exe" "$PKG_DIR/node.exe"
else
  NODE_URL="https://nodejs.org/dist/${NODE_VERSION}/node-${NODE_VERSION}-darwin-${ARCH}.tar.gz"
  echo "   => Downloading Node.js ${NODE_VERSION} for darwin-${ARCH}..."
  curl --fail --silent --show-error --location --connect-timeout 30 --max-time 300 "$NODE_URL" -o "$WORK_DIR/node-target.tar.gz"
  tar -xzf "$WORK_DIR/node-target.tar.gz" -C "$WORK_DIR"
  cp "$WORK_DIR/node-${NODE_VERSION}-darwin-${ARCH}/bin/node" "$PKG_DIR/node"
fi

# 2. Copy obfuscated bundle (pre-built from bundle stage)
echo "   => Copying obfuscated bundle..."
cp dist/itertron.mjs "$PKG_DIR/itertron.mjs"

# 3. Fetch native addon
echo "   => Fetching better-sqlite3 native addon for ${OS}-${ARCH}..."
./scripts/fetch-native.sh "$OS" "$ARCH" "$PKG_DIR" "$NODE_VERSION"

# 4. Create launcher script
if [ "$IS_WINDOWS" = "1" ]; then
  echo "   => Creating Windows launcher..."
  cat > "$PKG_DIR/itertron.cmd" <<'LAUNCHER'
@echo off
"%~dp0node.exe" "%~dp0itertron.mjs" %*
LAUNCHER
else
  echo "   => Creating launcher script..."
  cat > "$PKG_DIR/itertron" <<'LAUNCHER'
#!/bin/sh
DIR="$(cd "$(dirname "$0")" && pwd)"
exec "$DIR/node" "$DIR/itertron.mjs" "$@"
LAUNCHER
  chmod +x "$PKG_DIR/itertron"
  chmod +x "$PKG_DIR/node"
fi

# 5. Package
echo "   => Creating archive..."
mkdir -p dist/artifacts
ARCHIVE_NAME="itertron-${OS}-${ARCH}"

if [ "$IS_WINDOWS" = "1" ]; then
  cd "$PKG_DIR" && zip -j "${OLDPWD}/dist/artifacts/${ARCHIVE_NAME}.zip" node.exe itertron.mjs itertron.cmd better_sqlite3.node && cd "$OLDPWD"
else
  tar -czf "dist/artifacts/${ARCHIVE_NAME}.tar.gz" -C "$PKG_DIR" itertron node itertron.mjs better_sqlite3.node
fi

echo "==> Done: ${OS}-${ARCH}"
