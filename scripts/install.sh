#!/usr/bin/env bash
set -euo pipefail

UUID="simple-todo@chaiyut-kun"
REPO="chaiyut-kun/todo-gnome-extensions"
ZIP_NAME="${UUID}.shell-extension.zip"
SCHEMA_REL="schemas/org.gnome.shell.extensions.simple-todo.gschema.xml"

MODE="auto"
VERSION="latest"

usage() {
    cat <<EOF
Install or uninstall the Simple To-Do GNOME Shell extension (${UUID}).

Usage:
  ./scripts/install.sh [OPTIONS]
  curl -fsSL https://raw.githubusercontent.com/${REPO}/main/scripts/install.sh | bash

Options:
  --local             Build and install from the local repository checkout
  --version <tag>     Install a specific GitHub Release tag (e.g., v1.0.0)
  --uninstall         Uninstall ${UUID} (user data in ~/.local/share/simple-todo is preserved)
  -h, --help          Show this help message
EOF
}

while [[ $# -gt 0 ]]; do
    case "$1" in
        --local)
            MODE="local"
            shift
            ;;
        --version)
            if [[ $# -lt 2 ]]; then
                echo "ERROR: --version requires a tag argument (e.g., v1.0.0)." >&2
                exit 1
            fi
            MODE="remote"
            VERSION="$2"
            shift 2
            ;;
        --uninstall)
            MODE="uninstall"
            shift
            ;;
        -h|--help)
            usage
            exit 0
            ;;
        *)
            echo "ERROR: Unknown option: $1" >&2
            usage >&2
            exit 1
            ;;
    esac
done

if ! command -v gnome-extensions >/dev/null 2>&1; then
    echo "ERROR: 'gnome-extensions' CLI not found. Please install GNOME Shell 50+." >&2
    exit 1
fi

if [[ "$MODE" == "uninstall" ]]; then
    echo "Uninstalling ${UUID}..."
    gnome-extensions uninstall "$UUID"
    echo "Uninstalled ${UUID}. Your tasks in ~/.local/share/simple-todo/todos.json were kept."
    exit 0
fi

# Auto-detect local repo checkout when invoked from a cloned workspace
REPO_ROOT=""
if [[ -n "${BASH_SOURCE[0]:-}" && -f "${BASH_SOURCE[0]}" ]]; then
    CANDIDATE_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
    if [[ -f "${CANDIDATE_ROOT}/extension/metadata.json" ]]; then
        REPO_ROOT="$CANDIDATE_ROOT"
    fi
fi

if [[ "$MODE" == "auto" ]]; then
    if [[ -n "$REPO_ROOT" ]]; then
        MODE="local"
    else
        MODE="remote"
    fi
fi

TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT
BUNDLE_PATH="${TMP_DIR}/${ZIP_NAME}"

if [[ "$MODE" == "local" ]]; then
    if [[ -z "$REPO_ROOT" ]]; then
        if [[ -f "./extension/metadata.json" ]]; then
            REPO_ROOT="$(pwd)"
        else
            echo "ERROR: --local requires running inside the repository checkout." >&2
            exit 1
        fi
    fi

    echo "Packing extension from ${REPO_ROOT}/extension..."
    gnome-extensions pack "${REPO_ROOT}/extension" \
        --extra-source=core \
        --extra-source=ui \
        --schema="${SCHEMA_REL}" \
        --out-dir="${TMP_DIR}" \
        --force
else
    if [[ "$VERSION" == "latest" ]]; then
        DOWNLOAD_URL="https://github.com/${REPO}/releases/latest/download/${ZIP_NAME}"
    else
        DOWNLOAD_URL="https://github.com/${REPO}/releases/download/${VERSION}/${ZIP_NAME}"
    fi

    echo "Downloading ${ZIP_NAME} (${VERSION})..."
    if command -v curl >/dev/null 2>&1; then
        curl -fsSL -o "$BUNDLE_PATH" "$DOWNLOAD_URL"
    elif command -v wget >/dev/null 2>&1; then
        wget -qO "$BUNDLE_PATH" "$DOWNLOAD_URL"
    else
        echo "ERROR: Either 'curl' or 'wget' is required to download the release bundle." >&2
        exit 1
    fi
fi

echo "Installing ${UUID}..."
gnome-extensions install --force "$BUNDLE_PATH"

if gnome-extensions info "$UUID" >/dev/null 2>&1; then
    if gnome-extensions enable "$UUID" >/dev/null 2>&1; then
        echo "Enabled ${UUID}. You can open it from the top bar or press Super+K."
        exit 0
    fi
fi

echo ""
echo "Installed ${UUID} successfully."
echo "On GNOME Wayland, newly installed extensions require restarting your session:"
echo "  1. Log out and log back in."
echo "  2. Enable the extension with:"
echo "       gnome-extensions enable ${UUID}"
