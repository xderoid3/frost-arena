#!/usr/bin/env python3
"""雪境乱斗 v2.13 前端端到端冒烟测试（Playwright + Chromium 无头）
覆盖：新手教程 / 主页 / 重生金币倍率 / 2倍速 / 阵容与扩容 / 雪人双技能 / 盔甲解锁与双技能 / 熔岩弓箭手解锁与双技能 / 尸变剑士1.0 ASD 研究体解锁与双技能 / BOSS 25% 装甲 + 45% 黑暗半固体材料掉落 / BOSS挑战 5 BOSS +350 金币 / BOSS挑战每日 3 次上限与跨日重置 / BOSS 25% 材料掉落 / 大厅聊天（跨客户端收发 / 在线人数 / XSS 转义 / 限速 / 安全审核：链接·广告联系方式·辱骂低俗·刷屏·重复·绕过客户端拦截·举报屏蔽 / 进对局断开与返回重连） / 无尽 PVE / 公共免费中继联机 PVE + PVP / 账号云存档（注册·跨端登录·密码错误·云端更新保护·离线兜底）
"""
import json, re, sys, time
from playwright.sync_api import sync_playwright

BASE = "http://127.0.0.1:8090/index.html"
errors = []

def hook(page, tag):
    page.on("pageerror", lambda e: errors.append(f"[{tag}] pageerror: {e}"))
    page.on("console", lambda m: errors.append(f"[{tag}] console.{m.type}: {m.text}") if m.type == "error" else None)

def check(cond, msg):
    print(("  PASS  " if cond else "  FAIL  ") + msg)
    if not cond:
        errors.append("ASSERT FAIL: " + msg)

def wait_for(page, fn, timeout=12000, step=200):
    end = time.time() + timeout / 1000.0
    while time.time() < end:
        try:
            if fn(page):
                return True
        except Exception:
            pass
        page.wait_for_timeout(step)
    return False

def in_battle(page):
    return page.locator("#battleScreen").is_visible() and not page.locator("#app").is_visible()

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, executable_path="/usr/local/bin/chromium",
                                args=["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=swiftshader"])
    ctx = browser.new_context(viewport={"width": 420, "height": 900})
    page = ctx.new_page(); hook(page, "A")
    page.goto(BASE, wait_until="load")
    page.wait_for_timeout(800)

    print("== 新手教程（首次进入自动弹出）/ 对话框指令已移除 ==")
    check(page.locator("#modalRoot").is_visible() and "新手教程" in page.locator("#modalCard").inner_text(), "首次进入自动弹出新手教程")
    check(page.locator("#tutStepLabel").inner_text() == "第 1 / 6 步", "教程从第 1 / 6 步开始")
    check("摇杆" in page.locator("#modalCard").inner_text() and "退出并结算" in page.locator("#modalCard").inner_text() and "5×" in page.locator("#modalCard").inner_text(), "教程第 1 步：操作 / 结算 / 1×~5× 倍速说明")
    check(page.locator("#tutPrev").is_disabled(), "第 1 步「上一步」禁用")
    check(page.locator("#consoleInput").count() == 0 and page.locator("#consoleLog").count() == 0 and page.locator("#consoleForm").count() == 0, "对话框输入/日志/表单已移除")
    check(page.locator("#chipMat").count() == 1 and page.locator("#chipMat").inner_text().strip() == "装甲 0" and page.locator("#chipDark").count() == 1 and page.locator("#chipDark").inner_text().strip() == "黑暗半固体 0" and page.locator("#chipSlash").count() == 0, "顶部显示装甲与黑暗半固体材料数量，\\数指令入口已移除")
    check(page.locator(".quick-chips").count() == 0, "指令快捷按钮已移除")
    page.click("#tutNext"); page.wait_for_timeout(150)
    check(page.locator("#tutStepLabel").inner_text() == "第 2 / 6 步" and "上限 ∞" in page.locator("#modalCard").inner_text() and "上阵 +1" in page.locator("#modalCard").inner_text(), "教程第 2 步：无限阵容 / 重复上阵 / 每次 +100")
    page.click("#tutNext"); page.wait_for_timeout(150)
    tut3 = page.locator("#modalCard").inner_text()
    check("无尽·高局" in tut3 and "20 小兵" in tut3 and "重生" in tut3 and "25%" in tut3 and "装甲" in tut3 and "45%" in tut3 and "黑暗半固体" in tut3 and "BOSS挑战" in tut3 and "350 金币" in tut3 and "每天最多挑战" in tut3 and "3 次" in tut3, "教程第 3 步：小局/大局/无尽、BOSS挑战 350 金币与每日 3 次、重生与 BOSS 25% 装甲 / 45% 黑暗半固体")
    page.click("#tutNext"); page.wait_for_timeout(150)
    tut4 = page.locator("#modalCard").inner_text()
    check("雪球狂砸" in tut4 and "5 秒" in tut4 and "极寒暴雪" in tut4 and "盔甲" in tut4 and "旋劈" in tut4 and "护盾" in tut4 and "75%" in tut4 and "熔岩弓箭手" in tut4 and "熔岩箭雨" in tut4 and "熔岩爆裂" in tut4 and "尸变剑士1.0 ASD 研究体" in tut4 and "腐化回旋斩" in tut4 and "ASD 暴走" in tut4 and "450 金币" in tut4 and "黑暗半固体" in tut4, "教程第 4 步：雪人 / 盔甲 / 熔岩弓箭手 / 尸变剑士1.0 ASD 研究体双技能与解锁条件")
    page.click("#tutNext"); page.wait_for_timeout(150)
    check("装备" in page.locator("#modalCard").inner_text() and "BOSS" in page.locator("#modalCard").inner_text(), "教程第 5 步：BOSS 装备与背包")
    page.click("#tutNext"); page.wait_for_timeout(150)
    check("公共免费" in page.locator("#modalCard").inner_text() and "1v1" in page.locator("#modalCard").inner_text() and "3 杀" in page.locator("#modalCard").inner_text() and "大厅聊天" in page.locator("#modalCard").inner_text() and "安全审核" in page.locator("#modalCard").inner_text() and "举报并屏蔽" in page.locator("#modalCard").inner_text(), "教程第 6 步：公共免费联机 PVE / PVP 与大厅聊天安全审核")
    check("开始冒险" in page.locator("#tutNext").inner_text(), "最后一步按钮为「开始冒险」")
    page.click("#tutNext"); page.wait_for_timeout(350)
    check(not page.locator("#modalRoot").is_visible(), "完成教程后弹窗关闭")
    check(page.locator("#tutorialCard").is_visible() and page.locator("#btnTutorial").is_visible(), "主页显示新手教程卡片与打开按钮")
    page.click("#btnTutorial"); page.wait_for_timeout(150)
    check(page.locator("#tutStepLabel").inner_text() == "第 1 / 6 步", "可随时从主页重新打开教程（回到第 1 步）")
    page.click("#modalCard [data-modal-close]"); page.wait_for_timeout(150)
    check(not page.locator("#modalRoot").is_visible(), "教程弹窗可关闭")
    page.reload(wait_until="load"); page.wait_for_timeout(700)
    check(not page.locator("#modalRoot").is_visible(), "已看过教程后刷新不再自动弹出")
    check(page.locator("#footerVer").inner_text().strip() == "v2.13.1", "页脚版本 v2.13.1")

    print("== 主页 / 阵容 / 扩容 ==")
    check(page.locator("#roster .char-card").count() == 8, "首页角色卡 = 8（弓箭手/剑士/前锋/雪人/盔甲/熔岩弓箭手/尸变剑士1.0/尸变剑士1.2 PRO）")
    check(page.locator("#roster .char-card.selected").count() == 1, "默认选中 1 个主战角色")
    check(page.locator("#roster .char-card.locked").count() == 5, "雪人、盔甲、熔岩弓箭手、尸变剑士1.0 与 PRO 初始为锁定状态")
    check("金币125 + 装甲1" in page.locator('#roster .char-card[data-id="armor"] .char-cost').inner_text() and "125 金币 + 装甲×1 解锁" in page.locator('#roster .char-card[data-id="armor"] .char-unlock-btn').inner_text(), "盔甲卡显示解锁条件：125 金币 + 装甲×1")
    check("金币150" in page.locator('#roster .char-card[data-id="lava"] .char-cost').inner_text() and "150 金币解锁" in page.locator('#roster .char-card[data-id="lava"] .char-unlock-btn').inner_text(), "熔岩弓箭手卡显示解锁条件：150 金币")
    zc = page.locator('#roster .char-card[data-id="zombie"]')
    check("金币450 + 黑暗半固体1" in zc.locator(".char-cost").inner_text() and "450 金币 + 黑暗半固体×1 解锁" in zc.locator(".char-unlock-btn").inner_text(), "尸变剑士卡显示解锁条件：450 金币 + 黑暗半固体×1")
    check(zc.locator(".char-name").inner_text().strip() == "尸变剑士1.0 ASD 研究体" and zc.locator(".char-name").evaluate("el => getComputedStyle(el).whiteSpace") == "normal", "长角色名「尸变剑士1.0 ASD 研究体」完整显示不省略")
    pc = page.locator('#roster .char-card[data-id="zombiePro"]')
    check("金币900 + 黑暗半固体2" in pc.locator(".char-cost").inner_text() and "900 金币 + 黑暗半固体×2 解锁" in pc.locator(".char-unlock-btn").inner_text(), "尸变剑士1.2 PRO 卡显示解锁条件：900 金币 + 黑暗半固体×2")
    check(pc.locator(".char-name").inner_text().strip() == "尸变剑士1.2 PRO", "PRO 角色名显示为「尸变剑士1.2 PRO」")
    check(page.locator("#heroName").inner_text() == "弓箭手", "英雄预览显示弓箭手")
    check(page.locator("#lineupCount").inner_text() == "1/2", "默认阵容容量 2，当前 1/2")
    check(page.locator("#lineupChips .lineup-chip.main").count() == 1, "阵容面板显示 1 名主战")
    check(page.locator(".mode-card").count() == 4, "单机模式卡 = 4（小局 / 大局 / 无尽 / BOSS挑战）")
    check(page.locator(".mode-card.active").get_attribute("data-mode") == "endless", "默认选中「无尽·高局」")
    check("无尽" in page.locator("#startModeLabel").inner_text(), "开始按钮默认显示 无尽·高局")
    bc = page.locator('.mode-card[data-mode="bossrush"]').inner_text()
    check("BOSS挑战" in bc and "5 个 BOSS" in bc and "350 金币" in bc and "今日剩余 3/3 次" in bc, "BOSS挑战模式卡：5 个 BOSS / 通关 350 金币 / 今日剩余 3/3 次")
    check(page.locator("#heroSkill2Box").is_visible() is False, "弓箭手无第二技能，技能2 隐藏")
    check(page.locator("#chatCard").is_visible() and page.locator("#chatLog").is_visible() and page.locator("#chatInput").get_attribute("maxlength") == "60" and page.locator("#chatSendBtn").count() == 1, "主页显示大厅聊天卡片：消息区 / 60 字输入框 / 发送按钮")
    check("大厅聊天" in page.locator("#chatCard").inner_text() and "所有在线玩家可见" in page.locator("#chatCard").inner_text(), "大厅聊天卡片包含公共大厅说明")
    check(page.locator("#chatSafeBadge").is_visible() and "安全审核" in page.locator("#chatSafeBadge").inner_text() and "已开启安全审核" in page.locator("#chatCard").inner_text() and "举报并屏蔽" in page.locator("#chatCard").inner_text(), "大厅聊天显示「🛡️ 安全审核」标识与拦截/屏蔽说明")

    print("== 主页重生：消耗 500→1000→1500…，金币清零，倍率每次 +0.5× 无上限 ==")
    check(page.locator("#rebirthCard").is_visible(), "主页显示重生卡片")
    check(page.locator("#rebirthCount").inner_text() == "0 次" and page.locator("#rebirthMult").inner_text() == "×1.0" and page.locator("#rebirthCost").inner_text() == "500 金币", "初始重生：0 次 / 倍率 ×1.0 / 下次 500 金币")
    check("500" in page.locator("#btnRebirth").inner_text() and "清零" in page.locator("#btnRebirth").inner_text(), "重生按钮显示首次 500 金币并提示金币清零")
    page.click("#btnRebirth"); page.wait_for_timeout(200)
    check("金币不足" in page.locator("#toastRoot").inner_text() and not page.locator("#modalRoot").is_visible(), "金币不足时拦截重生并提示")
    def set_save(**kw):
        page.evaluate("(kw) => { const k='frost_arena_save_v1'; const s=JSON.parse(localStorage.getItem(k)||'{}'); Object.assign(s, kw); localStorage.setItem(k, JSON.stringify(s)); }", kw)
        page.reload(wait_until="load"); page.wait_for_timeout(650)
    def set_gold(n):
        set_save(gold=n)
    set_save(gold=800, rebirths=0)
    page.click("#btnRebirth"); page.wait_for_timeout(220)
    confirm = page.locator("#modalCard").inner_text()
    check("确认重生" in confirm and "500" in confirm and "×1.5" in confirm and "800" in confirm and "清零" in confirm, "重生确认弹窗说明 500 消耗 / 800 金币清零 / 倍率 ×1.5")
    page.click("#confirmCancelBtn"); page.wait_for_timeout(200)
    check(page.locator("#chipGold").inner_text() == "800" and page.locator("#rebirthCount").inner_text() == "0 次", "取消重生不扣金币、不增加重生次数")
    page.click("#btnRebirth"); page.wait_for_timeout(200)
    page.click("#confirmOkBtn"); page.wait_for_timeout(300)
    check(page.locator("#chipGold").inner_text() == "0", "首次重生后金币清零（800→0）")
    check(page.locator("#rebirthCount").inner_text() == "1 次" and page.locator("#rebirthMult").inner_text() == "×1.5" and page.locator("#rebirthCost").inner_text() == "1000 金币", "首次重生：1 次 / 倍率 ×1.5 / 下次 1000 金币")
    check("重生成功" in page.locator("#toastRoot").inner_text() and "×1.5" in page.locator("#toastRoot").inner_text(), "重生成功提示展示新倍率")
    set_save(gold=1600)
    check(page.locator("#chipGold").inner_text() == "1600", "重生次数与倍率持久化（刷新后仍 1 次 / ×1.5）")
    page.click("#btnRebirth"); page.wait_for_timeout(220)
    confirm2 = page.locator("#modalCard").inner_text()
    check("1000" in confirm2 and "×2.0" in confirm2 and "1500" in confirm2, "第 2 次重生确认：消耗 1000 / 倍率 ×2.0 / 下次 1500")
    page.click("#confirmOkBtn"); page.wait_for_timeout(300)
    check(page.locator("#chipGold").inner_text() == "0" and page.locator("#rebirthCount").inner_text() == "2 次" and page.locator("#rebirthMult").inner_text() == "×2.0" and page.locator("#rebirthCost").inner_text() == "1500 金币", "第 2 次重生：金币清零 / 2 次 / 倍率 ×2.0 / 下次 1500")
    set_save(gold=100, rebirths=0)
    check(page.locator("#chipGold").inner_text() == "100" and page.locator("#rebirthMult").inner_text() == "×1.0", "准备金币 100（雪人解锁用），倍率回到基线")

    print("== 解锁雪人 / 雪人双技能 ==")
    page.click('#roster .char-card[data-id="snowman"] .char-unlock-btn')
    page.wait_for_timeout(300)
    check(page.locator("#heroName").inner_text() == "雪人", "100 金币解锁雪人并设为主战")
    check(page.locator("#chipGold").inner_text() == "0", "解锁雪人扣除 100 金币")
    check(page.locator("#heroSkill2Box").is_visible(), "雪人英雄卡显示第二技能")
    check(page.locator("#heroSkillName").inner_text() == "雪球狂砸", "雪人技能1 = 雪球狂砸")
    check(page.locator("#heroSkill2Name").inner_text() == "极寒暴雪", "雪人技能2 = 极寒暴雪（原技能）")
    check(page.locator("#lineupCount").inner_text() == "2/2", "解锁后自动上阵：阵容 2/2")

    print("== 阵容上阵 / 扩容价格每次 +100（100→200→300→400）/ 上限 ∞ ==")
    page.click('[data-lineup="swordsman"]'); page.wait_for_timeout(200)
    check("阵容已满" in page.locator("#toastRoot").inner_text(), "容量满 2/2 时上阵第 3 人被拦截")
    page.click("#btnExpandLineup"); page.wait_for_timeout(200)
    check("金币不足" in page.locator("#toastRoot").inner_text(), "金币不足时扩容被拦截（需 100 金币）")
    set_gold(1000)
    check("需 100 金币" in page.locator("#btnExpandLineup").inner_text() and "上限 ∞" in page.locator("#btnExpandLineup").inner_text(), "首次扩容报价 100 金币，标注上限 ∞")
    page.click("#btnExpandLineup"); page.wait_for_timeout(250)
    check(page.locator("#lineupCount").inner_text() == "2/3", "第 1 次扩容：容量 2 → 3")
    check(page.locator("#chipGold").inner_text() == "900", "第 1 次扩容扣 100 金币（1000→900）")
    check("需 200 金币" in page.locator("#btnExpandLineup").inner_text(), "第 2 次扩容报价 200 金币")
    page.click("#btnExpandLineup"); page.wait_for_timeout(250)
    check(page.locator("#lineupCount").inner_text() == "2/4", "第 2 次扩容：容量 3 → 4")
    check(page.locator("#chipGold").inner_text() == "700", "第 2 次扩容扣 200 金币（900→700）")
    check("需 300 金币" in page.locator("#btnExpandLineup").inner_text(), "第 3 次扩容报价 300 金币")
    page.click("#btnExpandLineup"); page.wait_for_timeout(250)
    check(page.locator("#lineupCount").inner_text() == "2/5", "第 3 次扩容：容量 4 → 5")
    check(page.locator("#chipGold").inner_text() == "400", "第 3 次扩容扣 300 金币（700→400）")
    check("需 400 金币" in page.locator("#btnExpandLineup").inner_text(), "第 4 次扩容报价 400 金币（每次 +100）")
    check(not page.locator("#btnExpandLineup").is_disabled(), "达到 5 人后扩容按钮仍可用（上限 ∞）")
    page.click("#btnExpandLineup"); page.wait_for_timeout(250)
    check(page.locator("#lineupCount").inner_text() == "2/6", "第 4 次扩容：容量 5 → 6（突破旧上限 5）")
    check(page.locator("#chipGold").inner_text() == "0", "第 4 次扩容扣 400 金币（400→0）")
    check("需 500 金币" in page.locator("#btnExpandLineup").inner_text(), "第 5 次扩容报价 500 金币（继续 +100）")
    check(not page.locator("#btnExpandLineup").is_disabled(), "容量 6 时扩容按钮仍未禁用")
    page.click('[data-lineup="swordsman"]'); page.wait_for_timeout(200)
    check(page.locator("#lineupCount").inner_text() == "3/6", "扩容后可继续上阵：阵容 3/6")
    page.click('[data-lineup="swordsman"]'); page.wait_for_timeout(200)
    check(page.locator("#lineupCount").inner_text() == "4/6", "同一角色可重复上阵：剑士 ×2，阵容 4/6")
    check(page.locator("#lineupChips .lineup-chip").filter(has_text="剑士").count() == 2, "阵容面板出现 2 个剑士槽位")
    page.click('[data-lineup="swordsman"]'); page.wait_for_timeout(200)
    page.click('[data-lineup="swordsman"]'); page.wait_for_timeout(200)
    check(page.locator("#lineupCount").inner_text() == "6/6", "剑士继续重复上阵到新上限：6/6（4 个剑士）")
    check(page.locator("#lineupChips [data-lineup-remove]").count() == 5, "6 人阵容中 5 个队友槽位均有单独下阵按钮")
    page.click('[data-lineup="swordsman"]'); page.wait_for_timeout(200)
    check("阵容已满" in page.locator("#toastRoot").inner_text(), "6/6 满员后继续上阵被拦截")
    page.locator('#lineupChips [data-lineup-remove="5"]').click(); page.wait_for_timeout(200)
    check(page.locator("#lineupCount").inner_text() == "5/6", "点 ✕ 只下阵 1 个重复实例：5/6")
    page.click('[data-lineup="archer"]'); page.wait_for_timeout(200)
    check(page.locator("#lineupCount").inner_text() == "6/6", "主战弓箭手也可再上阵一名（重复角色）：6/6")
    check("已上阵 ×2" in page.locator('#roster .char-card[data-id="archer"] .char-lineup-tag').inner_text(), "弓箭手卡片显示已上阵 ×2")
    check(page.locator("#lineupChips .lineup-chip").filter(has_text="弓箭手").count() == 2 and page.locator("#lineupChips .lineup-chip").filter(has_text="剑士").count() == 3, "阵容含 2 弓箭手 + 3 剑士 + 主战雪人 = 6 人")
    page.click('#roster .char-card[data-id="archer"] .char-name'); page.wait_for_timeout(200)
    check(page.locator("#heroName").inner_text() == "弓箭手" and "弓箭手" in page.locator("#lineupChips .lineup-chip.main").inner_text(), "点击卡片切换主战为弓箭手")
    check(page.locator("#lineupCount").inner_text() == "6/6", "切换主战不丢失重复队友（仍 6/6）")
    check(page.locator("#heroSkill2Box").is_visible() is False, "切回弓箭手后技能2 隐藏")
    page.click('#roster .char-card[data-id="snowman"] .char-name'); page.wait_for_timeout(200)
    check(page.locator("#heroName").inner_text() == "雪人" and page.locator("#lineupCount").inner_text() == "6/6", "切回雪人主战，阵容仍 6/6")

    print("== 单机无尽 PVE：阵容 6 人（含重复角色）/ 双技能 / 重生倍率 / 退出结算 ==")
    set_save(rebirths=1)
    page.click("#btnStartPve"); page.wait_for_timeout(500)
    check(in_battle(page), "进入单机无尽 PVE 战斗界面")
    check("单机 PVE" in page.locator("#battleTitle").inner_text() and "无尽" in page.locator("#battleTitle").inner_text(), "战斗标题：单机 PVE · 无尽·高局")
    check("无尽" in page.locator("#battleSub").inner_text(), "HUD 副标题标注无尽模式：" + page.locator("#battleSub").inner_text())
    check(page.locator("#teamStrip .team-pill").count() == 6, "战场队伍条显示 6 名阵容角色（含重复弓箭手/剑士）")
    check(page.locator("#btnSpeed").is_visible() and page.locator("#btnSpeed").inner_text() == "⏩ 1×", "战斗界面显示倍速开关，默认 1×")
    page.click("#btnSpeed"); page.wait_for_timeout(60)
    check(page.locator("#btnSpeed").inner_text() == "⏩ 2×" and "on" in page.locator("#btnSpeed").get_attribute("class"), "点击开关切换到 2 倍速并高亮")
    check("show" in (page.locator("#battleToast").get_attribute("class") or ""), "2 倍速开启时战斗提示条显示")
    speed_saved = page.evaluate("() => { const k='frost_arena_save_v1'; return JSON.parse(localStorage.getItem(k)||'{}').speedMul; }")
    check(speed_saved == 2, "倍速状态写入存档（speedMul=2）")
    for spd in (3, 4, 5):
        page.click("#btnSpeed"); page.wait_for_timeout(60)
        check(page.locator("#btnSpeed").inner_text() == "⏩ %d×" % spd, "继续点击循环到 %d 倍速" % spd)
    speed_saved5 = page.evaluate("() => { const k='frost_arena_save_v1'; return JSON.parse(localStorage.getItem(k)||'{}').speedMul; }")
    check(speed_saved5 == 5, "5 倍速状态写入存档（speedMul=5）")
    page.click("#btnSpeed"); page.wait_for_timeout(220)
    mul_after_loop = page.evaluate("() => JSON.parse(localStorage.getItem('frost_arena_save_v1')||'{}').speedMul")
    check(page.locator("#btnSpeed").inner_text() == "⏩ 1×" and mul_after_loop == 1, "5× 之后再次点击回到 1 倍速（循环，存档 speedMul=1）")
    page.click("#btnSpeed"); page.wait_for_timeout(220)
    check(page.locator("#btnSpeed").inner_text() == "⏩ 2×", "重新开启 2 倍速进行实战验证")
    check(page.locator("#btnSkill2").is_visible(), "雪人战斗界面显示第二技能按钮")
    check(page.locator("#skillBtnName").inner_text() == "雪球狂砸" and page.locator("#skillBtnName2").inner_text() == "极寒暴雪", "双技能按钮名称正确")
    page.dispatch_event("#btnSkill", "pointerdown"); page.wait_for_timeout(350)
    check("就绪" not in page.locator("#skillCdText").inner_text(), "技能1 雪球狂砸进入冷却：" + page.locator("#skillCdText").inner_text())
    page.keyboard.press("q"); page.wait_for_timeout(350)
    check("就绪" not in page.locator("#skillCdText2").inner_text(), "Q 键释放技能2 极寒暴雪进入冷却：" + page.locator("#skillCdText2").inner_text())
    check(page.locator("#battleScore").inner_text().startswith("金币 +") and "重生×1.5" in page.locator("#battleScore").inner_text(), "单机 HUD 金币计数展示重生倍率：" + page.locator("#battleScore").inner_text())
    got_kill = wait_for(page, lambda pg: (lambda m: bool(m) and int(m.group(1)) >= 1)(re.search(r"金币 \+(\d+)", pg.locator("#battleScore").inner_text())), timeout=15000)
    check(got_kill, "阵容队友 AI 协同自动击杀小兵：" + page.locator("#battleScore").inner_text())
    page.click("#btnExitBattle"); page.wait_for_timeout(280)
    confirm_text = page.locator("#modalCard").inner_text()
    check("退出并结算" in confirm_text, "退出弹出确认结算弹窗")
    m_gold = re.search(r"可结算金币 \+(\d+)", confirm_text)
    m_kills = re.search(r"当前已击杀 (\d+) 只小兵", confirm_text)
    expected_gold = int(m_gold.group(1)) if m_gold else -1
    kills_now = int(m_kills.group(1)) if m_kills else -1
    check(expected_gold >= 1, f"确认弹窗展示当前可结算金币：+{expected_gold}")
    check("重生×1.5" in confirm_text and kills_now >= 1 and expected_gold == int(kills_now * 1.5 + 1e-9), f"退出确认金币按重生倍率结算：{kills_now} 击杀 × 1.5 → +{expected_gold}")
    page.click("#confirmOkBtn"); page.wait_for_timeout(380)
    card_text = page.locator("#modalCard").inner_text()
    check("已退出并结算" in card_text and "无尽模式" in card_text, "主动退出出现结算弹窗并标注无尽模式")
    check("重生倍率 ×1.5" in card_text, "结算弹窗标注重生倍率 ×1.5")
    check(f"+{expected_gold} 金币" in card_text, f"结算金币与确认时击杀一致：+{expected_gold}")
    page.click("#settleOkBtn"); page.wait_for_timeout(500)
    check(page.locator("#app").is_visible() and not page.locator("#battleScreen").is_visible(), "结算后返回主页")
    check(page.locator("#chipGold").inner_text() == str(expected_gold), f"结算金币入账：{expected_gold}")
    check(page.locator("#equipLine").inner_text() != "", "装备栏已渲染")

    print("== 小局 / 大局模式卡仍可用 ==")
    page.click('.mode-card[data-mode="big"]'); page.wait_for_timeout(150)
    check(page.locator(".mode-card.active").get_attribute("data-mode") == "big" and "大局" in page.locator("#startModeLabel").inner_text(), "切回大局模式卡")
    page.click('.mode-card[data-mode="small"]'); page.wait_for_timeout(150)
    check("小局" in page.locator("#startModeLabel").inner_text(), "切换小局模式卡")
    page.click('.mode-card[data-mode="bossrush"]'); page.wait_for_timeout(150)
    check(page.locator(".mode-card.active").get_attribute("data-mode") == "bossrush" and "BOSS挑战" in page.locator("#startModeLabel").inner_text(), "切换 BOSS挑战模式卡")
    page.click('.mode-card[data-mode="endless"]'); page.wait_for_timeout(150)

    print("== 背包弹窗 ==")
    page.click("#btnOpenBag"); page.wait_for_timeout(280)
    inv_text = page.locator("#modalCard").inner_text()
    check("背包与装备" in inv_text and "材料" in inv_text and "装甲" in inv_text and "25%" in inv_text and "黑暗半固体" in inv_text and "45%" in inv_text, "背包弹窗可打开并显示装甲 25% / 黑暗半固体 45% 掉率说明")
    page.keyboard.press("Escape"); page.wait_for_timeout(180)
    check(not page.locator("#modalRoot").is_visible(), "Escape 关闭背包弹窗")

    print("== 公共联机中继状态 ==")
    online = wait_for(page, lambda pg: "公共联机中继在线" in pg.locator("#serverStatus").inner_text(), timeout=12000)
    check(online, "页脚显示公共联机中继在线：" + page.locator("#serverStatus").inner_text())

    print("== 联机 PVP 1v1（公共免费中继随机匹配） ==")
    ctx2 = browser.new_context(viewport={"width": 420, "height": 900})
    page2 = ctx2.new_page(); hook(page2, "B")
    page2.goto(BASE, wait_until="load"); page2.wait_for_timeout(800)
    if page2.locator("#modalRoot").is_visible():
        page2.click("#modalCard [data-modal-close]"); page2.wait_for_timeout(200)

    page.click("#btnPvpMatch"); page.wait_for_timeout(280)
    check("匹配 PVP" in page.locator("#modalCard").inner_text(), "PVP 匹配弹窗")
    page.click("#modalStartMatch"); page.wait_for_timeout(300)
    check("寻找对手" in page.locator("#modalCard").inner_text() or "正在连接" in page.locator("#modalCard").inner_text(), "A 进入队列")
    page2.click("#btnPvpMatch"); page2.wait_for_timeout(280)
    page2.click("#modalStartMatch")
    matched = wait_for(page2, lambda pg: "匹配成功" in pg.locator("#modalCard").inner_text(), timeout=10000)
    check(matched, "B 收到匹配成功界面（公共中继握手）")
    both = wait_for(page, lambda pg: in_battle(pg), timeout=12000) and wait_for(page2, lambda pg: in_battle(pg), timeout=12000)
    check(both, "双方进入 PVP 战斗")
    check("公共中继 PVP" in page.locator("#battleTitle").inner_text(), "PVP 战斗标题标注公共中继")
    check(page.locator("#btnSpeed").inner_text() == "⏩ 2×" and "locked" not in page.locator("#btnSpeed").get_attribute("class"), "联机 PVP 局内倍速开关可用（房主沿用存档 ⏩ 2×）")
    pvp_guest_sync = wait_for(page2, lambda pg: pg.locator("#btnSpeed").inner_text() == "⏩ 2×", timeout=4000)
    check(pvp_guest_sync, "PVP 访客端同步全房间 ⏩ 2×")
    page2.click("#btnSpeed"); page.wait_for_timeout(80)
    pvp_guest_3 = wait_for(page, lambda pg: pg.locator("#btnSpeed").inner_text() == "⏩ 3×", timeout=4000) and wait_for(page2, lambda pg: pg.locator("#btnSpeed").inner_text() == "⏩ 3×", timeout=4000)
    check(pvp_guest_3, "PVP 访客点击切速：全房间同步到 ⏩ 3×")
    page.click("#btnSpeed"); page.wait_for_timeout(80)
    pvp_host_4 = wait_for(page, lambda pg: pg.locator("#btnSpeed").inner_text() == "⏩ 4×", timeout=4000) and wait_for(page2, lambda pg: pg.locator("#btnSpeed").inner_text() == "⏩ 4×", timeout=4000)
    check(pvp_host_4, "PVP 房主点击切速：全房间同步到 ⏩ 4×")
    page.click("#btnSpeed"); page.wait_for_timeout(80)
    pvp_host_5 = wait_for(page, lambda pg: pg.locator("#btnSpeed").inner_text() == "⏩ 5×", timeout=4000) and wait_for(page2, lambda pg: pg.locator("#btnSpeed").inner_text() == "⏩ 5×", timeout=4000)
    check(pvp_host_5, "PVP 房主点击切速：全房间同步到 ⏩ 5×")
    page.click("#btnSpeed"); page.wait_for_timeout(80)
    pvp_back_1 = wait_for(page, lambda pg: pg.locator("#btnSpeed").inner_text() == "⏩ 1×", timeout=4000) and wait_for(page2, lambda pg: pg.locator("#btnSpeed").inner_text() == "⏩ 1×", timeout=4000)
    check(pvp_back_1, "PVP 房主 5× 后再点击回到 ⏩ 1×，双方同步")
    page.wait_for_timeout(1100)
    check(":" in page.locator("#battleScore").inner_text(), "PVP 比分 HUD 显示：" + page.locator("#battleScore").inner_text())
    page2.click("#btnExitBattle"); page.wait_for_timeout(250)
    page2.click("#confirmOkBtn")
    got_host = wait_for(page, lambda pg: pg.locator("#pvpOkBtn").count() > 0, timeout=6000)
    got_guest = wait_for(page2, lambda pg: pg.locator("#pvpOkBtn").count() > 0, timeout=6000)
    t_host = page.locator("#modalCard").inner_text() if got_host else ""
    t_guest = page2.locator("#modalCard").inner_text() if got_guest else ""
    check(got_host and ("获胜" in t_host or "胜利" in t_host), "房主看到对方认输判胜：" + t_host.replace("\n", " / ")[:80])
    check(got_guest and ("认输" in t_guest or "惜败" in t_guest), "认输方看到失败结果：" + t_guest.replace("\n", " / ")[:80])
    if got_host:
        page.click("#pvpOkBtn"); page.wait_for_timeout(350)
    if got_guest:
        page2.click("#pvpOkBtn"); page2.wait_for_timeout(350)
    check(page.locator("#app").is_visible() and page2.locator("#app").is_visible(), "PVP 双方返回主页")

    print("== 联机 PVE（公共免费中继 / 阵容出战 / 局内 1×~5× 倍速 / ×0.2 结算） ==")
    page.evaluate("() => { const k='frost_arena_save_v1'; const s=JSON.parse(localStorage.getItem(k)||'{}'); s.speedMul=1; localStorage.setItem(k, JSON.stringify(s)); }")
    page.reload(wait_until="load"); page.wait_for_timeout(600)
    page2.click('[data-lineup="archer"]'); page2.wait_for_timeout(220)
    check(page2.locator("#lineupCount").inner_text() == "2/2", "访客端同样可重复上阵：弓箭手 ×2，阵容 2/2")
    page.click("#btnPveMatch"); page.wait_for_timeout(280)
    check("联机 PVE" in page.locator("#modalCard").inner_text(), "PVE 匹配弹窗")
    check("阵容 6 人" in page.locator("#modalCard").inner_text(), "匹配弹窗显示出战阵容 6 人")
    page.locator("#cfgWaves").evaluate("el => { el.value = 10; el.dispatchEvent(new Event('input', {bubbles:true})); }")
    page.locator("#cfgPerWave").evaluate("el => { el.value = 8; el.dispatchEvent(new Event('input', {bubbles:true})); }")
    page.locator("#cfgBoss").evaluate("el => { el.checked = false; el.dispatchEvent(new Event('change', {bubbles:true})); }")
    check("10 波 × 8 小兵 = 80 小兵" in page.locator("#cfgSummary").inner_text(), "PVE 自定义摘要实时更新：" + page.locator("#cfgSummary").inner_text())
    page.click("#modalStartMatch"); page.wait_for_timeout(300)
    wait_for(page2, lambda pg: pg.locator("#btnPveMatch").is_visible(), timeout=4000)
    page2.click("#btnPveMatch"); page2.wait_for_timeout(280)
    page2.click("#modalStartMatch")
    matched = wait_for(page2, lambda pg: "匹配成功" in pg.locator("#modalCard").inner_text(), timeout=10000)
    check(matched, "PVE 双人匹配成功")
    check("阵容" in page2.locator("#modalCard").inner_text(), "匹配成功界面显示双方阵容")
    both = wait_for(page, lambda pg: in_battle(pg), timeout=12000) and wait_for(page2, lambda pg: in_battle(pg), timeout=12000)
    check(both, "双方进入联机 PVE 战斗")
    check("公共中继 PVE" in page.locator("#battleTitle").inner_text(), "联机 PVE 标题标注公共中继")
    page2.wait_for_timeout(1300)
    pills = page.locator("#teamStrip .team-pill").count()
    check(pills == 8, f"房主端同步双方阵容（6+2=8 人，含访客重复弓箭手），实际 {pills}")
    check("金币 +" in page.locator("#battleScore").inner_text() and "×0.2" in page.locator("#battleScore").inner_text(), "联机 PVE HUD 标注 ×0.2：" + page.locator("#battleScore").inner_text())
    check(page.locator("#btnSpeed").inner_text() == "⏩ 1×", "联机 PVE 进入时默认 ⏩ 1×")
    page.click("#btnSpeed"); page.wait_for_timeout(80)
    host_2 = wait_for(page, lambda pg: pg.locator("#btnSpeed").inner_text() == "⏩ 2×", timeout=4000) and wait_for(page2, lambda pg: pg.locator("#btnSpeed").inner_text() == "⏩ 2×", timeout=4000)
    check(host_2, "PVE 房主局内切到 2×：访客端同步 ⏩ 2×")
    page.click("#btnSpeed"); page.wait_for_timeout(80)
    host_3 = wait_for(page, lambda pg: pg.locator("#btnSpeed").inner_text() == "⏩ 3×", timeout=4000) and wait_for(page2, lambda pg: pg.locator("#btnSpeed").inner_text() == "⏩ 3×", timeout=4000)
    check(host_3, "PVE 房主局内切到 3×：访客端同步 ⏩ 3×")
    page2.click("#btnSpeed"); page2.wait_for_timeout(80)
    guest_4 = wait_for(page, lambda pg: pg.locator("#btnSpeed").inner_text() == "⏩ 4×", timeout=4000) and wait_for(page2, lambda pg: pg.locator("#btnSpeed").inner_text() == "⏩ 4×", timeout=4000)
    check(guest_4 and "locked" not in page2.locator("#btnSpeed").get_attribute("class"), "PVE 访客点击切到 4×：全房间同步，按钮不锁定")
    page.click("#btnSpeed"); page.wait_for_timeout(80)
    host_5 = wait_for(page, lambda pg: pg.locator("#btnSpeed").inner_text() == "⏩ 5×", timeout=4000) and wait_for(page2, lambda pg: pg.locator("#btnSpeed").inner_text() == "⏩ 5×", timeout=4000)
    check(host_5, "PVE 房主切到 5×：访客端同步 ⏩ 5×")
    page.click("#btnSpeed"); page.wait_for_timeout(80)
    host_back = wait_for(page, lambda pg: pg.locator("#btnSpeed").inner_text() == "⏩ 1×", timeout=4000) and wait_for(page2, lambda pg: pg.locator("#btnSpeed").inner_text() == "⏩ 1×", timeout=4000)
    check(host_back, "PVE 房主 5× 后再点击回到 1×，访客端同步")
    page2.click("#btnExitBattle"); page2.wait_for_timeout(220)
    if page2.locator("#confirmOkBtn").count():
        page2.click("#confirmOkBtn")
    settled_g = wait_for(page2, lambda pg: pg.locator("#settleOkBtn").count() > 0, timeout=8000)
    tt = page2.locator("#modalCard").inner_text() if settled_g else ""
    check(settled_g and "×0.2" in tt, "访客退出收到 ×0.2 结算并标注：" + tt.replace("\n", " / ")[:100])
    if settled_g:
        page2.click("#settleOkBtn"); page2.wait_for_timeout(320)
        check(page2.locator("#app").is_visible(), "访客结算返回主页")
    page.wait_for_timeout(500)
    if page.locator("#settleOkBtn").count() == 0:
        page.click("#btnExitBattle"); page.wait_for_timeout(220)
        if page.locator("#confirmOkBtn").count():
            page.click("#confirmOkBtn")
        wait_for(page, lambda pg: pg.locator("#settleOkBtn").count() > 0, timeout=6000)
    ta = page.locator("#modalCard").inner_text()
    check(("×0.2" in ta) and ("结算" in ta or "通关" in ta), "房主端联机 PVE 结算并标注 ×0.2：" + ta.replace("\n", " / ")[:100])
    if page.locator("#settleOkBtn").count():
        page.click("#settleOkBtn"); page.wait_for_timeout(350)

    print("== 单人排队与取消匹配 ==")
    page2.close(); ctx2.close()
    page.click("#btnPveMatch"); page.wait_for_timeout(280)
    page.click("#modalStartMatch")
    queued = wait_for(page, lambda pg: "寻找对手" in pg.locator("#modalCard").inner_text(), timeout=8000)
    check(queued, "单人排队等待中：" + page.locator("#modalCard").inner_text().replace("\n", " / ")[:60])
    page.click("#mwCancelBtn"); page.wait_for_timeout(350)
    check(not page.locator("#modalRoot").is_visible(), "取消匹配关闭弹窗")

    print("== 新角色盔甲：125 金币 + 装甲×1 解锁 / 双技能 / 材料界面 ==")
    ctx3 = browser.new_context(viewport={"width": 420, "height": 900})
    page3 = ctx3.new_page(); hook(page3, "C")
    page3.goto(BASE, wait_until="load"); page3.wait_for_timeout(800)
    if page3.locator("#modalRoot").is_visible():
        page3.click("#modalCard [data-modal-close]"); page3.wait_for_timeout(200)
    def p3_set(**kw):
        page3.evaluate("(kw) => { const k='frost_arena_save_v1'; const s=JSON.parse(localStorage.getItem(k)||'{}'); Object.assign(s, kw); localStorage.setItem(k, JSON.stringify(s)); }", kw)
        page3.reload(wait_until="load"); page3.wait_for_timeout(650)
    p3_set(tutorialSeen=True, gold=125, materials={}, unlocked=["archer", "swordsman", "vanguard"], selectedChar="archer", lineup=["archer"], lineupBought=0, rebirths=0)
    check(page3.locator("#roster .char-card").count() == 8 and page3.locator("#roster .char-card.locked").count() == 5, "新存档 8 角色卡 / 5 个锁定")
    page3.click('#roster .char-card[data-id="armor"] .char-unlock-btn'); page3.wait_for_timeout(260)
    check("解锁失败" in page3.locator("#toastRoot").inner_text() and "装甲还差 1" in page3.locator("#toastRoot").inner_text(), "材料不足时拦截盔甲解锁：" + page3.locator("#toastRoot").inner_text())
    check("locked" in page3.locator('#roster .char-card[data-id="armor"]').get_attribute("class") and page3.locator("#chipGold").inner_text() == "125", "材料不足不扣金币、盔甲保持锁定")
    p3_set(gold=125, materials={"装甲": 1}, unlocked=["archer", "swordsman", "vanguard"], selectedChar="archer", lineup=["archer"])
    check(page3.locator("#chipMat").inner_text().strip() == "装甲 1", "顶部装甲材料数量实时显示：装甲 1")
    page3.click("#btnOpenBag"); page3.wait_for_timeout(260)
    bag3 = page3.locator("#modalCard").inner_text()
    check("装甲" in bag3 and "×1" in bag3 and "25%" in bag3 and "解锁「盔甲」" in bag3, "背包显示装甲 ×1 与解锁用途")
    page3.keyboard.press("Escape"); page3.wait_for_timeout(180)
    page3.click('#roster .char-card[data-id="armor"] .char-unlock-btn'); page3.wait_for_timeout(320)
    check(page3.locator("#heroName").inner_text() == "盔甲", "125 金币 + 装甲×1 解锁盔甲并设为主战")
    check(page3.locator("#chipGold").inner_text() == "0" and page3.locator("#chipMat").inner_text().strip() == "装甲 0", "解锁扣除 125 金币与 1 个装甲")
    check(page3.locator("#heroSkillName").inner_text() == "旋劈" and page3.locator("#heroSkill2Name").inner_text() == "护盾" and page3.locator("#heroSkill2Box").is_visible(), "盔甲英雄卡显示双技能：旋劈 / 护盾")
    check("118" in page3.locator("#heroSkillDesc").inner_text() and "75%" in page3.locator("#heroSkill2Desc").inner_text() and "5 秒" in page3.locator("#heroSkill2Desc").inner_text(), "盔甲技能说明：旋劈范围 118 / 护盾 5 秒减伤 75%")
    check(page3.locator("#lineupCount").inner_text() == "2/2" and page3.locator("#roster .char-card.locked").count() == 4, "解锁后自动上阵 2/2，仅剩雪人、熔岩弓箭手、尸变剑士与 PRO 锁定")
    page3.click('.mode-card[data-mode="small"]'); page3.wait_for_timeout(150)
    page3.click("#btnStartPve"); page3.wait_for_timeout(500)
    check(in_battle(page3) and "单机 PVE" in page3.locator("#battleTitle").inner_text(), "盔甲进入单机 PVE 战斗")
    check(page3.locator("#skillBtnName").inner_text() == "旋劈" and page3.locator("#skillBtnName2").inner_text() == "护盾" and page3.locator("#btnSkill2").is_visible(), "战斗界面显示盔甲双技能按钮：旋劈 / 护盾")
    page3.dispatch_event("#btnSkill2", "pointerdown"); page3.wait_for_timeout(380)
    check("就绪" not in page3.locator("#skillCdText2").inner_text(), "点击护盾进入冷却：" + page3.locator("#skillCdText2").inner_text())
    check("护盾" in page3.locator("#battleToast").inner_text() or "减伤" in page3.locator("#battleToast").inner_text(), "护盾释放战斗提示：" + page3.locator("#battleToast").inner_text())
    page3.dispatch_event("#btnSkill", "pointerdown"); page3.wait_for_timeout(380)
    check("就绪" not in page3.locator("#skillCdText").inner_text(), "点击旋劈进入冷却：" + page3.locator("#skillCdText").inner_text())
    page3.click("#btnExitBattle"); page3.wait_for_timeout(260)
    check("退出并结算" in page3.locator("#modalCard").inner_text(), "盔甲对局可主动退出并结算")
    page3.click("#confirmOkBtn"); page3.wait_for_timeout(400)
    settle3 = page3.locator("#modalCard").inner_text()
    check("BOSS 材料" in settle3 and "25%" in settle3 and "45%" in settle3 and "黑暗半固体" in settle3 and "未击败 BOSS，无材料掉落" in settle3, "小局无 BOSS 时结算显示未掉落（25% 装甲 / 45% 黑暗半固体）")
    page3.click("#settleOkBtn"); page3.wait_for_timeout(450)
    check(page3.locator("#app").is_visible() and page3.locator("#chipMat").inner_text().strip() == "装甲 0", "无掉落结算后返回主页，装甲仍为 0")

    print("== 确定性大局实战（种子 1003）：6 盔甲击败 BOSS 掉「装甲」并结算入账 ==")
    ctx4 = browser.new_context(viewport={"width": 420, "height": 900})
    ctx4.add_init_script("Date.now = () => 1003; Math.random = () => 0;")  # 固定 Core.makeSeed() = 1003（6 盔甲大局必胜且 BOSS 掉装甲）
    page4 = ctx4.new_page(); hook(page4, "D")
    page4.goto(BASE, wait_until="load"); page4.wait_for_timeout(800)
    if page4.locator("#modalRoot").is_visible():
        page4.click("#modalCard [data-modal-close]"); page4.wait_for_timeout(200)
    page4.evaluate("""() => {
      const k='frost_arena_save_v1'; const s=JSON.parse(localStorage.getItem(k)||'{}');
      Object.assign(s, { tutorialSeen:true, gold:0, materials:{}, unlocked:['archer','swordsman','vanguard','armor'],
        selectedChar:'armor', lineup:['armor','armor','armor','armor','armor','armor'], lineupBought:4, pveMode:'big',
        rebirths:0, equipment:[], equipped:null, speedMul:1 });
      localStorage.setItem(k, JSON.stringify(s));
    }""")
    page4.reload(wait_until="load"); page4.wait_for_timeout(650)
    check(page4.locator("#lineupCount").inner_text() == "6/6" and page4.locator("#heroName").inner_text() == "盔甲", "准备 6 盔甲阵容挑战大局")
    page4.click("#btnStartPve"); page4.wait_for_timeout(450)
    check(in_battle(page4) and "大局" in page4.locator("#battleTitle").inner_text(), "进入单机大局 PVE（6 盔甲）：" + page4.locator("#battleTitle").inner_text())
    page4.click("#btnSpeed"); page4.wait_for_timeout(100)
    won = wait_for(page4, lambda pg: pg.locator("#settleOkBtn").count() > 0, timeout=70000)
    t4 = page4.locator("#modalCard").inner_text() if won else ""
    check(won and ("通关成功" in t4 or "BOSS 已倒下" in t4), "6 盔甲自动通关大局并弹出结算：" + t4.replace("\n", " / ")[:100])
    check("+1 装甲" in t4 and "已放入材料" in t4 and "25%" in t4 and "45%" in t4 and "黑暗半固体" in t4 and "解锁「盔甲」" in t4 and "黑暗半固体 +" not in t4, "结算弹窗展示 BOSS 掉落的 +1 装甲，并标注 25%/45% 掉率：" + t4.replace("\n", " / ")[:200])
    if won:
        page4.click("#settleOkBtn"); page4.wait_for_timeout(500)
        check(page4.locator("#app").is_visible() and page4.locator("#chipMat").inner_text().strip() == "装甲 1" and page4.locator("#chipDark").inner_text().strip() == "黑暗半固体 0", "结算后装甲入账：装甲 1 / 黑暗半固体 0")
        page4.click("#btnOpenBag"); page4.wait_for_timeout(260)
        bag4 = page4.locator("#modalCard").inner_text()
        check("装甲" in bag4 and "×1" in bag4 and "25%" in bag4 and "45%" in bag4 and "解锁「盔甲」" in bag4, "背包显示结算获得的装甲 ×1 及装甲 25% / 黑暗半固体 45% 掉率说明")
        page4.keyboard.press("Escape"); page4.wait_for_timeout(180)

    print("== 确定性大局实战（种子 1005）：6 盔甲击败 BOSS 掉「黑暗半固体」并结算入账 ==")
    ctx4b = browser.new_context(viewport={"width": 420, "height": 900})
    ctx4b.add_init_script("Date.now = () => 1005; Math.random = () => 0;")  # 固定 Core.makeSeed() = 1005（6 盔甲大局必胜且 BOSS 掉黑暗半固体）
    page4b = ctx4b.new_page(); hook(page4b, "D2")
    page4b.goto(BASE, wait_until="load"); page4b.wait_for_timeout(800)
    if page4b.locator("#modalRoot").is_visible():
        page4b.click("#modalCard [data-modal-close]"); page4b.wait_for_timeout(200)
    page4b.evaluate("""() => {
      const k='frost_arena_save_v1'; const s=JSON.parse(localStorage.getItem(k)||'{}');
      Object.assign(s, { tutorialSeen:true, gold:0, materials:{}, unlocked:['archer','swordsman','vanguard','armor'],
        selectedChar:'armor', lineup:['armor','armor','armor','armor','armor','armor'], lineupBought:4, pveMode:'big',
        rebirths:0, equipment:[], equipped:null, speedMul:1 });
      localStorage.setItem(k, JSON.stringify(s));
    }""")
    page4b.reload(wait_until="load"); page4b.wait_for_timeout(650)
    page4b.click("#btnStartPve"); page4b.wait_for_timeout(450)
    check(in_battle(page4b) and "大局" in page4b.locator("#battleTitle").inner_text(), "进入单机大局 PVE（种子 1005，6 盔甲）")
    page4b.click("#btnSpeed"); page4b.wait_for_timeout(100)
    won4b = wait_for(page4b, lambda pg: pg.locator("#settleOkBtn").count() > 0, timeout=70000)
    t4b = page4b.locator("#modalCard").inner_text() if won4b else ""
    check(won4b and ("通关成功" in t4b or "BOSS 已倒下" in t4b), "6 盔甲自动通关并弹出结算（种子 1005）：" + t4b.replace("\n", " / ")[:100])
    check("+1 黑暗半固体" in t4b and "45%" in t4b and "已放入材料" in t4b and "已放入材料，可用于解锁「尸变剑士1.0 ASD 研究体」" in t4b and "+1 装甲" not in t4b, "结算弹窗展示 BOSS 掉落的 +1 黑暗半固体 与解锁用途：" + t4b.replace("\n", " / ")[:200])
    if won4b:
        page4b.click("#settleOkBtn"); page4b.wait_for_timeout(500)
        check(page4b.locator("#app").is_visible() and page4b.locator("#chipDark").inner_text().strip() == "黑暗半固体 1" and page4b.locator("#chipMat").inner_text().strip() == "装甲 0", "结算后黑暗半固体入账：顶部显示 黑暗半固体 1 / 装甲 0")
        page4b.click("#btnOpenBag"); page4b.wait_for_timeout(260)
        bag4b = page4b.locator("#modalCard").inner_text()
        check("黑暗半固体" in bag4b and "×1" in bag4b and "45%" in bag4b and "解锁「尸变剑士1.0 ASD 研究体」" in bag4b, "背包显示结算获得的黑暗半固体 ×1、45% 掉率与解锁用途")
    ctx4b.close()

    print("== 新角色熔岩弓箭手：150 金币解锁 / 火焰双技能 / 战斗冷却 ==")
    ctx5 = browser.new_context(viewport={"width": 420, "height": 900})
    page5 = ctx5.new_page(); hook(page5, "E")
    page5.goto(BASE, wait_until="load"); page5.wait_for_timeout(800)
    if page5.locator("#modalRoot").is_visible():
        page5.click("#modalCard [data-modal-close]"); page5.wait_for_timeout(200)
    def p5_set(**kw):
        page5.evaluate("(kw) => { const k='frost_arena_save_v1'; const s=JSON.parse(localStorage.getItem(k)||'{}'); Object.assign(s, kw); localStorage.setItem(k, JSON.stringify(s)); }", kw)
        page5.reload(wait_until="load"); page5.wait_for_timeout(650)
    p5_set(tutorialSeen=True, gold=150, materials={}, unlocked=["archer", "swordsman", "vanguard"], selectedChar="archer", lineup=["archer"], lineupBought=0, rebirths=0)
    check(page5.locator("#roster .char-card").count() == 8 and page5.locator("#roster .char-card.locked").count() == 5, "新存档 8 角色卡 / 5 个锁定（含熔岩弓箭手与 PRO）")
    check("金币150" in page5.locator('#roster .char-card[data-id="lava"] .char-cost').inner_text() and "150 金币解锁" in page5.locator('#roster .char-card[data-id="lava"] .char-unlock-btn').inner_text(), "熔岩弓箭手锁定按钮显示 150 金币解锁")
    page5.click('#roster .char-card[data-id="lava"] .char-unlock-btn'); page5.wait_for_timeout(320)
    check(page5.locator("#heroName").inner_text() == "熔岩弓箭手", "150 金币解锁熔岩弓箭手并设为主战")
    check(page5.locator("#chipGold").inner_text() == "0", "解锁熔岩弓箭手扣除 150 金币")
    check(page5.locator("#lineupCount").inner_text() == "2/2" and page5.locator("#roster .char-card.locked").count() == 4, "解锁后自动上阵 2/2，仅剩雪人、盔甲、尸变剑士与 PRO 锁定")
    check(page5.locator("#heroSkillName").inner_text() == "熔岩箭雨" and page5.locator("#heroSkill2Name").inner_text() == "熔岩爆裂" and page5.locator("#heroSkill2Box").is_visible(), "熔岩弓箭手英雄卡显示双技能：熔岩箭雨 / 熔岩爆裂")
    d5a = page5.locator("#heroSkillDesc").inner_text(); d5b = page5.locator("#heroSkill2Desc").inner_text()
    check("105" in d5a and "4.5 秒" in d5a and "0.55 秒" in d5a and "48" in d5b and "100" in d5b and "击退" in d5b, "熔岩弓箭手技能说明：箭雨 105/4.5 秒/0.55 秒；爆裂 48/100/击退")
    page5.click('.mode-card[data-mode="small"]'); page5.wait_for_timeout(150)
    page5.click("#btnStartPve"); page5.wait_for_timeout(500)
    check(in_battle(page5) and "单机 PVE" in page5.locator("#battleTitle").inner_text(), "熔岩弓箭手进入单机 PVE 战斗")
    check(page5.locator("#skillBtnName").inner_text() == "熔岩箭雨" and page5.locator("#skillBtnName2").inner_text() == "熔岩爆裂" and page5.locator("#btnSkill2").is_visible(), "战斗界面显示熔岩弓箭手双技能按钮：熔岩箭雨 / 熔岩爆裂")
    page5.dispatch_event("#btnSkill2", "pointerdown"); page5.wait_for_timeout(380)
    check("就绪" not in page5.locator("#skillCdText2").inner_text(), "点击熔岩爆裂进入冷却：" + page5.locator("#skillCdText2").inner_text())
    check("熔岩爆裂" in page5.locator("#battleToast").inner_text(), "熔岩爆裂释放战斗提示：" + page5.locator("#battleToast").inner_text())
    page5.dispatch_event("#btnSkill", "pointerdown"); page5.wait_for_timeout(380)
    check("就绪" not in page5.locator("#skillCdText").inner_text(), "点击熔岩箭雨进入冷却：" + page5.locator("#skillCdText").inner_text())
    toast5 = page5.locator("#battleToast").inner_text(); check("熔岩箭雨" in toast5 or "波清空" in toast5, "熔岩箭雨释放战斗提示（可能被波次清空提示覆盖）：" + toast5)
    page5.click("#btnExitBattle"); page5.wait_for_timeout(260)
    check("退出并结算" in page5.locator("#modalCard").inner_text(), "熔岩弓箭手对局可主动退出并结算")
    page5.click("#confirmOkBtn"); page5.wait_for_timeout(400)
    page5.click("#settleOkBtn"); page5.wait_for_timeout(450)
    check(page5.locator("#app").is_visible() and page5.locator("#heroName").inner_text() == "熔岩弓箭手", "熔岩弓箭手结算后返回主页")
    ctx5.close()

    print("== 新角色尸变剑士1.0 ASD 研究体：450 金币 + 黑暗半固体×1 解锁 / 暗蚀双技能 / 战斗冷却 ==")
    ctx5b = browser.new_context(viewport={"width": 420, "height": 900})
    page5b = ctx5b.new_page(); hook(page5b, "E2")
    page5b.goto(BASE, wait_until="load"); page5b.wait_for_timeout(800)
    if page5b.locator("#modalRoot").is_visible():
        page5b.click("#modalCard [data-modal-close]"); page5b.wait_for_timeout(200)
    def p5b_set(**kw):
        page5b.evaluate("(kw) => { const k='frost_arena_save_v1'; const s=JSON.parse(localStorage.getItem(k)||'{}'); Object.assign(s, kw); localStorage.setItem(k, JSON.stringify(s)); }", kw)
        page5b.reload(wait_until="load"); page5b.wait_for_timeout(650)
    p5b_set(tutorialSeen=True, gold=450, materials={}, unlocked=["archer", "swordsman", "vanguard"], selectedChar="archer", lineup=["archer"], lineupBought=0, rebirths=0)
    page5b.click('#roster .char-card[data-id="zombie"] .char-unlock-btn'); page5b.wait_for_timeout(260)
    check("解锁失败" in page5b.locator("#toastRoot").inner_text() and "黑暗半固体还差 1" in page5b.locator("#toastRoot").inner_text(), "材料不足时拦截尸变剑士解锁：" + page5b.locator("#toastRoot").inner_text())
    check("locked" in page5b.locator('#roster .char-card[data-id="zombie"]').get_attribute("class") and page5b.locator("#chipGold").inner_text() == "450", "材料不足不扣金币、尸变剑士保持锁定")
    p5b_set(gold=450, materials={"黑暗半固体": 1}, unlocked=["archer", "swordsman", "vanguard"], selectedChar="archer", lineup=["archer"])
    check(page5b.locator("#chipDark").inner_text().strip() == "黑暗半固体 1", "顶部黑暗半固体数量实时显示：黑暗半固体 1")
    page5b.click("#btnOpenBag"); page5b.wait_for_timeout(260)
    bag5b = page5b.locator("#modalCard").inner_text()
    check("黑暗半固体" in bag5b and "×1" in bag5b and "45%" in bag5b and "解锁「尸变剑士1.0 ASD 研究体」" in bag5b, "背包显示黑暗半固体 ×1、45% 掉率与解锁用途")
    page5b.keyboard.press("Escape"); page5b.wait_for_timeout(180)
    page5b.click('#roster .char-card[data-id="zombie"] .char-unlock-btn'); page5b.wait_for_timeout(320)
    check(page5b.locator("#heroName").inner_text() == "尸变剑士1.0 ASD 研究体", "450 金币 + 黑暗半固体×1 解锁尸变剑士并设为主战")
    check(page5b.locator("#chipGold").inner_text() == "0" and page5b.locator("#chipDark").inner_text().strip() == "黑暗半固体 0", "解锁扣除 450 金币与 1 个黑暗半固体")
    check(page5b.locator("#lineupCount").inner_text() == "2/2" and page5b.locator("#roster .char-card.locked").count() == 4, "解锁后自动上阵 2/2，仅剩雪人、盔甲、熔岩弓箭手与 PRO 锁定")
    check(page5b.locator("#heroSkillName").inner_text() == "腐化回旋斩" and page5b.locator("#heroSkill2Name").inner_text() == "ASD 暴走" and page5b.locator("#heroSkill2Box").is_visible(), "尸变剑士英雄卡显示双技能：腐化回旋斩 / ASD 暴走")
    d5c = page5b.locator("#heroSkillDesc").inner_text(); d5d = page5b.locator("#heroSkill2Desc").inner_text()
    check("126" in d5c and "46" in d5c and "25%" in d5c and "2 秒" in d5c and "6 秒" in d5d and "30%" in d5d and "35%" in d5d and "20%" in d5d and "12%" in d5d, "尸变剑士技能说明：回旋斩 126/46/减速 2 秒/吸血 25%；暴走 6 秒/移速 30%/攻速 35%/吸血 20%/回血 12%")
    page5b.click('.mode-card[data-mode="small"]'); page5b.wait_for_timeout(150)
    page5b.click("#btnStartPve"); page5b.wait_for_timeout(500)
    check(in_battle(page5b) and "单机 PVE" in page5b.locator("#battleTitle").inner_text(), "尸变剑士进入单机 PVE 战斗")
    check(page5b.locator("#skillBtnName").inner_text() == "腐化回旋斩" and page5b.locator("#skillBtnName2").inner_text() == "ASD 暴走" and page5b.locator("#btnSkill2").is_visible(), "战斗界面显示尸变剑士双技能按钮：腐化回旋斩 / ASD 暴走")
    page5b.dispatch_event("#btnSkill2", "pointerdown"); page5b.wait_for_timeout(380)
    check("就绪" not in page5b.locator("#skillCdText2").inner_text(), "点击 ASD 暴走进入冷却：" + page5b.locator("#skillCdText2").inner_text())
    check("ASD 暴走" in page5b.locator("#battleToast").inner_text(), "ASD 暴走释放战斗提示：" + page5b.locator("#battleToast").inner_text())
    page5b.dispatch_event("#btnSkill", "pointerdown"); page5b.wait_for_timeout(380)
    check("就绪" not in page5b.locator("#skillCdText").inner_text(), "点击腐化回旋斩进入冷却：" + page5b.locator("#skillCdText").inner_text())
    toast5b = page5b.locator("#battleToast").inner_text(); check("腐化回旋斩" in toast5b or "波清空" in toast5b, "腐化回旋斩释放战斗提示（可能被波次清空提示覆盖）：" + toast5b)
    page5b.click("#btnExitBattle"); page5b.wait_for_timeout(260)
    check("退出并结算" in page5b.locator("#modalCard").inner_text(), "尸变剑士对局可主动退出并结算")
    page5b.click("#confirmOkBtn"); page5b.wait_for_timeout(400)
    settle5b = page5b.locator("#modalCard").inner_text()
    check("BOSS 材料" in settle5b and "45%" in settle5b and "未击败 BOSS，无材料掉落" in settle5b, "小局无 BOSS 时结算显示未掉落（含 45% 黑暗半固体说明）")
    page5b.click("#settleOkBtn"); page5b.wait_for_timeout(450)
    check(page5b.locator("#app").is_visible() and page5b.locator("#heroName").inner_text() == "尸变剑士1.0 ASD 研究体", "尸变剑士结算后返回主页")
    ctx5b.close()

    print("== 新角色尸变剑士1.2 PRO（正式品）：900 金币 + 黑暗半固体×2 解锁 / 血蚀风暴 + PRO 超频 ==")
    ctx5c = browser.new_context(viewport={"width": 420, "height": 900})
    page5c = ctx5c.new_page(); hook(page5c, "E3")
    page5c.goto(BASE, wait_until="load"); page5c.wait_for_timeout(800)
    if page5c.locator("#modalRoot").is_visible():
        page5c.click("#modalCard [data-modal-close]"); page5c.wait_for_timeout(200)
    def p5c_set(**kw):
        page5c.evaluate("(kw) => { const k='frost_arena_save_v1'; const s=JSON.parse(localStorage.getItem(k)||'{}'); Object.assign(s, kw); localStorage.setItem(k, JSON.stringify(s)); }", kw)
        page5c.reload(wait_until="load"); page5c.wait_for_timeout(650)
    p5c_set(tutorialSeen=True, gold=900, materials={}, unlocked=["archer", "swordsman", "vanguard", "snowman", "armor", "lava", "zombie"], selectedChar="archer", lineup=["archer"], lineupBought=0, rebirths=0)
    check("金币900" in page5c.locator('#roster .char-card[data-id="zombiePro"] .char-cost').inner_text() and "900 金币 + 黑暗半固体×2 解锁" in page5c.locator('#roster .char-card[data-id="zombiePro"] .char-unlock-btn').inner_text(), "PRO 锁定按钮显示 900 金币 + 黑暗半固体×2 解锁")
    page5c.click('#roster .char-card[data-id="zombiePro"] .char-unlock-btn'); page5c.wait_for_timeout(260)
    check("解锁失败" in page5c.locator("#toastRoot").inner_text() and "黑暗半固体还差 2" in page5c.locator("#toastRoot").inner_text(), "材料不足时拦截 PRO 解锁：" + page5c.locator("#toastRoot").inner_text())
    check("locked" in page5c.locator('#roster .char-card[data-id="zombiePro"]').get_attribute("class") and page5c.locator("#chipGold").inner_text() == "900", "材料不足不扣金币、PRO 保持锁定")
    p5c_set(gold=900, materials={"黑暗半固体": 1}, unlocked=["archer", "swordsman", "vanguard", "snowman", "armor", "lava", "zombie"], selectedChar="archer", lineup=["archer"])
    page5c.click('#roster .char-card[data-id="zombiePro"] .char-unlock-btn'); page5c.wait_for_timeout(260)
    check("黑暗半固体还差 1" in page5c.locator("#toastRoot").inner_text(), "只有 1 个黑暗半固体时仍拦截 PRO 解锁（需 2 个）")
    p5c_set(gold=900, materials={"黑暗半固体": 2}, unlocked=["archer", "swordsman", "vanguard", "snowman", "armor", "lava", "zombie"], selectedChar="archer", lineup=["archer"])
    check(page5c.locator("#chipDark").inner_text().strip() == "黑暗半固体 2", "顶部黑暗半固体数量实时显示：黑暗半固体 2")
    page5c.click('#roster .char-card[data-id="zombiePro"] .char-unlock-btn'); page5c.wait_for_timeout(320)
    check(page5c.locator("#heroName").inner_text() == "尸变剑士1.2 PRO", "900 金币 + 黑暗半固体×2 解锁 PRO 并设为主战")
    check(page5c.locator("#chipGold").inner_text() == "0" and page5c.locator("#chipDark").inner_text().strip() == "黑暗半固体 0", "解锁扣除 900 金币与 2 个黑暗半固体")
    check(page5c.locator("#roster .char-card.locked").count() == 0, "解锁 PRO 后全角色解锁，无锁定卡")
    check(page5c.locator("#heroSkillName").inner_text() == "血蚀风暴" and page5c.locator("#heroSkill2Name").inner_text() == "PRO 超频" and page5c.locator("#heroSkill2Box").is_visible(), "PRO 英雄卡显示双技能：血蚀风暴 / PRO 超频")
    d5e = page5c.locator("#heroSkillDesc").inner_text(); d5f = page5c.locator("#heroSkill2Desc").inner_text()
    check("140" in d5e and "58" in d5e and "32%" in d5e and "2.4 秒" in d5e and "150" in d5f and "8 秒" in d5f and "45%" in d5f and "50%" in d5f and "30%" in d5f and "16%" in d5f, "PRO 技能说明：风暴 140/58/吸血 32%/减速 2.4 秒；超频 150/8 秒/移速 45%/攻速 50%/吸血 30%/回血 16%")
    page5c.click('.mode-card[data-mode="small"]'); page5c.wait_for_timeout(150)
    page5c.click("#btnStartPve"); page5c.wait_for_timeout(500)
    check(in_battle(page5c) and "单机 PVE" in page5c.locator("#battleTitle").inner_text(), "PRO 进入单机 PVE 战斗")
    check(page5c.locator("#skillBtnName").inner_text() == "血蚀风暴" and page5c.locator("#skillBtnName2").inner_text() == "PRO 超频" and page5c.locator("#btnSkill2").is_visible(), "战斗界面显示 PRO 双技能按钮：血蚀风暴 / PRO 超频")
    # v2.13.1：系统字体放大 / 拼音注音把文字撑高时，摇杆与技能键必须仍在屏幕内，且左侧画布可直接拖动移动
    inflate_style = page5c.add_style_tag(content="* { line-height: 2.8 !important; } .battle-title, .battle-sub, .battle-score { font-size: 1.5em !important; } .team-pill, .speed-btn { font-size: 1.4em !important; }")
    page5c.wait_for_timeout(300)
    geo = page5c.evaluate("""() => {
      const v = { w: innerWidth, h: innerHeight };
      const j = document.getElementById('joystick').getBoundingClientRect();
      const s = document.getElementById('btnSkill').getBoundingClientRect();
      return { w: v.w, h: v.h, jt: j.top, jb: j.bottom, jr: j.right, sb: s.bottom };
    }""")
    check(geo["jb"] <= geo["h"] + 0.5 and geo["jt"] >= 0 and geo["jr"] <= geo["w"] + 0.5 and geo["sb"] <= geo["h"] + 0.5,
          "文字被放大/注音撑高时摇杆与技能键仍完整留在屏幕内：joystick.bottom=%.1f skill.bottom=%.1f vh=%d" % (geo["jb"], geo["sb"], geo["h"]))
    gx, gy = geo["w"] * 0.22, geo["h"] * 0.62
    page5c.mouse.move(gx, gy); page5c.mouse.down()
    for i in range(8):
        page5c.mouse.move(gx + (i + 1) * 6, gy); page5c.wait_for_timeout(45)
    page5c.mouse.up(); page5c.wait_for_timeout(200)
    jcls = page5c.locator("#joystick").get_attribute("class") or ""
    check("active" not in jcls, "左侧画布拖动移动后摇杆状态正常复位（不卡住）")
    inflate_style.evaluate("el => el.remove()")
    page5c.wait_for_timeout(150)
    page5c.click("#btnSpeed"); page5c.wait_for_timeout(70)
    page5c.click("#btnSpeed"); page5c.wait_for_timeout(70)
    check(page5c.locator("#btnSpeed").inner_text() == "⏩ 3×", "PRO 对局内倍速可循环到 3×")
    page5c.wait_for_timeout(1300)
    page5c.dispatch_event("#btnSkill2", "pointerdown"); page5c.wait_for_timeout(380)
    check("就绪" not in page5c.locator("#skillCdText2").inner_text(), "点击 PRO 超频进入冷却：" + page5c.locator("#skillCdText2").inner_text())
    toast_pro = page5c.locator("#battleToast").inner_text()
    check("PRO 超频" in toast_pro or "就绪" not in page5c.locator("#skillCdText2").inner_text(), "PRO 超频释放成功（提示可能被波次提示覆盖）：" + toast_pro)
    page5c.dispatch_event("#btnSkill", "pointerdown"); page5c.wait_for_timeout(380)
    check("就绪" not in page5c.locator("#skillCdText").inner_text(), "点击血蚀风暴进入冷却：" + page5c.locator("#skillCdText").inner_text())
    toast5c = page5c.locator("#battleToast").inner_text(); check("血蚀风暴" in toast5c or "波" in toast5c or "就绪" not in page5c.locator("#skillCdText").inner_text(), "血蚀风暴释放成功（提示可能被波次提示覆盖）：" + toast5c)
    page5c.click("#btnExitBattle"); page5c.wait_for_timeout(260)
    check("退出并结算" in page5c.locator("#modalCard").inner_text(), "PRO 对局可主动退出并结算")
    page5c.click("#confirmOkBtn"); page5c.wait_for_timeout(400)
    page5c.click("#settleOkBtn"); page5c.wait_for_timeout(450)
    check(page5c.locator("#app").is_visible() and page5c.locator("#heroName").inner_text() == "尸变剑士1.2 PRO", "PRO 结算后返回主页")
    ctx5c.close()

    print("== BOSS挑战：5 个 BOSS 连战，通关 +350 金币（未通关不发） ==")
    ctx6 = browser.new_context(viewport={"width": 420, "height": 900})
    ctx6.add_init_script("Date.now = () => 1003; Math.random = () => 0;")
    page6 = ctx6.new_page(); hook(page6, "F")
    page6.goto(BASE, wait_until="load"); page6.wait_for_timeout(800)
    if page6.locator("#modalRoot").is_visible():
        page6.click("#modalCard [data-modal-close]"); page6.wait_for_timeout(200)
    page6.evaluate("""() => {
      const k='frost_arena_save_v1'; const s=JSON.parse(localStorage.getItem(k)||'{}');
      Object.assign(s, { tutorialSeen:true, gold:0, materials:{}, unlocked:['archer','swordsman','vanguard','armor','lava'],
        selectedChar:'armor', lineup:['armor','armor','armor','armor','armor','armor'], lineupBought:4, pveMode:'bossrush',
        rebirths:0, equipment:[], equipped:null, speedMul:1 });
      localStorage.setItem(k, JSON.stringify(s));
    }""")
    page6.reload(wait_until="load"); page6.wait_for_timeout(700)
    check(page6.locator(".mode-card").count() == 4 and page6.locator(".mode-card.active").get_attribute("data-mode") == "bossrush" and "BOSS挑战" in page6.locator("#startModeLabel").inner_text(), "存档恢复 BOSS挑战模式并高亮模式卡")
    check("今日剩余 3/3 次" in page6.locator("#bossRushDailyBadge").inner_text() and "今日剩余 3/3 次" in page6.locator("#btnStartPve").inner_text() and not page6.locator("#btnStartPve").is_disabled(), "BOSS挑战初始每日次数 3/3，开始按钮可用并展示剩余次数")
    page6.click("#btnStartPve"); page6.wait_for_timeout(600)
    check(in_battle(page6) and page6.locator("#battleTitle").inner_text().strip() == "BOSS挑战", "进入单机 PVE · BOSS挑战")
    check(page6.evaluate("JSON.parse(localStorage.getItem('frost_arena_save_v1')).bossRushDaily.used") == 1, "开始 BOSS挑战即消耗 1 次（used=1）")
    check("第 1/5 个 BOSS" in page6.locator("#battleSub").inner_text() and "0/5" in page6.locator("#battleSub").inner_text(), "BOSS挑战 HUD：第 1/5 个 BOSS / 已击败 0/5")
    check("通关 +350 金币" in page6.locator("#battleScore").inner_text(), "BOSS挑战 HUD 显示通关 +350 金币")
    page6.click("#btnExitBattle"); page6.wait_for_timeout(300)
    page6.click("#confirmOkBtn"); page6.wait_for_timeout(450)
    t6exit = page6.locator("#modalCard").inner_text()
    check("未通关" in t6exit and "+0 金币" in t6exit and "不发放 350 金币" in t6exit, "BOSS挑战中途退出不发放 350 金币：" + t6exit.replace("\n", " / ")[:130])
    page6.click("#settleOkBtn"); page6.wait_for_timeout(450)
    check(page6.locator("#chipGold").inner_text() == "0", "中途退出金币保持 0")
    check("今日剩余 2/3 次" in page6.locator("#bossRushDailyBadge").inner_text() and "今日剩余 2/3 次" in page6.locator("#btnStartPve").inner_text(), "中途退出不返还次数：回到主页显示今日剩余 2/3 次")
    page6.click("#btnStartPve"); page6.wait_for_timeout(550)
    check(page6.evaluate("JSON.parse(localStorage.getItem('frost_arena_save_v1')).bossRushDaily.used") == 2, "第二次开始 BOSS挑战消耗至 used=2")
    page6.click("#btnSpeed"); page6.wait_for_timeout(100)
    won6 = wait_for(page6, lambda pg: pg.locator("#settleOkBtn").count() > 0, timeout=90000)
    t6 = page6.locator("#modalCard").inner_text() if won6 else ""
    check(won6 and "通关成功" in t6 and "BOSS挑战" in t6, "6 盔甲自动击败 5 个 BOSS 并弹出通关结算：" + t6.replace("\n", " / ")[:120])
    check("+350 金币" in t6 and "击败 BOSS 5/5" in t6 and "通关奖励 350 金币" in t6, "BOSS挑战结算展示击败 BOSS 5/5 与 +350 金币：" + t6.replace("\n", " / ")[:180])
    if won6:
        page6.click("#settleOkBtn"); page6.wait_for_timeout(500)
        check(page6.locator("#app").is_visible() and page6.locator("#chipGold").inner_text() == "350", "BOSS挑战 350 金币通关奖励入账：顶部金币 350")
        page6.click("#btnOpenBag"); page6.wait_for_timeout(300)
        bag6 = page6.locator("#modalCard").inner_text()
        check("背包与装备" in bag6, "BOSS挑战通关后可打开背包查看 BOSS 装备")
        page6.keyboard.press("Escape"); page6.wait_for_timeout(150)
        check("今日剩余 1/3 次" in page6.locator("#bossRushDailyBadge").inner_text() and "今日剩余 1/3 次" in page6.locator("#btnStartPve").inner_text() and not page6.locator("#btnStartPve").is_disabled(), "通关后回到主页：今日剩余 1/3 次，仍可再挑战 1 次")
        # 第 3 次：开始后立刻退出，次数用尽
        page6.click("#btnStartPve"); page6.wait_for_timeout(550)
        check(in_battle(page6) and page6.evaluate("JSON.parse(localStorage.getItem('frost_arena_save_v1')).bossRushDaily.used") == 3, "第 3 次 BOSS挑战正常进入，used=3")
        page6.click("#btnExitBattle"); page6.wait_for_timeout(300)
        page6.click("#confirmOkBtn"); page6.wait_for_timeout(450)
        page6.click("#settleOkBtn"); page6.wait_for_timeout(450)
        check(page6.locator("#app").is_visible(), "第 3 次退出后返回主页")
        check("今日次数已用完" in page6.locator("#bossRushDailyBadge").inner_text() and page6.locator(".mode-card[data-mode=bossrush]").get_attribute("class").find("exhausted") >= 0, "次数用尽：模式卡显示今日次数已用完并置灰")
        check(page6.locator("#btnStartPve").is_disabled() and "今日次数已用完" in page6.locator("#btnStartPve").inner_text() and "明日 0 点重置" in page6.locator("#btnStartPve").inner_text(), "次数用尽：开始按钮禁用并提示明日 0 点重置")
        # 强行解除禁用点击，逻辑层同样拦截
        page6.evaluate("document.getElementById('btnStartPve').disabled=false; document.getElementById('btnStartPve').click();")
        page6.wait_for_timeout(350)
        check(not in_battle(page6) and "今日 BOSS挑战次数已用完" in page6.locator("#toastRoot").inner_text() and page6.evaluate("JSON.parse(localStorage.getItem('frost_arena_save_v1')).bossRushDaily.used") == 3, "逻辑层拦截第 4 次挑战：不进入战斗、不增加次数、提示今日次数已用完")
        # 其他单机模式不受 BOSS挑战每日次数限制
        page6.click('.mode-card[data-mode="small"]'); page6.wait_for_timeout(150)
        check(not page6.locator("#btnStartPve").is_disabled() and "小局" in page6.locator("#startModeLabel").inner_text() and "今日剩余" not in page6.locator("#btnStartPve").inner_text(), "次数用尽只限制 BOSS挑战：切到小局按钮恢复可用且不显示次数")
        page6.click('.mode-card[data-mode="bossrush"]'); page6.wait_for_timeout(150)
        check(page6.locator("#btnStartPve").is_disabled() and "今日次数已用完" in page6.locator("#btnStartPve").inner_text(), "切回 BOSS挑战仍为次数用尽禁用状态")
        # 跨日重置：把记录日期改为昨天，刷新后恢复 3/3
        page6.evaluate("""() => {
          const k='frost_arena_save_v1'; const s=JSON.parse(localStorage.getItem(k)||'{}');
          s.bossRushDaily={date:'2000-01-01', used:3}; localStorage.setItem(k, JSON.stringify(s));
        }""")
        page6.reload(wait_until="load"); page6.wait_for_timeout(700)
        check("今日剩余 3/3 次" in page6.locator("#bossRushDailyBadge").inner_text() and "今日剩余 3/3 次" in page6.locator("#btnStartPve").inner_text() and not page6.locator("#btnStartPve").is_disabled(), "跨日重置：旧日期记录刷新后恢复今日 3/3 次且按钮可用")
        check(page6.evaluate("(() => { const d=JSON.parse(localStorage.getItem('frost_arena_save_v1')).bossRushDaily; const n=new Date(); const t=n.getFullYear()+'-'+('0'+(n.getMonth()+1)).slice(-2)+'-'+('0'+n.getDate()).slice(-2); return d.date===t && d.used===0; })()"), "跨日重置写回今天日期且 used=0")
        page6.click("#btnStartPve"); page6.wait_for_timeout(550)
        check(in_battle(page6) and page6.locator("#battleTitle").inner_text().strip() == "BOSS挑战", "跨日重置后可再次进入 BOSS挑战")
    ctx6.close()

    print("== 大厅聊天：跨客户端收发 / 在线人数 / XSS 转义 / 限速 / 安全审核与举报屏蔽 / 对局断开与重连 ==")
    import random as _random
    chat_token = "大厅" + str(_random.randint(100000, 999999))
    ctx7 = browser.new_context(viewport={"width": 420, "height": 900})
    page7 = ctx7.new_page(); hook(page7, "G")
    page7.goto(BASE, wait_until="load"); page7.wait_for_timeout(700)
    if page7.locator("#modalRoot").is_visible():
        page7.click("#modalCard [data-modal-close]"); page7.wait_for_timeout(150)
    page7.evaluate("""() => {
      const k='frost_arena_save_v1'; const s=JSON.parse(localStorage.getItem(k)||'{}');
      Object.assign(s, { tutorialSeen:true, name:'聊天玩家甲', pveMode:'small' });
      localStorage.setItem(k, JSON.stringify(s)); localStorage.removeItem('frost_arena_hall_chat_v1');
    }""")
    page7.reload(wait_until="load"); page7.wait_for_timeout(700)

    ctx8 = browser.new_context(viewport={"width": 420, "height": 900})
    page8 = ctx8.new_page(); hook(page8, "H")
    page8.goto(BASE, wait_until="load"); page8.wait_for_timeout(700)
    if page8.locator("#modalRoot").is_visible():
        page8.click("#modalCard [data-modal-close]"); page8.wait_for_timeout(150)
    page8.evaluate("""() => {
      const k='frost_arena_save_v1'; const s=JSON.parse(localStorage.getItem(k)||'{}');
      Object.assign(s, { tutorialSeen:true, name:'聊天玩家乙' });
      localStorage.setItem(k, JSON.stringify(s)); localStorage.removeItem('frost_arena_hall_chat_v1');
    }""")
    page8.reload(wait_until="load"); page8.wait_for_timeout(700)

    online7 = wait_for(page7, lambda pg: "大厅在线" in pg.locator("#chatStatus").inner_text(), timeout=22000)
    check(online7, "大厅聊天自动连接公共中继：状态显示大厅在线")
    check(not page7.locator("#chatSendBtn").is_disabled() and "大厅在线" in page7.locator("#chatStatus").inner_text() and re.search(r"大厅在线 · (\d+) 人", page7.locator("#chatStatus").inner_text()) is not None, "大厅在线时显示在线人数且发送按钮可用")
    check("聊天玩家甲" in page7.locator("#chatInput").get_attribute("placeholder"), "输入框占位提示当前聊天昵称")
    online8 = wait_for(page8, lambda pg: "大厅在线" in pg.locator("#chatStatus").inner_text(), timeout=22000)
    check(online8, "第二个客户端连接大厅成功")
    both = wait_for(page7, lambda pg: (lambda m: m is not None and int(m.group(1)) >= 2)(re.search(r"大厅在线 · (\d+) 人", pg.locator("#chatStatus").inner_text())), timeout=15000)
    check(both, "在线人数互相可见并达到 2 人以上：" + page7.locator("#chatStatus").inner_text())

    page7.fill("#chatInput", "你好大厅 " + chat_token + " 😂")
    page7.click("#chatSendBtn"); page7.wait_for_timeout(350)
    log7 = page7.locator("#chatLog").inner_text()
    check(chat_token in log7 and "聊天玩家甲" in log7 and page7.input_value("#chatInput") == "", "发送后自己的消息立即上屏（带昵称与时间）并清空输入框")
    check(page7.locator("#chatLog .chat-msg.self").count() >= 1, "自己的消息使用高亮气泡样式")
    got8 = wait_for(page8, lambda pg: chat_token in pg.locator("#chatLog").inner_text(), timeout=15000)
    log8 = page8.locator("#chatLog").inner_text()
    check(got8 and "聊天玩家甲" in log8 and "你好大厅 " + chat_token in log8, "另一客户端实时收到大厅消息并显示发送者昵称")

    # 相同消息不重复显示（MQTT 回显去重）
    check(page7.locator("#chatLog .chat-msg").filter(has_text=chat_token).count() == 1 and page8.locator("#chatLog .chat-msg").filter(has_text=chat_token).count() == 1, "MQTT 回显去重：双方各只显示一条")

    # XSS：HTML 标签按纯文本显示
    page7.wait_for_timeout(1700)
    page7.fill("#chatInput", "<img src=x onerror=window.__xss=1>"); page7.click("#chatSendBtn"); page7.wait_for_timeout(300)
    gotx = wait_for(page8, lambda pg: "<img src=x" in pg.locator("#chatLog").inner_text(), timeout=10000)
    check(gotx and page8.locator("#chatLog img").count() == 0 and page8.evaluate("window.__xss === undefined"), "聊天内容按纯文本渲染：<img onerror> 原样显示且不执行脚本")

    # 安全审核（发送端）：链接 / 广告联系方式 / 手机号 / 辱骂低俗（含符号与零宽字符绕过）/ 刷屏
    def last_toast(pg):
        return pg.locator("#toastRoot .toast").last.inner_text()
    def try_blocked(pg, text, expect_toast, expect_absent, label):
        pg.fill("#chatInput", text); pg.click("#chatSendBtn"); pg.wait_for_timeout(280)
        lt = last_toast(pg)
        logtxt = pg.locator("#chatLog").inner_text()
        check("安全审核" in lt and expect_toast in lt and pg.input_value("#chatInput") == text and expect_absent not in logtxt, label + "：" + lt.replace("\n", " ")[:70])

    try_blocked(page7, "看这个 https://evil-" + chat_token + ".example.com/path", "不能发送网址链接", "evil-" + chat_token, "安全审核拦截网址链接并保留输入")
    try_blocked(page7, "加我微信 abc12345", "手机号、社交账号或广告联系方式", "abc12345", "安全审核拦截广告联系方式")
    try_blocked(page7, "电话 13800138000", "手机号、社交账号或广告联系方式", "13800138000", "安全审核拦截手机号")
    try_blocked(page7, "傻*逼", "辱骂或低俗", "傻*逼", "安全审核拦截符号拆分的辱骂低俗词")
    try_blocked(page7, "傻\u200b逼", "辱骂或低俗", "傻\u200b逼", "安全审核归一化零宽字符后拦截辱骂词")
    try_blocked(page7, "哈哈哈哈哈哈哈哈哈哈哈哈哈", "刷屏", "哈哈哈哈哈哈哈哈哈", "安全审核拦截重复刷屏")
    check(page7.evaluate("JSON.parse(localStorage.getItem('frost_arena_save_v1')).name") == "聊天玩家甲", "被拦截消息不会污染存档或昵称")

    # 正常消息不受误伤（游戏常用词：杀 / 死 / BOSS / 盔甲）
    page7.wait_for_timeout(1700)
    normal_msg = "来打BOSS 6个盔甲 冲呀 " + chat_token
    page7.fill("#chatInput", normal_msg); page7.click("#chatSendBtn"); page7.wait_for_timeout(320)
    check(normal_msg in page7.locator("#chatLog").inner_text() and page7.input_value("#chatInput") == "", "正常游戏交流（BOSS / 盔甲 / 冲）通过安全审核并发送成功")
    got_norm8 = wait_for(page8, lambda pg: normal_msg in pg.locator("#chatLog").inner_text(), timeout=10000)
    check(got_norm8, "通过安全审核的普通消息另一客户端可正常收到")

    # 限速：先发一条成功的，紧接着再发被拦截并保留输入
    page7.wait_for_timeout(1700)
    page7.fill("#chatInput", "节奏测试 " + chat_token); page7.click("#chatSendBtn"); page7.wait_for_timeout(220)
    check(("节奏测试 " + chat_token) in page7.locator("#chatLog").inner_text(), "限速测试前置消息发送成功")
    page7.fill("#chatInput", "太快第二条"); page7.click("#chatSendBtn"); page7.wait_for_timeout(200)
    check("发言太快" in last_toast(page7) and page7.input_value("#chatInput") == "太快第二条" and "太快第二条" not in page7.locator("#chatLog").inner_text(), "发言限速：约 1.5 秒内连续发送被拦截并保留输入")
    page7.wait_for_timeout(1600)
    page7.click("#chatSendBtn"); page7.wait_for_timeout(300)
    check("太快第二条" in page7.locator("#chatLog").inner_text() and page7.input_value("#chatInput") == "", "等待限速窗口后可正常发出保留的内容")

    # 重复内容：20 秒内发送相同内容被安全审核拦截
    page7.wait_for_timeout(1700)
    repeat_msg = "重复测试 " + chat_token
    page7.fill("#chatInput", repeat_msg); page7.click("#chatSendBtn"); page7.wait_for_timeout(300)
    check(repeat_msg in page7.locator("#chatLog").inner_text(), "重复检测前置消息发送成功")
    page7.wait_for_timeout(1700)
    page7.fill("#chatInput", repeat_msg); page7.click("#chatSendBtn"); page7.wait_for_timeout(260)
    check("安全审核" in last_toast(page7) and "不要重复发送相同内容" in last_toast(page7) and page7.input_value("#chatInput") == repeat_msg and page7.locator("#chatLog .chat-msg").filter(has_text=repeat_msg).count() == 1, "安全审核拦截 20 秒内重复发送的相同内容")

    # 超长消息截断为 60 字（使用不触发刷屏/联系方式规则的字母串）
    page7.wait_for_timeout(1700)
    long_text = "abcdefghijklmnopqrstuvwxyz" * 3
    page7.evaluate("""() => { const i=document.getElementById('chatInput'); i.value='abcdefghijklmnopqrstuvwxyz'.repeat(3); i.dispatchEvent(new Event('input',{bubbles:true})); }""")
    page7.click("#chatSendBtn"); page7.wait_for_timeout(300)
    last_self = page7.locator("#chatLog .chat-msg.self .chat-text").last.inner_text()
    expect_long = ("abcdefghijklmnopqrstuvwxyz" * 3)[:60]
    check(len(last_self) == 60 and last_self == expect_long, "大厅消息最长 60 字：逻辑层截断超长内容为 60 字")

    # 安全审核（接收端）：模拟恶意客户端绕过前端直接向公共主题发布违规内容，正常客户端也应拦截
    raw_token = "绕" + str(_random.randint(100000, 999999))
    raw_user = "raw_" + raw_token
    raw_pub_js = """async (args) => {
      const cfg = window.FROST_CONFIG;
      const c = new window.FrostNet.MqttClient({ url: cfg.MQTT_URL, clientId: 'raw_' + Math.random().toString(36).slice(2, 9) });
      await c.connect(9000);
      await new Promise(r => setTimeout(r, 200));
      c.publish(cfg.MQTT_TOPIC + '/hall/chat', args.msg, 0);
      await new Promise(r => setTimeout(r, 450));
      c.close();
      return true;
    }"""
    page7.evaluate(raw_pub_js, {"msg": {"t": "msg", "id": "rawbad:" + raw_token, "from": raw_user, "name": "恶意路人", "text": "绕过审核 " + raw_token + " 傻*逼 13800138000", "ts": 1}})
    got_sys = wait_for(page7, lambda pg: pg.locator("#chatLog .chat-msg-sys").count() >= 1, timeout=12000)
    sys_txt = page7.locator("#chatLog .chat-msg-sys").last.inner_text() if got_sys else ""
    log7b = page7.locator("#chatLog").inner_text()
    check(got_sys and "已拦截 1 条未通过安全审核的消息" in sys_txt and raw_token not in log7b and "13800138000" not in log7b and "傻*逼" not in log7b, "接收端安全审核：绕过前端发布的违规消息被替换为拦截提示且不泄露内容")
    check(page7.locator("#chatLog .chat-msg.self").filter(has_text=raw_token).count() == 0 and page7.locator("#chatLog [data-chat-block='%s']" % raw_user).count() == 0, "被拦截消息不渲染气泡、不显示发送者与屏蔽入口")

    # 举报并屏蔽：对本机生效，屏蔽后不再显示该玩家后续消息
    block_token = "屏" + str(_random.randint(100000, 999999))
    block_user = "rawb_" + block_token
    page7.evaluate(raw_pub_js, {"msg": {"t": "msg", "id": "rawok:" + block_token, "from": block_user, "name": "路人玩家", "text": "正常路人消息 " + block_token, "ts": 2}})
    got_block_msg = wait_for(page7, lambda pg: block_token in pg.locator("#chatLog").inner_text(), timeout=12000)
    check(got_block_msg and page7.locator("#chatLog .chat-msg").filter(has_text=block_token).locator(".chat-report").count() == 1, "其他玩家正常消息显示发送者与 🚫 举报屏蔽按钮")
    if got_block_msg:
        page7.locator("#chatLog .chat-msg").filter(has_text=block_token).locator(".chat-report").click(); page7.wait_for_timeout(300)
        check(block_token not in page7.locator("#chatLog").inner_text() and "已举报并屏蔽该玩家" in last_toast(page7), "点击 🚫：立刻隐藏该玩家消息并提示已举报屏蔽（仅本机生效）")
        check(page7.evaluate("JSON.parse(localStorage.getItem('frost_arena_chat_block_v1')||'[]').indexOf('%s') >= 0" % block_user), "屏蔽名单写入本地存储")
    block_token2 = "屏二" + str(_random.randint(100000, 999999))
    page7.evaluate(raw_pub_js, {"msg": {"t": "msg", "id": "rawok2:" + block_token2, "from": block_user, "name": "路人玩家", "text": "被屏蔽后的消息 " + block_token2, "ts": 3}})
    got8_block = wait_for(page8, lambda pg: block_token2 in pg.locator("#chatLog").inner_text(), timeout=12000)
    page7.wait_for_timeout(500)
    check(got8_block and block_token2 not in page7.locator("#chatLog").inner_text(), "屏蔽仅本机生效：被屏蔽玩家的后续消息在本机不显示，其他客户端仍能收到")

    # 进入对局：大厅聊天断开（释放连接，避免占用战斗性能）；返回主页自动重连
    page7.click('.mode-card[data-mode="small"]'); page7.wait_for_timeout(150)
    page7.click("#btnStartPve"); page7.wait_for_timeout(600)
    check(in_battle(page7) and page7.evaluate("document.getElementById('chatSendBtn').disabled === true && !document.getElementById('chatStatus').textContent.includes('大厅在线')"), "进入对局后大厅聊天暂时断开，发送按钮禁用")
    page7.click("#btnExitBattle"); page7.wait_for_timeout(300)
    page7.click("#confirmOkBtn"); page7.wait_for_timeout(450)
    page7.click("#settleOkBtn"); page7.wait_for_timeout(500)
    check(page7.locator("#app").is_visible(), "退出小局返回主页")
    back_online = wait_for(page7, lambda pg: "大厅在线" in pg.locator("#chatStatus").inner_text(), timeout=20000)
    check(back_online and not page7.locator("#chatSendBtn").is_disabled(), "返回主页后大厅聊天自动重连并恢复可发送")
    page7.wait_for_timeout(1700)
    page7.fill("#chatInput", "回来了 " + chat_token); page7.click("#chatSendBtn"); page7.wait_for_timeout(300)
    got_back = wait_for(page8, lambda pg: ("回来了 " + chat_token) in pg.locator("#chatLog").inner_text(), timeout=12000)
    check(got_back, "重连后消息收发恢复正常，另一客户端可收到")

    ctx7.close(); ctx8.close()


    print("== v2.12.0 账号与云存档（跨端登录 / 加密上传）==")
    import json as _json
    cloud_store = {}
    def _mock_cloud(route):
        url = route.request.url
        m = re.search(r"/v2/[^/]+/u/([^/?#]+)", url)
        key = m.group(1) if m else "?"
        if route.request.method in ("GET", "HEAD", "OPTIONS"):
            if key in cloud_store:
                route.fulfill(status=200, content_type="application/json", body=_json.dumps(cloud_store[key], ensure_ascii=False))
            else:
                route.fulfill(status=404, content_type="application/json", body='{"error":"NotFound"}')
            return
        try:
            cloud_store[key] = _json.loads(route.request.post_data or "{}")
            route.fulfill(status=200, content_type="application/json", body='{"success":true}')
        except Exception:
            route.fulfill(status=400, content_type="application/json", body='{"error":"bad"}')

    def new_device():
        c = browser.new_context(viewport={"width": 420, "height": 900})
        c.route("https://mantledb.sh/**", _mock_cloud)
        pg = c.new_page(); hook(pg, "ACCT")
        pg.goto(BASE, wait_until="load"); pg.wait_for_timeout(450)
        pg.evaluate("""() => { const s = JSON.parse(localStorage.getItem('frost_arena_save_v1')||'{}'); s.tutorialSeen = true; localStorage.setItem('frost_arena_save_v1', JSON.stringify(s)); }""")
        pg.reload(wait_until="load"); pg.wait_for_timeout(400)
        return c, pg

    acct_ctx, apa = new_device()
    check(apa.locator("#accountCard").is_visible(), "主页显示「账号与云存档」卡片")
    check(apa.locator("#acctName").count() == 1 and apa.locator("#acctPwd").count() == 1 and apa.locator("#btnAcctLogin").count() == 1 and apa.locator("#btnAcctRegister").count() == 1, "未登录视图：账号名 / 密码输入 + 登录 + 注册按钮")
    check("未登录" in apa.inner_text("#acctStatus"), "默认状态：未登录（本机游客存档）")
    apa.evaluate("""() => { const s = JSON.parse(localStorage.getItem('frost_arena_save_v1')||'{}'); Object.assign(s,{tutorialSeen:true,gold:640,rebirths:1}); localStorage.setItem('frost_arena_save_v1', JSON.stringify(s)); }""")
    apa.reload(wait_until="load"); apa.wait_for_timeout(400)
    check(apa.inner_text("#chipGold") == "640", "播种本机存档：金币 640")
    apa.fill("#acctName", "a"); apa.fill("#acctPwd", "1234"); apa.click("#btnAcctRegister"); apa.wait_for_timeout(250)
    check("至少 2 个字符" in last_toast(apa), "账号名过短被拦截")
    apa.fill("#acctName", "雪鸮甲"); apa.fill("#acctPwd", "12"); apa.click("#btnAcctRegister"); apa.wait_for_timeout(250)
    check("密码至少 4 位" in last_toast(apa), "密码过短被拦截")
    apa.fill("#acctPwd", "abcd1234"); apa.click("#btnAcctRegister")
    reg_ok = wait_for(apa, lambda pg: "已登录" in pg.inner_text("#acctStatus"), timeout=25000)
    check(reg_ok, "注册成功并自动登录")
    check(apa.locator("#acctNameLabel").inner_text() == "雪鸮甲", "登录后显示账号名")
    check("账号 ID" in apa.inner_text("#acctMeta") and "同步" in apa.inner_text("#acctMeta"), "显示账号 ID 与同步时间")
    check(len(cloud_store) == 1, "云端写入 1 条存档")
    doc = list(cloud_store.values())[0] if cloud_store else {}
    check(all(k in doc for k in ("salt", "iter", "iv", "ct", "tag", "ver")), "云存档结构：salt / iter / iv / ct / tag / ver")
    dumped = _json.dumps(doc, ensure_ascii=False)
    check("name" not in doc and '"gold"' not in dumped and "雪鸮甲" not in dumped, "云端只有密文：无明文昵称字段、无进度字段")
    check(apa.evaluate("JSON.parse(localStorage.getItem('frost_arena_save_v1')).name") == "雪鸮甲", "账号名同步为游戏内昵称")
    check(apa.locator("#btnAcctSync").count() == 1 and apa.locator("#btnAcctPull").count() == 1 and apa.locator("#btnAcctSwitch").count() == 1 and apa.locator("#btnAcctLogout").count() == 1, "登录视图：立即上传 / 从云端恢复 / 切换账号 / 退出登录")

    apa.click("#btnAcctLogout"); apa.wait_for_timeout(500)
    check("未登录" in apa.inner_text("#acctStatus") and apa.locator("#btnAcctLogin").count() == 1, "退出登录回到游客视图")
    check(apa.inner_text("#chipGold") == "640" and apa.evaluate("JSON.parse(localStorage.getItem('frost_arena_save_v1')).name") != "雪鸮甲", "退出登录恢复本机游客存档（昵称不残留账号名）")

    bctx, bpa = new_device()
    check(bpa.inner_text("#chipGold") == "0", "第二台设备初始为全新存档（金币 0）")
    bpa.fill("#acctName", "雪鸮甲"); bpa.fill("#acctPwd", "wrong999"); bpa.click("#btnAcctLogin")
    wrong_ok = wait_for(bpa, lambda pg: "密码错误" in pg.inner_text("#acctStatus"), timeout=20000)
    check(wrong_ok, "密码错误被拒绝（不返回存档）")
    bpa.fill("#acctPwd", "abcd1234"); bpa.click("#btnAcctLogin")
    login_ok = wait_for(bpa, lambda pg: ("已登录" in pg.inner_text("#acctStatus") or "已同步" in pg.inner_text("#acctStatus")), timeout=25000)
    check(login_ok and bpa.inner_text("#chipGold") == "640", "跨端登录成功：新设备取回金币 640")
    check(bpa.evaluate("JSON.parse(localStorage.getItem('frost_arena_save_v1')).name") == "雪鸮甲", "跨端登录后昵称同步为账号名")

    # 本机旧存档保护：云端更新时不许用旧档覆盖
    bpa.evaluate("""() => { const s = JSON.parse(localStorage.getItem('frost_arena_save_v1')); s.gold = 9; s.cloudSavedAt = 1; localStorage.setItem('frost_arena_save_v1', JSON.stringify(s)); }""")
    bpa.reload(wait_until="load"); bpa.wait_for_timeout(400)
    stale_ok = wait_for(bpa, lambda pg: "云端有更新" in pg.inner_text("#acctStatus"), timeout=20000)
    check(stale_ok, "打开游戏时检测到云端更新：提示「从云端恢复」")
    check(bpa.inner_text("#chipGold") == "9" and "640" not in _json.dumps(cloud_store, ensure_ascii=False), "不会用旧的本机存档覆盖云端新进度")
    bpa.click("#btnAcctPull"); bpa.wait_for_timeout(400)
    check(bpa.locator("#modalRoot").is_visible() and "云端" in bpa.locator("#modalCard").inner_text(), "从云端恢复前有二次确认")
    bpa.click("#confirmOkBtn")
    pull_ok = wait_for(bpa, lambda pg: "已从云端恢复" in pg.inner_text("#acctStatus"), timeout=20000)
    check(pull_ok and bpa.inner_text("#chipGold") == "640", "从云端恢复成功：金币回到 640")

    # 游玩后自动同步
    bpa.click('.char-card[data-id="swordsman"]'); bpa.wait_for_timeout(400)
    auto_ok = wait_for(bpa, lambda pg: "已同步" in pg.inner_text("#acctStatus"), timeout=20000)
    check(auto_ok, "对局外的进度变更会自动加密上传")
    c3, cpa = new_device()
    cpa.fill("#acctName", "雪鸮甲"); cpa.fill("#acctPwd", "abcd1234"); cpa.click("#btnAcctLogin")
    sync_ok = wait_for(cpa, lambda pg: ("已登录" in pg.inner_text("#acctStatus") or "已同步" in pg.inner_text("#acctStatus")), timeout=25000)
    check(sync_ok and cpa.inner_text("#heroName") == "剑士", "第三台设备登录后拿到最新进度（主战=剑士）")

    # 离线兜底：断网时仍可玩本机存档
    bctx2 = browser.new_context(viewport={"width": 420, "height": 900})
    bctx2.route("https://mantledb.sh/**", lambda route: route.abort())
    off = bctx2.new_page(); hook(off, "OFF")
    off.goto(BASE, wait_until="load"); off.wait_for_timeout(400)
    off.evaluate("""() => { const s = JSON.parse(localStorage.getItem('frost_arena_save_v1')||'{}'); s.tutorialSeen = true; localStorage.setItem('frost_arena_save_v1', JSON.stringify(s)); }""")
    off.reload(wait_until="load"); off.wait_for_timeout(400)
    off.fill("#acctName", "雪鸮甲"); off.fill("#acctPwd", "abcd1234"); off.click("#btnAcctLogin")
    off_ok = wait_for(off, lambda pg: "不可达" in pg.inner_text("#acctStatus"), timeout=25000)
    check(off_ok and off.locator("#app").is_visible() and off.inner_text("#chipGold") == "0" and off.locator("#btnAcctLogin").count() == 1, "云端不可达时提示「云存档服务不可达」，单机存档照常可玩")
    off.click('.mode-card[data-mode="small"]'); off.wait_for_timeout(200)
    check(off.locator('.mode-card[data-mode="small"]').get_attribute("class").find("active") >= 0, "断云时仍可切换单机模式（离线可玩）")
    # 只过滤本次账号测试预期内的网络噪音（404 探测 + 主动断网 ERR_FAILED）
    _expected = ("status of 404", "net::ERR_FAILED")
    errors[:] = [e for e in errors if not (("[ACCT]" in e or "[OFF]" in e) and any(k in e for k in _expected))]
    acct_ctx.close(); bctx.close(); c3.close(); bctx2.close()

    page.screenshot(path="/tmp/frost_home_v2.png", full_page=False)
    browser.close()

print("=" * 40)
if errors:
    print("发现 %d 个问题：" % len(errors))
    for e in errors: print("  -", e)
    sys.exit(1)
print("ALL UI SMOKE CHECKS PASSED")