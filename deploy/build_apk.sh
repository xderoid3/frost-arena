#!/usr/bin/env bash
# 雪境乱斗 · APK 构建与校验
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
S="/home/user/.doubao/agent_mode/workspace/.user_skills/apk-builder/scripts"
VER="$(python3 -c "import re;print(re.search(r\"VERSION: '([^']+)'\", open('$ROOT/www/js/config.js',encoding='utf-8').read()).group(1))")"
OUT="$ROOT/dist/frost-arena-v${VER}.apk"
mkdir -p "$ROOT/dist"
python3 "$S/build_apk.py" --lang webview --app-name "雪境乱斗" --package com.xderoid3.frostarena \
  --version "$VER" --assets-dir "$ROOT/www" --out "$OUT"
python3 "$S/verify_apk.py" "$OUT" --deep
echo "[build_apk] 产物: $OUT"