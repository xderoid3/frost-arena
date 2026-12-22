#!/usr/bin/env bash
# 雪境乱斗 · 隧道域名刷新脚本
# 当 localhost.run 隧道重启后域名变化时运行本脚本：
#   1) 从 pubnet 运行时读取 frost-arena 实例的最新公网域名
#   2) 更新 www/js/config.js 的 WS_URL / HEALTH_URL / TUNNEL_HOST
#   3) 同步 www → docs（GitHub Pages 发布目录）并提交推送
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
STATE="/home/user/.super_doubao/super-doubao-runtime/workspace/.pubnet/tunnels.json"
HOST="$(python3 - "$STATE" <<'PY'
import json,sys,urllib.parse
try:
    data=json.load(open(sys.argv[1],encoding='utf-8'))
    for t in data.get('tunnels',[]):
        if t.get('name')=='frost-arena' and t.get('url'):
            print(urllib.parse.urlparse(t['url']).hostname); break
except Exception as e:
    print('',end='')
PY
)"
if [ -z "$HOST" ]; then echo "未找到 frost-arena 隧道域名，请先运行 pubnet.py list"; exit 1; fi
echo "[update_tunnel] 最新公网域名: $HOST"
python3 - "$ROOT/www/js/config.js" "$HOST" <<'PY'
import re,sys
path,host=sys.argv[1],sys.argv[2]
s=open(path,encoding='utf-8').read()
s=re.sub(r"WS_URL:\s*'[^']*'", f"WS_URL: 'wss://{host}/ws'", s)
s=re.sub(r"HEALTH_URL:\s*'[^']*'", f"HEALTH_URL: 'https://{host}/health'", s)
s=re.sub(r"TUNNEL_HOST:\s*'[^']*'", f"TUNNEL_HOST: '{host}'", s)
open(path,'w',encoding='utf-8').write(s)
PY
rm -rf "$ROOT/docs"; mkdir -p "$ROOT/docs"; cp -R "$ROOT/www/." "$ROOT/docs/"
cd "$ROOT"
if [ -d .git ]; then
  git add -A
  git commit -m "deploy: refresh public tunnel host to $HOST" || true
  git push origin main || true
fi
echo "[update_tunnel] config.js 与 docs/ 已更新（APK 需重新运行 deploy/build_apk.sh 才会带新域名）"