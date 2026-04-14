#!/bin/bash
# Fix llama-server on WSL1 where getauxval() returns 0x0 for all HWCAP values.
set -euo pipefail

INSTALL_DIR="${HOME}/.itertron/bin"
MODELS_DIR="${HOME}/.itertron/models"
SHIM_PATH="${INSTALL_DIR}/hwcap_fix.so"

# Build the shim if it doesn't exist
if [ ! -f "$SHIM_PATH" ]; then
  echo "Building getauxval shim for WSL1..."

  cat > /tmp/hwcap_fix.c << 'EOF'
#include <sys/auxv.h>
unsigned long getauxval(unsigned long type) {
    if (type == 16) return 0x3f;
    if (type == 26) return 0x0;
    return 0;
}
EOF

  gcc -shared -fPIC -o "$SHIM_PATH" /tmp/hwcap_fix.c || {
    echo "Error: failed to compile shim. Install gcc: sudo apt install gcc"
    exit 1
  }
  rm -f /tmp/hwcap_fix.c
  echo "Shim built at $SHIM_PATH"
fi

echo "Checking shim..."
ls -la "$SHIM_PATH"

echo "Checking llama-server..."
ls -la "$INSTALL_DIR/llama-server"

echo "Checking model..."
ls -la "$MODELS_DIR/Qwen3.5-4B-Q4_0.gguf"

echo ""
echo "Starting llama-server with LD_PRELOAD shim..."
echo ""

LD_PRELOAD="$SHIM_PATH" \
LD_LIBRARY_PATH="${INSTALL_DIR}${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}" \
"$INSTALL_DIR/llama-server" \
  -m "$MODELS_DIR/Qwen3.5-4B-Q4_0.gguf" \
  --host 127.0.0.1 --port 8080 \
  -c 4096 -n 2048 \
  --threads "$(nproc)" 2>&1

echo "llama-server exited with code $?"
