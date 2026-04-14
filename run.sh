#!/bin/bash
set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

echo ""
echo "  1) Start TUI"
echo "  2) Release"
echo ""
read -rp "Select [1-2]: " choice

case "$choice" in
  1)
    npm run dev --silent
    ;;

  2)
    LATEST_TAG=$(git describe --tags --abbrev=0 2>/dev/null || echo "none")
    echo "Latest release: ${LATEST_TAG}"
    read -rp "Version (e.g., v1.2.3): " VERSION

    if [[ ! "$VERSION" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
      echo "Error: Version must match vX.Y.Z (e.g., v1.2.3)"
      exit 1
    fi

    if [ -n "$(git status --porcelain)" ]; then
      echo "Error: Working tree is dirty. Commit or stash changes first."
      exit 1
    fi

    SEMVER="${VERSION#v}"  # strip leading 'v' for package.json

    echo ""
    echo "Releasing ${VERSION}..."
    echo ""

    # Update package.json version
    npm version "$SEMVER" --no-git-tag-version --allow-same-version
    if [ -n "$(git status --porcelain)" ]; then
      git add package.json package-lock.json
      git commit -m "release: ${VERSION}"
    fi

    echo "Pushing dev -> main..."
    git push origin dev:main || { echo "Error: Failed to push to main"; exit 1; }

    echo "Tagging ${VERSION}..."
    git tag "$VERSION" || { echo "Error: Tag ${VERSION} already exists"; exit 1; }
    git push origin "$VERSION" || { echo "Error: Failed to push tag"; exit 1; }

    echo ""
    echo "Release ${VERSION} triggered!"
    echo "Monitor pipeline: $(git remote get-url origin | sed 's/\.git$//')/-/pipelines"
    ;;

  *)
    echo "Invalid selection"
    exit 1
    ;;
esac
