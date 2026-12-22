#!/usr/bin/env node
/* ============================================================
 * 雪境乱斗 · Frost Arena — 免费联机服务器
 * 随机匹配：PVP 1v1 / 自定义 PVE 双人讨伐（奖励 ×0.2）
 * 同一套 FrostSim 权威模拟；WebSocket 实时同步
 * ============================================================ */
'use strict';

const http = require('http');
const path = require('path');
const fs = require('fs');
const { WebSocketServer, WebSocket } = require('ws');
const Core = require(path.join(__dirname, '..', 'www', 'js', 'core.js'));

const PORT = parseInt(process.env.PORT || '8787', 10);
const HOST = process.env.HOST || '0.0.0.0';
const VERSION = Core.VERSION;
const PVP_TARGET = 3;
const PVE_ONLINE_MUL = 0.2;
const COUNTDOWN_MS = 3000;
const TICK_MS = 1000 / 30;
const BROADCAST_EVERY = 2; // 15Hz 状态广播
const STARTED_AT = Date.now();

const conns = new Map(); // id -> conn
let nextConnId = 1;
let nextRoomId = 1;
let totalMatches = 0;
let totalPvpMatches = 0;
let totalPveMatches = 0;
let totalSettlements = 0;

let pvpQueue = []; // conn ids
let pveQueue = []; // conn ids
const rooms = new Map(); // roomId -> room

/* ---------------- HTTP ---------------- */
const httpServer = http.createServer((req, res) => {
  const url = (req.url || '/').split('?')[0];
  const cors = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': '*'
  };
  if (req.method === 'OPTIONS') { res.writeHead(204, cors); res.end(); return; }
  if (url === '/health' || url === '/api/status') {
    const body = JSON.stringify({
      ok: true, name: '雪境乱斗联机服务器', version: VERSION,
      uptime: Math.floor((Date.now() - STARTED_AT) / 1000),
      online: conns.size, activeRooms: rooms.size, totalMatches,
      pvpMatches: totalPvpMatches, pveMatches: totalPveMatches,
      settlements: totalSettlements,
      queues: { pvp: pvpQueue.length, pve: pveQueue.length },
      pveOnlineRewardMultiplier: PVE_ONLINE_MUL,
      time: new Date().toISOString()
    });
    res.writeHead(200, Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, cors));
    res.end(body);
    return;
  }
  if (url === '/' || url === '/index.html') {
    const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>雪境乱斗 · 联机服务器</title><style>body{margin:0;background:#08111f;color:#dff3ff;font-family:system-ui,"PingFang SC","Microsoft YaHei",sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh}
.card{max-width:560px;margin:20px;padding:28px 30px;border-radius:20px;background:linear-gradient(160deg,rgba(35,72,120,.6),rgba(10,25,48,.8));border:1px solid rgba(120,210,255,.25);box-shadow:0 20px 60px rgba(0,0,0,.45)}
h1{margin:0 0 6px;font-size:26px;color:#8fe3ff;letter-spacing:2px}p{line-height:1.7;color:#a9c7dc;margin:8px 0}
code{background:rgba(120,210,255,.12);padding:2px 8px;border-radius:6px;color:#9fe8ff}a{color:#7fdcff}.dot{display:inline-block;width:9px;height:9px;border-radius:50%;background:#3ddc97;box-shadow:0 0 10px #3ddc97;margin-right:6px}</style></head>
<body><div class="card"><h1>❄ 雪境乱斗 · 联机服务器</h1><p><span class="dot"></span>在线运行中 · 版本 ${VERSION}</p>
<p>WebSocket 地址：<code>wss://当前域名/ws</code>（与页面同域）</p>
<p>模式：随机匹配 <b>PVP 1v1</b>（先拿 3 杀获胜）、<b>自定义 PVE</b> 双人讨伐（结算奖励 ×0.2）。</p>
<p>健康检查：<a href="/health">/health</a> · 前端主页：<a href="https://xderoid3.github.io/frost-arena/">xderoid3.github.io/frost-arena</a></p></div></body></html>`;
    res.writeHead(200, Object.assign({ 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }, cors));
    res.end(html);
    return;
  }
  res.writeHead(404, Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, cors));
  res.end(JSON.stringify({ ok: false, error: 'not_found' }));
});

/* ---------------- WebSocket ---------------- */
const wss = new WebSocketServer({ server: httpServer, maxPayload: 16 * 1024 });
const ALIVE_CHECK_MS = 20000;

wss.on('connection', (ws, req) => {
  const conn = {
    id: 'P' + (nextConnId++),
    ws,
    name: '玩家',
    charId: 'archer',
    bonuses: Core.sanitizeBonuses({}),
    hello: false,
    queueMode: null,
    queuedConfig: null,
    room: null,
    lastSeen: Date.now(),
    isAlive: true,
    ip: (req.socket && req.socket.remoteAddress) || ''
  };
  conns.set(conn.id, conn);
  ws.on('pong', () => { conn.isAlive = true; conn.lastSeen = Date.now(); });
  ws.on('message', (raw) => {
    let m;
    try { m = JSON.parse(raw.toString()); } catch (e) { return; }
    if (!m || typeof m !== 'object') return;
    try { handleMessage(conn, m); } catch (err) { console.error('[msg error]', conn.id, err && err.stack || err); }
  });
  ws.on('close', () => onDisconnect(conn));
  ws.on('error', () => {});
  send(conn, { t: 'hello_required', version: VERSION, pveMul: PVE_ONLINE_MUL });
});

setInterval(() => {
  wss.clients.forEach((ws) => {
    const conn = findConnByWs(ws);
    if (!conn) { try { ws.terminate(); } catch (e) {} return; }
    if (!conn.isAlive) { try { ws.terminate(); } catch (e) {} return; }
    conn.isAlive = false;
    try { ws.ping(); } catch (e) {}
  });
}, ALIVE_CHECK_MS);

function findConnByWs(ws) {
  for (const c of conns.values()) if (c.ws === ws) return c;
  return null;
}

function send(conn, obj) {
  if (!conn || !conn.ws || conn.ws.readyState !== WebSocket.OPEN) return false;
  try { conn.ws.send(JSON.stringify(obj)); return true; } catch (e) { return false; }
}

function sanitizeName(name) {
  let s = String(name == null ? '' : name).replace(/[\r\n\t<>]/g, '').trim();
  if (!s) s = '玩家' + Math.floor(1000 + Math.random() * 9000);
  return s.slice(0, 12);
}

function cleanCharId(v) { return Core.CHARACTERS[v] ? v : 'archer'; }

function safeEquip(v) {
  // 只接受核心表里存在的装备模板，加成由服务器重新计算，防止客户端伪造
  if (!v || typeof v !== 'object') return { atkPct: 0, hpFlat: 0, spdPct: 0, cdrPct: 0 };
  const tpl = Core.EQUIP_MAP[v.tplId];
  if (!tpl) return { atkPct: 0, hpFlat: 0, spdPct: 0, cdrPct: 0 };
  return Core.sanitizeBonuses(Core.bonusesFromEquip({ tplId: tpl.id }));
}

/* ---------------- 消息处理 ---------------- */
function handleMessage(conn, m) {
  conn.lastSeen = Date.now();
  if (m.t === 'ping') { send(conn, { t: 'pong', ts: m.ts, server: Date.now() }); return; }
  if (m.t === 'hello') {
    conn.name = sanitizeName(m.name);
    conn.charId = cleanCharId(m.char);
    conn.bonuses = safeEquip(m.equip);
    conn.hello = true;
    send(conn, {
      t: 'welcome', id: conn.id, name: conn.name, charId: conn.charId, version: VERSION,
      online: conns.size, pveMul: PVE_ONLINE_MUL, queues: { pvp: pvpQueue.length, pve: pveQueue.length }
    });
    return;
  }
  if (!conn.hello) { send(conn, { t: 'error', msg: '请先发送 hello' }); return; }

  if (m.t === 'queue') {
    if (conn.room) { send(conn, { t: 'error', msg: '你已在对局中' }); return; }
    const mode = m.mode === 'pvp' ? 'pvp' : (m.mode === 'pve' ? 'pve' : null);
    if (!mode) { send(conn, { t: 'error', msg: '未知匹配模式' }); return; }
    // 若已在别的队列，先退出
    removeFromQueues(conn.id);
    conn.queueMode = mode;
    conn.queuedConfig = mode === 'pve' ? Core.sanitizePveConfig(m.config || { id: 'big' }) : null;
    if (mode === 'pvp') pvpQueue.push(conn.id); else pveQueue.push(conn.id);
    send(conn, { t: 'queued', mode, pos: getQueue(mode).length, queue: getQueue(mode).length });
    broadcastQueuePositions(mode);
    return;
  }
  if (m.t === 'cancel') {
    if (conn.queueMode) {
      const mode = conn.queueMode;
      removeFromQueues(conn.id);
      send(conn, { t: 'cancelled', mode });
      broadcastQueuePositions(mode);
    } else {
      send(conn, { t: 'cancelled', mode: null });
    }
    return;
  }
  if (m.t === 'leave') {
    handleLeave(conn, 'exit');
    return;
  }
  if (m.t === 'input') {
    const room = conn.room;
    if (!room || !room.started || room.ended) return;
    const inp = {
      mx: Number(m.mx) || 0, my: Number(m.my) || 0,
      skill: !!m.skill
    };
    room.sim.setInput(conn.id, inp);
    return;
  }
}

function getQueue(mode) { return mode === 'pvp' ? pvpQueue : pveQueue; }

function removeFromQueues(id) {
  pvpQueue = pvpQueue.filter(x => x !== id);
  pveQueue = pveQueue.filter(x => x !== id);
  const c = conns.get(id);
  if (c) { c.queueMode = null; c.queuedConfig = null; }
}

function broadcastQueuePositions(mode) {
  const q = getQueue(mode);
  q.forEach((id, idx) => {
    const c = conns.get(id);
    if (c) send(c, { t: 'queued', mode, pos: idx + 1, queue: q.length });
  });
}

function broadcastPresence() {
  const msg = {
    t: 'presence', online: conns.size, activeRooms: rooms.size,
    queues: { pvp: pvpQueue.length, pve: pveQueue.length }, totalMatches,
    pveMul: PVE_ONLINE_MUL, server: Date.now()
  };
  const raw = JSON.stringify(msg);
  conns.forEach((c) => {
    if (c.ws && c.ws.readyState === WebSocket.OPEN) { try { c.ws.send(raw); } catch (e) {} }
  });
}

/* ---------------- 匹配 ---------------- */
setInterval(matchmakingTick, 220);
setInterval(broadcastPresence, 2500);
setInterval(cleanupRooms, 10000);

function matchmakingTick() {
  // 清理失效队列
  pvpQueue = pvpQueue.filter(id => conns.has(id) && conns.get(id).queueMode === 'pvp' && !conns.get(id).room);
  pveQueue = pveQueue.filter(id => conns.has(id) && conns.get(id).queueMode === 'pve' && !conns.get(id).room);
  while (pvpQueue.length >= 2) {
    const a = conns.get(pvpQueue.shift());
    const b = conns.get(pvpQueue.shift());
    if (!a || !b || !a.ws || !b.ws) continue;
    if (a.ws.readyState !== WebSocket.OPEN) { if (b.ws.readyState === WebSocket.OPEN) { pvpQueue.unshift(b.id); b.queueMode = 'pvp'; } continue; }
    if (b.ws.readyState !== WebSocket.OPEN) { pvpQueue.unshift(a.id); a.queueMode = 'pvp'; continue; }
    a.queueMode = null; b.queueMode = null;
    createRoom('pvp', [a, b], null);
    broadcastQueuePositions('pvp');
  }
  while (pveQueue.length >= 2) {
    const a = conns.get(pveQueue.shift());
    const b = conns.get(pveQueue.shift());
    if (!a || !b || !a.ws || !b.ws) continue;
    if (a.ws.readyState !== WebSocket.OPEN) { if (b.ws.readyState === WebSocket.OPEN) { pveQueue.unshift(b.id); b.queueMode = 'pve'; } continue; }
    if (b.ws.readyState !== WebSocket.OPEN) { pveQueue.unshift(a.id); a.queueMode = 'pve'; continue; }
    const cfg = Core.sanitizePveConfig(a.queuedConfig || { id: 'big' });
    a.queueMode = null; b.queueMode = null; a.queuedConfig = null; b.queuedConfig = null;
    createRoom('pve', [a, b], cfg);
    broadcastQueuePositions('pve');
  }
}

function createRoom(mode, connList, pveConfig) {
  const roomId = 'R' + (nextRoomId++);
  const players = connList.map((c) => ({ id: c.id, name: c.name, charId: c.charId, bonuses: c.bonuses }));
  const sim = new Core.FrostSim({
    mode, seed: Core.makeSeed(), config: pveConfig || undefined, players
  });
  const room = {
    id: roomId, mode, config: sim.pveConfig ? Object.assign({}, sim.pveConfig) : null,
    sim, conns: new Map(), connIds: connList.map(c => c.id),
    hostId: connList[0].id, started: false, ended: false, countdownTimer: null,
    tickTimer: null, tickCount: 0, pendingEvents: [], settled: new Set(),
    createdAt: Date.now(), startedAt: 0
  };
  connList.forEach((c) => {
    c.room = room; c.queueMode = null; c.queuedConfig = null;
    room.conns.set(c.id, c);
  });
  rooms.set(roomId, room);
  totalMatches++;
  if (mode === 'pvp') totalPvpMatches++; else totalPveMatches++;

  const matchMsg = {
    t: 'matched', roomId, mode, config: room.config, you: null,
    players: connList.map(c => ({ id: c.id, name: c.name, charId: c.charId })),
    hostId: room.hostId, countdown: COUNTDOWN_MS, pveMul: PVE_ONLINE_MUL
  };
  connList.forEach((c) => {
    send(c, Object.assign({}, matchMsg, { you: c.id }));
  });

  room.countdownTimer = setTimeout(() => startRoom(room), COUNTDOWN_MS);
  console.log(`[match] ${mode} ${roomId}: ${connList.map(c => c.name + '(' + c.charId + ')').join(' vs ')}` + (pveConfig ? ' cfg=' + JSON.stringify(pveConfig) : ''));
}

function startRoom(room) {
  if (room.ended || !rooms.has(room.id)) return;
  // 确认双方还在
  const active = room.connIds.includes(room.connIds[0]) && room.connIds.every(id => {
    const c = room.conns.get(id);
    return c && c.ws && c.ws.readyState === WebSocket.OPEN;
  });
  if (!active) { abortRoomBeforeStart(room, '对手已离开'); return; }
  room.started = true;
  room.startedAt = Date.now();
  room.connIds.forEach(id => send(room.conns.get(id), { t: 'start', roomId: room.id, mode: room.mode, serverTime: Date.now() }));
  room.tickTimer = setInterval(() => roomTick(room), TICK_MS);
}

function abortRoomBeforeStart(room, reason) {
  if (room.ended) return;
  room.ended = true;
  clearTimeout(room.countdownTimer);
  if (room.tickTimer) clearInterval(room.tickTimer);
  room.connIds.forEach((id) => {
    const c = room.conns.get(id);
    if (c) {
      if (c.room === room) c.room = null;
      send(c, { t: 'matchCancelled', roomId: room.id, mode: room.mode, reason });
    }
  });
  rooms.delete(room.id);
}

function roomTick(room) {
  if (room.ended || room.sim.status !== 'running' && room.pendingEnd) return;
  if (room.mode === 'pvp' && room.sim.status === 'running') {
    // 下发给模拟器的持续输入
    // （输入已在 handleMessage 中 setInput；普攻自动，技能由 skillQueued 消费）
  }
  room.sim.update(TICK_MS);
  const evs = room.sim.drainEvents();
  if (evs.length) room.pendingEvents.push(...evs);

  // PVE 队友阵亡：立即结算该玩家并移出房间
  if (room.mode === 'pve') {
    for (let i = 0; i < evs.length; i++) {
      const ev = evs[i];
      if (ev.type === 'playerDown') {
        const c = room.conns.get(ev.id);
        if (c && c.room === room) {
          const reason = room.sim.status !== 'running'
            ? (room.sim.endReason === 'victory' ? 'victory' : 'defeat') : 'dead';
          settlePvePlayer(room, c, reason);
          c.room = null; // 已结算的阵亡玩家退出房间归属，可返回主页
        }
      }
    }
  }

  room.tickCount++;
  if (room.tickCount % BROADCAST_EVERY === 0 || room.sim.status !== 'running' || room.pendingEvents.some(e => e.type === 'end')) {
    const snap = room.sim.snapshot(false);
    const payload = JSON.stringify({ t: 'state', roomId: room.id, s: snap, ev: room.pendingEvents });
    room.pendingEvents = [];
    room.conns.forEach((c) => {
      if (c.room === room && c.ws.readyState === WebSocket.OPEN) {
        try { c.ws.send(payload); } catch (e) {}
      }
    });
  }

  if (room.sim.status !== 'running') finishRoom(room);
}

function settlePvePlayer(room, conn, reason) {
  if (room.mode !== 'pve' || room.settled.has(conn.id)) return null;
  room.settled.add(conn.id);
  const reward = room.sim.settlePve(conn.id, PVE_ONLINE_MUL, Math.random);
  totalSettlements++;
  const summary = {
    mode: 'pve', roomId: room.id, reason,
    config: room.config,
    minionKills: room.sim.minionKills, bossKills: room.sim.bossKills,
    totalMinions: room.config ? room.config.waves * room.config.perWave : 0,
    multiplier: PVE_ONLINE_MUL,
    players: room.connIds.map(id => {
      const c = room.conns.get(id);
      return { id, name: c ? c.name : '玩家', charId: c ? c.charId : 'archer' };
    }),
    duration: Math.round((Date.now() - (room.startedAt || Date.now())) / 1000)
  };
  const msg = {
    t: 'settled', roomId: room.id, you: conn.id, reason,
    reward, summary, multiplier: PVE_ONLINE_MUL,
    server: Date.now()
  };
  send(conn, msg);
  console.log(`[settle] ${room.id} ${conn.name}(${conn.id}) reason=${reason} gold=${reward.gold} equips=${reward.equips.length}`);
  return msg;
}

function finishRoom(room) {
  if (room.ended) return;
  room.ended = true;
  if (room.tickTimer) clearInterval(room.tickTimer);
  const sim = room.sim;

  if (room.mode === 'pvp') {
    const players = sim.players.map(p => ({
      id: p.id, name: p.name, charId: p.charId, kills: p.kills, deaths: p.deaths, damageDealt: Math.round(p.damageDealt)
    }));
    room.connIds.forEach((id) => {
      const c = room.conns.get(id);
      if (!c) return;
      if (c.room === room) c.room = null;
      send(c, {
        t: 'end', mode: 'pvp', roomId: room.id, you: c.id,
        reason: sim.endReason, winnerId: sim.winnerId,
        win: sim.winnerId === c.id,
        players,
        duration: Math.round((Date.now() - (room.startedAt || Date.now())) / 1000),
        server: Date.now()
      });
    });
    console.log(`[end] pvp ${room.id} reason=${sim.endReason} winner=${sim.winnerId}`);
  } else {
    // 给仍在房间（未结算）的玩家结算
    room.connIds.forEach((id) => {
      const c = room.conns.get(id);
      if (!c) return;
      if (c.room === room && !room.settled.has(id)) {
        settlePvePlayer(room, c, sim.endReason === 'victory' ? 'victory' : (sim.endReason === 'defeat' ? 'defeat' : 'end'));
      }
      if (c.room === room) c.room = null;
    });
    console.log(`[end] pve ${room.id} reason=${sim.endReason} kills=${sim.minionKills} boss=${sim.bossKills}`);
  }
  // 稍后清理房间
  setTimeout(() => rooms.delete(room.id), 5000);
}

function handleLeave(conn, reason) {
  removeFromQueues(conn.id);
  const room = conn.room;
  if (!room) return;
  if (!room.started) {
    conn.room = null;
    abortRoomBeforeStart(room, '对手已离开');
    return;
  }
  if (room.mode === 'pvp') {
    if (!room.ended) {
      const other = room.connIds.find(id => id !== conn.id);
      room.sim.removePlayer(conn.id, reason);
      if (room.sim.winnerId !== other) room.sim.end('opponent_left', other || null);
      conn.room = null;
      finishRoom(room);
    } else {
      conn.room = null;
    }
    return;
  }
  // PVE 主动退出：先结算自己，再通知队友
  if (conn.room === room) {
    settlePvePlayer(room, conn, 'exit');
    conn.room = null;
    room.sim.removePlayer(conn.id, reason);
    // 通知剩余玩家
    const note = { t: 'teammateLeft', roomId: room.id, id: conn.id, name: conn.name };
    room.conns.forEach((c) => {
      if (c.room === room && c.id !== conn.id) send(c, note);
    });
    if (room.sim.status !== 'running') finishRoom(room);
  }
}

function onDisconnect(conn) {
  removeFromQueues(conn.id);
  // 队列里其他人的位置刷新
  broadcastQueuePositions('pvp');
  broadcastQueuePositions('pve');
  conns.delete(conn.id);
  // handleLeave 需要在删除后仍能访问 conn 对象
  handleLeave(conn, 'disconnect');
}

function cleanupRooms() {
  const now = Date.now();
  rooms.forEach((room, id) => {
    if (!room.ended && now - room.createdAt > 1000 * 60 * 30) {
      // 超时房间强制结束
      if (room.sim.status === 'running') room.sim.end('timeout', null);
      finishRoom(room);
    }
    if (room.ended && !room.tickTimer && !room.countdownTimer) rooms.delete(id);
  });
}

/* ---------------- 启动 ---------------- */
httpServer.listen(PORT, HOST, () => {
  console.log(`[雪境乱斗联机] HTTP + WebSocket 监听 ${HOST}:${PORT} · 版本 ${VERSION}`);
});

function shutdown() {
  console.log('[server] shutting down...');
  rooms.forEach(room => { try { if (room.tickTimer) clearInterval(room.tickTimer); } catch (e) {} });
  try { wss.close(); } catch (e) {}
  httpServer.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1500);
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
process.on('uncaughtException', (err) => { console.error('[uncaught]', err && err.stack || err); });

module.exports = { httpServer, wss, rooms, conns };