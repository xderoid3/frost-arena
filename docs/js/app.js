/* ============================================================
 * 雪境乱斗 · Frost Arena — 应用主逻辑
 * 主页 / 角色解锁 / 背包装备 / 新手教程 / 单机 PVE / 联机匹配
 * ============================================================ */
(function () {
  'use strict';
  var Core = window.FrostCore, R = window.FrostRender, Net = window.FrostNet;
  var CFG = window.FROST_CONFIG || {};
  var $ = function (id) { return document.getElementById(id); };
  var SAVE_KEY = 'frost_arena_save_v1';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); };
  var clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
  var CHAR_ORDER = ['archer', 'swordsman', 'vanguard', 'snowman', 'armor', 'lava', 'zombie', 'zombiePro'];
  var BOSS_RUSH_DAILY_LIMIT = 3;
  function todayKey(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function totalMaterials(profile) {
    var t = 0, m = (profile && profile.materials) || {};
    for (var k in m) if (Object.prototype.hasOwnProperty.call(m, k)) t += (Number(m[k]) || 0);
    return t;
  }
  function costText(cost) {
    if (!cost) return '免费';
    var parts = [];
    if (cost.gold > 0) parts.push('金币' + cost.gold);
    var mats = cost.materials || {};
    for (var k in mats) if (mats[k] > 0) parts.push(k + mats[k]);
    return parts.length ? parts.join(' + ') : '免费';
  }
  function allRoster(profile) {
    var list = CHAR_ORDER.map(function (id) {
      var c = Core.CHARACTERS[id];
      return {
        id: id, name: c.name, archetype: id, builtin: true,
        unlocked: (profile.unlocked || []).indexOf(id) >= 0,
        cost: id === 'snowman' ? { gold: 100, materials: {} } : (id === 'armor' ? { gold: 125, materials: { '装甲': 1 } } : (id === 'lava' ? { gold: 150, materials: {} } : (id === 'zombie' ? { gold: 450, materials: { '黑暗半固体': 1 } } : (id === 'zombiePro' ? { gold: 900, materials: { '黑暗半固体': 2 } } : null))))
      };
    });
    (profile.customChars || []).forEach(function (cc) {
      list.push({
        id: cc.id, name: cc.name, archetype: cc.archetype, builtin: false,
        unlocked: (profile.unlocked || []).indexOf(cc.id) >= 0,
        cost: cc.cost || null, custom: true
      });
    });
    return list;
  }

  /* ============================================================
   * 存档
   * ============================================================ */
  function defaultSave() {
    return {
      version: 1, gold: 0, materials: {}, slashCount: 0,
      unlocked: ['archer', 'swordsman', 'vanguard'],
      customChars: [], customCounter: 0,
      equipment: [], equipped: null,
      selectedChar: 'archer', pveMode: 'endless', lineup: ['archer'], lineupBought: 0, rebirths: 0,
      name: '玩家' + Math.floor(1000 + Math.random() * 9000),
      stats: { runs: 0, kills: 0, pveWins: 0, pvpWins: 0 },
      tutorialSeen: false,
      bossRushDaily: { date: '', used: 0 },
      speedMul: 1,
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
    s.stats = Object.assign({ runs: 0, kills: 0, pveWins: 0, pvpWins: 0 }, s.stats || {});
    s.tutorialSeen = !!s.tutorialSeen;
    if (!s.bossRushDaily || typeof s.bossRushDaily !== 'object') s.bossRushDaily = { date: '', used: 0 };
    s.bossRushDaily.date = typeof s.bossRushDaily.date === 'string' ? s.bossRushDaily.date : '';
    s.bossRushDaily.used = clamp(Math.floor(Number(s.bossRushDaily.used) || 0), 0, BOSS_RUSH_DAILY_LIMIT);
    s.speedMul = clampSpeed((s.speedMul != null) ? s.speedMul : (s.speed2x ? 2 : 1));
    delete s.speed2x;
    s.pveMode = (s.pveMode === 'small' || s.pveMode === 'big' || s.pveMode === 'endless' || s.pveMode === 'bossrush') ? s.pveMode : 'endless';
    s.lineupBought = Math.max(0, Math.floor(Number(s.lineupBought) || 0));
    s.rebirths = Math.max(0, Math.floor(Number(s.rebirths) || 0));
    var cap0 = 2 + s.lineupBought;
    var unlockedMap = {};
    s.unlocked.forEach(function (id) { unlockedMap[id] = 1; });
    if (!s.selectedChar || !unlockedMap[s.selectedChar]) s.selectedChar = s.unlocked.indexOf('archer') >= 0 ? 'archer' : (s.unlocked[0] || 'archer');
    if (!Array.isArray(s.lineup)) s.lineup = [s.selectedChar];
    s.lineup = s.lineup.filter(function (id) { return id && unlockedMap[id]; });
    if (s.lineup.indexOf(s.selectedChar) < 0) s.lineup.unshift(s.selectedChar);
    var mi0 = s.lineup.indexOf(s.selectedChar);
    if (mi0 > 0) { s.lineup.splice(mi0, 1); s.lineup.unshift(s.selectedChar); }
    if (s.lineup.length > cap0) s.lineup = s.lineup.slice(0, cap0);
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
    markSaveDirty();
  }
  var save = loadSave();
  function bossRushDailyState() {
    var today = todayKey();
    var d = save.bossRushDaily;
    if (!d || typeof d !== 'object' || d.date !== today) {
      save.bossRushDaily = { date: today, used: 0 };
      saveNow();
    } else {
      save.bossRushDaily.used = clamp(Math.floor(Number(d.used) || 0), 0, BOSS_RUSH_DAILY_LIMIT);
    }
    var used = save.bossRushDaily.used;
    return { date: today, used: used, remaining: BOSS_RUSH_DAILY_LIMIT - used, limit: BOSS_RUSH_DAILY_LIMIT };
  }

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
    return allRoster(save).map(function (r) {
      var c = Core.CHARACTERS[r.archetype] || Core.CHARACTERS.archer;
      return Object.assign({}, r, { char: c });
    });
  }
  function getRosterEntry(id) { return getRoster().find(function (r) { return r.id === id; }) || null; }
  function ensureSelection() {
    normalizeLineup();
    var roster = getRoster();
    var cur = roster.find(function (r) { return r.id === save.selectedChar && r.unlocked; });
    if (!cur) { cur = roster.find(function (r) { return r.unlocked; }) || roster[0]; save.selectedChar = cur.id; }
    return cur;
  }
  // 阵容上限 ∞：初始 2 人，每次扩容 +1 且可无限购买
  function lineupCap() { return 2 + (save.lineupBought || 0); }
  // 扩容价格每次 +100：第 1 次 100、第 2 次 200、第 3 次 300、第 4 次 400 …
  function lineupNextCost() { return ((save.lineupBought || 0) + 1) * 100; }
  // 重生：首次 500 金币，每次 +500；每次金币倍率 +0.5x，无上限
  function rebirthCount() { return Math.max(0, Math.floor(Number(save.rebirths) || 0)); }
  function rebirthNextCost() { return (rebirthCount() + 1) * 500; }
  function rebirthMult() { return 1 + rebirthCount() * 0.5; }
  function rebirthMultLabel(m) { return '×' + (Math.round((m == null ? rebirthMult() : m) * 10) / 10).toFixed(1); }
  function finalGoldFor(baseGold, modeMul) {
    return Math.floor((Number(baseGold) || 0) * (modeMul == null ? 1 : modeMul) * rebirthMult() + 1e-9);
  }
  function applyRebirthToReward(reward) {
    var base = reward.baseGold != null ? reward.baseGold : (reward.minionKills || 0);
    var modeMul = reward.multiplier != null ? reward.multiplier : 1;
    reward.modeGold = Math.floor(base * modeMul + 1e-9);
    reward.rebirthMult = rebirthMult();
    reward.gold = Math.floor(base * modeMul * reward.rebirthMult + 1e-9);
    return reward;
  }
  function doRebirth() {
    var cost = rebirthNextCost();
    if (save.gold < cost) { toast('金币不足：重生需要 ' + cost + ' 金币，还差 ' + (cost - save.gold), 'err'); SFX('hit'); return; }
    var before = rebirthMult();
    save.gold = 0;
    save.rebirths = rebirthCount() + 1;
    saveNow(); SFX('win');
    toast('🔥 重生成功！金币已清零，金币倍率 ' + rebirthMultLabel(before) + ' → ' + rebirthMultLabel() + '（下次需 ' + rebirthNextCost() + ' 金币）', 'gold');
    renderHome();
  }
  function onRebirthClick() {
    var cost = rebirthNextCost();
    if (save.gold < cost) { toast('金币不足：重生需要 ' + cost + ' 金币，还差 ' + (cost - save.gold), 'err'); SFX('hit'); return; }
    var before = rebirthMult(), after = before + 0.5, extra = save.gold - cost;
    showConfirmModal({
      title: '🔥 确认重生？',
      desc: '本次重生需要 ' + cost + ' 金币，重生后当前金币全部清零（现有 ' + save.gold + ' 金币' + (extra > 0 ? '，超出消耗的 ' + extra + ' 金币也会清零' : '') + '）。金币倍率将从 ' + rebirthMultLabel(before) + ' 提升到 ' + rebirthMultLabel(after) + '，无上限；下次重生需 ' + (cost + 500) + ' 金币。',
      okText: '确认重生（金币清零）', cancelText: '再想想',
      onOk: function () { closeModal(); doRebirth(); }
    });
  }
  function renderRebirth() {
    var el;
    el = $('rebirthCount'); if (el) el.textContent = rebirthCount() + ' 次';
    el = $('rebirthMult'); if (el) el.textContent = rebirthMultLabel();
    el = $('rebirthMultLabel'); if (el) el.textContent = '金币倍率 ' + rebirthMultLabel();
    el = $('rebirthCost'); if (el) el.textContent = rebirthNextCost() + ' 金币';
    el = $('btnRebirth'); if (el) el.textContent = '🔥 重生 · 需 ' + rebirthNextCost() + ' 金币（金币清零）';
  }
  function normalizeLineup() {
    var roster = getRoster();
    var unlockedIds = roster.filter(function (r) { return r.unlocked; }).map(function (r) { return r.id; });
    if (!save.selectedChar || unlockedIds.indexOf(save.selectedChar) < 0) save.selectedChar = unlockedIds.indexOf('archer') >= 0 ? 'archer' : (unlockedIds[0] || 'archer');
    var arr = Array.isArray(save.lineup) ? save.lineup : [];
    // 允许同一角色重复上阵，只过滤未解锁 / 空值；第一个位置始终是主战
    arr = arr.filter(function (id) { return id && unlockedIds.indexOf(id) >= 0; });
    if (arr.indexOf(save.selectedChar) < 0) arr.unshift(save.selectedChar);
    var mi = arr.indexOf(save.selectedChar);
    if (mi > 0) { arr.splice(mi, 1); arr.unshift(save.selectedChar); }
    var cap = lineupCap();
    if (arr.length > cap) arr = arr.slice(0, cap);
    save.lineup = arr;
  }
  function lineupMembers() {
    normalizeLineup();
    var roster = getRoster();
    var out = [];
    save.lineup.forEach(function (id) { var r = roster.find(function (x) { return x.id === id && x.unlocked; }); if (r) out.push(r); });
    if (!out.length) out.push(ensureSelection());
    return out;
  }
  // 点击角色卡设为主战：已在阵容中则把该实例提到首位；不在则替换首位主战，其余队友（含重复角色）原样保留
  function addToLineupAsMain(id) {
    normalizeLineup();
    var arr = save.lineup || [];
    var idx = arr.indexOf(id);
    if (idx === 0) { save.selectedChar = id; return; }
    if (idx > 0) { arr.splice(idx, 1); arr.unshift(id); }
    else if (arr.length) { arr[0] = id; }
    else { arr.push(id); }
    if (arr.length > lineupCap()) arr = arr.slice(0, lineupCap());
    save.lineup = arr;
    save.selectedChar = id;
  }
  // 解锁新角色：新角色当主战，原有阵容尽量保留到容量上限
  function unlockAsMain(id) {
    normalizeLineup();
    var arr = [id].concat((save.lineup || []).filter(function (x) { return x !== id; }));
    // 若原来是同名重复主战，只保留其他角色 + 新主战，避免一次解锁把旧主战复制一份
    save.lineup = arr.slice(0, lineupCap());
    save.selectedChar = id;
  }
  function setMainChar(id) {
    var r = getRosterEntry(id); if (!r || !r.unlocked) return;
    addToLineupAsMain(id);
    saveNow(); SFX('click'); renderHome();
  }
  function setMainByIndex(idx) {
    normalizeLineup();
    idx = parseInt(idx, 10);
    if (!(idx > 0) || idx >= save.lineup.length) return;
    var id = save.lineup[idx];
    var r = getRosterEntry(id); if (!r || !r.unlocked) return;
    save.lineup.splice(idx, 1);
    save.lineup.unshift(id);
    save.selectedChar = id;
    saveNow(); SFX('click'); renderHome();
  }
  // 上阵：每次点击 +1 名该角色（同名可重复上阵，直到容量上限）
  function toggleLineup(id) {
    var r = getRosterEntry(id); if (!r || !r.unlocked) return;
    normalizeLineup();
    if (save.lineup.length >= lineupCap()) {
      toast('阵容已满（' + save.lineup.length + '/' + lineupCap() + '），先扩容或下阵其他角色', 'err');
      SFX('hit'); return;
    }
    save.lineup.push(id);
    var cnt = save.lineup.filter(function (x) { return x === id; }).length;
    toast('已上阵「' + r.name + '」' + (cnt > 1 ? ' ×' + cnt : '') + '（' + save.lineup.length + '/' + lineupCap() + '）');
    SFX('click'); saveNow(); renderHome();
  }
  function removeLineupAt(idx) {
    normalizeLineup();
    idx = parseInt(idx, 10);
    if (!(idx > 0) || idx >= save.lineup.length) {
      toast('主战角色不能下阵，先切换其他主战', 'warn'); return;
    }
    var r = getRosterEntry(save.lineup[idx]);
    save.lineup.splice(idx, 1);
    toast('已下阵' + (r ? '「' + r.name + '」' : ''));
    SFX('click'); saveNow(); renderHome();
  }
  function expandLineup() {
    var cost = lineupNextCost();
    if (save.gold < cost) { toast('金币不足：扩容需要 ' + cost + ' 金币，还差 ' + (cost - save.gold), 'err'); SFX('hit'); return; }
    save.gold -= cost;
    save.lineupBought = (save.lineupBought || 0) + 1;
    saveNow(); SFX('win');
    toast('🎉 阵容扩容成功！上限提升至 ' + lineupCap() + ' 人，下次扩容需 ' + lineupNextCost() + ' 金币', 'gold');
    renderHome();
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
      skillCd: c.skillCd * cdm,
      skill2Cd: (c.skill2Cd || 0) * cdm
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
    var mats = cost.materials || {}, anyNeed = 0, specific = 0, total = totalMaterials(save);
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
    var mats = cost.materials || {}, anyNeed = 0, specific = 0, total = totalMaterials(save);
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
    if (r.unlocked) { addToLineupAsMain(id); saveNow(); renderHome(); return; }
    var cost = r.cost || { gold: 0, materials: {} };
    if (!canAfford(cost)) { toast('解锁失败：' + missingText(cost), 'err'); SFX('hit'); return; }
    spendCost(cost);
    if (save.unlocked.indexOf(id) < 0) save.unlocked.push(id);
    unlockAsMain(id);
    saveNow();
    toast('🎉 已解锁「' + r.name + '」！', 'gold');
    SFX('win');
    renderHome();
  }

  /* ============================================================
   * 主页渲染
   * ============================================================ */
  function renderChips() {
    $('chipGold').textContent = save.gold;
    var cm = $('chipMat');
    if (cm) cm.textContent = '装甲 ' + (((save.materials || {})['装甲']) || 0);
    var cd = $('chipDark');
    if (cd) cd.textContent = '黑暗半固体 ' + (((save.materials || {})['黑暗半固体']) || 0);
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
    $('heroSkillTag').textContent = c.skill2Name ? '主动技能 1' : '主动技能';
    $('heroSkillName').textContent = c.skillName;
    $('heroSkillDesc').textContent = c.skillDesc;
    $('heroSkillCd').textContent = 'CD ' + st.skillCd.toFixed(1) + 's';
    var box2 = $('heroSkill2Box');
    if (c.skill2Name) {
      box2.classList.remove('hidden');
      $('heroSkill2Name').textContent = c.skill2Name;
      $('heroSkill2Desc').textContent = c.skill2Desc || '';
      $('heroSkill2Cd').textContent = 'CD ' + (st.skill2Cd || 0).toFixed(1) + 's';
    } else {
      box2.classList.add('hidden');
    }
  }
  function renderLineupPanel() {
    var members = lineupMembers();
    var cap = lineupCap();
    $('lineupCount').textContent = members.length + '/' + cap;
    var chips = members.map(function (r, i) {
      var main = i === 0;
      return '<span class="lineup-chip ' + (main ? 'main' : '') + '" data-chip-main="' + i + '" title="' + (main ? '主战角色' : '点击设为主战') + '">' + (main ? '⭐ ' : '') + esc(r.name) + (main ? ' · 主战' : '') +
        (main ? '' : '<button class="chip-x" data-lineup-remove="' + i + '" type="button" title="下阵">✕</button>') + '</span>';
    }).join('');
    var emptySlots = Math.max(0, cap - members.length);
    for (var i = 0; i < emptySlots; i++) chips += '<span class="lineup-chip" style="opacity:.45;cursor:default">＋ 空位</span>';
    $('lineupChips').innerHTML = chips;
    var btn = $('btnExpandLineup');
    if (!btn) return;
    var cost = lineupNextCost();
    btn.disabled = false;
    btn.textContent = '扩容 +1 · 需 ' + cost + ' 金币（上限 ∞）';
    btn.setAttribute('data-cost', String(cost));
  }
  function renderRoster() {
    var sel = ensureSelection();
    var roster = getRoster();
    var lineup = save.lineup || [];
    var html = roster.map(function (r) {
      var c = r.char;
      var locked = !r.unlocked;
      var costStr = locked ? costText(r.cost) : '';
      var isMain = r.id === sel.id;
      var lineCount = lineup.filter(function (x) { return x === r.id; }).length;
      var inLine = lineCount > 0;
      var actionHtml;
      if (locked) {
        actionHtml = '<div class="char-action"><div class="char-cost">解锁：' + esc(costStr) + '</div><button class="btn btn-small btn-gold char-unlock-btn" data-unlock="' + esc(r.id) + '" type="button">' + (r.id === 'snowman' ? '100 金币解锁' : (r.id === 'armor' ? '125 金币 + 装甲×1 解锁' : (r.id === 'lava' ? '150 金币解锁' : (r.id === 'zombie' ? '450 金币 + 黑暗半固体×1 解锁' : (r.id === 'zombiePro' ? '900 金币 + 黑暗半固体×2 解锁' : '解锁角色'))))) + '</button></div>';
      } else {
        actionHtml = '<div class="char-action"><div class="char-action-row"><span class="char-lineup-tag">' + (isMain ? ('⭐ 主战' + (lineCount > 1 ? ' ×' + lineCount : '')) : (inLine ? '✅ 已上阵 ×' + lineCount : '未上阵')) + '</span>' +
          '<button class="btn btn-small btn-ice char-lineup-btn" data-lineup="' + esc(r.id) + '" type="button" title="再上阵一名（可重复，直到阵容上限）">上阵 +1</button></div></div>';
      }
      return '<div class="char-card ' + (isMain ? 'selected ' : '') + (inLine ? 'in-lineup ' : '') + (locked ? 'locked' : '') + '" data-id="' + esc(r.id) + '" role="button" tabindex="0">' +
        '<div class="char-portrait"><canvas class="char-canvas" data-char="' + esc(r.archetype) + '"></canvas>' + (locked ? '<div class="char-lock-mask">🔒</div>' : '') + '</div>' +
        '<div class="char-body">' +
          '<div class="char-name">' + esc(r.name) + '</div>' +
          '<div class="char-sub"><span class="char-role-tag">' + esc(c.role) + '</span>' + (r.builtin ? (r.unlocked ? '<span class="char-free-tag">已解锁</span>' : '') : '<span class="char-custom-tag">自定义</span>') + (inLine && !isMain ? '<span class="char-free-tag">阵容成员</span>' : '') + '</div>' +
          '<div class="char-mini-stats">生命 ' + c.hp + ' · 攻击 ' + c.atk + ' · 速度 ' + c.speed + '</div>' +
          actionHtml +
        '</div></div>';
    }).join('');
    var root = $('roster');
    root.innerHTML = html;
    root.querySelectorAll('.char-canvas').forEach(function (cv) { try { R.drawPortrait(cv, cv.getAttribute('data-char')); } catch (e) {} });
  }
  function renderModeCards() {
    if (!Core.PVE_PRESETS[save.pveMode]) save.pveMode = 'big';
    var daily = bossRushDailyState();
    var exhausted = daily.remaining <= 0;
    document.querySelectorAll('.mode-card').forEach(function (el) {
      var isBoss = el.getAttribute('data-mode') === 'bossrush';
      el.classList.toggle('active', el.getAttribute('data-mode') === save.pveMode);
      if (isBoss) el.classList.toggle('exhausted', exhausted);
    });
    var badge = $('bossRushDailyBadge');
    if (badge) {
      badge.textContent = exhausted ? '今日次数已用完 · 明日 0 点重置' : ('今日剩余 ' + daily.remaining + '/' + daily.limit + ' 次');
      badge.classList.toggle('empty', exhausted);
    }
    var p = Core.PVE_PRESETS[save.pveMode] || Core.PVE_PRESETS.big;
    var btn = $('btnStartPve'), prefix = $('startBtnPrefix'), label = $('startModeLabel'), suffix = $('startBtnSuffix');
    if (p.bossRush && exhausted) {
      if (prefix) prefix.textContent = '🚫 ';
      if (label) label.textContent = '今日次数已用完';
      if (suffix) suffix.textContent = '（明日 0 点重置）';
      if (btn) { btn.disabled = true; btn.title = 'BOSS挑战每天最多 3 次，明日 0 点重置'; }
    } else {
      if (prefix) prefix.textContent = '❄ 开始单机 PVE · ';
      if (label) label.textContent = p.label;
      if (suffix) suffix.textContent = (p.bossRush ? '（今日剩余 ' + daily.remaining + '/' + daily.limit + ' 次）' : '');
      if (btn) { btn.disabled = false; btn.title = ''; }
    }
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
  /* ============================================================
   * 账号与云存档（跨端登录）
   * 账号密码只在本机参与加密；云端只存密文，换端输入账号 + 密码即可取回
   * ============================================================ */
  var Cloud = window.FrostCloud;
  var ACCT_KEY = 'frost_arena_accounts_v1';
  var ACCT_SAVES_KEY = 'frost_arena_acct_saves_v1';
  var GUEST_KEY = 'frost_arena_guest_v1';
  var ACCT_ITER = 30000;

  function readJSON(key, fallback) {
    try { var raw = localStorage.getItem(key); if (raw) { var d = JSON.parse(raw); if (d && typeof d === 'object') return d; } } catch (e) {}
    return fallback;
  }
  function writeJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); return true; } catch (e) { return false; }
  }
  function ftErr(code, msg) { var e = new Error(msg); e.code = code; return e; }

  var acct = (function () {
    var a = readJSON(ACCT_KEY, null);
    if (!a || typeof a !== 'object') a = { current: null, list: [] };
    if (!Array.isArray(a.list)) a.list = [];
    a.list = a.list.filter(function (x) { return x && x.id && x.name && x.salt; });
    if (a.current && !a.list.some(function (x) { return x.id === a.current; })) a.current = null;
    return a;
  })();
  function saveAcct() { writeJSON(ACCT_KEY, acct); }
  function currentAccount() {
    if (!acct.current) return null;
    return acct.list.filter(function (x) { return x.id === acct.current; })[0] || null;
  }
  function acctSaves() { return readJSON(ACCT_SAVES_KEY, {}); }
  function setAcctSave(id, sv) {
    if (!id || !sv) return;
    var m = acctSaves();
    try { m[id] = JSON.parse(JSON.stringify(sv)); } catch (e) { return; }
    writeJSON(ACCT_SAVES_KEY, m);
  }
  function snapshotForCloud() {
    var out;
    try { out = JSON.parse(JSON.stringify(save)); } catch (e) { out = {}; }
    var a = currentAccount();
    if (a) out.name = String(a.name || out.name || '').slice(0, 12);
    out.cloudSavedAt = Date.now();
    return out;
  }
  function timeAgo(ts) {
    if (!ts) return '尚未同步';
    var d = Math.max(0, Date.now() - ts), m = Math.floor(d / 60000);
    if (m < 1) return '刚刚同步';
    if (m < 60) return m + ' 分钟前同步';
    var h = Math.floor(m / 60);
    if (h < 24) return h + ' 小时前同步';
    return Math.floor(h / 24) + ' 天前同步';
  }

  /* --- 云同步状态 --- */
  var syncState = { timer: 0, busy: false, dirty: false, lastErr: '' };
  var acctNotice = null;
  function setAcctStatus(text, cls) {
    var el = $('acctStatus'); if (!el) return;
    el.className = 'acct-status' + (cls ? ' ' + cls : '');
    var dot = cls === 'ok' ? 'dot-ok' : (cls === 'err' ? 'dot-offline' : (cls === 'busy' ? 'dot-wait' : 'dot-wait'));
    el.innerHTML = '<i class="dot ' + dot + '"></i>' + esc(text);
  }
  function updateAcctMeta() {
    var el = $('acctMeta'); if (!el) return;
    var a = currentAccount();
    if (!a) { el.textContent = ''; return; }
    el.textContent = '账号 ID ' + a.id.slice(0, 8) + '… · ' + timeAgo(a.lastSync);
  }
  function markSaveDirty() {
    if (!acct.current) return;
    syncState.dirty = true;
    scheduleAutoSync();
  }
  function scheduleAutoSync(delay) {
    if (!acct.current) return;
    if (syncState.timer) clearTimeout(syncState.timer);
    // 防抖 4.5 秒 + 最短间隔 20 秒，避免公共免费云存储被高频小改动刷爆（免费额度 1 万次/24h）
    var wait = delay || 4500;
    if (syncState.lastPushAt) wait = Math.max(wait, (syncState.lastPushAt + 20000) - Date.now());
    if (wait < 0) wait = 0;
    syncState.timer = setTimeout(function () { syncState.timer = 0; acctPush(true); }, wait);
  }
  function acctFail(e) {
    var code = (e && e.code) || '';
    var msg = (e && e.message) || '操作失败，请稍后再试';
    if (code === 'BAD_PWD') { setAcctStatus('密码错误', 'err'); toast('密码错误，请重试', 'err'); SFX('hit'); return; }
    if (code === 'NETWORK' || code === 'TIMEOUT' || code === 'SERVER' || code === 'RATE' || code === 'DENIED') {
      msg = '云存档服务不可达 · 检查网络后重试（单机存档不受影响）';
    }
    setAcctStatus(msg, 'err');
    toast(msg, 'err');
    SFX('hit');
  }
  function busyThen(msg, fn) {
    setAcctStatus(msg, 'busy');
    return new Promise(function (res) { setTimeout(res, 40); }).then(fn);
  }

  /* --- 登录 / 注册 / 退出 --- */
  function commitAccountLogin(a, keys, remoteSave) {
    if (acct.current && acct.current !== a.id) setAcctSave(acct.current, save);
    else if (!acct.current) writeJSON(GUEST_KEY, save);
    a.keys = Cloud.keysB64(keys);
    a.lastSync = a.lastSync || 0;
    var exist = acct.list.filter(function (x) { return x.id === a.id; })[0];
    if (!exist) acct.list.push(a);
    else Object.assign(exist, a);
    acct.current = a.id;
    saveAcct();
    acctNotice = null;
    var target = remoteSave || acctSaves()[a.id] || null;
    if (!target) throw ftErr('EMPTY', '云端存档读取失败，请检查网络后重试');
    var merged = Object.assign(defaultSave(), target);
    merged.name = String(a.name).slice(0, 12);
    save = normalizeSave(merged);
    saveNow();
    renderHome();
    renderAccount();
    var src = remoteSave ? '云端存档' : '本机缓存存档';
    setAcctStatus('已登录 · 已加载' + src, 'ok');
    updateAcctMeta();
    toast('👤 已登录「' + a.name + '」，已载入' + src + '，本机与云端自动同步', 'gold');
    SFX('win');
  }
  function acctLogin(nameInput, pwd) {
    if (!Cloud) { toast('账号模块未加载', 'err'); return; }
    var vn = Cloud.validateName(nameInput); if (!vn.ok) { toast(vn.msg, 'err'); SFX('hit'); return; }
    var vp = Cloud.validatePassword(pwd); if (!vp.ok) { toast(vp.msg, 'err'); SFX('hit'); return; }
    var nm = vn.name, id = Cloud.accountId(nm);
    var local = acct.list.filter(function (x) { return x.id === id; })[0] || null;
    SFX('click');
    busyThen('正在校验账号…', function () {
      var doc = null;
      var pre = (local && local.salt)
        ? Cloud.cloud.pull(id).then(function (r) { doc = r.found ? r.doc : null; })
            .catch(function () { doc = null; })
        : Cloud.cloud.pull(id).then(function (r) {
            if (!r.found) throw ftErr('NOT_FOUND', '该账号还没有云存档：先点「注册」创建，或检查账号名');
            doc = r.doc;
          });
      return pre.then(function () {
        var salt = (local && local.salt) || (doc && doc.salt);
        var iter = (local && local.iter) || (doc && doc.iter) || ACCT_ITER;
        if (!salt) throw ftErr('NO_SALT', '该账号云端数据异常，请重新注册');
        var keys = Cloud.deriveKeys(pwd, salt, iter);
        var ver = Cloud.b64(keys.ver);
        var expect = (local && local.ver) || (doc && doc.ver);
        if (expect && expect !== ver) throw ftErr('BAD_PWD', '密码错误');
        var remoteSave = null;
        if (doc) {
          try { remoteSave = Cloud.openData(doc, keys); }
          catch (e) {
            if (e.code === 'BAD_TAG') throw ftErr('BAD_TAG', '云端存档校验失败（可能被其他设备覆盖或数据损坏）');
            throw e;
          }
        }
        return { id: id, name: nm, salt: salt, iter: iter, keys: keys, remoteSave: remoteSave, docTs: (doc && doc.ts) || 0 };
      });
    }).then(function (r) {
      var a = { id: r.id, name: r.name, salt: r.salt, iter: r.iter, ver: Cloud.b64(r.keys.ver), createdAt: Date.now() };
      commitAccountLogin(a, r.keys, r.remoteSave);
      if (!r.docTs) setAcctStatus('已登录 · 云端暂无存档，正在上传本机存档', 'busy');
      acctPush(true);
    }).catch(acctFail);
  }
  function acctRegister(nameInput, pwd) {
    if (!Cloud) { toast('账号模块未加载', 'err'); return; }
    var vn = Cloud.validateName(nameInput); if (!vn.ok) { toast(vn.msg, 'err'); SFX('hit'); return; }
    var vp = Cloud.validatePassword(pwd); if (!vp.ok) { toast(vp.msg, 'err'); SFX('hit'); return; }
    var nm = vn.name, id = Cloud.accountId(nm);
    if (acct.list.some(function (x) { return x.id === id; })) { toast('本机已有该账号，直接登录即可', 'err'); SFX('hit'); return; }
    SFX('click');
    busyThen('正在创建云端存档…', function () {
      return Cloud.cloud.pull(id).then(function (r) {
        if (r.found) throw ftErr('EXISTS', '账号名已被占用（可能在其他设备注册过），换个名字或直接登录');
        var salt = Cloud.b64(Cloud.randBytes(16));
        var keys = Cloud.deriveKeys(pwd, salt, ACCT_ITER);
        var payload = snapshotForCloud();
        payload.name = nm.slice(0, 12);
        var sealed = Cloud.sealData(payload, keys);
        var doc = {
          v: 1, app: 'frost-arena', salt: salt, iter: ACCT_ITER,
          ver: Cloud.b64(keys.ver), iv: sealed.iv, ct: sealed.ct, tag: sealed.tag, ts: Date.now()
        };
        return Cloud.cloud.push(id, doc).then(function () {
          return { id: id, name: nm, salt: salt, keys: keys, payload: payload, ts: doc.ts };
        });
      });
    }).then(function (r) {
      if (acct.current) setAcctSave(acct.current, save);
      else writeJSON(GUEST_KEY, save);
      var a = { id: r.id, name: r.name, salt: r.salt, iter: r.iter, ver: Cloud.b64(r.keys.ver), createdAt: Date.now(), lastSync: Date.now() };
      var exist = acct.list.filter(function (x) { return x.id === a.id; })[0];
      if (exist) Object.assign(exist, a); else acct.list.push(a);
      acct.list.forEach(function (x) { x.keys = x.id === a.id ? Cloud.keysB64(r.keys) : x.keys; });
      acct.current = a.id;
      saveAcct();
      save.name = r.name.slice(0, 12);
      save.cloudSavedAt = r.ts;
      saveNow();
      syncState.dirty = false;
      renderHome();
      renderAccount();
      setAcctStatus('已登录 · 云存档已上传', 'ok');
      updateAcctMeta();
      toast('🎉 账号「' + r.name + '」创建成功！本机存档已加密上传，换设备输入同名账号 + 密码即可继续', 'gold');
      SFX('win');
    }).catch(acctFail);
  }
  function acctLogout() {
    var a = currentAccount();
    if (a) setAcctSave(a.id, save);
    acct.current = null;
    saveAcct();
    syncState.dirty = false;
    var g = readJSON(GUEST_KEY, null);
    save = normalizeSave(Object.assign(defaultSave(), g || {}));
    saveNow();
    renderHome();
    renderAccount();
    setAcctStatus('未登录 · 本机游客存档', '');
    toast('已退出登录，回到本机游客存档（云存档已保留）');
    SFX('click');
  }
  function acctSwitch() {
    var a = currentAccount();
    if (a) setAcctSave(a.id, save);
    acct.current = null;
    saveAcct();
    renderAccount();
    setAcctStatus('未登录 · 请登录其他账号', '');
    toast('已退出当前账号，输入其他账号名与密码即可登录切换');
    var inp = $('acctName'); if (inp) inp.focus();
  }
  function acctPush(silent) {
    var a = currentAccount();
    if (!a || !Cloud) return Promise.resolve(false);
    var keys = Cloud.keysFromB64(a.keys);
    if (!keys) { if (!silent) toast('请重新登录后再同步', 'err'); return Promise.resolve(false); }
    if (syncState.busy) { syncState.dirty = true; return Promise.resolve(false); }
    syncState.busy = true; syncState.dirty = false;
    setAcctStatus('正在上传云存档…', 'busy');
    var payload = snapshotForCloud();
    var sealed = Cloud.sealData(payload, keys);
    var doc = {
      v: 1, app: 'frost-arena', salt: a.salt, iter: a.iter || ACCT_ITER,
      ver: Cloud.b64(keys.ver), iv: sealed.iv, ct: sealed.ct, tag: sealed.tag, ts: Date.now()
    };
    return Cloud.cloud.push(a.id, doc).then(function () {
      syncState.busy = false;
      syncState.lastPushAt = Date.now();
      a.lastSync = Date.now(); saveAcct();
      acctNotice = null;
      save.cloudSavedAt = doc.ts;
      try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {}
      setAcctStatus('已同步 · ' + timeAgo(a.lastSync), 'ok');
      updateAcctMeta();
      if (!silent) toast('☁ 云存档已上传（加密后存储）');
      if (syncState.dirty) scheduleAutoSync(1500);
      return true;
    }, function (e) {
      syncState.busy = false; syncState.dirty = true;
      var msg = (e && e.message) || '网络异常';
      setAcctStatus('同步失败：' + msg, 'err');
      if (!silent) toast('上传失败：' + msg, 'err');
      return false;
    });
  }
  function acctPull() {
    var a = currentAccount();
    if (!a || !Cloud) return;
    var keys = Cloud.keysFromB64(a.keys);
    if (!keys) { toast('请重新登录后再恢复', 'err'); return; }
    showConfirmModal({
      title: '⬇ 从云端恢复存档？',
      desc: '会用云端「' + a.name + '」的存档覆盖本机当前进度（金币、角色、装备、阵容全部以云端为准）。本机若有关键进度请先点「立即上传」。',
      okText: '确认覆盖本机', cancelText: '取消',
      onOk: function () {
        closeModal();
        busyThen('正在读取云存档…', function () { return Cloud.cloud.pull(a.id); })
          .then(function (r) {
            if (!r.found) throw ftErr('EMPTY', '云端没有该账号的存档');
            var obj;
            try { obj = Cloud.openData(r.doc, keys); }
            catch (e) { throw ftErr('BAD_TAG', '云端存档校验失败（密码或数据异常）'); }
            var merged = Object.assign(defaultSave(), obj);
            merged.name = String(a.name).slice(0, 12);
            merged.cloudSavedAt = Number(r.doc.ts || 0);
            save = normalizeSave(merged);
            saveNow();
            a.lastSync = Date.now(); saveAcct();
            renderHome(); renderAccount();
            setAcctStatus('已从云端恢复 · ' + timeAgo(a.lastSync), 'ok');
            updateAcctMeta();
            toast('✅ 已从云端恢复存档', 'gold');
            SFX('win');
          }).catch(acctFail);
      }
    });
  }

  var acctSig = '';
  function renderAccount(force) {
    var body = $('acctBody'); if (!body) return;
    var a = currentAccount();
    var sig = a ? ('in|' + a.id + '|' + a.name) : ('out|' + acct.list.length);
    if (!force && sig === acctSig && body.children.length) { updateAcctMeta(); return; }
    acctSig = sig;
    if (!a) {
      var recent = acct.list.slice(-4).reverse();
      var recentHtml = '';
      if (recent.length) {
        recentHtml = '<div class="acct-recent"><span class="acct-recent-label">本机账号</span>' +
          recent.map(function (x) { return '<button class="acct-chip" type="button" data-acct="' + esc(x.name) + '">' + esc(x.name) + '</button>'; }).join('') +
          '</div>';
      }
      body.innerHTML =
        '<div class="acct-form">' +
          '<input id="acctName" class="acct-input" type="text" maxlength="12" autocomplete="username" placeholder="账号名（2-12 字，中文/字母/数字）">' +
          '<input id="acctPwd" class="acct-input" type="password" maxlength="64" autocomplete="current-password" placeholder="密码（至少 4 位，忘了无法找回）">' +
        '</div>' +
        '<div class="acct-actions">' +
          '<button id="btnAcctLogin" class="btn btn-ice" type="button">🔑 登录</button>' +
          '<button id="btnAcctRegister" class="btn btn-gold" type="button">✨ 注册并上传本机存档</button>' +
        '</div>' + recentHtml;
      setAcctStatus('未登录 · 本机游客存档', '');
    } else {
      body.innerHTML =
        '<div class="acct-who">' +
          '<span class="acct-avatar">' + esc(String(a.name).slice(0, 1)) + '</span>' +
          '<div class="acct-who-text"><b id="acctNameLabel">' + esc(a.name) + '</b><span id="acctMeta">' + esc('账号 ID ' + a.id.slice(0, 8) + '… · ' + timeAgo(a.lastSync)) + '</span></div>' +
        '</div>' +
        '<div class="acct-actions">' +
          '<button id="btnAcctSync" class="btn btn-ice btn-small" type="button">☁ 立即上传</button>' +
          '<button id="btnAcctPull" class="btn btn-ghost btn-small" type="button">⬇ 从云端恢复</button>' +
          '<button id="btnAcctSwitch" class="btn btn-ghost btn-small" type="button">🔁 切换账号</button>' +
          '<button id="btnAcctLogout" class="btn btn-danger-ghost btn-small" type="button">退出登录</button>' +
        '</div>';
      setAcctStatus(acctNotice ? acctNotice.text : (a.lastSync ? ('已同步 · ' + timeAgo(a.lastSync)) : '已登录 · 等待首次同步'),
        acctNotice ? acctNotice.cls : (a.lastSync ? 'ok' : 'busy'));
    }
  }
  function initAccount() {
    var body = $('acctBody'); if (!body) return;
    body.addEventListener('click', function (e) {
      var chip = e.target.closest('[data-acct]');
      if (chip) {
        var inp = $('acctName'); if (inp) inp.value = chip.getAttribute('data-acct');
        var pw = $('acctPwd'); if (pw) pw.focus();
        return;
      }
      if (e.target.closest('#btnAcctLogin')) { acctLogin(($('acctName') || {}).value, ($('acctPwd') || {}).value); return; }
      if (e.target.closest('#btnAcctRegister')) { acctRegister(($('acctName') || {}).value, ($('acctPwd') || {}).value); return; }
      if (e.target.closest('#btnAcctSync')) { SFX('click'); acctPush(false); return; }
      if (e.target.closest('#btnAcctPull')) { SFX('click'); acctPull(); return; }
      if (e.target.closest('#btnAcctSwitch')) { SFX('click'); acctSwitch(); return; }
      if (e.target.closest('#btnAcctLogout')) { SFX('click'); acctLogout(); return; }
    });
    body.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      if (!e.target.classList.contains('acct-input')) return;
      e.preventDefault();
      var loginBtn = $('btnAcctLogin');
      if (loginBtn) loginBtn.click();
    });
    renderAccount();
    if (acct.current) {
      updateAcctMeta();
      acctSyncOnLoad();
    }
  }
  // 打开游戏时先比对云端：云端更新就提示「从云端恢复」，绝不用旧的本机存档覆盖云端新进度
  function acctSyncOnLoad() {
    var a = currentAccount();
    if (!a || !Cloud) return Promise.resolve(false);
    var keys = Cloud.keysFromB64(a.keys);
    if (!keys) return Promise.resolve(false);
    setAcctStatus('正在检查云端存档…', 'busy');
    return Cloud.cloud.pull(a.id).then(function (r) {
      if (!r.found) return acctPush(true);
      var remoteTs = Number(r.doc.ts || 0);
      var localTs = Number(save.cloudSavedAt || 0);
      if (remoteTs > localTs + 2000) {
        acctNotice = { text: '云端有更新的存档 · 可点「从云端恢复」', cls: 'warn' };
        setAcctStatus(acctNotice.text, 'warn');
        return false;
      }
      return acctPush(true);
    }, function () {
      setAcctStatus('云端暂时不可达 · 进度仅保存在本机', 'err');
      return false;
    }).then(function (v) { updateAcctMeta(); return v; });
  }

  function renderHome() {
    renderChips(); renderHero(); renderRoster(); renderLineupPanel(); renderModeCards(); renderEquip(); renderRebirth(); renderAccount();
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
    if (b.dom && b.dom.skill2Btn) {
      if (c.skill2Name) {
        b.dom.skill2Btn.classList.remove('hidden');
        b.dom.skill2Name.textContent = c.skill2Name;
        b.dom.skill2Cd.textContent = '';
      } else {
        b.dom.skill2Btn.classList.add('hidden');
        b.dom.skill2Cd.textContent = '';
      }
    }
    $('battleRoleTag').textContent = c.name;
    $('teamStrip').innerHTML = '';
    b._teamHtml = '';
    updateSpeedBtn(b);
  }

  function clampSpeed(v) {
    var n = Math.round(Number(v) || 1);
    return clamp(n, 1, 5);
  }
  function nextSpeed(v) {
    var n = clampSpeed(v);
    return n >= 5 ? 1 : n + 1;
  }
  function battleCanControlSpeed(b) {
    return !!b && !b.finished && !b.settled;
  }
  function battleShownSpeed(b) {
    return (b && b.type === 'guest') ? (b.remoteSpeed || 1) : ((b && b.speed) || 1);
  }
  function updateSpeedBtn(b) {
    var btn = b && b.dom && b.dom.speedBtn; if (!btn) return;
    var can = battleCanControlSpeed(b);
    var shown = can ? battleShownSpeed(b) : 1;
    var label = '⏩ ' + shown + '×';
    if (btn.textContent !== label) btn.textContent = label;
    btn.classList.toggle('on', shown > 1);
    btn.classList.remove('locked');
    btn.setAttribute('aria-pressed', shown > 1 ? 'true' : 'false');
    btn.title = can ? '点击循环切换 1× → 2× → 3× → 4× → 5×（联机时全房间同步）' : '当前对局不可切换倍速';
  }
  function setHostBattleSpeed(b, spd) {
    spd = clampSpeed(spd);
    var sess = b && b.session;
    if (!b || b.finished || b.settled) return;
    var changed = (b.speed || 1) !== spd;
    b.speed = spd;
    if (changed) b.hostSpeedRev = (b.hostSpeedRev || 0) + 1;
    save.speedMul = spd;
    saveNow();
    updateSpeedBtn(b);
    if (changed) battleToast(spd === 1 ? '已切回 1 倍速' : ('⏩ 已切换为 ' + spd + ' 倍速'), '', 1000);
    if (sess && sess.client && sess.client.isOpen() && sess.roomTopic) flushHostState(b);
  }
  function toggleBattleSpeed() {
    var b = battle;
    if (!b || b.finished || b.settled) return;
    var target = nextSpeed(battleShownSpeed(b));
    if (b.type === 'guest') {
      var sess = b.session;
      b.remoteSpeed = target; // 乐观更新，等房主 state 广播确认全房间速度
      b.speedPending = { spd: target, baseRev: b.hostSpeedRev || 0, until: performance.now() + 1200, sentAt: performance.now(), startedAt: performance.now() };
      save.speedMul = target;
      saveNow();
      SFX('click');
      updateSpeedBtn(b);
      battleToast(target === 1 ? '已切回 1 倍速（全房间同步）' : ('⏩ 已切换到 ' + target + ' 倍速（全房间同步）'), '', 1000);
      if (sess && sess.client && sess.client.isOpen() && sess.roomTopic) {
        sess.client.publish(sess.roomTopic, { t: 'speed', from: sess.id, spd: target, baseRev: b.hostSpeedRev || 0, ts: Date.now() });
      }
      return;
    }
    SFX('click');
    setHostBattleSpeed(b, target);
  }

  function openBattleScreen(b) {
    stopHallChat();
    battle = b;
    stopHomeAnim();
    $('app').classList.add('hidden');
    $('battleScreen').classList.remove('hidden');
    b.renderer = new R.ArenaRenderer($('gameCanvas'));
    b.input = { mx: 0, my: 0, skillQueued: false, skill2Queued: false };
    b.keys = {};
    b.dom = {
      title: $('battleTitle'), sub: $('battleSub'), score: $('battleScore'), bossBar: $('bossBar'), bossFill: $('bossFill'), bossText: $('bossHpText'),
      team: $('teamStrip'), skillBtn: $('btnSkill'), skillName: $('skillBtnName'), skillCd: $('skillCdText'),
      skill2Btn: $('btnSkill2'), skill2Name: $('skillBtnName2'), skill2Cd: $('skillCdText2'),
      respawn: $('pvpRespawn'), exit: $('btnExitBattle'), speedBtn: $('btnSpeed')
    };
    b.speed = (b.type === 'single' || b.type === 'host') ? clampSpeed(save.speedMul) : 1;
    b.remoteSpeed = 1; b.hostSpeed = 1; b.hostSpeedRev = b.hostSpeedRev || 0;
    if (b.type === 'single') {
      b.dom.title.textContent = (b.config && b.config.bossRush) ? 'BOSS挑战' : ('单机 PVE · ' + (b.config.label || '自定义'));
      b.latest = b.sim.snapshot(false);
    } else {
      var tag = '公共中继 ' + (b.mode === 'pvp' ? 'PVP · 1v1' : ('PVE · ' + ((b.config && (b.config.label || '自定义')) || '自定义')));
      b.dom.title.textContent = tag;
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

  function cleanupSession(sess) {
    if (!sess) return;
    sess.closed = true;
    stopMatchTimer(sess);
    if (sess.seekTimer) { clearInterval(sess.seekTimer); sess.seekTimer = null; }
    if (sess.startTimer) { clearTimeout(sess.startTimer); sess.startTimer = null; }
    if (sess.pingTimer) { clearInterval(sess.pingTimer); sess.pingTimer = null; }
    if (sess.client) { try { sess.client.close(); } catch (e) {} sess.client = null; }
    if (netSession === sess) netSession = null;
  }

  function finishBattleToHome() {
    var b = battle;
    if (b) {
      var sess = b.session;
      stopBattle(b);
      if (sess) cleanupSession(sess);
    }
    battle = null;
    keyState = {}; joy.active = false;
    $('battleScreen').classList.add('hidden');
    $('app').classList.remove('hidden');
    var fv = $('footerVer');
    if (fv) fv.textContent = 'v' + ((typeof CFG !== 'undefined' && CFG.VERSION) || '2.13.1');
    renderHome();
    startHomeAnim();
    checkServerStatus();
    startHallChat();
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
  function queueSkill(which) {
    if (!battle || battle.paused || battle.finished || battle.settled) return;
    if (modalOpen()) return;
    if (which === 2) battle.input.skill2Queued = true;
    else battle.input.skillQueued = true;
  }

  function handleBattleEvents(b, evs) {
    if (!evs || !evs.length) return;
    b.renderer.pushEvents(evs);
    var online = b.type === 'host' || b.type === 'guest' || b.type === 'net';
    for (var i = 0; i < evs.length; i++) {
      var ev = evs[i];
      if (ev.type === 'wave') { if (ev.wave > 1) { battleToast('第 ' + ev.wave + ' 波来袭', '', 1200); SFX('wave'); } }
      else if (ev.type === 'waveClear') { if (ev.nextIn) battleToast('第 ' + ev.wave + ' 波清空', '', 900); }
      else if (ev.type === 'bossSpawn') {
        if (b.config && b.config.bossRush) battleToast('👑 BOSS ' + Math.min(ev.bossIndex || ev.wave || 1, b.config.bossCount || 5) + '/' + (b.config.bossCount || 5) + ' 登场 · 冰霜巨像', 'boss', 2200);
        else battleToast('👑 BOSS 登场 · 冰霜巨像', 'boss', 2400);
        SFX('boss');
      }
      else if (ev.type === 'drop') { battleToast('✨ 掉落装备：' + (ev.equip && ev.equip.name || '装备') + (online ? '（结算时 20% 保留）' : ''), 'gold', 2300); SFX('coin'); }
      else if (ev.type === 'materialDrop') { battleToast('🧩 材料掉落：' + (ev.material || '装甲') + ' ×' + (ev.amount || 1), 'gold', 2300); SFX('coin'); }
      else if (ev.type === 'shield') { battleToast('🛡 护盾展开 · 5 秒内减伤 75%', '', 1500); SFX('skill'); }
      else if (ev.type === 'skill' && ev.charId === 'lava') { battleToast('🔥 ' + (ev.name || '熔岩技能') + '！', '', 1400); SFX('skill'); }
      else if (ev.type === 'skill' && ev.charId === 'zombie') { battleToast('🧪 ' + (ev.name || '暗蚀技能') + '！', '', 1400); SFX('skill'); }
      else if (ev.type === 'skill' && ev.charId === 'zombiePro') { battleToast('🩸 ' + (ev.name || 'PRO 技能') + '！', '', 1400); SFX('skill'); }
      else if (ev.type === 'pvpKill') {
        if (ev.killer === b.myId) { battleToast('你击败了对手！', 'gold', 1300); SFX('coin'); }
        else if (ev.victim === b.myId) { battleToast('你被击败了，即将复活…', 'warn', 1500); SFX('hit'); }
      }
      else if (ev.type === 'hit') SFX('hit');
      else if (ev.type === 'shoot') SFX('shoot');
      else if (ev.type === 'skill') SFX('skill');
      else if (ev.type === 'gold') SFX('coin');
      else if (ev.type === 'playerDown') { if (ev.id !== b.controlledId && ev.id !== b.myId) battleToast('队友 ' + ev.name + ' 阵亡', 'warn', 1900); }
      else if (ev.type === 'respawn') { battleToast('已复活！', '', 900); }
      else if (ev.type === 'teammateLeft') { battleToast('队友已离开，战斗继续', 'warn', 1900); }
      else if (ev.type === 'playerLeft') { battleToast((ev.name || '队友') + ' 已离开，战斗继续', 'warn', 1900); }
    }
  }

  /* 统一控制权：主战阵亡后自动接管下一名存活队友（PVP 保持原角色等待复活） */
  function syncControlled(b, players) {
    if (!players || !players.length) return null;
    var cur = players.find(function (p) { return p.id === b.controlledId; });
    if (cur && (cur.alive || b.mode === 'pvp')) return cur;
    if (cur && !cur.alive && b.mode !== 'pvp') {
      var next = players.find(function (p) { return (p.owner || p.id) === b.ownerId && p.alive && !p.left; });
      if (next && next.id !== b.controlledId) {
        var prevChar = b.myCharId;
        b.controlledId = next.id; b.myId = next.id; b.myCharId = next.charId;
        if (b.dom && next.charId !== prevChar) {
          var c = Core.CHARACTERS[next.charId] || Core.CHARACTERS.archer;
          if (c.skill2Name) { b.dom.skill2Btn.classList.remove('hidden'); b.dom.skill2Name.textContent = c.skill2Name; }
          else b.dom.skill2Btn.classList.add('hidden');
          if (b.dom.skillName) b.dom.skillName.textContent = c.skillName;
          $('battleRoleTag').textContent = c.name;
        }
        battleToast('切换控制：' + next.name, '', 1400);
        return next;
      }
    }
    return cur || null;
  }

  /* ---------------- 单机 PVE ---------------- */
  function buildLocalPlayers() {
    var members = lineupMembers();
    var bonuses = currentBonuses();
    return members.map(function (r, i) {
      return {
        id: i === 0 ? 'local' : ('local_' + i), name: i === 0 ? save.name : r.name,
        charId: r.archetype, bonuses: bonuses, owner: 'local', companion: i > 0, ai: i > 0
      };
    });
  }

  function startSinglePve() {
    var sel = ensureSelection();
    if (!sel.unlocked) { toast('请先解锁该角色', 'err'); return; }
    var modeId = (save.pveMode === 'small' || save.pveMode === 'big' || save.pveMode === 'endless' || save.pveMode === 'bossrush') ? save.pveMode : 'big';
    var cfg = Object.assign({}, Core.PVE_PRESETS[modeId]);
    if (cfg.bossRush) {
      var daily = bossRushDailyState();
      if (daily.remaining <= 0) {
        SFX('lose');
        toast('今日 BOSS挑战次数已用完（每天 3 次，明日 0 点重置）', 'err');
        renderModeCards();
        return;
      }
      save.bossRushDaily = { date: daily.date, used: daily.used + 1 };
      saveNow();
      renderModeCards();
    }
    var players = buildLocalPlayers();
    var sim = new Core.FrostSim({ mode: 'pve', seed: Core.makeSeed(), config: cfg, players: players });
    var b = {
      type: 'single', mode: 'pve', sim: sim, config: cfg, myId: 'local', controlledId: 'local', myCharId: players[0].charId,
      ownerId: 'local', settled: false, finished: false, paused: false, exiting: false, pendingSettleAt: 0
    };
    SFX('click');
    openBattleScreen(b);
    if (cfg.bossRush) {
      var left = bossRushDailyState().remaining;
      battleToast('单机 PVE · BOSS挑战 · 连续 5 个 BOSS · 通关 +350 金币 · 今日剩余 ' + left + '/3 次', '', 2600);
    }
    else battleToast('单机 PVE · ' + cfg.label + ' · 阵容 ' + players.length + ' 人 · 死亡或退出都会结算', '', 2100);
  }

  function singleTeamIds(b) {
    return b.sim.players.filter(function (p) { return (p.owner || p.id) === 'local'; }).map(function (p) { return p.id; });
  }

  function settleSingle(b, reason) {
    if (b.settled) return;
    b.settled = true; b.paused = true; b.finished = true;
    var reward = applyRebirthToReward(b.sim.settlePve(singleTeamIds(b), 1));
    var newItems = applyRewardToSave(reward, reason);
    SFX(reason === 'victory' ? 'win' : 'lose');
    showSettlementModal({
      reason: reason, reward: reward, config: b.config, online: false, newItems: newItems,
      simWave: b.sim.wave, simWaves: b.config.infinite ? '∞' : b.config.waves
    });
  }

  function applyRewardToSave(reward, reason) {
    save.gold = Math.max(0, (save.gold || 0) + (reward.gold || 0));
    // 材料入账（BOSS 25% 掉落「装甲」等）
    if (!save.materials || typeof save.materials !== 'object') save.materials = {};
    (reward.materials || []).forEach(function (m) {
      var name = m && m.material; var amt = Math.max(0, Math.floor(Number(m && m.amount) || 0));
      if (!name || !amt) return;
      save.materials[name] = Math.max(0, Math.floor(Number(save.materials[name]) || 0)) + amt;
    });
    var newItems = [];
    (reward.equips || []).forEach(function (eq) {
      var item = {
        uid: genUid(), tplId: eq.tplId, name: eq.name, slot: eq.slot, rarity: eq.rarity,
        stats: Object.assign({}, eq.stats)
      };
      save.equipment.push(item); newItems.push(item);
      if (!save.equipped || Core.equipScore(item) > Core.equipScore(equippedItem())) save.equipped = item.uid;
    });
    save.stats.runs = (save.stats.runs || 0) + 1;
    save.stats.kills = (save.stats.kills || 0) + (reward.minionKills || 0);
    if (reason === 'victory') save.stats.pveWins = (save.stats.pveWins || 0) + 1;
    saveNow();
    return newItems;
  }

  /* ---------------- 公共免费联机（MQTT 中继 + 房主权威） ---------------- */
  var netSession = null;

  function mqttRoot() { return String(CFG.MQTT_TOPIC || 'frost-arena/v2/r7k9x3').replace(/\/+$/, ''); }
  function lobbyTopic(mode) { return mqttRoot() + '/lobby/' + mode; }
  function inboxTopic(id) { return mqttRoot() + '/in/' + id; }
  function roomTopic(id) { return mqttRoot() + '/room/' + id; }
  function genClientId() { return 'c' + Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 8); }
  function charName(id) { return (Core.CHARACTERS[id] || Core.CHARACTERS.archer).name; }

  function myLineupInfo() {
    return lineupMembers().map(function (r) { return { charId: r.archetype, name: r.name }; });
  }
  function myEquipInfo() { var eq = equippedItem(); return eq ? { tplId: eq.tplId } : null; }
  function bonusesForInfo(info) {
    if (!info || !info.equip || !info.equip.tplId) return null;
    return Core.sanitizeBonuses(Core.bonusesFromEquip({ tplId: info.equip.tplId }));
  }
  function normalizeLineupInfo(list, fallbackChar) {
    var out = [];
    (Array.isArray(list) ? list : []).forEach(function (x) {
      if (!x) return;
      var cid = Core.CHARACTERS[x.charId] ? x.charId : null;
      if (!cid) return;
      out.push({ charId: cid, name: String(x.name || Core.CHARACTERS[cid].name).slice(0, 12) });
    });
    if (!out.length) { var fb = Core.CHARACTERS[fallbackChar] ? fallbackChar : 'archer'; out.push({ charId: fb, name: Core.CHARACTERS[fb].name }); }
    return out;
  }

  function createSession(mode, config) {
    var id = genClientId();
    var sel = ensureSelection();
    var sess = {
      mode: mode, config: config || null, id: id, client: null, phase: 'idle', closed: false,
      roomId: null, roomTopic: null, guestId: null, hostId: null, guestInfo: null, hostInfo: null,
      me: null, isHost: false, matched: false, matchConfig: mode === 'pve' ? config : null,
      timer: null, countdownTimer: null, seekTimer: null, startTimer: null, pingTimer: null,
      matchStart: 0, countdownEnd: 0, seen: {}, lastJoin: {}, online: 1, queuePos: 1, queueLen: 1,
      guestGone: false, settled: {}, guestInput: null, lastGuestSeen: 0
    };
    sess.me = { from: id, name: save.name, charId: sel.archetype, lineup: myLineupInfo(), equip: myEquipInfo() };
    return sess;
  }

  function attachClient(sess) {
    sess.client = new Net.MqttClient({
      url: CFG.MQTT_URL || 'wss://broker.emqx.io:8084/mqtt',
      clientId: 'fa_' + sess.id + '_' + Math.random().toString(36).slice(2, 5),
      onMessage: function (topic, m) { handleMqttMessage(sess, topic, m); },
      onStatus: function (st, info) { handleNetStatus(sess, st, info); }
    });
  }

  function stopMatchTimer(sess) {
    if (!sess) return;
    if (sess.timer) { clearInterval(sess.timer); sess.timer = null; }
    if (sess.countdownTimer) { clearInterval(sess.countdownTimer); sess.countdownTimer = null; }
  }
  function liveOnline(sess) {
    var now = Date.now(), n = 1;
    Object.keys(sess.seen || {}).forEach(function (id) { if (now - (sess.seen[id].ts || 0) < 4500) n++; });
    return n;
  }
  function updateMatchTimer(sess) {
    var el = $('mwTimer'); if (el) el.textContent = Math.max(0, Math.floor((Date.now() - (sess.matchStart || Date.now())) / 1000));
    var online = liveOnline(sess);
    sess.online = online; sess.queueLen = online; sess.queuePos = 1;
    var p = $('mwPos'); if (p) p.textContent = sess.queuePos;
    var on = $('mwOnline'); if (on) on.textContent = online;
    var q = $('mwQueue'); if (q) q.textContent = online;
    if (sess.phase === 'matched' && sess.countdownEnd) {
      var cd = Math.max(1, Math.ceil((sess.countdownEnd - Date.now()) / 1000));
      var ce = $('countdownBig'); if (ce) ce.textContent = cd;
    }
  }

  function publishSeek(sess) {
    if (!sess.client || !sess.client.isOpen()) return;
    sess.client.publish(lobbyTopic(sess.mode), {
      t: 'seek', from: sess.id, name: sess.me.name, charId: sess.me.charId,
      lineup: sess.me.lineup, equip: sess.me.equip, mode: sess.mode,
      config: sess.mode === 'pve' ? sess.config : undefined, ts: Date.now()
    });
  }

  function startMatching(sess) {
    sess.closed = false; sess.phase = 'connecting'; sess.matched = false;
    sess.matchStart = Date.now(); sess.seen = {}; sess.lastJoin = {}; sess.guestGone = false; sess.settled = {};
    sess.online = 1; sess.queueLen = 1; sess.queuePos = 1; sess.roomId = null; sess.roomTopic = null;
    sess.guestId = null; sess.hostId = null; sess.guestInfo = null; sess.hostInfo = null;
    var sel = ensureSelection();
    sess.me = { from: sess.id, name: save.name, charId: sel.archetype, lineup: myLineupInfo(), equip: myEquipInfo() };
    showMatchWait(sess, '正在连接公共免费联机中继…');
    stopMatchTimer(sess);
    if (sess.seekTimer) { clearInterval(sess.seekTimer); sess.seekTimer = null; }
    if (sess.startTimer) { clearTimeout(sess.startTimer); sess.startTimer = null; }
    if (sess.client) { try { sess.client.close(); } catch (e) {} }
    attachClient(sess);
    sess.timer = setInterval(function () { updateMatchTimer(sess); }, 250);
    sess.client.connect(9000).then(function () {
      if (sess.closed) return;
      sess.phase = 'queued';
      sess.client.subscribe(inboxTopic(sess.id));
      sess.client.subscribe(lobbyTopic(sess.mode));
      var st = $('mwStatus'); if (st) st.textContent = '正在寻找对手…';
      updateServerStatusUI(true, liveOnline(sess));
      publishSeek(sess);
      sess.seekTimer = setInterval(function () {
        if (sess.closed || sess.phase !== 'queued') return;
        publishSeek(sess);
      }, 900);
    }).catch(function (err) {
      if (sess.closed) return;
      sess.phase = 'error'; stopMatchTimer(sess);
      showMatchError(sess, (err && err.message) || '连接公共联机中继失败');
    });
  }

  function showMatchWait(sess, statusText) {
    var modeName = sess.mode === 'pvp' ? '⚔ 随机匹配 PVP · 1v1' : '🌐 随机匹配联机 PVE';
    openModal(
      '<div class="modal-head"><div><h3>' + modeName + '</h3><p>公共免费联机中继（EMQX）· 随机匹配 · 无需房间号</p></div><button class="modal-close" id="mwCloseBtn" type="button">✕</button></div>' +
      '<div class="match-wait">' +
        '<div class="spinner" id="mwSpinner"></div>' +
        '<div class="mw-title" id="mwStatus">' + esc(statusText || '正在连接公共免费联机中继…') + '</div>' +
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
    if (err) { err.classList.remove('hidden'); err.innerHTML = esc(msg || '无法连接公共联机中继') + '<br>请检查网络后重试；单机 PVE 不受影响。'; }
    var actions = document.querySelector('#modalCard .modal-actions');
    if (actions) {
      actions.innerHTML = '<button class="btn btn-ghost" id="mwCancelBtn" type="button">返回主页</button><button class="btn btn-primary" id="mwRetryBtn" type="button">重试连接</button>';
      $('mwCancelBtn').addEventListener('click', function () { cancelMatch(sess); });
      $('mwRetryBtn').addEventListener('click', function () {
        if (sess.client) { try { sess.client.close(); } catch (e) {} }
        sess.closed = false; sess.phase = 'connecting';
        var old = sess.id;
        startMatchingRetry(sess);
      });
    }
    var closeBtn = $('mwCloseBtn'); if (closeBtn) closeBtn.onclick = function () { cancelMatch(sess); };
  }
  function startMatchingRetry(sess) {
    // 重试时保留同一会话，客户端重新创建；大厅身份沿用 sess.id
    sess.closed = false; sess.phase = 'connecting'; sess.matched = false;
    sess.matchStart = Date.now(); sess.seen = {}; sess.lastJoin = {}; sess.online = 1; sess.queueLen = 1;
    var sel = ensureSelection();
    sess.me = { from: sess.id, name: save.name, charId: sel.archetype, lineup: myLineupInfo(), equip: myEquipInfo() };
    showMatchWait(sess, '正在重新连接公共免费联机中继…');
    stopMatchTimer(sess);
    if (sess.seekTimer) { clearInterval(sess.seekTimer); sess.seekTimer = null; }
    attachClient(sess);
    sess.timer = setInterval(function () { updateMatchTimer(sess); }, 250);
    sess.client.connect(9000).then(function () {
      if (sess.closed) return;
      sess.phase = 'queued';
      sess.client.subscribe(inboxTopic(sess.id));
      sess.client.subscribe(lobbyTopic(sess.mode));
      var st = $('mwStatus'); if (st) st.textContent = '正在寻找对手…';
      updateServerStatusUI(true, liveOnline(sess));
      publishSeek(sess);
      sess.seekTimer = setInterval(function () { if (!sess.closed && sess.phase === 'queued') publishSeek(sess); }, 900);
    }).catch(function (err) {
      if (sess.closed) return;
      sess.phase = 'error'; stopMatchTimer(sess);
      showMatchError(sess, (err && err.message) || '连接公共联机中继失败');
    });
  }

  function cancelMatch(sess) {
    if (!sess || sess.closed) return;
    stopMatchTimer(sess);
    if (sess.seekTimer) { clearInterval(sess.seekTimer); sess.seekTimer = null; }
    if (sess.startTimer) { clearTimeout(sess.startTimer); sess.startTimer = null; }
    if (sess.client && sess.client.isOpen()) {
      if (sess.phase === 'queued') sess.client.publish(lobbyTopic(sess.mode), { t: 'cancel', from: sess.id, mode: sess.mode });
      if (sess.roomTopic) sess.client.publish(sess.roomTopic, { t: 'leave', from: sess.id, reason: 'cancel' });
    }
    cleanupSession(sess);
    closeModal();
    renderHome();
  }

  function handleNetStatus(sess, status, info) {
    if (sess.closed) return;
    if (status === 'closed' || status === 'error') {
      var msg = (info && info.message) || '与公共联机中继的连接已断开';
      if (sess.phase === 'connecting' || sess.phase === 'queued' || sess.phase === 'matched') {
        sess.phase = 'error'; stopMatchTimer(sess);
        if (modalOpen() && $('mwStatus')) showMatchError(sess, msg);
      } else if (sess.phase === 'battle') {
        handleBattleDisconnect(sess, msg);
      }
    }
  }

  function handleMqttMessage(sess, topic, m) {
    if (sess.closed || !m) return;
    if (m.from && m.from === sess.id) return;
    if (m.to && m.to !== 'all' && m.to !== sess.id) return;
    var now = Date.now();
    if (topic === lobbyTopic(sess.mode)) {
      if (m.t === 'seek') {
        if (!m.from) return;
        if (m.mode && m.mode !== sess.mode) return;
        sess.seen[m.from] = { ts: now, msg: m };
        if (sess.phase === 'queued' && !sess.matched && m.from < sess.id) {
          // 对方 id 更小 → 对方当房主，我来发 join（节流 750ms）
          if (!sess.lastJoin[m.from] || now - sess.lastJoin[m.from] > 750) {
            sess.lastJoin[m.from] = now;
            if (sess.client && sess.client.isOpen()) {
              sess.client.publish(inboxTopic(m.from), {
                t: 'join', from: sess.id, name: sess.me.name, charId: sess.me.charId,
                lineup: sess.me.lineup, equip: sess.me.equip, mode: sess.mode
              }, 1);
            }
          }
        }
      } else if (m.t === 'cancel') {
        if (m.from) { delete sess.seen[m.from]; delete sess.lastJoin[m.from]; }
      }
      return;
    }
    if (topic === inboxTopic(sess.id)) {
      if (m.t === 'join') {
        if (sess.phase !== 'queued' || sess.matched) return;
        if (m.mode !== sess.mode) return;
        if (!m.from || m.from <= sess.id) return; // 只有 id 更大的一方作为访客加入
        acceptJoin(sess, m);
      } else if (m.t === 'accept') {
        if (sess.phase !== 'queued' || sess.matched) return;
        acceptReceived(sess, m);
      } else if (m.t === 'leave' && sess.guestId && m.from === sess.guestId) {
        handlePeerLeave(sess, m);
      }
      return;
    }
    if (sess.roomTopic && topic === sess.roomTopic) {
      if (sess.isHost) {
        if (sess.guestId && m.from === sess.guestId) {
          sess.lastGuestSeen = now;
          if (m.t === 'input') {
            if (sess.phase === 'battle' && !sess.guestGone) sess.guestInput = m;
          } else if (m.t === 'speed') {
            if (sess.phase === 'battle' && !sess.guestGone && battle && battle.session === sess) {
              // 忽略基于旧房主速度版本的过期重发，避免覆盖房主刚手动切换的速度
              if (m.baseRev == null || m.baseRev === (battle.hostSpeedRev || 0)) {
                setHostBattleSpeed(battle, clampSpeed(m.spd));
              }
            }
          } else if (m.t === 'leave') {
            handlePeerLeave(sess, m);
          }
        } else if (m.t === 'leave' && sess.phase === 'matched') {
          cancelMatch(sess); toast('对方已取消匹配', 'warn');
        }
      } else {
        if (m.t === 'start') {
          if (sess.phase === 'matched') {
            sess.matchConfig = sess.mode === 'pve' ? Core.sanitizePveConfig(Object.assign({ id: 'custom' }, m.config || sess.matchConfig || {})) : null;
            startGuestBattle(sess);
          }
        } else if (m.t === 'state') {
          if (battle && battle.session === sess) onNetState(battle, m);
        } else if (m.t === 'settled') {
          if (battle && battle.session === sess) onNetSettled(battle, m);
        } else if (m.t === 'end') {
          if (battle && battle.session === sess) onNetEnd(battle, m);
        } else if (m.t === 'ping') {
          if (battle && battle.session === sess) battle.lastStateRecv = Math.max(battle.lastStateRecv || 0, performance.now());
        } else if (m.t === 'leave' || m.t === 'roomEnd') {
          if (sess.phase === 'matched') { cancelMatch(sess); toast('房主已取消匹配', 'warn'); }
        }
      }
    }
  }

  function acceptJoin(sess, m) {
    var now = Date.now();
    var roomId = 'r' + sess.id.slice(-6) + Math.floor(Math.random() * 46656).toString(36);
    sess.matched = true; sess.isHost = true; sess.guestId = m.from;
    sess.guestInfo = {
      from: m.from, name: String(m.name || '玩家').slice(0, 12),
      charId: Core.CHARACTERS[m.charId] ? m.charId : 'archer',
      lineup: normalizeLineupInfo(m.lineup, m.charId), equip: m.equip || null
    };
    var gl0 = sess.guestInfo.lineup || [];
    if (!gl0.length || gl0[0].charId !== sess.guestInfo.charId) {
      gl0 = [{ charId: sess.guestInfo.charId, name: sess.guestInfo.name }].concat(gl0);
    } else {
      gl0[0] = { charId: sess.guestInfo.charId, name: sess.guestInfo.name };
    }
    sess.guestInfo.lineup = gl0;
    sess.roomId = roomId; sess.roomTopic = roomTopic(roomId);
    sess.matchConfig = sess.mode === 'pve' ? Core.sanitizePveConfig(Object.assign({ id: 'custom' }, sess.config || {})) : null;
    sess.phase = 'matched'; sess.guestGone = false; sess.lastGuestSeen = now;
    if (sess.seekTimer) { clearInterval(sess.seekTimer); sess.seekTimer = null; }
    sess.client.subscribe(sess.roomTopic);
    var countdown = 2800;
    sess.countdownEnd = now + countdown;
    sess.client.publish(inboxTopic(m.from), {
      t: 'accept', from: sess.id, roomId: roomId, mode: sess.mode,
      host: sess.me, guest: sess.guestInfo, config: sess.matchConfig, countdown: countdown, ts: now
    }, 1);
    stopMatchTimer(sess);
    sess.timer = setInterval(function () { updateMatchTimer(sess); }, 200);
    showMatchFound(sess, { me: sess.me, other: sess.guestInfo, countdown: countdown });
    sess.startTimer = setTimeout(function () {
      if (sess.closed || !sess.matched || sess.phase !== 'matched') return;
      startHostBattle(sess);
    }, countdown);
  }

  function acceptReceived(sess, m) {
    if (!m.host || !m.host.from) return;
    sess.matched = true; sess.isHost = false; sess.hostId = m.host.from;
    sess.hostInfo = {
      from: m.host.from, name: String(m.host.name || '房主').slice(0, 12),
      charId: Core.CHARACTERS[m.host.charId] ? m.host.charId : 'archer',
      lineup: normalizeLineupInfo(m.host.lineup, m.host.charId), equip: m.host.equip || null
    };
    sess.roomId = m.roomId; sess.roomTopic = roomTopic(m.roomId);
    sess.matchConfig = sess.mode === 'pve' ? Core.sanitizePveConfig(Object.assign({ id: 'custom' }, m.config || sess.config || {})) : null;
    sess.phase = 'matched';
    if (sess.seekTimer) { clearInterval(sess.seekTimer); sess.seekTimer = null; }
    sess.client.subscribe(sess.roomTopic);
    var countdown = Math.max(800, Math.min(4000, Number(m.countdown) || 2800));
    sess.countdownEnd = Date.now() + countdown;
    stopMatchTimer(sess);
    sess.timer = setInterval(function () { updateMatchTimer(sess); }, 200);
    showMatchFound(sess, { me: sess.me, other: sess.hostInfo, countdown: countdown });
  }

  function lineupNames(info) {
    var ls = (info && info.lineup && info.lineup.length) ? info.lineup : [{ charId: (info && info.charId) || 'archer' }];
    return ls.map(function (x) { return charName(x.charId); }).join(' / ');
  }

  function showMatchFound(sess, o) {
    var isPvp = sess.mode === 'pvp';
    var me = o.me || {}, other = o.other || {};
    var cfg = sess.matchConfig || sess.config || {};
    var cfgSum = '';
    if (!isPvp) {
      var bosses = cfg.bossEvery ? Math.floor(cfg.waves / 5) : 0;
      cfgSum = '<div class="cfg-summary"><b>' + esc(cfg.label || '自定义') + '</b>：' + cfg.waves + ' 波 × ' + cfg.perWave + ' 小兵 = <b>' + (cfg.waves * cfg.perWave) + ' 小兵</b>' +
        (bosses ? ' + <b>' + bosses + ' 个 BOSS</b>' : ' · 无 BOSS') + ' · 难度 ×' + ((cfg.hpMul || 1)) + ' · <b>联机奖励 ×0.2</b></div>';
    }
    var meSub = charName(me.charId) + (isPvp ? '' : ' · 阵容 ' + ((me.lineup && me.lineup.length) || 1) + ' 人：' + lineupNames(me));
    var otherSub = charName(other.charId) + (isPvp ? '' : ' · 阵容 ' + ((other.lineup && other.lineup.length) || 1) + ' 人：' + lineupNames(other));
    var html =
      '<div class="modal-head"><div><h3>' + (isPvp ? '⚔ 匹配成功 · 1v1 对决' : '🤝 匹配成功 · 双人讨伐') + '</h3><p>' + (isPvp ? '先拿 3 杀获胜 · 倒计时后自动开战' : '房主浏览器权威计算 · 倒计时后自动开战') + '</p></div></div>' +
      '<div class="vs-box">' +
        '<div class="vs-side you"><canvas class="vs-canvas" data-char="' + esc(me.charId || 'archer') + '"></canvas><b>你 · ' + esc(me.name || save.name) + '</b><span>' + esc(meSub) + '</span></div>' +
        '<div class="vs-mid">' + (isPvp ? 'VS' : '＋') + '</div>' +
        '<div class="vs-side ' + (isPvp ? 'opp' : '') + '"><canvas class="vs-canvas" data-char="' + esc(other.charId || 'archer') + '"></canvas><b>' + (isPvp ? '对手 · ' : '队友 · ') + esc(other.name || '玩家') + '</b><span>' + esc(otherSub) + '</span></div>' +
      '</div>' + cfgSum +
      '<div class="countdown-big" id="countdownBig">3</div>' +
      '<p class="tiny-note" style="text-align:center">公共免费中继已连通 · 倒计时结束后直接进入战斗</p>' +
      '<div class="modal-actions"><button class="btn btn-ghost" id="mwCancelBtn" type="button">取消并退出</button></div>';
    openModal(html, { backdrop: false, onEscape: function () { cancelMatch(sess); } });
    $('mwCancelBtn').addEventListener('click', function () { cancelMatch(sess); });
    document.querySelectorAll('.vs-canvas').forEach(function (cv) { try { R.drawPortrait(cv, cv.getAttribute('data-char')); } catch (e) {} });
  }

  function startSessionPing(sess) {
    if (sess.pingTimer) clearInterval(sess.pingTimer);
    sess.pingTimer = setInterval(function () {
      if (sess.closed || !sess.client || !sess.client.isOpen() || !sess.roomTopic) return;
      sess.client.publish(sess.roomTopic, { t: 'ping', from: sess.id, ts: Date.now() });
    }, 2000);
  }

  /* ---------------- 联机战斗视图插值 ---------------- */
  function emptyView(mode) {
    return { mode: mode, status: 'running', wave: 1, waves: 5, infinite: false, phase: 'waves', waveDelay: 0, minionKills: 0, bossKills: 0, totalMinions: 10, bossEvery: 0,
      pvp: { target: 3, timeLeft: 110, kills: {} }, players: [], enemies: [], projectiles: [], hazards: [] };
  }
  function cloneState(s) {
    return {
      mode: s.mode, status: s.status, wave: s.wave, waves: s.waves, infinite: !!s.infinite, phase: s.phase, waveDelay: s.waveDelay,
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
      v.atkTimer = t.atkTimer; v.skillTimer = t.skillTimer; v.skillCd = t.skillCd; v.skill2Timer = t.skill2Timer; v.skill2Cd = t.skill2Cd; v.barrage = t.barrage || 0;
      v.owner = t.owner; v.companion = t.companion;
      v.stunTimer = t.stunTimer; v.slowTimer = t.slowTimer; v.dashTimer = t.dashTimer; v.respawnTimer = t.respawnTimer; v.hitFlash = t.hitFlash;
      v.kills = t.kills; v.deaths = t.deaths; v.spawnT = t.spawnT; v.slamWindup = t.slamWindup;
      out.push(v);
    }
    return out;
  }
  function lerpView(view, target, k, age) {
    ['status', 'wave', 'waves', 'infinite', 'phase', 'waveDelay', 'minionKills', 'bossKills', 'totalMinions', 'bossEvery'].forEach(function (f) { if (target[f] !== undefined) view[f] = target[f]; });
    view.pvp = { target: target.pvp.target, timeLeft: target.pvp.timeLeft, kills: Object.assign({}, target.pvp.kills) };
    view.players = lerpEntities(view.players, target.players || [], k);
    view.enemies = lerpEntities(view.enemies, target.enemies || [], k);
    var ex = Math.min(0.09, age);
    view.projectiles = (target.projectiles || []).map(function (p) {
      return { id: p.id, kind: p.kind, x: p.x + p.vx * ex, y: p.y + p.vy * ex, vx: p.vx, vy: p.vy, r: p.r };
    });
    view.hazards = (target.hazards || []).map(function (h) { return Object.assign({}, h); });
  }

  function buildHostPlayers(sess) {
    var host = sess.me, guest = sess.guestInfo;
    var players = [];
    if (sess.mode === 'pvp') {
      players.push({ id: sess.id, name: host.name, charId: host.charId, bonuses: bonusesForInfo(host), owner: sess.id });
      players.push({ id: guest.from, name: guest.name, charId: guest.charId, bonuses: bonusesForInfo(guest), owner: guest.from });
      return players;
    }
    var hl = normalizeLineupInfo(host.lineup, host.charId);
    var gl = normalizeLineupInfo(guest.lineup, guest.charId);
    hl.forEach(function (m, i) {
      players.push({ id: 'h' + i, name: i === 0 ? host.name : m.name, charId: m.charId, bonuses: bonusesForInfo(host), owner: sess.id, companion: i > 0, ai: i > 0 });
    });
    gl.forEach(function (m, i) {
      players.push({ id: 'g' + i, name: i === 0 ? guest.name : m.name, charId: m.charId, bonuses: bonusesForInfo(guest), owner: guest.from, companion: i > 0, ai: i > 0 });
    });
    return players;
  }

  function startHostBattle(sess) {
    if (sess.closed || sess.phase !== 'matched') return;
    sess.phase = 'battle';
    stopMatchTimer(sess);
    closeModal();
    var players = buildHostPlayers(sess);
    var sim = new Core.FrostSim({ mode: sess.mode, seed: Core.makeSeed(), config: sess.mode === 'pve' ? sess.matchConfig : undefined, players: players });
    var myId = sess.mode === 'pvp' ? sess.id : 'h0';
    var b = {
      type: 'host', session: sess, mode: sess.mode, config: sess.mode === 'pve' ? sess.matchConfig : null, sim: sim,
      myId: myId, controlledId: myId, myCharId: (sim.getPlayer(myId) || {}).charId || sess.me.charId, ownerId: sess.id,
      latest: sim.snapshot(false), acc: 0, pendingEvs: [], lastBroadcast: 0,
      finished: false, paused: false, settled: false, exiting: false, _endSent: false, _pvpResultShown: false
    };
    sess.lastGuestSeen = Date.now();
    sess.guestInput = null; sess.guestGone = false; sess.settled = {};
    openBattleScreen(b);
    sess.client.publish(sess.roomTopic, { t: 'start', from: sess.id, roomId: sess.roomId, mode: sess.mode, config: b.config, ts: Date.now() }, 1);
    startSessionPing(sess);
    if (sess.mode === 'pvp') battleToast('先拿 3 杀获胜！', '', 1600);
    else battleToast('联机 PVE 奖励 ×0.2 · 阵容 ' + players.length + ' 人讨伐开始', 'warn', 2000);
  }

  function startGuestBattle(sess) {
    if (sess.closed || sess.phase === 'battle') return;
    sess.phase = 'battle';
    stopMatchTimer(sess);
    closeModal();
    var myId = sess.mode === 'pvp' ? sess.id : 'g0';
    var b = {
      type: 'guest', session: sess, mode: sess.mode, config: sess.matchConfig || sess.config, myId: myId, controlledId: myId, myCharId: sess.me.charId, ownerId: sess.id,
      view: emptyView(sess.mode), target: null, viewReady: false, lastStateRecv: performance.now(),
      settled: false, finished: false, paused: false, exiting: false,
      lastSendAt: 0, lastMx: 9, lastMy: 9, _pvpResultShown: false
    };
    openBattleScreen(b);
    startSessionPing(sess);
    if (sess.mode === 'pvp') battleToast('先拿 3 杀获胜！', '', 1600);
    else battleToast('联机 PVE 奖励 ×0.2 · 等待房主同步…', 'warn', 1600);
  }

  function flushHostState(b) {
    var sess = b.session;
    if (!sess || !sess.client || !sess.client.isOpen() || !sess.roomTopic) return;
    b.lastBroadcast = performance.now();
    var evs = b.pendingEvs || []; b.pendingEvs = [];
    b.latest = b.latest || b.sim.snapshot(false);
    sess.client.publish(sess.roomTopic, { t: 'state', from: sess.id, s: b.latest, ev: evs, spd: b.speed || 1, rev: b.hostSpeedRev || 0, ts: Date.now() });
  }

  function hostSettleGroup(b, ownerId, reason) {
    var sess = b.session;
    if (!sess.settled) sess.settled = {};
    if (sess.settled[ownerId]) return null;
    sess.settled[ownerId] = true;
    var ids = [];
    b.sim.players.forEach(function (p) { if ((p.owner || p.id) === ownerId) ids.push(p.id); });
    var reward = b.sim.settlePve(ids, 0.2);
    var summary = { wave: b.sim.wave, totalMinions: reward.totalMinions, infinite: !!reward.infinite };
    var msg = { t: 'settled', from: sess.id, to: ownerId, reason: reason, reward: reward, config: b.config, summary: summary, ts: Date.now() };
    if (ownerId === sess.id) {
      if (!b.settled) {
        b.settled = true; b.finished = true; b.paused = true;
        var localReward = applyRebirthToReward(Object.assign({}, reward));
        var newItems = applyRewardToSave(localReward, reason);
        SFX(reason === 'victory' ? 'win' : 'lose');
        showSettlementModal({
          reason: reason, reward: localReward, config: b.config, online: true, newItems: newItems, summary: summary,
          simWave: b.sim.wave, simWaves: b.config && b.config.infinite ? '∞' : (b.config && b.config.waves)
        });
      }
    } else if (sess.client && sess.client.isOpen() && sess.roomTopic) {
      if (!sess.settleMsgs) sess.settleMsgs = {};
      sess.settleMsgs[ownerId] = msg;
      sess.client.publish(sess.roomTopic, msg, 1);
    }
    return msg;
  }

  function hostCheckOutcome(b) {
    var sess = b.session;
    if (!sess || sess.closed || b.finished || b.settled) return;
    if (sess.mode === 'pvp') {
      if (b._endSent || b.sim.status !== 'ended') return;
      b._endSent = true;
      var winnerId = b.sim.winnerId;
      var players = b.sim.players.map(function (p) {
        return { id: p.id, name: p.name, kills: p.kills, deaths: p.deaths, damageDealt: Math.round(p.damageDealt || 0) };
      });
      var msg = {
        t: 'end', from: sess.id, to: sess.guestId, you: sess.guestId, win: winnerId === sess.guestId, winnerId: winnerId,
        reason: b.sim.endReason || 'end', duration: Math.round(b.sim.t), players: players, ts: Date.now()
      };
      flushHostState(b);
      sess.endMsg = msg;
      if (sess.client && sess.client.isOpen()) sess.client.publish(sess.roomTopic, msg, 1);
      applyPvpResult(b, { you: sess.id, win: winnerId === sess.id, winnerId: winnerId, reason: b.sim.endReason || 'end', duration: msg.duration, players: players });
      return;
    }
    var groups = {};
    b.sim.players.forEach(function (p) { var own = p.owner || p.id; (groups[own] = groups[own] || []).push(p); });
    function dead(own) {
      var g = groups[own] || [];
      return g.length > 0 && g.every(function (p) { return !p.alive || p.left; });
    }
    if (b.sim.status === 'ended') {
      var reason = b.sim.endReason === 'victory' ? 'victory' : (b.sim.endReason === 'defeat' ? 'defeat' : 'end');
      flushHostState(b);
      hostSettleGroup(b, sess.id, reason);
      if (sess.guestId && !sess.settled[sess.guestId]) hostSettleGroup(b, sess.guestId, reason);
      b.finished = true;
      return;
    }
    if (sess.guestId && !sess.guestGone && dead(sess.guestId)) {
      hostSettleGroup(b, sess.guestId, 'dead');
      groups[sess.guestId].forEach(function (p) { if (!p.left) b.sim.removePlayer(p.id, 'dead'); });
      sess.guestGone = true;
      b.pendingEvs = (b.pendingEvs || []).concat(b.sim.drainEvents());
      flushHostState(b);
    }
    if (dead(sess.id)) {
      hostSettleGroup(b, sess.id, 'defeat');
      if (sess.guestId && !sess.settled[sess.guestId]) hostSettleGroup(b, sess.guestId, 'end');
      b.finished = true;
    }
  }

  function hostStep(b, dt) {
    var sess = b.session;
    b.acc = (b.acc || 0) + dt;
    var mv = readMove();
    var useSkill = !!b.input.skillQueued, useSkill2 = !!b.input.skill2Queued;
    var steps = 0, STEP = 1 / 30;
    while (b.acc >= STEP && steps < 6) {
      var snap = b.sim.snapshot(false);
      var ctrl = syncControlled(b, snap.players);
      if (ctrl) b.sim.setInput(ctrl.id, { mx: mv.mx, my: mv.my, skill: useSkill && steps === 0, skill2: useSkill2 && steps === 0 });
      if (steps === 0) { if (useSkill) b.input.skillQueued = false; if (useSkill2) b.input.skill2Queued = false; }
      if (sess.guestInput) {
        var gi = sess.guestInput; sess.guestInput = null;
        var gp = b.sim.getPlayer(gi.pid);
        if (gp && (gp.owner || gp.id) === sess.guestId && !sess.guestGone) {
          b.sim.setInput(gi.pid, { mx: gi.mx, my: gi.my, skill: !!gi.skill, skill2: !!gi.skill2 });
        }
      }
      b.sim.update(STEP);
      b.acc -= STEP; steps++;
      var evs = b.sim.drainEvents();
      if (evs.length) { b.pendingEvs = (b.pendingEvs || []).concat(evs); handleBattleEvents(b, evs); }
      if (b.sim.status !== 'running') break;
    }
    if (steps >= 6) b.acc = 0;
    b.latest = b.sim.snapshot(false);
    var now = performance.now();
    if (!b.lastBroadcast || now - b.lastBroadcast >= 66) flushHostState(b);
    if (sess.guestId && !sess.guestGone && sess.lastGuestSeen && Date.now() - sess.lastGuestSeen > 12000) {
      handlePeerLeave(sess, { t: 'leave', from: sess.guestId, reason: 'timeout' });
    }
    hostCheckOutcome(b);
  }

  function hostResendCritical(sess) {
    if (!sess || !sess.guestId || !sess.client || !sess.client.isOpen() || !sess.roomTopic) return;
    if (sess.mode === 'pvp') {
      if (sess.endMsg) sess.client.publish(sess.roomTopic, sess.endMsg, 1);
      return;
    }
    var msg = sess.settleMsgs && sess.settleMsgs[sess.guestId];
    if (msg) sess.client.publish(sess.roomTopic, msg, 1);
  }

  function handlePeerLeave(sess, m) {
    if (sess.phase === 'matched' && !sess.isHost) { cancelMatch(sess); toast('房主已离开', 'warn'); return; }
    if (sess.phase === 'matched' && sess.isHost) { cancelMatch(sess); toast('对方已取消匹配', 'warn'); return; }
    if (sess.phase !== 'battle') return;
    if (sess.guestGone) { hostResendCritical(sess); return; }
    sess.guestGone = true;
    var b = battle && battle.session === sess ? battle : null;
    if (!b || b.finished || b.settled) {
      // 房主已结算/已出结果但访客仍在等待：重发缓存的结算结果（可能上一条 QoS0 丢了）
      hostResendCritical(sess);
      if (!b || b.finished || b.settled) return;
    }
    if (sess.mode === 'pvp') {
      var gp = b.sim.players.find(function (p) { return (p.owner || p.id) === sess.guestId; });
      if (gp && !gp.left) b.sim.removePlayer(gp.id, 'exit');
      hostCheckOutcome(b);
    } else {
      hostSettleGroup(b, sess.guestId, 'exit');
      var gids = b.sim.players.filter(function (p) { return (p.owner || p.id) === sess.guestId && !p.left; }).map(function (p) { return p.id; });
      gids.forEach(function (id) { b.sim.removePlayer(id, 'left'); });
      b.pendingEvs = (b.pendingEvs || []).concat(b.sim.drainEvents());
      if (!b.finished) { b.latest = b.sim.snapshot(false); flushHostState(b); }
    }
  }

  function onNetState(b, m) {
    if (!m || !m.s) return;
    b.target = m.s; b.lastStateRecv = performance.now();
    if (m.rev != null) b.hostSpeedRev = m.rev;
    if (m.spd) {
      var spd = clampSpeed(m.spd);
      b.hostSpeed = spd;
      var pend = b.speedPending;
      if (pend) {
        if (pend.spd === spd) { b.speedPending = null; b.remoteSpeed = spd; }
        else if ((m.rev || 0) > (pend.baseRev || 0) || performance.now() > pend.until || performance.now() - (pend.startedAt || 0) > 800) {
          // 房主速度版本更新（房主已手动切换）或等待超时：以房主权威速度为准
          b.speedPending = null; b.remoteSpeed = spd;
        }
      } else {
        b.remoteSpeed = spd;
      }
    }
    if (!b.viewReady) { b.view = cloneState(m.s); b.viewReady = true; }
    var evs = m.ev || [];
    if (evs.length) handleBattleEvents(b, evs);
  }

  function onNetSettled(b, m) {
    if (!b || b.settled) return;
    b.settled = true; b.finished = true; b.paused = true;
    var reward = Object.assign({ gold: 0, equips: [], materials: [], minionKills: 0, bossKills: 0 }, m.reward || {});
    applyRebirthToReward(reward);
    var reason = m.reason || 'end';
    if (m.config) b.config = m.config;
    var newItems = applyRewardToSave(reward, reason);
    SFX(reason === 'victory' ? 'win' : 'lose');
    showSettlementModal({
      reason: reason, reward: reward, config: b.config, online: true, newItems: newItems, summary: m.summary,
      simWave: (m.summary && m.summary.wave) || 0, simWaves: b.config && b.config.infinite ? '∞' : (b.config && b.config.waves)
    });
  }

  function applyPvpResult(b, m) {
    if (!b || b._pvpResultShown) return;
    b._pvpResultShown = true; b.finished = true; b.paused = true;
    if (m.win) { save.stats.pvpWins = (save.stats.pvpWins || 0) + 1; saveNow(); }
    SFX(m.win ? 'win' : 'lose');
    showPvpResultModal(b, m);
  }
  function onNetEnd(b, m) {
    if (!b || b.finished) return;
    applyPvpResult(b, m);
  }

  function handleBattleDisconnect(sess, msg) {
    var b = battle; if (!b || b.session !== sess) return;
    if (b.finished || b.settled) return;
    b.finished = true; b.paused = true;
    SFX('lose');
    var html =
      '<div class="modal-head"><div><h3>📡 连接已断开</h3><p>' + esc(msg || '与公共联机中继的连接中断') + '</p></div></div>' +
      '<div class="conn-error">联机对局由房主浏览器权威结算，断线后本局无法结算奖励。你可以返回主页重新匹配，或玩单机 PVE。</div>' +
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
      var simSpeed = (b.type === 'single' || b.type === 'host') ? (b.speed || 1) : 1;
      if (b.type === 'single') singleStep(b, dt * simSpeed);
      else if (b.type === 'host') hostStep(b, dt * simSpeed);
      else guestStep(b, dt);
    } else {
      b.acc = 0;
    }

    if (b.type === 'single') {
      b.latest = b.sim.snapshot(false);
      if (b.sim.status === 'ended' && !b.settled) {
        if (!b.pendingSettleAt) b.pendingSettleAt = performance.now() + 650;
        if (performance.now() >= b.pendingSettleAt) settleSingle(b, b.sim.endReason || 'defeat');
      }
    } else if (b.type === 'host') {
      if (!b.latest) b.latest = b.sim.snapshot(false);
    } else {
      var st = b.target || b.view;
      updateBattleHud(b, st);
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
    updateBattleHud(b, b.latest);
    b.renderer.draw(b.latest, dt, { myId: b.myId, mode: b.mode });
    b.raf = requestAnimationFrame(battleFrame);
  }

  function singleStep(b, dt) {
    b.acc = (b.acc || 0) + dt;
    var mv = readMove();
    var useSkill = !!b.input.skillQueued, useSkill2 = !!b.input.skill2Queued;
    var steps = 0, STEP = 1 / 60;
    while (b.acc >= STEP && steps < 8) {
      var ctrl = syncControlled(b, b.latest ? b.latest.players : b.sim.snapshot(false).players);
      var pid = ctrl ? ctrl.id : b.controlledId;
      b.sim.setInput(pid, { mx: mv.mx, my: mv.my, skill: useSkill && steps === 0, skill2: useSkill2 && steps === 0 });
      if (useSkill) b.input.skillQueued = false;
      if (useSkill2) b.input.skill2Queued = false;
      b.sim.update(STEP);
      b.acc -= STEP; steps++;
      if (b.sim.status !== 'running') break;
    }
    if (steps >= 8) b.acc = 0;
    var evs = b.sim.drainEvents();
    if (evs.length) handleBattleEvents(b, evs);
  }

  function guestStep(b, dt) {
    if (b.exiting) return;
    var sess = b.session;
    var mv = readMove();
    var skill = !!b.input.skillQueued, skill2 = !!b.input.skill2Queued;
    var stPlayers = (b.target && b.target.players) || [];
    if (stPlayers.length) syncControlled(b, stPlayers);
    var now = performance.now();
    var changed = Math.abs(mv.mx - b.lastMx) > 0.02 || Math.abs(mv.my - b.lastMy) > 0.02;
    if (now - b.lastSendAt > 45 || changed || skill || skill2) {
      b.lastSendAt = now; b.lastMx = mv.mx; b.lastMy = mv.my;
      if (sess.client && sess.client.isOpen() && sess.roomTopic) {
        sess.client.publish(sess.roomTopic, {
          t: 'input', from: sess.id, pid: b.controlledId, mx: +mv.mx.toFixed(3), my: +mv.my.toFixed(3), skill: skill, skill2: skill2
        });
      }
      if (skill) b.input.skillQueued = false;
      if (skill2) b.input.skill2Queued = false;
    }
    if (b.speedPending) {
      var pend = b.speedPending;
      if (now > pend.until) {
        b.speedPending = null;
        b.remoteSpeed = b.hostSpeed || 1;
      } else if (now - (pend.sentAt || 0) > 450) {
        pend.sentAt = now;
        if (sess.client && sess.client.isOpen() && sess.roomTopic) {
          sess.client.publish(sess.roomTopic, { t: 'speed', from: sess.id, spd: pend.spd, baseRev: pend.baseRev != null ? pend.baseRev : (b.hostSpeedRev || 0), ts: Date.now() });
        }
      }
    }
    if (b.lastStateRecv && now - b.lastStateRecv > 9000 && !b.finished) handleBattleDisconnect(sess, '房主连接已超时');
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

  function updateSkillBtn(btn, nameEl, cdEl, name, me, scd, timer) {
    if (!btn || !nameEl || !cdEl) return;
    if (nameEl.textContent !== name) nameEl.textContent = name;
    var ratio = 0, text = '就绪';
    if (me && me.alive) {
      ratio = clamp((timer || 0) / (scd || 1), 0, 1);
      text = (timer || 0) > 0.05 ? Math.ceil(timer) + 's' : '就绪';
    } else { text = '—'; }
    btn.style.setProperty('--cd', ratio.toFixed(3));
    btn.classList.toggle('cooling', ratio > 0.02);
    btn.classList.toggle('ready', ratio <= 0.02 && !!(me && me.alive));
    if (cdEl.textContent !== text) cdEl.textContent = text;
  }

  function updateBattleHud(b, st) {
    if (!st || !b.dom) return;
    var me = (st.players || []).find(function (p) { return p.id === b.myId; });
    var isPvp = st.mode === 'pvp';
    var online = b.type === 'host' || b.type === 'guest' || b.type === 'net';
    // 副标题
    var sub = '';
    var isBossRush = !!(b.config && b.config.bossRush);
    if (isPvp) {
      sub = '先拿 ' + (st.pvp ? st.pvp.target : 3) + ' 杀获胜 · 剩余 ' + Math.ceil(st.pvp ? st.pvp.timeLeft : 0) + ' 秒';
    } else if (isBossRush) {
      var bt = b.config.bossCount || 5;
      sub = '第 ' + Math.min(st.wave || 1, bt) + '/' + bt + ' 个 BOSS · 已击败 ' + (st.bossKills || 0) + '/' + bt + (st.waveDelay > 0 ? ' · 准备中' : '');
    } else if (st.infinite) {
      if (st.phase === 'boss') sub = '👑 BOSS 战 · 第 ' + st.wave + ' 波（无尽）';
      else sub = '无尽 · 第 ' + (st.wave || 1) + ' 波 · 小兵 ' + (st.minionKills || 0) + (st.waveDelay > 0 ? ' · 下一波准备中' : '');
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
      var opp = (st.players || []).find(function (p) { return (p.owner || p.id) !== b.ownerId && p.id !== b.myId; });
      scoreText = '你 ' + meKills + ' : ' + (opp ? (opp.kills || 0) : 0) + ' 对手';
    } else if (isBossRush) {
      var btGold = finalGoldFor(b.config.clearGold || 350, 1);
      var btKills = st.bossKills || 0, btTotal = b.config.bossCount || 5;
      scoreText = '通关 +' + btGold + ' 金币' + (btKills >= btTotal ? '（已通关）' : '') + (rebirthCount() > 0 ? ' · 重生' + rebirthMultLabel() : '');
    } else if (online) {
      scoreText = '金币 +' + finalGoldFor(st.minionKills || 0, 0.2) + '（×0.2' + (rebirthCount() > 0 ? ' · 重生' + rebirthMultLabel() : '') + '）';
    } else {
      scoreText = '金币 +' + finalGoldFor(st.minionKills || 0, 1) + (rebirthCount() > 0 ? '（重生' + rebirthMultLabel() + '）' : '');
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
    updateSpeedBtn(b);

    // 队伍条
    var teamHtml = (st.players || []).map(function (p) {
      var sameTeam = (p.owner || p.id) === b.ownerId;
      var cls = p.id === b.myId ? 'me' : (isPvp ? 'opp' : (sameTeam ? 'me' : 'opp'));
      if (!p.alive) cls += ' dead';
      var nm = p.id === b.myId ? '你' : p.name;
      // 队伍条空间有限：长名角色使用简短显示名（完整名称仍显示在角色卡 / 英雄预览）
      if (nm && nm.indexOf('尸变剑士') === 0) nm = '尸变剑士';
      return '<span class="team-pill ' + cls + '">' + esc(nm) + ' ' + p.hp + '/' + p.maxHp + '</span>';
    }).join('');
    if (teamHtml !== b._teamHtml) { b._teamHtml = teamHtml; b.dom.team.innerHTML = teamHtml; }

    // 技能冷却（技能1 + 雪人技能2）
    var c = Core.CHARACTERS[me ? me.charId : b.myCharId] || Core.CHARACTERS.archer;
    updateSkillBtn(b.dom.skillBtn, b.dom.skillName, b.dom.skillCd, c.skillName, me, me ? (me.skillCd || c.skillCd) : c.skillCd, me ? (me.skillTimer || 0) : 0);
    if (b.dom.skill2Btn) {
      if (c.skill2Name) {
        b.dom.skill2Btn.classList.remove('hidden');
        updateSkillBtn(b.dom.skill2Btn, b.dom.skill2Name, b.dom.skill2Cd, c.skill2Name, me, me ? (me.skill2Cd || c.skill2Cd || 10) : (c.skill2Cd || 10), me ? (me.skill2Timer || 0) : 0);
      } else {
        b.dom.skill2Btn.classList.add('hidden');
      }
    }

    // PVP 复活提示
    if (isPvp && me && !me.alive && me.respawnTimer > 0) {
      b.dom.respawn.classList.remove('hidden');
      b.dom.respawn.textContent = '你已倒下 · ' + me.respawnTimer.toFixed(1) + ' 秒后复活';
    } else {
      b.dom.respawn.classList.add('hidden');
    }
  }

  /* ---------------- 退出 / 结算 ---------------- */
  function sendGuestLeave(b, reason) {
    if (!b || !b.session) return;
    var msg = { t: 'leave', from: b.session.id, reason: reason || 'exit' };
    function send() {
      if (!battle || battle !== b || b.settled || b.finished) return;
      var sess = b.session;
      if (sess && sess.client && sess.client.isOpen() && sess.roomTopic) sess.client.publish(sess.roomTopic, msg, 1);
    }
    send();
    setTimeout(send, 1700);
    setTimeout(send, 3400);
    setTimeout(send, 5100);
  }

  function onExitBattle() {
    var b = battle; if (!b || b.finished || b.settled || b.exiting) return;
    if (modalOpen()) return;
    if (b.type === 'single') {
      var rewardNow = b.sim.settlePve(singleTeamIds(b), 1);
      var goldNow = finalGoldFor(rewardNow.baseGold, 1);
      b.paused = true; b.acc = 0;
      showConfirmModal({
        title: '退出并结算？',
        desc: '当前已击杀 ' + b.sim.minionKills + ' 只小兵，可结算金币 +' + goldNow + (rebirthCount() > 0 ? '（基础 ' + rewardNow.baseGold + ' × 重生' + rebirthMultLabel() + '）' : '') + (rewardNow.equips.length ? '，BOSS 装备 ' + rewardNow.equips.length + ' 件' : '') + '。退出后本局结束。',
        okText: '退出并结算', cancelText: '继续战斗',
        onOk: function () { closeModal(); settleSingle(b, 'exit'); },
        onCancel: function () { closeModal(); b.paused = false; b.lastTs = 0; }
      });
    } else if (b.mode === 'pve') {
      b.paused = true; b.acc = 0;
      var isHost = b.type === 'host';
      showConfirmModal({
        title: '退出并结算？',
        desc: '联机 PVE 奖励 ×0.2：金币按当前击杀的 20% 结算，再乘你的重生金币倍率' + rebirthMultLabel() + '；BOSS 装备按 20% 概率保留。' + (isHost ? '退出后队友也会按当前进度结算并结束本局。' : '退出后队友可以继续战斗。'),
        okText: '退出并结算', cancelText: '继续战斗',
        onOk: function () {
          closeModal(); b.paused = false; b.lastTs = 0; b.exiting = true;
          if (isHost) {
            hostSettleGroup(b, b.session.id, 'exit');
            if (b.session.guestId && !b.session.settled[b.session.guestId]) hostSettleGroup(b, b.session.guestId, 'end');
            b.finished = true;
          } else {
            sendGuestLeave(b, 'exit');
            battleToast('正在结算奖励…', '', 2200);
            setTimeout(function () {
              if (battle === b && !b.settled && !b.finished) {
                handleBattleDisconnect(b.session, '房主没有响应，无法结算');
              }
            }, 7000);
          }
        },
        onCancel: function () { closeModal(); b.paused = false; b.lastTs = 0; }
      });
    } else {
      b.paused = true; b.acc = 0;
      var hostPvp = b.type === 'host';
      showConfirmModal({
        title: '认输并退出？',
        desc: 'PVP 随机匹配中退出将直接判负，对手获胜。',
        okText: '认输退出', cancelText: '继续战斗',
        onOk: function () {
          closeModal(); b.paused = false; b.lastTs = 0; b.exiting = true;
          if (hostPvp) {
            var hp = b.sim.players.find(function (p) { return (p.owner || p.id) === b.session.id; });
            if (hp && !hp.left) b.sim.removePlayer(hp.id, 'exit');
          } else {
            sendGuestLeave(b, 'exit');
            battleToast('已认输，等待结算…', 'warn', 2000);
            setTimeout(function () {
              if (battle === b && !b.finished && !b._pvpResultShown) {
                handleBattleDisconnect(b.session, '房主没有响应，无法结算');
              }
            }, 7000);
          }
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
      dead: { icon: '💀', cls: 'lose', title: '你的小队已倒下', sub: '队友仍在战斗，你的奖励已单独结算' },
      exit: { icon: '🚪', cls: '', title: '已退出并结算', sub: '已按当前进度结算本局奖励' },
      end: { icon: '🏁', cls: '', title: '对局已结算', sub: '本局奖励已入账' }
    }[reason] || { icon: '🏁', cls: '', title: '结算完成', sub: '' };
    var isBossRush = !!(cfg.bossRush || reward.bossRush);
    var bossTotal = cfg.bossCount || reward.bossTotal || 5;
    if (isBossRush) {
      if (reason === 'victory') meta.sub = '已击败全部 ' + bossTotal + ' 个 BOSS，350 金币通关奖励已入账';
      else if (reason === 'defeat') meta.sub = '倒在了第 ' + Math.min(o.simWave || 1, bossTotal) + '/' + bossTotal + ' 个 BOSS，未通关不发放 350 金币奖励';
      else if (reason === 'exit') meta.sub = '中途退出 BOSS挑战，未通关不发放 350 金币奖励';
    } else if (reason === 'defeat' && o.simWave) meta.sub = '倒在了第 ' + o.simWave + '/' + (o.simWaves || '?') + ' 波，已获得的奖励照常结算';
    var titlePrefix = online ? '联机 PVE' : '单机 PVE';
    var subLine = titlePrefix + ' · ' + (cfg.label || '自定义') + (reward.infinite ? ' · 无尽模式' : '') + ' · 击杀小兵 ' + (reward.minionKills != null ? reward.minionKills : 0) + (reward.totalMinions ? '/' + reward.totalMinions : '') + ' · BOSS ' + (reward.bossKills || 0);
    if (isBossRush) subLine = '单机 PVE · BOSS挑战 · 击败 BOSS ' + (reward.bossKills || 0) + '/' + bossTotal + (reward.clearBonus ? ' · 通关奖励 +350 金币' : ' · 未获得 350 金币通关奖励');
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
      var modeGold = reward.modeGold != null ? reward.modeGold : Math.floor(base * 0.2 + 1e-9);
      math = '<div class="settle-math">联机 PVE 奖励 ×0.2：小兵 ' + base + ' 只 × 0.2 → 基础金币 ' + modeGold +
        (reward.rebirthMult && reward.rebirthMult > 1 ? '，再 × 重生倍率 ' + rebirthMultLabel(reward.rebirthMult) + ' → 金币 <b>' + (reward.gold || 0) + '</b>' : ' → 金币 <b>' + (reward.gold || 0) + '</b>') +
        '（向下取整）；BOSS 装备每件按 20% 概率保留' + (reward.dropsLost > 0 ? '，本次有 ' + reward.dropsLost + ' 件未保留' : '') + '。</div>';
    } else if (isBossRush) {
      var clear = reward.clearBonus || 0;
      if (reward.rebirthMult && reward.rebirthMult > 1) {
        math = '<div class="settle-math">BOSS挑战：' + (clear ? '通关奖励 ' + clear + ' 金币 × 重生倍率 ' + rebirthMultLabel(reward.rebirthMult) + ' → 金币 <b>' + (reward.gold || 0) + '</b>（向下取整）' : '未击败全部 ' + bossTotal + ' 个 BOSS，不发放 350 金币通关奖励') + '；已击败 BOSS 掉落的装备照常结算。</div>';
      } else {
        math = '<div class="settle-math">' + (clear ? 'BOSS挑战通关奖励 350 金币已全额发放（×1）；5 个 BOSS 的装备掉落照常进入背包。' : '未击败全部 ' + bossTotal + ' 个 BOSS，不发放 350 金币通关奖励；已击败 BOSS 掉落的装备照常结算。') + '</div>';
      }
    } else {
      if (reward.rebirthMult && reward.rebirthMult > 1) {
        math = '<div class="settle-math">单机 PVE：基础金币 ' + (reward.modeGold != null ? reward.modeGold : (reward.gold || 0)) + ' × 重生倍率 ' + rebirthMultLabel(reward.rebirthMult) + ' → 金币 <b>' + (reward.gold || 0) + '</b>（向下取整）；击杀、阵亡或主动退出都会保留已获得的奖励。</div>';
      } else {
        math = '<div class="settle-math">单机 PVE 奖励全额结算（×1）：1 小兵 = 1 金币；击杀、阵亡或主动退出都会保留已获得的奖励。</div>';
      }
    }
    var mats = reward.materials || [];
    var matHtml;
    if (mats.length) {
      matHtml = mats.map(function (mm) {
        var mname = mm.material || '装甲';
        var hint = mname === '黑暗半固体' ? '已放入材料，可用于解锁「尸变剑士1.0 ASD 研究体」（×1）或「尸变剑士1.2 PRO」（×2）' : '已放入材料，可用于解锁「盔甲」';
        var mcol = mname === '黑暗半固体' ? '#c7a6ff' : '#9fe8ff';
        return '<div class="reward-item"><span class="reward-val" style="color:' + mcol + '">+' + (mm.amount || 1) + ' ' + esc(mname) + '</span><span style="font-size:11.5px;color:var(--muted)">' + hint + '</span></div>';
      }).join('');
    } else {
      matHtml = '<span class="reward-val dim">' + ((reward.bossKills || 0) > 0 ? '本局 BOSS 未掉落（装甲 25% / 黑暗半固体 45%）' : '未击败 BOSS，无材料掉落') + '</span>';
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
        '<div class="reward-row"><div class="reward-ico">🪙</div><div class="reward-main"><div class="reward-label">' + (isBossRush ? '金币（BOSS挑战通关奖励 350 金币' + (reward.rebirthMult && reward.rebirthMult > 1 ? ' · 重生倍率 ' + rebirthMultLabel(reward.rebirthMult) : '') + '）' : '金币（1 小兵 = 1 金币' + (reward.rebirthMult && reward.rebirthMult > 1 ? ' · 重生倍率 ' + rebirthMultLabel(reward.rebirthMult) : '') + '）') + '</div><div class="reward-val gold">+' + (reward.gold || 0) + ' 金币</div></div></div>' +
        '<div class="reward-row"><div class="reward-ico">⚔️</div><div class="reward-main"><div class="reward-label">BOSS 装备</div>' + equipHtml + '</div></div>' +
        '<div class="reward-row"><div class="reward-ico">🧩</div><div class="reward-main"><div class="reward-label">BOSS 材料（25% 掉「装甲」×1 · 45% 掉「黑暗半固体」×1）</div>' + matHtml + '</div></div>' +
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
        '<p class="settle-sub">联机 PVP · 1v1 · 公共免费中继随机匹配</p>' +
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
    var matKeys = Object.keys(save.materials || {});
    var matTotal = 0; matKeys.forEach(function (k) { matTotal += Math.max(0, Number(save.materials[k]) || 0); });
    html += '<div class="inv-meta">' +
      '<div class="ms-item">金币<b>' + save.gold + '</b></div>' +
      '<div class="ms-item">装甲<b>' + ((save.materials || {})['装甲'] || 0) + ' 个</b></div>' +
      '<div class="ms-item">黑暗半固体<b>' + ((save.materials || {})['黑暗半固体'] || 0) + ' 个</b></div>' +
      '<div class="ms-item">装备<b>' + save.equipment.length + ' 件</b></div>' +
      '<div class="ms-item">胜场<b>' + (save.stats.pveWins || 0) + ' PVE / ' + (save.stats.pvpWins || 0) + ' PVP</b></div>' +
      '</div>';
    html += '<div class="inv-section-title">⚔️ 装备（击败大局 BOSS 掉落）</div>';
    if (!items.length) {
      html += '<div class="inv-empty">还没有装备。<br>去「大局」或「无尽」击败第 5 波后的 BOSS，必掉 1 件随机品质装备。<br>联机 PVE 结算时装备按 20% 概率保留。</div>';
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
    html += '<div class="inv-section-title">🧩 材料（击败 BOSS：25% 掉「装甲」×1 · 45% 掉「黑暗半固体」×1，可同时掉落）</div>';
    if (!matKeys.length) {
      html += '<div class="inv-empty">还没有材料。<br>去「大局」或「无尽」击败 BOSS：25% 概率掉「装甲」×1（125 金币 + 装甲×1 解锁「盔甲」）；45% 概率掉「黑暗半固体」×1（450 金币 + 黑暗半固体×1 解锁「尸变剑士1.0 ASD 研究体」；900 金币 + 黑暗半固体×2 解锁「尸变剑士1.2 PRO」）。</div>';
    } else {
      html += '<div class="inv-list">' + matKeys.map(function (k) {
        var meta = k === '黑暗半固体'
          ? { rate: '45%', hint: ' · 解锁「尸变剑士1.0 ASD 研究体」需要 ×1 + 450 金币；解锁「尸变剑士1.2 PRO」需要 ×2 + 900 金币', col: '#c7a6ff' }
          : (k === '装甲' ? { rate: '25%', hint: ' · 解锁「盔甲」需要 装甲×1 + 125 金币', col: '#9fe8ff' } : { rate: '—', hint: '', col: '#9fe8ff' });
        return '<div class="inv-item"><div class="inv-ico">🧩</div><div class="inv-main"><div class="inv-name">' + esc(k) + '<span class="inv-tag" style="color:' + meta.col + '">材料</span></div><div class="inv-stats">BOSS 掉落（' + meta.rate + '）' + meta.hint + '</div></div><div class="reward-val" style="color:' + meta.col + '">×' + save.materials[k] + '</div></div>';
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
   * 新手教程（6 步）
   * ============================================================ */
  var TUTORIAL_STEPS = [
    {
      icon: '🎮',
      title: '操作与目标',
      html: '<ul>' +
        '<li>手机：拖动左下摇杆移动，也可以直接拖动左侧屏幕移动（摇杆被挡住也能走），角色会自动瞄准普攻；右下按钮释放技能。</li>' +
        '<li>电脑：WASD / 方向键移动，空格或 J 放技能 1，Q 或 E 放技能 2。</li>' +
        '<li>单机 PVE 里阵亡，或点「退出并结算」主动离开，都会按当前击杀与进度结算奖励，不会白打。</li>' +
        '<li>战斗界面右上角「⏩」按钮循环切换 <b>1× → 2× → 3× → 4× → 5× → 1×</b>；单机与联机对局内都能用，联机时全房间速度同步。</li>' +
        '</ul>'
    },
    {
      icon: '🧑‍🤝‍🧑',
      title: '出战阵容（上限 ∞）',
      html: '<ul>' +
        '<li>初始阵容容量 2 人，上限 ∞（可无限扩容）。首次扩容 100 金币，之后每次 +100：100、200、300、400…</li>' +
        '<li>点角色卡可切换主战；点「上阵 +1」能把同一名角色反复加入阵容，直到占满容量（比如组一队雪人）。</li>' +
        '<li>阵容里的队友槽位可点 ✕ 单独下阵，主战不会被移除。</li>' +
        '</ul>'
    },
    {
      icon: '🗺️',
      title: '单机模式与奖励',
      html: '<ul>' +
        '<li><b>小局</b>：5 波 × 2 = 10 小兵，没有 BOSS。</li>' +
        '<li><b>大局</b>：5 波 × 4 = 20 小兵，第 5 波后 1 只 BOSS，BOSS 必掉 1 件装备。</li>' +
        '<li><b>无尽·高局</b>（新存档默认）：无限波次，每 5 波 1 只 BOSS，强度持续提升，不会自动通关。</li>' +
        '<li><b>BOSS挑战</b>：连续挑战 5 个 BOSS（无小兵），全部击败通关奖励 <b>350 金币</b>；中途阵亡或退出不发放通关奖励。每天最多挑战 <b>3 次</b>，以开战时消耗 1 次为准，每日 0 点重置。</li>' +
        '<li>1 小兵 = 1 金币；BOSS 必掉 1 件装备，另有 25% 概率掉「装甲」×1（解锁「盔甲」）、45% 概率掉「黑暗半固体」×1（解锁「尸变剑士1.0 ASD 研究体」），两者独立判定、可同时掉落。</li>' +
        '<li>主页「🔥 重生」：首次 500 金币、之后每次 +500，并把当前金币清零；每次重生让金币倍率 +0.5×，无上限。</li>' +
        '</ul>'
    },
    {
      icon: '❄️',
      title: '角色与双技能',
      html: '<ul>' +
        '<li>免费角色：弓箭手（远程）、剑士（均衡）、前锋（近战突击）。</li>' +
        '<li>雪人：100 金币解锁；盔甲：125 金币 + 装甲×1 解锁（装甲由 BOSS 25% 掉落）；熔岩弓箭手：150 金币解锁；尸变剑士1.0 ASD 研究体：450 金币 + 黑暗半固体×1 解锁；<b>尸变剑士1.2 PRO 正式品：900 金币 + 黑暗半固体×2 解锁</b>（黑暗半固体由 BOSS 45% 掉落）。</li>' +
        '<li><b>雪人技能 1「雪球狂砸」</b>：持续 5 秒，每秒 2 发共 10 发雪球，自动砸向周围敌人。</li>' +
        '<li><b>雪人技能 2「极寒暴雪」</b>：召唤暴雪，持续伤害并减速冻结范围内的敌人。</li>' +
        '<li><b>盔甲技能 1「旋劈」</b>：360° 旋转劈砍周围所有敌人并击退（半径 118）。</li>' +
        '<li><b>盔甲技能 2「护盾」</b>：展开护盾持续 5 秒，期间受到的伤害降低 75%。</li>' +
        '<li><b>熔岩弓箭手技能 1「熔岩箭雨」</b>：在目标位置降下半径 105 的熔岩火雨，持续 4.5 秒，每 0.55 秒灼烧一次。</li>' +
        '<li><b>熔岩弓箭手技能 2「熔岩爆裂」</b>：射出熔岩巨弹，命中或飞行结束时爆炸（半径 100），造成 48 点范围伤害并击退。</li>' +
        '<li><b>尸变剑士1.0 ASD 研究体技能 1「腐化回旋斩」</b>：360° 暗蚀斩击（半径 126），造成 46 点伤害并减速 2 秒，回复造成伤害的 25% 生命。</li>' +
        '<li><b>尸变剑士1.0 ASD 研究体技能 2「ASD 暴走」</b>：6 秒内移速 +30%、攻速 +35%，普攻吸取 20% 伤害回血，并立即回复 12% 最大生命。</li>' +
        '<li><b>尸变剑士1.2 PRO 技能 1「血蚀风暴」</b>：360° 血蚀风暴（半径 140），58 点暗蚀伤害并击退、减速 2.4 秒，回复造成伤害的 32% 生命。</li>' +
        '<li><b>尸变剑士1.2 PRO 技能 2「PRO 超频」</b>：起手对 150 范围释放冲击波（玩家眩晕 0.6 秒），随后 8 秒移速 +45%、攻速 +50%、普攻吸血 30%，并立即回复 16% 最大生命。</li>' +
        '</ul>'
    },
    {
      icon: '🎒',
      title: '装备与背包',
      html: '<ul>' +
        '<li>击败大局或无尽的第 5 波 BOSS 必掉 1 件随机品质装备（普通 / 稀有 / 史诗 / 传说），自动进入背包。</li>' +
        '<li>评分更高的新装备会自动装备；也可点右上角「背包」查看属性、手动切换。</li>' +
        '<li>已装备的加成会带入单机与联机对局；联机 PVE 结算时装备按 20% 概率保留。</li>' +
        '</ul>'
    },
    {
      icon: '🌐',
      title: '公共免费联机',
      html: '<ul>' +
        '<li><b>联机 PVE</b>：右上角随机匹配队友，2 人自定义讨伐 BOSS；联机结算奖励 ×0.2，再乘你的重生金币倍率。</li>' +
        '<li><b>匹配 PVP</b>：1v1 随机对战，仅主战出战，先拿 3 杀或 110 秒时间到判定胜负。</li>' +
        '<li>联机走公共免费中继，不需要房间号或内网穿透；对手退出判你胜，自己退出判负。</li>' +
        '<li><b>大厅聊天</b>：主页可直接和在线玩家聊天，显示大厅在线人数；已开启安全审核（拦截违规词、广告联系方式、链接和刷屏），点消息旁 🚫 可举报并屏蔽该玩家（仅本机生效）；进入对局会暂时断开，回到主页自动重连。</li>' +
        '</ul>'
    }
  ];
  function openTutorial(step) {
    step = Math.max(0, Math.min(TUTORIAL_STEPS.length - 1, Number(step) || 0));
    if (!save.tutorialSeen) { save.tutorialSeen = true; saveNow(); }
    var st = TUTORIAL_STEPS[step], last = step === TUTORIAL_STEPS.length - 1;
    var dots = TUTORIAL_STEPS.map(function (_, i) {
      return '<i class="tut-dot' + (i === step ? ' active' : (i < step ? ' done' : '')) + '"></i>';
    }).join('');
    var html =
      '<div class="modal-head"><div><h3>📖 新手教程</h3><p>雪境乱斗 · ' + TUTORIAL_STEPS.length + ' 步快速上手</p></div><button class="modal-close" data-modal-close type="button">✕</button></div>' +
      '<div class="tut-progress"><span id="tutStepLabel">第 ' + (step + 1) + ' / ' + TUTORIAL_STEPS.length + ' 步</span><div class="tut-dots">' + dots + '</div></div>' +
      '<div class="tut-step-card"><div class="tut-icon">' + st.icon + '</div><h4>' + esc(st.title) + '</h4><div class="tut-body">' + st.html + '</div></div>' +
      '<div class="modal-actions tut-actions">' +
        '<button class="btn btn-ghost" id="tutPrev" type="button"' + (step === 0 ? ' disabled' : '') + '>← 上一步</button>' +
        '<button class="btn btn-primary" id="tutNext" type="button">' + (last ? '开始冒险 🚀' : '下一步 →') + '</button>' +
      '</div>';
    openModal(html, { dismissible: true });
    $('tutPrev').addEventListener('click', function () { SFX('click'); openTutorial(step - 1); });
    $('tutNext').addEventListener('click', function () {
      SFX('click');
      if (last) { closeModal(); toast('教程完成，祝你在雪境乱斗里玩得开心 ❄'); return; }
      openTutorial(step + 1);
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
      '<p>' + (isPvp ? '公共免费中继随机匹配一名对手，先拿 3 杀获胜（限时 110 秒）' : '公共免费中继随机匹配队友，房主（客户端 id 较小者）的自定义配置生效，房主浏览器权威计算') + '</p></div><button class="modal-close" data-modal-close type="button">✕</button></div>' +
      '<div class="match-info"><div class="mi-char"><canvas id="matchCharCanvas"></canvas></div><div><b>' + esc(sel.name) + ' · ' + esc(sel.char.name) + '</b><span>' + esc(sel.char.role) + ' · ' + esc(sel.char.skillName) + ' · 装备加成已带入</span><span>' + (isPvp ? 'PVP 1v1 仅主战出战' : '阵容 ' + lineupMembers().length + ' 人全部出战：' + lineupMembers().map(function (r) { return r.name; }).join(' / ')) + '</span></div></div>' +
      '<div class="field"><label>玩家昵称（最多 12 字）</label><input id="matchNameInput" type="text" maxlength="12" value="' + esc(save.name) + '" placeholder="输入昵称"></div>';
    if (isPvp) {
      html += '<div class="cfg-summary"><b>1v1 对决</b>：仅主战角色出战 · 自动攻击最近对手、手动释放技能 · 装备与角色属性生效 · 断线/退出判负 · 先 3 杀获胜。</div>';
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
   * 联机节点状态（公共免费 MQTT 中继探活）
   * ============================================================ */
  function updateServerStatusUI(online, n) {
    var el = $('serverStatus'); if (!el) return;
    el.innerHTML = '<i class="dot ' + (online ? 'online' : 'offline') + '"></i>' + (online ? '公共联机中继在线' + (n != null ? ' · ' + n + ' 人' : '') : '公共中继暂不可用（单机可正常玩）');
  }
  var statusChecking = false;
  function checkServerStatus() {
    if (statusChecking) return;
    statusChecking = true;
    var probe = new Net.MqttClient({
      url: CFG.MQTT_URL || 'wss://broker.emqx.io:8084/mqtt',
      clientId: 'fa_probe_' + Math.random().toString(36).slice(2, 8)
    });
    probe.connect(6000).then(function () {
      statusChecking = false;
      updateServerStatusUI(true, null);
      probe.close();
    }).catch(function () {
      statusChecking = false;
      updateServerStatusUI(false, 0);
      probe.close();
    });
  }

  /* ============================================================
   * 大厅聊天（公共免费 MQTT 中继，主页可见）
   * ============================================================ */
  var CHAT_CACHE_KEY = 'frost_arena_hall_chat_v1';
  var CHAT_BLOCK_KEY = 'frost_arena_chat_block_v1';
  var CHAT_MAX_MSGS = 60, CHAT_MAX_LEN = 60, CHAT_RATE_MS = 1500, CHAT_PRESENCE_TTL = 26000, CHAT_REPEAT_MS = 20000;
  /* 安全审核词表：仅拦截明确的辱骂 / 低俗 / 性相关词，游戏常用词（杀、死、BOSS 等）不误伤 */
  var CHAT_ABUSE_TERMS = [
    '傻逼', '傻b', '傻比', '煞笔', '沙比', '傻叉', '傻屌', '蠢猪', '蠢货', '废物点心', '脑残', '智障', '弱智', '神经病',
    '操你', '草你', '日你', '艹你', '你妈逼', '你妈死', '死妈', '你妈的', '他妈的', '卧槽', '我操', '靠北', '狗日', '狗东西', '畜生', '杂种', '婊子', '贱人', '滚蛋', '去死', '死全家', '全家死',
    '性交', '做爱', '裸聊', '约炮', '嫖娼', '卖淫', '色情', '黄片', '成人视频', '奶子', '鸡巴', '阴茎', '阴道', '自慰', '强奸', '迷奸', '幼女', '萝莉控', '调教', '包养', '一夜情',
    'fuck', 'fucking', 'shit', 'bitch', 'asshole', 'porn', 'pussy', 'whore', 'faggot', 'nigger'
  ];
  function hallChatTopic() { return mqttRoot() + '/hall/chat'; }
  function hallPresenceTopic() { return mqttRoot() + '/hall/presence'; }
  var chat = {
    id: '', seq: 0, client: null, active: false, connected: false, connecting: false,
    msgs: [], seen: {}, users: {}, blocked: {}, lastSentAt: 0, lastSentText: '', lastSentTextAt: 0, lastPresenceAt: 0,
    retryTimer: null, hbTimer: null, retryDelay: 1500, cacheLoaded: false
  };
  function cleanChatText(v) {
    return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, CHAT_MAX_LEN);
  }
  function cleanChatName(v) {
    return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 12) || '玩家';
  }
  function normalizeChatText(s) {
    var t = String(s == null ? '' : s);
    try { t = t.normalize('NFKC'); } catch (e) {}
    t = t.toLowerCase().replace(/[\u200b-\u200f\u202a-\u202e\u2060\ufeff]/g, '');
    return t.replace(/[0@]/g, 'o').replace(/[1!|]/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5|\$/g, 's').replace(/7/g, 't');
  }
  function compactChatText(t) {
    return String(t || '').replace(/[\s\-_.*·~`!@#$%^&()+=|\\\/:;'",，。！？、；：""''（）【】《》<>?_─—]/g, '');
  }
  /* 大厅安全审核：链接 / 联系方式广告 / 辱骂低俗 / 刷屏。返回 {ok, code, reason, text} */
  function moderateChatText(raw) {
    var text = cleanChatText(raw);
    if (!text) return { ok: false, code: 'empty', reason: '消息不能为空', text: '' };
    var low = text;
    try { low = low.normalize('NFKC'); } catch (e) {}
    low = low.toLowerCase().replace(/[\u200b-\u200f\u202a-\u202e\u2060\ufeff]/g, '');
    if (/(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|cn|net|org|top|xyz|tv|cc|me|io|vip|shop|club|site|online|link|info|biz)\b|t\.me\/)/i.test(low)) {
      return { ok: false, code: 'link', reason: '不能发送网址链接', text: text };
    }
    var digitsOnly = low.replace(/[^0-9]/g, '');
    if (/1[3-9]\d{9}/.test(digitsOnly) || /\d{7,}/.test(low)) {
      return { ok: false, code: 'contact', reason: '不能发送手机号、社交账号或广告联系方式', text: text };
    }
    if (/(加我|加下|添加|私聊|私我|联系).{0,5}(微信|vx|v信|weixin|wechat|qq|扣扣|企鹅|群|telegram|tg|飞机)/i.test(low) ||
        /(微信号|vx号|qq号|加群|进群|代练|代充|代打|外挂|卖号|收号|刷金|刷钻|兼职|返利|低价出售|领福利)/i.test(low)) {
      return { ok: false, code: 'contact', reason: '不能发送手机号、社交账号或广告联系方式', text: text };
    }
    var compact = compactChatText(normalizeChatText(low));
    for (var i = 0; i < CHAT_ABUSE_TERMS.length; i++) {
      if (compact.indexOf(CHAT_ABUSE_TERMS[i]) >= 0) {
        return { ok: false, code: 'abuse', reason: '内容包含辱骂或低俗词汇，请文明发言', text: text };
      }
    }
    if (/(.)\1{13,}/.test(low) || /(.{2,6})\1{4,}/.test(compact)) {
      return { ok: false, code: 'spam', reason: '疑似刷屏，请减少重复字符', text: text };
    }
    return { ok: true, code: 'ok', text: text };
  }
  function safeChatName(v) {
    var n = cleanChatName(v);
    return moderateChatText(n).ok ? n : '玩家';
  }
  function chatTimeLabel(ts) {
    var d = new Date(ts);
    return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
  }
  function chatOnlineCount() {
    var now = Date.now(), n = chat.connected ? 1 : 0;
    Object.keys(chat.users).forEach(function (id) {
      if (id !== chat.id && !chat.blocked[id] && now - (chat.users[id].ts || 0) < CHAT_PRESENCE_TTL) n++;
    });
    return n;
  }
  function updateChatStatus() {
    var el = $('chatStatus'); if (!el) return;
    if (chat.connected) {
      el.innerHTML = '<i class="dot online"></i>大厅在线 · ' + chatOnlineCount() + ' 人';
      el.title = '公共大厅聊天已连接';
    } else if (chat.connecting) {
      el.innerHTML = '<i class="dot dot-wait"></i>连接大厅中…';
      el.title = '正在连接公共大厅聊天';
    } else if (chat.active) {
      el.innerHTML = '<i class="dot dot-wait"></i>重连大厅中…';
      el.title = '公共大厅聊天暂时断开，正在自动重连';
    } else {
      el.innerHTML = '<i class="dot offline"></i>大厅未连接';
      el.title = '进入对局时会暂时断开大厅聊天，返回主页自动重连';
    }
    var send = $('chatSendBtn'); if (send) send.disabled = !chat.connected;
    var input = $('chatInput');
    if (input) input.placeholder = chat.connected ? ('以「' + safeChatName(save.name) + '」身份聊天，最多 ' + CHAT_MAX_LEN + ' 字…') : '大厅连接中，稍等片刻即可发言…';
  }
  function renderChatLog() {
    var log = $('chatLog'); if (!log) return;
    log.innerHTML = '';
    if (!chat.msgs.length) {
      var empty = document.createElement('div');
      empty.className = 'chat-empty';
      empty.textContent = '还没有人说话，来打个招呼吧 👋';
      log.appendChild(empty);
      return;
    }
    chat.msgs.forEach(function (m) {
      if (m.sys === 'blocked') {
        var sys = document.createElement('div'); sys.className = 'chat-msg chat-msg-sys';
        var si = document.createElement('span'); si.className = 'chat-sys-ico'; si.textContent = '🛡️';
        var st = document.createElement('span'); st.className = 'chat-sys-text'; st.textContent = m.text;
        sys.appendChild(si); sys.appendChild(st); log.appendChild(sys);
        return;
      }
      var row = document.createElement('div'); row.className = 'chat-msg' + (m.self ? ' self' : '');
      var av = document.createElement('span'); av.className = 'chat-avatar'; av.textContent = (m.name || '玩').slice(0, 1);
      var body = document.createElement('div'); body.className = 'chat-body';
      var meta = document.createElement('div'); meta.className = 'chat-meta';
      var nick = document.createElement('span'); nick.className = 'chat-nick'; nick.textContent = m.name;
      var time = document.createElement('span'); time.className = 'chat-time'; time.textContent = chatTimeLabel(m.ts);
      meta.appendChild(nick); meta.appendChild(time);
      if (!m.self && m.from && m.from !== chat.id) {
        var rb = document.createElement('button'); rb.type = 'button'; rb.className = 'chat-report';
        rb.setAttribute('data-chat-block', m.from); rb.title = '举报并屏蔽该玩家（仅本机生效）'; rb.textContent = '🚫';
        meta.appendChild(rb);
      }
      var text = document.createElement('div'); text.className = 'chat-text'; text.textContent = m.text;
      body.appendChild(meta); body.appendChild(text);
      row.appendChild(av); row.appendChild(body);
      log.appendChild(row);
    });
    log.scrollTop = log.scrollHeight;
  }
  function loadChatBlocked() {
    try {
      var arr = JSON.parse(localStorage.getItem(CHAT_BLOCK_KEY) || '[]');
      if (Array.isArray(arr)) arr.slice(0, 100).forEach(function (id) { if (typeof id === 'string' && id) chat.blocked[id] = 1; });
    } catch (e) {}
  }
  function saveChatBlocked() {
    try { localStorage.setItem(CHAT_BLOCK_KEY, JSON.stringify(Object.keys(chat.blocked).slice(0, 100))); } catch (e) {}
  }
  function chatLoadCache() {
    if (chat.cacheLoaded) return;
    chat.cacheLoaded = true;
    try {
      var raw = localStorage.getItem(CHAT_CACHE_KEY); if (!raw) return;
      var arr = JSON.parse(raw); if (!Array.isArray(arr)) return;
      var now = Date.now();
      chat.msgs = arr.filter(function (m) {
        return m && typeof m.id === 'string' && typeof m.text === 'string' && typeof m.ts === 'number' && now - m.ts < 2 * 60 * 60 * 1000;
      }).map(function (m) {
        return {
          id: m.id.slice(0, 120), name: safeChatName(m.name), text: cleanChatText(m.text), ts: m.ts,
          self: !!m.self, from: (typeof m.from === 'string' ? m.from.slice(0, 80) : '')
        };
      }).filter(function (m) {
        return m.text && moderateChatText(m.text).ok && !(m.from && chat.blocked[m.from]);
      }).slice(-30);
      chat.msgs.forEach(function (m) { chat.seen[m.id] = 1; });
    } catch (e) { chat.msgs = []; }
  }
  function chatSaveCache() {
    try {
      var arr = chat.msgs.filter(function (m) { return !m.sys; }).slice(-30).map(function (m) {
        return { id: m.id, name: m.name, text: m.text, ts: m.ts, self: !!m.self, from: m.from || '' };
      });
      localStorage.setItem(CHAT_CACHE_KEY, JSON.stringify(arr));
    } catch (e) {}
  }
  function addChatMessage(m) {
    if (!m || chat.seen[m.id]) return;
    if (m.from && chat.blocked[m.from]) return;
    if (chat.msgs.length > 400) {
      chat.seen = {};
      chat.msgs.forEach(function (x) { if (!x.sys) chat.seen[x.id] = 1; });
    }
    chat.seen[m.id] = 1;
    chat.msgs.push(m);
    if (chat.msgs.length > CHAT_MAX_MSGS) chat.msgs = chat.msgs.slice(-CHAT_MAX_MSGS);
    chatSaveCache();
    renderChatLog();
  }
  function addChatBlockedNotice() {
    var now = Date.now();
    var last = chat.msgs[chat.msgs.length - 1];
    if (last && last.sys === 'blocked' && now - last.ts < 8000) {
      last.ts = now; renderChatLog(); return;
    }
    chat.msgs.push({ id: 'sys:' + now + ':' + Math.random().toString(36).slice(2, 6), sys: 'blocked', text: '已拦截 1 条未通过安全审核的消息', ts: now, self: false });
    if (chat.msgs.length > CHAT_MAX_MSGS) chat.msgs = chat.msgs.slice(-CHAT_MAX_MSGS);
    renderChatLog();
  }
  function publishChatPresence(joining, force) {
    if (!chat.client || !chat.client.isOpen()) return;
    var now = Date.now();
    if (!joining && !force && now - chat.lastPresenceAt < 3000) return;
    chat.lastPresenceAt = now;
    chat.client.publish(hallPresenceTopic(), { t: 'presence', id: chat.id, name: safeChatName(save.name), ts: now, join: !!joining });
  }
  function handleHallMessage(topic, m) {
    if (!m || typeof m !== 'object') return;
    if (topic === hallChatTopic()) {
      if (m.t !== 'msg' || typeof m.id !== 'string' || typeof m.text !== 'string') return;
      var mid = m.id.slice(0, 120); if (!mid || chat.seen[mid]) return;
      var from = (typeof m.from === 'string' && m.from) ? m.from.slice(0, 80) : '';
      if (from && chat.blocked[from]) { chat.seen[mid] = 1; return; }
      var review = moderateChatText(m.text);
      if (!review.ok) {
        chat.seen[mid] = 1;
        addChatBlockedNotice();
        return;
      }
      addChatMessage({
        id: mid, from: from, name: safeChatName(m.name), text: review.text, ts: Date.now(),
        self: from === chat.id || mid.indexOf(chat.id + ':') === 0
      });
    } else if (topic === hallPresenceTopic()) {
      if (m.t !== 'presence' || typeof m.id !== 'string') return;
      var uid = m.id.slice(0, 80); if (!uid || chat.blocked[uid]) return;
      var now = Date.now();
      if (uid !== chat.id) chat.users[uid] = { name: safeChatName(m.name), ts: now };
      if (m.join && uid !== chat.id) publishChatPresence(false, true);
      updateChatStatus();
    }
  }
  function clearChatTimers() {
    if (chat.retryTimer) { clearTimeout(chat.retryTimer); chat.retryTimer = null; }
    if (chat.hbTimer) { clearInterval(chat.hbTimer); chat.hbTimer = null; }
  }
  function scheduleChatReconnect() {
    if (!chat.active || chat.retryTimer) return;
    var delay = chat.retryDelay;
    chat.retryDelay = Math.min(15000, Math.round(chat.retryDelay * 1.6));
    chat.retryTimer = setTimeout(function () { chat.retryTimer = null; if (chat.active) openHallClient(); }, delay);
  }
  function openHallClient() {
    if (!chat.active || chat.connecting) return;
    if (chat.retryTimer) { clearTimeout(chat.retryTimer); chat.retryTimer = null; }
    chat.connecting = true; chat.connected = false;
    updateChatStatus();
    var client = new Net.MqttClient({
      url: CFG.MQTT_URL || 'wss://broker.emqx.io:8084/mqtt',
      clientId: 'fa_chat_' + chat.id + '_' + Math.random().toString(36).slice(2, 6),
      onMessage: function (topic, m) { if (chat.client === client) handleHallMessage(topic, m); },
      onStatus: function (st) {
        if (chat.client !== client) return;
        if (st === 'closed' || st === 'error') {
          chat.connected = false; chat.connecting = false;
          if (chat.hbTimer) { clearInterval(chat.hbTimer); chat.hbTimer = null; }
          updateChatStatus();
          if (chat.active) scheduleChatReconnect();
        }
      }
    });
    chat.client = client;
    client.connect(9000).then(function () {
      if (chat.client !== client || !chat.active) { try { client.close(); } catch (e) {} return; }
      chat.connected = true; chat.connecting = false; chat.retryDelay = 2000;
      client.subscribe(hallChatTopic());
      client.subscribe(hallPresenceTopic());
      publishChatPresence(true);
      if (chat.hbTimer) clearInterval(chat.hbTimer);
      chat.hbTimer = setInterval(function () {
        if (!chat.connected) return;
        publishChatPresence(false);
        var now = Date.now();
        Object.keys(chat.users).forEach(function (id) { if (now - (chat.users[id].ts || 0) > CHAT_PRESENCE_TTL) delete chat.users[id]; });
        updateChatStatus();
      }, 8000);
      updateChatStatus();
    }).catch(function () {
      if (chat.client !== client) return;
      chat.connected = false; chat.connecting = false;
      try { client.close(); } catch (e) {}
      if (chat.client === client) chat.client = null;
      updateChatStatus();
      if (chat.active) scheduleChatReconnect();
    });
  }
  function startHallChat() {
    if (chat.active) { if (!chat.connected && !chat.connecting) openHallClient(); return; }
    chat.active = true; chat.retryDelay = 1500;
    openHallClient();
  }
  function stopHallChat() {
    chat.active = false; chat.connected = false; chat.connecting = false;
    clearChatTimers();
    var c = chat.client; chat.client = null;
    if (c) { try { c.close(); } catch (e) {} }
    chat.users = {};
    updateChatStatus();
  }
  function sendHallChat() {
    var input = $('chatInput'); if (!input) return;
    if (!cleanChatText(input.value)) { input.value = ''; return; }
    if (!chat.connected || !chat.client || !chat.client.isOpen()) { toast('大厅还没连接好，稍等片刻再发', 'err'); return; }
    var review = moderateChatText(input.value);
    if (!review.ok) {
      SFX('lose');
      toast('🛡️ 安全审核：' + review.reason, 'err');
      return;
    }
    var text = review.text, now = Date.now();
    if (text === chat.lastSentText && now - chat.lastSentTextAt < CHAT_REPEAT_MS) {
      toast('🛡️ 安全审核：请不要重复发送相同内容', 'err');
      return;
    }
    if (now - chat.lastSentAt < CHAT_RATE_MS) { toast('发言太快啦，喘口气再发 😂', 'err'); return; }
    chat.seq = (chat.seq || 0) + 1;
    var mid = chat.id + ':' + chat.seq + ':' + now.toString(36);
    var name = safeChatName(save.name);
    var ok = chat.client.publish(hallChatTopic(), { t: 'msg', id: mid, from: chat.id, name: name, text: text, ts: now, v: 1 });
    if (!ok) { toast('消息发送失败，大厅可能正在重连', 'err'); return; }
    chat.lastSentAt = now; chat.lastSentText = text; chat.lastSentTextAt = now;
    input.value = '';
    addChatMessage({ id: mid, from: chat.id, name: name, text: text, ts: now, self: true });
    SFX('click');
  }
  function initHallChat() {
    chat.id = genClientId();
    loadChatBlocked();
    chatLoadCache();
    renderChatLog();
    var form = $('chatForm');
    if (form) form.addEventListener('submit', function (e) { e.preventDefault(); sendHallChat(); });
    var logEl = $('chatLog');
    if (logEl) logEl.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-chat-block]'); if (!btn) return;
      var sid = btn.getAttribute('data-chat-block'); if (!sid) return;
      chat.blocked[sid] = 1; saveChatBlocked();
      chat.msgs = chat.msgs.filter(function (m) { return m.from !== sid; });
      chatSaveCache(); renderChatLog(); SFX('click');
      updateChatStatus();
      toast('已举报并屏蔽该玩家（仅本机生效）', 'err');
    });
    window.addEventListener('online', function () {
      if (chat.active && !chat.connected && !chat.connecting) { chat.retryDelay = 1500; openHallClient(); }
    });
    startHallChat();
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

    // 兜底移动：直接拖左侧屏幕也能走（摇杆被系统字体放大/注音挤到屏幕外时依然能移动）
    var cv = $('gameCanvas');
    if (!cv) return;
    var oX = 0, oY = 0, cMax = 52, cActive = false;
    cv.addEventListener('pointerdown', function (e) {
      if (!battle || battle.paused || battle.finished) return;
      if (joy.active) return;
      if (e.clientX > (window.innerWidth || 1) * 0.58) return;   // 右半屏留给技能键
      if (e.clientY < (window.innerHeight || 1) * 0.26) return;  // 顶部 HUD 区域不接管
      cActive = true; joy.active = true; joy.id = e.pointerId;
      oX = e.clientX; oY = e.clientY;
      cMax = Math.max(40, Math.min(window.innerWidth || 360, window.innerHeight || 640) * 0.1);
      joy.x = 0; joy.y = 0;
      try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    });
    cv.addEventListener('pointermove', function (e) {
      if (!cActive || !joy.active || e.pointerId !== joy.id) return;
      e.preventDefault();
      var dx = e.clientX - oX, dy = e.clientY - oY, d = Math.hypot(dx, dy);
      var dead = cMax * 0.16;
      if (d <= dead) { joy.x = 0; joy.y = 0; return; }
      var k = Math.min(1, (d - dead) / (cMax - dead));
      joy.x = dx / d * k; joy.y = dy / d * k;
    });
    function cEnd(e) {
      if (!cActive) return;
      if (e && e.pointerId !== undefined && e.pointerId !== joy.id) return;
      cActive = false; joy.active = false; joy.id = null; joy.x = 0; joy.y = 0;
    }
    cv.addEventListener('pointerup', cEnd);
    cv.addEventListener('pointercancel', cEnd);
    cv.addEventListener('lostpointercapture', cEnd);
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
      toast('已定位到单机 PVE：选择小局 / 大局 / 无尽 / BOSS挑战后开始');
    });
    $('btnPveMatch').addEventListener('click', function () { SFX('click'); openMatchModal('pve'); });
    $('btnPvpMatch').addEventListener('click', function () { SFX('click'); openMatchModal('pvp'); });
    $('btnStartPve').addEventListener('click', startSinglePve);
    $('btnOpenBag').addEventListener('click', function () { SFX('click'); openInventory(); });
    $('btnMute').addEventListener('click', function () { save.muted = !save.muted; saveNow(); renderEquip(); if (!save.muted) SFX('click'); toast(save.muted ? '已静音' : '音效已开启'); });

    // 模式卡片
    $('modeCards').addEventListener('click', function (e) {
      var card = e.target.closest('.mode-card'); if (!card) return;
      var m = card.getAttribute('data-mode'); if (m !== 'small' && m !== 'big' && m !== 'endless' && m !== 'bossrush') return;
      save.pveMode = m; saveNow(); SFX('click'); renderModeCards();
      if (m === 'bossrush') { var d = bossRushDailyState(); if (d.remaining <= 0) toast('今日 BOSS挑战次数已用完（每天 3 次，明日 0 点重置）', 'err'); }
    });

    // 阵容扩容 / 阵容 chip
    $('btnExpandLineup').addEventListener('click', function () { expandLineup(); });
    $('lineupChips').addEventListener('click', function (e) {
      var rm = e.target.closest('[data-lineup-remove]');
      if (rm) { e.stopPropagation(); removeLineupAt(rm.getAttribute('data-lineup-remove')); return; }
      var chip = e.target.closest('[data-chip-main]');
      if (chip) { setMainByIndex(chip.getAttribute('data-chip-main')); }
    });

    // 角色卡片
    $('roster').addEventListener('click', function (e) {
      var ub = e.target.closest('[data-unlock]');
      if (ub) { e.stopPropagation(); unlockChar(ub.getAttribute('data-unlock')); return; }
      var lb = e.target.closest('[data-lineup]');
      if (lb) { e.stopPropagation(); toggleLineup(lb.getAttribute('data-lineup')); return; }
      var card = e.target.closest('.char-card'); if (!card) return;
      var id = card.getAttribute('data-id'); var r = getRosterEntry(id); if (!r) return;
      if (r.unlocked) setMainChar(id);
      else unlockChar(id);
    });
    $('roster').addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var card = e.target.closest('.char-card'); if (!card) return;
      e.preventDefault(); card.click();
    });

    // 新手教程 / 重生
    $('btnTutorial').addEventListener('click', function () { SFX('click'); openTutorial(0); });
    $('btnRebirth').addEventListener('click', function () { SFX('click'); onRebirthClick(); });

    // 退出按钮
    $('btnExitBattle').addEventListener('click', function (e) { e.preventDefault(); onExitBattle(); });
    // 技能 / 倍速按钮
    $('btnSkill').addEventListener('pointerdown', function (e) { e.preventDefault(); queueSkill(1); });
    $('btnSkill2').addEventListener('pointerdown', function (e) { e.preventDefault(); queueSkill(2); });
    $('btnSpeed').addEventListener('click', function (e) { e.preventDefault(); toggleBattleSpeed(); });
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
      if (k === ' ' || k === 'j') { e.preventDefault(); if (!e.repeat) queueSkill(1); return; }
      if (k === 'q' || k === 'e') { e.preventDefault(); if (!e.repeat) queueSkill(2); return; }
      if (k === 'w' || k === 'a' || k === 's' || k === 'd' || k === 'arrowup' || k === 'arrowdown' || k === 'arrowleft' || k === 'arrowright') {
        e.preventDefault(); keyState[k] = true;
      }
    });
    window.addEventListener('keyup', function (e) { var k = (e.key || '').toLowerCase(); keyState[k] = false; });
    window.addEventListener('blur', function () { keyState = {}; });

    document.addEventListener('visibilitychange', function () {
      if (battle && battle.type === 'single') autoPauseCheck(battle);
    });

    var fv = $('footerVer');
    if (fv) fv.textContent = 'v' + ((typeof CFG !== 'undefined' && CFG.VERSION) || '2.13.1');
    renderHome();
    initAccount();
    startHomeAnim();
    initHallChat();
    checkServerStatus();
    setInterval(checkServerStatus, 60000);
    setInterval(function () { if (!battle) renderModeCards(); }, 30000);
    if (!save.tutorialSeen) setTimeout(function () { if (!modalOpen() && !battle) openTutorial(0); }, 80);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();