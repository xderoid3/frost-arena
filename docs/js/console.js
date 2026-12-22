/* ============================================================
 * 雪境乱斗 · 对话框指令解析（\ 帮助 / \1 加角色 / \2 加材料 / \3 加 \数）
 * 纯函数，浏览器与 Node 测试通用
 * ============================================================ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./core.js'));
  } else {
    root.FrostConsole = factory(root.FrostCore);
  }
})(typeof self !== 'undefined' ? self : this, function (Core) {
  'use strict';
  var CHARACTERS = Core.CHARACTERS;
  var ARCHETYPES = Core.ARCHETYPES;
  var CHAR_ORDER = Core.CHAR_ORDER;
  var ARCH_NAMES = { archer: '弓箭手', swordsman: '剑士', vanguard: '前锋', snowman: '雪人' };

  function totalMaterials(profile) {
    var t = 0, m = profile.materials || {};
    for (var k in m) if (Object.prototype.hasOwnProperty.call(m, k)) t += (Number(m[k]) || 0);
    return t;
  }

  function allRoster(profile) {
    var list = CHAR_ORDER.map(function (id) {
      var c = CHARACTERS[id];
      return {
        id: id, name: c.name, archetype: id, builtin: true,
        unlocked: (profile.unlocked || []).indexOf(id) >= 0,
        cost: id === 'snowman' ? { gold: 100, materials: {} } : null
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

  function costText(cost) {
    if (!cost) return '免费';
    var parts = [];
    if (cost.gold > 0) parts.push('金币' + cost.gold);
    var mats = cost.materials || {};
    for (var k in mats) if (mats[k] > 0) parts.push(k + mats[k]);
    return parts.length ? parts.join(' + ') : '免费';
  }

  function helpText(profile) {
    var roster = allRoster(profile);
    var rosterStr = roster.map(function (r) {
      return r.name + (r.unlocked ? '✓' : '✗(' + (r.cost ? costText(r.cost) : '未解锁') + ')');
    }).join('  ');
    var mats = profile.materials || {};
    var matKeys = Object.keys(mats);
    var matStr = matKeys.length ? matKeys.map(function (k) { return k + '×' + mats[k]; }).join('  ') : '未持有';
    return [
      '可用指令（有什么）：',
      '\\                                    查看本帮助',
      '\\1 [角色名] [金币N] [任意材料N / 材料名N ...]   增加角色（例：\\1 金币100 任意材料10）',
      '\\2 [材料名] 数量                      增加材料（例：\\2 任意材料10）',
      '\\3 [数量]                             增加 \\数（默认 +1）',
      '— 角色：' + rosterStr,
      '— 材料：' + matStr,
      '— 金币：' + (profile.gold || 0) + '    \\数：' + (profile.slashCount || 0)
    ].join('\n');
  }

  /* 把 "金币100" / "任意材料10" / "材料=10" 拆成 {name, num}；不像数量词返回 null */
  function splitAmount(tok) {
    var m = /^([^\d=:：xX×*]+?)[=:：xX×*]?(\d+)$/.exec(tok);
    if (!m) return null;
    return { name: m[1].trim(), num: parseInt(m[2], 10) };
  }

  function isCostName(name, strict) {
    if (name === '金币' || name === '任意材料') return true;
    if (/材料$/.test(name)) return true;
    if (strict === false) return true;
    return false;
  }

  function parseAddCharacter(rest, profile) {
    var tokens = rest ? rest.trim().split(/\s+/) : [];
    var nameParts = [];
    var cost = { gold: 0, materials: {} };
    var sawCost = false;
    for (var i = 0; i < tokens.length; i++) {
      var tok = tokens[i];
      // 纯数字：与前一个暂存的成本名配对（金币 100 / 任意材料 10）
      if (/^\d+$/.test(tok)) {
        if (nameParts.length && isCostName(nameParts[nameParts.length - 1], true)) {
          var prev = nameParts.pop();
          addCost(prev, parseInt(tok, 10));
          sawCost = true;
        }
        continue;
      }
      var sp = splitAmount(tok);
      if (sp && (isCostName(sp.name, true) || nameParts.length >= 1)) {
        addCost(sp.name, sp.num); sawCost = true;
        continue;
      }
      if ((tok === '金币' || tok === '任意材料') && i + 1 < tokens.length && /^\d+$/.test(tokens[i + 1])) {
        addCost(tok, parseInt(tokens[++i], 10)); sawCost = true;
        continue;
      }
      // 已有角色名后，出现「材料名 数量」按材料成本解析（如：\1 雪人猎手 冰晶 5）
      if (nameParts.length >= 1 && i + 1 < tokens.length && /^\d+$/.test(tokens[i + 1])) {
        addCost(tok, parseInt(tokens[++i], 10)); sawCost = true;
        continue;
      }
      nameParts.push(tok);
    }
    function addCost(kind, n) {
      if (!n || n <= 0) return;
      if (kind === '金币') cost.gold += n;
      else {
        cost.materials[kind] = (cost.materials[kind] || 0) + n;
      }
    }

    var name = nameParts.join('').trim();
    if (name.length > 12) name = name.slice(0, 12);
    if (!name) {
      profile.customCounter = (profile.customCounter || 0) + 1;
      do {
        name = '自定义角色' + profile.customCounter;
        profile.customCounter++;
      } while (allRoster(profile).some(function (r) { return r.name === name; }));
      profile.customCounter--;
    }
    // 重名检查
    var exists = allRoster(profile).some(function (r) { return r.name === name; });
    if (exists) return { ok: false, message: '角色「' + name + '」已存在。输入 \\ 查看现有角色。' };

    var arch = null;
    if (/弓|箭|射|弩/.test(name)) arch = 'archer';
    else if (/剑|刀|刺|侠/.test(name)) arch = 'swordsman';
    else if (/前锋|盾|骑|坦|卫|骑/.test(name)) arch = 'vanguard';
    else if (/雪|冰|霜|冬|寒/.test(name)) arch = 'snowman';
    if (!arch) arch = ARCHETYPES[(profile.customChars || []).length % ARCHETYPES.length];

    var cc = {
      id: 'custom_' + Date.now().toString(36) + '_' + Math.floor(Math.random() * 1e5).toString(36),
      name: name,
      archetype: arch,
      cost: sawCost ? cost : null
    };
    profile.customChars = profile.customChars || [];
    profile.customChars.push(cc);
    if (!sawCost) {
      profile.unlocked = profile.unlocked || [];
      if (profile.unlocked.indexOf(cc.id) < 0) profile.unlocked.push(cc.id);
    }
    return {
      ok: true,
      changed: true,
      message: '已增加角色「' + name + '」\n模板：' + ARCH_NAMES[arch] + '　解锁条件：' + (sawCost ? costText(cost) : '免费（已解锁）')
    };
  }

  function parseAddMaterial(rest, profile) {
    var tokens = rest ? rest.trim().split(/\s+/) : [];
    if (!tokens.length) return applyPairs([{ name: '任意材料', num: 1 }]);
    var pairs = [];
    var i = 0;
    while (i < tokens.length) {
      var tok = tokens[i];
      if (/^\d+$/.test(tok)) {
        // 裸数字 → 任意材料
        pairs.push({ name: '任意材料', num: parseInt(tok, 10) });
        i++; continue;
      }
      var sp = splitAmount(tok);
      if (sp) {
        if (sp.name === '金币' || sp.name.toLowerCase() === 'gold') pairs.push({ name: '金币', num: sp.num });
        else pairs.push({ name: sp.name, num: sp.num });
        i++; continue;
      }
      // 名称 + 后面的数字
      if (i + 1 < tokens.length && /^\d+$/.test(tokens[i + 1])) {
        pairs.push({ name: tok, num: parseInt(tokens[i + 1], 10) });
        i += 2; continue;
      }
      pairs.push({ name: tok, num: 1 });
      i++;
    }
    return applyPairs(pairs);

    function applyPairs(list) {
      profile.materials = profile.materials || {};
      var msgs = [];
      for (var j = 0; j < list.length; j++) {
        var p = list[j];
        if (!p || !(p.num > 0)) continue;
        if (p.name === '金币' || p.name.toLowerCase() === 'gold') {
          profile.gold = (profile.gold || 0) + p.num;
          msgs.push('金币 ×' + p.num + '（当前：' + profile.gold + '）');
        } else {
          var nm = p.name === '材料' ? '任意材料' : p.name;
          profile.materials[nm] = (profile.materials[nm] || 0) + p.num;
          msgs.push(nm + ' ×' + p.num + '（当前：' + profile.materials[nm] + '）');
        }
      }
      if (!msgs.length) return { ok: false, message: '用法：\\2 任意材料10  或  \\2 冰晶 5' };
      return { ok: true, changed: true, message: '已增加材料：' + msgs.join('；') };
    }
  }

  function parseAddSlash(rest, profile) {
    var t = (rest || '').trim();
    var n = 1;
    if (t) {
      var m = /^(\d+)$/.exec(t);
      if (!m) return { ok: false, message: '用法：\\3 5（给 \\数 增加 5，不填默认 +1）' };
      n = parseInt(m[1], 10);
    }
    if (!(n > 0)) return { ok: false, message: '数量需要是正整数。' };
    profile.slashCount = (profile.slashCount || 0) + n;
    return { ok: true, changed: true, message: '\\数 已增加 ' + n + '，当前 \\数：' + profile.slashCount };
  }

  function execute(raw, profile) {
    raw = String(raw == null ? '' : raw).trim();
    if (!raw) return { ok: false, message: '输入 \\ 查看可用指令。' };
    if (raw[0] !== '\\') return { ok: false, message: '指令要以反斜杠 \\ 开头，输入 \\ 查看有什么。' };
    if (raw === '\\') return { ok: true, message: helpText(profile), changed: false };
    var cmd = raw[1];
    var rest = raw.slice(2).trim();
    if (cmd === '1') return parseAddCharacter(rest, profile);
    if (cmd === '2') return parseAddMaterial(rest, profile);
    if (cmd === '3') return parseAddSlash(rest, profile);
    return { ok: false, message: '未知指令 \\' + cmd + '，输入 \\ 查看可用指令。' };
  }

  return {
    execute: execute,
    helpText: helpText,
    allRoster: allRoster,
    totalMaterials: totalMaterials,
    costText: costText,
    splitAmount: splitAmount
  };
});