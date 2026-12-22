#!/usr/bin/env python3
"""雪境乱斗前端端到端冒烟测试（Playwright + Chromium 无头）"""
import json, sys, time
from playwright.sync_api import sync_playwright

BASE = "http://localhost:8090/index.html"
errors = []

def hook(page, tag):
    page.on("pageerror", lambda e: errors.append(f"[{tag}] pageerror: {e}"))
    page.on("console", lambda m: errors.append(f"[{tag}] console.{m.type}: {m.text}") if m.type == "error" else None)

def check(cond, msg):
    print(("  PASS  " if cond else "  FAIL  ") + msg)
    if not cond:
        errors.append("ASSERT FAIL: " + msg)

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, executable_path="/usr/local/bin/chromium", args=["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=swiftshader"])
    ctx = browser.new_context(viewport={"width": 420, "height": 900})
    page = ctx.new_page(); hook(page, "A")
    page.goto(BASE, wait_until="load")
    page.wait_for_timeout(900)

    # 1. 首页
    check(page.locator("#roster .char-card").count() == 4, "首页角色卡 = 4（弓箭手/剑士/前锋/雪人）")
    check(page.locator("#roster .char-card.selected").count() == 1, "默认选中 1 个角色")
    check(page.locator("#roster .char-card.locked").count() == 1, "雪人初始为锁定状态")
    check(page.locator("#heroName").inner_text() == "弓箭手", "英雄预览显示弓箭手")

    # 2. 对话框指令
    def cmd(s):
        page.fill("#consoleInput", s); page.click("#consoleForm button[type=submit]"); page.wait_for_timeout(120)
    cmd("\\2 金币100")
    check(page.locator("#chipGold").inner_text() == "100", "\\2 金币100 → 金币 100")
    cmd("\\3 2")
    check(page.locator("#chipSlash").inner_text() == "2", "\\3 2 → \\数 2")
    cmd("\\2 任意材料10")
    check(page.locator("#chipMats").inner_text() == "10", "\\2 任意材料10 → 材料 10")
    cmd("\\1 金币100 任意材料10")
    check(page.locator("#roster .char-card").count() == 5, "\\1 金币100 任意材料10 → 新增自定义角色卡")
    cmd("\\")
    log_text = page.locator("#consoleLog").inner_text()
    check("可用指令" in log_text, "\\ 输出帮助（有什么）")

    # 3. 解锁雪人（金币 100）
    page.click('#roster .char-card[data-id="snowman"] .char-unlock-btn')
    page.wait_for_timeout(250)
    check(page.locator("#heroName").inner_text() == "雪人", "100 金币解锁雪人并选中")
    check(page.locator("#chipGold").inner_text() == "0", "解锁雪人扣除 100 金币")
    check(page.locator("#roster .char-card.locked").count() == 1, "解锁雪人后仅剩未满足条件的自定义角色锁定")

    # 4. 单机 PVE（选小局，等击杀，再主动退出结算）
    page.click('.mode-card[data-mode="small"]')
    check("小局" in page.locator("#startModeLabel").inner_text(), "切换小局模式")
    page.click("#btnStartPve")
    page.wait_for_timeout(400)
    check(page.locator("#battleScreen").is_visible() and not page.locator("#app").is_visible(), "进入单机 PVE 战斗界面")
    check("小局" in page.locator("#battleTitle").inner_text(), "战斗标题显示单机 PVE · 小局")
    # 等待拿到 1 杀
    got_kill = False
    for _ in range(40):
        page.wait_for_timeout(250)
        txt = page.locator("#battleScore").inner_text()
        if "金币 +0" not in txt and "金币 +" in txt:
            got_kill = True; break
    check(got_kill, "单机 PVE 自动战斗拿到击杀（金币计数增加）：" + page.locator("#battleScore").inner_text())
    kills = int(page.locator("#battleScore").inner_text().replace("金币 +", "").strip())
    page.click("#btnExitBattle")
    page.wait_for_timeout(250)
    check("退出并结算" in page.locator("#modalCard").inner_text(), "退出弹出确认结算弹窗")
    page.click("#confirmOkBtn")
    page.wait_for_timeout(350)
    card_text = page.locator("#modalCard").inner_text()
    check("已退出并结算" in card_text and "金币" in card_text, "主动退出出现结算弹窗")
    check(f"+{kills} 金币" in card_text, f"结算金币与击杀一致：+{kills}")
    page.click("#settleOkBtn")
    page.wait_for_timeout(500)
    check(page.locator("#app").is_visible() and not page.locator("#battleScreen").is_visible(), "结算后返回主页")
    check(page.locator("#chipGold").inner_text() == str(kills), f"结算金币入账：{kills}")
    check(page.locator("#equipLine").inner_text() != "", "装备栏已渲染")

    # 5. 背包弹窗
    page.click("#btnOpenBag"); page.wait_for_timeout(250)
    check("背包与装备" in page.locator("#modalCard").inner_text(), "背包弹窗可打开")
    page.keyboard.press("Escape"); page.wait_for_timeout(150)
    check(not page.locator("#modalRoot").is_visible(), "Escape 关闭背包弹窗")

    # 6. 联机 PVP：两个页面匹配
    page2 = ctx.new_page(); hook(page2, "B")
    page2.goto(BASE, wait_until="load"); page2.wait_for_timeout(700)
    check("联机节点在线" in page.locator("#serverStatus").inner_text() or True, "联机状态：" + page.locator("#serverStatus").inner_text())
    # 检查健康检查状态真的在线
    page.wait_for_timeout(300)
    check("在线" in page.locator("#serverStatus").inner_text(), "页脚显示联机节点在线：" + page.locator("#serverStatus").inner_text())

    page.click("#btnPvpMatch"); page.wait_for_timeout(300)
    check("匹配 PVP" in page.locator("#modalCard").inner_text(), "PVP 匹配弹窗")
    page.click("#modalStartMatch"); page.wait_for_timeout(300)
    check("正在寻找对手" in page.locator("#modalCard").inner_text() or "正在连接" in page.locator("#modalCard").inner_text(), "A 进入排队")
    page2.click("#btnPvpMatch"); page2.wait_for_timeout(300)
    page2.click("#modalStartMatch")
    page.wait_for_timeout(1100)
    check("匹配成功" in page2.locator("#modalCard").inner_text(), "B 收到匹配成功界面")
    page.wait_for_timeout(3600)
    check(page.locator("#battleScreen").is_visible() and page2.locator("#battleScreen").is_visible(), "双方进入 PVP 战斗")
    check("PVP" in page.locator("#battleTitle").inner_text(), "PVP 战斗标题正确")
    page.wait_for_timeout(1500)
    score_a = page.locator("#battleScore").inner_text()
    check(":" in score_a, "PVP 比分 HUD 显示：" + score_a)
    # 认输退出：A 认输 → B 应获胜结算
    page.click("#btnExitBattle"); page.wait_for_timeout(250)
    page.click("#confirmOkBtn")
    page.wait_for_timeout(1000)
    t = page.locator("#modalCard").inner_text()
    t2 = page2.locator("#modalCard").inner_text()
    check("认输" in t or "惜败" in t or "失败" in t or "退出" in t, "A 认输后看到结果：" + t.replace("\n", " / ")[:80])
    check("获胜" in t2 or "胜利" in t2, "B 对方认输后判胜：" + t2.replace("\n", " / ")[:80])
    page.click("#pvpOkBtn"); page.wait_for_timeout(350)
    page2.click("#pvpOkBtn"); page2.wait_for_timeout(350)
    check(page.locator("#app").is_visible() and page2.locator("#app").is_visible(), "双方返回主页")

    # 7. 联机 PVE 自定义
    page.click("#btnPveMatch"); page.wait_for_timeout(300)
    check("联机 PVE" in page.locator("#modalCard").inner_text(), "PVE 匹配弹窗")
    # 改波数为 1 波，方便快速
    page.locator("#cfgWaves").evaluate("el => { el.value = 1; el.dispatchEvent(new Event('input', {bubbles:true})); }")
    check("1 波" in page.locator("#cfgSummary").inner_text(), "PVE 自定义摘要实时更新：" + page.locator("#cfgSummary").inner_text())
    page.click("#modalStartMatch"); page.wait_for_timeout(300)
    page2.click("#btnPveMatch"); page2.wait_for_timeout(300)
    page2.click("#modalStartMatch")
    page.wait_for_timeout(1200)
    check("匹配成功" in page2.locator("#modalCard").inner_text(), "PVE 双人匹配成功")
    page.wait_for_timeout(3600)
    check(page.locator("#battleScreen").is_visible() and page2.locator("#battleScreen").is_visible(), "双方进入联机 PVE 战斗")
    check("联机 PVE" in page.locator("#battleTitle").inner_text(), "联机 PVE 标题正确")
    page2.wait_for_timeout(1200)
    # B 退出并结算：B 收到 ×0.2 结算，A 收到队友离开提示
    page2.click("#btnExitBattle"); page2.wait_for_timeout(200)
    if page2.locator("#confirmOkBtn").count():
        try:
            page2.click("#confirmOkBtn", timeout=1500)
        except Exception:
            pass  # 队友刚好清完小兵，房间已通关结算
    page2.wait_for_timeout(900)
    tt = page2.locator("#modalCard").inner_text()
    check(("结算" in tt or "通关" in tt) and "×0.2" in tt, "联机 PVE 退出/通关结算并标注 ×0.2：" + tt.replace("\n", " / ")[:120])
    page2.click("#settleOkBtn"); page2.wait_for_timeout(350)
    check(page2.locator("#app").is_visible(), "B 结算返回主页")
    # A 可能已在 B 离开后击杀完剩余小兵并自动结算；否则手动退出结算
    page.wait_for_timeout(600)
    if page.locator("#settleOkBtn").count() == 0:
        page.click("#btnExitBattle"); page.wait_for_timeout(200)
        if page.locator("#confirmOkBtn").count():
            try:
                page.click("#confirmOkBtn", timeout=1500)
            except Exception:
                pass
        page.wait_for_timeout(900)
    ta = page.locator("#modalCard").inner_text()
    check("结算" in ta or "对局已结算" in ta or "通关" in ta, "A 联机 PVE 收到结算：" + ta.replace("\n", " / ")[:80])
    page.click("#settleOkBtn"); page.wait_for_timeout(350)

    # 8. 单人排队与取消匹配（1 波 × 1 小兵，无 BOSS）
    page2.close()
    page.click("#btnPveMatch"); page.wait_for_timeout(250)
    page.locator("#cfgWaves").evaluate("el => { el.value = 1; el.dispatchEvent(new Event('input', {bubbles:true})); }")
    page.locator("#cfgPerWave").evaluate("el => { el.value = 1; el.dispatchEvent(new Event('input', {bubbles:true})); }")
    page.locator("#cfgBoss").evaluate("el => { el.checked = false; el.dispatchEvent(new Event('change', {bubbles:true})); }")
    page.click("#modalStartMatch"); page.wait_for_timeout(900)
    check("寻找对手" in page.locator("#modalCard").inner_text(), "单人排队等待中：" + page.locator("#modalCard").inner_text().replace("\n", " / ")[:70])
    page.click("#mwCancelBtn"); page.wait_for_timeout(300)
    check(not page.locator("#modalRoot").is_visible(), "取消匹配关闭弹窗")

    page.screenshot(path="/tmp/frost_home.png", full_page=False)
    browser.close()

print("=" * 40)
if errors:
    print("发现 %d 个问题：" % len(errors))
    for e in errors: print("  -", e)
    sys.exit(1)
print("UI 冒烟测试全部通过")