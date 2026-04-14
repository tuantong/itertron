#!/bin/bash
# Itertron uninstaller
# Usage: curl -fsSL https://itertron.com/uninstall.sh | bash
set -euo pipefail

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

# --- Directories to remove ---
BIN_DIR="${HOME}/.itertron"
CONFIG_DIR="${HOME}/.config/itertron"
HUGGINGFACE_CACHE="${HOME}/.cache/huggingface/hub"

# --- Local model cleanup ---
cleanup_local_models() {
  header "Cleaning up local LLM models..."
  echo ""

  local models_removed=0

  # Stop any running MLX/llama-server processes
  if pgrep -f "mlx_lm.server\|llama-server" > /dev/null; then
    step "Stopping MLX/llama-server processes..."
    pkill -f "mlx_lm.server" || true
    pkill -f "llama-server" || true
    sleep 2
  fi

  # Clean up Hugging Face cached models (MLX and GGUF)
  if [ -d "$HUGGINGFACE_CACHE" ]; then
    step "Removing cached Qwen3.5-4B models..."

    # Remove Qwen3.5-4B models specifically (both MLX and GGUF formats)
    find "$HUGGINGFACE_CACHE" -maxdepth 3 -name "*Qwen3.5-4B*" -o -name "*Qwen3*" -type d 2>/dev/null | while read -r model_dir; do
      if [ -d "$model_dir" ]; then
        local model_name
        model_name=$(basename "$model_dir")
        local model_size
        model_size=$(du -sh "$model_dir" 2>/dev/null | cut -f1 || echo "unknown")
        step "Removing $model_name ($model_size)..."
        rm -rf "$model_dir" || warn "Could not remove $model_dir"
        models_removed=1
      fi
    done

    # Remove lock files for Qwen models
    if [ -d "$HUGGINGFACE_CACHE/.locks" ]; then
      find "$HUGGINGFACE_CACHE/.locks" -maxdepth 2 -name "*Qwen3*" -o -name "*Qwen*" 2>/dev/null | while read -r lock_file; do
        if [ -f "$lock_file" ]; then
          rm -f "$lock_file" || warn "Could not remove $lock_file"
        fi
      done
    fi

    if [ "$models_removed" = "1" ]; then
      local cache_size
      cache_size=$(du -sh "$HUGGINGFACE_CACHE" 2>/dev/null | cut -f1 || echo "unknown")
      success "Models cleaned up (remaining cache: $cache_size)"
    else
      step "No Qwen3.5-4B models found to remove"
    fi
  fi
}

main() {
  local force=false

  # Parse arguments
  for arg in "$@"; do
    case "$arg" in
      --force|-f)
        force=true
        ;;
      --help|-h)
        echo "Usage: uninstall.sh [options]"
        echo ""
        echo "Options:"
        echo "  --force, -f    Skip confirmation prompt"
        echo "  --help, -h     Show this help"
        echo ""
        exit 0
        ;;
    esac
  done

  echo ""
  header "Uninstalling Itertron..."
  echo ""

  # Show what will be removed
  step "The following will be removed:"
  [ -d "$BIN_DIR" ] && detail "Installation: $BIN_DIR"
  [ -d "$CONFIG_DIR" ] && detail "Configuration: $CONFIG_DIR"
  [ -d "$HUGGINGFACE_CACHE" ] && detail "Qwen3.5-4B models from cache"
  echo ""

  # Confirmation unless --force is used
  if [ "$force" = "false" ]; then
    read -p "  Continue with uninstall? (y/N): " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
      echo ""
      step "Uninstall cancelled"
      echo ""
      exit 0
    fi
  fi

  echo ""

  local removed=0

  # 1. Remove binary + data directory
  if [ -d "$BIN_DIR" ]; then
    step "Removing ${BIN_DIR}..."
    rm -rf "$BIN_DIR"
    removed=1
  fi

  # 2. Remove config directory
  if [ -d "$CONFIG_DIR" ]; then
    step "Removing ${CONFIG_DIR}..."
    rm -rf "$CONFIG_DIR"
    removed=1
  fi

  # 3. Clean up local models (MLX/GGUF)
  echo ""
  cleanup_local_models

  if [ "$removed" = "0" ]; then
    warn "Nothing to remove — itertron does not appear to be installed."
    exit 0
  fi

  # --- Final summary ---
  echo ""
  echo -e "  ${GREEN}✔ Itertron successfully uninstalled!${NC}"
  echo ""
  detail "Installation directory removed"
  detail "Configuration removed"
  detail "Local LLM models cleaned up"
  echo ""
  warn "You may also want to remove the PATH entry from your shell config:"
  echo ""
  detail "Remove this line from ~/.zshrc or ~/.bashrc:"
  detail "export PATH=\"\$HOME/.itertron/bin:\$PATH\""
  echo ""
  echo -e "  ${GREEN}✔${NC} ${GREEN}Uninstall complete!${NC}"
  echo ""
}

main "$@"
