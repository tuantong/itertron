#!/usr/bin/env bash
#
# Cross-compile llama-server for ARM64 Windows using llvm-mingw.
#
# Stock llama.cpp ARM64 Windows builds (MSVC + REPACK) crash with
# ACCESS_VIOLATION / ILLEGAL_INSTRUCTION on ARM64 Windows devices.
# Fix (following Ollama's approach):
#   - Building with Clang (llvm-mingw) instead of MSVC
#   - GGML_CPU_REPACK=OFF (avoids illegal instructions on some ARM chips)
#   - Targeting armv8.2-a+dotprod+fp16 (all Snapdragon + Apple Silicon via Parallels)
#
# Usage:
#   ./scripts/build-llama-arm64-win.sh [output_dir]
#
# Prerequisites: cmake, ninja (brew install cmake ninja)

set -euo pipefail

LLAMA_CPP_TAG="${LLAMA_CPP_TAG:-b8720}"
LLVM_MINGW_VERSION="${LLVM_MINGW_VERSION:-20260407}"
OUTPUT_DIR="${1:-dist/llama-arm64-win}"

WORK_DIR="$(mktemp -d)"
trap 'rm -rf "$WORK_DIR"' EXIT

# --- Download llvm-mingw toolchain ---
# Detect host architecture for the correct toolchain build
UNAME_ARCH="$(uname -m)"
case "$UNAME_ARCH" in
  arm64|aarch64) HOST_ARCH="aarch64" ;;
  x86_64|amd64)  HOST_ARCH="x86_64"  ;;
  *)             echo "ERROR: Unsupported host arch: $UNAME_ARCH"; exit 1 ;;
esac

UNAME_OS="$(uname -s)"
case "$UNAME_OS" in
  Darwin) HOST_SUFFIX="macos-universal" ; EXT="tar.xz" ;;
  Linux)  HOST_SUFFIX="ubuntu-22.04-${HOST_ARCH}" ; EXT="tar.xz" ;;
  *)      echo "ERROR: Unsupported host OS: $UNAME_OS"; exit 1 ;;
esac

TOOLCHAIN_NAME="llvm-mingw-${LLVM_MINGW_VERSION}-ucrt-${HOST_SUFFIX}"
TOOLCHAIN_URL="https://github.com/mstorsjo/llvm-mingw/releases/download/${LLVM_MINGW_VERSION}/${TOOLCHAIN_NAME}.${EXT}"
TOOLCHAIN_DIR="$WORK_DIR/toolchain"

echo "==> Downloading llvm-mingw toolchain..."
echo "    URL: $TOOLCHAIN_URL"
mkdir -p "$TOOLCHAIN_DIR"
curl -L "$TOOLCHAIN_URL" | tar -xJ -C "$TOOLCHAIN_DIR" --strip-components=1

# Add toolchain to PATH
export PATH="$TOOLCHAIN_DIR/bin:$PATH"

PREFIX="aarch64-w64-mingw32"

# Verify cross-compiler works
if ! command -v "${PREFIX}-gcc" &>/dev/null; then
  echo "ERROR: ${PREFIX}-gcc not found after extracting toolchain."
  echo "Contents of toolchain/bin:"
  ls "$TOOLCHAIN_DIR/bin/" | head -20
  exit 1
fi
echo "==> Using compiler: $(${PREFIX}-gcc --version | head -1)"

# --- Clone llama.cpp ---
echo "==> Cloning llama.cpp @ ${LLAMA_CPP_TAG}..."
git clone --depth 1 --branch "${LLAMA_CPP_TAG}" \
  https://github.com/ggml-org/llama.cpp.git "$WORK_DIR/llama.cpp"

# --- Configure and build ---
echo "==> Configuring CMake (REPACK=OFF, NATIVE=OFF, ARM_ARCH=armv8.2-a+dotprod+fp16)..."
cmake -S "$WORK_DIR/llama.cpp" -B "$WORK_DIR/build" -G Ninja \
  -DCMAKE_SYSTEM_NAME=Windows \
  -DCMAKE_SYSTEM_PROCESSOR=aarch64 \
  -DCMAKE_C_COMPILER="${PREFIX}-gcc" \
  -DCMAKE_CXX_COMPILER="${PREFIX}-g++" \
  -DCMAKE_RC_COMPILER="${PREFIX}-windres" \
  -DCMAKE_C_FLAGS="-D_WIN32_WINNT=0x0A00" \
  -DCMAKE_CXX_FLAGS="-D_WIN32_WINNT=0x0A00" \
  -DCMAKE_BUILD_TYPE=Release \
  -DCMAKE_FIND_ROOT_PATH_MODE_INCLUDE=ONLY \
  -DCMAKE_FIND_ROOT_PATH_MODE_LIBRARY=ONLY \
  -DCMAKE_FIND_ROOT_PATH="$TOOLCHAIN_DIR/${PREFIX}" \
  -DOPENSSL_ROOT_DIR="" \
  -DOPENSSL_FOUND=OFF \
  -DGGML_CPU_REPACK=OFF \
  -DGGML_NATIVE=OFF \
  -DGGML_CPU_ARM_ARCH="armv8.2-a+dotprod+fp16" \
  -DGGML_OPENMP=ON \
  -DLLAMA_BUILD_SERVER=ON \
  -DLLAMA_BUILD_TESTS=OFF \
  -DLLAMA_BUILD_EXAMPLES=OFF \
  -DBUILD_SHARED_LIBS=ON

echo "==> Building..."
cmake --build "$WORK_DIR/build" --config Release --target llama-server -j "$(nproc 2>/dev/null || sysctl -n hw.ncpu)"

# --- Collect artifacts ---
echo "==> Collecting artifacts..."
mkdir -p "$OUTPUT_DIR"

# Copy llama-server.exe and all DLLs from the build output
find "$WORK_DIR/build" -name "llama-server.exe" -exec cp {} "$OUTPUT_DIR/" \;
find "$WORK_DIR/build" -name "*.dll" -exec cp {} "$OUTPUT_DIR/" \;

# Copy runtime DLLs from llvm-mingw toolchain (needed on target machine)
RUNTIME_DIR="$TOOLCHAIN_DIR/${PREFIX}/bin"
if [ -d "$RUNTIME_DIR" ]; then
  for dll in libc++.dll libunwind.dll libwinpthread-1.dll; do
    [ -f "$RUNTIME_DIR/$dll" ] && cp "$RUNTIME_DIR/$dll" "$OUTPUT_DIR/" || true
  done
fi

# Copy OpenMP runtime if present
find "$TOOLCHAIN_DIR" -name "libomp.dll" -path "*${PREFIX}*" -exec cp {} "$OUTPUT_DIR/" \; 2>/dev/null || true

echo "==> Output:"
ls -la "$OUTPUT_DIR/"
echo "==> Done. Artifacts in $OUTPUT_DIR/"
