/* 雪境乱斗 · 核心规则自测（node tests/core.test.js） */
const assert = require('assert');
const Core = require('../www/js/core.js');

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
test('角色表：免费 弓箭手/剑士/前锋，雪人/盔甲/熔岩弓箭手为解锁角色', () => {
  assert.deepStrictEqual(Core.CHAR_ORDER, ['archer', 'swordsman', 'vanguard', 'snowman', 'armor', 'lava', 'zombie', 'zombiePro']);
  assert.strictEqual(Core.CHARACTERS.archer.name, '弓箭手');
  assert.strictEqual(Core.CHARACTERS.swordsman.name, '剑士');
  assert.strictEqual(Core.CHARACTERS.vanguard.name, '前锋');
  assert.strictEqual(Core.CHARACTERS.snowman.name, '雪人');
  assert.strictEqual(Core.CHARACTERS.snowman.free, false);
  assert.strictEqual(Core.CHARACTERS.archer.free, true);
  assert.strictEqual(Core.CHARACTERS.armor.name, '盔甲');
  assert.strictEqual(Core.CHARACTERS.armor.free, false);
  assert.strictEqual(Core.CHARACTERS.armor.skillName, '旋劈');
  assert.strictEqual(Core.CHARACTERS.armor.skill2Name, '护盾');
  assert.ok(Core.CHARACTERS.armor.skillCd > 0 && Core.CHARACTERS.armor.skill2Cd > 0);
  assert.strictEqual(Core.CHARACTERS.lava.name, '熔岩弓箭手');
  assert.strictEqual(Core.CHARACTERS.lava.free, false);
  assert.strictEqual(Core.CHARACTERS.lava.role, '远程');
  assert.strictEqual(Core.CHARACTERS.lava.skillName, '熔岩箭雨');
  assert.strictEqual(Core.CHARACTERS.lava.skill2Name, '熔岩爆裂');
  assert.ok(Core.CHARACTERS.lava.range >= 280 && Core.CHARACTERS.lava.skillCd > 0 && Core.CHARACTERS.lava.skill2Cd > 0);
  assert.strictEqual(Core.CHARACTERS.zombie.name, '尸变剑士1.0 ASD 研究体');
  assert.strictEqual(Core.CHARACTERS.zombie.free, false);
  assert.strictEqual(Core.CHARACTERS.zombie.role, '近战');
  assert.strictEqual(Core.CHARACTERS.zombie.skillName, '腐化回旋斩');
  assert.strictEqual(Core.CHARACTERS.zombie.skill2Name, 'ASD 暴走');
  assert.ok(Core.CHARACTERS.zombie.skillCd > 0 && Core.CHARACTERS.zombie.skill2Cd > 0);
  assert.strictEqual(Core.CHARACTERS.zombiePro.name, '尸变剑士1.2 PRO');
  assert.strictEqual(Core.CHARACTERS.zombiePro.title, '正式品 · 暗蚀完成体');
  assert.strictEqual(Core.CHARACTERS.zombiePro.free, false);
  assert.strictEqual(Core.CHARACTERS.zombiePro.role, '近战');
  assert.strictEqual(Core.CHARACTERS.zombiePro.skillName, '血蚀风暴');
  assert.strictEqual(Core.CHARACTERS.zombiePro.skill2Name, 'PRO 超频');
  assert.ok(Core.CHARACTERS.zombiePro.hp > Core.CHARACTERS.zombie.hp, 'PRO 血量应高于 1.0');
  assert.ok(Core.CHARACTERS.zombiePro.atk > Core.CHARACTERS.zombie.atk, 'PRO 攻击应高于 1.0');
  assert.ok(Core.CHARACTERS.zombiePro.atkCd < Core.CHARACTERS.zombie.atkCd, 'PRO 攻速应快于 1.0');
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
test('材料系统已开启：BOSS 25% 掉「装甲」×1、45% 掉「黑暗半固体」×1（独立判定）', () => {
  assert.strictEqual(Core.MATERIALS_ENABLED, true);
  assert.deepStrictEqual(Core.MATERIAL_DROP_RULES, [
    { material: '装甲', chance: 0.25 },
    { material: '黑暗半固体', chance: 0.45 }
  ]);
  assert.deepStrictEqual(Core.MATERIAL_DROP_POOL, ['装甲', '黑暗半固体']);
});

console.log('== BOSS挑战 ==');
test('BOSS挑战预设：5 个 BOSS、无小兵、通关奖励 350 金币', () => {
  const c = Core.sanitizePveConfig({ id: 'bossrush' });
  assert.strictEqual(c.id, 'bossrush');
  assert.strictEqual(c.label, 'BOSS挑战');
  assert.strictEqual(c.bossRush, true);
  assert.strictEqual(c.bossCount, 5);
  assert.strictEqual(c.clearGold, 350);
  assert.strictEqual(c.perWave, 0);
  assert.strictEqual(c.waves, 5);
});
function makeBossRushSim(seed) {
  const players = [];
  for (let i = 0; i < 6; i++) players.push({ id: i ? 'a' + i : 'local', charId: 'armor', owner: 'local', companion: !!i, ai: !!i });
  return makePveSim({ id: 'bossrush' }, { seed: seed || 1003, players });
}
test('BOSS挑战：连续 5 个 BOSS（无小兵）、逐个变强，击败全部通关并结算 350 金币', () => {
  const sim = makeBossRushSim(1003);
  assert.strictEqual(sim.enemies.length, 1);
  assert.strictEqual(sim.enemies[0].kind, 'boss');
  assert.strictEqual(sim.minionKills, 0);
  const spawnHps = [], spawnWaves = [];
  const seen = {};
  function track(e) {
    if (e.type === 'bossSpawn' && !seen[e.bossIndex]) {
      seen[e.bossIndex] = 1;
      spawnHps.push(sim.enemies[0] ? sim.enemies[0].maxHp : 0); // fallback below
      spawnWaves.push(e.wave);
    }
  }
  spawnHps.length = 0;
  // 直接按事件发生时的 BOSS 记录：在 update 后从敌人序列查
  const evs = [];
  let t = 0;
  while (sim.status === 'running' && t < 120) {
    sim.update(1 / 30); t += 1 / 30;
    const list = sim.drainEvents();
    for (const e of list) {
      evs.push(e);
      if (e.type === 'bossSpawn' && !seen[e.bossIndex]) {
        seen[e.bossIndex] = 1;
        const boss = sim.enemies.find(x => x.kind === 'boss' && x.alive);
        spawnHps.push(boss ? boss.maxHp : 0);
        spawnWaves.push(e.wave);
      }
    }
  }
  assert.strictEqual(sim.status, 'ended');
  assert.strictEqual(sim.endReason, 'victory');
  assert.strictEqual(sim.bossKills, 5);
  assert.strictEqual(sim.minionKills, 0, 'BOSS挑战不应出现小兵');
  assert.strictEqual(sim.totalMinionsSpawned, 0, '不应刷任何小兵');
  const spawns = evs.filter(e => e.type === 'bossSpawn');
  assert.strictEqual(spawns.length, 5, '应依次登场 5 个 BOSS');
  assert.deepStrictEqual(spawnWaves, [1, 2, 3, 4, 5]);
  assert.deepStrictEqual(spawnHps, [400, 464, 528, 592, 656], 'BOSS 应逐个变强');
  assert.ok(spawns.every(e => e.bossTotal === 5 && e.bossIndex >= 1 && e.bossIndex <= 5));
  assert.ok(evs.filter(e => e.type === 'waveClear').length >= 4, '击败 BOSS 间隙应有准备提示');
  const rew = sim.settlePve('local', 1, () => 0.1);
  assert.strictEqual(rew.baseGold, 350);
  assert.strictEqual(rew.clearBonus, 350);
  assert.strictEqual(rew.gold, 350, '通关应结算 350 金币');
  assert.strictEqual(rew.bossRush, true);
  assert.strictEqual(rew.bossTotal, 5);
  assert.strictEqual(rew.bossKills, 5);
  assert.strictEqual(rew.equips.length, 5, '5 个 BOSS 各必掉 1 件装备');
});
test('BOSS挑战：中途阵亡/退出不发放 350 金币通关奖励，已击败 BOSS 的装备照常结算', () => {
  const sim = makeBossRushSim(1003);
  // 打完第 1 只 BOSS 后立刻模拟阵亡
  let guard = 0;
  while (sim.bossKills < 1 && sim.status === 'running' && guard++ < 3000) { sim.update(1 / 30); sim.drainEvents(); }
  assert.ok(sim.bossKills >= 1);
  sim.end('defeat', null);
  const rew = sim.settlePve('local', 1, () => 0.1);
  assert.strictEqual(rew.clearBonus, 0, '未通关不应有 350 通关奖励');
  assert.strictEqual(rew.gold, 0);
  assert.strictEqual(rew.bossKills, 1);
  assert.ok(rew.equips.length >= 1, '已击败 BOSS 的装备仍可结算');

  const sim2 = makeBossRushSim(1004);
  sim2.end('exit', null);
  const rew2 = sim2.settlePve('local', 1, () => 0.1);
  assert.strictEqual(rew2.clearBonus, 0);
  assert.strictEqual(rew2.gold, 0);
  assert.strictEqual(rew2.equips.length, 0);
});
test('BOSS挑战：350 金币通关奖励受重生/结算倍率影响（×1.5 → 525）', () => {
  const sim = makeBossRushSim(1003);
  let t = 0;
  while (sim.status === 'running' && t < 120) { sim.update(1 / 30); t += 1 / 30; sim.drainEvents(); }
  assert.strictEqual(sim.endReason, 'victory');
  const rew = sim.settlePve('local', 1.5, () => 0.1);
  assert.strictEqual(rew.baseGold, 350);
  assert.strictEqual(rew.gold, 525);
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
test('大局刷 20 小兵 + 1 BOSS；BOSS 必掉 1 件装备，材料按 25% 判定且仅结算给归属者', () => {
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
  const matEvs = events.filter(e => e.type === 'materialDrop');
  assert.ok(matEvs.length <= 2, '1 只 BOSS 最多独立掉 2 个材料（装甲 + 黑暗半固体）');
  matEvs.forEach(e => assert.ok(['装甲', '黑暗半固体'].includes(e.material), '材料必须在掉落表内'));
  const rew = sim.settlePve('local', 1);
  assert.strictEqual(rew.gold, 20);
  assert.strictEqual(rew.equips.length, 1);
  assert.strictEqual(rew.equips[0].tplId, sim.drops[0].equip.tplId);
  const expectedMats = [];
  matEvs.forEach(e => {
    const found = expectedMats.find(x => x.material === e.material);
    if (found) found.amount += 1; else expectedMats.push({ material: e.material, amount: 1 });
  });
  assert.deepStrictEqual(rew.materials, expectedMats);
});
test('BOSS 材料掉落判定：装甲 25% / 黑暗半固体 45% 独立判定、可同时掉落；整队结算合并、其他队伍不拿', () => {
  const players = [
    { id: 'local', charId: 'archer', owner: 'local' },
    { id: 'a1', charId: 'armor', owner: 'local', companion: true, ai: true },
    { id: 'other', charId: 'swordsman', owner: 'other' }
  ];
  const sim = makePveSim({ id: 'big' }, { seed: 50, players });
  sim.drainEvents();
  const boss = { x: 100, y: 100 };
  sim.rng = () => 0.9; // 0.9 >= 0.45，两者都不掉
  sim._bossLoot(boss, sim.players[0]);
  assert.strictEqual(sim.materialsDropped.length, 0, 'rng=0.9 不应掉任何材料');
  sim.drainEvents();
  sim.rng = () => 0.3; // 0.25 <= 0.3 < 0.45：只掉黑暗半固体
  sim._bossLoot(boss, sim.players[0]);
  assert.strictEqual(sim.materialsDropped.length, 1, 'rng=0.3 应只掉 1 个材料');
  assert.deepStrictEqual(sim.materialsDropped[0], { ownerId: 'local', material: '黑暗半固体', amount: 1 });
  let evs = sim.drainEvents();
  assert.ok(evs.some(e => e.type === 'materialDrop' && e.ownerId === 'local' && e.material === '黑暗半固体' && e.amount === 1));
  assert.ok(!evs.some(e => e.type === 'materialDrop' && e.material === '装甲'), 'rng=0.3 不应掉装甲');
  sim.materialsDropped.length = 0;
  sim.rng = () => 0.1; // 0.1 < 0.25 < 0.45：两者同时掉
  sim._bossLoot(boss, sim.players[0]);
  assert.strictEqual(sim.materialsDropped.length, 2, 'rng=0.1 应同时掉 2 个材料');
  assert.deepStrictEqual(sim.materialsDropped, [
    { ownerId: 'local', material: '装甲', amount: 1 },
    { ownerId: 'local', material: '黑暗半固体', amount: 1 }
  ]);
  evs = sim.drainEvents();
  assert.ok(evs.some(e => e.type === 'materialDrop' && e.material === '装甲' && e.amount === 1));
  assert.ok(evs.some(e => e.type === 'materialDrop' && e.material === '黑暗半固体' && e.amount === 1));
  assert.deepStrictEqual(sim.settlePve('local', 0.2).materials, [
    { material: '装甲', amount: 1 }, { material: '黑暗半固体', amount: 1 }
  ], '联机 ×0.2 不缩减材料');
  assert.deepStrictEqual(sim.settlePve('other', 1).materials, [], '其他玩家不应拿到归属 local 的材料');
  sim.materialsDropped.push({ ownerId: 'a1', material: '装甲', amount: 1 });
  sim.materialsDropped.push({ ownerId: 'a1', material: '黑暗半固体', amount: 1 });
  assert.deepStrictEqual(sim.settlePve(['local', 'a1'], 1).materials, [
    { material: '装甲', amount: 2 }, { material: '黑暗半固体', amount: 2 }
  ], '整队结算应汇总主战与队友材料');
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
console.log('== v2.5 新角色：盔甲 ==');
test('盔甲技能1「旋劈」：360° 范围伤害并击退，进入独立冷却', () => {
  const sim = makePveSim({ id: 'custom', waves: 1, perWave: 1, bossEvery: 0 }, { seed: 41, charId: 'armor' });
  const p = sim.players[0];
  const enemy = sim.enemies[0];
  assert.strictEqual(p.charId, 'armor');
  assert.strictEqual(p.shieldTimer, 0);
  p.atk = 25; p.atkTimer = 99; // 禁用普攻，只验证技能
  enemy.x = p.x + 72; enemy.y = p.y; enemy.hp = 500; enemy.maxHp = 500;
  const hp0 = enemy.hp, ex0 = enemy.x, ey0 = enemy.y;
  sim.setInput('local', { mx: 0, my: 0, skill: true });
  sim.update(1 / 30);
  const evs = sim.drainEvents();
  assert.ok(evs.some(e => e.type === 'skill' && e.charId === 'armor' && e.name === '旋劈'), '应释放旋劈');
  assert.ok(evs.some(e => e.type === 'aoe' && e.kind === 'spin' && e.radius === 118), '应有 360° 旋劈范围特效');
  assert.ok(enemy.hp < hp0, '范围内敌人应受到伤害');
  assert.ok(hp0 - enemy.hp >= 35, '伤害应约 40，实际 ' + (hp0 - enemy.hp));
  assert.ok(Math.hypot(enemy.x - ex0, enemy.y - ey0) > 8, '命中敌人应被击退');
  assert.ok(p.skillTimer > 6, '旋劈应进入冷却');
  assert.strictEqual(p.skill2Timer, 0, '旋劈不应占用技能2冷却');
});
test('盔甲技能2「护盾」：持续 5 秒、减伤 75%、独立冷却，5 秒后失效', () => {
  const sim = makePveSim({ id: 'custom', waves: 1, perWave: 1, bossEvery: 0 }, { seed: 42, charId: 'armor' });
  const p = sim.players[0];
  p.hp = 100000; p.maxHp = 100000; p.atk = 0; p.atkTimer = 99; p.range = 0;
  sim.setInput('local', { mx: 0, my: 0, skill2: true });
  sim.update(1 / 30);
  const evs = sim.drainEvents();
  assert.ok(evs.some(e => e.type === 'skill' && e.charId === 'armor' && e.name === '护盾'), '应释放护盾');
  assert.ok(evs.some(e => e.type === 'shield'), '应有护盾展开事件');
  assert.ok(p.shieldTimer > 4.8, '护盾应持续约 5 秒');
  assert.ok(p.skill2Timer > 10, '护盾应进入独立冷却');
  assert.strictEqual(p.skillTimer, 0, '护盾不应占用技能1冷却');
  assert.ok(sim.snapshot(false).players[0].shieldTimer > 4.8, '快照应同步护盾剩余时间');
  const hp0 = p.hp;
  sim._dealDamage(p, 100, null);
  assert.strictEqual(hp0 - p.hp, 25, '护盾期间 100 伤害应减为 25（减伤 75%）');
  for (let i = 0; i < 160; i++) { sim.update(1 / 30); sim.drainEvents(); }
  assert.strictEqual(p.shieldTimer, 0, '5 秒后护盾应结束');
  const hp1 = p.hp;
  sim._dealDamage(p, 100, null);
  assert.strictEqual(hp1 - p.hp, 100, '护盾结束后恢复全额伤害');
});
console.log('== v2.6 新角色：熔岩弓箭手 ==');
test('熔岩弓箭手普攻：远程发射火焰箭，伤害与攻速正常', () => {
  const sim = makePveSim({ id: 'custom', waves: 1, perWave: 1, bossEvery: 0 }, { seed: 43, charId: 'lava' });
  const p = sim.players[0], enemy = sim.enemies[0];
  assert.strictEqual(p.charId, 'lava');
  assert.strictEqual(p.range, Core.CHARACTERS.lava.range);
  enemy.x = p.x + 100; enemy.y = p.y;
  p.atkTimer = 0;
  sim._doBasicAttack(p, enemy);
  const pr = sim.projectiles[sim.projectiles.length - 1];
  assert.strictEqual(pr.kind, 'firearrow');
  assert.strictEqual(pr.dmg, p.atk);
  assert.ok(pr.vx > 200, '应朝目标方向远程射出');
  assert.ok(sim.drainEvents().some(e => e.type === 'shoot' && e.kind === 'firearrow'));
});
test('熔岩弓箭手技能1「熔岩箭雨」：持续 4.5 秒熔岩区域、8 次灼烧、独立冷却', () => {
  const sim = makePveSim({ id: 'custom', waves: 1, perWave: 1, bossEvery: 0 }, { seed: 44, charId: 'lava' });
  const p = sim.players[0], enemy = sim.enemies[0];
  p.hp = 100000; p.maxHp = 100000; p.atkTimer = 999; p.range = 0;
  enemy.x = p.x + 120; enemy.y = p.y; enemy.hp = 1000; enemy.maxHp = 1000;
  enemy.speed = 0; enemy.atk = 0; enemy.spawnT = 1;
  sim.setInput('local', { mx: 0, my: 0, skill: true });
  sim.update(1 / 30);
  const evs = sim.drainEvents();
  assert.ok(evs.some(e => e.type === 'skill' && e.charId === 'lava' && e.name === '熔岩箭雨'), '应释放熔岩箭雨');
  assert.ok(evs.some(e => e.type === 'aoe' && e.kind === 'lavaRain' && e.radius === 105), '应有熔岩箭雨范围特效');
  assert.strictEqual(sim.hazards.length, 1);
  const h = sim.hazards[0];
  assert.strictEqual(h.kind, 'lava');
  assert.strictEqual(h.r, 105);
  assert.ok(h.timer > 4.4 && h.total === 4.5, '熔岩区域应持续约 4.5 秒');
  assert.ok(Math.hypot(h.x - enemy.x, h.y - enemy.y) < 1, '应落在最近敌人位置');
  assert.ok(p.skillTimer > 8, '技能1应进入约 10 秒冷却');
  assert.strictEqual(p.skill2Timer, 0, '技能1不应占用技能2冷却');
  let ticks = 0, extraEvs = [];
  for (let i = 0; i < 150; i++) {
    sim.update(1 / 30);
    extraEvs = extraEvs.concat(sim.drainEvents());
  }
  ticks = extraEvs.filter(e => e.type === 'aoe' && e.kind === 'lavaTick').length;
  assert.strictEqual(ticks, 8, '4.5 秒应触发 8 次灼烧，实际 ' + ticks);
  assert.strictEqual(1000 - enemy.hp, 144, '每次灼烧 18，8 次共 144，实际 ' + (1000 - enemy.hp));
  assert.strictEqual(sim.hazards.filter(x => x.kind === 'lava').length, 0, '4.5 秒后熔岩区域应消失');
});
test('熔岩弓箭手技能2「熔岩爆裂」：熔岩巨弹命中爆炸、范围伤害与击退、独立冷却', () => {
  const sim = makePveSim({ id: 'custom', waves: 1, perWave: 1, bossEvery: 0 }, { seed: 45, charId: 'lava' });
  const p = sim.players[0], e1 = sim.enemies[0];
  p.hp = 100000; p.maxHp = 100000; p.atkTimer = 999; p.range = 0;
  e1.x = p.x + 200; e1.y = p.y; e1.hp = 500; e1.maxHp = 500; e1.speed = 0; e1.atk = 0; e1.spawnT = 1;
  function dummy(id, x, y) {
    return { id, kind: 'minion', variant: 0, x, y, r: 17, hp: 500, maxHp: 500, alive: true, speed: 0,
      atk: 0, atkCd: 1, atkTimer: 99, facing: 0, vx: 0, vy: 0, slowTimer: 0, slowMul: 0, stunTimer: 0,
      hitFlash: 0, spawnT: 1, team: 99 };
  }
  const e2 = dummy('e2', p.x + 200, p.y + 55);
  const e3 = dummy('e3', p.x + 200, p.y + 145);
  sim.enemies.push(e2, e3);
  sim.setInput('local', { mx: 0, my: 0, skill2: true });
  sim.update(1 / 30);
  let evs = sim.drainEvents();
  assert.ok(evs.some(e => e.type === 'skill' && e.charId === 'lava' && e.name === '熔岩爆裂'), '应释放熔岩爆裂');
  assert.ok(evs.some(e => e.type === 'shoot' && e.kind === 'lavaorb'), '应发射熔岩巨弹');
  const orb = sim.projectiles.find(x => x.kind === 'lavaorb');
  assert.ok(orb && orb.explodeRadius === 100 && orb.knock === 22, '巨弹应带半径 100 爆炸与击退');
  assert.ok(p.skill2Timer > 11, '技能2应进入约 13 秒冷却');
  assert.strictEqual(p.skillTimer, 0, '技能2不应占用技能1冷却');
  for (let i = 0; i < 60; i++) {
    sim.update(1 / 30);
    evs = evs.concat(sim.drainEvents());
    if (evs.some(e => e.type === 'aoe' && e.kind === 'lavaBurst')) break;
  }
  assert.ok(evs.some(e => e.type === 'aoe' && e.kind === 'lavaBurst' && e.radius === 100), '命中应产生熔岩爆炸');
  assert.strictEqual(500 - e1.hp, 48, '中心目标应受到 48 点爆炸伤害');
  assert.strictEqual(500 - e2.hp, 48, '范围内第二个目标也应受到 48 点伤害');
  assert.strictEqual(e3.hp, 500, '范围外目标不应受伤');
  assert.ok(Math.hypot(e1.x - (p.x + 200), e1.y - p.y) > 15, '爆炸应将目标击退');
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

console.log('== v2.11 新角色：尸变剑士1.0 ASD 研究体 ==');
test('尸变剑士技能1「腐化回旋斩」：360° 暗蚀伤害、减速 2 秒、吸血 25%、独立冷却', () => {
  const sim = makePveSim({ id: 'custom', waves: 1, perWave: 1, bossEvery: 0 }, { seed: 61, charId: 'zombie' });
  const p = sim.players[0];
  const enemy = sim.enemies[0];
  assert.strictEqual(p.charId, 'zombie');
  assert.strictEqual(p.rageTimer, 0);
  p.atkTimer = 99; // 禁用普攻
  p.hp = 60; p.maxHp = 152;
  enemy.x = p.x + 72; enemy.y = p.y; enemy.hp = 500; enemy.maxHp = 500;
  const hp0 = enemy.hp;
  sim.setInput('local', { mx: 0, my: 0, skill: true });
  sim.update(1 / 30);
  const evs = sim.drainEvents();
  assert.ok(evs.some(e => e.type === 'skill' && e.charId === 'zombie' && e.name === '腐化回旋斩'), '应释放腐化回旋斩');
  assert.ok(evs.some(e => e.type === 'aoe' && e.kind === 'zombieWhirl' && e.radius === 126), '应有半径 126 的暗蚀回旋斩特效');
  assert.ok(hp0 - enemy.hp >= 40, '范围内敌人应受到约 46 点伤害，实际 ' + (hp0 - enemy.hp));
  assert.ok(enemy.slowTimer > 1.8 && Math.abs(enemy.slowMul - 0.4) < 1e-9, '命中敌人应减速 2 秒（减速 60%）');
  assert.ok(evs.some(e => e.type === 'heal' && e.id === 'local' && e.amount > 0), '造成伤害应触发吸血回复事件');
  assert.ok(p.hp > 60, '吸血应回复生命，当前 ' + p.hp);
  assert.ok(p.skillTimer > 7, '腐化回旋斩应进入冷却');
  assert.strictEqual(p.skill2Timer, 0, '技能1不应占用技能2冷却');
});
test('尸变剑士技能2「ASD 暴走」：6 秒移速 +30%、攻速 +35%、普攻吸血 20%、立即回血 12%，快照同步', () => {
  const sim = makePveSim({ id: 'custom', waves: 1, perWave: 1, bossEvery: 0 }, { seed: 62, charId: 'zombie' });
  const p = sim.players[0];
  const enemy = sim.enemies[0];
  p.hp = 1000; p.maxHp = 2000; p.atkTimer = 99;
  enemy.hp = 100000; enemy.maxHp = 100000;
  sim.setInput('local', { mx: 0, my: 0, skill2: true });
  sim.update(1 / 30);
  let evs = sim.drainEvents();
  assert.ok(evs.some(e => e.type === 'skill' && e.charId === 'zombie' && e.name === 'ASD 暴走'), '应释放 ASD 暴走');
  assert.ok(evs.some(e => e.type === 'rage' && e.id === 'local'), '应有暴走状态事件');
  assert.ok(evs.some(e => e.type === 'heal' && e.amount >= 240), '暴走应立即回复 12% 最大生命（240）');
  assert.ok(p.rageTimer > 5.8, '暴走应持续约 6 秒');
  assert.ok(p.skill2Timer > 13, 'ASD 暴走应进入独立冷却');
  assert.strictEqual(p.skillTimer, 0, '技能2不应占用技能1冷却');
  assert.ok(sim.snapshot(false).players[0].rageTimer > 5.8, '快照应同步暴走剩余时间');
  // 暴走移速：+30%
  const x0 = p.x;
  sim.setInput('local', { mx: 1, my: 0 });
  sim._updatePlayers(0.1);
  const moved = p.x - x0;
  assert.ok(moved > 190 * 1.2 * 0.1, '暴走移速应明显高于基础移速，实际移动 ' + moved.toFixed(1));
  // 暴走普攻：攻速 +35% 且吸血 20%
  p.x = enemy.x - 70; p.y = enemy.y; p.facing = 0; p.atkTimer = 0; p.hp = 1000; p.maxHp = 2000;
  enemy.slowTimer = 0;
  const ehp0 = enemy.hp, php0 = p.hp;
  sim._doBasicAttack(p, 0);
  assert.ok(Math.abs(p.atkTimer - p.atkCd / 1.35) < 1e-6, '暴走普攻冷却应为基础冷却 / 1.35');
  assert.ok(enemy.hp < ehp0, '暴走普攻应命中敌人');
  assert.ok(p.hp > php0, '暴走普攻应吸取 20% 伤害回血');
  evs = sim.drainEvents();
  assert.ok(evs.some(e => e.type === 'heal' && e.amount > 0), '暴走普攻吸血应有回复事件');
  // 6 秒后暴走结束
  p.hp = 100000; p.maxHp = 100000; p.x = 450; p.y = 300; enemy.x = 900; enemy.y = 800; enemy.hp = 100000;
  for (let i = 0; i < 190; i++) { sim.update(1 / 30); sim.drainEvents(); }
  assert.strictEqual(p.rageTimer, 0, '6 秒后暴走应结束');
});


console.log('== v2.13 新角色：尸变剑士1.2 PRO（正式品） ==');
test('PRO 技能1「血蚀风暴」：半径 140、58 点伤害、减速 2.4 秒、吸血 32%、独立冷却', () => {
  const sim = makePveSim({ id: 'custom', waves: 1, perWave: 1, bossEvery: 0 }, { seed: 71, charId: 'zombiePro' });
  const p = sim.players[0];
  const enemy = sim.enemies[0];
  assert.strictEqual(p.charId, 'zombiePro');
  p.atkTimer = 99;
  p.hp = 60; p.maxHp = 168;
  enemy.x = p.x + 78; enemy.y = p.y; enemy.hp = 900; enemy.maxHp = 900;
  const hp0 = enemy.hp;
  sim.setInput('local', { mx: 0, my: 0, skill: true });
  sim.update(1 / 30);
  const evs = sim.drainEvents();
  assert.ok(evs.some(e => e.type === 'skill' && e.charId === 'zombiePro' && e.name === '血蚀风暴'), '应释放血蚀风暴');
  assert.ok(evs.some(e => e.type === 'aoe' && e.kind === 'bloodStorm' && e.radius === 140), '应有半径 140 的血蚀风暴特效');
  assert.ok(hp0 - enemy.hp >= 50, '范围内敌人应受到约 58 点伤害，实际 ' + (hp0 - enemy.hp));
  assert.ok(enemy.slowTimer > 2.2 && Math.abs(enemy.slowMul - 0.38) < 1e-9, '命中敌人应减速 2.4 秒（减速 62%）');
  assert.ok(evs.some(e => e.type === 'heal' && e.id === 'local' && e.amount > 0), '造成伤害应触发吸血回复事件');
  assert.ok(p.hp > 60, '吸血应回复生命，当前 ' + p.hp);
  assert.ok(p.skillTimer > 8, '血蚀风暴应进入冷却');
  assert.strictEqual(p.skill2Timer, 0, '技能1不应占用技能2冷却');
});
test('PRO 技能2「PRO 超频」：冲击波 + 8 秒移速 45% / 攻速 50% / 普攻吸血 30% / 回血 16%，快照同步', () => {
  const sim = makePveSim({ id: 'custom', waves: 1, perWave: 1, bossEvery: 0 }, { seed: 72, charId: 'zombiePro' });
  const p = sim.players[0];
  const enemy = sim.enemies[0];
  p.hp = 1000; p.maxHp = 2000; p.atkTimer = 99;
  enemy.hp = 100000; enemy.maxHp = 100000;
  enemy.x = p.x + 90; enemy.y = p.y;
  const ehp0 = enemy.hp;
  sim.setInput('local', { mx: 0, my: 0, skill2: true });
  sim.update(1 / 30);
  let evs = sim.drainEvents();
  assert.ok(evs.some(e => e.type === 'skill' && e.charId === 'zombiePro' && e.name === 'PRO 超频'), '应释放 PRO 超频');
  assert.ok(evs.some(e => e.type === 'aoe' && e.kind === 'overclock' && e.radius === 150), '应有半径 150 的超频冲击波');
  assert.ok(enemy.hp < ehp0, '冲击波应对范围内敌人造成伤害');
  assert.ok(evs.some(e => e.type === 'rage' && e.id === 'local' && e.pro === true), '应有 PRO 超频状态事件');
  assert.ok(evs.some(e => e.type === 'heal' && e.amount >= 320), '超频应立即回复 16% 最大生命（320）');
  assert.ok(p.rageTimer > 7.8, '超频应持续约 8 秒');
  assert.ok(p.skill2Timer > 14, 'PRO 超频应进入独立冷却');
  assert.strictEqual(p.skillTimer, 0, '技能2不应占用技能1冷却');
  assert.ok(sim.snapshot(false).players[0].rageTimer > 7.8, '快照应同步超频剩余时间');
  // 移速 +45%
  const x0 = p.x;
  sim.setInput('local', { mx: 1, my: 0 });
  sim._updatePlayers(0.1);
  const moved = p.x - x0;
  assert.ok(moved > 195 * 1.4 * 0.1, '超频移速应明显高于基础移速，实际移动 ' + moved.toFixed(1));
  // 普攻：攻速 +50% 且吸血 30%
  p.x = enemy.x - 70; p.y = enemy.y; p.facing = 0; p.atkTimer = 0; p.hp = 1000; p.maxHp = 2000;
  enemy.slowTimer = 0;
  const ehp1 = enemy.hp, php1 = p.hp;
  sim._doBasicAttack(p, 0);
  assert.ok(Math.abs(p.atkTimer - p.atkCd / 1.5) < 1e-6, '超频普攻冷却应为基础冷却 / 1.5');
  assert.ok(enemy.hp < ehp1, '超频普攻应命中敌人');
  assert.ok(p.hp > php1, '超频普攻应吸取 30% 伤害回血');
  evs = sim.drainEvents();
  assert.ok(evs.some(e => e.type === 'slash' && e.kind === 'proSword'), '普攻应有 PRO 专属斩击特效');
  // 8 秒后结束
  p.hp = 100000; p.maxHp = 100000; p.x = 450; p.y = 300; enemy.x = 900; enemy.y = 800; enemy.hp = 100000;
  for (let i = 0; i < 260; i++) { sim.update(1 / 30); sim.drainEvents(); }
  assert.strictEqual(p.rageTimer, 0, '8 秒后超频应结束');
});

console.log('\n通过 ' + passed + ' 项测试');