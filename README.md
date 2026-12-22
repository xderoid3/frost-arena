# 雪境乱斗 · Frost Arena ❄

一款以冰雪竞技场为舞台的轻量动作肉鸽游戏：**单机 PVE、联机自定义 PVE（奖励 ×0.2）、1v1 随机匹配 PVP**，网页与安卓 APK 共用同一套前端。

| 入口 | 地址 |
|---|---|
| 🌐 在线游玩（GitHub Pages） | https://xderoid3.github.io/frost-arena/ |
| 📡 免费联机服务器健康检查 | https://bab7ad3aef7c60.app.lhr.life/health |
| 🧭 当前联机节点（自动更新） | https://xderoid3.github.io/frost-arena/tunnel.json |
| 📦 安卓 APK | [GitHub Releases 下载](https://github.com/xderoid3/frost-arena/releases/download/v1.0.0/frost-arena-v1.0.0.apk)（`dist/雪境乱斗.apk` 同文件） |

> 联机服务器通过免费 `localhost.run` SSH 隧道暴露本机 Node 权威服务器（端口 8787）。免费隧道重启后域名会变化：`deploy/tunnel_watch.py` 每 25 秒巡检并自愈（发现换域名/连续 3 次健康检查失败 → 重建隧道 → 刷新 `config.js`、`tunnel.json` 并推送 Pages）；前端（含已安装的 APK）启动及每 60 秒会从 GitHub Pages 拉取 `tunnel.json` 自动跟随最新节点，**无需手动改配置**。

---

## 玩法规则

### 主页（单机 UI）
- 左上：资源栏（🪙 金币 / 🧊 材料总数 / `\数`）。
- 右上：**🏹 单机 PVE**（快速定位开始面板）、**🌐 联机 PVE**（自定义双人讨伐）、**⚔ 匹配 PVP**（1v1 随机匹配）。
- 中央：角色预览与属性、角色选择/解锁、单机模式卡、背包与装备、对话框指令。

### 角色
| 角色 | 定位 | 生命 | 攻击 | 速度 | 技能（CD） | 解锁 |
|---|---|---|---|---|---|---|
| 弓箭手 | 远程 | 82 | 14 | 198 | 三连箭（7s） | 免费 |
| 剑士 | 近战 | 118 | 22 | 184 | 旋风斩（8s） | 免费 |
| 前锋 | 坦克 | 158 | 27 | 170 | 野蛮冲撞（9s） | 免费 |
| 雪人 | 控场 | 178 | 18 | 146 | 极寒暴雪（10s） | **100 金币** |

所有角色均自动瞄准、自动普攻；玩家控制移动与主动技能（移动端左摇杆，PC `WASD` / 方向键 + `空格`，`Esc` 退出）。

### 单机 PVE
- **小局**：5 波 × 2 小兵 = 固定 **10 小兵**，无 BOSS（满通 10 金币）。
- **大局**：5 波 × 4 小兵 = **20 小兵 + 1 BOSS**（第 5 波后登场，满通 20 金币 + 1 装备）。
- **5 波一 BOSS**：自定义模式下每满 5 波（`wave % 5 === 0`）刷 1 个 BOSS。
- **1 小兵 = 1 金币**；BOSS 必掉 1 件随机品质装备；材料掉落池为空（材料系统未开放，BOSS 不掉材料）。
- **死亡或主动退出都会结算**已获得的奖励（倍率 ×1）；通关同样结算。

### 联机 PVE（随机匹配，自定义）
- 两名玩家随机匹配，先排队者为房主，其自定义配置生效：波数 1–10、每波小兵 1–8、每 5 波 BOSS 开关、难度（轻松 ×0.8 / 标准 ×1.0 / 困难 ×1.3），并提供小局 / 大局预设。
- 联机 PVE 奖励 **×0.2**：金币 `floor(小兵击杀 × 0.2)`（向下取整）；BOSS 装备每件按 20% 概率保留，未保留的计入 `dropsLost`；材料恒为 0。
- 任意一方阵亡、主动退出或全队团灭时立即按当前进度结算；队友离开后另一方可继续战斗。

### 联机 PVP（1v1 随机匹配）
- 先拿 **3 杀**获胜，限时 110 秒（时间到按击杀 / 血量判定）；阵亡 1.6 秒后在出生点复活。
- 血量 ×1.3；自动攻击最近对手，手动放技能；对手退出 / 掉线判己方获胜。
- PVP 不结算金币与装备，仅累计 `PVP 胜场`。

### 装备
- 4 种品质：普通 / 稀有 / 史诗 / 传说；部位：武器 / 护甲 / 靴子 / 饰品；属性为 `攻击% / 生命 / 移速% / 冷却缩减%`。
- 掉落装备自动放入背包，评分更高者自动装备，可在「背包与装备」中手动切换。
- 联机时服务器只接受 `tplId`，按装备模板在服务端重算加成，防止客户端伪造。

### 对话框指令（主页底部输入框）
| 指令 | 作用 | 示例 |
|---|---|---|
| `\` | 有什么：查看帮助、当前角色 / 材料 / 金币 / `\数` | `\` |
| `\1` | 增加角色。成本支持 `金币N`、`任意材料N`、`材料名N`（连写或空格均可）；首个非成本词为角色名，不给名字自动命名；不给成本则免费并直接解锁；重名报错。名字关键词决定模板（弓/箭/射→弓箭手，剑/刀→剑士，前锋/盾/坦→前锋，雪/冰/霜/寒→雪人） | `\1 金币100 任意材料10`、`\1 雪人猎手 金币80 冰晶5` |
| `\2` | 增加材料；`金币N` 会直接加金币（方便解锁 / 测试）；裸数字视为任意材料 | `\2 任意材料10`、`\2 冰晶 5`、`\2 金币100` |
| `\3 [N]` | 增加 `\数`（默认 +1，非正整数报错） | `\3 1`、`\3 5` |

自定义角色会出现在角色栏中，按 `\1` 设置的解锁条件消耗金币 / 材料解锁。

---

## 技术架构

```
frost-arena/
├─ www/                  # 前端（GitHub Pages 与 APK 共用）
│  ├─ index.html         # 主页 / 战斗 HUD / 弹窗容器
│  ├─ css/style.css      # 深色冰雪玻璃拟态样式（响应式 + 战斗 HUD）
│  ├─ favicon.svg
│  └─ js/
│     ├─ core.js         # UMD 共享核心：角色/装备表、FrostSim 模拟、PVE/PVP 规则、结算
│     ├─ console.js      # UMD 指令解析：\ / \1 / \2 / \3
│     ├─ render.js       # Canvas 程序化渲染：竞技场、角色、小兵、BOSS、粒子、飘字
│     ├─ net.js          # WebSocket 客户端封装（连接超时、心跳、自动重连状态）
│     ├─ config.js       # 联机节点（WS_URL / HEALTH_URL）配置
│     └─ app.js          # 应用主逻辑：存档、主页、解锁、匹配、战斗、结算、背包、输入、音效
├─ server/
│  ├─ server.js          # Node + ws 权威联机服务器（HTTP /health、/api/status、WebSocket）
│  ├─ package.json       # 依赖：ws@8
│  └─ run_forever.sh     # 守护启动脚本（崩溃 2 秒自动拉起）
├─ tests/
│  ├─ core.test.js       # 共享核心规则测试（21 项）
│  ├─ server.test.js     # 联机服务器端到端测试（7 项，随机端口）
│  └─ ui_smoke.py        # Playwright 无头浏览器 UI 冒烟测试
├─ deploy/
│  ├─ update_tunnel.sh   # 隧道域名刷新 → 更新 config.js / tunnel.json + 同步 docs + 推送
│  ├─ tunnel_watch.py    # 隧道自愈守护：域名变化跟随 + 公网健康检查失败自动重建
│  └─ build_apk.sh       # APK 构建与校验脚本
├─ docs/                 # GitHub Pages 发布目录（www 的同步副本）
└─ dist/                 # APK 产物（不入库）
```

### 联机协议（WebSocket JSON）
- 客户端 → 服务器：`hello {name, char, equip:{tplId}|null}`、`queue {mode, config}`、`cancel`、`leave`、`input {mx,my,skill}`、`ping`
- 服务器 → 客户端：`hello_required`、`welcome {id,name,charId,pveMul,queues,...}`、`queued {mode,pos,queue}`、`presence`、`matched {roomId,mode,config,you,players,hostId,countdown,pveMul}`、`start`、`state {s,ev}`、`settled {you,reason,reward,summary,multiplier}`、`end {mode:'pvp',you,win,reason,winnerId,players,duration}`、`teammateLeft`、`matchCancelled`、`cancelled`、`error`、`pong`
- 服务器 30Hz 推进模拟、15Hz 广播快照；匹配每 220ms 撮合一次，排队满 2 人后 3 秒倒计时自动开战。

### 本地运行
```bash
# 1) 安装并启动联机服务器（默认端口 8787，可用 PORT 覆盖）
cd server && npm install && node server.js
# 2) 启动前端静态站（开发调试）
cd www && python3 -m http.server 8090
# 打开 http://localhost:8090/index.html
```
> 本机用 `localhost/127.0.0.1` 打开时，前端自动连接 `ws://<host>:8787/ws` 与 `http://<host>:8787/health`；其他来源（GitHub Pages / APK `file://`）使用 `www/js/config.js` 里的公网地址。

### 运行测试
```bash
node tests/core.test.js        # 21 项 PASS
node tests/server.test.js      # 7 项 PASS（需 server/node_modules/ws）
python3 tests/ui_smoke.py      # 需本地 8787 服务器 + 8090 静态站 + Playwright Chromium
```

### 部署
- **GitHub Pages**：发布目录 `docs/`（`www` 的同步副本），地址 https://xderoid3.github.io/frost-arena/
- **免费公网联机**：`public-network-setup` 的 `localhost.run` SSH 隧道 → `127.0.0.1:8787`；已启用实例 watchdog、`keepalive`（每 5 分钟）与 `guard-1985`（全灭重建，80 天生命周期）。
- **APK**：`apk-builder` 的 `webview` 模式打包 `www/`，加载 `file:///android_asset/index.html`，自带 INTERNET 权限与 DOM Storage。

### 已知限制
- 材料系统未开放：`MATERIAL_DROP_POOL = []`，BOSS 永远不掉材料；`\2` 仅用于创建 / 查看材料与解锁自定义角色。
- 免费隧道域名为半固定：SSH 隧道重启会更换域名；`tunnel_watch.py` 自愈后会推送新 `tunnel.json`，网页与 APK 自动跟随（Pages 发布约需 1 分钟）。APK 的单机模式完全离线，不依赖隧道或联网。
- 联机 PVE 奖励倍率按需求实现为 ×0.2（不是“减少 0.2”）。