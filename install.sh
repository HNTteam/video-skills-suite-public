#!/usr/bin/env bash
# Bộ cài 1 lệnh cho video-skills-suite (macOS / Linux)
#   bash /đường-dẫn/video-skills-suite/install.sh [--workspace ~/Du-an] [--yes] [--skip-system] [--offline]
# 1) Kiểm tra Node >= 18 — thiếu thì tự cài (brew trên macOS, NodeSource/apt trên Linux)
# 2) Chạy install.mjs (tự cài ffmpeg/Python/pip, nối skill, sinh AGENTS.md/CLAUDE.md, npm install, doctor)
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

node_major() {
  if command -v node >/dev/null 2>&1; then node -v | sed -E 's/^v([0-9]+).*/\1/'; else echo 0; fi
}

if [ "$(node_major)" -lt 18 ]; then
  echo "[bootstrap] Chưa có Node.js >= 18 — đang cài Node LTS..."
  if [ "$(uname)" = "Darwin" ] && command -v brew >/dev/null 2>&1; then
    brew install node
  elif command -v apt-get >/dev/null 2>&1; then
    SUDO=""; [ "$(id -u)" -ne 0 ] && SUDO="sudo"
    curl -fsSL https://deb.nodesource.com/setup_lts.x | $SUDO -E bash -
    $SUDO apt-get install -y nodejs
  elif command -v dnf >/dev/null 2>&1; then
    SUDO=""; [ "$(id -u)" -ne 0 ] && SUDO="sudo"
    $SUDO dnf install -y nodejs
  else
    echo "[bootstrap] Không tìm thấy brew/apt/dnf. Cài Node LTS tại https://nodejs.org rồi chạy lại."
    exit 1
  fi
fi

# setup.sh gọi với --setup đứng đầu: chạy lệnh đầu vào (cài hoặc cập nhật), không thì chạy thẳng install.mjs
ENTRY="install.mjs"
if [ "${1:-}" = "--setup" ]; then ENTRY="scripts/setup.mjs"; shift; fi
echo "[bootstrap] Node $(node -v) OK — chạy $ENTRY..."
node "$SCRIPT_DIR/$ENTRY" "$@"
