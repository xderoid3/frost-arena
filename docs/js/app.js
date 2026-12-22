/* ============================================================
 * 雪境乱斗 · Frost Arena — 应用主逻辑
 * 主页 / 角色解锁 / 背包装备 / 对话框指令 / 单机 PVE / 联机匹配
 * ============================================================ */
(function () {
  'use strict';
  var Core = window.FrostCore, FC = window.FrostConsole, R = window.FrostRender, Net = window.FrostNet;
  var CFG = window.FROST_CONFIG || {};
  var $ = function (id) { return document.getElementById(id); };
  var SAVE_KEY = 'frost_arena_save_v1';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); };
  var clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };

  /* ============================================================
   * 存档
   * ============================================================ */
  function defaultSave() {
    return {
      version: 1, gold: 0, materials: {}, slashCount: 0,
      unlocked: ['archer', 'swordsman', 'vanguard'],
      customChars: [], customCounter: 0,
      equipment: [], equipped: null,
      selectedChar: 'archer', pveMode: 'big',
      name: '玩家' + Math.floor(1000 + Math.random() * 9000),
      stats: { runs: 0, kills: 0, pveWins: 0, pvpWins: 0 },
      consoleLog: [
        { t: '❄ 欢迎来到雪境乱斗！输入 \\ 查看有什么。', c: 'sys' },
        { t: '常用：\\1 金币100 任意材料10（增加角色） · \\2 任意材料10（增加材料） · \\3 1（增加 \\数）', c: 'sys' }
      ],
      muted: false
    };
  }
  function normalizeSave(s) {
    s.gold = Math.max(0, Math.floor(Number(s.gold) || 0));
    s.materials = (s.materials && typeof s.materials === 'object' && !Array.isArray(s.materials)) ? s.materials : {};
    Object.keys(s.materials).forEach(function (k) { s.materials[k] = Math.max(0, Math.floor(Number(s.materials[k]) || 0)); if (!s.materials[k]) delete s.materials[k]; });
    s.slashCount = Math.max(0, Math.floor(Number(s.slashCount) || 0));
    s.unlocked = Array.isArray(s.unlocked) ? s.unlocked : [];
    ['archer', 'swordsman', 'vanguard'].forEach(function (id) { if (s.unlocked.indexOf(id) < 0) s.unlocked.unshift(id); });
    s.customChars = Array.isArray(s.customChars) ? s.customChars.filter(function (c) { return c && c.id && c.name; }) : [];
    s.customCounter = Math.max(0, Math.floor(Number(s.customCounter) || 0));
    s.equipment = Array.isArray(s.equipment) ? s.equipment.filter(function (e) { return e && e.uid && e.tplId; }) : [];
    if (s.equipped && !s.equipment.some(function (e) { return e.uid === s.equipped; })) s.equipped = null;
    if (!Array.isArray(s.consoleLog) || !s.consoleLog.length) s.consoleLog = defaultSave().consoleLog;
    if (typeof s.consoleLog[0] === 'string') s.consoleLog = s.consoleLog.map(function (t) { return { t: t, c: '' }; });
    s.consoleLog = s.consoleLog.slice(-60);
    s.stats = Object.assign({ runs: 0, kills: 0, pveWins: 0, pvpWins: 0 }, s.stats || {});
    s.pveMode = s.pveMode === 'small' ? 'small' : 'big';
    s.name = String(s.name || '').slice(0, 12) || ('玩家' + Math.floor(1000 + Math.random() * 9000));
    s.muted = !!s.muted;
    return s;
  }
  function loadSave() {
    var base = defaultSave();
    try {
      var raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        var d = JSON.parse(raw);
        if (d && typeof d === 'object') Object.keys(d).forEach(function (k) { if (d[k] !== undefined && d[k] !== null) base[k] = d[k]; });
      }
    } catch (e) {}
    return normalizeSave(base);
  }
  function saveNow() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {}
  }
  var save = loadSave();

  /* ============================================================
   * 音效（WebAudio 合成，无外部资源）
   * ============================================================ */
  var actx = null, lastHitSfx = 0;
  function SFX(type) {
    if (save.muted) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      if (!actx) actx = new AC();
      if (actx.state === 'suspended') actx.resume();
    } catch (e) { return; }
    var now = actx.currentTime;
    function tone(freq, dur, wave, vol, slideTo, delay) {
      try {
        var o = actx.createOscillator(), g = actx.createGain();
        var t0 = now + (delay || 0);
        o.type = wave || 'sine';
        o.frequency.setValueAtTime(freq, t0);
        if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(vol || 0.045, t0 + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        o.connect(g); g.connect(actx.destination);
        o.start(t0); o.stop(t0 + dur + 0.03);
      } catch (e) {}
    }
    if (type === 'click') tone(660, 0.05, 'triangle', 0.03, 880);
    else if (type === 'shoot') tone(980, 0.065, 'triangle', 0.025, 540);
    else if (type === 'hit') { var n = performance.now(); if (n - lastHitSfx < 55) return; lastHitSfx = n; tone(180, 0.06, 'square', 0.026, 92); }
    else if (type === 'skill') { tone(300, 0.18, 'sawtooth', 0.035, 900); tone(620, 0.2, 'sine', 0.035, 1200, 0.05); }
    else if (type === 'coin') { tone(1050, 0.07, 'triangle', 0.04); tone(1520, 0.1, 'triangle', 0.035, 0, 0.06); }
    else if (type === 'boss') { tone(95, 0.5, 'sawtooth', 0.06, 55); tone(140, 0.3, 'square', 0.035, 80, 0.08); }
    else if (type === 'wave') { tone(520, 0.1, 'triangle', 0.035, 780); }
    else if (type === 'win') { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.16, 'triangle', 0.045, 0, i * 0.1); }); }
    else if (type === 'lose') { [440, 370, 294, 220].forEach(function (f, i) { tone(f, 0.2, 'sine', 0.04, 0, i * 0.11); }); }
  }

  /* ============================================================
   * 通用 UI：toast / modal
   * ============================================================ */
  function toast(msg, cls) {
    var root = $('toastRoot'); if (!root) return;
    var d = document.createElement('div');
    d.className = 'toast' + (cls ? ' ' + cls : '');
    d.textContent = msg;
    root.appendChild(d);
    while (root.children.length > 3) root.removeChild(root.firstChild);
    setTimeout(function () { d.classList.add('fade'); setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 320); }, 2300);
  }
  var modalState = {};
  function openModal(html, state) {
    var root = $('modalRoot');
    $('modalCard').innerHTML = html;
    root.classList.remove('hidden');
    $('modalCard').scrollTop = 0;
    modalState = Object.assign({ dismissible: true, onBackdrop: null, onEscape: null, backdrop: undefined }, state || {});
  }
  function closeModal() {
    $('modalRoot').classList.add('hidden');
    $('modalCard').innerHTML = '';
    modalState = {};
  }
  function modalOpen() { return !$('modalRoot').classList.contains('hidden'); }
  $('modalBackdrop').addEventListener('click', function () {
    if (modalState.backdrop === false) return;
    if (modalState.onBackdrop) { modalState.onBackdrop(); return; }
    if (modalState.dismissible !== false) closeModal();
  });
  $('modalCard').addEventListener('click', function (e) {
    var t = e.target.closest('[data-modal-close]');
    if (t) { closeModal(); SFX('click'); }
  });

  /* ============================================================
   * 角色 / 资源 / 解锁
   * ============================================================ */
  function getRoster() {
    return FC.allRoster(save).map(function (r) {
      var c = Core.CHARACTERS[r.archetype] || Core.CHARACTERS.archer;
      return Object.assign({}, r, { char: c });
    });
  }
  function getRosterEntry(id) { return getRoster().find(function (r) { return r.id === id; }) || null; }
  function ensureSelection() {
    var roster = getRoster();
    var cur = roster.find(function (r) { return r.id === save.selectedChar && r.unlocked; });
    if (!cur) { cur = roster.find(function (r) { return r.unlocked; }) || roster[0]; save.selectedChar = cur.id; }
    return cur;
  }
  function equippedItem() {
    if (!save.equipped) return null;
    return save.equipment.find(function (e) { return e.uid === save.equipped; }) || null;
  }
  function currentBonuses() { return Core.sanitizeBonuses(Core.bonusesFromEquip(equippedItem())); }
  function statsFor(archId) {
    var c = Core.CHARACTERS[archId] || Core.CHARACTERS.archer;
    var b = currentBonuses();
    var cdm = 1 - Math.min(0.4, b.cdrPct || 0);
    return {
      hp: Math.round(c.hp + (b.hpFlat || 0)),
      atk: +(c.atk * (1 + (b.atkPct || 0))).toFixed(1),
      spd: Math.round(c.speed * (1 + (b.spdPct || 0))),
      as: (1 / (c.atkCd * cdm)),
      skillCd: c.skillCd * cdm
    };
  }
  function statPills(stats) {
    stats = stats || {};
    var arr = [];
    if (stats.atkPct) arr.push('攻击 +' + Math.round(stats.atkPct * 100) + '%');
    if (stats.hpFlat) arr.push('生命 +' + stats.hpFlat);
    if (stats.spdPct) arr.push('移速 +' + Math.round(stats.spdPct * 100) + '%');
    if (stats.cdrPct) arr.push('冷却 -' + Math.round(stats.cdrPct * 100) + '%');
    return arr.length ? arr : ['无属性'];
  }
  function slotIcon(slot) { return slot === '武器' ? '⚔️' : slot === '护甲' ? '🛡️' : slot === '靴子' ? '👟' : '💎'; }
  function genUid() { return 'eq_' + Date.now().toString(36) + '_' + Math.floor(Math.random() * 1e7).toString(36); }

  function canAfford(cost) {
    if (!cost) return true;
    if ((cost.gold || 0) > save.gold) return false;
    var mats = cost.materials || {}, anyNeed = 0, specific = 0, total = FC.totalMaterials(save);
    for (var k in mats) {
      var n = mats[k] || 0; if (n <= 0) continue;
      if (k === '任意材料') anyNeed += n;
      else { if ((save.materials[k] || 0) < n) return false; specific += n; }
    }
    return total - specific >= anyNeed;
  }
  function missingText(cost) {
    var parts = [];
    if ((cost.gold || 0) > save.gold) parts.push('金币还差 ' + ((cost.gold || 0) - save.gold));
    var mats = cost.materials || {}, anyNeed = 0, specific = 0, total = FC.totalMaterials(save);
    for (var k in mats) {
      var n = mats[k] || 0; if (n <= 0) continue;
      if (k === '任意材料') anyNeed += n;
      else { specific += n; if ((save.materials[k] || 0) < n) parts.push(k + '还差 ' + (n - (save.materials[k] || 0))); }
    }
    if (anyNeed > 0) {
      var availAny = Math.max(0, total - specific);
      if (availAny < anyNeed) parts.push('任意材料还差 ' + (anyNeed - availAny));
    }
    return parts.join('，') || '资源不足';
  }
  function spendCost(cost) {
    if (!cost) return;
    save.gold = Math.max(0, save.gold - (cost.gold || 0));
    var mats = cost.materials || {}, anyNeed = 0;
    for (var k in mats) {
      var n = mats[k] || 0; if (n <= 0) continue;
      if (k === '任意材料') anyNeed += n;
      else { save.materials[k] = Math.max(0, (save.materials[k] || 0) - n); if (!save.materials[k]) delete save.materials[k]; }
    }
    if (anyNeed > 0) {
      var order = [];
      if (save.materials['任意材料']) order.push('任意材料');
      Object.keys(save.materials).forEach(function (kk) { if (kk !== '任意材料' && order.indexOf(kk) < 0) order.push(kk); });
      for (var i = 0; i < order.length && anyNeed > 0; i++) {
        var key = order[i], take = Math.min(anyNeed, save.materials[key] || 0);
        if (take > 0) { save.materials[key] -= take; anyNeed -= take; if (!save.materials[key]) delete save.materials[key]; }
      }
    }
  }
  function unlockChar(id) {
    var r = getRosterEntry(id); if (!r) return;
    if (r.unlocked) { save.selectedChar = id; saveNow(); renderHome(); return; }
    var cost = r.cost || { gold: 0, materials: {} };
    if (!canAfford(cost)) { toast('解锁失败：' + missingText(cost), 'err'); SFX('hit'); return; }
    spendCost(cost);
    if (save.unlocked.indexOf(id) < 0) save.unlocked.push(id);
    save.selectedChar = id;
    saveNow();
    toast('🎉 已解锁「' + r.name + '」！', 'gold');
    SFX('win');
    renderHome();
  }

  /* ============================================================
   * 主页渲染
   * ============================================================ */
  function addLog(text, cls) {
    save.consoleLog.push({ t: text, c: cls || '' });
    if (save.consoleLog.length > 60) save.consoleLog = save.consoleLog.slice(-60);
  }
  function renderConsole() {
    var el = $('consoleLog'); if (!el) return;
    el.innerHTML = save.consoleLog.map(function (l) { return '<div class="cline ' + (l.c || '') + '">' + esc(l.t) + '</div>'; }).join('');
    el.scrollTop = el.scrollHeight;
  }
  function renderChips() {
    $('chipGold').textContent = save.gold;
    $('chipMats').textContent = FC.totalMaterials(save);
    $('chipSlash').textContent = save.slashCount;
  }
  function renderHero() {
    var sel = ensureSelection(); var c = sel.char; var st = statsFor(sel.archetype);
    $('heroName').textContent = sel.name;
    $('heroTitle').textContent = c.title + (sel.custom ? ' · 模板：' + c.name : '');
    $('heroRole').textContent = c.role;
    $('heroDesc').textContent = c.desc;
    $('statHp').textContent = st.hp;
    $('statAtk').textContent = st.atk;
    $('statSpd').textContent = st.spd;
    $('statAs').textContent = st.as.toFixed(2) + '/s';
    $('heroSkillName').textContent = c.skillName;
    $('heroSkillDesc').textContent = c.skillDesc;
    $('heroSkillCd').textContent = 'CD ' + st.skillCd.toFixed(1) + 's';
  }
  function renderRoster() {
    var sel = ensureSelection();
    var roster = getRoster();
    var html = roster.map(function (r) {
      var c = r.char;
      var locked = !r.unlocked;
      var costStr = locked ? FC.costText(r.cost) : '';
      return '<div class="char-card ' + (r.id === sel.id ? 'selected ' : '') + (locked ? 'locked' : '') + '" data-id="' + esc(r.id) + '" role="button" tabindex="0">' +
        '<div class="char-portrait"><canvas class="char-canvas" data-char="' + esc(r.archetype) + '"></canvas>' + (locked ? '<div class="char-lock-mask">🔒</div>' : '') + '</div>' +
        '<div class="char-body">' +
          '<div class="char-name">' + esc(r.name) + '</div>' +
          '<div class="char-sub"><span class="char-role-tag">' + esc(c.role) + '</span>' + (r.builtin ? (r.unlocked ? '<span class="char-free-tag">已解锁</span>' : '') : '<span class="char-custom-tag">自定义</span>') + '</div>' +
          '<div class="char-mini-stats">生命 ' + c.hp + ' · 攻击 ' + c.atk + ' · 速度 ' + c.speed + '</div>' +
          (locked ? '<div class="char-action"><div class="char-cost">解锁：' + esc(costStr) + '</div><button class="btn btn-small btn-gold char-unlock-btn" data-unlock="' + esc(r.id) + '" type="button">' + (r.id === 'snowman' ? '100 金币解锁' : '解锁角色') + '</button></div>' : '') +
        '</div></div>';
    }).join('');
    var root = $('roster');
    root.innerHTML = html;
    root.querySelectorAll('.char-canvas').forEach(function (cv) { try { R.drawPortrait(cv, cv.getAttribute('data-char')); } catch (e) {} });
  }
  function renderModeCards() {
    document.querySelectorAll('.mode-card').forEach(function (el) { el.classList.toggle('active', el.getAttribute('data-mode') === save.pveMode); });
    var p = Core.PVE_PRESETS[save.pveMode] || Core.PVE_PRESETS.big;
    $('startModeLabel').textContent = p.label;
  }
  function renderEquip() {
    var eq = equippedItem();
    var line = $('equipLine'), statsEl = $('equipStats');
    if (eq) {
      var rar = Core.RARITIES[eq.rarity] || Core.RARITIES.common;
      line.innerHTML = '<div class="equip-ico">' + slotIcon(eq.slot) + '</div><div class="equip-main"><div class="equip-name">' + esc(eq.name) +
        '<small style="color:' + rar.color + '">' + rar.name + ' · ' + esc(eq.slot) + '</small></div><div class="equip-desc">当前生效：' + esc(statPills(eq.stats).join(' · ')) + '</div></div>';
      statsEl.innerHTML = statPills(eq.stats).map(function (s) { return '<span class="equip-stat-pill up">' + esc(s) + '</span>'; }).join('') +
        '<span class="equip-stat-pill">背包共 ' + save.equipment.length + ' 件装备</span>';
    } else {
      line.innerHTML = '<div class="equip-ico">🎒</div><div class="equip-main"><div class="equip-empty">尚未装备 · 击败「大局」BOSS 必掉 1 件随机品质装备</div></div>';
      statsEl.innerHTML = '<span class="equip-stat-pill">背包共 ' + save.equipment.length + ' 件装备</span>';
    }
    var muteBtn = $('btnMute');
    if (muteBtn) muteBtn.textContent = save.muted ? '🔇 静音' : '🔊 音效';
  }
  function renderHome() {
    if (!save.consoleLog || !save.consoleLog.length) save.consoleLog = defaultSave().consoleLog;
    renderChips(); renderHero(); renderRoster(); renderModeCards(); renderEquip(); renderConsole();
  }

  /* ============================================================
   * 对话框指令
   * ============================================================ */
  function execConsole(raw) {
    raw = String(raw == null ? '' : raw).trim();
    if (!raw) return;
    addLog('› ' + raw, 'cmd');
    var res;
    try { res = FC.execute(raw, save); } catch (e) { res = { ok: false, message: '指令执行出错：' + e.message }; }
    addLog(res.message, res.ok ? 'ok' : 'err');
    if (res.ok) SFX(res.changed ? 'coin' : 'click');
    if (res.changed) { saveNow(); renderHome(); } else { renderConsole(); }
  }

  /* ============================================================
   * 主页背景雪花 / 角色预览动画
   * ============================================================ */
  var snow = { canvas: null, ctx: null, flakes: [], w: 0, h: 0, dpr: 1 };
  function resizeSnow() {
    var cv = snow.canvas; if (!cv) return;
    snow.w = window.innerWidth; snow.h = window.innerHeight;
    snow.dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(snow.w * snow.dpr); cv.height = Math.round(snow.h * snow.dpr);
    snow.flakes = [];
    var n = Math.round(clamp(snow.w * snow.h / 26000, 28, 70));
    for (var i = 0; i < n; i++) {
      snow.flakes.push({ x: Math.random() * snow.w, y: Math.random() * snow.h, r: 1 + Math.random() * 2.6, s: 14 + Math.random() * 34, d: (Math.random() - 0.5) * 22, p: Math.random() * 6.28, a: 0.18 + Math.random() * 0.35 });
    }
  }
  function drawSnow(dt, t) {
    var ctx = snow.ctx; if (!ctx) return;
    ctx.setTransform(snow.dpr, 0, 0, snow.dpr, 0, 0);
    ctx.clearRect(0, 0, snow.w, snow.h);
    for (var i = 0; i < snow.flakes.length; i++) {
      var f = snow.flakes[i];
      f.y += f.s * dt; f.x += (f.d + Math.sin(t * 0.7 + f.p) * 12) * dt;
      if (f.y > snow.h + 8) { f.y = -8; f.x = Math.random() * snow.w; }
      if (f.x < -10) f.x = snow.w + 8; if (f.x > snow.w + 10) f.x = -8;
      ctx.globalAlpha = f.a;
      ctx.fillStyle = '#d9f4ff';
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  var homeAnim = { raf: 0, last: 0, t: 0 };
  function stopHomeAnim() { if (homeAnim.raf) cancelAnimationFrame(homeAnim.raf); homeAnim.raf = 0; }
  function startHomeAnim() {
    stopHomeAnim();
    function loop(ts) {
      if (battle) return;
      var dt = homeAnim.last ? Math.min(0.05, (ts - homeAnim.last) / 1000) : 0.016; homeAnim.last = ts; homeAnim.t += dt;
      drawSnow(dt, homeAnim.t);
      var cv = $('heroCanvas');
      if (cv) { var sel = ensureSelection(); try { R.drawHeroPreview(cv, sel.archetype, homeAnim.t); } catch (e) {} }
      homeAnim.raf = requestAnimationFrame(loop);
    }
    homeAnim.last = 0;
    homeAnim.raf = requestAnimationFrame(loop);
  }

  /* ============================================================
   * 战斗通用
   * ============================================================ */
  var battle = null;
  var keyState = {};
  var joy = { active: false, id: null, x: 0, y: 0 };

  function resolveWsUrl() {
    var host = location.hostname;
    if ((host === 'localhost' || host === '127.0.0.1') && location.protocol !== 'file:') return 'ws://' + host + ':8787/ws';
    return CFG.WS_URL || '';
  }
  function resolveHealthUrl() {
    var host = location.hostname;
    if ((host === 'localhost' || host === '127.0.0.1') && location.protocol !== 'file:') return 'http://' + host + ':8787/health';
    return CFG.HEALTH_URL || '';
  }

  var battleToastTimer = null;
  function battleToast(text, cls, ms) {
    var el = $('battleToast'); if (!el) return;
    el.textContent = text;
    el.className = 'battle-toast show' + (cls ? ' ' + cls : '');
    clearTimeout(battleToastTimer);
    battleToastTimer = setTimeout(function () { el.classList.remove('show'); }, ms || 1500);
  }

  function resetBattleUI(b) {
    $('bossBar').classList.add('hidden');
    $('pvpRespawn').classList.add('hidden');
    $('teamStrip').innerHTML = '';
    $('battleToast').classList.remove('show');
    $('battleToast').textContent = '';
    $('stickKnob').style.transform = 'translate(0px,0px)';
    $('joystick').classList.remove('active');
    joy.active = false; joy.x = 0; joy.y = 0; keyState = {};
    $('btnExitBattle').textContent = b.mode === 'pvp' ? '🏳 认输退出' : '← 退出并结算';
    var c = Core.CHARACTERS[b.myCharId] || Core.CHARACTERS.archer;
    $('skillBtnName').textContent = c.skillName;
    $('battleRoleTag').textContent = c.name;
    $('teamStrip').innerHTML = '';
    b._teamHtml = '';
  }

  function openBattleScreen(b) {
    battle = b;
    stopHomeAnim();
    $('app').classList.add('hidden');
    $('battleScreen').classList.remove('hidden');
    b.renderer = new R.ArenaRenderer($('gameCanvas'));
    b.input = { mx: 0, my: 0, skillQueued: false };
    b.keys = {};
    b.dom = {
      title: $('battleTitle'), sub: $('battleSub'), score: $('battleScore'), bossBar: $('bossBar'), bossFill: $('bossFill'), bossText: $('bossHpText'),
      team: $('teamStrip'), skillBtn: $('btnSkill'), skillName: $('skillBtnName'), skillCd: $('skillCdText'), respawn: $('pvpRespawn'), exit: $('btnExitBattle')
    };
    if (b.type === 'single') {
      b.dom.title.textContent = '单机 PVE · ' + (b.config.label || '自定义');
      b.latest = b.sim.snapshot(false);
    } else {
      b.dom.title.textContent = b.mode === 'pvp' ? '联机 PVP · 1v1 随机匹配' : ('联机 PVE · ' + ((b.config && (b.config.label || '自定义')) || '自定义'));
    }
    resetBattleUI(b);
    b.lastTs = 0; b.acc = 0;
    b.raf = requestAnimationFrame(battleFrame);
  }

  function stopBattle(b) {
    if (!b) return;
    b.finished = true;
    if (b.raf) cancelAnimationFrame(b.raf); b.raf = 0;
    if (b.renderer) { try { b.renderer.destroy(); } catch (e) {} b.renderer = null; }
  }

  function finishBattleToHome() {
    var b = battle;
    if (b) {
      var sess = b.session;
      stopBattle(b);
      if (sess) { sess.closed = true; if (sess.timer) { clearInterval(sess.timer); sess.timer = null; } try { sess.client.close(); } catch (e) {} if (netSession === sess) netSession = null; }
    }
    battle = null;
    keyState = {}; joy.active = false;
    $('battleScreen').classList.add('hidden');
    $('app').classList.remove('hidden');
    renderHome();
    startHomeAnim();
    checkServerStatus();
  }

  function readMove() {
    var kx = 0, ky = 0;
    if (keyState['a'] || keyState['arrowleft']) kx -= 1;
    if (keyState['d'] || keyState['arrowright']) kx += 1;
    if (keyState['w'] || keyState['arrowup']) ky -= 1;
    if (keyState['s'] || keyState['arrowdown']) ky += 1;
    var mx, my;
    if (joy.active) { mx = joy.x; my = joy.y; }
    else { mx = kx; my = ky; }
    var len = Math.hypot(mx, my);
    if (len > 1) { mx /= len; my /= len; }
    return { mx: mx, my: my };
  }
  function queueSkill() {
    if (!battle || battle.paused || battle.finished || battle.settled) return;
    if (modalOpen()) return;
    battle.input.skillQueued = true;
  }

  function handleBattleEvents(b, evs) {
    if (!evs || !evs.length) return;
    b.renderer.pushEvents(evs);
    for (var i = 0; i < evs.length; i++) {
      var ev = evs[i];
      if (ev.type === 'wave') { if (ev.wave > 1) { battleToast('第 ' + ev.wave + ' 波来袭', '', 1200); SFX('wave'); } }
      else if (ev.type === 'waveClear') { if (ev.nextIn) battleToast('第 ' + ev.wave + ' 波清空', '', 900); }
      else if (ev.type === 'bossSpawn') { battleToast('👑 BOSS 登场 · 冰霜巨像', 'boss', 2400); SFX('boss'); }
      else if (ev.type === 'drop') { battleToast('✨ 掉落装备：' + (ev.equip && ev.equip.name || '装备') + (b.type === 'net' ? '（结算时 20% 保留）' : ''), 'gold', 2300); SFX('coin'); }
      else if (ev.type === 'pvpKill') {
        if (ev.killer === b.myId) { battleToast('你击败了对手！', 'gold', 1300); SFX('coin'); }
        else { battleToast('你被击败了，即将复活…', 'warn', 1500); SFX('hit'); }
      }
      else if (ev.type === 'hit') SFX('hit');
      else if (ev.type === 'shoot') SFX('shoot');
      else if (ev.type === 'skill') SFX('skill');
      else if (ev.type === 'gold') SFX('coin');
      else if (ev.type === 'playerDown') { if (ev.id !== b.myId) battleToast('队友 ' + ev.name + ' 阵亡', 'warn', 1900); }
      else if (ev.type === 'respawn') { battleToast('已复活！', '', 900); }
      else if (ev.type === 'teammateLeft') { battleToast('队友已离开，战斗继续', 'warn', 1900); }
    }
  }

  /* ---------------- 单机 PVE ---------------- */
  function startSinglePve() {
    var sel = ensureSelection();
    if (!sel.unlocked) { toast('请先解锁该角色', 'err'); return; }
    var modeId = save.pveMode === 'small' ? 'small' : 'big';
    var cfg = Object.assign({}, Core.PVE_PRESETS[modeId]);
    var sim = new Core.FrostSim({
      mode: 'pve', seed: Core.makeSeed(), config: cfg,
      players: [{ id: 'local', name: save.name, charId: sel.archetype, bonuses: currentBonuses() }]
    });
    var b = {
      type: 'single', mode: 'pve', sim: sim, config: cfg, myId: 'local', myCharId: sel.archetype,
      settled: false, finished: false, paused: false, exiting: false, pendingSettleAt: 0
    };
    SFX('click');
    openBattleScreen(b);
    battleToast('单机 PVE · ' + cfg.label + ' · 死亡或退出都会结算', '', 1900);
  }

  function settleSingle(b, reason) {
    if (b.settled) return;
    b.settled = true; b.paused = true; b.finished = true;
    var reward = b.sim.settlePve('local', 1);
    var newItems = applyRewardToSave(reward, reason);
    SFX(reason === 'victory' ? 'win' : 'lose');
    showSettlementModal({ reason: reason, reward: reward, config: b.config, online: false, newItems: newItems, simWave: b.sim.wave, simWaves: b.config.waves });
  }

  function applyRewardToSave(reward, reason) {
    save.gold = Math.max(0, (save.gold || 0) + (reward.gold || 0));
    var newItems = [];
    (reward.equips || []).forEach(function (eq) {
      var item = {
        uid: genUid(), tplId: eq.tplId, name: eq.name, slot: eq.slot, rarity: eq.rarity,
        stats: Object.assign({}, eq.stats)
      };
      save.equipment.push(item); newItems.push(item);
      if (!save.equipped || Core.equipScore(item) > Core.equipScore(equippedItem())) save.equipped = item.uid;
    });
    // 材料系统未开放：materials 恒为空数组
    save.stats.runs = (save.stats.runs || 0) + 1;
    save.stats.kills = (save.stats.kills || 0) + (reward.minionKills || 0);
    if (reason === 'victory') save.stats.pveWins = (save.stats.pveWins || 0) + 1;
    saveNow();
    return newItems;
  }

  /* ---------------- 联机会话 ---------------- */
  var netSession = null;

  function createSession(mode, config) {
    var sess = {
      mode: mode, config: config, client: null, phase: 'idle', closed: false,
      id: null, roomId: null, you: null, players: [], matchConfig: null, timer: null, countdownTimer: null,
      matchStart: 0, queuePos: 0, online: null, queueLen: 0
    };
    sess.client = new Net.Client(
      function (m) { handleNetMessage(sess, m); },
      function (status, info) { handleNetStatus(sess, status, info); }
    );
    return sess;
  }

  function stopMatchTimer(sess) {
    if (sess.timer) { clearInterval(sess.timer); sess.timer = null; }
    if (sess.countdownTimer) { clearInterval(sess.countdownTimer); sess.countdownTimer = null; }
  }
  function updateMatchTimer(sess) {
    var el = $('mwTimer'); if (el) el.textContent = Math.max(0, Math.floor((Date.now() - (sess.matchStart || Date.now())) / 1000));
    var p = $('mwPos'); if (p && sess.queuePos) p.textContent = sess.queuePos;
    var on = $('mwOnline'); if (on && sess.online !== null) on.textContent = sess.online;
    var q = $('mwQueue'); if (q && sess.queueLen !== null) q.textContent = sess.queueLen;
    if (sess.phase === 'matched' && sess.countdownEnd) {
      var cd = Math.max(1, Math.ceil((sess.countdownEnd - Date.now()) / 1000));
      var ce = $('countdownBig'); if (ce) ce.textContent = cd;
    }
  }

  function resolveWsUrlOrToast() {
    var url = resolveWsUrl();
    if (!url || url.indexOf('REPLACE_TUNNEL_HOST') >= 0) { toast('联机节点尚未配置，请先部署免费服务器', 'err'); return null; }
    return url;
  }

  function startMatching(sess) {
    var url = resolveWsUrlOrToast(); if (!url) return;
    sess.closed = false; sess.phase = 'connecting'; sess.id = null; sess.queuePos = 0; sess.online = null; sess.queueLen = 0;
    sess.matchStart = Date.now();
    showMatchWait(sess, '正在连接联机节点…');
    stopMatchTimer(sess);
    sess.timer = setInterval(function () { updateMatchTimer(sess); }, 250);
    sess.client.connect(url).then(function () {
      if (sess.closed) return;
      var sel = ensureSelection(), eq = equippedItem();
      sess.client.send({ t: 'hello', name: save.name, char: sel.archetype, equip: eq ? { tplId: eq.tplId } : null });
    }).catch(function (err) {
      if (sess.closed) return;
      sess.phase = 'error'; stopMatchTimer(sess);
      showMatchError(sess, (err && err.message) || '连接服务器失败');
    });
  }

  function showMatchWait(sess, statusText) {
    var modeName = sess.mode === 'pvp' ? '⚔ 随机匹配 PVP · 1v1' : '🌐 联机 PVE · 自定义双人讨伐';
    openModal(
      '<div class="modal-head"><div><h3>' + modeName + '</h3><p>随机匹配 · 先到先配 · 无需房间号</p></div><button class="modal-close" id="mwCloseBtn" type="button">✕</button></div>' +
      '<div class="match-wait">' +
        '<div class="spinner" id="mwSpinner"></div>' +
        '<div class="mw-title" id="mwStatus">' + esc(statusText || '正在连接联机节点…') + '</div>' +
        '<div class="mw-sub">已等待 <b id="mwTimer">0</b> 秒 · 队列位置 <b id="mwPos">-</b></div>' +
        '<div class="match-stats">' +
          '<div class="ms-item">在线<b id="mwOnline">-</b></div>' +
          '<div class="ms-item">排队<b id="mwQueue">-</b></div>' +
        '</div>' +
        '<div class="conn-error hidden" id="mwError"></div>' +
        '<div class="modal-actions"><button class="btn btn-ghost" id="mwCancelBtn" type="button">取消匹配</button></div>' +
      '</div>',
      { backdrop: false, onEscape: function () { cancelMatch(sess); } }
    );
    $('mwCloseBtn').addEventListener('click', function () { cancelMatch(sess); });
    $('mwCancelBtn').addEventListener('click', function () { cancelMatch(sess); });
  }

  function showMatchError(sess, msg) {
    var sp = $('mwSpinner'); if (sp) sp.style.display = 'none';
    var st = $('mwStatus'); if (st) st.textContent = '连接失败';
    var err = $('mwError');
    if (err) { err.classList.remove('hidden'); err.innerHTML = esc(msg || '无法连接联机服务器') + '<br>请检查网络后重试；单机 PVE 不受影响。'; }
    var actions = document.querySelector('#modalCard .modal-actions');
    if (actions) {
      actions.innerHTML = '<button class="btn btn-ghost" id="mwCancelBtn" type="button">返回主页</button><button class="btn btn-primary" id="mwRetryBtn" type="button">重试连接</button>';
      $('mwCancelBtn').addEventListener('click', function () { cancelMatch(sess); });
      $('mwRetryBtn').addEventListener('click', function () { try { sess.client.close(); } catch (e) {} sess.phase = 'connecting'; startMatching(sess); });
    }
    var closeBtn = $('mwCloseBtn'); if (closeBtn) closeBtn.onclick = function () { cancelMatch(sess); };
  }

  function cancelMatch(sess) {
    if (!sess) return;
    sess.closed = true; stopMatchTimer(sess);
    try { sess.client.close(); } catch (e) {}
    if (netSession === sess) netSession = null;
    closeModal();
    renderHome();
  }

  function handleNetStatus(sess, status, info) {
    if (sess.closed) return;
    if (status === 'closed' || status === 'error') {
      var msg = (info && info.message) || '与服务器的连接已断开';
      if (sess.phase === 'connecting' || sess.phase === 'queued' || sess.phase === 'matched' || sess.phase === 'error') {
        sess.phase = 'error'; stopMatchTimer(sess);
        if (modalOpen() && $('mwStatus')) showMatchError(sess, msg);
      } else if (sess.phase === 'battle') {
        handleBattleDisconnect(sess, msg);
      }
    }
  }

  function handleNetMessage(sess, m) {
    if (sess.closed || !m) return;
    switch (m.t) {
      case 'welcome':
        sess.id = m.id; sess.phase = 'queued'; sess.online = m.online;
        sess.client.send({ t: 'queue', mode: sess.mode, config: sess.mode === 'pve' ? sess.config : undefined });
        var st = $('mwStatus'); if (st) st.textContent = '正在寻找对手…';
        break;
      case 'queued':
        sess.queuePos = m.pos || 1; sess.queueLen = m.queue || 1;
        var p = $('mwPos'); if (p) p.textContent = sess.queuePos;
        var q = $('mwQueue'); if (q && sess.mode === m.mode) q.textContent = sess.queueLen;
        break;
      case 'presence':
        sess.online = m.online;
        sess.queueLen = m.queues ? m.queues[sess.mode] : sess.queueLen;
        var on = $('mwOnline'); if (on) on.textContent = sess.online;
        var qq = $('mwQueue'); if (qq) qq.textContent = sess.queueLen;
        updateServerStatusUI(true, m.online);
        break;
      case 'matched':
        sess.phase = 'matched'; sess.roomId = m.roomId; sess.you = m.you; sess.players = m.players || [];
        sess.matchConfig = m.config || null;
        stopMatchTimer(sess);
        if (m.countdown) sess.countdownEnd = Date.now() + m.countdown;
        showMatchFound(sess, m);
        if (m.countdown) sess.countdownTimer = setInterval(function () { updateMatchTimer(sess); }, 120);
        break;
      case 'start':
        sess.phase = 'battle';
        stopMatchTimer(sess);
        closeModal();
        startOnlineBattle(sess);
        break;
      case 'state':
        if (battle && battle.session === sess) onNetState(battle, m);
        break;
      case 'settled':
        if (battle && battle.session === sess) onNetSettled(battle, m);
        break;
      case 'end':
        if (battle && battle.session === sess) onNetEnd(battle, m);
        break;
      case 'teammateLeft':
        if (battle && battle.session === sess) {
          battleToast('队友 ' + (m.name || '') + ' 已离开，战斗继续', 'warn', 2000);
          if (battle.renderer) battle.renderer._floater && battle.renderer._floater(450, 120, '队友已离开', '#ffd0d6', 18, -20);
        }
        break;
      case 'matchCancelled':
        if (sess.closed) return;
        sess.closed = true; stopMatchTimer(sess);
        try { sess.client.close(); } catch (e) {}
        if (netSession === sess) netSession = null;
        if (battle && battle.session === sess) { handleBattleDisconnect(sess, m.reason || '对局已取消'); break; }
        closeModal();
        toast(m.reason || '匹配已取消', 'err');
        renderHome();
        break;
      case 'cancelled': break;
      case 'error':
        toast(m.msg || '服务器返回错误', 'err');
        break;
      default: break;
    }
  }

  function showMatchFound(sess, m) {
    var isPvp = m.mode === 'pvp';
    var me = (m.players || []).find(function (p) { return p.id === m.you; }) || (m.players || [])[0] || {};
    var other = (m.players || []).find(function (p) { return p.id !== m.you; }) || (m.players || [])[1] || {};
    var cfg = m.config || sess.config || {};
    var cfgSum = '';
    if (!isPvp) {
      var bosses = cfg.bossEvery ? Math.floor(cfg.waves / 5) : 0;
      cfgSum = '<div class="cfg-summary"><b>' + esc(cfg.label || '自定义') + '</b>：' + cfg.waves + ' 波 × ' + cfg.perWave + ' 小兵 = <b>' + (cfg.waves * cfg.perWave) + ' 小兵</b>' +
        (bosses ? ' + <b>' + bosses + ' 个 BOSS</b>' : ' · 无 BOSS') + ' · 难度 ×' + ((cfg.hpMul || 1)) + ' · <b>联机奖励 ×0.2</b></div>';
    }
    var html =
      '<div class="modal-head"><div><h3>' + (isPvp ? '⚔ 匹配成功 · 1v1 对决' : '🤝 匹配成功 · 双人讨伐') + '</h3><p>' + (isPvp ? '先拿 3 杀获胜 · 倒计时后自动开战' : '与队友并肩作战 · 倒计时后自动开战') + '</p></div></div>' +
      '<div class="vs-box">' +
        '<div class="vs-side you"><canvas class="vs-canvas" data-char="' + esc(me.charId || 'archer') + '"></canvas><b>你 · ' + esc(me.name || save.name) + '</b><span>' + esc((Core.CHARACTERS[me.charId] || {}).name || '') + '</span></div>' +
        '<div class="vs-mid">' + (isPvp ? 'VS' : '＋') + '</div>' +
        '<div class="vs-side ' + (isPvp ? 'opp' : '') + '"><canvas class="vs-canvas" data-char="' + esc(other.charId || 'archer') + '"></canvas><b>' + (isPvp ? '对手 · ' : '队友 · ') + esc(other.name || '玩家') + '</b><span>' + esc((Core.CHARACTERS[other.charId] || {}).name || '') + '</span></div>' +
      '</div>' + cfgSum +
      '<div class="countdown-big" id="countdownBig">3</div>' +
      '<p class="tiny-note" style="text-align:center">准备阶段 · 倒计时结束后直接进入战斗</p>' +
      '<div class="modal-actions"><button class="btn btn-ghost" id="mwCancelBtn" type="button">取消并退出</button></div>';
    openModal(html, { backdrop: false, onEscape: function () { cancelMatch(sess); } });
    $('mwCancelBtn').addEventListener('click', function () { cancelMatch(sess); });
    document.querySelectorAll('.vs-canvas').forEach(function (cv) { try { R.drawPortrait(cv, cv.getAttribute('data-char')); } catch (e) {} });
  }

  /* ---------------- 联机战斗 ---------------- */
  function emptyView(mode) {
    return { mode: mode, status: 'running', wave: 1, waves: 5, phase: 'waves', waveDelay: 0, minionKills: 0, bossKills: 0, totalMinions: 10, bossEvery: 0,
      pvp: { target: 3, timeLeft: 110, kills: {} }, players: [], enemies: [], projectiles: [], hazards: [] };
  }
  function cloneState(s) {
    return {
      mode: s.mode, status: s.status, wave: s.wave, waves: s.waves, phase: s.phase, waveDelay: s.waveDelay,
      minionKills: s.minionKills, bossKills: s.bossKills, totalMinions: s.totalMinions, bossEvery: s.bossEvery,
      pvp: { target: s.pvp.target, timeLeft: s.pvp.timeLeft, kills: Object.assign({}, s.pvp.kills) },
      players: (s.players || []).map(function (p) { return Object.assign({}, p); }),
      enemies: (s.enemies || []).map(function (e) { return Object.assign({}, e); }),
      projectiles: (s.projectiles || []).map(function (p) { return Object.assign({}, p); }),
      hazards: (s.hazards || []).map(function (h) { return Object.assign({}, h); })
    };
  }
  function lerpEntities(viewList, targetList, k) {
    var map = {}; viewList.forEach(function (o) { map[o.id] = o; });
    var out = [];
    for (var i = 0; i < targetList.length; i++) {
      var t = targetList[i], v = map[t.id];
      if (!v) { out.push(Object.assign({}, t)); continue; }
      var dx = t.x - v.x, dy = t.y - v.y;
      if (Math.hypot(dx, dy) > 150) { v.x = t.x; v.y = t.y; }
      else { v.x += dx * k; v.y += dy * k; }
      v.hp = t.hp; v.maxHp = t.maxHp; v.alive = t.alive; v.left = t.left; v.facing = t.facing; v.r = t.r;
      v.team = t.team; v.name = t.name; v.charId = t.charId; v.kind = t.kind; v.variant = t.variant;
      v.atkTimer = t.atkTimer; v.skillTimer = t.skillTimer; v.skillCd = t.skillCd; v.stunTimer = t.stunTimer;
      v.slowTimer = t.slowTimer; v.dashTimer = t.dashTimer; v.respawnTimer = t.respawnTimer; v.hitFlash = t.hitFlash;
      v.kills = t.kills; v.deaths = t.deaths; v.spawnT = t.spawnT; v.slamWindup = t.slamWindup;
      out.push(v);
    }
    return out;
  }
  function lerpView(view, target, k, age) {
    ['status', 'wave', 'waves', 'phase', 'waveDelay', 'minionKills', 'bossKills', 'totalMinions', 'bossEvery'].forEach(function (f) { if (target[f] !== undefined) view[f] = target[f]; });
    view.pvp = { target: target.pvp.target, timeLeft: target.pvp.timeLeft, kills: Object.assign({}, target.pvp.kills) };
    view.players = lerpEntities(view.players, target.players || [], k);
    view.enemies = lerpEntities(view.enemies, target.enemies || [], k);
    var ex = Math.min(0.09, age);
    view.projectiles = (target.projectiles || []).map(function (p) {
      return { id: p.id, kind: p.kind, x: p.x + p.vx * ex, y: p.y + p.vy * ex, vx: p.vx, vy: p.vy, r: p.r };
    });
    view.hazards = (target.hazards || []).map(function (h) { return Object.assign({}, h); });
  }

  function startOnlineBattle(sess) {
    var myInfo = (sess.players || []).find(function (p) { return p.id === sess.you; }) || {};
    var b = {
      type: 'net', session: sess, mode: sess.mode, config: sess.matchConfig || sess.config,
      myId: sess.you, myCharId: myInfo.charId || 'archer', roomId: sess.roomId,
      playersInfo: sess.players || [],
      view: emptyView(sess.mode), target: null, viewReady: false, lastStateRecv: 0,
      settled: false, finished: false, paused: false, exiting: false,
      lastSendAt: 0, lastMx: 9, lastMy: 9
    };
    openBattleScreen(b);
    if (sess.mode === 'pvp') battleToast('先拿 3 杀获胜！', '', 1600);
    else battleToast('联机 PVE 奖励 ×0.2 · 双人讨伐开始', 'warn', 2000);
  }

  function onNetState(b, m) {
    b.target = m.s; b.lastStateRecv = performance.now();
    if (!b.viewReady) { b.view = cloneState(m.s); b.viewReady = true; }
    var evs = m.ev || [];
    if (evs.length) handleBattleEvents(b, evs);
  }

  function onNetSettled(b, m) {
    if (b.settled) return;
    b.settled = true; b.finished = true; b.paused = true;
    var reward = m.reward || { gold: 0, equips: [], materials: [], minionKills: 0, bossKills: 0 };
    var newItems = applyRewardToSave(reward, m.reason === 'victory' ? 'victory' : 'defeat');
    // 修正：非通关不增加 pveWins（applyRewardToSave 只在 reason==='victory' 时 +1；这里传入已处理）
    SFX(m.reason === 'victory' ? 'win' : 'lose');
    showSettlementModal({ reason: m.reason, reward: reward, config: b.config, online: true, newItems: newItems, summary: m.summary });
  }

  function onNetEnd(b, m) {
    if (b.finished) return;
    b.finished = true; b.paused = true;
    if (m.win) { save.stats.pvpWins = (save.stats.pvpWins || 0) + 1; saveNow(); }
    SFX(m.win ? 'win' : 'lose');
    showPvpResultModal(b, m);
  }

  function handleBattleDisconnect(sess, msg) {
    var b = battle; if (!b || b.session !== sess) return;
    if (b.finished || b.settled) return;
    b.finished = true; b.paused = true;
    SFX('lose');
    var html =
      '<div class="modal-head"><div><h3>📡 连接已断开</h3><p>' + esc(msg || '与联机服务器的连接中断') + '</p></div></div>' +
      '<div class="conn-error">联机对局由服务器权威结算，断线后本局无法结算奖励。你可以返回主页重新匹配，或玩单机 PVE。</div>' +
      '<div class="modal-actions"><button class="btn btn-primary btn-xl" id="discOkBtn" type="button">返回主页</button></div>';
    openModal(html, { backdrop: false, onEscape: function () {} });
    $('discOkBtn').addEventListener('click', function () { closeModal(); finishBattleToHome(); });
  }

  /* ---------------- 战斗帧循环 ---------------- */
  function battleFrame(ts) {
    if (!battle) return;
    var b = battle;
    var dt = b.lastTs ? Math.min(0.05, (ts - b.lastTs) / 1000) : 0.016;
    b.lastTs = ts;

    if (!b.paused && !b.finished && !modalOpen()) {
      if (b.type === 'single') singleStep(b, dt);
      else netStep(b, dt);
    } else {
      b.acc = 0;
    }

    if (b.type === 'single') {
      b.latest = b.sim.snapshot(false);
      if (b.sim.status === 'ended' && !b.settled) {
        if (!b.pendingSettleAt) b.pendingSettleAt = performance.now() + 650;
        if (performance.now() >= b.pendingSettleAt) settleSingle(b, b.sim.endReason || 'defeat');
      }
    } else {
      var st = b.target || b.view;
      var hudState = st;
      updateBattleHud(b, hudState);
      // 网络视图插值
      if (b.target) {
        var k = 1 - Math.exp(-13 * dt);
        var age = (performance.now() - b.lastStateRecv) / 1000;
        lerpView(b.view, b.target, k, age);
      }
      b.renderer.draw(b.view, dt, { myId: b.myId, mode: b.mode });
      autoPauseCheck(b);
      b.raf = requestAnimationFrame(battleFrame);
      return;
    }
    // 单机
    updateBattleHud(b, b.latest);
    b.renderer.draw(b.latest, dt, { myId: b.myId, mode: b.mode });
    b.raf = requestAnimationFrame(battleFrame);
  }

  function singleStep(b, dt) {
    b.acc = (b.acc || 0) + dt;
    var mv = readMove();
    var useSkill = !!b.input.skillQueued;
    var steps = 0;
    var STEP = 1 / 60;
    while (b.acc >= STEP && steps < 4) {
      b.sim.setInput('local', { mx: mv.mx, my: mv.my, skill: useSkill && steps === 0 });
      if (useSkill) b.input.skillQueued = false;
      b.sim.update(STEP);
      b.acc -= STEP; steps++;
      if (b.sim.status !== 'running') break;
    }
    if (steps >= 4) b.acc = 0;
    var evs = b.sim.drainEvents();
    if (evs.length) handleBattleEvents(b, evs);
  }

  function netStep(b, dt) {
    var mv = readMove();
    var skill = !!b.input.skillQueued;
    b.input.skillQueued = false;
    var now = performance.now();
    var changed = Math.abs(mv.mx - b.lastMx) > 0.02 || Math.abs(mv.my - b.lastMy) > 0.02;
    if (now - b.lastSendAt > 45 || changed || skill) {
      b.lastSendAt = now; b.lastMx = mv.mx; b.lastMy = mv.my;
      b.session.client.send({ t: 'input', mx: +mv.mx.toFixed(3), my: +mv.my.toFixed(3), skill: skill });
    }
  }

  function autoPauseCheck(b) {
    if (b.type === 'single' && document.hidden && !b.paused && !b.finished) {
      b.autoPaused = true;
      b.paused = true;
    } else if (b.type === 'single' && !document.hidden && b.autoPaused) {
      b.autoPaused = false;
      b.paused = false;
      b.lastTs = 0;
    }
  }

  function updateBattleHud(b, st) {
    if (!st || !b.dom) return;
    var me = (st.players || []).find(function (p) { return p.id === b.myId; });
    var isPvp = st.mode === 'pvp';
    // 副标题
    var sub = '';
    if (isPvp) {
      sub = '先拿 ' + (st.pvp ? st.pvp.target : 3) + ' 杀获胜 · 剩余 ' + Math.ceil(st.pvp ? st.pvp.timeLeft : 0) + ' 秒';
    } else {
      var waves = st.waves || (b.config ? b.config.waves : 5);
      var total = st.totalMinions || 0;
      if (st.phase === 'boss') sub = '👑 BOSS 战 · 第 ' + st.wave + '/' + waves + ' 波';
      else sub = '第 ' + Math.min(st.wave || 1, waves) + '/' + waves + ' 波 · 小兵 ' + (st.minionKills || 0) + '/' + total + (st.waveDelay > 0 ? ' · 下一波准备中' : '');
    }
    if (b.dom.sub.textContent !== sub) b.dom.sub.textContent = sub;

    // 分数
    var scoreText = '';
    if (isPvp) {
      var meKills = me ? (me.kills || 0) : 0;
      var opp = (st.players || []).find(function (p) { return p.id !== b.myId; });
      scoreText = '你 ' + meKills + ' : ' + (opp ? (opp.kills || 0) : 0) + ' 对手';
    } else if (b.type === 'net') {
      scoreText = '金币 +' + Math.floor((st.minionKills || 0) * 0.2) + '（×0.2）';
    } else {
      scoreText = '金币 +' + (st.minionKills || 0);
    }
    if (b.dom.score.textContent !== scoreText) b.dom.score.textContent = scoreText;

    // BOSS 血条
    var boss = (st.enemies || []).find(function (e) { return e.kind === 'boss' && e.alive; });
    if (boss) {
      b.dom.bossBar.classList.remove('hidden');
      b.dom.bossFill.style.width = clamp(boss.hp / boss.maxHp * 100, 0, 100).toFixed(1) + '%';
      b.dom.bossText.textContent = boss.hp + ' / ' + boss.maxHp;
    } else if (!b.dom.bossBar.classList.contains('hidden')) {
      b.dom.bossBar.classList.add('hidden');
    }

    // 队伍条
    var teamHtml = (st.players || []).map(function (p) {
      var cls = p.id === b.myId ? 'me' : (isPvp ? 'opp' : '');
      if (!p.alive) cls += ' dead';
      var nm = p.id === b.myId ? '你' : p.name;
      return '<span class="team-pill ' + cls + '">' + esc(nm) + ' ' + p.hp + '/' + p.maxHp + '</span>';
    }).join('');
    if (teamHtml !== b._teamHtml) { b._teamHtml = teamHtml; b.dom.team.innerHTML = teamHtml; }

    // 技能冷却
    var c = Core.CHARACTERS[me ? me.charId : b.myCharId] || Core.CHARACTERS.archer;
    if (b.dom.skillName.textContent !== c.skillName) b.dom.skillName.textContent = c.skillName;
    var cdRatio = 0, cdText = '就绪';
    if (me && me.alive) {
      var scd = me.skillCd || c.skillCd || 1;
      cdRatio = clamp((me.skillTimer || 0) / scd, 0, 1);
      cdText = (me.skillTimer || 0) > 0.05 ? Math.ceil(me.skillTimer) + 's' : '就绪';
    } else { cdText = '—'; }
    b.dom.skillBtn.style.setProperty('--cd', cdRatio.toFixed(3));
    b.dom.skillBtn.classList.toggle('cooling', cdRatio > 0.02);
    b.dom.skillBtn.classList.toggle('ready', cdRatio <= 0.02 && !!(me && me.alive));
    if (b.dom.skillCd.textContent !== cdText) b.dom.skillCd.textContent = cdText;

    // PVP 复活提示
    if (isPvp && me && !me.alive && me.respawnTimer > 0) {
      b.dom.respawn.classList.remove('hidden');
      b.dom.respawn.textContent = '你已倒下 · ' + me.respawnTimer.toFixed(1) + ' 秒后复活';
    } else {
      b.dom.respawn.classList.add('hidden');
    }
  }

  /* ---------------- 退出 / 结算 ---------------- */
  function onExitBattle() {
    var b = battle; if (!b || b.finished || b.settled || b.exiting) return;
    if (modalOpen()) return;
    if (b.type === 'single') {
      var rewardNow = b.sim.settlePve('local', 1);
      b.paused = true; b.acc = 0;
      showConfirmModal({
        title: '退出并结算？',
        desc: '当前已击杀 ' + b.sim.minionKills + ' 只小兵，可结算金币 +' + rewardNow.gold + (rewardNow.equips.length ? '，BOSS 装备 ' + rewardNow.equips.length + ' 件' : '') + '。退出后本局结束。',
        okText: '退出并结算', cancelText: '继续战斗',
        onOk: function () { closeModal(); settleSingle(b, 'exit'); },
        onCancel: function () { closeModal(); b.paused = false; b.lastTs = 0; }
      });
    } else if (b.mode === 'pve') {
      b.paused = true; b.acc = 0;
      showConfirmModal({
        title: '退出并结算？',
        desc: '联机 PVE 奖励 ×0.2：金币按当前击杀的 20% 结算，BOSS 装备按 20% 概率保留。退出后队友可以继续战斗。',
        okText: '退出并结算', cancelText: '继续战斗',
        onOk: function () {
          closeModal(); b.paused = false; b.lastTs = 0; b.exiting = true;
          b.session.client.send({ t: 'leave' });
          battleToast('正在结算奖励…', '', 2200);
          setTimeout(function () { if (battle === b && !b.settled && !b.finished && modalOpen() === false) { b.exiting = false; } }, 6000);
        },
        onCancel: function () { closeModal(); b.paused = false; b.lastTs = 0; }
      });
    } else {
      b.paused = true; b.acc = 0;
      showConfirmModal({
        title: '认输并退出？',
        desc: 'PVP 随机匹配中退出将直接判负，对手获胜。',
        okText: '认输退出', cancelText: '继续战斗',
        onOk: function () {
          closeModal(); b.paused = false; b.lastTs = 0; b.exiting = true;
          b.session.client.send({ t: 'leave' });
          battleToast('已认输，正在返回结算…', 'warn', 2000);
        },
        onCancel: function () { closeModal(); b.paused = false; b.lastTs = 0; }
      });
    }
    SFX('click');
  }

  function showConfirmModal(o) {
    var html =
      '<div class="modal-head"><div><h3>' + esc(o.title) + '</h3></div></div>' +
      '<p style="font-size:13px;color:var(--muted);line-height:1.65;margin:0 0 6px">' + esc(o.desc || '') + '</p>' +
      '<div class="modal-actions">' +
        '<button class="btn btn-ghost" id="confirmCancelBtn" type="button">' + esc(o.cancelText || '取消') + '</button>' +
        '<button class="btn btn-primary" id="confirmOkBtn" type="button">' + esc(o.okText || '确定') + '</button>' +
      '</div>';
    openModal(html, {
      backdrop: true,
      onBackdrop: function () { closeModal(); if (o.onCancel) o.onCancel(); },
      onEscape: function () { closeModal(); if (o.onCancel) o.onCancel(); }
    });
    $('confirmCancelBtn').addEventListener('click', function () { closeModal(); if (o.onCancel) o.onCancel(); });
    $('confirmOkBtn').addEventListener('click', function () { if (o.onOk) o.onOk(); });
  }

  function showSettlementModal(o) {
    var cfg = o.config || {};
    var reward = o.reward || {};
    var online = !!o.online;
    var reason = o.reason || 'end';
    var meta = {
      victory: { icon: '🏆', cls: 'win', title: online ? '联机讨伐通关！' : '通关成功！', sub: 'BOSS 已倒下，奖励已入账' },
      defeat: { icon: '💀', cls: 'lose', title: online ? '全队倒下了' : '惜败', sub: '倒下了也可以带走已获得的奖励' },
      dead: { icon: '💀', cls: 'lose', title: '你已阵亡', sub: '队友仍在战斗，你的奖励已单独结算' },
      exit: { icon: '🚪', cls: '', title: '已退出并结算', sub: '已按当前进度结算本局奖励' },
      end: { icon: '🏁', cls: '', title: '对局已结算', sub: '本局奖励已入账' }
    }[reason] || { icon: '🏁', cls: '', title: '结算完成', sub: '' };
    if (reason === 'defeat' && o.simWave) meta.sub = '倒在了第 ' + o.simWave + '/' + (o.simWaves || '?') + ' 波，已获得的奖励照常结算';
    var titlePrefix = online ? '联机 PVE' : '单机 PVE';
    var subLine = titlePrefix + ' · ' + (cfg.label || '自定义') + ' · 击杀小兵 ' + (reward.minionKills != null ? reward.minionKills : 0) + (reward.totalMinions ? '/' + reward.totalMinions : '') + ' · BOSS ' + (reward.bossKills || 0);
    var equips = reward.equips || [];
    var equipHtml;
    if (equips.length) {
      equipHtml = equips.map(function (eq) {
        var rar = Core.RARITIES[eq.rarity] || Core.RARITIES.common;
        return '<div class="reward-item"><span class="reward-val" style="color:' + rar.color + '">' + esc(eq.name) + '<span class="reward-equip-tag">' + rar.name + ' · ' + esc(eq.slot) + '</span></span><span style="font-size:11.5px;color:var(--muted)">' + esc(statPills(eq.stats).join(' · ')) + '</span></div>';
      }).join('');
    } else {
      var noEquipText = reward.bossKills > 0 ? (online ? '未通过 20% 保留判定' : '无') : '未击败 BOSS，无装备掉落';
      equipHtml = '<span class="reward-val dim">' + noEquipText + '</span>';
    }
    var math = '';
    if (online) {
      var base = reward.baseGold != null ? reward.baseGold : (reward.minionKills || 0);
      math = '<div class="settle-math">联机 PVE 奖励 ×0.2：小兵 ' + base + ' 只 × 0.2 → 金币 <b>' + (reward.gold || 0) + '</b>（向下取整）；BOSS 装备每件按 20% 概率保留' +
        (reward.dropsLost > 0 ? '，本次有 ' + reward.dropsLost + ' 件未保留' : '') + '。</div>';
    } else {
      math = '<div class="settle-math">单机 PVE 奖励全额结算（×1）：1 小兵 = 1 金币；击杀、阵亡或主动退出都会保留已获得的奖励。</div>';
    }
    var auto = (o.newItems && o.newItems.length) ? '<p class="settle-note">新装备已放入背包，若评分更高已自动装备（可在主页「背包与装备」切换）。</p>' : '';
    var html =
      '<div class="settle-hero">' +
        '<div class="settle-badge ' + meta.cls + '">' + meta.icon + '</div>' +
        '<h3 class="settle-title">' + esc(meta.title) + '</h3>' +
        '<p class="settle-sub">' + esc(meta.sub) + '</p>' +
        '<p class="settle-sub">' + esc(subLine) + '</p>' +
      '</div>' +
      '<div class="settle-rewards">' +
        '<div class="reward-row"><div class="reward-ico">🪙</div><div class="reward-main"><div class="reward-label">金币（1 小兵 = 1 金币）</div><div class="reward-val gold">+' + (reward.gold || 0) + ' 金币</div></div></div>' +
        '<div class="reward-row"><div class="reward-ico">⚔️</div><div class="reward-main"><div class="reward-label">BOSS 装备</div>' + equipHtml + '</div></div>' +
        '<div class="reward-row"><div class="reward-ico">🧊</div><div class="reward-main"><div class="reward-label">BOSS 材料</div><span class="reward-val dim">+0（材料系统未开放，掉落池为空）</span></div></div>' +
      '</div>' + math + auto +
      '<div class="modal-actions"><button class="btn btn-primary btn-xl" id="settleOkBtn" type="button">收下奖励并返回主页</button></div>';
    openModal(html, { backdrop: false, onEscape: function () {} });
    $('settleOkBtn').addEventListener('click', function () { closeModal(); SFX('click'); finishBattleToHome(); });
  }

  function showPvpResultModal(b, m) {
    var players = m.players || [];
    var me = players.find(function (p) { return p.id === m.you; }) || { id: m.you, kills: 0, deaths: 0, damageDealt: 0 };
    var opp = players.find(function (p) { return p.id !== m.you; }) || { kills: 0, deaths: 0, damageDealt: 0 };
    var win = !!m.win;
    var title, sub;
    if (win) {
      if (m.reason === 'opponent_left') { title = '对手离开 · 你获胜！'; sub = '对手主动退出或掉线，本局判你获胜'; }
      else if (m.reason === 'timeout') { title = '时间到 · 你获胜！'; sub = '时间结束，按击杀数与剩余血量判定'; }
      else { title = '胜利！'; sub = '先拿 3 杀获胜'; }
    } else {
      if (m.reason === 'opponent_left') { title = '已认输退出'; sub = '你主动退出或掉线，本局判对手获胜'; }
      else if (m.reason === 'timeout') { title = '时间到 · 惜败'; sub = '时间结束，按击杀数与剩余血量判定'; }
      else { title = '惜败'; sub = '先拿 3 杀获胜 · 再接再厉'; }
    }
    var html =
      '<div class="settle-hero">' +
        '<div class="settle-badge ' + (win ? 'win' : 'lose') + '">' + (win ? '🏆' : '⚔️') + '</div>' +
        '<h3 class="settle-title">' + esc(title) + '</h3>' +
        '<p class="settle-sub">' + esc(sub) + '</p>' +
        '<p class="settle-sub">联机 PVP · 1v1 · ' + esc((b.config && b.config.label) || '') + '</p>' +
      '</div>' +
      '<div class="settle-rewards">' +
        '<div class="reward-row"><div class="reward-ico">🎯</div><div class="reward-main"><div class="reward-label">比分（你 : 对手）</div><div class="reward-val">' + (me.kills || 0) + ' : ' + (opp.kills || 0) + '</div></div></div>' +
        '<div class="reward-row"><div class="reward-ico">⚔️</div><div class="reward-main"><div class="reward-label">你的战绩</div><div class="reward-val" style="font-size:13.5px">击杀 ' + (me.kills || 0) + ' · 阵亡 ' + (me.deaths || 0) + ' · 伤害 ' + (me.damageDealt || 0) + '</div></div></div>' +
        '<div class="reward-row"><div class="reward-ico">⏱️</div><div class="reward-main"><div class="reward-label">对局时长</div><div class="reward-val" style="font-size:13.5px">' + (m.duration || 0) + ' 秒</div></div></div>' +
      '</div>' +
      '<div class="settle-math">PVP 随机匹配不结算金币与装备；胜利场次已记入个人战绩（累计 PVP 胜场：' + (save.stats.pvpWins || 0) + '）。</div>' +
      '<div class="modal-actions"><button class="btn btn-primary btn-xl" id="pvpOkBtn" type="button">返回主页</button></div>';
    openModal(html, { backdrop: false, onEscape: function () {} });
    $('pvpOkBtn').addEventListener('click', function () { closeModal(); SFX('click'); finishBattleToHome(); });
  }

  /* ============================================================
   * 背包弹窗
   * ============================================================ */
  function openInventory() {
    var eq = equippedItem();
    var items = save.equipment.slice().sort(function (a, b) { return Core.equipScore(b) - Core.equipScore(a); });
    var html = '<div class="modal-head"><div><h3>🎒 背包与装备</h3><p>装备加成会带入单机与联机对局（服务器按装备模板重新计算）</p></div><button class="modal-close" data-modal-close type="button">✕</button></div>';
    html += '<div class="inv-meta">' +
      '<div class="ms-item">金币<b>' + save.gold + '</b></div>' +
      '<div class="ms-item">材料总数<b>' + FC.totalMaterials(save) + '</b></div>' +
      '<div class="ms-item">\\数<b>' + save.slashCount + '</b></div>' +
      '<div class="ms-item">装备<b>' + save.equipment.length + ' 件</b></div>' +
      '<div class="ms-item">胜场<b>' + (save.stats.pveWins || 0) + ' PVE / ' + (save.stats.pvpWins || 0) + ' PVP</b></div>' +
      '</div>';
    html += '<div class="inv-section-title">⚔️ 装备（击败大局 BOSS 掉落）</div>';
    if (!items.length) {
      html += '<div class="inv-empty">还没有装备。<br>去「大局」击败第 5 波后的 BOSS，必掉 1 件随机品质装备。<br>联机 PVE 结算时装备按 20% 概率保留。</div>';
    } else {
      html += '<div class="inv-list">' + items.map(function (it) {
        var rar = Core.RARITIES[it.rarity] || Core.RARITIES.common;
        var isEq = !!(eq && eq.uid === it.uid);
        return '<div class="inv-item ' + (isEq ? 'equipped' : '') + '">' +
          '<div class="inv-ico">' + slotIcon(it.slot) + '</div>' +
          '<div class="inv-main"><div class="inv-name">' + esc(it.name) + '<span class="inv-tag" style="color:' + rar.color + '">' + rar.name + ' · ' + esc(it.slot) + '</span>' + (isEq ? '<span class="inv-tag" style="color:#4be3a8">已装备</span>' : '') + '</div>' +
          '<div class="inv-stats">' + esc(statPills(it.stats).join(' · ')) + '</div></div>' +
          '<button class="btn btn-small ' + (isEq ? 'btn-ghost' : 'btn-primary') + '" data-equip="' + esc(it.uid) + '" type="button" ' + (isEq ? 'disabled' : '') + '>' + (isEq ? '已装备' : '装备') + '</button>' +
          '</div>';
      }).join('') + '</div>';
    }
    var matKeys = Object.keys(save.materials).filter(function (k) { return save.materials[k] > 0; });
    html += '<div class="inv-section-title">🧊 材料</div>';
    if (!matKeys.length) html += '<div class="mat-none">暂无材料。可在对话框输入 <code>\\2 任意材料10</code> 增加材料（材料系统尚未开放掉落）。</div>';
    else html += '<div class="mat-list">' + matKeys.map(function (k) { return '<span class="mat-pill">' + esc(k) + ' <b>×' + save.materials[k] + '</b></span>'; }).join('') + '</div>';
    if (save.customChars.length) {
      html += '<div class="inv-section-title">✨ 自定义角色</div><div class="mat-list">' + save.customChars.map(function (c) {
        var unlocked = save.unlocked.indexOf(c.id) >= 0;
        return '<span class="mat-pill">' + esc(c.name) + ' <b>· ' + esc((Core.CHARACTERS[c.archetype] || {}).name || c.archetype) + (unlocked ? ' · 已解锁' : ' · 未解锁') + '</b></span>';
      }).join('') + '</div>';
    }
    html += '<div class="modal-actions"><button class="btn btn-ghost" data-modal-close type="button">关闭</button></div>';
    openModal(html, { dismissible: true });
    $('modalCard').querySelectorAll('[data-equip]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var uid = btn.getAttribute('data-equip');
        if (save.equipment.some(function (e) { return e.uid === uid; })) {
          save.equipped = uid; saveNow(); SFX('click'); openInventory(); renderHome();
        }
      });
    });
  }

  /* ============================================================
   * 匹配弹窗（表单）
   * ============================================================ */
  function openMatchModal(mode) {
    if (battle) return;
    if (mode !== 'pvp' && mode !== 'pve') return;
    var sel = ensureSelection();
    var isPvp = mode === 'pvp';
    var matchCfg = { waves: 5, perWave: 4, bossEvery: 5, hpMul: 1, dmgMul: 1 };
    var diffKey = 'normal';
    var diffMap = { easy: [0.8, 0.8], normal: [1, 1], hard: [1.3, 1.3] };

    function cfgSummaryHtml() {
      var c = Core.sanitizePveConfig(Object.assign({ id: 'custom' }, matchCfg));
      var bosses = c.bossEvery ? Math.floor(c.waves / 5) : 0;
      return '<b>' + c.waves + ' 波 × ' + c.perWave + ' 小兵 = ' + (c.waves * c.perWave) + ' 小兵</b>' +
        (bosses ? ' + <b>' + bosses + ' 个 BOSS</b>（每 5 波 1 个）' : ' · 无 BOSS') +
        ' · 小兵强度 ×' + c.hpMul + ' · <b>联机结算奖励 ×0.2</b>';
    }

    var html =
      '<div class="modal-head"><div><h3>' + (isPvp ? '⚔ 匹配 PVP · 1v1 随机匹配' : '🌐 联机 PVE · 自定义双人讨伐') + '</h3>' +
      '<p>' + (isPvp ? '随机匹配一名对手，先拿 3 杀获胜（限时 110 秒）' : '与随机匹配的队友并肩作战，房主（先排队者）的自定义配置生效') + '</p></div><button class="modal-close" data-modal-close type="button">✕</button></div>' +
      '<div class="match-info"><div class="mi-char"><canvas id="matchCharCanvas"></canvas></div><div><b>' + esc(sel.name) + ' · ' + esc(sel.char.name) + '</b><span>' + esc(sel.char.role) + ' · ' + esc(sel.char.skillName) + ' · 装备加成已带入</span></div></div>' +
      '<div class="field"><label>玩家昵称（最多 12 字）</label><input id="matchNameInput" type="text" maxlength="12" value="' + esc(save.name) + '" placeholder="输入昵称"></div>';
    if (isPvp) {
      html += '<div class="cfg-summary"><b>1v1 对决</b>：自动攻击最近对手、手动释放技能 · 装备与角色属性生效 · 断线/退出判负 · 先 3 杀获胜。</div>';
    } else {
      html += '<div class="cfg-summary" id="cfgSummary">' + cfgSummaryHtml() + '</div>' +
        '<div class="seg" id="presetSeg" style="margin-bottom:10px">' +
          '<button type="button" data-preset="small">小局预设（10 小兵）</button>' +
          '<button type="button" data-preset="big" class="active">大局预设（20 小兵 + BOSS）</button>' +
        '</div>' +
        '<div class="cfg-grid">' +
          '<div class="field"><label>波数（1–10）</label><div class="range-row"><input id="cfgWaves" type="range" min="1" max="10" step="1" value="5"><b id="cfgWavesVal">5</b></div></div>' +
          '<div class="field"><label>每波小兵（1–8）</label><div class="range-row"><input id="cfgPerWave" type="range" min="1" max="8" step="1" value="4"><b id="cfgPerWaveVal">4</b></div></div>' +
        '</div>' +
        '<label class="check-row"><input id="cfgBoss" type="checkbox" checked> 每 5 波出现 1 个 BOSS（BOSS 掉装备，结算时 20% 概率保留）</label>' +
        '<div class="field" style="margin-top:6px"><label>难度（小兵生命 / 伤害倍率）</label><div class="seg" id="diffSeg">' +
          '<button type="button" data-diff="easy">轻松 ×0.8</button><button type="button" data-diff="normal" class="active">标准 ×1.0</button><button type="button" data-diff="hard">困难 ×1.3</button>' +
        '</div></div>';
    }
    html += '<div class="modal-actions"><button class="btn btn-ghost" data-modal-close type="button">返回</button><button class="btn ' + (isPvp ? 'btn-fire' : 'btn-ice') + '" id="modalStartMatch" type="button">' + (isPvp ? '⚔ 开始随机匹配' : '🌐 开始随机匹配') + '</button></div>';

    openModal(html, { dismissible: true });
    try { R.drawPortrait($('matchCharCanvas'), sel.archetype); } catch (e) {}

    if (!isPvp) {
      var wavesEl = $('cfgWaves'), perEl = $('cfgPerWave'), bossEl = $('cfgBoss');
      function syncCfgUI() {
        matchCfg.waves = parseInt(wavesEl.value, 10) || 5;
        matchCfg.perWave = parseInt(perEl.value, 10) || 4;
        matchCfg.bossEvery = bossEl.checked ? 5 : 0;
        var dm = diffMap[diffKey]; matchCfg.hpMul = dm[0]; matchCfg.dmgMul = dm[1];
        $('cfgWavesVal').textContent = matchCfg.waves;
        $('cfgPerWaveVal').textContent = matchCfg.perWave;
        $('cfgSummary').innerHTML = cfgSummaryHtml();
      }
      wavesEl.addEventListener('input', function () { syncCfgUI(); });
      perEl.addEventListener('input', function () { syncCfgUI(); });
      bossEl.addEventListener('change', function () { syncCfgUI(); });
      $('presetSeg').addEventListener('click', function (e) {
        var btn = e.target.closest('[data-preset]'); if (!btn) return;
        var p = btn.getAttribute('data-preset');
        $('presetSeg').querySelectorAll('button').forEach(function (x) { x.classList.toggle('active', x === btn); });
        if (p === 'small') { wavesEl.value = 5; perEl.value = 2; bossEl.checked = false; }
        else { wavesEl.value = 5; perEl.value = 4; bossEl.checked = true; }
        syncCfgUI(); SFX('click');
      });
      // 拖动滑杆即视为自定义，取消预设高亮
      [wavesEl, perEl].forEach(function (el) { el.addEventListener('input', function () { $('presetSeg').querySelectorAll('button').forEach(function (x) { x.classList.remove('active'); }); }); });
      bossEl.addEventListener('change', function () { $('presetSeg').querySelectorAll('button').forEach(function (x) { x.classList.remove('active'); }); });
      $('diffSeg').addEventListener('click', function (e) {
        var btn = e.target.closest('[data-diff]'); if (!btn) return;
        diffKey = btn.getAttribute('data-diff');
        $('diffSeg').querySelectorAll('button').forEach(function (x) { x.classList.toggle('active', x === btn); });
        syncCfgUI(); SFX('click');
      });
      syncCfgUI();
    }

    $('modalStartMatch').addEventListener('click', function () {
      var nm = ($('matchNameInput').value || '').trim().replace(/[<>\r\n]/g, '').slice(0, 12);
      if (!nm) nm = '玩家' + Math.floor(1000 + Math.random() * 9000);
      save.name = nm; saveNow();
      var cfg = null;
      if (!isPvp) {
        cfg = { id: 'custom', waves: matchCfg.waves, perWave: matchCfg.perWave, bossEvery: matchCfg.bossEvery, hpMul: matchCfg.hpMul, dmgMul: matchCfg.dmgMul };
      }
      var sess = createSession(mode, cfg);
      netSession = sess;
      SFX('click');
      startMatching(sess);
    });
  }

  /* ============================================================
   * 联机节点状态
   * ============================================================ */
  function updateServerStatusUI(online, n) {
    var el = $('serverStatus'); if (!el) return;
    el.innerHTML = '<i class="dot ' + (online ? 'online' : 'offline') + '"></i>' + (online ? '联机节点在线 · ' + (n != null ? n + ' 人' : '正常') : '联机节点离线（单机可正常玩）');
  }
  var statusChecking = false;
  function checkServerStatus() {
    if (statusChecking) return;
    var url = resolveHealthUrl();
    if (!url || url.indexOf('REPLACE_TUNNEL_HOST') >= 0) { updateServerStatusUI(false, 0); return; }
    statusChecking = true;
    var ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 12000);
    fetch(url, { cache: 'no-store', signal: ctrl ? ctrl.signal : undefined }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (j) {
      clearTimeout(timer); statusChecking = false;
      if (j && j.ok) updateServerStatusUI(true, j.online); else updateServerStatusUI(false, 0);
    }).catch(function () { clearTimeout(timer); statusChecking = false; updateServerStatusUI(false, 0); });
  }

  /* 联机节点域名自愈：从 GitHub Pages 上的 tunnel.json 拉取最新免费隧道域名
   * （隧道重启换域名后，已安装的 APK 与已打开的 Pages 都会自动跟随最新地址） */
  var tunnelRefreshing = false;
  function refreshTunnelConfig(cb) {
    if (tunnelRefreshing) { if (cb) cb(); return; }
    var base = CFG.PAGES_URL || '';
    if (!base || location.hostname === 'localhost' || location.hostname === '127.0.0.1') { if (cb) cb(); return; }
    var url = base.replace(/\/?$/, '/') + 'tunnel.json?t=' + Date.now();
    tunnelRefreshing = true;
    var ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 7000);
    fetch(url, { cache: 'no-store', signal: ctrl ? ctrl.signal : undefined }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (j) {
      clearTimeout(timer); tunnelRefreshing = false;
      if (j && j.host && /^[a-z0-9.-]+$/i.test(j.host)) {
        if (CFG.TUNNEL_HOST !== j.host) {
          CFG.TUNNEL_HOST = j.host;
          CFG.WS_URL = j.ws || ('wss://' + j.host + '/ws');
          CFG.HEALTH_URL = j.health || ('https://' + j.host + '/health');
        }
      }
      if (cb) cb();
    }).catch(function () { clearTimeout(timer); tunnelRefreshing = false; if (cb) cb(); });
  }

  /* ============================================================
   * 事件绑定与初始化
   * ============================================================ */
  function bindJoystick() {
    var el = $('joystick'), knob = $('stickKnob');
    if (!el) return;
    var rect, cx, cy, maxR = 44;
    function move(e) {
      var dx = e.clientX - cx, dy = e.clientY - cy;
      var d = Math.hypot(dx, dy);
      if (d > maxR) { dx = dx / d * maxR; dy = dy / d * maxR; }
      joy.x = dx / maxR; joy.y = dy / maxR;
      knob.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px)';
    }
    el.addEventListener('pointerdown', function (e) {
      if (!battle || battle.paused || battle.finished) return;
      e.preventDefault();
      joy.active = true; joy.id = e.pointerId;
      rect = el.getBoundingClientRect(); cx = rect.left + rect.width / 2; cy = rect.top + rect.height / 2; maxR = rect.width * 0.34;
      el.classList.add('active');
      try { el.setPointerCapture(e.pointerId); } catch (err) {}
      move(e);
    });
    el.addEventListener('pointermove', function (e) { if (!joy.active || e.pointerId !== joy.id) return; e.preventDefault(); move(e); });
    function end(e) {
      if (!joy.active) return;
      if (e && e.pointerId !== undefined && e.pointerId !== joy.id) return;
      joy.active = false; joy.id = null; joy.x = 0; joy.y = 0;
      knob.style.transform = 'translate(0px,0px)';
      el.classList.remove('active');
    }
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('lostpointercapture', end);
  }

  function init() {
    snow.canvas = $('snowBg'); snow.ctx = snow.canvas ? snow.canvas.getContext('2d') : null;
    resizeSnow();
    window.addEventListener('resize', function () { resizeSnow(); });

    // 顶部按钮
    $('btnQuickPve').addEventListener('click', function () {
      SFX('click');
      var el = document.querySelector('.start-card');
      if (el) {
        try { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) { el.scrollIntoView(); }
        el.classList.remove('pulse-card'); void el.offsetWidth; el.classList.add('pulse-card');
      }
      toast('已定位到单机 PVE：选择小局 / 大局后开始');
    });
    $('btnPveMatch').addEventListener('click', function () { SFX('click'); openMatchModal('pve'); });
    $('btnPvpMatch').addEventListener('click', function () { SFX('click'); openMatchModal('pvp'); });
    $('btnStartPve').addEventListener('click', startSinglePve);
    $('btnOpenBag').addEventListener('click', function () { SFX('click'); openInventory(); });
    $('btnMute').addEventListener('click', function () { save.muted = !save.muted; saveNow(); renderEquip(); if (!save.muted) SFX('click'); toast(save.muted ? '已静音' : '音效已开启'); });

    // 模式卡片
    $('modeCards').addEventListener('click', function (e) {
      var card = e.target.closest('.mode-card'); if (!card) return;
      var m = card.getAttribute('data-mode'); if (m !== 'small' && m !== 'big') return;
      save.pveMode = m; saveNow(); SFX('click'); renderModeCards();
    });

    // 角色卡片
    $('roster').addEventListener('click', function (e) {
      var ub = e.target.closest('[data-unlock]');
      if (ub) { e.stopPropagation(); unlockChar(ub.getAttribute('data-unlock')); return; }
      var card = e.target.closest('.char-card'); if (!card) return;
      var id = card.getAttribute('data-id'); var r = getRosterEntry(id); if (!r) return;
      if (r.unlocked) { save.selectedChar = id; saveNow(); SFX('click'); renderHome(); }
      else unlockChar(id);
    });
    $('roster').addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var card = e.target.closest('.char-card'); if (!card) return;
      e.preventDefault(); card.click();
    });

    // 控制台
    $('consoleForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var inp = $('consoleInput'); var v = inp.value;
      inp.value = '';
      execConsole(v);
    });
    document.querySelectorAll('.quick-chips button').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var cmd = btn.getAttribute('data-cmd') || '';
        var inp = $('consoleInput'); if (inp) inp.value = '';
        execConsole(cmd);
      });
    });

    // 退出按钮
    $('btnExitBattle').addEventListener('click', function (e) { e.preventDefault(); onExitBattle(); });
    // 技能按钮
    $('btnSkill').addEventListener('pointerdown', function (e) { e.preventDefault(); queueSkill(); });
    bindJoystick();

    // 键盘
    window.addEventListener('keydown', function (e) {
      if (modalOpen()) {
        if (e.key === 'Escape') { if (modalState.onEscape) modalState.onEscape(); else if (modalState.dismissible !== false && modalState.backdrop !== false) closeModal(); }
        return;
      }
      if (!battle) return;
      var k = (e.key || '').toLowerCase();
      if (k === 'escape') { onExitBattle(); return; }
      if (k === ' ' || k === 'j') { e.preventDefault(); if (!e.repeat) queueSkill(); return; }
      if (k === 'w' || k === 'a' || k === 's' || k === 'd' || k === 'arrowup' || k === 'arrowdown' || k === 'arrowleft' || k === 'arrowright') {
        e.preventDefault(); keyState[k] = true;
      }
    });
    window.addEventListener('keyup', function (e) { var k = (e.key || '').toLowerCase(); keyState[k] = false; });
    window.addEventListener('blur', function () { keyState = {}; });

    document.addEventListener('visibilitychange', function () {
      if (battle && battle.type === 'single') autoPauseCheck(battle);
    });

    renderHome();
    startHomeAnim();
    refreshTunnelConfig(function () { checkServerStatus(); });
    setInterval(function () { refreshTunnelConfig(function () { checkServerStatus(); }); }, 60000);
    setInterval(checkServerStatus, 25000);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();