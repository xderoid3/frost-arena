/* 雪境乱斗 · 核心规则与指令自测（node tests/core.test.js） */
const assert = require('assert');
const Core = require('../www/js/core.js');
const Console = require('../www/js/console.js');

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  PASS  ' + name); }
  catch (e) { console.error('  FAIL  ' + name + '\n' + (e.stack || e)); process.exitCode = 1; }
}
function makePveSim(cfg, opts) {
  opts = opts || {};
  const players = opts.players || [{ id: 'local', name: '测试员', charId: opts.charId || 'archer', bonuses: opts.bonuses || {} }];
  return new Core.FrostSim({ mode: 'pve', seed: opts.seed || 123456, config: cfg, players });
}
function runSim(sim, maxT, step, onTick) {
  step = step || 1 / 30;
  for (let i = 0; i < maxT / step && sim.status === 'running'; i++) {
    if (onTick) onTick(sim, i);
    sim.update(step);
  }
  return sim.drainEvents();
}

console.log('== 角色与配置 ==');
test('免费角色为弓箭手/剑士/前锋，雪人需 100 金币', () => {
  assert.deepStrictEqual(Core.CHAR_ORDER, ['archer', 'swordsman', 'vanguard', 'snowman']);
  assert.strictEqual(Core.CHARACTERS.archer.name, '弓箭手');
  assert.strictEqual(Core.CHARACTERS.swordsman.name, '剑士');
  assert.strictEqual(Core.CHARACTERS.vanguard.name, '前锋');
  assert.strictEqual(Core.CHARACTERS.snowman.name, '雪人');
  assert.strictEqual(Core.CHARACTERS.snowman.free, false);
  assert.strictEqual(Core.CHARACTERS.archer.free, true);
});
test('小局 = 5 波 × 2 = 10 小兵、无 BOSS', () => {
  const c = Core.sanitizePveConfig({ id: 'small' });
  assert.strictEqual(c.waves * c.perWave, 10);
  assert.strictEqual(c.bossEvery, 0);
});
test('大局 = 5 波 × 4 = 20 小兵、5 波一 BOSS', () => {
  const c = Core.sanitizePveConfig({ id: 'big' });
  assert.strictEqual(c.waves * c.perWave, 20);
  assert.strictEqual(c.bossEvery, 5);
});
test('材料掉落池为空（材料未做，BOSS 不会掉材料）', () => {
  assert.strictEqual(Core.MATERIALS_ENABLED, false);
  assert.strictEqual(Core.MATERIAL_DROP_POOL.length, 0);
});

console.log('== 单机 PVE 小局 ==');
test('小局固定刷 10 小兵、无 BOSS、1 小兵 1 金币', () => {
  const sim = makePveSim({ id: 'small' }, { seed: 111 });
  const events = runSim(sim, 120, 1 / 30, (s) => { s.players[0].hp = 9999; }); // 保证存活，校验刷怪规则
  assert.strictEqual(sim.totalMinionsSpawned, 10, '刷怪数应为 10，实际 ' + sim.totalMinionsSpawned);
  assert.strictEqual(sim.minionKills, 10);
  assert.strictEqual(sim.bossKills, 0);
  assert.strictEqual(sim.status, 'ended');
  assert.strictEqual(sim.endReason, 'victory');
  const goldEvents = events.filter(e => e.type === 'gold');
  assert.strictEqual(goldEvents.length, 10);
  assert.ok(goldEvents.every(e => e.amount === 1));
  const rew = sim.settlePve('local', 1);
  assert.strictEqual(rew.gold, 10);
  assert.strictEqual(rew.equips.length, 0);
  assert.deepStrictEqual(rew.materials, []);
});

console.log('== 单机 PVE 大局 ==');
test('大局刷 20 小兵 + 1 BOSS；BOSS 掉 1 件装备；不掉材料', () => {
  const sim = makePveSim({ id: 'big' }, { seed: 222 });
  let bossSpawnAtMinions = -1;
  const events = runSim(sim, 240, 1 / 30, (s) => {
    s.players[0].hp = 9999;
    s.players[0].x = 450; s.players[0].y = 300;
    if (s.enemies.some(e => e.kind === 'boss') && bossSpawnAtMinions < 0) bossSpawnAtMinions = s.totalMinionsSpawned;
  });
  assert.strictEqual(sim.totalMinionsSpawned, 20, '小兵总数应为 20');
  assert.strictEqual(bossSpawnAtMinions, 20, 'BOSS 应在 20 小兵（5 波）之后出现');
  assert.strictEqual(sim.bossKills, 1);
  assert.strictEqual(sim.minionKills, 20);
  assert.strictEqual(sim.status, 'ended');
  assert.strictEqual(sim.endReason, 'victory');
  assert.strictEqual(sim.drops.length, 1);
  assert.strictEqual(sim.drops[0].ownerId, 'local');
  assert.ok(sim.drops[0].equip && sim.drops[0].equip.tplId);
  assert.ok(Core.RARITIES[sim.drops[0].equip.rarity]);
  assert.strictEqual(events.filter(e => e.type === 'drop').length, 1);
  assert.strictEqual(events.filter(e => e.type === 'materialDrop').length, 0);
  const rew = sim.settlePve('local', 1);
  assert.strictEqual(rew.gold, 20);
  assert.strictEqual(rew.equips.length, 1);
  assert.strictEqual(rew.equips[0].tplId, sim.drops[0].equip.tplId);
  assert.strictEqual(rew.materials.length, 0);
});
test('BOSS 必掉装备、且装备随机品质覆盖合法表', () => {
  const ids = new Set();
  for (let i = 0; i < 80; i++) {
    const eq = Core.rollEquipment(Core.makeRng(1000 + i));
    assert.ok(Core.EQUIP_MAP[eq.tplId], '未知装备 ' + eq.tplId);
    assert.strictEqual(Core.EQUIP_MAP[eq.tplId].rarity, eq.rarity);
    ids.add(eq.tplId);
  }
  assert.ok(ids.size >= 6, '随机结果应覆盖多种装备，实际 ' + ids.size);
});
test('玩家死亡时立即结束并可按已击杀小兵结算', () => {
  const sim = makePveSim({ id: 'small' }, { seed: 333, charId: 'archer' });
  runSim(sim, 60, 1 / 30, (s) => {
    if (s.phase === 'waves' && s.minionKills >= 3 && s.players[0].alive) {
      s._dealDamage(s.players[0], 99999, null);
    }
  });
  assert.strictEqual(sim.status, 'ended');
  assert.strictEqual(sim.endReason, 'defeat');
  const rew = sim.settlePve('local', 1);
  assert.strictEqual(rew.gold, sim.minionKills);
  assert.ok(rew.gold >= 3 && rew.gold < 10);
});
test('单机自愿退出：按当前进度结算', () => {
  const sim = makePveSim({ id: 'small' }, { seed: 444 });
  // 手动跑 3.5 秒，保证已击杀至少 1 只（如果还没击杀则直接造 1 个击杀再结算）
  runSim(sim, 3.5, 1 / 30, (s) => { s.players[0].hp = 9999; });
  const before = sim.minionKills;
  const rew = sim.settlePve('local', 1);
  assert.strictEqual(rew.gold, before); // 1 小兵 = 1 金币
  assert.strictEqual(rew.multiplier, 1);
});
test('联机 PVE 结算 ×0.2：金币向下取整、装备 20% 概率保留', () => {
  const sim = makePveSim({ id: 'big' }, { seed: 555 });
  runSim(sim, 240, 1 / 30, (s) => { s.players[0].hp = 9999; s.players[0].x = 450; s.players[0].y = 300; });
  assert.strictEqual(sim.minionKills, 20);
  assert.strictEqual(sim.drops.length, 1);
  const rKeep = sim.settlePve('local', 0.2, () => 0.1);
  assert.strictEqual(rKeep.gold, 4); // floor(20 * 0.2)
  assert.strictEqual(rKeep.equips.length, 1);
  const rLose = sim.settlePve('local', 0.2, () => 0.5);
  assert.strictEqual(rLose.gold, 4);
  assert.strictEqual(rLose.equips.length, 0);
  assert.strictEqual(rLose.dropsLost, 1);
});
test('自定义 PVE 配置：每 5 波一个 BOSS', () => {
  const c = Core.sanitizePveConfig({ id: 'custom', waves: 7, perWave: 2, bossEvery: 5, hpMul: 1.2, dmgMul: 0.9 });
  assert.strictEqual(c.waves, 7); assert.strictEqual(c.perWave, 2);
  assert.strictEqual(c.bossEvery, 5);
  const sim = makePveSim(c, { seed: 777 });
  runSim(sim, 300, 1 / 30, (s) => { s.players[0].hp = 9999; s.players[0].x = 450; s.players[0].y = 300; });
  assert.strictEqual(sim.totalMinionsSpawned, 14);
  assert.strictEqual(sim.bossKills, 1, '7 波应只在第 5 波后出 1 个 BOSS');
  assert.strictEqual(sim.status, 'ended');
  assert.strictEqual(sim.endReason, 'victory');
});

console.log('== 联机 PVP 1v1 ==');
test('PVP 1v1：先拿 3 杀获胜，死亡后复活', () => {
  const sim = new Core.FrostSim({
    mode: 'pvp', seed: 999,
    players: [
      { id: 'A', name: '甲', charId: 'swordsman' },
      { id: 'B', name: '乙', charId: 'archer' }
    ]
  });
  assert.strictEqual(sim.players.length, 2);
  let sawRespawn = false, sawKill = false;
  for (let i = 0; i < 6000 && sim.status === 'running'; i++) {
    // A 一直追着 B 打；B 站桩（自动射击）
    const A = sim.players[0], B = sim.players[1];
    if (A.alive) {
      const tx = B.alive ? B.x : B.spawnX, ty = B.alive ? B.y : B.spawnY;
      const dx = tx - A.x, dy = ty - A.y, d = Math.hypot(dx, dy) || 1;
      if (d > 58) sim.setInput('A', { mx: dx / d, my: dy / d, skill: i % 150 === 0 });
      else sim.setInput('A', { mx: 0, my: 0, skill: i % 150 === 0 });
    }
    const evs = sim.drainEvents();
    if (evs.some(e => e.type === 'respawn')) sawRespawn = true;
    if (evs.some(e => e.type === 'pvpKill')) sawKill = true;
    sim.update(1 / 30);
  }
  const evs = sim.drainEvents();
  if (evs.some(e => e.type === 'respawn')) sawRespawn = true;
  if (evs.some(e => e.type === 'pvpKill')) sawKill = true;
  assert.ok(sawKill, '应出现击杀');
  assert.ok(sawRespawn, '应出现复活');
  assert.strictEqual(sim.status, 'ended');
  assert.strictEqual(sim.endReason, 'ko');
  assert.strictEqual(sim.winnerId, 'A');
  assert.strictEqual(sim.players[0].kills, 3);
});
test('PVP 断线/退出：对手离场直接结束', () => {
  const sim = new Core.FrostSim({ mode: 'pvp', seed: 1, players: [{ id: 'A', name: '甲', charId: 'archer' }, { id: 'B', name: '乙', charId: 'archer' }] });
  sim.removePlayer('B', 'left');
  assert.strictEqual(sim.status, 'ended');
  assert.strictEqual(sim.endReason, 'opponent_left');
});
test('装备加成会进入角色属性', () => {
  const bonuses = Core.sanitizeBonuses(Core.bonusesFromEquip({ tplId: 'aurora_blade' }));
  assert.ok(bonuses.atkPct > 0);
  const sim = new Core.FrostSim({ mode: 'pve', config: { id: 'small' }, players: [{ id: 'local', charId: 'archer', bonuses }] });
  assert.ok(sim.players[0].atk > Core.CHARACTERS.archer.atk);
  assert.ok(sim.players[0].cdMul < 1);
});

console.log('== 对话框指令 ==');
function newProfile() {
  return { gold: 0, materials: {}, slashCount: 0, unlocked: ['archer', 'swordsman', 'vanguard'], customChars: [], customCounter: 0 };
}
test('\\ 返回帮助（有什么）', () => {
  const p = newProfile();
  const r = Console.execute('\\', p);
  assert.ok(r.ok);
  assert.ok(r.message.includes('可用指令'));
  assert.ok(r.message.includes('\\1') && r.message.includes('\\2') && r.message.includes('\\3'));
  assert.ok(r.message.includes('弓箭手') && r.message.includes('雪人'));
});
test('\\1 金币100 任意材料10 → 新增一个需该条件的角色', () => {
  const p = newProfile();
  const r = Console.execute('\\1 金币100 任意材料10', p);
  assert.ok(r.ok, r.message);
  assert.strictEqual(p.customChars.length, 1);
  const c = p.customChars[0];
  assert.strictEqual(c.name, '自定义角色1');
  assert.strictEqual(c.cost.gold, 100);
  assert.strictEqual(c.cost.materials['任意材料'], 10);
  assert.strictEqual(p.unlocked.includes(c.id), false);
});
test('\\1 雪人猎手 金币 80 冰晶 5 → 按名字关键词选模板并解析空格数量', () => {
  const p = newProfile();
  const r = Console.execute('\\1 雪人猎手 金币 80 冰晶 5', p);
  assert.ok(r.ok, r.message);
  const c = p.customChars[0];
  assert.strictEqual(c.name, '雪人猎手');
  assert.strictEqual(c.archetype, 'snowman');
  assert.strictEqual(c.cost.gold, 80);
  assert.strictEqual(c.cost.materials['冰晶'], 5);
});
test('\\1 免费角色 → 直接解锁；重名报错', () => {
  const p = newProfile();
  const r = Console.execute('\\1 风行者', p);
  assert.ok(r.ok);
  assert.ok(p.unlocked.includes(p.customChars[0].id));
  assert.strictEqual(p.customChars[0].cost, null);
  const r2 = Console.execute('\\1 风行者', p);
  assert.strictEqual(r2.ok, false);
  assert.ok(r2.message.includes('已存在'));
});
test('\\2 任意材料10 / 冰晶 5 / 裸数字 / 金币100', () => {
  const p = newProfile();
  Console.execute('\\2 任意材料10', p);
  assert.strictEqual(p.materials['任意材料'], 10);
  Console.execute('\\2 冰晶 5', p);
  assert.strictEqual(p.materials['冰晶'], 5);
  Console.execute('\\2 7', p);
  assert.strictEqual(p.materials['任意材料'], 17);
  Console.execute('\\2 金币100', p);
  assert.strictEqual(p.gold, 100);
  assert.strictEqual(Console.totalMaterials(p), 22);
});
test('\\3 增加 \\数（默认 +1 / 指定 +N / 非法参数）', () => {
  const p = newProfile();
  Console.execute('\\3', p); assert.strictEqual(p.slashCount, 1);
  Console.execute('\\3 9', p); assert.strictEqual(p.slashCount, 10);
  const bad = Console.execute('\\3 abc', p); assert.strictEqual(bad.ok, false);
  const bad2 = Console.execute('\\3 0', p); assert.strictEqual(bad2.ok, false);
  assert.strictEqual(p.slashCount, 10);
});
test('未知指令与缺少反斜杠给提示', () => {
  const p = newProfile();
  assert.strictEqual(Console.execute('\\9', p).ok, false);
  assert.strictEqual(Console.execute('金币100', p).ok, false);
  assert.strictEqual(Console.execute('', p).ok, false);
});

console.log('== v2.0 改版：无尽模式 / 阵容队友 / 雪人双技能 ==');
test('无尽·高局：无限波次、每 5 波 1 BOSS、不会在 5 波后自动通关', () => {
  const c = Core.sanitizePveConfig({ id: 'endless' });
  assert.strictEqual(c.infinite, true);
  assert.strictEqual(c.bossEvery, 5);
  const sim = makePveSim({ id: 'endless' }, { seed: 7, charId: 'archer' });
  const p = sim.players[0];
  p.atk = 99999; p.atkCd = 0.02; p.range = 3000; p.speed = 600;
  let events = [];
  for (let i = 0; i < 3600 && sim.status === 'running'; i++) {
    sim.update(1 / 30);
    events = events.concat(sim.drainEvents());
    if (sim.wave >= 6 && sim.bossKills >= 1) break;
  }
  assert.strictEqual(sim.status, 'running');
  assert.ok(sim.wave >= 6, '应进入第 6 波以上，实际 ' + sim.wave);
  assert.ok(sim.bossKills >= 1, '应击败过至少 1 个 BOSS');
  const snap = sim.snapshot(false);
  assert.strictEqual(snap.infinite, true);
  assert.strictEqual(snap.totalMinions, 0);
  const settle = sim.settlePve('local', 1);
  assert.strictEqual(settle.infinite, true);
  assert.strictEqual(settle.totalMinions, 0);
});
test('雪人技能1「雪球狂砸」：持续 5 秒、每秒 2 发（共 10 发）', () => {
  const sim = makePveSim({ id: 'custom', waves: 1, perWave: 1, bossEvery: 0 }, { seed: 21, charId: 'snowman' });
  const p = sim.players[0];
  p.range = 0; p.atkTimer = 99; // 禁用普攻
  sim.enemies.forEach(e => { e.hp = 999999; e.maxHp = 999999; }); // 不让小兵提前死亡结束对局
  sim.setInput('local', { mx: 0, my: 0, skill: true });
  sim.update(1 / 30);
  assert.ok(p.barrage, '应进入雪球狂砸状态');
  assert.strictEqual(Core.CHARACTERS.snowman.skillName, '雪球狂砸');
  assert.ok(p.skillTimer > 8, '技能1应进入冷却');
  const evs0 = sim.drainEvents();
  let shots = evs0.filter(e => e.type === 'shoot' && e.kind === 'snowball').length;
  const steps = Math.round(5.2 * 30);
  for (let i = 0; i < steps && sim.status === 'running'; i++) {
    sim.update(1 / 30);
    shots += sim.drainEvents().filter(e => e.type === 'shoot' && e.kind === 'snowball').length;
  }
  assert.strictEqual(shots, 10, '5 秒内应恰好发射 10 发雪球，实际 ' + shots);
  assert.strictEqual(p.barrage, null, '5 秒后雪球狂砸结束');
});
test('雪人技能2为原「极寒暴雪」：独立冷却、范围伤害与冻结/减速', () => {
  const sim = makePveSim({ id: 'custom', waves: 1, perWave: 1, bossEvery: 0 }, { seed: 22, charId: 'snowman' });
  const p = sim.players[0];
  const enemy = sim.enemies[0];
  enemy.x = p.x + 60; enemy.y = p.y;
  sim.setInput('local', { mx: 0, my: 0, skill2: true });
  sim.update(1 / 30);
  const evs = sim.drainEvents();
  assert.ok(evs.some(e => e.type === 'skill' && e.name === '极寒暴雪'), '应释放极寒暴雪');
  assert.ok(evs.some(e => e.type === 'aoe' && e.kind === 'blizzard'), '应有暴雪范围特效');
  assert.ok(p.skill2Timer > 8, '技能2应进入独立冷却');
  assert.strictEqual(p.skillTimer, 0, '技能2不应占用技能1冷却');
  assert.ok(enemy.slowTimer > 0 || !enemy.alive, '命中敌人应减速或击杀');
});
test('阵容：5 名角色同时出战且出生位置不重叠', () => {
  const players = [
    { id: 'local', charId: 'archer', owner: 'local' },
    { id: 'a1', charId: 'swordsman', owner: 'local', companion: true, ai: true },
    { id: 'a2', charId: 'vanguard', owner: 'local', companion: true, ai: true },
    { id: 'a3', charId: 'snowman', owner: 'local', companion: true, ai: true },
    { id: 'a4', charId: 'archer', owner: 'local', companion: true, ai: true }
  ];
  const sim = makePveSim({ id: 'big' }, { seed: 31, players });
  assert.strictEqual(sim.players.length, 5);
  const xs = sim.players.map(p => p.spawnX);
  assert.strictEqual(new Set(xs).size, 5, '5 名角色出生点应各不相同');
  assert.ok(Math.min(...xs) > 0 && Math.max(...xs) < Core.WORLD.w);
  assert.strictEqual(sim.players.filter(p => p.ai).length, 4);
  assert.strictEqual(sim.players.filter(p => p.companion).length, 4);
});
test('阵容队友 AI：会自动移动与作战；玩家接管后关闭该角色 AI', () => {
  const players = [
    { id: 'local', charId: 'archer', owner: 'local' },
    { id: 'a1', charId: 'swordsman', owner: 'local', companion: true, ai: true },
    { id: 'a2', charId: 'vanguard', owner: 'local', companion: true, ai: true }
  ];
  const sim = makePveSim({ id: 'big' }, { seed: 32, players });
  const start = sim.players.map(p => ({ x: p.x, y: p.y }));
  for (let i = 0; i < 180 && sim.status === 'running'; i++) {
    sim.setInput('local', { mx: 0, my: 0 });
    sim.update(1 / 30);
    sim.drainEvents();
  }
  let moved = 0;
  for (let i = 1; i < sim.players.length; i++) {
    if (Math.hypot(sim.players[i].x - start[i].x, sim.players[i].y - start[i].y) > 25) moved++;
  }
  assert.ok(moved >= 1, '至少 1 名 AI 队友应主动移动接近敌人');
  const mate = sim.players[1];
  assert.strictEqual(mate.ai, true);
  sim.setInput(mate.id, { mx: 1, my: 0, skill: true });
  assert.strictEqual(mate.ai, false, '真人接管后应关闭 AI');
  assert.ok(mate.skillQueued, '接管输入应能排队技能');
});
test('阵容主战阵亡：队友存活则战斗继续，全队阵亡才判负并触发 groupDown', () => {
  const players = [
    { id: 'local', charId: 'archer', owner: 'local' },
    { id: 'a1', charId: 'swordsman', owner: 'local', companion: true, ai: true }
  ];
  const sim = makePveSim({ id: 'small' }, { seed: 33, players });
  sim.drainEvents();
  sim._dealDamage(sim.players[0], 99999, null);
  let evs = sim.drainEvents();
  assert.strictEqual(sim.status, 'running', '还有队友存活，不应结束');
  assert.ok(!evs.some(e => e.type === 'groupDown'), '队伍尚未全灭，不应触发 groupDown');
  sim._dealDamage(sim.players[1], 99999, null);
  evs = sim.drainEvents();
  assert.ok(evs.some(e => e.type === 'groupDown' && e.owner === 'local'), '全队阵亡应触发 groupDown');
  assert.strictEqual(sim.status, 'ended');
  assert.strictEqual(sim.endReason, 'defeat');
});
test('阵容结算：主战 + 队友的 BOSS 装备一起归入本队结算', () => {
  const players = [
    { id: 'local', charId: 'archer', owner: 'local' },
    { id: 'a1', charId: 'swordsman', owner: 'local', companion: true, ai: true },
    { id: 'a2', charId: 'snowman', owner: 'local', companion: true, ai: true }
  ];
  const sim = makePveSim({ id: 'big' }, { seed: 34, players });
  sim.minionKills = 17;
  const eq1 = Core.rollEquipment(Core.makeRng(1));
  const eq2 = Core.rollEquipment(Core.makeRng(2));
  sim.drops.push({ ownerId: 'local', equip: eq1, from: 'boss', x: 0, y: 0 });
  sim.drops.push({ ownerId: 'a2', equip: eq2, from: 'boss', x: 0, y: 0 });
  const single = sim.settlePve('local', 1);
  assert.strictEqual(single.equips.length, 1, '只传主战 id 只拿到主战自己的掉落');
  const team = sim.settlePve(['local', 'a1', 'a2'], 1);
  assert.strictEqual(team.gold, 17);
  assert.strictEqual(team.equips.length, 2, '整队结算应包含队友归属的装备');
  assert.strictEqual(team.totalMinions, 20);
});
test('BOSS 装备优先归属真人主战而非 AI 队友', () => {
  const players = [
    { id: 'local', charId: 'archer', owner: 'local' },
    { id: 'a1', charId: 'swordsman', owner: 'local', companion: true, ai: true }
  ];
  const sim = makePveSim({ id: 'big' }, { seed: 35, players });
  sim.drainEvents();
  for (let i = 0; i < 8; i++) sim._bossLoot({ x: 100, y: 100 }, sim.players[0]);
  assert.strictEqual(sim.drops.length, 8);
  assert.ok(sim.drops.every(d => d.ownerId === 'local'), '有真人主战存活时 BOSS 装备应归真人主战');
});

test('阵容上限 ∞：12 名角色（含重复角色）自动换行出生、互不重叠', () => {
  const players = [];
  const chars = ['archer', 'snowman', 'swordsman', 'vanguard'];
  for (let i = 0; i < 12; i++) {
    players.push({ id: i === 0 ? 'local' : ('a' + i), charId: chars[i % chars.length], owner: 'local', companion: i > 0, ai: i > 0 });
  }
  const sim = makePveSim({ id: 'big' }, { seed: 36, players });
  assert.strictEqual(sim.players.length, 12, '应创建 12 名角色');
  assert.strictEqual(sim.players.filter(p => p.companion).length, 11);
  const pts = sim.players.map(p => ({ x: p.spawnX, y: p.spawnY }));
  assert.ok(pts.every(pt => pt.x > 0 && pt.x < Core.WORLD.w && pt.y > 0 && pt.y < Core.WORLD.h), '出生点应都在战场内');
  let minD = Infinity;
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
    minD = Math.min(minD, Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y));
  }
  assert.ok(minD > 30, '12 名角色出生点最小间距应大于 30，实际 ' + minD.toFixed(1));
  // 重复角色也能正常跑数帧
  for (let i = 0; i < 15 && sim.status === 'running'; i++) { sim.update(1 / 30); sim.drainEvents(); }
  assert.ok(sim.players.length === 12);
});

console.log('\n通过 ' + passed + ' 项测试');