#!/usr/bin/env bash
# Lệnh đầu vào 1 bước (chạy nhiều lần được): chưa cài thì cài, đã cài thì cập nhật, rồi kiểm tra.
#   bash setup.sh [--with-content] [các cờ của install.mjs]
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
exec bash "$SCRIPT_DIR/install.sh" --setup "$@"
