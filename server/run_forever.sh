#!/usr/bin/env bash
# 雪境乱斗联机服务器守护启动：崩溃后 2 秒自动拉起
cd "$(dirname "$0")/.." || exit 1
mkdir -p logs
while true; do
  PORT="${PORT:-8787}" node server/server.js >> logs/server.log 2>&1
  echo "[run_forever] $(date '+%F %T') server exited, restarting in 2s..." >> logs/server.log
  sleep 2
done