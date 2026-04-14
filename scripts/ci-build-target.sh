#!/bin/bash
# CI helper: build a single target (standalone — bundles + packages in one step)
# Usage: ci-build-target.sh <os> <arch>
set -euo pipefail

source "$(dirname "$0")/node-version.sh"

OS="${1:?}"
ARCH="${2:?}"
IS_WINDOWS=$( [ "$OS" = "win32" ] && echo 1 || echo 0 )

TMP_DIR=$(mktemp -d)
trap 'rm -rf "$TMP_DIR"' EXIT

echo "==> Building itertron for ${OS}-${ARCH}..."
mkdir -p dist/pkg

# 1. Download target Node.js binary
if [ "$OS" = "linux" ]; then
  if [ "$ARCH" = "x64" ]; then
    echo "==> Downloading musl Node.js ${NODE_VERSION} for linux-x64..."
    NODE_URL="https://unofficial-builds.nodejs.org/download/release/${NODE_VERSION}/node-${NODE_VERSION}-linux-x64-musl.tar.gz"
    curl -fsSL "$NODE_URL" -o "$TMP_DIR/node-target.tar.gz"
    tar -xzf "$TMP_DIR/node-target.tar.gz" -C "$TMP_DIR"
    cp "$TMP_DIR/node-${NODE_VERSION}-linux-x64-musl/bin/node" "dist/pkg/node"
  else
    echo "==> Downloading Node.js ${NODE_VERSION} for linux-${ARCH}..."
    NODE_URL="https://nodejs.org/dist/${NODE_VERSION}/node-${NODE_VERSION}-linux-${ARCH}.tar.gz"
    curl -fsSL "$NODE_URL" -o "$TMP_DIR/node-target.tar.gz"
    tar -xzf "$TMP_DIR/node-target.tar.gz" -C "$TMP_DIR"
    cp "$TMP_DIR/node-${NODE_VERSION}-linux-${ARCH}/bin/node" "dist/pkg/node"
  fi
elif [ "$OS" = "win32" ]; then
  echo "==> Downloading Node.js ${NODE_VERSION} for win-${ARCH}..."
  NODE_URL="https://nodejs.org/dist/${NODE_VERSION}/node-${NODE_VERSION}-win-${ARCH}.zip"
  curl -fsSL "$NODE_URL" -o "$TMP_DIR/node-target.zip"
  unzip -q "$TMP_DIR/node-target.zip" -d "$TMP_DIR/node-target"
  cp "$TMP_DIR/node-target/node-${NODE_VERSION}-win-${ARCH}/node.exe" "dist/pkg/node.exe"
else
  echo "==> Downloading Node.js ${NODE_VERSION} for darwin-${ARCH}..."
  NODE_URL="https://nodejs.org/dist/${NODE_VERSION}/node-${NODE_VERSION}-darwin-${ARCH}.tar.gz"
  curl -fsSL "$NODE_URL" -o "$TMP_DIR/node-target.tar.gz"
  tar -xzf "$TMP_DIR/node-target.tar.gz" -C "$TMP_DIR"
  cp "$TMP_DIR/node-${NODE_VERSION}-darwin-${ARCH}/bin/node" "dist/pkg/node"
fi

# 2. Build obfuscated bundle
node scripts/build.mjs
cp dist/itertron.mjs dist/pkg/itertron.mjs

# 3. Fetch native addon
./scripts/fetch-native.sh "$OS" "$ARCH" dist/pkg "$NODE_VERSION"

# 4. Create launcher script
if [ "$IS_WINDOWS" = "1" ]; then
  cat > "dist/pkg/itertron.cmd" <<'LAUNCHER'
@echo off
"%~dp0node.exe" "%~dp0itertron.mjs" %*
LAUNCHER
else
  cat > "dist/pkg/itertron" <<'LAUNCHER'
#!/bin/sh
DIR="$(cd "$(dirname "$0")" && pwd)"
exec "$DIR/node" "$DIR/itertron.mjs" "$@"
LAUNCHER
  chmod +x "dist/pkg/itertron"
  chmod +x "dist/pkg/node"
fi

# 5. Package
mkdir -p dist/artifacts
ARCHIVE_NAME="itertron-${OS}-${ARCH}"

if [ "$IS_WINDOWS" = "1" ]; then
  cd dist/pkg && zip -j "../artifacts/${ARCHIVE_NAME}.zip" node.exe itertron.mjs itertron.cmd better_sqlite3.node && cd ../..
else
  tar -czf "dist/artifacts/${ARCHIVE_NAME}.tar.gz" -C dist/pkg itertron node itertron.mjs better_sqlite3.node
fi

echo "==> Done: ${OS}-${ARCH}"
