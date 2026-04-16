#!/bin/bash
# Upload ~/.agents/skills/ to R2 as a tarball for installer distribution
set -euo pipefail

SKILLS_DIR="${HOME}/.agents/skills"
R2_BUCKET="itertron-releases"
R2_PATH="skills/skills.tar.gz"
TEMP_DIR=$(mktemp -d)
trap 'rm -rf "$TEMP_DIR"' EXIT

if [ ! -d "$SKILLS_DIR" ]; then
  echo "Error: $SKILLS_DIR does not exist"
  exit 1
fi

echo "==> Packaging skills from $SKILLS_DIR..."

# Create tarball (exclude .DS_Store and other junk)
tar -czf "${TEMP_DIR}/skills.tar.gz" \
  --exclude='.DS_Store' \
  --exclude='*.swp' \
  -C "$SKILLS_DIR" .

FILE_SIZE=$(stat -c%s "${TEMP_DIR}/skills.tar.gz" 2>/dev/null || stat -f%z "${TEMP_DIR}/skills.tar.gz")
echo "   => Packaged skills.tar.gz (${FILE_SIZE} bytes)"

echo "==> Uploading to R2..."
npx wrangler r2 object put "${R2_BUCKET}/${R2_PATH}" \
  --file "${TEMP_DIR}/skills.tar.gz" \
  --content-type "application/gzip" \
  --remote

echo "==> Uploaded to: https://pub-001998daacaf4abb8b4452ffe1d340c0.r2.dev/${R2_PATH}"
echo "==> Done."
