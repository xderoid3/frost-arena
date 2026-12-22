/* 雪境乱斗 · 联机服务器端到端自测（node tests/server.test.js） */
const assert = require('assert');
const { spawn } = require('child_process');
const http = require('http');
const path = require('path');
const WebSocket = require('../server/node_modules/ws');

const PORT = 18080 + Math.floor(Math.random() * 200);
const BASE = 'http://127.0.0.1:' + PORT;
const WS_URL = 'ws://127.0.0.1:' + PORT + '/ws';

let serverProc;
let passed = 0;

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let d = '';
      res.on('data', c => d += c);
      res.on('end', () => { try { resolve(JSON.parse(d)); } catch (e) { reject(e); } });
    }).on('error', reject);
  });
}
async function waitHealth(timeoutMs) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    try { const j = await getJson(BASE + '/health'); if (j.ok) return j; } catch (e) {}
    await sleep(150);
  }
  throw new Error('server did not start');
}

function connectClient() {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(WS_URL);
    const c = { ws, msgs: [], waiters: [], closed: false };
    ws.on('message', (raw) => {
      let m; try { m = JSON.parse(raw.toString()); } catch (e) { return; }
      c.msgs.push(m);
      for (let i = 0; i < c.waiters.length; i++) {
        const w = c.waiters[i];
        if (w.pred(m)) { c.waiters.splice(i, 1); clearTimeout(w.timer); w.resolve(m); return; }
      }
    });
    ws.on('close', () => { c.closed = true; });
    ws.on('error', () => {});
    c.send = (obj) => ws.send(JSON.stringify(obj));
    c.waitFor = (pred, timeoutMs, label) => {
      const found = c.msgs.find(pred);
      if (found) return Promise.resolve(found);
      return new Promise((res, rej) => {
        const w = { pred, resolve: res, timer: setTimeout(() => {
          const idx = c.waiters.indexOf(w); if (idx >= 0) c.waiters.splice(idx, 1);
          rej(new Error('timeout waiting ' + (label || 'message') + '; got types: ' + c.msgs.map(x => x.t).join(',')));
        }, timeoutMs || 10000) };
        c.waiters.push(w);
      });
    };
    c.clearMsgs = () => { c.msgs.length = 0; };
    ws.on('open', () => resolve(c));
    ws.on('error', reject);
  });
}
async function hello(c, name, char, equip) {
  c.send({ t: 'hello', name, char, equip: equip || null });
  const w = await c.waitFor(m => m.t === 'welcome', 5000, 'welcome');
  c.id = w.id;
  return w;
}
function test(name, fn) { return fn().then(() => { passed++; console.log('  PASS  ' + name); }).catch(e => { console.error('  FAIL  ' + name + '\n' + (e.stack || e)); process.exitCode = 1; }); }

async function main() {
  serverProc = spawn(process.execPath, ['server.js'], {
    cwd: path.join(__dirname, '..', 'server'),
    env: Object.assign({}, process.env, { PORT: String(PORT), HOST: '127.0.0.1' }),
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let serverLog = '';
  serverProc.stdout.on('data', d => { serverLog += d.toString(); });
  serverProc.stderr.on('data', d => { serverLog += d.toString(); });

  try {
    const health = await waitHealth(8000);
    console.log('== 雪境乱斗联机服务器测试（端口 ' + PORT + '）==');

    await test('HTTP /health 与首页可访问', async () => {
      assert.strictEqual(health.ok, true);
      assert.strictEqual(health.pveOnlineRewardMultiplier, 0.2);
      const html = await new Promise((res, rej) => http.get(BASE + '/', r => { let d = ''; r.on('data', c => d += c); r.on('end', () => res(d)); }).on('error', rej));
      assert.ok(html.includes('雪境乱斗'));
    });

    await test('随机匹配 PVP 1v1：匹配→倒计时→开打→先 3 杀结束', async () => {
      const a = await connectClient(); const b = await connectClient();
      await hello(a, '甲', 'swordsman');
      await hello(b, '乙', 'archer');
      a.send({ t: 'queue', mode: 'pvp' });
      b.send({ t: 'queue', mode: 'pvp' });
      const ma = await a.waitFor(m => m.t === 'matched', 5000, 'matched A');
      const mb = await b.waitFor(m => m.t === 'matched', 5000, 'matched B');
      assert.strictEqual(ma.mode, 'pvp'); assert.strictEqual(mb.mode, 'pvp');
      assert.strictEqual(ma.roomId, mb.roomId);
      assert.strictEqual(ma.players.length, 2);
      await a.waitFor(m => m.t === 'start', 6000, 'start A');
      await b.waitFor(m => m.t === 'start', 6000, 'start B');

      // 甲持续追着乙打（每 60ms 发一次方向）
      const chase = setInterval(() => {
        let st = null;
        for (let i = a.msgs.length - 1; i >= 0; i--) if (a.msgs[i].t === 'state') { st = a.msgs[i].s; break; }
        if (!st) return;
        const me = st.players.find(p => p.id === a.id);
        const opp = st.players.find(p => p.id !== a.id);
        if (!me || !opp || !me.alive) return;
        const tx = opp.alive ? opp.x : (opp.team === 0 ? 185 : 715);
        const ty = opp.alive ? opp.y : 300;
        const dx = tx - me.x, dy = ty - me.y, d = Math.hypot(dx, dy) || 1;
        if (d > 55) a.send({ t: 'input', mx: dx / d, my: dy / d });
        else a.send({ t: 'input', mx: 0, my: 0 });
      }, 60);
      let endA;
      try {
        endA = await a.waitFor(m => m.t === 'end', 45000, 'end A');
      } finally {
        clearInterval(chase);
      }
      assert.strictEqual(endA.mode, 'pvp');
      assert.strictEqual(endA.reason, 'ko');
      assert.ok(endA.winnerId === a.id || endA.winnerId === b.id);
      const winner = endA.players.find(p => p.id === endA.winnerId);
      assert.strictEqual(winner.kills, 3);
      assert.strictEqual(endA.players.length, 2);
      assert.ok(a.msgs.some(m => m.t === 'state' && m.s.players.length === 2), '应收到状态同步');
      a.ws.close(); b.ws.close();
    });

    await test('随机匹配自定义 PVE：双人讨伐小兵，结算奖励 ×0.2', async () => {
      const a = await connectClient(); const b = await connectClient();
      await hello(a, '甲', 'swordsman', { tplId: 'aurora_blade' });
      await hello(b, '乙', 'archer');
      const cfg = { id: 'custom', waves: 1, perWave: 1, bossEvery: 0, hpMul: 1, dmgMul: 1 };
      a.send({ t: 'queue', mode: 'pve', config: cfg });
      b.send({ t: 'queue', mode: 'pve', config: { id: 'small' } });
      const ma = await a.waitFor(m => m.t === 'matched', 5000, 'matched A');
      const mb = await b.waitFor(m => m.t === 'matched', 5000, 'matched B');
      assert.strictEqual(ma.mode, 'pve'); assert.strictEqual(ma.roomId, mb.roomId);
      assert.strictEqual(ma.config.id, 'custom'); // 房主（先排队者）的自定义配置
      assert.strictEqual(ma.config.waves, 1); assert.strictEqual(ma.config.perWave, 1);
      await a.waitFor(m => m.t === 'start', 6000, 'start A');
      await b.waitFor(m => m.t === 'start', 6000, 'start B');
      const sa = await a.waitFor(m => m.t === 'settled', 20000, 'settled A');
      const sb = await b.waitFor(m => m.t === 'settled', 20000, 'settled B');
      assert.strictEqual(sa.reason, 'victory');
      assert.strictEqual(sb.reason, 'victory');
      assert.strictEqual(sa.multiplier, 0.2);
      assert.strictEqual(sa.reward.baseGold, 1);
      assert.strictEqual(sa.reward.gold, 0); // floor(1 * 0.2)
      assert.strictEqual(sb.reward.gold, 0);
      assert.ok(Array.isArray(sa.reward.equips));
      assert.deepStrictEqual(sa.reward.materials, []);
      assert.strictEqual(sa.summary.minionKills, 1);
      assert.strictEqual(sa.summary.players.length, 2);
      a.ws.close(); b.ws.close();
    });

    await test('联机 PVE 主动退出：立即结算 ×0.2，队友收到离场通知', async () => {
      const a = await connectClient(); const b = await connectClient();
      await hello(a, '甲', 'vanguard');
      await hello(b, '乙', 'snowman');
      a.send({ t: 'queue', mode: 'pve', config: { id: 'custom', waves: 3, perWave: 4, bossEvery: 0 } });
      b.send({ t: 'queue', mode: 'pve', config: { id: 'big' } });
      await a.waitFor(m => m.t === 'matched', 5000, 'matched A');
      await a.waitFor(m => m.t === 'start', 6000, 'start A');
      await b.waitFor(m => m.t === 'start', 6000, 'start B');
      // 等到至少击杀 1 只小兵再退出（小兵从边缘刷出需要几秒跑过来）
      await a.waitFor(m => m.t === 'state' && m.s.minionKills >= 1, 10000, 'first minion kill');
      a.send({ t: 'leave' });
      const sa = await a.waitFor(m => m.t === 'settled', 5000, 'settled A');
      assert.strictEqual(sa.reason, 'exit');
      assert.strictEqual(sa.multiplier, 0.2);
      assert.strictEqual(sa.reward.gold, Math.floor(sa.reward.baseGold * 0.2));
      assert.ok(sa.reward.baseGold >= 1, '退出前应已击杀至少 1 只小兵，实际 ' + sa.reward.baseGold);
      const left = await b.waitFor(m => m.t === 'teammateLeft', 5000, 'teammateLeft B');
      assert.strictEqual(left.id, a.id);
      b.send({ t: 'leave' });
      const sb = await b.waitFor(m => m.t === 'settled', 5000, 'settled B');
      assert.strictEqual(sb.reason, 'exit');
      assert.ok(sb.reward.gold >= 0);
      a.ws.close(); b.ws.close();
    });

    await test('PVP 对手掉线：对方直接获胜', async () => {
      const a = await connectClient(); const b = await connectClient();
      await hello(a, '甲', 'archer');
      await hello(b, '乙', 'vanguard');
      a.send({ t: 'queue', mode: 'pvp' });
      b.send({ t: 'queue', mode: 'pvp' });
      await a.waitFor(m => m.t === 'matched', 5000, 'matched A');
      await a.waitFor(m => m.t === 'start', 6000, 'start A');
      await b.waitFor(m => m.t === 'start', 6000, 'start B');
      await sleep(300);
      b.ws.close();
      const endA = await a.waitFor(m => m.t === 'end', 5000, 'end A');
      assert.strictEqual(endA.reason, 'opponent_left');
      assert.strictEqual(endA.winnerId, a.id);
      assert.strictEqual(endA.win, true);
      a.ws.close();
    });

    await test('匹配队列取消与排队位置', async () => {
      const a = await connectClient();
      await hello(a, '独行', 'archer');
      a.send({ t: 'queue', mode: 'pve', config: { id: 'big' } });
      const q = await a.waitFor(m => m.t === 'queued', 3000, 'queued');
      assert.strictEqual(q.mode, 'pve'); assert.strictEqual(q.pos, 1);
      a.send({ t: 'cancel' });
      const c = await a.waitFor(m => m.t === 'cancelled', 3000, 'cancelled');
      assert.strictEqual(c.mode, 'pve');
      a.ws.close();
    });

    await test('健康检查统计已累计对局', async () => {
      await sleep(300);
      const h = await getJson(BASE + '/health');
      assert.ok(h.totalMatches >= 4, 'totalMatches=' + h.totalMatches);
      assert.ok(h.pvpMatches >= 2);
      assert.ok(h.pveMatches >= 2);
    });
  } catch (e) {
    console.error('测试初始化失败', e);
    process.exitCode = 1;
  } finally {
    if (serverProc) { serverProc.kill('SIGTERM'); }
    await sleep(400);
    if (serverProc && !serverProc.killed) serverProc.kill('SIGKILL');
    console.log('\n通过 ' + passed + ' 项测试');
    if (process.exitCode) console.error('--- server log ---\n' + serverLog);
    process.exit(process.exitCode || 0);
  }
}

main();