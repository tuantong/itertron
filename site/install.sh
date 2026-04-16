#!/bin/bash
# Itertron installer
# Usage: curl -fsSL https://itertron.com/install.sh | bash
#   Or:  curl -fsSL https://itertron.com/install.sh | bash -s -- v1.2.3
set -euo pipefail

# --- Configuration ---
BASE_URL="https://pub-001998daacaf4abb8b4452ffe1d340c0.r2.dev/releases"
INSTALL_DIR="${HOME}/.itertron/bin"
MODELS_DIR="${HOME}/.itertron/models"
# Local LLM: mlx-lm on Mac (best Apple Silicon perf), llama-server on Linux/Windows
MLX_MODEL="mlx-community/Qwen3.5-4B-4bit"
GGUF_MODEL_URL="https://huggingface.co/unsloth/Qwen3.5-4B-GGUF/resolve/main/Qwen3.5-4B-Q4_0.gguf"
GGUF_MODEL_FILE="Qwen3.5-4B-Q4_0.gguf"
LLAMA_CPP_RELEASE="b8683"
# Model name written to .env — platform-specific
if [ "$(uname -s)" = "Darwin" ]; then
  LOCAL_MODEL_NAME="${MLX_MODEL}"
else
  LOCAL_MODEL_NAME="${GGUF_MODEL_FILE%.gguf}"
fi

# --- Colors & Output ---
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BOLD='\033[1m'
DIM='\033[2m'
NC='\033[0m'

header()  { echo -e "${BOLD}${*}${NC}"; }
step()    { echo -e "  ${DIM}${*}${NC}"; }
success() { echo -e "  ${GREEN}✔${NC} ${*}"; }
detail()  { echo -e "    ${*}"; }
warn()    { echo -e "  ${YELLOW}!${NC} ${*}"; }
error()   { echo -e "\n  ${RED}✖${NC} ${*}" >&2; exit 1; }

# --- Detect platform ---
detect_platform() {
  local os arch

  case "$(uname -s)" in
    Darwin) os="darwin" ;;
    Linux) os="linux" ;;
    MINGW*|MSYS*|CYGWIN*) error "Use the Windows installer instead: powershell -c \"irm https://itertron.com/install.ps1 | iex\"" ;;
    *) error "Unsupported OS: $(uname -s)" ;;
  esac

  case "$(uname -m)" in
    x86_64|amd64)  arch="x64" ;;
    arm64|aarch64)  arch="arm64" ;;
    *) error "Unsupported architecture: $(uname -m)" ;;
  esac

  echo "${os}-${arch}"
}

# --- Resolve version ---
resolve_version() {
  local version="${1:-}"

  if [ -n "$version" ]; then
    echo "$version"
    return
  fi

  local latest
  latest=$(curl -fsSL "${BASE_URL}/latest.txt" 2>/dev/null | tr -d '[:space:]')

  if [ -z "$latest" ]; then
    error "Could not determine latest version. Specify a version: curl ... | bash -s -- v1.0.0"
  fi

  echo "$latest"
}

# --- Install skills ---
install_skills() {
  local skills_dir="${HOME}/.agents/skills"
  local skills_url="${BASE_URL}/../skills/skills.tar.gz"

  step "Installing skills to ${skills_dir}..."
  mkdir -p "$skills_dir" 2>/dev/null || true

  local tmp_skills=$(mktemp -d)
  curl -fsSL "$skills_url" -o "$tmp_skills/skills.tar.gz" || {
    warn "Failed to download skills. Skipping."
    rm -rf "$tmp_skills"
    return 0
  }
  mkdir -p "$tmp_skills/extracted"
  tar -xzf "$tmp_skills/skills.tar.gz" -C "$tmp_skills/extracted"
  # Copy only files that don't already exist
  find "$tmp_skills/extracted" -type f | while read -r src; do
    local rel="${src#$tmp_skills/extracted/}"
    local dest="${skills_dir}/${rel}"
    if [ ! -f "$dest" ]; then
      mkdir -p "$(dirname "$dest")" 2>/dev/null || true
      cp "$src" "$dest"
    fi
  done
  rm -rf "$tmp_skills"
  success "Skills installed"
}

# --- Install local LLM server (idempotent) ---
install_local_llm() {
  case "$(uname -s)" in
    Darwin) install_mlx_lm ;;
    Linux)  install_llama_server ;;
  esac
}

# Mac: install mlx-lm (best Apple Silicon performance)
install_mlx_lm() {
  local venv_dir="${INSTALL_DIR}/mlx-venv"

  if [ -d "$venv_dir" ] && "$venv_dir/bin/python3" -c "import mlx_lm" 2>/dev/null; then
    success "mlx-lm already installed, skipping"
  else
    step "Installing mlx-lm (Apple Silicon optimized)..."
    python3 -m venv "$venv_dir" || {
      warn "Failed to create venv. Install manually: python3 -m venv ~/.itertron/mlx-venv && ~/.itertron/mlx-venv/bin/pip install mlx-lm"
      return 0
    }
    "$venv_dir/bin/pip" install mlx-lm || {
      warn "Failed to install mlx-lm. Install manually: $venv_dir/bin/pip install mlx-lm"
      warn "Or use a cloud provider instead — use /config inside itertron."
      return 0
    }
    success "mlx-lm installed"
  fi
}

# Detect GPU for optimal llama-server build (Linux)
detect_gpu() {
  # Check for NVIDIA GPU
  if command -v nvidia-smi >/dev/null 2>&1; then
    local gpu_info
    gpu_info=$(nvidia-smi --query-gpu=name --format=csv,noheader 2>/dev/null | head -1)
    if [ -n "$gpu_info" ]; then
      success "NVIDIA GPU detected: ${gpu_info}"
      echo "nvidia"
      return
    fi
  fi

  # Check for AMD GPU (ROCm)
  if command -v rocminfo >/dev/null 2>&1; then
    local amd_info
    amd_info=$(rocminfo 2>/dev/null | grep -i "Name:" | grep -iv "CPU" | head -1)
    if [ -n "$amd_info" ]; then
      success "AMD GPU detected: ${amd_info}"
      echo "amd"
      return
    fi
  fi

  # Fallback: check lspci for GPU hardware
  if command -v lspci >/dev/null 2>&1; then
    if lspci 2>/dev/null | grep -qi "NVIDIA.*VGA\|NVIDIA.*3D"; then
      success "NVIDIA GPU detected (via lspci)"
      echo "nvidia"
      return
    fi
    if lspci 2>/dev/null | grep -qi "AMD.*VGA\|AMD.*Display\|Radeon"; then
      success "AMD GPU detected (via lspci)"
      echo "amd"
      return
    fi
  fi

  step "No GPU detected — will use CPU-only build"
  echo "none"
}

# Linux: install llama-server binary
install_llama_server() {
  local llama_bin="${INSTALL_DIR}/llama-server"

  if [ -x "$llama_bin" ]; then
    success "llama-server already installed, skipping"
  else
    # Detect arch for download
    local arch
    case "$(uname -m)" in
      x86_64|amd64) arch="x64" ;;
      arm64|aarch64) arch="arm64" ;;
      *) warn "Unsupported arch for llama-server: $(uname -m)"; return 0 ;;
    esac

    # Detect GPU and pick build variant
    local gpu_type build_variant
    gpu_type=$(detect_gpu)

    case "$gpu_type" in
      nvidia) build_variant="vulkan-${arch}" ;;
      amd)
        if [ "$arch" = "x64" ]; then
          build_variant="rocm-7.2-${arch}"
        else
          # ROCm only available for x64, fall back to vulkan
          build_variant="vulkan-${arch}"
        fi
        ;;
      *) build_variant="${arch}" ;;
    esac

    local archive="llama-${LLAMA_CPP_RELEASE}-bin-ubuntu-${build_variant}.tar.gz"
    local url="https://github.com/ggml-org/llama.cpp/releases/download/${LLAMA_CPP_RELEASE}/${archive}"

    step "Downloading llama-server (${build_variant})..."
    local tmp_llama=$(mktemp -d)
    curl -fsSL "$url" -o "$tmp_llama/llama.tar.gz" || {
      warn "Failed to download llama-server. Install manually from: https://github.com/ggml-org/llama.cpp/releases"
      rm -rf "$tmp_llama"
      return 0
    }
    tar -xzf "$tmp_llama/llama.tar.gz" -C "$tmp_llama"
    local server_bin
    server_bin=$(find "$tmp_llama" -name "llama-server" -type f | head -1)
    if [ -z "$server_bin" ]; then
      warn "Could not find llama-server in archive."
      rm -rf "$tmp_llama"
      return 0
    fi
    cp "$server_bin" "$llama_bin"
    # Copy shared libraries (.so) from the same directory
    local server_dir
    server_dir=$(dirname "$server_bin")
    find "$server_dir" -name "*.so*" -type f -exec cp {} "$INSTALL_DIR/" \;
    chmod +x "$llama_bin"
    rm -rf "$tmp_llama"
    success "llama-server installed (${build_variant})"

    # WSL1 workaround: getauxval() returns 0x0, breaking CPU backend detection.
    # Pre-build a shim .so that returns basic ARM features.
    if grep -qi "microsoft" /proc/version 2>/dev/null && ! grep -qi "microsoft-standard-WSL2" /proc/version 2>/dev/null; then
      if command -v gcc >/dev/null 2>&1; then
        step "Building WSL1 hwcap shim..."
        echo '#include <sys/auxv.h>
unsigned long getauxval(unsigned long type) {
  if (type == 16) return 0x3f;
  if (type == 26) return 0x0;
  return 0;
}' > /tmp/hwcap_fix.c
        gcc -shared -fPIC -o "${INSTALL_DIR}/hwcap_fix.so" /tmp/hwcap_fix.c && {
          rm -f /tmp/hwcap_fix.c
          success "WSL1 hwcap shim built"
        } || {
          rm -f /tmp/hwcap_fix.c
          warn "Could not build hwcap shim. Install gcc: sudo apt install gcc"
        }
      else
        warn "WSL1 detected but gcc not found. Install gcc for local LLM support: sudo apt install gcc"
      fi
    fi
  fi

}

# Node.js is bundled with itertron — no system installation needed.

# --- Install Python (required for advanced features) ---
install_python() {
  local force_install=${FORCE_PYTHON_INSTALL:-true}  # Force install by default

  # Check for python3 first (preferred)
  if command -v python3 >/dev/null 2>&1 && [ "$force_install" != "true" ]; then
    local python_version=$(python3 --version 2>/dev/null || echo "unknown")
    success "Python3 already installed ($python_version), skipping"
    return 0
  elif command -v python3 >/dev/null 2>&1; then
    local python_version=$(python3 --version 2>/dev/null || echo "unknown")
    step "Python3 detected ($python_version) — reinstalling (force mode)..."
  fi

  # Check for python command (only if python3 not found and not forcing)
  if [ "$force_install" != "true" ] && command -v python >/dev/null 2>&1; then
    local python_version=$(python --version 2>/dev/null || echo "unknown")
    # Check if it's Python 3.x
    if python -c "import sys; exit(0 if sys.version_info >= (3, 8) else 1)" 2>/dev/null; then
      success "Python already installed ($python_version), skipping"
      return 0
    fi
  fi

  step "Installing Python..."

  case "$(uname -s)" in
    Darwin)
      # macOS - use Homebrew if available, or download directly
      if command -v brew >/dev/null 2>&1; then
        step "Installing Python via Homebrew..."
        brew install python3 || {
          warn "Failed to install Python via Homebrew"
          warn "Please install Python manually from https://python.org"
        }
      else
        warn "Homebrew not found. Please install Python manually from https://python.org"
      fi
      ;;
    Linux)
      # Linux - try package manager
      if command -v apt-get >/dev/null 2>&1; then
        step "Installing Python via apt..."
        sudo apt-get update && sudo apt-get install -y python3 python3-pip || {
          warn "Failed to install Python via apt"
          warn "Please install Python manually"
        }
      elif command -v yum >/dev/null 2>&1; then
        step "Installing Python via yum..."
        sudo yum install -y python3 python3-pip || {
          warn "Failed to install Python via yum"
          warn "Please install Python manually"
        }
      elif command -v dnf >/dev/null 2>&1; then
        step "Installing Python via dnf..."
        sudo dnf install -y python3 python3-pip || {
          warn "Failed to install Python via dnf"
          warn "Please install Python manually"
        }
      else
        warn "No supported package manager found"
        warn "Please install Python manually from your distribution's repository"
      fi
      ;;
    *)
      warn "Unsupported platform for automatic Python installation: $(uname -s)"
      warn "Please install Python manually from https://python.org"
      return 0
      ;;
  esac

  # Verify installation
  if command -v python3 >/dev/null 2>&1; then
    local python_version=$(python3 --version)
    success "Python installed ($python_version)"
  elif command -v python >/dev/null 2>&1; then
    local python_version=$(python --version)
    success "Python installed ($python_version)"
  else
    warn "Python installation may have failed. Please install manually from https://python.org"
  fi
}

# --- Main ---
main() {
  # Parse command line arguments
  export FORCE_PYTHON_INSTALL=false   # Skip Python if already installed
  local version_arg=""

  while [ $# -gt 0 ]; do
    case "$1" in
      --force-python)
        export FORCE_PYTHON_INSTALL=true
        shift
        ;;
      --help)
        echo "Usage: $0 [version] [options]"
        echo ""
        echo "Options:"
        echo "  --force-python Force reinstall Python (default: skip if installed)"
        echo "  --help         Show this help"
        echo ""
        echo "Note: Itertron bundles its own Node.js runtime - no system Node.js needed!"
        echo ""
        exit 0
        ;;
      -*)
        warn "Unknown option: $1"
        shift
        ;;
      *)
        version_arg="$1"
        shift
        ;;
    esac
  done

  local platform version archive_name download_url

  platform=$(detect_platform)
  version=$(resolve_version "${version_arg}")
  archive_name="itertron-${platform}.tar.gz"
  download_url="${BASE_URL}/${version}/${archive_name}"

  echo ""
  header "Setting up Itertron..."
  echo ""

  step "Downloading ${archive_name}..."
  tmp=$(mktemp -d)
  trap 'rm -rf "$tmp"' EXIT
  curl -fsSL "$download_url" -o "$tmp/archive.tar.gz" || error "Download failed. Check that version ${version} exists."

  step "Extracting to ${INSTALL_DIR}..."
  mkdir -p "$INSTALL_DIR"
  tar -xzf "$tmp/archive.tar.gz" -C "$INSTALL_DIR"
  chmod +x "${INSTALL_DIR}/itertron"
  chmod +x "${INSTALL_DIR}/node"

  # Ad-hoc sign on macOS (CI builds on Linux, so binaries arrive unsigned;
  # macOS kills unsigned arm64 binaries)
  if [ "$(uname -s)" = "Darwin" ] && command -v codesign >/dev/null 2>&1; then
    step "Signing node binary (ad-hoc)..."
    codesign --sign - --force "${INSTALL_DIR}/node" 2>/dev/null || true
  fi

  if [ ! -x "${INSTALL_DIR}/itertron" ]; then
    error "Installation failed — launcher not found at ${INSTALL_DIR}/itertron"
  fi

  success "Itertron ${version} installed"

  # --- Install required runtimes ---
  echo ""
  header "Installing dependencies..."
  echo ""
  install_python  # Required for advanced features

  # --- Install skills ---
  echo ""
  header "Installing skills..."
  echo ""
  install_skills

  # --- Install local LLM server (no model download) ---
  echo ""
  header "Setting up local LLM server..."
  echo ""
  install_local_llm

  # --- Create/replace .env with fresh configuration ---
  echo ""
  header "Configuring environment..."
  echo ""
  local env_file="${HOME}/.itertron/.env"
  # Always create/replace .env with fresh configuration
  if [ -f "$env_file" ]; then
    step "Replacing existing .env with updated configuration..."
  else
    step "Creating fresh config at ${env_file}..."
  fi
  mkdir -p "${HOME}/.itertron"
  cat > "$env_file" <<ENVEOF
# ===============================================================
# Itertron — Environment Configuration
# ===============================================================
# Edit this file to configure your API keys and models.
# Run itertron and use /config to set up API keys interactively.
# Docs: https://itertron.com/docs/config

# ┌─────────────────────────────────────────────────────────────┐
# │  API Keys                                                    │
# └─────────────────────────────────────────────────────────────┘

ANTHROPIC_API_KEY=
OPENAI_API_KEY=
GEMINI_API_KEY=
OPENROUTER_API_KEY=

# ┌─────────────────────────────────────────────────────────────┐
# │  Vendor — controls which model set is used                   │
# │  Options: anthropic, openai, openrouter, gemini, local         │
# │  Models resolve from ITERTRON_{VENDOR}_MODEL_{TIER} below    │
# └─────────────────────────────────────────────────────────────┘

LLM_VENDOR=openai
# LLM_VENDOR=anthropic
# LLM_VENDOR=openrouter
# LLM_VENDOR=gemini
# LLM_VENDOR=local

# ┌─────────────────────────────────────────────────────────────┐
# │  Per-vendor models                                           │
# └─────────────────────────────────────────────────────────────┘

# -- Anthropic --
ITERTRON_ANTHROPIC_MODEL_DEFAULT=claude-opus-4-6
ITERTRON_ANTHROPIC_MODEL_LARGE=claude-opus-4-6
ITERTRON_ANTHROPIC_MODEL_MEDIUM=claude-sonnet-4-6
ITERTRON_ANTHROPIC_MODEL_SMALL=claude-haiku-4-5-20251001

# -- OpenAI --
ITERTRON_OPENAI_MODEL_DEFAULT=gpt-4.1
ITERTRON_OPENAI_MODEL_LARGE=gpt-4.1
ITERTRON_OPENAI_MODEL_MEDIUM=gpt-4.1-mini
ITERTRON_OPENAI_MODEL_SMALL=o3-mini

# -- Gemini (Google) --
ITERTRON_GEMINI_MODEL_DEFAULT=gemini-3.1-pro-preview
ITERTRON_GEMINI_MODEL_LARGE=gemini-3.1-pro-preview
ITERTRON_GEMINI_MODEL_MEDIUM=gemini-3-pro
ITERTRON_GEMINI_MODEL_SMALL=gemini-3-flash

# -- OpenRouter --
ITERTRON_OPENROUTER_MODEL_DEFAULT=qwen/qwen3.6-plus:free
ITERTRON_OPENROUTER_MODEL_LARGE=qwen/qwen3.6-plus:free
ITERTRON_OPENROUTER_MODEL_MEDIUM=qwen/qwen3.6-plus:free
ITERTRON_OPENROUTER_MODEL_SMALL=qwen/qwen3-coder:free

# -- Local (llama-server / mlx-lm) --
LOCAL_BASE_URL=http://localhost:8080/v1
ENVEOF

  # Append platform-specific local model configuration
  if [ "$(uname -s)" = "Darwin" ]; then
    # Mac: MLX active, GGUF commented
    cat >> "$env_file" <<'LOCALEOF'

# Mac (MLX format):
ITERTRON_LOCAL_MODEL_DEFAULT=local:mlx-community/Qwen3.5-4B-4bit
ITERTRON_LOCAL_MODEL_LARGE=local:mlx-community/Qwen3.5-4B-4bit
ITERTRON_LOCAL_MODEL_MEDIUM=local:mlx-community/Qwen3.5-4B-4bit
ITERTRON_LOCAL_MODEL_SMALL=local:mlx-community/Qwen3.5-4B-4bit

# Linux (GGUF format):
# ITERTRON_LOCAL_MODEL_DEFAULT=local:Qwen3.5-4B-Q4_0
# ITERTRON_LOCAL_MODEL_LARGE=local:Qwen3.5-4B-Q4_0
# ITERTRON_LOCAL_MODEL_MEDIUM=local:Qwen3.5-4B-Q4_0
# ITERTRON_LOCAL_MODEL_SMALL=local:Qwen3.5-4B-Q4_0
LOCALEOF
  else
    # Linux: GGUF active, MLX commented
    cat >> "$env_file" <<'LOCALEOF'

# Mac (MLX format):
# ITERTRON_LOCAL_MODEL_DEFAULT=local:mlx-community/Qwen3.5-4B-4bit
# ITERTRON_LOCAL_MODEL_LARGE=local:mlx-community/Qwen3.5-4B-4bit
# ITERTRON_LOCAL_MODEL_MEDIUM=local:mlx-community/Qwen3.5-4B-4bit
# ITERTRON_LOCAL_MODEL_SMALL=local:mlx-community/Qwen3.5-4B-4bit

# Linux (GGUF format):
ITERTRON_LOCAL_MODEL_DEFAULT=local:Qwen3.5-4B-Q4_0
ITERTRON_LOCAL_MODEL_LARGE=local:Qwen3.5-4B-Q4_0
ITERTRON_LOCAL_MODEL_MEDIUM=local:Qwen3.5-4B-Q4_0
ITERTRON_LOCAL_MODEL_SMALL=local:Qwen3.5-4B-Q4_0
LOCALEOF
  fi
  success "Configuration updated"

  # --- Prompt for API keys (interactive only) ---
  if [ -t 1 ]; then
    echo ""
    header "API Key Setup (press Enter to skip any)"
    echo ""

    local key_openai="" key_anthropic="" key_gemini="" key_openrouter=""

    printf "  OpenAI API key:      " ; read -r key_openai < /dev/tty || true
    printf "  Anthropic API key:   " ; read -r key_anthropic < /dev/tty || true
    printf "  Gemini API key:      " ; read -r key_gemini < /dev/tty || true
    printf "  OpenRouter API key:  " ; read -r key_openrouter < /dev/tty || true

    # Patch keys into .env (sed in-place, portable across macOS/Linux)
    if [ -n "$key_openai" ]; then
      sed -i.bak "s|^OPENAI_API_KEY=.*|OPENAI_API_KEY=${key_openai}|" "$env_file"
    fi
    if [ -n "$key_anthropic" ]; then
      sed -i.bak "s|^ANTHROPIC_API_KEY=.*|ANTHROPIC_API_KEY=${key_anthropic}|" "$env_file"
    fi
    if [ -n "$key_gemini" ]; then
      sed -i.bak "s|^GEMINI_API_KEY=.*|GEMINI_API_KEY=${key_gemini}|" "$env_file"
    fi
    if [ -n "$key_openrouter" ]; then
      sed -i.bak "s|^OPENROUTER_API_KEY=.*|OPENROUTER_API_KEY=${key_openrouter}|" "$env_file"
    fi
    rm -f "${env_file}.bak"

    local keys_set=0
    [ -n "$key_openai" ] && keys_set=$((keys_set + 1))
    [ -n "$key_anthropic" ] && keys_set=$((keys_set + 1))
    [ -n "$key_gemini" ] && keys_set=$((keys_set + 1))
    [ -n "$key_openrouter" ] && keys_set=$((keys_set + 1))

    if [ "$keys_set" -gt 0 ]; then
      success "${keys_set} API key(s) saved"
    else
      step "No API keys set — you can add them later with /config inside itertron"
    fi
  fi

  local rc_file="${HOME}/.bashrc"
  case "${SHELL:-/bin/bash}" in
    */zsh)  rc_file="${HOME}/.zshrc" ;;
    */fish) rc_file="${HOME}/.config/fish/config.fish" ;;
  esac

  if ! echo "$PATH" | tr ':' '\n' | grep -qx "$INSTALL_DIR"; then
    local path_line='export PATH="$HOME/.itertron/bin:$PATH"'
    if ! grep -qF '.itertron/bin' "$rc_file" 2>/dev/null; then
      echo "" >> "$rc_file"
      echo "$path_line" >> "$rc_file"
      success "Added itertron to PATH in ${rc_file}"
    fi
    # Also add to ~/.profile for login shells (e.g. wsl -e bash -lc)
    if [ "$rc_file" != "${HOME}/.profile" ] && ! grep -qF '.itertron/bin' "${HOME}/.profile" 2>/dev/null; then
      echo "" >> "${HOME}/.profile"
      echo "$path_line" >> "${HOME}/.profile"
    fi
    # Update current session PATH so itertron works immediately
    export PATH="$HOME/.itertron/bin:$PATH"
  fi

  # --- Final summary ---
  echo ""
  echo -e "  ${GREEN}✔ Itertron successfully installed!${NC}"
  echo ""
  detail "${BOLD}Version:${NC}  ${version}"
  detail "${BOLD}Location:${NC} ${INSTALL_DIR}"
  echo ""
  detail "OpenAI is set as the default vendor."
  detail "Use ${BOLD}/config${NC} inside itertron to set your API key."
  detail "Use ${BOLD}/config${NC} to switch vendors or enable local LLM."
  echo ""
  echo -e "  ${GREEN}✔${NC} ${GREEN}Installation complete!${NC}"
  echo ""

  # Launch itertron directly, or tell user how to start
  if [ -t 0 ]; then
    exec "${INSTALL_DIR}/itertron"
  else
    echo -e "  Next: Open a ${BOLD}new terminal${NC}, then run ${GREEN}${BOLD}itertron${NC}"
    echo -e "  Or run now: ${DIM}source ${rc_file} && itertron${NC}"
    echo ""
  fi
}

main "$@"
