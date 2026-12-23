/* ============================================================
 * 雪境乱斗 · Frost Arena — 共享游戏核心（浏览器 + Node 通用）
 * 单机 PVE / 联机 PVE / 联机 PVP 1v1 全部使用这一套规则
 * ============================================================ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FrostCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var VERSION = '1.0.0';
  var WORLD = { w: 900, h: 600 };
  var PLAYER_RADIUS = 20;
  var ARENA_PAD = 16;

  /* ---------- 角色 ---------- */
  var CHARACTERS = {
    archer: {
      id: 'archer', name: '弓箭手', title: '霜风游侠', role: '远程', free: true,
      color: '#3ddc97', accent: '#0d6b54', hp: 82, speed: 198, atk: 14, atkCd: 0.46, range: 330,
      skillName: '三连箭', skillCd: 7,
      desc: '灵活远程，自动锁定最近敌人射出霜箭。',
      skillDesc: '扇形射出 5 支追踪箭，每支 15 点伤害。'
    },
    swordsman: {
      id: 'swordsman', name: '剑士', title: '冰原剑客', role: '近战', free: true,
      color: '#4da6ff', accent: '#173f86', hp: 118, speed: 184, atk: 22, atkCd: 0.50, range: 80,
      skillName: '旋风斩', skillCd: 8,
      desc: '攻守均衡，近身扇形斩击。',
      skillDesc: '360° 旋风斩，造成 34 点伤害并击退敌人。'
    },
    vanguard: {
      id: 'vanguard', name: '前锋', title: '铁壁先锋', role: '坦克', free: true,
      color: '#ffb347', accent: '#8f420d', hp: 158, speed: 170, atk: 27, atkCd: 0.66, range: 88,
      skillName: '野蛮冲撞', skillCd: 9,
      desc: '高血量前排，攻击自带击退。',
      skillDesc: '向前冲撞 210 距离，造成 30 点伤害并眩晕 0.9 秒。'
    },
    snowman: {
      id: 'snowman', name: '雪人', title: '永冬守卫', role: '控场', free: false,
      color: '#e8f6ff', accent: '#5aa9de', hp: 178, speed: 146, atk: 18, atkCd: 0.80, range: 290,
      skillName: '雪球狂砸', skillCd: 9,
      skill2Name: '极寒暴雪', skill2Cd: 10,
      desc: '100 金币解锁 · 双技能控场：雪球狂砸 + 极寒暴雪。',
      skillDesc: '持续 5 秒在周围凝聚雪球，每秒 2 发自动砸向最近敌人（每发 10 点伤害并减速）。',
      skill2Desc: '在目标处引发暴雪（半径 130），造成 26 点伤害并冻结 1.1 秒。'
    },
    armor: {
      id: 'armor', name: '盔甲', title: '寒铁重卫', role: '重装', free: false,
      color: '#b7c7d6', accent: '#3e5368', hp: 205, speed: 164, atk: 25, atkCd: 0.72, range: 90,
      skillName: '旋劈', skillCd: 8,
      skill2Name: '护盾', skill2Cd: 12,
      desc: '125 金币 + 装甲×1 解锁 · 重装双技能：旋劈 + 护盾。',
      skillDesc: '旋转劈砍周围所有敌人，造成 40 点伤害并击退（半径 118）。',
      skill2Desc: '展开护盾持续 5 秒，期间受到的伤害降低 75%。'
    },
    lava: {
      id: 'lava', name: '熔岩弓箭手', title: '熔火游侠', role: '远程', free: false,
      color: '#ff7a3c', accent: '#8f2c12', hp: 90, speed: 192, atk: 17, atkCd: 0.48, range: 315,
      skillName: '熔岩箭雨', skillCd: 10,
      skill2Name: '熔岩爆裂', skill2Cd: 13,
      desc: '150 金币解锁 · 火焰双技能远程：熔岩箭雨 + 熔岩爆裂。',
      skillDesc: '向最近敌人位置召唤熔岩火雨（半径 105，持续 4.5 秒），每 0.55 秒灼烧范围内敌人一次。',
      skill2Desc: '射出熔岩巨弹，命中或飞行结束时爆炸（半径 100），造成 48 点范围伤害并击退敌人。'
    },
    zombie: {
      id: 'zombie', name: '尸变剑士1.0 ASD 研究体', title: '暗蚀实验体', role: '近战', free: false,
      color: '#9b6dff', accent: '#2c174f', hp: 152, speed: 190, atk: 26, atkCd: 0.50, range: 96,
      skillName: '腐化回旋斩', skillCd: 9,
      skill2Name: 'ASD 暴走', skill2Cd: 16,
      desc: '450 金币 + 黑暗半固体×1 解锁 · 暗蚀双技能近战：腐化回旋斩 + ASD 暴走。',
      skillDesc: '360° 腐化回旋斩（半径 126），造成 46 点暗蚀伤害并减速敌人 2 秒，回复造成伤害的 25% 生命。',
      skill2Desc: '进入 6 秒 ASD 暴走：移速 +30%、攻速 +35%，普攻吸取 20% 伤害转化为生命，并立即回复 12% 最大生命。'
    },
    zombiePro: {
      id: 'zombiePro', name: '尸变剑士1.2 PRO', title: '正式品 · 暗蚀完成体', role: '近战', free: false,
      color: '#b388ff', accent: '#2a0f52', hp: 168, speed: 196, atk: 30, atkCd: 0.46, range: 100,
      skillName: '血蚀风暴', skillCd: 8.5,
      skill2Name: 'PRO 超频', skill2Cd: 15,
      desc: '900 金币 + 黑暗半固体×2 解锁 · 尸变剑士正式品：风暴吸血 + 超频爆发。',
      skillDesc: '360° 血蚀风暴（半径 140），造成 58 点暗蚀伤害并击退、减速 2.4 秒，回复造成伤害的 32% 生命。',
      skill2Desc: '起手对周围 150 范围释放冲击波（眩晕玩家 0.6 秒），随后进入 8 秒 PRO 超频：移速 +45%、攻速 +50%、普攻吸血 30%，并回复 16% 最大生命。'
    }
  };
  var CHAR_ORDER = ['archer', 'swordsman', 'vanguard', 'snowman', 'armor', 'lava', 'zombie', 'zombiePro'];
  var ARCHETYPES = ['archer', 'swordsman', 'vanguard', 'snowman', 'armor', 'lava', 'zombie', 'zombiePro'];

  /* ---------- 装备 ---------- */
  var RARITIES = {
    common: { id: 'common', name: '普通', color: '#b8c7d9', weight: 46 },
    rare: { id: 'rare', name: '精良', color: '#4da6ff', weight: 32 },
    epic: { id: 'epic', name: '史诗', color: '#b07cff', weight: 16 },
    legend: { id: 'legend', name: '传说', color: '#ffcf5c', weight: 6 }
  };
  var RARITY_ORDER = ['common', 'rare', 'epic', 'legend'];
  var EQUIPMENT = [
    { id: 'frost_bow', name: '冰霜短弓', slot: '武器', rarity: 'common', stats: { atkPct: 0.06 } },
    { id: 'snow_armor', name: '雪纹护甲', slot: '护甲', rarity: 'common', stats: { hpFlat: 16 } },
    { id: 'gale_boots', name: '疾风靴', slot: '靴子', rarity: 'common', stats: { spdPct: 0.05 } },
    { id: 'ice_blade', name: '寒铁大剑', slot: '武器', rarity: 'rare', stats: { atkPct: 0.10 } },
    { id: 'aurora_cloak', name: '极光斗篷', slot: '护甲', rarity: 'rare', stats: { hpFlat: 26, spdPct: 0.04 } },
    { id: 'shard_charm', name: '碎冰护符', slot: '饰品', rarity: 'rare', stats: { atkPct: 0.05, cdrPct: 0.06 } },
    { id: 'crystal_crown', name: '冰晶王冠', slot: '饰品', rarity: 'epic', stats: { atkPct: 0.12, cdrPct: 0.08 } },
    { id: 'yeti_heart', name: '雪怪之心', slot: '饰品', rarity: 'epic', stats: { hpFlat: 40, atkPct: 0.06 } },
    { id: 'frostwolf_boots', name: '霜狼战靴', slot: '靴子', rarity: 'epic', stats: { spdPct: 0.10, atkPct: 0.04 } },
    { id: 'aurora_blade', name: '极光圣剑', slot: '武器', rarity: 'legend', stats: { atkPct: 0.18, cdrPct: 0.10 } },
    { id: 'winter_crown', name: '永冬王冠', slot: '饰品', rarity: 'legend', stats: { hpFlat: 60, atkPct: 0.10 } },
    { id: 'frost_armor', name: '雪境战甲', slot: '护甲', rarity: 'legend', stats: { hpFlat: 50, spdPct: 0.08, cdrPct: 0.06 } }
  ];
  var EQUIP_MAP = {};
  EQUIPMENT.forEach(function (e) { EQUIP_MAP[e.id] = e; });

  /* 材料系统：BOSS 死亡时独立判定掉落（可同时掉落多个）：
   * 「装甲」25% 概率 ×1（解锁盔甲）；「黑暗半固体」45% 概率 ×1（解锁尸变剑士1.0 ASD 研究体） */
  var MATERIAL_DROP_RULES = [
    { material: '装甲', chance: 0.25 },
    { material: '黑暗半固体', chance: 0.45 }
  ];
  var MATERIAL_DROP_POOL = MATERIAL_DROP_RULES.map(function (r) { return r.material; });
  var MATERIALS_ENABLED = true;

  /* ---------- PVE 预设 ---------- */
  var PVE_PRESETS = {
    small: {
      id: 'small', label: '小局', waves: 5, perWave: 2, bossEvery: 0, hpMul: 1, dmgMul: 1,
      desc: '5 波 × 2 小兵 = 固定 10 小兵 · 无 BOSS'
    },
    big: {
      id: 'big', label: '大局', waves: 5, perWave: 4, bossEvery: 5, hpMul: 1, dmgMul: 1,
      desc: '5 波 × 4 小兵 = 20 小兵 + 1 BOSS · 5 波一 BOSS'
    },
    endless: {
      id: 'endless', label: '无尽·高局', waves: 0, infinite: true, perWave: 4, bossEvery: 5, hpMul: 1.1, dmgMul: 1.05,
      desc: '无限波次 · 每波 4 小兵起（每 5 波 +1，上限 8）· 每 5 波 1 BOSS · 不联机专属'
    },
    bossrush: {
      id: 'bossrush', label: 'BOSS挑战', waves: 5, perWave: 0, bossEvery: 1, hpMul: 1, dmgMul: 1,
      bossRush: true, bossCount: 5, clearGold: 350,
      desc: '连续挑战 5 个 BOSS（无小兵）· 击败全部 5 个通关获得 350 金币'
    }
  };

  /* ---------- 工具 ---------- */
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function clampInt(v, a, b, d) {
    v = parseInt(v, 10);
    if (!isFinite(v)) v = d;
    return Math.max(a, Math.min(b, v));
  }
  function randRange(rng, a, b) { return a + (b - a) * rng(); }
  function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
  function normAngle(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }
  function makeRng(seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function makeSeed() { return ((Date.now() & 0x7fffffff) ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0; }

  function sanitizePveConfig(cfg) {
    cfg = cfg || {};
    if (cfg.id === 'small') return Object.assign({}, PVE_PRESETS.small);
    if (cfg.id === 'big') return Object.assign({}, PVE_PRESETS.big);
    if (cfg.id === 'endless') return Object.assign({}, PVE_PRESETS.endless);
    if (cfg.id === 'bossrush') return Object.assign({}, PVE_PRESETS.bossrush);
    var waves = clampInt(cfg.waves, 1, 10, 5);
    var perWave = clampInt(cfg.perWave, 1, 8, 4);
    var bossEvery = (cfg.bossEvery === 0 || cfg.bossEvery === false || cfg.bossEvery === '0') ? 0 : 5;
    var hpMul = clamp(Number(cfg.hpMul) || 1, 0.75, 2);
    var dmgMul = clamp(Number(cfg.dmgMul) || 1, 0.75, 2);
    hpMul = Math.round(hpMul * 100) / 100;
    dmgMul = Math.round(dmgMul * 100) / 100;
    return {
      id: 'custom', label: '自定义', waves: waves, perWave: perWave, bossEvery: bossEvery,
      hpMul: hpMul, dmgMul: dmgMul,
      desc: waves + ' 波 × ' + perWave + ' 小兵 = ' + (waves * perWave) + ' 小兵' + (bossEvery ? ' · 每 5 波 1 BOSS' : ' · 无 BOSS')
    };
  }

  function rollRarity(rng) {
    var total = 0; RARITY_ORDER.forEach(function (r) { total += RARITIES[r].weight; });
    var x = rng() * total;
    for (var i = 0; i < RARITY_ORDER.length; i++) {
      x -= RARITIES[RARITY_ORDER[i]].weight;
      if (x <= 0) return RARITY_ORDER[i];
    }
    return 'common';
  }
  function rollEquipment(rng) {
    rng = rng || Math.random;
    var rarity = rollRarity(rng);
    var pool = EQUIPMENT.filter(function (e) { return e.rarity === rarity; });
    var t = pool[Math.floor(rng() * pool.length)] || EQUIPMENT[0];
    return { tplId: t.id, name: t.name, slot: t.slot, rarity: t.rarity, stats: Object.assign({}, t.stats) };
  }
  function bonusesFromEquip(equip) {
    var zero = { atkPct: 0, hpFlat: 0, spdPct: 0, cdrPct: 0 };
    if (!equip || !equip.tplId) return zero;
    var t = EQUIP_MAP[equip.tplId];
    if (!t) return zero;
    var s = Object.assign({}, zero, t.stats);
    return s;
  }
  function sanitizeBonuses(b) {
    b = b || {};
    return {
      atkPct: clamp(Number(b.atkPct) || 0, 0, 0.3),
      hpFlat: clamp(Number(b.hpFlat) || 0, 0, 100),
      spdPct: clamp(Number(b.spdPct) || 0, 0, 0.2),
      cdrPct: clamp(Number(b.cdrPct) || 0, 0, 0.2)
    };
  }
  function equipScore(eq) {
    if (!eq || !eq.stats) return 0;
    var s = eq.stats;
    return (s.atkPct || 0) * 100 + (s.hpFlat || 0) * 0.5 + (s.spdPct || 0) * 70 + (s.cdrPct || 0) * 90;
  }

  /* ============================================================
   * FrostSim — 权威模拟器
   * ============================================================ */
  function FrostSim(opts) {
    opts = opts || {};
    this.version = VERSION;
    this.mode = opts.mode === 'pvp' ? 'pvp' : 'pve';
    this.seed = (opts.seed === undefined || opts.seed === null) ? makeSeed() : (opts.seed >>> 0);
    this.rng = makeRng(this.seed);
    this.world = { w: WORLD.w, h: WORLD.h };
    this.t = 0;
    this.tick = 0;
    this.status = 'running';
    this.endReason = null;
    this.winnerId = null;
    this.nextId = 1;
    this.events = [];
    this.projectiles = [];
    this.hazards = [];
    this.players = [];
    this.enemies = [];
    this.drops = [];
    this.materialsDropped = [];
    this.minionKills = 0;
    this.bossKills = 0;
    this.totalMinionsSpawned = 0;
    this.wave = 0;
    this.phase = 'idle';
    this.waveDelay = 0;
    this.pendingNextWave = false;
    this.pveConfig = null;
    this.pvp = { target: 3, timeLeft: 110, kills: {}, finished: false, hpMul: 1.3 };

    if (this.mode === 'pve') {
      this.pveConfig = sanitizePveConfig(opts.config);
      var team = 0;
      (opts.players || []).forEach(function (pd, i) {
        this._addPlayer(pd, team, i, (opts.players || []).length);
      }, this);
      if (this.players.length === 0) this._addPlayer({ id: 'local', name: '玩家', charId: 'archer' }, 0, 0, 1);
      this.players.forEach(function (p) { this.pvp.kills[p.id] = 0; }, this);
      if (this.status === 'running') {
        this.wave = 1;
        this._spawnWave();
      }
    } else {
      var list = opts.players || [];
      list.slice(0, 2).forEach(function (pd, i) {
        this._addPlayer(pd, i, i, list.length);
        this.pvp.kills[pd.id] = 0;
      }, this);
      if (this.players.length < 2) {
        // 理论不会发生（服务端只配对两人），补齐占位避免崩溃
        var need = 2 - this.players.length;
        for (var i = 0; i < need; i++) {
          var id = 'bot_' + i;
          this._addPlayer({ id: id, name: '对手', charId: 'swordsman' }, this.players.length, this.players.length, 2);
          this.pvp.kills[id] = 0;
        }
      }
      this.phase = 'pvp';
    }
  }

  FrostSim.prototype._addPlayer = function (pd, team, slot, total) {
    pd = pd || {};
    var charId = CHARACTERS[pd.charId] ? pd.charId : 'archer';
    var c = CHARACTERS[charId];
    var b = sanitizeBonuses(pd.bonuses);
    var p = {
      id: pd.id || ('p' + (this.players.length + 1)),
      kind: 'player',
      charId: charId,
      team: team,
      name: String(pd.name || c.name).slice(0, 12),
      x: 450, y: 300, r: PLAYER_RADIUS,
      maxHp: Math.round(c.hp * (this.mode === 'pvp' ? this.pvp.hpMul : 1) + b.hpFlat),
      hp: 0,
      alive: true, left: false,
      speed: c.speed * (1 + b.spdPct),
      atk: c.atk * (1 + b.atkPct),
      atkCd: c.atkCd, atkTimer: 0, range: c.range,
      skillCd: c.skillCd, skillTimer: 0, skill2Cd: c.skill2Cd || 0, skill2Timer: 0,
      cdMul: 1 - Math.min(0.4, b.cdrPct),
      facing: 0, vx: 0, vy: 0,
      slowTimer: 0, slowMul: 0, stunTimer: 0, respawnTimer: 0, shieldTimer: 0, rageTimer: 0,
      dashTimer: 0, dashVx: 0, dashVy: 0, dashHit: null,
      hitFlash: 0, kills: 0, deaths: 0, damageDealt: 0,
      input: { mx: 0, my: 0 }, skillQueued: false, skill2Queued: false,
      owner: pd.owner || pd.id || ('p' + (this.players.length + 1)),
      companion: !!pd.companion, ai: !!pd.ai || (!!pd.companion && pd.ai !== false),
      aiInput: { mx: 0, my: 0 }, barrage: null,
      spawnX: 450, spawnY: 300, slot: slot
    };
    p.hp = p.maxHp;
    if (this.mode === 'pvp') {
      p.spawnX = slot === 0 ? 185 : WORLD.w - 185;
      p.spawnY = WORLD.h / 2;
      p.x = p.spawnX; p.y = p.spawnY;
      p.facing = slot === 0 ? 0 : Math.PI;
    } else {
      var count = total || 1;
      // 阵容上限 ∞：每行最多 10 人，超过自动换行并居中，避免超大队列出生点重叠
      var cols = Math.min(count, 10);
      var rows = Math.ceil(count / cols);
      var row = Math.floor(slot / cols);
      var rowStart = row * cols;
      var inRow = Math.min(cols, count - rowStart);
      var colIndex = slot - rowStart;
      var spread = cols > 1 ? Math.min(90, Math.floor(680 / (cols - 1))) : 0;
      p.spawnX = WORLD.w / 2 + (colIndex - (inRow - 1) / 2) * spread;
      p.spawnY = WORLD.h / 2 + 30 + (row - (rows - 1) / 2) * 46;
      p.x = p.spawnX; p.y = p.spawnY;
      p.facing = -Math.PI / 2;
    }
    this.players.push(p);
    return p;
  };

  FrostSim.prototype.getPlayer = function (id) {
    for (var i = 0; i < this.players.length; i++) if (this.players[i].id === id) return this.players[i];
    return null;
  };

  FrostSim.prototype.setInput = function (pid, input) {
    var p = this.getPlayer(pid);
    if (!p || !p.alive || p.left) return;
    input = input || {};
    var mx = Number(input.mx) || 0, my = Number(input.my) || 0;
    if (mx > 1) mx = 1; if (mx < -1) mx = -1;
    if (my > 1) my = 1; if (my < -1) my = -1;
    var len = Math.hypot(mx, my);
    if (len > 1) { mx /= len; my /= len; }
    p.input.mx = mx; p.input.my = my;
    // 真人接管后关闭该角色的 AI（单机队友阵亡后自动接管下一名角色）
    if (input.manual !== false) p.ai = false;
    if (input.skill) p.skillQueued = true;
    if (input.skill2) p.skill2Queued = true;
  };

  FrostSim.prototype.drainEvents = function () {
    var e = this.events;
    this.events = [];
    return e;
  };

  FrostSim.prototype._nearestEnemy = function (p) {
    var best = null, bd = Infinity;
    if (this.mode === 'pvp') {
      for (var i = 0; i < this.players.length; i++) {
        var q = this.players[i];
        if (q.team === p.team || !q.alive || q.left) continue;
        var d = dist(p.x, p.y, q.x, q.y);
        if (d < bd) { bd = d; best = q; }
      }
    } else {
      for (var j = 0; j < this.enemies.length; j++) {
        var e = this.enemies[j];
        if (!e.alive) continue;
        var de = dist(p.x, p.y, e.x, e.y);
        if (de < bd) { bd = de; best = e; }
      }
    }
    return best ? { target: best, d: bd } : null;
  };

  FrostSim.prototype._nearestPlayer = function (e) {
    var best = null, bd = Infinity;
    for (var i = 0; i < this.players.length; i++) {
      var p = this.players[i];
      if (!p.alive || p.left) continue;
      var d = dist(e.x, e.y, p.x, p.y);
      if (d < bd) { bd = d; best = p; }
    }
    return best ? { target: best, d: bd } : null;
  };

  FrostSim.prototype._dealDamage = function (target, amount, source, opts) {
    if (!target || target.hp <= 0) return 0;
    opts = opts || {};
    if (target.kind === 'player' && !target.alive) return 0;
    if ((target.kind === 'minion' || target.kind === 'boss') && !target.alive) return 0;
    var dmg = Math.max(1, Math.round(amount));
    // 盔甲技能2「护盾」：持续期间受到的伤害降低 75%
    if (target.kind === 'player' && target.shieldTimer > 0) dmg = Math.max(1, Math.round(dmg * 0.25));
    target.hp -= dmg;
    target.hitFlash = 0.12;
    if (source && source.kind === 'player') source.damageDealt += dmg;
    this.events.push({
      type: 'hit', x: Math.round(target.x), y: Math.round(target.y), amount: dmg,
      targetId: target.id, crit: !!opts.crit, sourceId: source ? source.id : null
    });
    if (target.hp > 0) return dmg;
    target.hp = 0;
    target.alive = false;

    if (target.kind === 'minion') {
      this.minionKills += 1;
      this.events.push({ type: 'death', id: target.id, kind: 'minion', x: Math.round(target.x), y: Math.round(target.y) });
      this.events.push({ type: 'gold', x: Math.round(target.x), y: Math.round(target.y), amount: 1 });
      this.events.push({ type: 'kill', kind: 'minion', by: source ? source.id : null });
      return dmg;
    }
    if (target.kind === 'boss') {
      this.bossKills += 1;
      this.events.push({ type: 'death', id: target.id, kind: 'boss', x: Math.round(target.x), y: Math.round(target.y) });
      this._bossLoot(target, source);
      this.events.push({ type: 'kill', kind: 'boss', by: source ? source.id : null });
      return dmg;
    }
    if (target.kind === 'player') {
      target.deaths += 1;
      if (this.mode === 'pvp') {
        var killer = (source && source.kind === 'player' && source.team !== target.team) ? source : null;
        if (killer) {
          killer.kills += 1;
          this.pvp.kills[killer.id] = (this.pvp.kills[killer.id] || 0) + 1;
        }
        this.events.push({
          type: 'pvpKill', killer: killer ? killer.id : null, victim: target.id,
          killerName: killer ? killer.name : '', victimName: target.name,
          kills: killer ? this.pvp.kills[killer.id] : 0, deaths: target.deaths,
          x: Math.round(target.x), y: Math.round(target.y)
        });
        if (killer && killer.kills >= this.pvp.target) {
          this.end('ko', killer.id);
        } else {
          target.respawnTimer = 1.6;
          target.stunTimer = 0; target.slowTimer = 0; target.dashTimer = 0;
        }
      } else {
        this.events.push({ type: 'death', id: target.id, kind: 'player', x: Math.round(target.x), y: Math.round(target.y) });
        this.events.push({ type: 'playerDown', id: target.id, name: target.name });
        var anyAlive = false, anyOwn = false;
        var ownKey = target.owner || target.id;
        for (var i = 0; i < this.players.length; i++) {
          if (this.players[i].alive && !this.players[i].left) {
            anyAlive = true;
            if ((this.players[i].owner || this.players[i].id) === ownKey) anyOwn = true;
          }
        }
        if (!anyOwn) this.events.push({ type: 'groupDown', owner: ownKey, id: target.id });
        if (!anyAlive && this.status === 'running') this.end('defeat', null);
      }
    }
    return dmg;
  };

  /* 回复生命（尸变剑士吸血 / 暴走回血），返回实际回复量 */
  FrostSim.prototype._healPlayer = function (p, amount) {
    if (!p || !p.alive || p.hp <= 0 || amount <= 0) return 0;
    var before = p.hp;
    p.hp = Math.min(p.maxHp, p.hp + Math.round(amount));
    var healed = Math.round(p.hp - before);
    if (healed > 0) this.events.push({ type: 'heal', id: p.id, x: Math.round(p.x), y: Math.round(p.y), amount: healed });
    return healed;
  };

  FrostSim.prototype._bossLoot = function (boss, source) {
    // BOSS 必掉 1 件装备（随机品质），归属随机一名存活玩家
    var eq = rollEquipment(this.rng);
    var alive = this.players.filter(function (p) { return p.alive && !p.left && !p.companion; });
    if (alive.length === 0) alive = this.players.filter(function (p) { return p.alive && !p.left; });
    if (alive.length === 0) alive = this.players.filter(function (p) { return !p.left; });
    if (alive.length === 0) alive = this.players;
    var owner = alive[Math.floor(this.rng() * alive.length)];
    var drop = { ownerId: owner.id, equip: eq, from: 'boss', x: boss.x, y: boss.y };
    this.drops.push(drop);
    this.events.push({ type: 'drop', x: Math.round(boss.x), y: Math.round(boss.y), ownerId: owner.id, equip: eq });
    // 材料掉落：BOSS 死亡时按规则独立判定（装甲 25% / 黑暗半固体 45%，可同时掉落）
    if (MATERIALS_ENABLED) {
      for (var ri = 0; ri < MATERIAL_DROP_RULES.length; ri++) {
        var rule = MATERIAL_DROP_RULES[ri];
        if (this.rng() < rule.chance) {
          var m = { ownerId: owner.id, material: rule.material, amount: 1 };
          this.materialsDropped.push(m);
          this.events.push({ type: 'materialDrop', ownerId: owner.id, material: rule.material, amount: 1, x: Math.round(boss.x), y: Math.round(boss.y) });
        }
      }
    }
  };

  /* ---------- 生成敌人 ---------- */
  FrostSim.prototype._randomSpawnPos = function (minPlayerDist) {
    var best = { x: 80, y: 80 }, bestScore = -1;
    for (var attempt = 0; attempt < 14; attempt++) {
      var edge = Math.floor(this.rng() * 4);
      var x, y, m = 46;
      if (edge === 0) { x = randRange(this.rng, m, WORLD.w - m); y = m; }
      else if (edge === 1) { x = WORLD.w - m; y = randRange(this.rng, m, WORLD.h - m); }
      else if (edge === 2) { x = randRange(this.rng, m, WORLD.w - m); y = WORLD.h - m; }
      else { x = m; y = randRange(this.rng, m, WORLD.h - m); }
      var minD = Infinity;
      for (var i = 0; i < this.players.length; i++) {
        var p = this.players[i];
        if (!p.alive) continue;
        minD = Math.min(minD, dist(x, y, p.x, p.y));
      }
      if (minD > bestScore) { bestScore = minD; best = { x: x, y: y }; }
      if (minD >= minPlayerDist) break;
    }
    return best;
  };

  FrostSim.prototype._spawnWave = function () {
    var cfg = this.pveConfig;
    if (cfg.bossRush) {
      // BOSS挑战：不刷小兵，每波直接登场一个 BOSS
      this.phase = 'boss';
      this._spawnBoss();
      return;
    }
    this.phase = 'waves';
    var count = cfg.infinite ? Math.min(8, cfg.perWave + Math.floor((this.wave - 1) / 5)) : cfg.perWave;
    for (var i = 0; i < count; i++) {
      var pos = this._randomSpawnPos(170);
      var hp = Math.round((44 + this.wave * 7 + this.bossKills * 14) * cfg.hpMul);
      var atk = (7 + this.wave * 0.7) * cfg.dmgMul;
      var spd = 80 + Math.min(34, this.wave * 3.5);
      this.enemies.push({
        id: 'e' + (this.nextId++), kind: 'minion', variant: (this.wave + i) % 3,
        x: pos.x, y: pos.y, r: 17, hp: hp, maxHp: hp, alive: true,
        speed: spd, atk: atk, atkCd: 1.05, atkTimer: 0.4 + this.rng() * 0.5,
        facing: 0, vx: 0, vy: 0, slowTimer: 0, slowMul: 0, stunTimer: 0,
        hitFlash: 0, spawnT: 0
      });
      this.totalMinionsSpawned += 1;
    }
    this.events.push({ type: 'wave', wave: this.wave, waves: cfg.waves, count: count, totalMinions: cfg.infinite ? 0 : cfg.waves * cfg.perWave, infinite: !!cfg.infinite });
  };

  FrostSim.prototype._spawnBoss = function () {
    var cfg = this.pveConfig;
    var idx = this.bossKills; // 第几个 BOSS
    var hp = Math.round(400 * (1 + 0.16 * idx) * cfg.hpMul);
    var atk = 16 * cfg.dmgMul;
    var pos = { x: WORLD.w / 2, y: 150 };
    this.enemies.push({
      id: 'b' + (this.nextId++), kind: 'boss',
      x: pos.x, y: pos.y, r: 42, hp: hp, maxHp: hp, alive: true,
      speed: 62, atk: atk, atkCd: 27, atkTimer: 0,
      slamTimer: 1.6, slamWindup: 0, shardTimer: 3.6,
      facing: Math.PI / 2, vx: 0, vy: 0, slowTimer: 0, slowMul: 0, stunTimer: 0,
      hitFlash: 0, spawnT: 0
    });
    this.phase = 'boss';
    this.events.push({
      type: 'bossSpawn', wave: this.wave, name: '冰霜巨像',
      bossIndex: idx + 1, bossTotal: cfg.bossRush ? (cfg.bossCount || 5) : 0
    });
  };

  /* ---------- 玩家攻击 ---------- */
  FrostSim.prototype._spawnProjectile = function (owner, angle, opts) {
    opts = opts || {};
    var spd = opts.speed || 520;
    var r = opts.radius || 6;
    var sx = owner.x + Math.cos(angle) * (owner.r + 6);
    var sy = owner.y + Math.sin(angle) * (owner.r + 6);
    this.projectiles.push({
      id: 'p' + (this.nextId++), kind: opts.kind || 'arrow',
      ownerId: owner.id, team: owner.team,
      x: sx, y: sy, vx: Math.cos(angle) * spd, vy: Math.sin(angle) * spd,
      dmg: opts.dmg, life: opts.life || 1.1, r: r,
      slow: opts.slow || 0, slowTime: opts.slowTime || 0, stun: opts.stun || 0,
      radius: opts.hitRadius || r,
      explodeRadius: opts.explodeRadius || 0, knock: opts.knock || 0,
      explodeDmg: opts.explodeDmg != null ? opts.explodeDmg : opts.dmg
    });
  };

  FrostSim.prototype._aimAngle = function (p, target) {
    if (!target) return p.facing;
    var dx = target.x - p.x, dy = target.y - p.y;
    var d = Math.hypot(dx, dy) || 1;
    var spd = 520;
    var lead = Math.min(0.35, d / spd) * 0.55;
    return Math.atan2(dy + (target.vy || 0) * lead, dx + (target.vx || 0) * lead);
  };

  FrostSim.prototype._doBasicAttack = function (p, target) {
    var c = CHARACTERS[p.charId] || CHARACTERS.archer;
    p.atkTimer = p.atkCd;
    var ang = this._aimAngle(p, target);
    p.facing = ang;
    if (p.charId === 'archer') {
      this._spawnProjectile(p, ang, { kind: 'arrow', speed: 540, dmg: p.atk, life: 1.0, radius: 6 });
      this.events.push({ type: 'shoot', x: p.x, y: p.y, angle: ang, kind: 'arrow' });
    } else if (p.charId === 'snowman') {
      this._spawnProjectile(p, ang, { kind: 'snowball', speed: 375, dmg: p.atk, life: 1.3, radius: 9, slow: 0.35, slowTime: 1.6 });
      this.events.push({ type: 'shoot', x: p.x, y: p.y, angle: ang, kind: 'snowball' });
    } else if (p.charId === 'lava') {
      // 熔岩弓箭手普攻：灼热火焰箭
      this._spawnProjectile(p, ang, { kind: 'firearrow', speed: 560, dmg: p.atk, life: 1.05, radius: 6 });
      this.events.push({ type: 'shoot', x: p.x, y: p.y, angle: ang, kind: 'firearrow' });
    } else if (p.charId === 'swordsman') {
      var half = 1.15;
      this.events.push({ type: 'slash', x: p.x, y: p.y, angle: ang, range: p.range + 8, arc: half * 2, kind: 'sword' });
      this._coneHit(p, ang, p.range + 4, half, p.atk, 10, 0);
    } else if (p.charId === 'zombie') {
      // 尸变剑士：暗蚀斩击（窄扇形），ASD 暴走期间攻速 +35% 并吸取 20% 伤害
      var halfZ = 0.95;
      var raging = p.rageTimer > 0;
      this.events.push({ type: 'slash', x: p.x, y: p.y, angle: ang, range: p.range + 8, arc: halfZ * 2, kind: 'zombieSword' });
      var zHit = this._coneHit(p, ang, p.range + 6, halfZ, p.atk, 8, 0);
      if (raging) {
        if (zHit > 0) this._healPlayer(p, Math.round(zHit * 0.2));
        p.atkTimer = p.atkCd / 1.35;
      }
    } else if (p.charId === 'zombiePro') {
      // 尸变剑士1.2 PRO：血蚀斩击（比 1.0 更宽更痛），PRO 超频期间攻速 +50% 并吸取 30% 伤害
      var halfP = 1.0;
      var ragingP = p.rageTimer > 0;
      this.events.push({ type: 'slash', x: p.x, y: p.y, angle: ang, range: p.range + 10, arc: halfP * 2, kind: 'proSword' });
      var pHit = this._coneHit(p, ang, p.range + 8, halfP, p.atk, 10, 0);
      if (ragingP) {
        if (pHit > 0) this._healPlayer(p, Math.round(pHit * 0.3));
        p.atkTimer = p.atkCd / 1.5;
      }
    } else { // vanguard
      var halfV = 0.72;
      this.events.push({ type: 'slash', x: p.x, y: p.y, angle: ang, range: p.range + 6, arc: halfV * 2, kind: 'spear' });
      this._coneHit(p, ang, p.range + 4, halfV, p.atk, 22, 0);
    }
  };

  FrostSim.prototype._coneHit = function (p, ang, range, half, dmg, knock, stun) {
    var targets = this.mode === 'pvp' ? this.players : this.enemies;
    var total = 0;
    for (var i = 0; i < targets.length; i++) {
      var t = targets[i];
      if (t === p || !t.alive || t.left) continue;
      if (this.mode === 'pvp' && t.team === p.team) continue;
      var dx = t.x - p.x, dy = t.y - p.y;
      var d = Math.hypot(dx, dy);
      if (d > range + t.r) continue;
      var diff = Math.abs(normAngle(Math.atan2(dy, dx) - ang));
      if (d > p.r + t.r + 10 && diff > half) continue;
      total += this._dealDamage(t, dmg, p);
      if (knock && t.alive) {
        var a = Math.atan2(dy, dx);
        var kd = Math.min(knock, 28);
        t.x = clamp(t.x + Math.cos(a) * kd, t.r, WORLD.w - t.r);
        t.y = clamp(t.y + Math.sin(a) * kd, t.r, WORLD.h - t.r);
      }
      if (stun && t.alive && t.kind === 'player') t.stunTimer = Math.max(t.stunTimer, stun);
    }
    return total;
  };

  FrostSim.prototype._doSkill = function (p, near) {
    var c = CHARACTERS[p.charId] || CHARACTERS.archer;
    if (p.charId === 'snowman') { this._doSnowBarrage(p, near); return; }
    p.skillTimer = c.skillCd * p.cdMul;
    var target = near ? near.target : null;
    var ang = target ? Math.atan2(target.y - p.y, target.x - p.x) : p.facing;
    p.facing = ang;
    this.events.push({ type: 'skill', x: p.x, y: p.y, charId: p.charId, name: c.skillName, angle: ang });

    if (p.charId === 'archer') {
      // 三连箭：5 支追踪箭扇形
      for (var i = -2; i <= 2; i++) {
        this._spawnProjectile(p, ang + i * 0.18, { kind: 'arrow', speed: 580, dmg: p.atk * (15 / 14), life: 1.1, radius: 6 });
      }
      this.events.push({ type: 'volley', x: p.x, y: p.y, angle: ang });
    } else if (p.charId === 'swordsman') {
      var radius = 108;
      var targets = this.mode === 'pvp' ? this.players : this.enemies;
      for (var j = 0; j < targets.length; j++) {
        var t = targets[j];
        if (t === p || !t.alive || t.left) continue;
        if (this.mode === 'pvp' && t.team === p.team) continue;
        var d = dist(p.x, p.y, t.x, t.y);
        if (d <= radius + t.r) {
          this._dealDamage(t, p.atk * (34 / 22), p);
          if (t.alive) {
            var a = Math.atan2(t.y - p.y, t.x - p.x);
            t.x = clamp(t.x + Math.cos(a) * 26, t.r, WORLD.w - t.r);
            t.y = clamp(t.y + Math.sin(a) * 26, t.r, WORLD.h - t.r);
          }
        }
      }
      this.events.push({ type: 'aoe', x: p.x, y: p.y, radius: radius, kind: 'whirl' });
    } else if (p.charId === 'vanguard') {
      // 野蛮冲撞：位移 + 路径伤害 + 眩晕
      p.dashTimer = 0.20;
      var dashSpeed = 1050;
      p.dashVx = Math.cos(ang) * dashSpeed;
      p.dashVy = Math.sin(ang) * dashSpeed;
      p.dashHit = {};
      p.stunTimer = 0;
      this.events.push({ type: 'dash', x: p.x, y: p.y, angle: ang });
    } else if (p.charId === 'armor') {
      // 旋劈：360° 旋转劈砍周围所有敌人，造成伤害并击退
      var spinRadius = 118;
      var spinTargets = this.mode === 'pvp' ? this.players : this.enemies;
      for (var k = 0; k < spinTargets.length; k++) {
        var st = spinTargets[k];
        if (st === p || !st.alive || st.left) continue;
        if (this.mode === 'pvp' && st.team === p.team) continue;
        if (dist(p.x, p.y, st.x, st.y) <= spinRadius + st.r) {
          this._dealDamage(st, p.atk * (40 / 25), p);
          if (st.alive) {
            var sa = Math.atan2(st.y - p.y, st.x - p.x);
            st.x = clamp(st.x + Math.cos(sa) * 24, st.r, WORLD.w - st.r);
            st.y = clamp(st.y + Math.sin(sa) * 24, st.r, WORLD.h - st.r);
          }
        }
      }
      this.events.push({ type: 'aoe', x: p.x, y: p.y, radius: spinRadius, kind: 'spin' });
    } else if (p.charId === 'zombie') {
      // 腐化回旋斩：360° 暗蚀斩击并减速，吸取 25% 造成伤害回复生命
      var zr = 126;
      var zTargets = this.mode === 'pvp' ? this.players : this.enemies;
      var zTotal = 0;
      for (var zi = 0; zi < zTargets.length; zi++) {
        var zt = zTargets[zi];
        if (zt === p || !zt.alive || zt.left) continue;
        if (this.mode === 'pvp' && zt.team === p.team) continue;
        if (dist(p.x, p.y, zt.x, zt.y) <= zr + zt.r) {
          zTotal += this._dealDamage(zt, p.atk * (46 / 26), p);
          if (zt.alive) {
            zt.slowTimer = Math.max(zt.slowTimer, 2.0);
            zt.slowMul = Math.max(zt.slowMul, 0.4);
            var za = Math.atan2(zt.y - p.y, zt.x - p.x);
            zt.x = clamp(zt.x + Math.cos(za) * 18, zt.r, WORLD.w - zt.r);
            zt.y = clamp(zt.y + Math.sin(za) * 18, zt.r, WORLD.h - zt.r);
          }
        }
      }
      if (zTotal > 0) this._healPlayer(p, Math.round(zTotal * 0.25));
      this.events.push({ type: 'aoe', x: p.x, y: p.y, radius: zr, kind: 'zombieWhirl' });
    } else if (p.charId === 'zombiePro') {
      // 血蚀风暴：半径 140 的暗蚀风暴，伤害 / 击退 / 减速 / 吸血 32%
      var pr = 140;
      var pTargets = this.mode === 'pvp' ? this.players : this.enemies;
      var pTotal = 0;
      for (var pi = 0; pi < pTargets.length; pi++) {
        var pt = pTargets[pi];
        if (pt === p || !pt.alive || pt.left) continue;
        if (this.mode === 'pvp' && pt.team === p.team) continue;
        if (dist(p.x, p.y, pt.x, pt.y) <= pr + pt.r) {
          pTotal += this._dealDamage(pt, p.atk * (58 / 30), p);
          if (pt.alive) {
            pt.slowTimer = Math.max(pt.slowTimer, 2.4);
            pt.slowMul = Math.max(pt.slowMul, 0.38);
            var pa = Math.atan2(pt.y - p.y, pt.x - p.x);
            pt.x = clamp(pt.x + Math.cos(pa) * 22, pt.r, WORLD.w - pt.r);
            pt.y = clamp(pt.y + Math.sin(pa) * 22, pt.r, WORLD.h - pt.r);
          }
        }
      }
      if (pTotal > 0) this._healPlayer(p, Math.round(pTotal * 0.32));
      this.events.push({ type: 'aoe', x: Math.round(p.x), y: Math.round(p.y), radius: pr, kind: 'bloodStorm' });
    } else if (p.charId === 'lava') {
      // 熔岩箭雨：在目标位置召唤持续 4.5 秒的熔岩火雨（每 0.55 秒灼烧一次）
      var lavaR = 105, lavaDur = 4.5;
      var tx = p.x + Math.cos(ang) * 150, ty = p.y + Math.sin(ang) * 150;
      if (target) { tx = target.x; ty = target.y; }
      tx = clamp(tx, 30, WORLD.w - 30); ty = clamp(ty, 30, WORLD.h - 30);
      this.hazards.push({
        id: 'h' + (this.nextId++), kind: 'lava', ownerId: p.id, team: p.team,
        x: tx, y: ty, r: lavaR, timer: lavaDur, total: lavaDur,
        tickTimer: 0.25, tickEvery: 0.55, dmg: p.atk * (18 / 17)
      });
      this.events.push({ type: 'aoe', x: Math.round(tx), y: Math.round(ty), radius: lavaR, kind: 'lavaRain' });
    }
  };

  /* 雪人技能1：雪球狂砸 —— 持续 5 秒，每秒 2 发（每 0.5 秒 1 发，共 10 发） */
  FrostSim.prototype._doSnowBarrage = function (p, near) {
    var c = CHARACTERS[p.charId] || CHARACTERS.snowman;
    p.skillTimer = c.skillCd * p.cdMul;
    p.facing = near && near.target ? Math.atan2(near.target.y - p.y, near.target.x - p.x) : p.facing;
    p.barrage = { t: 5.0, acc: 0.5, count: 2 };
    this.events.push({ type: 'skill', x: p.x, y: p.y, charId: 'snowman', name: c.skillName, angle: p.facing });
    this.events.push({ type: 'aoe', x: Math.round(p.x), y: Math.round(p.y), radius: 88, kind: 'barrage' });
    this._fireBarrageShot(p); // 第 1 发立即出手
    p.barrage.count = 1;
    p.barrage.acc = 0.5;
  };

  FrostSim.prototype._fireBarrageShot = function (p) {
    var near = this._nearestEnemy(p);
    var ang;
    if (near && near.target) {
      ang = Math.atan2(near.target.y - p.y, near.target.x - p.x) + (this.rng() - 0.5) * 0.18;
    } else {
      ang = this.t * 2.4 + (p.barrage ? p.barrage.count : 0) * 0.9;
    }
    this._spawnProjectile(p, ang, {
      kind: 'snowball', speed: 430, dmg: p.atk * (10 / 18), life: 1.45, radius: 8, slow: 0.3, slowTime: 1.2
    });
    this.events.push({ type: 'shoot', x: p.x, y: p.y, angle: ang, kind: 'snowball' });
  };

  /* 技能2：雪人「极寒暴雪」；盔甲「护盾」（5 秒减伤 75%） */
  FrostSim.prototype._doSkill2 = function (p, near) {
    var c = CHARACTERS[p.charId];
    if (!c || !c.skill2Name) return;
    var target = near ? near.target : null;
    var ang = target ? Math.atan2(target.y - p.y, target.x - p.x) : p.facing;
    if (p.charId === 'zombie') {
      // ASD 暴走：6 秒移速 +30% / 攻速 +35% / 普攻吸血 20%，并立即回复 12% 最大生命
      p.skill2Timer = c.skill2Cd * p.cdMul;
      p.rageTimer = 6.0;
      p.facing = ang;
      this.events.push({ type: 'skill', x: p.x, y: p.y, charId: 'zombie', name: c.skill2Name, angle: ang });
      this.events.push({ type: 'rage', id: p.id, x: Math.round(p.x), y: Math.round(p.y), duration: 6 });
      this._healPlayer(p, Math.round(p.maxHp * 0.12));
      return;
    }
    if (p.charId === 'zombiePro') {
      // PRO 超频：起手 150 范围冲击波（玩家眩晕 0.6 秒），随后 8 秒移速 +45% / 攻速 +50% / 普攻吸血 30%
      p.skill2Timer = c.skill2Cd * p.cdMul;
      p.rageTimer = 8.0;
      p.facing = ang;
      this.events.push({ type: 'skill', x: p.x, y: p.y, charId: 'zombiePro', name: c.skill2Name, angle: ang });
      var shockR = 150;
      var sTargets = this.mode === 'pvp' ? this.players : this.enemies;
      for (var si = 0; si < sTargets.length; si++) {
        var st = sTargets[si];
        if (st === p || !st.alive || st.left) continue;
        if (this.mode === 'pvp' && st.team === p.team) continue;
        if (dist(p.x, p.y, st.x, st.y) <= shockR + st.r) {
          this._dealDamage(st, p.atk, p);
          if (st.alive) {
            if (st.kind === 'player') st.stunTimer = Math.max(st.stunTimer, 0.6);
            else { st.slowTimer = Math.max(st.slowTimer, 1.6); st.slowMul = Math.max(st.slowMul, 0.5); }
          }
        }
      }
      this.events.push({ type: 'aoe', x: Math.round(p.x), y: Math.round(p.y), radius: shockR, kind: 'overclock' });
      this.events.push({ type: 'rage', id: p.id, x: Math.round(p.x), y: Math.round(p.y), duration: 8, pro: true });
      this._healPlayer(p, Math.round(p.maxHp * 0.16));
      return;
    }
    if (p.charId === 'lava') {
      p.skill2Timer = c.skill2Cd * p.cdMul;
      p.facing = ang;
      this.events.push({ type: 'skill', x: p.x, y: p.y, charId: 'lava', name: c.skill2Name, angle: ang });
      this._spawnProjectile(p, ang, {
        kind: 'lavaorb', speed: 430, dmg: p.atk * (48 / 17), life: 1.25, radius: 11,
        explodeRadius: 100, knock: 22
      });
      this.events.push({ type: 'shoot', x: p.x, y: p.y, angle: ang, kind: 'lavaorb' });
      return;
    }
    if (p.charId === 'armor') {
      p.skill2Timer = c.skill2Cd * p.cdMul;
      p.shieldTimer = 5.0;
      p.facing = ang;
      this.events.push({ type: 'skill', x: p.x, y: p.y, charId: 'armor', name: c.skill2Name, angle: ang });
      this.events.push({ type: 'shield', id: p.id, x: Math.round(p.x), y: Math.round(p.y), duration: 5 });
      return;
    }
    if (p.charId !== 'snowman') return;
    p.skill2Timer = c.skill2Cd * p.cdMul;
    p.facing = ang;
    this.events.push({ type: 'skill', x: p.x, y: p.y, charId: 'snowman', name: c.skill2Name, angle: ang });
    var tc = target ? { x: target.x, y: target.y } : { x: p.x + Math.cos(ang) * 120, y: p.y + Math.sin(ang) * 120 };
    tc.x = clamp(tc.x, 20, WORLD.w - 20); tc.y = clamp(tc.y, 20, WORLD.h - 20);
    var rr = 130;
    var list = this.mode === 'pvp' ? this.players : this.enemies;
    for (var k = 0; k < list.length; k++) {
      var t2 = list[k];
      if (t2 === p || !t2.alive || t2.left) continue;
      if (this.mode === 'pvp' && t2.team === p.team) continue;
      if (dist(tc.x, tc.y, t2.x, t2.y) <= rr + t2.r * 0.4) {
        this._dealDamage(t2, p.atk * (26 / 18), p);
        if (t2.alive) {
          if (t2.kind === 'player') {
            t2.stunTimer = Math.max(t2.stunTimer, 1.1);
          } else {
            t2.slowTimer = Math.max(t2.slowTimer, 2.4);
            t2.slowMul = Math.max(t2.slowMul, 0.6);
          }
        }
      }
    }
    this.events.push({ type: 'aoe', x: Math.round(tc.x), y: Math.round(tc.y), radius: rr, kind: 'blizzard' });
  };

  /* 队友 AI：保持射程、自动放技能、无敌人时跟随队长 */
  FrostSim.prototype._aiThink = function (p, near, stunned) {
    var c = CHARACTERS[p.charId] || CHARACTERS.archer;
    var mx = 0, my = 0;
    var t = near ? near.target : null;
    if (t) {
      var dx = t.x - p.x, dy = t.y - p.y, d = Math.hypot(dx, dy) || 1;
      var ux = dx / d, uy = dy / d;
      var pref = c.range > 120 ? Math.max(100, c.range * 0.62) : Math.max(50, c.range * 0.7);
      if (d > pref + 18) { mx = ux; my = uy; }
      else if (d < pref - 44) { mx = -ux; my = -uy; }
      else {
        var s = Math.sin(this.t * 1.25 + p.slot * 1.7) >= 0 ? 1 : -1;
        mx = -uy * s * 0.65; my = ux * s * 0.65;
      }
      if (!stunned) {
        if (p.charId === 'snowman') {
          if (p.skill2Timer <= 0 && d < c.range + 40) p.skill2Queued = true;
          if (p.skillTimer <= 0 && d < 310 && !p.barrage) p.skillQueued = true;
        } else if (p.charId === 'armor') {
          if (p.skill2Timer <= 0 && (p.hp < p.maxHp * 0.85 || d < 165)) p.skill2Queued = true;
          if (p.skillTimer <= 0 && d < 165) p.skillQueued = true;
        } else if (p.charId === 'lava') {
          if (p.skill2Timer <= 0 && d < 360) p.skill2Queued = true;
          if (p.skillTimer <= 0 && d < 360) p.skillQueued = true;
        } else if (p.charId === 'zombie') {
          if (p.skill2Timer <= 0 && (d < 190 || p.hp < p.maxHp * 0.7)) p.skill2Queued = true;
          if (p.skillTimer <= 0 && d < 175) p.skillQueued = true;
        } else if (p.charId === 'zombiePro') {
          if (p.skill2Timer <= 0 && (d < 205 || p.hp < p.maxHp * 0.75)) p.skill2Queued = true;
          if (p.skillTimer <= 0 && d < 190) p.skillQueued = true;
        } else if (p.skillTimer <= 0) {
          if (d < c.range + 46) p.skillQueued = true;
        }
      }
    } else {
      var lead = null;
      for (var i = 0; i < this.players.length; i++) {
        var q = this.players[i];
        if (q !== p && q.alive && !q.left && (q.owner || q.id) === (p.owner || p.id) && !q.ai) { lead = q; break; }
      }
      if (lead) {
        var ldx = lead.x - p.x, ldy = lead.y - p.y, ld = Math.hypot(ldx, ldy);
        if (ld > 115) { mx = ldx / ld; my = ldy / ld; }
      } else {
        mx = Math.cos(this.t * 0.9 + p.slot * 2.1) * 0.12;
        my = Math.sin(this.t * 1.1 + p.slot * 1.3) * 0.12;
      }
    }
    if (p.x < 64 && mx < 0) mx = 0.4;
    if (p.x > WORLD.w - 64 && mx > 0) mx = -0.4;
    if (p.y < 64 && my < 0) my = 0.4;
    if (p.y > WORLD.h - 64 && my > 0) my = -0.4;
    p.aiInput.mx = mx; p.aiInput.my = my;
  };

  /* ---------- 主更新 ---------- */
  FrostSim.prototype.update = function (dt) {
    if (this.status !== 'running') return;
    dt = Math.min(Math.max(dt || 0.016, 0.0001), 0.05);
    this.t += dt;
    this.tick += 1;

    if (this.mode === 'pvp') {
      this.pvp.timeLeft = Math.max(0, this.pvp.timeLeft - dt);
      if (this.pvp.timeLeft <= 0) { this._pvpTimeout(); return; }
    }

    if (this.mode === 'pve' && this.waveDelay > 0) {
      this.waveDelay -= dt;
      if (this.waveDelay <= 0) {
        this.waveDelay = 0;
        if (this.pendingNextWave) {
          this.pendingNextWave = false;
          this.wave += 1;
          this._spawnWave();
        }
      }
    }

    this._updatePlayers(dt);
    if (this.status !== 'running') return;
    if (this.mode === 'pve') this._updateEnemies(dt);
    if (this.status !== 'running') return;
    this._updateProjectiles(dt);
    if (this.status !== 'running') return;
    this._updateHazards(dt);
    if (this.status !== 'running') return;
    this.enemies = this.enemies.filter(function (e) { return e.alive; });

    if (this.mode === 'pve' && this.status === 'running') this._updateWaves();
  };

  FrostSim.prototype._updatePlayers = function (dt) {
    for (var i = 0; i < this.players.length; i++) {
      var p = this.players[i];
      if (p.left) continue;
      if (!p.alive) {
        if (this.mode === 'pvp' && p.respawnTimer > 0) {
          p.respawnTimer -= dt;
          if (p.respawnTimer <= 0 && this.status === 'running') {
            p.alive = true; p.hp = p.maxHp; p.x = p.spawnX; p.y = p.spawnY;
            p.atkTimer = 0; p.skillTimer = 0; p.skill2Timer = 0; p.shieldTimer = 0; p.rageTimer = 0; p.barrage = null; p.stunTimer = 0; p.slowTimer = 0;
            p.dashTimer = 0; p.vx = 0; p.vy = 0; p.respawnTimer = 0;
            p.facing = p.team === 0 ? 0 : Math.PI;
            this.events.push({ type: 'respawn', id: p.id, x: p.x, y: p.y });
          }
        }
        continue;
      }
      if (p.atkTimer > 0) p.atkTimer = Math.max(0, p.atkTimer - dt);
      if (p.skillTimer > 0) p.skillTimer = Math.max(0, p.skillTimer - dt);
      if (p.skill2Timer > 0) p.skill2Timer = Math.max(0, p.skill2Timer - dt);
      if (p.shieldTimer > 0) p.shieldTimer = Math.max(0, p.shieldTimer - dt);
      if (p.rageTimer > 0) p.rageTimer = Math.max(0, p.rageTimer - dt);
      if (p.barrage) {
        p.barrage.t -= dt;
        p.barrage.acc += dt;
        while (p.barrage.acc >= 0.5 && p.barrage.count < 10) {
          p.barrage.acc -= 0.5;
          this._fireBarrageShot(p);
          p.barrage.count += 1;
        }
        if (p.barrage.t <= 0 || p.barrage.count >= 10) p.barrage = null;
      }
      if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);
      if (p.slowTimer > 0) { p.slowTimer -= dt; if (p.slowTimer <= 0) p.slowMul = 0; }
      if (p.stunTimer > 0) { p.stunTimer = Math.max(0, p.stunTimer - dt); }

      var stunned = p.stunTimer > 0;
      var near = this._nearestEnemy(p);
      if (p.ai) this._aiThink(p, near, stunned);

      // 冲锋位移
      if (p.dashTimer > 0) {
        p.dashTimer -= dt;
        var dx = p.dashVx * dt, dy = p.dashVy * dt;
        var nx = clamp(p.x + dx, p.r, WORLD.w - p.r);
        var ny = clamp(p.y + dy, p.r, WORLD.h - p.r);
        // 路径命中
        var list = this.mode === 'pvp' ? this.players : this.enemies;
        for (var j = 0; j < list.length; j++) {
          var t = list[j];
          if (t === p || !t.alive || t.left) continue;
          if (this.mode === 'pvp' && t.team === p.team) continue;
          if (p.dashHit[t.id]) continue;
          if (dist(nx, ny, t.x, t.y) <= p.r + t.r + 16) {
            p.dashHit[t.id] = true;
            this._dealDamage(t, p.atk * (30 / 27), p);
            if (t.alive) {
              if (t.kind === 'player') t.stunTimer = Math.max(t.stunTimer, 0.9);
              else { t.slowTimer = Math.max(t.slowTimer, 1.2); t.slowMul = Math.max(t.slowMul, 0.5); }
            }
          }
        }
        p.vx = p.dashVx; p.vy = p.dashVy;
        p.x = nx; p.y = ny;
        if (p.dashTimer <= 0) { p.dashVx = 0; p.dashVy = 0; p.vx = 0; p.vy = 0; }
        continue;
      }

      // 移动（AI 使用 aiInput）
      var mx = p.ai ? p.aiInput.mx : p.input.mx;
      var my = p.ai ? p.aiInput.my : p.input.my;
      var rageSpeed = (p.rageTimer > 0) ? (p.charId === 'zombiePro' ? 1.45 : (p.charId === 'zombie' ? 1.3 : 1)) : 1;
      var speed = p.speed * rageSpeed * (p.slowTimer > 0 ? (1 - p.slowMul) : 1);
      if (stunned) { mx = 0; my = 0; }
      p.vx = mx * speed; p.vy = my * speed;
      if (mx !== 0 || my !== 0) {
        p.x = clamp(p.x + p.vx * dt, p.r, WORLD.w - p.r);
        p.y = clamp(p.y + p.vy * dt, p.r, WORLD.h - p.r);
      }

      // 朝向：优先最近敌人
      if (near) p.facing = Math.atan2(near.target.y - p.y, near.target.x - p.x);
      else if (mx !== 0 || my !== 0) p.facing = Math.atan2(my, mx);

      // 自动普攻
      if (!stunned && near && near.d <= p.range + near.target.r) {
        if (p.atkTimer <= 0) this._doBasicAttack(p, near.target);
      }

      // 技能
      if (p.skillQueued) {
        p.skillQueued = false;
        if (!stunned && p.skillTimer <= 0) {
          if (p.charId === 'snowman') this._doSnowBarrage(p, near);
          else this._doSkill(p, near);
        }
      }
      if (p.skill2Queued) {
        p.skill2Queued = false;
        var c2 = CHARACTERS[p.charId];
        if (!stunned && c2 && c2.skill2Name && p.skill2Timer <= 0) this._doSkill2(p, near);
      }
    }
  };

  FrostSim.prototype._updateEnemies = function (dt) {
    for (var i = 0; i < this.enemies.length; i++) {
      var e = this.enemies[i];
      if (!e.alive) continue;
      if (e.spawnT < 0.35) e.spawnT += dt;
      if (e.atkTimer > 0) e.atkTimer = Math.max(0, e.atkTimer - dt);
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.slowTimer > 0) { e.slowTimer -= dt; if (e.slowTimer <= 0) e.slowMul = 0; }
      if (e.stunTimer > 0) e.stunTimer = Math.max(0, e.stunTimer - dt);

      var near = this._nearestPlayer(e);
      if (!near) { e.vx = 0; e.vy = 0; continue; }
      var p = near.target, d = near.d;
      var slowFactor = e.slowTimer > 0 ? (1 - e.slowMul) : 1;
      if (e.stunTimer > 0) slowFactor = 0;
      e.facing = Math.atan2(p.y - e.y, p.x - e.x);

      if (e.kind === 'minion') {
        var stopAt = e.r + p.r + 2;
        if (d > stopAt) {
          var sp = e.speed * slowFactor;
          e.vx = Math.cos(e.facing) * sp; e.vy = Math.sin(e.facing) * sp;
          e.x = clamp(e.x + e.vx * dt, e.r, WORLD.w - e.r);
          e.y = clamp(e.y + e.vy * dt, e.r, WORLD.h - e.r);
        } else { e.vx = 0; e.vy = 0; }
        if (d <= e.r + p.r + 10 && e.atkTimer <= 0 && e.spawnT >= 0.25) {
          e.atkTimer = e.atkCd;
          this._dealDamage(p, e.atk, e);
          if (this.status !== 'running') return;
        }
      } else { // boss
        e.slamTimer -= dt;
        e.shardTimer -= dt;
        if (e.slamWindup > 0) {
          // 蓄力砸地中，不移动、不放雪晶
          e.slamWindup -= dt;
          e.vx = 0; e.vy = 0;
          if (e.slamWindup <= 0) {
            e.slamWindup = 0;
            e.slamTimer = 2.6;
          }
          continue;
        }
        // 砸地预警
        if (e.slamTimer <= 0 && d <= 285) {
          e.slamTimer = 999; // 由 windup 结束重置
          e.slamWindup = 0.78;
          this.hazards.push({
            id: 'h' + (this.nextId++), kind: 'slam', x: e.x, y: e.y, r: 118,
            timer: 0.78, total: 0.78, dmg: e.atk
          });
          this.events.push({ type: 'bossSlam', x: Math.round(e.x), y: Math.round(e.y), radius: 118 });
          e.vx = 0; e.vy = 0;
          continue;
        }
        // 雪晶弹幕
        if (e.shardTimer <= 0) {
          e.shardTimer = 5.2;
          for (var k = 0; k < 8; k++) {
            var a = (k / 8) * Math.PI * 2 + this.t * 0.3;
            this.projectiles.push({
              id: 'p' + (this.nextId++), kind: 'shard', ownerId: e.id, team: e.team,
              x: e.x + Math.cos(a) * (e.r + 4), y: e.y + Math.sin(a) * (e.r + 4),
              vx: Math.cos(a) * 205, vy: Math.sin(a) * 205,
              dmg: e.atk * 0.52, life: 2.6, r: 8, slow: 0, slowTime: 0, radius: 8
            });
          }
          this.events.push({ type: 'bossVolley', x: Math.round(e.x), y: Math.round(e.y) });
        }
        // 追击
        if (d > e.r + p.r + 8) {
          var bs = e.speed * slowFactor;
          e.vx = Math.cos(e.facing) * bs; e.vy = Math.sin(e.facing) * bs;
          e.x = clamp(e.x + e.vx * dt, e.r, WORLD.w - e.r);
          e.y = clamp(e.y + e.vy * dt, e.r, WORLD.h - e.r);
        } else { e.vx = 0; e.vy = 0; }
        // 近身重击
        if (d <= e.r + p.r + 12 && e.atkTimer <= 0 && e.spawnT >= 0.4) {
          e.atkTimer = 1.4;
          this._dealDamage(p, e.atk * 0.75, e);
          if (this.status !== 'running') return;
        }
      }
    }
  };

  FrostSim.prototype._updateHazards = function (dt) {
    for (var i = this.hazards.length - 1; i >= 0; i--) {
      var h = this.hazards[i];
      h.timer -= dt;
      if (h.kind === 'lava') {
        h.tickTimer = (h.tickTimer == null ? 0.25 : h.tickTimer) - dt;
        if (h.tickTimer <= 0) {
          h.tickTimer += h.tickEvery || 0.55;
          var lavaOwner = this.getPlayer(h.ownerId);
          var lavaTargets = this.mode === 'pvp' ? this.players : this.enemies;
          for (var j = 0; j < lavaTargets.length; j++) {
            var lt = lavaTargets[j];
            if (lt === lavaOwner || !lt.alive || lt.left) continue;
            if (this.mode === 'pvp' && lt.team === h.team) continue;
            if (dist(h.x, h.y, lt.x, lt.y) <= h.r + lt.r * 0.4) {
              this._dealDamage(lt, h.dmg, lavaOwner || null);
              if (this.status !== 'running') { this.hazards.splice(i, 1); return; }
            }
          }
          this.events.push({ type: 'aoe', x: Math.round(h.x), y: Math.round(h.y), radius: h.r * 0.86, kind: 'lavaTick' });
        }
        if (h.timer <= 0) this.hazards.splice(i, 1);
        continue;
      }
      if (h.timer <= 0) {
        if (h.kind === 'slam') {
          for (var k = 0; k < this.players.length; k++) {
            var p = this.players[k];
            if (!p.alive || p.left) continue;
            if (dist(h.x, h.y, p.x, p.y) <= h.r + p.r * 0.4) {
              this._dealDamage(p, h.dmg, null);
              if (this.status !== 'running') { this.hazards.splice(i, 1); return; }
            }
          }
          this.events.push({ type: 'aoe', x: Math.round(h.x), y: Math.round(h.y), radius: h.r, kind: 'slam' });
          this.events.push({ type: 'shake', power: 7 });
        }
        this.hazards.splice(i, 1);
      }
    }
  };

  FrostSim.prototype._explodeProjectile = function (pr, owner) {
    var er = pr.explodeRadius || 0, dmg = pr.explodeDmg != null ? pr.explodeDmg : pr.dmg;
    var targets = this.mode === 'pvp' ? this.players : this.enemies;
    for (var i = 0; i < targets.length; i++) {
      var t = targets[i];
      if (t === owner || !t.alive || t.left) continue;
      if (this.mode === 'pvp' && (t.team === pr.team || (owner && t.team === owner.team))) continue;
      if (dist(pr.x, pr.y, t.x, t.y) <= er + t.r * 0.4) {
        this._dealDamage(t, dmg, owner);
        if (this.status !== 'running') return;
        if (t.alive && pr.knock > 0) {
          var a = Math.atan2(t.y - pr.y, t.x - pr.x);
          t.x = clamp(t.x + Math.cos(a) * pr.knock, t.r, WORLD.w - t.r);
          t.y = clamp(t.y + Math.sin(a) * pr.knock, t.r, WORLD.h - t.r);
        }
      }
    }
    this.events.push({ type: 'aoe', x: Math.round(pr.x), y: Math.round(pr.y), radius: er, kind: 'lavaBurst' });
  };

  FrostSim.prototype._updateProjectiles = function (dt) {
    for (var i = this.projectiles.length - 1; i >= 0; i--) {
      var pr = this.projectiles[i];
      pr.life -= dt;
      pr.x += pr.vx * dt; pr.y += pr.vy * dt;
      if (pr.life <= 0 || pr.x < -20 || pr.x > WORLD.w + 20 || pr.y < -20 || pr.y > WORLD.h + 20) {
        var expiredInside = pr.life <= 0 && pr.x >= -20 && pr.x <= WORLD.w + 20 && pr.y >= -20 && pr.y <= WORLD.h + 20;
        this.projectiles.splice(i, 1);
        if (expiredInside && pr.explodeRadius > 0) {
          this._explodeProjectile(pr, this.getPlayer(pr.ownerId));
          if (this.status !== 'running') return;
        }
        continue;
      }
      var hit = null;
      if (pr.team === 99 || pr.team === 98) {
        // 敌方投射物 → 玩家
        for (var a = 0; a < this.players.length; a++) {
          var p = this.players[a];
          if (!p.alive || p.left) continue;
          if (dist(pr.x, pr.y, p.x, p.y) <= pr.r + p.r) { hit = p; break; }
        }
      } else if (this.mode === 'pvp') {
        for (var b = 0; b < this.players.length; b++) {
          var q = this.players[b];
          if (!q.alive || q.left || q.team === pr.team) continue;
          if (dist(pr.x, pr.y, q.x, q.y) <= pr.r + q.r) { hit = q; break; }
        }
      } else {
        for (var c = 0; c < this.enemies.length; c++) {
          var e = this.enemies[c];
          if (!e.alive) continue;
          if (dist(pr.x, pr.y, e.x, e.y) <= pr.r + e.r) { hit = e; break; }
        }
      }
      if (hit) {
        var owner = this.getPlayer(pr.ownerId);
        if (pr.explodeRadius > 0) {
          this._explodeProjectile(pr, owner);
          this.events.push({ type: 'impact', x: Math.round(pr.x), y: Math.round(pr.y), kind: pr.kind });
          this.projectiles.splice(i, 1);
          if (this.status !== 'running') return;
          continue;
        }
        this._dealDamage(hit, pr.dmg, owner);
        if (hit.alive && pr.slow > 0 && hit.kind !== 'player') {
          hit.slowTimer = Math.max(hit.slowTimer, pr.slowTime);
          hit.slowMul = Math.max(hit.slowMul, pr.slow);
        }
        this.events.push({ type: 'impact', x: Math.round(pr.x), y: Math.round(pr.y), kind: pr.kind });
        this.projectiles.splice(i, 1);
        if (this.status !== 'running') return;
      }
    }
  };

  FrostSim.prototype._updateWaves = function () {
    if (this.waveDelay > 0 || this.pendingNextWave) return;
    if (this.enemies.length > 0) return;
    var cfg = this.pveConfig;
    var inf = !!cfg.infinite;
    if (cfg.bossRush) {
      if (this.phase === 'boss') {
        var totalBosses = cfg.bossCount || 5;
        if (this.bossKills >= totalBosses) { this.end('victory', null); return; }
        this.pendingNextWave = true;
        this.waveDelay = 1.2;
        this.events.push({ type: 'waveClear', wave: this.wave, nextIn: 1.2, infinite: false });
      }
      return;
    }
    if (this.phase === 'waves') {
      if (cfg.bossEvery > 0 && this.wave % cfg.bossEvery === 0) {
        this._spawnBoss();
        return;
      }
      if (!inf && this.wave >= cfg.waves) { this.end('victory', null); return; }
      this.pendingNextWave = true;
      this.waveDelay = 1.0;
      this.events.push({ type: 'waveClear', wave: this.wave, nextIn: 1.0, infinite: inf });
    } else if (this.phase === 'boss') {
      if (!inf && this.wave >= cfg.waves) { this.end('victory', null); return; }
      this.pendingNextWave = true;
      this.waveDelay = 1.2;
      this.events.push({ type: 'waveClear', wave: this.wave, nextIn: 1.2, infinite: inf });
    }
  };

  FrostSim.prototype._pvpTimeout = function () {
    if (this.status !== 'running') return;
    var p0 = this.players[0], p1 = this.players[1];
    var k0 = this.pvp.kills[p0.id] || 0, k1 = this.pvp.kills[p1.id] || 0;
    var winner = null;
    if (k0 > k1) winner = p0.id;
    else if (k1 > k0) winner = p1.id;
    else {
      var h0 = p0.hp / p0.maxHp, h1 = p1.hp / p1.maxHp;
      if (h0 > h1 + 0.001) winner = p0.id;
      else if (h1 > h0 + 0.001) winner = p1.id;
    }
    this.end('timeout', winner);
  };

  FrostSim.prototype.end = function (reason, winnerId) {
    if (this.status === 'ended') return;
    this.status = 'ended';
    this.endReason = reason || 'end';
    this.winnerId = winnerId || null;
    this.pvp.finished = true;
    this.events.push({ type: 'end', reason: this.endReason, winnerId: this.winnerId });
  };

  FrostSim.prototype.removePlayer = function (pid, reason) {
    var p = this.getPlayer(pid);
    if (!p || p.left) return;
    p.left = true;
    p.alive = false;
    p.hp = 0;
    this.events.push({ type: 'playerLeft', id: p.id, name: p.name, reason: reason || 'left' });
    if (this.status !== 'running') return;
    if (this.mode === 'pvp') {
      var other = null;
      for (var k = 0; k < this.players.length; k++) if (this.players[k] !== p && !this.players[k].left) other = this.players[k];
      this.end('opponent_left', other ? other.id : null);
      return;
    }
    var anyAlive = false;
    for (var i = 0; i < this.players.length; i++) if (this.players[i].alive && !this.players[i].left) anyAlive = true;
    if (!anyAlive) this.end('all_left', null);
  };

  /* ---------- 结算 ---------- */
  FrostSim.prototype.settlePve = function (playerId, multiplier, rng) {
    var mul = multiplier === undefined || multiplier === null ? 1 : multiplier;
    var isBossRush = !!(this.pveConfig && this.pveConfig.bossRush);
    var clearBonus = (isBossRush && this.endReason === 'victory') ? (this.pveConfig.clearGold || 350) : 0;
    var baseGold = this.minionKills + clearBonus; // 1 小兵 = 1 金币；BOSS挑战通关额外 +350
    var gold = Math.floor(baseGold * mul + 1e-9);
    var ids = Array.isArray(playerId) ? playerId : [playerId];
    var owned = this.drops.filter(function (d) { return ids.indexOf(d.ownerId) >= 0; });
    var equips = [];
    for (var i = 0; i < owned.length; i++) {
      var keep = mul >= 1 ? true : (((rng || Math.random)()) < mul);
      if (keep) equips.push(owned[i].equip);
    }
    var ownedMats = this.materialsDropped.filter(function (m) { return ids.indexOf(m.ownerId) >= 0; });
    var matMap = {}, matOrder = [];
    ownedMats.forEach(function (m) {
      if (!matMap[m.material]) { matMap[m.material] = 0; matOrder.push(m.material); }
      matMap[m.material] += (m.amount || 1);
    });
    var materials = matOrder.map(function (name) { return { material: name, amount: matMap[name] }; });
    return {
      baseGold: baseGold,
      clearBonus: clearBonus,
      multiplier: mul,
      gold: gold,
      equips: equips,
      materials: materials,
      materialsDropped: ownedMats,
      minionKills: this.minionKills,
      bossKills: this.bossKills,
      totalMinions: this.pveConfig ? (this.pveConfig.infinite ? 0 : this.pveConfig.waves * this.pveConfig.perWave) : 0,
      infinite: !!(this.pveConfig && this.pveConfig.infinite),
      bossRush: isBossRush,
      bossTotal: isBossRush ? (this.pveConfig.bossCount || 5) : 0,
      dropsLost: owned.length - equips.length
    };
  };

  /* ---------- 快照 ---------- */
  FrostSim.prototype.snapshot = function (withEvents) {
    var players = this.players.map(function (p) {
      return {
        id: p.id, kind: 'player', charId: p.charId, team: p.team, name: p.name,
        x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10, r: p.r,
        hp: Math.max(0, Math.round(p.hp)), maxHp: p.maxHp, alive: p.alive, left: p.left,
        facing: Math.round(p.facing * 1000) / 1000,
        atkTimer: p.atkTimer, skillTimer: Math.round(p.skillTimer * 100) / 100,
        skillCd: CHARACTERS[p.charId].skillCd * p.cdMul,
        skill2Timer: Math.round(p.skill2Timer * 100) / 100,
        skill2Cd: (CHARACTERS[p.charId].skill2Cd || 0) * p.cdMul,
        shieldTimer: Math.round((p.shieldTimer || 0) * 100) / 100,
        rageTimer: Math.round((p.rageTimer || 0) * 100) / 100,
        barrage: p.barrage ? Math.round(p.barrage.t * 100) / 100 : 0,
        owner: p.owner || p.id, companion: !!p.companion,
        stunTimer: Math.round(p.stunTimer * 100) / 100,
        slowTimer: Math.round(p.slowTimer * 100) / 100,
        dashTimer: p.dashTimer, respawnTimer: Math.round(p.respawnTimer * 100) / 100,
        hitFlash: p.hitFlash, kills: p.kills, deaths: p.deaths, damageDealt: p.damageDealt
      };
    });
    var enemies = this.enemies.map(function (e) {
      return {
        id: e.id, kind: e.kind, variant: e.variant || 0,
        x: Math.round(e.x * 10) / 10, y: Math.round(e.y * 10) / 10, r: e.r,
        hp: Math.max(0, Math.round(e.hp)), maxHp: e.maxHp, alive: e.alive,
        facing: Math.round(e.facing * 1000) / 1000,
        slowTimer: Math.round(e.slowTimer * 100) / 100,
        stunTimer: Math.round(e.stunTimer * 100) / 100,
        hitFlash: e.hitFlash, slamWindup: e.slamWindup || 0,
        spawnT: e.spawnT || 0
      };
    });
    var projs = this.projectiles.map(function (p) {
      return {
        id: p.id, kind: p.kind, x: Math.round(p.x), y: Math.round(p.y),
        vx: Math.round(p.vx), vy: Math.round(p.vy), r: p.r
      };
    });
    var hazards = this.hazards.map(function (h) {
      return { id: h.id, kind: h.kind, x: h.x, y: h.y, r: h.r, timer: h.timer, total: h.total };
    });
    return {
      mode: this.mode, t: Math.round(this.t * 1000) / 1000, status: this.status,
      endReason: this.endReason, winnerId: this.winnerId,
      wave: this.wave, phase: this.phase, waveDelay: this.waveDelay,
      minionKills: this.minionKills, bossKills: this.bossKills,
      totalMinions: this.pveConfig ? (this.pveConfig.infinite ? 0 : this.pveConfig.waves * this.pveConfig.perWave) : 0,
      waves: this.pveConfig ? this.pveConfig.waves : 0,
      infinite: !!(this.pveConfig && this.pveConfig.infinite),
      bossEvery: this.pveConfig ? this.pveConfig.bossEvery : 0,
      pvp: { target: this.pvp.target, timeLeft: Math.round(this.pvp.timeLeft * 10) / 10, kills: Object.assign({}, this.pvp.kills) },
      players: players, enemies: enemies, projectiles: projs, hazards: hazards,
      events: withEvents === false ? [] : this.events.slice()
    };
  };

  return {
    VERSION: VERSION,
    WORLD: WORLD,
    CHARACTERS: CHARACTERS,
    CHAR_ORDER: CHAR_ORDER,
    ARCHETYPES: ARCHETYPES,
    RARITIES: RARITIES,
    RARITY_ORDER: RARITY_ORDER,
    EQUIPMENT: EQUIPMENT,
    EQUIP_MAP: EQUIP_MAP,
    MATERIALS_ENABLED: MATERIALS_ENABLED,
    MATERIAL_DROP_RULES: MATERIAL_DROP_RULES,
    MATERIAL_DROP_POOL: MATERIAL_DROP_POOL,
    PVE_PRESETS: PVE_PRESETS,
    FrostSim: FrostSim,
    makeRng: makeRng,
    makeSeed: makeSeed,
    sanitizePveConfig: sanitizePveConfig,
    sanitizeBonuses: sanitizeBonuses,
    rollEquipment: rollEquipment,
    bonusesFromEquip: bonusesFromEquip,
    equipScore: equipScore,
    clamp: clamp,
    dist: dist
  };
});