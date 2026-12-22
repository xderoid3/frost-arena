#!/usr/bin/env python3
"""雪境乱斗 · 免费公网隧道自愈守护
每 25 秒：
  1) 检查 pubnet 注册表里的 frost-arena 域名是否变化 → 变化则运行 update_tunnel.sh 刷新配置并推送 Pages
  2) 对公网 /health 做健康检查，连续 3 次失败 → 自动重建 localhost.run 隧道并刷新配置
用法：python3 deploy/tunnel_watch.py  （由 setsid nohup 启动）
"""
import json, os, subprocess, sys, time, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STATE = "/home/user/.super_doubao/super-doubao-runtime/workspace/.pubnet/tunnels.json"
PUB = "/home/user/.super_doubao/super-doubao-runtime/workspace/.pubnet/pubnet.py"
if not os.path.exists(PUB):
    PUB = "/home/user/.doubao/agent_mode/workspace/.user_skills/public-network-setup/scripts/pubnet.py"
LOG = os.path.join(ROOT, "logs", "tunnel_watch.log")
os.makedirs(os.path.dirname(LOG), exist_ok=True)

def log(msg):
    line = time.strftime("[%F %T] ") + msg
    print(line, flush=True)
    try:
        with open(LOG, "a", encoding="utf-8") as f:
            f.write(line + "\n")
    except Exception:
        pass

def registry_host():
    try:
        data = json.load(open(STATE, encoding="utf-8"))
        for t in data.get("tunnels", []):
            if t.get("name") == "frost-arena" and t.get("url"):
                return urllib.parse.urlparse(t["url"]).hostname
    except Exception:
        pass
    return None

def configured_host():
    try:
        return json.load(open(os.path.join(ROOT, "www", "tunnel.json"), encoding="utf-8")).get("host")
    except Exception:
        return None

def health_ok(host):
    if not host:
        return False
    try:
        req = urllib.request.Request("https://%s/health?t=%d" % (host, int(time.time())),
                                     headers={"User-Agent": "frost-arena-watch/1.0"})
        with urllib.request.urlopen(req, timeout=14) as r:
            if r.status != 200:
                return False
            j = json.loads(r.read().decode("utf-8"))
            return bool(j.get("ok"))
    except Exception:
        return False

def run(cmd, timeout=80):
    try:
        p = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)
        return p.returncode, (p.stdout or "") + (p.stderr or "")
    except Exception as e:
        return 1, str(e)

def update_config(force=False):
    env = os.environ.copy()
    env["NO_PUSH"] = "0"
    if force:
        env["FORCE_UPDATE"] = "1"
    rc, out = run(["bash", os.path.join(ROOT, "deploy", "update_tunnel.sh")], timeout=120)
    log("update_tunnel rc=%d: %s" % (rc, out.strip().splitlines()[-1] if out.strip() else ""))

def main():
    log("tunnel_watch 启动（pid=%d）" % os.getpid())
    fails = 0
    host = None
    while True:
        try:
            reg = registry_host()
            cur = configured_host()
            if reg and reg != cur:
                log("发现隧道域名变化: %s → %s" % (cur, reg))
                update_config()
                host = reg
                fails = 0
            if not host:
                host = reg or cur
            if fails == 0 or host is None:
                # 首次或重建后等待隧道就绪
                time.sleep(4)
            if health_ok(host):
                if fails:
                    log("公网健康检查恢复: %s" % host)
                fails = 0
            else:
                fails += 1
                log("公网健康检查失败 %d/3 (%s)" % (fails, host))
                if fails >= 3:
                    log("连续失败，重建 localhost.run 隧道…")
                    run([sys.executable, PUB, "stop", "--name", "frost-arena"], timeout=40)
                    time.sleep(1)
                    rc, out = run([sys.executable, PUB, "create-ssh", "--port", "8787", "--platform", "localhost.run", "--name", "frost-arena"], timeout=60)
                    log("重建隧道 rc=%d" % rc)
                    host = registry_host()
                    log("新隧道域名: %s" % host)
                    update_config(force=True)
                    fails = 0
        except Exception as e:
            log("watch 异常: %s" % e)
        time.sleep(25)

if __name__ == "__main__":
    main()