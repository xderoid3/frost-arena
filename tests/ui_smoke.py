#!/usr/bin/env python3
"""雪境乱斗 v2.1 前端端到端冒烟测试（Playwright + Chromium 无头）
覆盖：新手教程 / 主页 / 阵容与扩容 / 雪人双技能 / 无尽 PVE / 公共免费中继联机 PVE + PVP
"""
import re, sys, time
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
    check("摇杆" in page.locator("#modalCard").inner_text() and "退出并结算" in page.locator("#modalCard").inner_text(), "教程第 1 步：操作与结算说明")
    check(page.locator("#tutPrev").is_disabled(), "第 1 步「上一步」禁用")
    check(page.locator("#consoleInput").count() == 0 and page.locator("#consoleLog").count() == 0 and page.locator("#consoleForm").count() == 0, "对话框输入/日志/表单已移除")
    check(page.locator("#chipMats").count() == 0 and page.locator("#chipSlash").count() == 0, "材料与 \\数资源入口已移除")
    check(page.locator(".quick-chips").count() == 0, "指令快捷按钮已移除")
    page.click("#tutNext"); page.wait_for_timeout(150)
    check(page.locator("#tutStepLabel").inner_text() == "第 2 / 6 步" and "上限 ∞" in page.locator("#modalCard").inner_text() and "上阵 +1" in page.locator("#modalCard").inner_text(), "教程第 2 步：无限阵容 / 重复上阵 / 每次 +100")
    page.click("#tutNext"); page.wait_for_timeout(150)
    check("无尽·高局" in page.locator("#modalCard").inner_text() and "20 小兵" in page.locator("#modalCard").inner_text() and "无尽" in page.locator("#modalCard").inner_text(), "教程第 3 步：小局/大局/无尽模式与奖励")
    page.click("#tutNext"); page.wait_for_timeout(150)
    check("雪球狂砸" in page.locator("#modalCard").inner_text() and "5 秒" in page.locator("#modalCard").inner_text() and "极寒暴雪" in page.locator("#modalCard").inner_text(), "教程第 4 步：雪人双技能")
    page.click("#tutNext"); page.wait_for_timeout(150)
    check("装备" in page.locator("#modalCard").inner_text() and "BOSS" in page.locator("#modalCard").inner_text(), "教程第 5 步：BOSS 装备与背包")
    page.click("#tutNext"); page.wait_for_timeout(150)
    check("公共免费" in page.locator("#modalCard").inner_text() and "1v1" in page.locator("#modalCard").inner_text() and "3 杀" in page.locator("#modalCard").inner_text(), "教程第 6 步：公共免费联机 PVE / PVP")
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
    check(page.locator("#footerVer").inner_text().strip() == "v2.1.0", "页脚版本 v2.1.0")

    print("== 主页 / 阵容 / 扩容 ==")
    check(page.locator("#roster .char-card").count() == 4, "首页角色卡 = 4（弓箭手/剑士/前锋/雪人）")
    check(page.locator("#roster .char-card.selected").count() == 1, "默认选中 1 个主战角色")
    check(page.locator("#roster .char-card.locked").count() == 1, "雪人初始为锁定状态")
    check(page.locator("#heroName").inner_text() == "弓箭手", "英雄预览显示弓箭手")
    check(page.locator("#lineupCount").inner_text() == "1/2", "默认阵容容量 2，当前 1/2")
    check(page.locator("#lineupChips .lineup-chip.main").count() == 1, "阵容面板显示 1 名主战")
    check(page.locator(".mode-card").count() == 3, "单机模式卡 = 3（小局 / 大局 / 无尽）")
    check(page.locator(".mode-card.active").get_attribute("data-mode") == "endless", "默认选中「无尽·高局」")
    check("无尽" in page.locator("#startModeLabel").inner_text(), "开始按钮默认显示 无尽·高局")
    check(page.locator("#heroSkill2Box").is_visible() is False, "弓箭手无第二技能，技能2 隐藏")

    print("== 存档准备金币（通过 localStorage，无对话框指令）==")
    def set_gold(n):
        page.evaluate("(n) => { const k='frost_arena_save_v1'; const s=JSON.parse(localStorage.getItem(k)||'{}'); s.gold=n; localStorage.setItem(k, JSON.stringify(s)); }", n)
        page.reload(wait_until="load"); page.wait_for_timeout(650)
    set_gold(100)
    check(page.locator("#chipGold").inner_text() == "100", "准备金币 100（雪人解锁用）")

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

    print("== 单机无尽 PVE：阵容 6 人（含重复角色）/ 双技能 / 退出结算 ==")
    page.click("#btnStartPve"); page.wait_for_timeout(500)
    check(in_battle(page), "进入单机无尽 PVE 战斗界面")
    check("单机 PVE" in page.locator("#battleTitle").inner_text() and "无尽" in page.locator("#battleTitle").inner_text(), "战斗标题：单机 PVE · 无尽·高局")
    check("无尽" in page.locator("#battleSub").inner_text(), "HUD 副标题标注无尽模式：" + page.locator("#battleSub").inner_text())
    check(page.locator("#teamStrip .team-pill").count() == 6, "战场队伍条显示 6 名阵容角色（含重复弓箭手/剑士）")
    check(page.locator("#btnSkill2").is_visible(), "雪人战斗界面显示第二技能按钮")
    check(page.locator("#skillBtnName").inner_text() == "雪球狂砸" and page.locator("#skillBtnName2").inner_text() == "极寒暴雪", "双技能按钮名称正确")
    page.dispatch_event("#btnSkill", "pointerdown"); page.wait_for_timeout(350)
    check("就绪" not in page.locator("#skillCdText").inner_text(), "技能1 雪球狂砸进入冷却：" + page.locator("#skillCdText").inner_text())
    page.keyboard.press("q"); page.wait_for_timeout(350)
    check("就绪" not in page.locator("#skillCdText2").inner_text(), "Q 键释放技能2 极寒暴雪进入冷却：" + page.locator("#skillCdText2").inner_text())
    check(page.locator("#battleScore").inner_text().startswith("金币 +"), "单机 HUD 金币计数（×1 全额）：" + page.locator("#battleScore").inner_text())
    got_kill = wait_for(page, lambda pg: pg.locator("#battleScore").inner_text().replace("金币 +", "").strip().isdigit()
                        and int(pg.locator("#battleScore").inner_text().replace("金币 +", "").strip()) >= 1, timeout=15000)
    check(got_kill, "阵容队友 AI 协同自动击杀小兵：" + page.locator("#battleScore").inner_text())
    page.click("#btnExitBattle"); page.wait_for_timeout(280)
    confirm_text = page.locator("#modalCard").inner_text()
    check("退出并结算" in confirm_text, "退出弹出确认结算弹窗")
    m_gold = re.search(r"可结算金币 \+(\d+)", confirm_text)
    expected_gold = int(m_gold.group(1)) if m_gold else -1
    check(expected_gold >= 1, f"确认弹窗展示当前可结算金币：+{expected_gold}")
    page.click("#confirmOkBtn"); page.wait_for_timeout(380)
    card_text = page.locator("#modalCard").inner_text()
    check("已退出并结算" in card_text and "无尽模式" in card_text, "主动退出出现结算弹窗并标注无尽模式")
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
    page.click('.mode-card[data-mode="endless"]'); page.wait_for_timeout(150)

    print("== 背包弹窗 ==")
    page.click("#btnOpenBag"); page.wait_for_timeout(280)
    check("背包与装备" in page.locator("#modalCard").inner_text(), "背包弹窗可打开")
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
    page.wait_for_timeout(1300)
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

    print("== 联机 PVE（公共免费中继 / 阵容出战 / ×0.2 结算） ==")
    page2.click('[data-lineup="archer"]'); page2.wait_for_timeout(220)
    check(page2.locator("#lineupCount").inner_text() == "2/2", "访客端同样可重复上阵：弓箭手 ×2，阵容 2/2")
    page.click("#btnPveMatch"); page.wait_for_timeout(280)
    check("联机 PVE" in page.locator("#modalCard").inner_text(), "PVE 匹配弹窗")
    check("阵容 6 人" in page.locator("#modalCard").inner_text(), "匹配弹窗显示出战阵容 6 人")
    page.locator("#cfgWaves").evaluate("el => { el.value = 2; el.dispatchEvent(new Event('input', {bubbles:true})); }")
    page.locator("#cfgPerWave").evaluate("el => { el.value = 8; el.dispatchEvent(new Event('input', {bubbles:true})); }")
    page.locator("#cfgBoss").evaluate("el => { el.checked = false; el.dispatchEvent(new Event('change', {bubbles:true})); }")
    check("2 波 × 8 小兵 = 16 小兵" in page.locator("#cfgSummary").inner_text(), "PVE 自定义摘要实时更新：" + page.locator("#cfgSummary").inner_text())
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

    page.screenshot(path="/tmp/frost_home_v2.png", full_page=False)
    browser.close()

print("=" * 40)
if errors:
    print("发现 %d 个问题：" % len(errors))
    for e in errors: print("  -", e)
    sys.exit(1)
print("ALL UI SMOKE CHECKS PASSED")