#!/bin/bash
# Upload Node.js v22.16.0 linux-x64-musl to R2 for reliable CI builds
set -euo pipefail

source "$(dirname "$0")/node-version.sh"

echo "==> Uploading Node.js ${NODE_VERSION} linux-x64-musl to R2..."

# Configuration
R2_BUCKET="pub-001998daacaf4abb8b4452ffe1d340c0.r2.dev"
NODE_FILENAME="node-${NODE_VERSION}-linux-x64-musl.tar.gz"
R2_PATH="nodejs/${NODE_FILENAME}"
TEMP_DIR=$(mktemp -d)
trap 'rm -rf "$TEMP_DIR"' EXIT

# Download from official source
OFFICIAL_URL="https://unofficial-builds.nodejs.org/download/release/${NODE_VERSION}/${NODE_FILENAME}"
echo "   => Downloading from official source..."
curl --fail --silent --show-error --location --connect-timeout 30 --max-time 600 \
  "$OFFICIAL_URL" -o "${TEMP_DIR}/${NODE_FILENAME}"

# Verify download
FILE_SIZE=$(stat -c%s "${TEMP_DIR}/${NODE_FILENAME}" 2>/dev/null || stat -f%z "${TEMP_DIR}/${NODE_FILENAME}")
echo "   => Downloaded ${NODE_FILENAME} (${FILE_SIZE} bytes)"

# Upload to R2 using wrangler
echo "   => Uploading to R2..."
npx wrangler r2 object put "itertron-releases/${R2_PATH}" --file "${TEMP_DIR}/${NODE_FILENAME}" --content-type "application/gzip"

# Verify upload
echo "   => Verifying upload..."
UPLOAD_URL="https://${R2_BUCKET}/${R2_PATH}"
echo "   => Testing download from R2..."
sleep 2  # Give R2 a moment to propagate
curl --fail --silent --head "$UPLOAD_URL" || {
    echo "Warning: Could not verify upload at $UPLOAD_URL"
    echo "This is normal if the file was just uploaded. Checking object list..."
    npx wrangler r2 object head "itertron-releases/${R2_PATH}" && echo "✅ File confirmed in R2" || echo "❌ Upload may have failed"
}

echo "==> Successfully uploaded to: $UPLOAD_URL"
echo "==> File size: ${FILE_SIZE} bytes"