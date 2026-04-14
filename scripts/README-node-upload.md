# Node.js Binary Upload for CI

This documents the R2 hosting setup for Node.js binaries to fix CI timeout issues.

## Problem

The linux-x64 build was failing in CI due to timeouts when downloading the Node.js v22.16.0 linux-x64-musl binary from `unofficial-builds.nodejs.org`.

## Solution

Host the specific binary on Cloudflare R2 for reliable, fast downloads during CI builds.

## Files Affected

- `scripts/upload-node-binary.sh` - Uploads Node.js binary to R2
- `scripts/ci-package-target.sh` - Modified to use R2 URL for linux-x64-musl only
- `package.json` - Added `upload:node` script

## Usage

### Upload Binary (One-time setup or version updates)

```bash
# Upload Node.js v22.16.0 linux-x64-musl to R2
npm run upload:node
```

### CI Build

The CI will now automatically use:
- **linux-x64**: R2-hosted binary (fast, reliable)
- **All others**: Official Node.js distribution (unchanged)

## R2 Configuration

- **Bucket**: `itertron-releases`
- **Public URL**: `https://pub-001998daacaf4abb8b4452ffe1d340c0.r2.dev`
- **Path**: `/nodejs/node-v22.16.0-linux-x64-musl.tar.gz`

## Adding New Node.js Versions

1. Update `scripts/node-version.sh` with new version
2. Run `npm run upload:node` to upload the new binary
3. CI will automatically use the new version

## Verification

After upload, verify the binary is accessible:

```bash
curl -I https://pub-001998daacaf4abb8b4452ffe1d340c0.r2.dev/nodejs/node-v22.16.0-linux-x64-musl.tar.gz
```

Should return `200 OK` with appropriate headers.