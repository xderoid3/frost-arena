#!/usr/bin/env bash
# 雪境乱斗 · 隧道域名刷新脚本
# 读取 pubnet 运行时里 frost-arena 实例的最新公网域名 → 更新 config.js / tunnel.json → 同步 docs → 提交推送。
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
STATE="${PUBNET_STATE:-/home/user/.super_doubao/super-doubao-runtime/workspace/.pubnet/tunnels.json}"
HOST="$(python3 - "$STATE" <<'PY'
import json,sys,urllib.parse
try:
    data=json.load(open(sys.argv[1],encoding='utf-8'))
    for t in data.get('tunnels',[]):
        if t.get('name')=='frost-arena' and t.get('url'):
            print(urllib.parse.urlparse(t['url']).hostname); break
except Exception:
    pass
PY
)"
if [ -z "$HOST" ]; then echo "[update_tunnel] 未找到 frost-arena 隧道域名"; exit 1; fi
OLD="$(python3 - "$ROOT/www/tunnel.json" <<'PY'
import json,sys
try: print(json.load(open(sys.argv[1],encoding='utf-8')).get('host',''))
except Exception: print('')
PY
)"
if [ "$HOST" = "$OLD" ] && [ "${FORCE_UPDATE:-0}" != "1" ]; then echo "[update_tunnel] 域名未变化: $HOST"; exit 0; fi
echo "[update_tunnel] 公网域名: ${OLD:-<none>} → $HOST"
python3 - "$ROOT" "$HOST" <<'PY'
import json,re,sys,time,os
root,host=sys.argv[1],sys.argv[2]
p=os.path.join(root,'www/js/config.js')
s=open(p,encoding='utf-8').read()
s=re.sub(r"WS_URL:\s*'[^']*'", f"WS_URL: 'wss://{host}/ws'", s)
s=re.sub(r"HEALTH_URL:\s*'[^']*'", f"HEALTH_URL: 'https://{host}/health'", s)
s=re.sub(r"TUNNEL_HOST:\s*'[^']*'", f"TUNNEL_HOST: '{host}'", s)
open(p,'w',encoding='utf-8').write(s)
info={'host':host,'ws':f'wss://{host}/ws','health':f'https://{host}/health','updatedAt':time.strftime('%Y-%m-%d %H:%M:%S')}
for d in ('www','docs'):
    os.makedirs(os.path.join(root,d),exist_ok=True)
    json.dump(info,open(os.path.join(root,d,'tunnel.json'),'w',encoding='utf-8'),ensure_ascii=False,indent=2)
PY
rm -rf "$ROOT/docs"; mkdir -p "$ROOT/docs"; cp -R "$ROOT/www/." "$ROOT/docs/"
cd "$ROOT"
if [ -d .git ] && [ "${NO_PUSH:-0}" != "1" ]; then
  git add -A
  git commit -q -m "deploy: tunnel host -> $HOST" || true
  git push -q origin main || true
fi
echo "[update_tunnel] 已更新 config.js / tunnel.json / docs（Pages 约 1 分钟后生效；APK 运行时也会自动拉取 tunnel.json）"