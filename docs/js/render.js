/* ============================================================
 * 雪境乱斗 · 渲染层（Canvas 2D 程序化美术，零外部图片）
 * 角色立绘 / 战斗场景 / 特效 / 小地图 / 离屏指示
 * ============================================================ */
(function (root) {
  'use strict';
  var C = root.FrostCore;
  if (!C) throw new Error('FrostCore 未加载');
  var WORLD = C.WORLD;

  /* ---------------- 颜色工具 ---------------- */
  function hexToRgb(h) {
    h = (h || '#ffffff').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    return [parseInt(h.slice(0, 2), 16) || 0, parseInt(h.slice(2, 4), 16) || 0, parseInt(h.slice(4, 6), 16) || 0];
  }
  function mix(c1, c2, t) {
    var a = hexToRgb(c1), b = hexToRgb(c2);
    var r = Math.round(a[0] + (b[0] - a[0]) * t), g = Math.round(a[1] + (b[1] - a[1]) * t), bl = Math.round(a[2] + (b[2] - a[2]) * t);
    return 'rgb(' + r + ',' + g + ',' + bl + ')';
  }
  function rgba(hex, a) { var c = hexToRgb(hex); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  /* ---------------- 角色绘制 ---------------- */
  function drawCharacter(ctx, charId, x, y, r, facing, t, opts) {
    opts = opts || {};
    var phase = opts.phase || 0;
    var bob = Math.sin(t * 2.6 + phase) * r * 0.035;
    ctx.save();
    ctx.translate(x, y);
    // 阴影
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.beginPath(); ctx.ellipse(0, r * 0.74, r * 0.98, r * 0.42, 0, 0, Math.PI * 2); ctx.fill();
    // 选中/自身光环
    if (opts.ring) {
      ctx.save();
      ctx.strokeStyle = opts.ring;
      ctx.lineWidth = Math.max(2, r * 0.1);
      ctx.setLineDash([r * 0.55, r * 0.38]);
      ctx.lineDashOffset = -t * r * 0.9;
      ctx.beginPath(); ctx.ellipse(0, r * 0.62, r * 1.28, r * 0.58, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    ctx.rotate(facing);
    ctx.translate(bob, 0);

    if (charId === 'archer') {
      var gA = ctx.createRadialGradient(-r * 0.25, -r * 0.3, r * 0.1, 0, 0, r * 1.05);
      gA.addColorStop(0, '#66f0b9'); gA.addColorStop(0.55, '#2fbf8b'); gA.addColorStop(1, '#0c5a45');
      // 披风尾
      ctx.fillStyle = '#0b4a39';
      ctx.beginPath(); ctx.moveTo(-r * 0.55, -r * 0.5); ctx.quadraticCurveTo(-r * 1.35, -r * 0.15 + Math.sin(t * 6 + phase) * r * 0.12, -r * 0.72, r * 0.08); ctx.quadraticCurveTo(-r * 0.95, r * 0.4, -r * 0.45, r * 0.55); ctx.closePath(); ctx.fill();
      // 斗篷身体
      ctx.fillStyle = gA; ctx.strokeStyle = '#0a3d30'; ctx.lineWidth = Math.max(1.5, r * 0.08);
      ctx.beginPath(); ctx.arc(0, 0, r * 0.96, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // 肩部披风折线
      ctx.strokeStyle = 'rgba(190,255,230,0.5)'; ctx.lineWidth = r * 0.07;
      ctx.beginPath(); ctx.arc(-r * 0.1, 0, r * 0.8, 2.1, 2.85); ctx.stroke();
      ctx.beginPath(); ctx.arc(-r * 0.1, 0, r * 0.8, 0.3, 1.05); ctx.stroke();
      // 兜帽与脸
      ctx.fillStyle = '#0e5c48'; ctx.beginPath(); ctx.arc(r * 0.24, 0, r * 0.62, 0, Math.PI * 2); ctx.fill();
      var gFace = ctx.createRadialGradient(r * 0.34, -r * 0.12, 2, r * 0.34, 0, r * 0.52);
      gFace.addColorStop(0, '#ffe8cd'); gFace.addColorStop(1, '#e8be96');
      ctx.fillStyle = gFace; ctx.beginPath(); ctx.arc(r * 0.34, 0, r * 0.46, 0, Math.PI * 2); ctx.fill();
      // 眼睛（朝前）
      ctx.fillStyle = '#1d2b2a';
      ctx.beginPath(); ctx.arc(r * 0.6, -r * 0.16, r * 0.075, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.6, r * 0.16, r * 0.075, 0, Math.PI * 2); ctx.fill();
      // 弓
      ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = Math.max(2.2, r * 0.13); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(r * 0.5, 0, r * 0.95, -1.12, 1.12); ctx.stroke();
      ctx.strokeStyle = 'rgba(235,250,255,0.75)'; ctx.lineWidth = Math.max(1, r * 0.045);
      ctx.beginPath();
      ctx.moveTo(r * 0.5 + Math.cos(-1.12) * r * 0.95, Math.sin(-1.12) * r * 0.95);
      ctx.lineTo(r * 0.5 + Math.cos(1.12) * r * 0.95, Math.sin(1.12) * r * 0.95);
      ctx.stroke();
      // 箭袋
      ctx.fillStyle = '#7a4b22'; ctx.save(); ctx.rotate(-0.5); roundRect(ctx, -r * 0.78, r * 0.25, r * 0.22, r * 0.8, r * 0.1); ctx.fill();
      ctx.strokeStyle = '#ffe6a8'; ctx.lineWidth = r * 0.07;
      for (var ai = 0; ai < 3; ai++) { ctx.beginPath(); ctx.moveTo(-r * 0.67 + ai * r * 0.08, r * 0.25); ctx.lineTo(-r * 0.72 + ai * r * 0.08, r * 0.05); ctx.stroke(); }
      ctx.restore();
    } else if (charId === 'swordsman') {
      var gS = ctx.createRadialGradient(-r * 0.25, -r * 0.3, r * 0.1, 0, 0, r * 1.05);
      gS.addColorStop(0, '#8fd6ff'); gS.addColorStop(0.55, '#3f8fe6'); gS.addColorStop(1, '#123a7c');
      // 肩甲
      ctx.fillStyle = '#9ed8ff'; ctx.strokeStyle = '#0c2c5e'; ctx.lineWidth = Math.max(1.4, r * 0.07);
      ctx.beginPath(); ctx.arc(-r * 0.05, -r * 0.78, r * 0.34, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(-r * 0.05, r * 0.78, r * 0.34, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // 甲身
      ctx.fillStyle = gS; ctx.beginPath(); ctx.arc(0, 0, r * 0.95, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // 胸甲纹
      ctx.strokeStyle = 'rgba(220,245,255,0.55)'; ctx.lineWidth = r * 0.07;
      ctx.beginPath(); ctx.moveTo(-r * 0.45, -r * 0.35); ctx.lineTo(r * 0.1, 0); ctx.lineTo(-r * 0.45, r * 0.35); ctx.stroke();
      // 头盔
      ctx.fillStyle = '#e4f4ff'; ctx.strokeStyle = '#173f86'; ctx.lineWidth = Math.max(1.4, r * 0.07);
      ctx.beginPath(); ctx.arc(r * 0.16, 0, r * 0.54, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#17335e'; roundRect(ctx, r * 0.34, -r * 0.26, r * 0.2, r * 0.52, r * 0.08); ctx.fill();
      // 头盔红缨
      ctx.fillStyle = '#ff5f6d';
      ctx.beginPath(); ctx.moveTo(-r * 0.3, -r * 0.2); ctx.quadraticCurveTo(-r * 0.85, -r * 0.1 + Math.sin(t * 5 + phase) * r * 0.1, -r * 0.72, 0); ctx.quadraticCurveTo(-r * 0.55, r * 0.12, -r * 0.3, r * 0.2); ctx.closePath(); ctx.fill();
      // 长剑
      ctx.save();
      ctx.translate(r * 0.06, r * 0.62); ctx.rotate(-0.12 + Math.sin(t * 2.2 + phase) * 0.03);
      var gBlade = ctx.createLinearGradient(0, -r * 0.1, r * 1.75, 0);
      gBlade.addColorStop(0, '#f6fdff'); gBlade.addColorStop(0.6, '#bfe4ff'); gBlade.addColorStop(1, '#ffffff');
      ctx.fillStyle = gBlade; ctx.strokeStyle = '#2a5b9c'; ctx.lineWidth = r * 0.05;
      ctx.beginPath(); ctx.moveTo(0, -r * 0.13); ctx.lineTo(r * 1.5, -r * 0.11); ctx.lineTo(r * 1.82, 0); ctx.lineTo(r * 1.5, r * 0.11); ctx.lineTo(0, r * 0.13); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = r * 0.04;
      ctx.beginPath(); ctx.moveTo(r * 0.15, -r * 0.04); ctx.lineTo(r * 1.42, -r * 0.025); ctx.stroke();
      ctx.fillStyle = '#ffcf5c'; ctx.strokeStyle = '#8a5a12'; ctx.lineWidth = r * 0.04;
      roundRect(ctx, r * 0.06, -r * 0.32, r * 0.16, r * 0.64, r * 0.06); ctx.fill(); ctx.stroke();
      ctx.restore();
    } else if (charId === 'vanguard') {
      var gV = ctx.createRadialGradient(-r * 0.25, -r * 0.3, r * 0.1, 0, 0, r * 1.05);
      gV.addColorStop(0, '#ffd58a'); gV.addColorStop(0.55, '#e08b2e'); gV.addColorStop(1, '#6b2e08');
      // 肩甲
      ctx.fillStyle = '#ffcf8a'; ctx.strokeStyle = '#5c2a08'; ctx.lineWidth = Math.max(1.4, r * 0.07);
      ctx.beginPath(); ctx.arc(-r * 0.1, -r * 0.8, r * 0.38, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(-r * 0.1, r * 0.8, r * 0.38, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // 甲身
      ctx.fillStyle = gV; ctx.beginPath(); ctx.arc(0, 0, r * 0.98, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,235,200,0.5)'; ctx.lineWidth = r * 0.07;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.62, -1.1, 1.1); ctx.stroke();
      // 头盔
      ctx.fillStyle = '#ffe3b5'; ctx.strokeStyle = '#6b2e08'; ctx.lineWidth = Math.max(1.4, r * 0.07);
      ctx.beginPath(); ctx.arc(r * 0.12, 0, r * 0.52, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#3a1c05'; roundRect(ctx, r * 0.3, -r * 0.24, r * 0.2, r * 0.48, r * 0.08); ctx.fill();
      // 头盔金冠
      ctx.fillStyle = '#ffd66b';
      ctx.beginPath(); ctx.moveTo(-r * 0.16, -r * 0.4); ctx.lineTo(r * 0.02, -r * 0.72); ctx.lineTo(r * 0.16, -r * 0.42); ctx.closePath(); ctx.fill();
      // 长矛
      ctx.strokeStyle = '#d9b98c'; ctx.lineWidth = Math.max(2, r * 0.11); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-r * 0.35, r * 0.7); ctx.lineTo(r * 1.8, r * 0.46); ctx.stroke();
      ctx.fillStyle = '#f2fbff'; ctx.strokeStyle = '#6d8ba6'; ctx.lineWidth = r * 0.04;
      ctx.beginPath(); ctx.moveTo(r * 1.78, r * 0.34); ctx.lineTo(r * 2.22, r * 0.42); ctx.lineTo(r * 1.8, r * 0.58); ctx.closePath(); ctx.fill(); ctx.stroke();
      // 大盾
      ctx.save(); ctx.translate(r * 0.82, -r * 0.18);
      var gSh = ctx.createLinearGradient(0, -r * 0.8, 0, r * 0.8);
      gSh.addColorStop(0, '#eef7ff'); gSh.addColorStop(0.5, '#9fb8cf'); gSh.addColorStop(1, '#50697f');
      ctx.fillStyle = gSh; ctx.strokeStyle = '#ffcf5c'; ctx.lineWidth = Math.max(2, r * 0.12);
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.34, r * 0.82, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e08b2e';
      ctx.beginPath(); ctx.moveTo(0, -r * 0.3); ctx.lineTo(r * 0.14, 0); ctx.lineTo(0, r * 0.3); ctx.lineTo(-r * 0.14, 0); ctx.closePath(); ctx.fill();
      ctx.restore();
    } else if (charId === 'snowman') {
      var gB = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r * 1.05);
      gB.addColorStop(0, '#ffffff'); gB.addColorStop(0.6, '#e9f7ff'); gB.addColorStop(1, '#9fd0ef');
      // 树枝手臂
      ctx.strokeStyle = '#7a5230'; ctx.lineWidth = Math.max(1.6, r * 0.08); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-r * 0.1, -r * 0.88); ctx.lineTo(-r * 0.5, -r * 1.32); ctx.moveTo(-r * 0.3, -r * 1.1); ctx.lineTo(-r * 0.62, -r * 1.08); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(r * 0.1, r * 0.85); ctx.lineTo(r * 0.62, r * 1.22); ctx.moveTo(r * 0.38, r * 1.06); ctx.lineTo(r * 0.8, r * 1.04); ctx.stroke();
      // 身体
      ctx.fillStyle = gB; ctx.strokeStyle = '#6aa9d2'; ctx.lineWidth = Math.max(1.6, r * 0.08);
      ctx.beginPath(); ctx.arc(-r * 0.06, 0, r * 0.94, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // 围巾
      ctx.strokeStyle = '#ff5a5f'; ctx.lineWidth = Math.max(2.4, r * 0.16);
      ctx.beginPath(); ctx.arc(r * 0.06, 0, r * 0.62, 1.9, 4.38); ctx.stroke();
      ctx.fillStyle = '#e63946'; roundRect(ctx, -r * 0.72, r * 0.3, r * 0.32, r * 0.56, r * 0.1); ctx.fill();
      // 头
      var gH = ctx.createRadialGradient(r * 0.3, -r * 0.2, 2, r * 0.32, 0, r * 0.75);
      gH.addColorStop(0, '#ffffff'); gH.addColorStop(1, '#cfe9fb');
      ctx.fillStyle = gH; ctx.strokeStyle = '#6aa9d2'; ctx.lineWidth = Math.max(1.4, r * 0.07);
      ctx.beginPath(); ctx.arc(r * 0.38, 0, r * 0.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // 煤球眼
      ctx.fillStyle = '#1c2733';
      ctx.beginPath(); ctx.arc(r * 0.56, -r * 0.22, r * 0.085, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.56, r * 0.22, r * 0.085, 0, Math.PI * 2); ctx.fill();
      // 胡萝卜鼻
      ctx.fillStyle = '#ff8c2e'; ctx.strokeStyle = '#b8560d'; ctx.lineWidth = r * 0.035;
      ctx.beginPath(); ctx.moveTo(r * 0.72, -r * 0.1); ctx.lineTo(r * 1.16, 0); ctx.lineTo(r * 0.72, r * 0.1); ctx.closePath(); ctx.fill(); ctx.stroke();
      // 雪球
      var sb = ctx.createRadialGradient(r * 0.82, r * 0.46, 1, r * 0.9, r * 0.54, r * 0.38);
      sb.addColorStop(0, '#ffffff'); sb.addColorStop(0.7, '#dff3ff'); sb.addColorStop(1, 'rgba(130,205,250,0.15)');
      ctx.fillStyle = sb; ctx.beginPath(); ctx.arc(r * 0.9, r * 0.54, r * 0.3, 0, Math.PI * 2); ctx.fill();
    } else if (charId === 'lava') {
      // 熔岩弓箭手：暗红游侠兜帽 + 流动熔岩裂纹 + 余烬长弓
      var gLava = ctx.createRadialGradient(-r * 0.2, -r * 0.28, r * 0.1, 0, 0, r * 1.08);
      gLava.addColorStop(0, '#5a2418'); gLava.addColorStop(0.55, '#31150f'); gLava.addColorStop(1, '#150b09');
      // 身后火焰披风
      var cloakWave = Math.sin(t * 7 + phase) * r * 0.1;
      var cg = ctx.createLinearGradient(-r * 1.15, 0, -r * 0.2, 0);
      cg.addColorStop(0, 'rgba(255,105,36,0.92)'); cg.addColorStop(0.55, 'rgba(196,48,20,0.9)'); cg.addColorStop(1, 'rgba(88,22,14,0.92)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.moveTo(-r * 0.35, -r * 0.62);
      ctx.quadraticCurveTo(-r * 1.18, -r * 0.36 + cloakWave, -r * 1.32, r * 0.05);
      ctx.quadraticCurveTo(-r * 0.92, r * 0.18 - cloakWave, -r * 0.98, r * 0.58);
      ctx.quadraticCurveTo(-r * 0.6, r * 0.44 + cloakWave * 0.4, -r * 0.32, r * 0.62);
      ctx.closePath(); ctx.fill();
      // 暗红兜帽与身体
      ctx.fillStyle = gLava; ctx.strokeStyle = '#ff7a3c'; ctx.lineWidth = Math.max(1.5, r * 0.075);
      ctx.beginPath(); ctx.arc(0, 0, r * 0.98, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // 兜帽阴影
      ctx.fillStyle = '#1a0c0a';
      ctx.beginPath(); ctx.arc(r * 0.18, 0, r * 0.6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,132,58,0.55)'; ctx.lineWidth = r * 0.05;
      ctx.beginPath(); ctx.arc(r * 0.18, 0, r * 0.6, -1.1, 1.1); ctx.stroke();
      // 发光熔岩眼
      var eyeGlow = 0.75 + 0.25 * Math.sin(t * 9 + phase);
      ctx.fillStyle = 'rgba(255,214,92,' + eyeGlow + ')';
      ctx.shadowColor = '#ff8a3a'; ctx.shadowBlur = r * 0.35;
      ctx.beginPath(); ctx.arc(r * 0.44, -r * 0.18, r * 0.095, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.44, r * 0.18, r * 0.095, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      // 身体熔岩裂纹
      ctx.strokeStyle = 'rgba(255,170,72,0.95)'; ctx.lineWidth = Math.max(1.4, r * 0.065); ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.55, -r * 0.34); ctx.lineTo(-r * 0.2, -r * 0.08); ctx.lineTo(-r * 0.36, r * 0.16); ctx.lineTo(-r * 0.02, r * 0.42);
      ctx.moveTo(-r * 0.2, -r * 0.08); ctx.lineTo(r * 0.08, -r * 0.3);
      ctx.moveTo(-r * 0.52, r * 0.38); ctx.lineTo(-r * 0.24, r * 0.28);
      ctx.stroke();
      // 头顶熔火冠羽
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.moveTo(-r * 0.18, -r * 0.68);
      ctx.quadraticCurveTo(-r * 0.72, -r * 1.28 + Math.sin(t * 8 + phase) * r * 0.08, -r * 0.36, -r * 0.54);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffe27a';
      ctx.beginPath();
      ctx.moveTo(-r * 0.08, -r * 0.72);
      ctx.quadraticCurveTo(-r * 0.42, -r * 1.46 + Math.sin(t * 9 + phase) * r * 0.1, -r * 0.22, -r * 0.56);
      ctx.closePath(); ctx.fill();
      // 余烬长弓
      ctx.save();
      ctx.translate(r * 0.56, 0);
      ctx.strokeStyle = '#ff9c4a'; ctx.lineWidth = Math.max(2, r * 0.11); ctx.lineCap = 'round';
      ctx.shadowColor = '#ff6b2c'; ctx.shadowBlur = r * 0.22;
      ctx.beginPath(); ctx.arc(-r * 0.12, 0, r * 0.86, -1.08, 1.08); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,228,150,0.85)'; ctx.lineWidth = Math.max(1, r * 0.035);
      ctx.beginPath(); ctx.moveTo(r * 0.27, -r * 0.76); ctx.lineTo(r * 0.38, 0); ctx.lineTo(r * 0.27, r * 0.76); ctx.stroke();
      // 弓上火晶
      ctx.fillStyle = '#fff1a8';
      ctx.beginPath(); ctx.arc(-r * 0.12, -r * 0.86, r * 0.11, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else if (charId === 'armor') {
      // 盔甲：寒铁重装，双肩巨甲 + 面甲盔 + 双刃战斧
      var gArm = ctx.createRadialGradient(-r * 0.25, -r * 0.3, r * 0.1, 0, 0, r * 1.06);
      gArm.addColorStop(0, '#eef5fc'); gArm.addColorStop(0.5, '#9db2c5'); gArm.addColorStop(1, '#3a4d60');
      // 背后战旗 / 披风
      ctx.fillStyle = '#2d4258';
      ctx.beginPath(); ctx.moveTo(-r * 0.55, -r * 0.5); ctx.quadraticCurveTo(-r * 1.28, -r * 0.1 + Math.sin(t * 4 + phase) * r * 0.08, -r * 0.78, r * 0.1); ctx.quadraticCurveTo(-r * 0.9, r * 0.42, -r * 0.42, r * 0.52); ctx.closePath(); ctx.fill();
      // 肩甲
      ctx.fillStyle = '#cddbe8'; ctx.strokeStyle = '#22364a'; ctx.lineWidth = Math.max(1.6, r * 0.08);
      ctx.beginPath(); ctx.arc(-r * 0.14, -r * 0.84, r * 0.42, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(-r * 0.14, r * 0.84, r * 0.42, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // 甲身
      ctx.fillStyle = gArm; ctx.beginPath(); ctx.arc(0, 0, r * 0.98, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // 胸甲棱线
      ctx.strokeStyle = 'rgba(235,248,255,0.7)'; ctx.lineWidth = r * 0.075; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(-r * 0.52, -r * 0.44); ctx.lineTo(r * 0.02, 0); ctx.lineTo(-r * 0.52, r * 0.44); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-r * 0.58, 0); ctx.lineTo(r * 0.28, 0); ctx.stroke();
      // 面甲头盔
      ctx.fillStyle = '#e3edf6'; ctx.strokeStyle = '#253a4e'; ctx.lineWidth = Math.max(1.4, r * 0.075);
      ctx.beginPath(); ctx.arc(r * 0.2, 0, r * 0.56, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1f3145'; roundRect(ctx, r * 0.38, -r * 0.3, r * 0.24, r * 0.6, r * 0.08); ctx.fill();
      ctx.fillStyle = '#8fe6ff';
      roundRect(ctx, r * 0.5, -r * 0.2, r * 0.07, r * 0.4, r * 0.03); ctx.fill();
      // 头盔冰蓝盔缨
      ctx.fillStyle = '#5bc8f5';
      ctx.beginPath(); ctx.moveTo(-r * 0.34, -r * 0.18); ctx.quadraticCurveTo(-r * 0.86, -r * 0.06 + Math.sin(t * 5 + phase) * r * 0.09, -r * 0.74, r * 0.02); ctx.quadraticCurveTo(-r * 0.56, r * 0.1, -r * 0.34, r * 0.18); ctx.closePath(); ctx.fill();
      // 双刃战斧（旋转劈砍的视觉特征）
      ctx.save();
      ctx.translate(r * 0.34, 0); ctx.rotate(-0.2 + Math.sin(t * 2.2 + phase) * 0.05);
      ctx.strokeStyle = '#8a6a45'; ctx.lineWidth = Math.max(2, r * 0.12); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(r * 0.05, 0); ctx.lineTo(r * 1.25, 0); ctx.stroke();
      ctx.fillStyle = '#eef8ff'; ctx.strokeStyle = '#4d6b85'; ctx.lineWidth = r * 0.05;
      ctx.beginPath(); ctx.moveTo(r * 0.98, -r * 0.16); ctx.quadraticCurveTo(r * 1.56, -r * 0.62, r * 1.58, 0); ctx.quadraticCurveTo(r * 1.56, r * 0.62, r * 0.98, r * 0.16); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    } else if (charId === 'zombie') {
      // 尸变剑士1.0 ASD 研究体：暗紫腐烂躯体 + 实验室束缚带 + 输液管 + 缺口暗蚀巨剑
      var gZ = ctx.createRadialGradient(-r * 0.25, -r * 0.3, r * 0.1, 0, 0, r * 1.06);
      gZ.addColorStop(0, '#c3a6ff'); gZ.addColorStop(0.5, '#6d43cf'); gZ.addColorStop(1, '#23103f');
      // 背后飘动的输液管（暗绿荧光）
      var tubeWob = Math.sin(t * 3.2 + phase) * r * 0.16;
      ctx.strokeStyle = '#2d1f52'; ctx.lineWidth = Math.max(2.4, r * 0.14); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-r * 0.42, -r * 0.28); ctx.quadraticCurveTo(-r * 0.98, -r * 0.78 + tubeWob, -r * 1.26, -r * 0.2 + tubeWob); ctx.stroke();
      ctx.strokeStyle = 'rgba(150,255,170,0.7)'; ctx.lineWidth = Math.max(1, r * 0.045);
      ctx.beginPath(); ctx.moveTo(-r * 0.42, -r * 0.28); ctx.quadraticCurveTo(-r * 0.98, -r * 0.78 + tubeWob, -r * 1.26, -r * 0.2 + tubeWob); ctx.stroke();
      // 破损实验体披风 / 后背固定架
      ctx.fillStyle = '#1b1233';
      ctx.beginPath(); ctx.moveTo(-r * 0.5, -r * 0.58); ctx.quadraticCurveTo(-r * 1.22, -r * 0.1 + Math.sin(t * 4 + phase) * r * 0.07, -r * 0.82, r * 0.12); ctx.quadraticCurveTo(-r * 0.96, r * 0.48, -r * 0.44, r * 0.58); ctx.closePath(); ctx.fill();
      // 躯体
      ctx.fillStyle = gZ; ctx.strokeStyle = '#160a2b'; ctx.lineWidth = Math.max(1.6, r * 0.08);
      ctx.beginPath(); ctx.arc(0, 0, r * 0.98, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // 实验室束缚带（青绿交叉）
      ctx.strokeStyle = 'rgba(130,244,214,0.72)'; ctx.lineWidth = r * 0.085; ctx.lineCap = 'butt';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.86, 2.15, 2.95); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, r * 0.86, -0.75, 0.75); ctx.stroke();
      // 胸口研究体编号牌（ASD-1.0 意象：白牌 + 两条黑杠）
      ctx.fillStyle = '#efe6ff'; roundRect(ctx, -r * 0.62, -r * 0.46, r * 0.5, r * 0.3, r * 0.06); ctx.fill();
      ctx.fillStyle = '#2a1747'; ctx.fillRect(-r * 0.53, -r * 0.37, r * 0.3, r * 0.055); ctx.fillRect(-r * 0.53, -r * 0.25, r * 0.18, r * 0.055); ctx.fill();
      // 暗蚀血管纹路
      ctx.strokeStyle = 'rgba(205,255,120,0.65)'; ctx.lineWidth = Math.max(1, r * 0.035);
      ctx.beginPath(); ctx.moveTo(-r * 0.15, r * 0.2); ctx.lineTo(-r * 0.34, r * 0.42); ctx.lineTo(-r * 0.5, r * 0.36); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-r * 0.2, r * 0.25); ctx.lineTo(-r * 0.08, r * 0.5); ctx.stroke();
      // 半腐头颅 + 歪斜面罩
      ctx.fillStyle = '#98e0b8'; ctx.strokeStyle = '#1c0e33'; ctx.lineWidth = Math.max(1.4, r * 0.07);
      ctx.beginPath(); ctx.arc(r * 0.24, 0, r * 0.56, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#311b52'; roundRect(ctx, r * 0.22, -r * 0.42, r * 0.36, r * 0.27, r * 0.07); ctx.fill();
      ctx.strokeStyle = '#c9a8ff'; ctx.lineWidth = Math.max(1, r * 0.04);
      ctx.beginPath(); ctx.moveTo(r * 0.28, -r * 0.16); ctx.lineTo(r * 0.52, -r * 0.16); ctx.stroke();
      // 单只荧光绿眼睛
      ctx.save(); ctx.shadowColor = '#c8ff5c'; ctx.shadowBlur = r * 0.38;
      ctx.fillStyle = '#d6ff70';
      ctx.beginPath(); ctx.arc(r * 0.44, r * 0.13, r * 0.115, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      // 嘴部缝合线
      ctx.strokeStyle = '#23103f'; ctx.lineWidth = Math.max(1, r * 0.04);
      ctx.beginPath(); ctx.moveTo(r * 0.5, r * 0.28); ctx.lineTo(r * 0.24, r * 0.36); ctx.stroke();
      // 缺口暗蚀巨剑
      ctx.save();
      ctx.translate(r * 0.32, 0); ctx.rotate(-0.18 + Math.sin(t * 2.1 + phase) * 0.05);
      ctx.fillStyle = '#1c1136'; ctx.strokeStyle = 'rgba(170,120,255,0.75)'; ctx.lineWidth = Math.max(1, r * 0.045);
      ctx.beginPath();
      ctx.moveTo(r * 0.08, -r * 0.14); ctx.lineTo(r * 1.06, -r * 0.2); ctx.lineTo(r * 1.32, -r * 0.07);
      ctx.lineTo(r * 1.14, r * 0.05); ctx.lineTo(r * 1.24, r * 0.2); ctx.lineTo(r * 0.94, r * 0.13); ctx.lineTo(r * 0.6, r * 0.24);
      ctx.lineTo(r * 0.08, r * 0.14); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(205,255,120,0.8)'; ctx.lineWidth = Math.max(1, r * 0.035);
      ctx.beginPath(); ctx.moveTo(r * 0.98, -r * 0.1); ctx.lineTo(r * 0.68, -r * 0.08); ctx.lineTo(r * 0.5, r * 0.02); ctx.stroke();
      ctx.restore();
    } else if (charId === 'zombiePro') {
      // 尸变剑士1.2 PRO（正式品）：紫黑完成体 + 冷光胸甲 + PRO 编号 + 双持血蚀锯齿刃
      var gP = ctx.createRadialGradient(-r * 0.22, -r * 0.34, r * 0.08, 0, 0, r * 1.08);
      gP.addColorStop(0, '#d4b6ff'); gP.addColorStop(0.45, '#7a49e0'); gP.addColorStop(1, '#1c0a34');
      // 背后两条能量导管
      var wobP = Math.sin(t * 3.6 + phase) * r * 0.14;
      ctx.strokeStyle = '#241046'; ctx.lineWidth = Math.max(2.6, r * 0.13); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-r * 0.36, -r * 0.4); ctx.quadraticCurveTo(-r * 1.04, -r * 0.86 + wobP, -r * 1.3, -r * 0.28 + wobP); ctx.stroke();
      ctx.strokeStyle = 'rgba(190,255,120,0.82)'; ctx.lineWidth = Math.max(1.1, r * 0.042);
      ctx.beginPath(); ctx.moveTo(-r * 0.36, -r * 0.4); ctx.quadraticCurveTo(-r * 1.04, -r * 0.86 + wobP, -r * 1.3, -r * 0.28 + wobP); ctx.stroke();
      ctx.strokeStyle = '#241046'; ctx.lineWidth = Math.max(2.2, r * 0.11);
      ctx.beginPath(); ctx.moveTo(-r * 0.42, r * 0.28); ctx.quadraticCurveTo(-r * 1.0, r * 0.72 - wobP, -r * 1.24, r * 0.52 - wobP); ctx.stroke();
      ctx.strokeStyle = 'rgba(150,120,255,0.8)'; ctx.lineWidth = Math.max(1, r * 0.038);
      ctx.beginPath(); ctx.moveTo(-r * 0.42, r * 0.28); ctx.quadraticCurveTo(-r * 1.0, r * 0.72 - wobP, -r * 1.24, r * 0.52 - wobP); ctx.stroke();
      // 战术披风
      ctx.fillStyle = '#170a2c';
      ctx.beginPath(); ctx.moveTo(-r * 0.44, -r * 0.62); ctx.quadraticCurveTo(-r * 1.3, -r * 0.05 + Math.sin(t * 4.4 + phase) * r * 0.08, -r * 0.86, r * 0.22); ctx.quadraticCurveTo(-r * 1.02, r * 0.54, -r * 0.4, r * 0.62); ctx.closePath(); ctx.fill();
      // 躯体
      ctx.fillStyle = gP; ctx.strokeStyle = '#120622'; ctx.lineWidth = Math.max(1.8, r * 0.085);
      ctx.beginPath(); ctx.arc(0, 0, r * 1.0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // 冷光胸甲（比 1.0 的束缚带更"成品"：金属护胸 + 高亮描边）
      ctx.fillStyle = 'rgba(126,240,255,0.22)'; ctx.strokeStyle = 'rgba(150,246,255,0.9)'; ctx.lineWidth = Math.max(1.2, r * 0.055);
      ctx.beginPath(); ctx.arc(0, 0, r * 0.82, 1.75, 2.9); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, r * 0.82, -0.55, 0.62); ctx.stroke();
      ctx.fillStyle = 'rgba(150,246,255,0.16)';
      roundRect(ctx, -r * 0.66, -r * 0.34, r * 0.58, r * 0.66, r * 0.12); ctx.fill();
      // PRO 编号铭牌（金色，正式品标识）
      ctx.fillStyle = '#ffe58a'; roundRect(ctx, -r * 0.6, -r * 0.5, r * 0.56, r * 0.22, r * 0.06); ctx.fill();
      ctx.fillStyle = '#2a1747'; ctx.fillRect(-r * 0.53, -r * 0.44, r * 0.1, r * 0.1); ctx.fillRect(-r * 0.39, -r * 0.44, r * 0.06, r * 0.1); ctx.fillRect(-r * 0.3, -r * 0.44, r * 0.06, r * 0.1);
      // 血蚀纹路（比 1.0 更亮更密）
      ctx.strokeStyle = 'rgba(255,120,150,0.75)'; ctx.lineWidth = Math.max(1, r * 0.036);
      ctx.beginPath(); ctx.moveTo(-r * 0.12, r * 0.24); ctx.lineTo(-r * 0.3, r * 0.46); ctx.lineTo(-r * 0.48, r * 0.4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-r * 0.18, r * 0.3); ctx.lineTo(-r * 0.06, r * 0.54); ctx.stroke();
      // 头颅 + 半面罩（保留 1.0 的腐绿脸，加装金属护额）
      ctx.fillStyle = '#a8ea7c'; ctx.strokeStyle = '#150826'; ctx.lineWidth = Math.max(1.5, r * 0.07);
      ctx.beginPath(); ctx.arc(r * 0.26, 0, r * 0.58, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#2b1550'; roundRect(ctx, r * 0.06, -r * 0.52, r * 0.62, r * 0.2, r * 0.06); ctx.fill();
      ctx.strokeStyle = 'rgba(150,246,255,0.85)'; ctx.lineWidth = Math.max(1, r * 0.035);
      ctx.beginPath(); ctx.moveTo(r * 0.12, -r * 0.42); ctx.lineTo(r * 0.62, -r * 0.42); ctx.stroke();
      // 双眼（PRO 版一双荧光绿眼）
      ctx.save(); ctx.shadowColor = '#c8ff5c'; ctx.shadowBlur = r * 0.4;
      ctx.fillStyle = '#d8ff6e';
      ctx.beginPath(); ctx.arc(r * 0.36, r * 0.1, r * 0.105, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.6, r * 0.02, r * 0.08, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      // 双持血蚀锯齿刃
      ctx.save();
      ctx.translate(r * 0.3, 0); ctx.rotate(-0.16 + Math.sin(t * 2.6 + phase) * 0.05);
      ctx.fillStyle = '#1a0d33'; ctx.strokeStyle = 'rgba(255,140,170,0.8)'; ctx.lineWidth = Math.max(1.1, r * 0.045);
      ctx.beginPath();
      ctx.moveTo(r * 0.1, -r * 0.12); ctx.lineTo(r * 0.8, -r * 0.26); ctx.lineTo(r * 1.3, -r * 0.1);
      ctx.lineTo(r * 0.9, r * 0.02); ctx.lineTo(r * 1.22, r * 0.14); ctx.lineTo(r * 0.72, r * 0.16);
      ctx.lineTo(r * 0.1, r * 0.12); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(190,255,120,0.85)'; ctx.lineWidth = Math.max(1, r * 0.032);
      ctx.beginPath(); ctx.moveTo(r * 0.86, -r * 0.12); ctx.lineTo(r * 0.6, -r * 0.02); ctx.stroke();
      ctx.restore();
      ctx.save();
      ctx.translate(r * 0.18, r * 0.34); ctx.rotate(0.5 + Math.sin(t * 2.2 + phase + 1.2) * 0.06);
      ctx.fillStyle = '#150a2b'; ctx.strokeStyle = 'rgba(180,120,255,0.75)'; ctx.lineWidth = Math.max(1, r * 0.04);
      ctx.beginPath(); ctx.moveTo(r * 0.06, 0); ctx.lineTo(r * 0.78, -r * 0.08); ctx.lineTo(r * 1.02, r * 0.04); ctx.lineTo(r * 0.66, r * 0.12); ctx.lineTo(r * 0.06, r * 0.08); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    } else {
      ctx.fillStyle = '#b7c7d6'; ctx.beginPath(); ctx.arc(0, 0, r * 0.95, 0, Math.PI * 2); ctx.fill();
    }

    // 受击白闪
    if (opts.hitFlash > 0) {
      ctx.fillStyle = 'rgba(255,255,255,' + Math.min(0.65, opts.hitFlash * 4.5) + ')';
      ctx.beginPath(); ctx.arc(0, 0, r * 1.02, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawMinion(ctx, e, t) {
    var r = e.r, phase = (parseInt(String(e.id).replace(/\D/g, ''), 10) || 0) * 1.7;
    var wob = Math.sin(t * 6 + phase) * 0.07;
    var spawn = e.spawnT < 0.35 ? 0.35 + 0.65 * (e.spawnT / 0.35) : 1;
    var v = e.variant || 0;
    var cols = v === 0 ? ['#8fe6ff', '#2b8fd8', '#12467e'] : (v === 1 ? ['#c4b5ff', '#6f5ce0', '#2a1e70'] : ['#8df7e2', '#22b3a3', '#0b5a56']);
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.scale(spawn, spawn);
    // 阴影
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath(); ctx.ellipse(0, r * 0.62, r * 1.0, r * 0.44, 0, 0, Math.PI * 2); ctx.fill();
    var g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r * 1.1);
    g.addColorStop(0, cols[0]); g.addColorStop(0.55, cols[1]); g.addColorStop(1, cols[2]);
    ctx.fillStyle = g; ctx.strokeStyle = rgba('#06172c', 0.85); ctx.lineWidth = Math.max(1.5, r * 0.1);
    // 果冻身体
    ctx.beginPath();
    ctx.ellipse(0, wob * r, r * (1 + wob), r * (1 - wob), 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    // 高光
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath(); ctx.ellipse(-r * 0.32, -r * 0.42, r * 0.26, r * 0.15, -0.5, 0, Math.PI * 2); ctx.fill();
    // 头顶冰角/冰刺
    ctx.fillStyle = v === 1 ? '#e7ddff' : '#d9f7ff'; ctx.strokeStyle = rgba('#0a2c4d', 0.8); ctx.lineWidth = r * 0.06;
    if (v === 2) {
      for (var s = 0; s < 6; s++) {
        var a = s / 6 * Math.PI * 2 + t * 0.4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a - 0.2) * r * 0.78, Math.sin(a - 0.2) * r * 0.78);
        ctx.lineTo(Math.cos(a) * r * 1.32, Math.sin(a) * r * 1.32);
        ctx.lineTo(Math.cos(a + 0.2) * r * 0.78, Math.sin(a + 0.2) * r * 0.78);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    } else {
      ctx.beginPath(); ctx.moveTo(-r * 0.45, -r * 0.68); ctx.lineTo(-r * 0.25, -r * 1.22); ctx.lineTo(-r * 0.02, -r * 0.76); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(r * 0.06, -r * 0.76); ctx.lineTo(r * 0.26, -r * 1.18); ctx.lineTo(r * 0.48, -r * 0.66); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    // 眼睛
    var look = Math.atan2(Math.sin(e.facing), Math.cos(e.facing));
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(-r * 0.28 + Math.cos(look) * r * 0.08, -r * 0.06 + Math.sin(look) * r * 0.05, r * 0.22, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(r * 0.28 + Math.cos(look) * r * 0.08, -r * 0.06 + Math.sin(look) * r * 0.05, r * 0.22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0e1a2b';
    ctx.beginPath(); ctx.arc(-r * 0.25 + Math.cos(look) * r * 0.14, -r * 0.04 + Math.sin(look) * r * 0.1, r * 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(r * 0.31 + Math.cos(look) * r * 0.14, -r * 0.04 + Math.sin(look) * r * 0.1, r * 0.1, 0, Math.PI * 2); ctx.fill();
    // 怒眉
    ctx.strokeStyle = '#0e1a2b'; ctx.lineWidth = r * 0.09; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-r * 0.48, -r * 0.34); ctx.lineTo(-r * 0.18, -r * 0.24); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(r * 0.48, -r * 0.34); ctx.lineTo(r * 0.18, -r * 0.24); ctx.stroke();
    // 嘴
    ctx.strokeStyle = '#0e1a2b'; ctx.lineWidth = r * 0.07;
    ctx.beginPath(); ctx.arc(0, r * 0.26, r * 0.16, 0.15, Math.PI - 0.15); ctx.stroke();
    if (e.hitFlash > 0) {
      ctx.fillStyle = 'rgba(255,255,255,' + Math.min(0.7, e.hitFlash * 5) + ')';
      ctx.beginPath(); ctx.ellipse(0, 0, r * 1.05, r * 1.05, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawBoss(ctx, e, t) {
    var r = e.r, wind = e.slamWindup > 0 ? 1 : 0;
    var spawn = e.spawnT < 0.5 ? 0.5 + 0.5 * (e.spawnT / 0.5) : 1;
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.scale(spawn * (1 + (wind ? Math.sin(t * 24) * 0.035 : 0)), spawn * (1 + (wind ? Math.sin(t * 24) * 0.035 : 0)));
    // 阴影
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath(); ctx.ellipse(0, r * 0.62, r * 1.15, r * 0.5, 0, 0, Math.PI * 2); ctx.fill();
    // 冰晶底座
    ctx.fillStyle = 'rgba(110,220,255,0.25)'; ctx.strokeStyle = 'rgba(150,235,255,0.7)'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (var k = 0; k < 8; k++) { var a = k / 8 * Math.PI * 2 + 0.2 + (wind ? Math.sin(t * 20) * 0.03 : 0); var rr = r * (k % 2 === 0 ? 1.28 : 1.05); ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // 肩部冰刺
    ctx.fillStyle = '#bfeaff'; ctx.strokeStyle = '#14345c'; ctx.lineWidth = 3;
    for (var side = -1; side <= 1; side += 2) {
      ctx.beginPath(); ctx.moveTo(-r * 0.2, side * r * 0.55); ctx.lineTo(-r * 0.55, side * r * 1.06); ctx.lineTo(r * 0.12, side * r * 0.82); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(r * 0.1, side * r * 0.62); ctx.lineTo(r * 0.45, side * r * 1.0); ctx.lineTo(r * 0.55, side * r * 0.52); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    // 身体（晶石多边形）
    var g = ctx.createRadialGradient(-r * 0.25, -r * 0.3, r * 0.1, 0, 0, r * 1.05);
    g.addColorStop(0, '#9fc4ef'); g.addColorStop(0.5, '#3f6aa3'); g.addColorStop(1, '#10264a');
    ctx.fillStyle = g; ctx.strokeStyle = '#081a33'; ctx.lineWidth = Math.max(2.5, r * 0.08);
    ctx.beginPath();
    var pts = [[-0.85, -0.35], [-0.6, -0.82], [-0.1, -0.95], [0.38, -0.86], [0.82, -0.5], [0.95, 0], [0.82, 0.5], [0.38, 0.86], [-0.1, 0.95], [-0.6, 0.82], [-0.85, 0.35]];
    for (var i = 0; i < pts.length; i++) ctx.lineTo(pts[i][0] * r, pts[i][1] * r);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // 冰晶面高光
    ctx.fillStyle = 'rgba(190,235,255,0.28)';
    ctx.beginPath(); ctx.moveTo(-r * 0.1, -r * 0.95); ctx.lineTo(r * 0.38, -r * 0.86); ctx.lineTo(r * 0.2, -r * 0.3); ctx.lineTo(-r * 0.3, -r * 0.45); ctx.closePath(); ctx.fill();
    // 能量核心
    var corePulse = 0.85 + Math.sin(t * 5) * 0.15 + (wind ? 0.3 : 0);
    var cg = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 0.5);
    cg.addColorStop(0, '#ffffff'); cg.addColorStop(0.35, '#7ef0ff'); cg.addColorStop(1, 'rgba(60,160,255,0)');
    ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(0, r * 0.05, r * 0.5 * corePulse, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d8fbff'; ctx.beginPath(); ctx.arc(0, r * 0.05, r * 0.16 * corePulse, 0, Math.PI * 2); ctx.fill();
    // 眼睛
    ctx.fillStyle = wind ? '#ff7a59' : '#8ff4ff';
    ctx.shadowColor = wind ? '#ff5a3a' : '#5fe8ff'; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.ellipse(-r * 0.28, -r * 0.22, r * 0.13, r * 0.08, 0.25, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(r * 0.28, -r * 0.22, r * 0.13, r * 0.08, -0.25, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    // 冰冠
    ctx.fillStyle = '#d8f6ff'; ctx.strokeStyle = '#1a4172'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-r * 0.46, -r * 0.86); ctx.lineTo(-r * 0.36, -r * 1.22); ctx.lineTo(-r * 0.18, -r * 0.92); ctx.lineTo(0, -r * 1.32); ctx.lineTo(r * 0.18, -r * 0.92); ctx.lineTo(r * 0.36, -r * 1.22); ctx.lineTo(r * 0.46, -r * 0.86); ctx.closePath(); ctx.fill(); ctx.stroke();
    if (e.hitFlash > 0) {
      ctx.fillStyle = 'rgba(255,255,255,' + Math.min(0.55, e.hitFlash * 4) + ')';
      ctx.beginPath(); ctx.arc(0, 0, r * 1.05, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  /* ---------------- 主页立绘 / 角色卡片 ---------------- */
  function drawHeroPreview(canvas, charId, t) {
    var rect = canvas.getBoundingClientRect();
    var W = Math.max(1, Math.round(rect.width)), H = Math.max(1, Math.round(rect.height));
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    }
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    var cx = W / 2, cy = H * 0.52;
    var c = C.CHARACTERS[charId] || C.CHARACTERS.archer;
    // 光晕
    var g = ctx.createRadialGradient(cx, cy, 4, cx, cy, W * 0.48);
    g.addColorStop(0, rgba(c.color, 0.34)); g.addColorStop(0.55, rgba(c.color, 0.10)); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, W * 0.48, 0, Math.PI * 2); ctx.fill();
    // 底座光环
    ctx.save(); ctx.translate(cx, cy + W * 0.2);
    ctx.strokeStyle = rgba(c.color, 0.55); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, W * 0.32, W * 0.1, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([6, 8]); ctx.lineDashOffset = -t * 26;
    ctx.strokeStyle = rgba(c.color, 0.35);
    ctx.beginPath(); ctx.ellipse(0, 0, W * 0.38, W * 0.125, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    // 环绕雪花
    for (var i = 0; i < 14; i++) {
      var a = t * 0.35 + i * 0.9;
      var rad = W * (0.32 + (i % 3) * 0.05);
      var px = cx + Math.cos(a) * rad;
      var py = cy + Math.sin(a * 1.3) * W * 0.24;
      ctx.fillStyle = 'rgba(220,245,255,' + (0.25 + 0.3 * ((i * 7) % 5) / 5) + ')';
      ctx.beginPath(); ctx.arc(px, py, 1.2 + (i % 3) * 0.7, 0, Math.PI * 2); ctx.fill();
    }
    var s = Math.min(W, H) / 140;
    drawCharacter(ctx, charId, cx, cy + Math.sin(t * 1.8) * 3, 23 * s, -0.12 + Math.sin(t * 0.7) * 0.08, t, {});
  }

  function drawPortrait(canvas, charId) {
    var rect = canvas.getBoundingClientRect();
    var W = Math.max(56, Math.round(rect.width || 96)), H = Math.max(56, Math.round(rect.height || 96));
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    var c = C.CHARACTERS[charId] || C.CHARACTERS.archer;
    var g = ctx.createRadialGradient(W * 0.5, H * 0.45, 4, W * 0.5, H * 0.5, W * 0.62);
    g.addColorStop(0, rgba(c.color, 0.36)); g.addColorStop(0.6, rgba(c.accent, 0.22)); g.addColorStop(1, 'rgba(8,20,40,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // 底部小光环
    ctx.strokeStyle = rgba(c.color, 0.4); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(W * 0.5, H * 0.82, W * 0.28, H * 0.08, 0, 0, Math.PI * 2); ctx.stroke();
    drawCharacter(ctx, charId, W * 0.5, H * 0.5, W * 0.225, 0.06, 1.2, {});
  }

  /* ============================================================
   * ArenaRenderer — 战斗场景渲染器
   * ============================================================ */
  function ArenaRenderer(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = 1; this.cw = 1; this.ch = 1;
    this.particles = []; this.floaters = []; this.slashes = []; this.aoes = []; this.rings = [];
    this.shake = 0; this.t = 0;
    this.trail = new Map();
    this.cam = { scale: 1, ox: 0, oy: 0, narrow: false, visW: 900, visH: 600 };
    this._wide = { scale: 1, ox: 0, oy: 0 };
    var self = this;
    this._onResize = function () { self.resize(); };
    window.addEventListener('resize', this._onResize);
    if (window.ResizeObserver) {
      this._ro = new ResizeObserver(function () { self.resize(); });
      this._ro.observe(canvas);
    }
    this.resize();
  }

  ArenaRenderer.prototype.resize = function () {
    var rect = this.canvas.getBoundingClientRect();
    var W = Math.max(1, rect.width), H = Math.max(1, rect.height);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.cwidth = W; this.cheight = H;
    var pw = Math.round(W * this.dpr), ph = Math.round(H * this.dpr);
    if (this.canvas.width !== pw) this.canvas.width = pw;
    if (this.canvas.height !== ph) this.canvas.height = ph;
    this.cw = W; this.ch = H;
    var aspect = W / H;
    if (aspect >= 1.25) {
      var s = Math.min(W / WORLD.w, H / WORLD.h) * 0.97;
      this._wide = { scale: s, ox: (W - WORLD.w * s) / 2, oy: (H - WORLD.h * s) / 2 };
    } else {
      var ns = Math.min(H / WORLD.h * 0.97, W / 380);
      ns = Math.max(0.45, ns);
      this._wide = { scale: ns, ox: 0, oy: 0 };
    }
  };

  ArenaRenderer.prototype.destroy = function () {
    window.removeEventListener('resize', this._onResize);
    if (this._ro) { try { this._ro.disconnect(); } catch (e) {} }
  };

  ArenaRenderer.prototype.pushEvents = function (events) {
    if (!events || !events.length) return;
    for (var i = 0; i < events.length; i++) this._pushEvent(events[i]);
  };

  ArenaRenderer.prototype._burst = function (x, y, n, colors, speed, size, gravity) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, sp = speed * (0.35 + Math.random() * 0.8);
      this.particles.push({
        x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (gravity ? 30 : 0),
        life: 0.35 + Math.random() * 0.4, maxLife: 0.75,
        size: size * (0.5 + Math.random() * 0.8),
        color: colors[Math.floor(Math.random() * colors.length)],
        gravity: gravity || 0
      });
    }
    if (this.particles.length > 420) this.particles.splice(0, this.particles.length - 420);
  };

  ArenaRenderer.prototype._floater = function (x, y, text, color, size, vy) {
    this.floaters.push({ x: x, y: y, text: text, color: color || '#ffffff', size: size || 18, life: 0.9, maxLife: 0.9, vy: vy || -44 });
    if (this.floaters.length > 60) this.floaters.shift();
  };

  ArenaRenderer.prototype._pushEvent = function (ev) {
    if (!ev) return;
    switch (ev.type) {
      case 'hit':
        this._floater(ev.x, ev.y - 24, '-' + ev.amount, ev.crit ? '#ffd66b' : '#ffffff', ev.amount >= 25 ? 23 : 18);
        this._burst(ev.x, ev.y, 4, ['#ffffff', '#9fe8ff', '#ffd66b'], 110, 3.2, 0);
        this.shake = Math.max(this.shake, Math.min(4, 1 + ev.amount * 0.05));
        break;
      case 'impact':
        var isFrost = ev.kind === 'snowball' || ev.kind === 'shard';
        var isFire = ev.kind === 'firearrow' || ev.kind === 'lavaorb';
        this.rings.push({ x: ev.x, y: ev.y, r0: 4, r1: isFire ? 30 : 24, life: 0.22, maxLife: 0.22, color: isFrost ? '#bfefff' : (isFire ? '#ff9d4d' : '#ffe2a0'), width: 2.5 });
        this._burst(ev.x, ev.y, isFire ? 7 : 5, isFrost ? ['#ffffff', '#9fdcff'] : (isFire ? ['#ffe36b', '#ff8b3a', '#ff552e'] : ['#ffe0a0', '#ffffff']), isFire ? 115 : 90, 3, 0);
        break;
      case 'death':
        if (ev.kind === 'boss') {
          this._burst(ev.x, ev.y, 42, ['#8ff4ff', '#ffffff', '#4da6ff', '#ffd66b'], 320, 7, 50);
          this.rings.push({ x: ev.x, y: ev.y, r0: 20, r1: 170, life: 0.6, maxLife: 0.6, color: '#8ff4ff', width: 5 });
          this.shake = Math.max(this.shake, 10);
        } else {
          this._burst(ev.x, ev.y, 12, ['#bfefff', '#6ecbff', '#ffffff'], 190, 4.5, 40);
          this.rings.push({ x: ev.x, y: ev.y, r0: 6, r1: 38, life: 0.32, maxLife: 0.32, color: '#9fdcff', width: 2.5 });
        }
        break;
      case 'gold':
        this._floater(ev.x, ev.y - 18, '+' + ev.amount + ' 金币', '#ffd66b', 16, -52);
        this._burst(ev.x, ev.y, 5, ['#ffd66b', '#fff4c2'], 120, 3.2, 60);
        break;
      case 'materialDrop':
        var matDark = ev.material === '黑暗半固体';
        var matCol = matDark ? '#c7a6ff' : '#9fe8ff';
        var matCol2 = matDark ? '#efe4ff' : '#d8f6ff';
        this._floater(ev.x, ev.y - 34, '材料掉落！', matCol, 22, -50);
        this._floater(ev.x, ev.y - 10, (ev.material || '装甲') + ' +' + (ev.amount || 1), matCol2, 17, -42);
        this._burst(ev.x, ev.y, 18, matDark ? ['#c7a6ff', '#7b4dd8', '#c8ff5c', '#ffffff'] : ['#9fe8ff', '#ffffff', '#d8f6ff'], 210, 5, 40);
        this.rings.push({ x: ev.x, y: ev.y, r0: 8, r1: 92, life: 0.5, maxLife: 0.5, color: matCol, width: 3.5 });
        break;
      case 'heal':
        this._floater(ev.x, ev.y - 26, '+' + (ev.amount || 0), '#8dffbf', 15, -46);
        this._burst(ev.x, ev.y, 5, ['#8dffbf', '#d8ffe8'], 85, 2.6, -30);
        break;
      case 'rage':
        this.rings.push({ x: ev.x, y: ev.y, r0: 14, r1: 96, life: 0.5, maxLife: 0.5, color: '#c07bff', width: 5 });
        this._burst(ev.x, ev.y, 24, ['#c07bff', '#7b4dd8', '#c8ff5c'], 240, 5, -20);
        this.shake = Math.max(this.shake, 5);
        break;
      case 'shield':
        this.rings.push({ x: ev.x, y: ev.y, r0: 14, r1: 62, life: 0.42, maxLife: 0.42, color: '#8fe6ff', width: 4 });
        this._burst(ev.x, ev.y, 14, ['#d8f6ff', '#8fe6ff', '#ffffff'], 180, 4, 0);
        break;
      case 'drop':
        var eq = ev.equip || {};
        var rc = (C.RARITIES[eq.rarity] || C.RARITIES.common).color;
        this._floater(ev.x, ev.y - 34, '装备掉落！', rc, 22, -50);
        this._floater(ev.x, ev.y - 10, eq.name || '装备', rc, 17, -40);
        this._burst(ev.x, ev.y, 26, [rc, '#ffffff', '#ffd66b'], 240, 5.5, 50);
        this.rings.push({ x: ev.x, y: ev.y, r0: 10, r1: 110, life: 0.55, maxLife: 0.55, color: rc, width: 4 });
        this.shake = Math.max(this.shake, 6);
        break;
      case 'slash':
        this.slashes.push({ x: ev.x, y: ev.y, angle: ev.angle || 0, range: ev.range || 80, arc: ev.arc || 2, life: 0.22, maxLife: 0.22, kind: ev.kind || 'sword' });
        break;
      case 'aoe':
        var aoeLife = ev.kind === 'lavaTick' ? 0.32 : (ev.kind === 'lavaRain' ? 0.55 : 0.5);
        this.aoes.push({ x: ev.x, y: ev.y, radius: ev.radius || 100, kind: ev.kind || 'whirl', life: aoeLife, maxLife: aoeLife });
        this.shake = Math.max(this.shake, ev.kind === 'slam' ? 8 : ((ev.kind === 'lavaBurst' || ev.kind === 'lavaRain') ? 6 : (ev.kind === 'spin' ? 5 : 3)));
        if (ev.kind === 'blizzard') this._burst(ev.x, ev.y, 22, ['#ffffff', '#bfeeff', '#8fdcff'], 260, 4.5, 0);
        if (ev.kind === 'spin') this._burst(ev.x, ev.y, 16, ['#eef8ff', '#b7d8ee', '#9fe8ff'], 230, 4.5, 0);
        if (ev.kind === 'lavaBurst') {
          this._burst(ev.x, ev.y, 30, ['#ffe36b', '#ff8b3a', '#ff4f2e', '#7a1f12'], 300, 5.5, 30);
          this.rings.push({ x: ev.x, y: ev.y, r0: 12, r1: (ev.radius || 100) * 1.12, life: 0.36, maxLife: 0.36, color: '#ff9d4d', width: 5 });
        }
        if (ev.kind === 'lavaRain') {
          this._burst(ev.x, ev.y, 18, ['#ffe36b', '#ff8b3a', '#ff552e'], 190, 4.2, 40);
          this.rings.push({ x: ev.x, y: ev.y, r0: 10, r1: (ev.radius || 105) * 0.96, life: 0.45, maxLife: 0.45, color: '#ff7a3c', width: 3.5 });
        }
        if (ev.kind === 'lavaTick') this._burst(ev.x, ev.y, 6, ['#ffe36b', '#ff8b3a', '#ff552e'], 130, 3.2, 20);
        break;
      case 'shoot':
        var shootCols = ev.kind === 'snowball' ? ['#ffffff', '#c9efff'] : ((ev.kind === 'firearrow' || ev.kind === 'lavaorb') ? ['#ffe36b', '#ff8b3a', '#ff552e'] : ['#ffe6a8', '#ffffff']);
        this._burst(ev.x + Math.cos(ev.angle || 0) * 22, ev.y + Math.sin(ev.angle || 0) * 22, 3, shootCols, 70, 2.6, 0);
        break;
      case 'skill':
        var skillCol = ev.charId === 'lava' ? '#ffb15c' : (ev.charId === 'zombiePro' ? '#ff8fb6' : (ev.charId === 'zombie' ? '#c79bff' : '#8ff4ff'));
        this._floater(ev.x, ev.y - 46, ev.name || '技能', skillCol, 20, -36);
        this.rings.push({ x: ev.x, y: ev.y, r0: 12, r1: 62, life: 0.36, maxLife: 0.36, color: skillCol, width: 3 });
        break;
      case 'volley':
        this.slashes.push({ x: ev.x, y: ev.y, angle: ev.angle || 0, range: 96, arc: 1.3, life: 0.22, maxLife: 0.22, kind: 'volley' });
        break;
      case 'dash':
        this._burst(ev.x, ev.y, 12, ['#ffd66b', '#fff2c9', '#ffffff'], 150, 4, 0);
        this.rings.push({ x: ev.x, y: ev.y, r0: 8, r1: 48, life: 0.26, maxLife: 0.26, color: '#ffd66b', width: 3 });
        break;
      case 'bossSpawn':
        this.shake = Math.max(this.shake, 9);
        this.rings.push({ x: 450, y: 150, r0: 30, r1: 260, life: 0.8, maxLife: 0.8, color: '#ff9a6b', width: 5 });
        this._burst(450, 150, 32, ['#8ff4ff', '#ffffff', '#ffb37a'], 280, 6, 40);
        break;
      case 'bossSlam':
        this.rings.push({ x: ev.x, y: ev.y, r0: 20, r1: ev.radius || 118, life: 0.5, maxLife: 0.5, color: '#ff8a6b', width: 3 });
        break;
      case 'bossVolley':
        this.rings.push({ x: ev.x, y: ev.y, r0: 30, r1: 90, life: 0.36, maxLife: 0.36, color: '#8ff4ff', width: 3 });
        break;
      case 'pvpKill':
        this._floater(ev.x, ev.y - 30, '击杀！', '#ff8fa3', 26, -46);
        this._burst(ev.x, ev.y, 26, ['#ff8fa3', '#ffd66b', '#ffffff'], 260, 5.5, 30);
        this.rings.push({ x: ev.x, y: ev.y, r0: 10, r1: 110, life: 0.5, maxLife: 0.5, color: '#ff8fa3', width: 4 });
        this.shake = Math.max(this.shake, 7);
        break;
      case 'respawn':
        this.rings.push({ x: ev.x, y: ev.y, r0: 10, r1: 70, life: 0.4, maxLife: 0.4, color: '#7ef0ff', width: 3 });
        break;
      case 'shake':
        this.shake = Math.max(this.shake, ev.power || 5);
        break;
      default:
        break;
    }
  };

  ArenaRenderer.prototype._drawArena = function (ctx, t, bossAlive, narrow) {
    // 外圈底
    ctx.save();
    var g = ctx.createLinearGradient(0, 0, WORLD.w, WORLD.h);
    g.addColorStop(0, '#11325a'); g.addColorStop(0.5, '#0c2444'); g.addColorStop(1, '#081a33');
    roundRect(ctx, 0, 0, WORLD.w, WORLD.h, 34); ctx.fillStyle = g; ctx.fill();
    // 冰面纹理条纹
    ctx.save(); roundRect(ctx, 0, 0, WORLD.w, WORLD.h, 34); ctx.clip();
    for (var i = 0; i < 6; i++) {
      ctx.fillStyle = 'rgba(140,215,255,' + (0.03 + (i % 2) * 0.018) + ')';
      ctx.beginPath();
      ctx.moveTo(i * 190 - 120, 0); ctx.lineTo(i * 190 - 20, 0); ctx.lineTo(i * 190 + 190, WORLD.h); ctx.lineTo(i * 190 + 90, WORLD.h); ctx.closePath(); ctx.fill();
    }
    // 冰裂纹（固定伪随机）
    ctx.strokeStyle = 'rgba(170,230,255,0.13)'; ctx.lineWidth = 2;
    var seed = 7;
    function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
    for (var c = 0; c < 9; c++) {
      var cx = 50 + rnd() * 800, cy = 40 + rnd() * 520, a = rnd() * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(cx, cy);
      for (var s = 0; s < 4; s++) { a += (rnd() - 0.5) * 1.1; cx += Math.cos(a) * (22 + rnd() * 32); cy += Math.sin(a) * (22 + rnd() * 32); ctx.lineTo(cx, cy); }
      ctx.stroke();
    }
    // 网格
    ctx.strokeStyle = 'rgba(130,210,255,0.045)'; ctx.lineWidth = 1.5;
    for (var x = 75; x < WORLD.w; x += 75) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, WORLD.h); ctx.stroke(); }
    for (var y = 75; y < WORLD.h; y += 75) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(WORLD.w, y); ctx.stroke(); }
    // 中央符文圈
    ctx.translate(WORLD.w / 2, WORLD.h / 2);
    ctx.strokeStyle = 'rgba(140,225,255,0.12)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 96, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([10, 14]); ctx.lineDashOffset = t * 8;
    ctx.beginPath(); ctx.arc(0, 0, 76, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    for (var k = 0; k < 6; k++) {
      var a2 = k / 6 * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(Math.cos(a2) * 96, Math.sin(a2) * 96); ctx.lineTo(Math.cos(a2) * 112, Math.sin(a2) * 112); ctx.stroke();
    }
    // 角落雪堆与冰晶
    var corners = [[70, 70, 1], [WORLD.w - 70, 70, -1], [70, WORLD.h - 70, 1], [WORLD.w - 70, WORLD.h - 70, -1]];
    for (var ci = 0; ci < corners.length; ci++) {
      var cc = corners[ci];
      ctx.save(); ctx.translate(cc[0], cc[1]); ctx.scale(cc[2], 1);
      ctx.fillStyle = 'rgba(225,245,255,0.16)';
      ctx.beginPath(); ctx.ellipse(0, 10, 78, 34, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(190,235,255,0.55)'; ctx.strokeStyle = 'rgba(230,248,255,0.7)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-14, 16); ctx.lineTo(-4, -26); ctx.lineTo(6, 16); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(2, 16); ctx.lineTo(14, -12); ctx.lineTo(22, 16); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    ctx.restore(); // clip
    // 边框
    ctx.strokeStyle = 'rgba(120,215,255,0.55)'; ctx.lineWidth = 4;
    roundRect(ctx, 2, 2, WORLD.w - 4, WORLD.h - 4, 34); ctx.stroke();
    ctx.strokeStyle = 'rgba(180,240,255,0.18)'; ctx.lineWidth = 10;
    roundRect(ctx, 10, 10, WORLD.w - 20, WORLD.h - 20, 28); ctx.stroke();
    // BOSS 战氛围
    if (bossAlive) {
      var tg = ctx.createRadialGradient(WORLD.w / 2, WORLD.h / 2, 120, WORLD.w / 2, WORLD.h / 2, 520);
      tg.addColorStop(0, 'rgba(255,90,90,0)'); tg.addColorStop(1, 'rgba(255,70,90,' + (0.10 + 0.04 * Math.sin(t * 4)) + ')');
      ctx.fillStyle = tg; roundRect(ctx, 0, 0, WORLD.w, WORLD.h, 34); ctx.fill();
    }
    // 飘雪
    for (var s2 = 0; s2 < 34; s2++) {
      var px = ((s2 * 137.5 + t * (10 + (s2 % 5) * 5)) % (WORLD.w + 40)) - 20;
      var py = ((s2 * 89.3 + t * (16 + (s2 % 7) * 6)) % (WORLD.h + 40)) - 20;
      ctx.fillStyle = 'rgba(225,246,255,' + (0.12 + (s2 % 4) * 0.05) + ')';
      ctx.beginPath(); ctx.arc(px, py, 1.2 + (s2 % 3) * 0.7, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  };

  ArenaRenderer.prototype._drawHazards = function (ctx, hazards) {
    for (var i = 0; i < hazards.length; i++) {
      var h = hazards[i];
      var prog = clamp(1 - h.timer / h.total, 0, 1);
      ctx.save();
      ctx.translate(h.x, h.y);
      var pulse = 0.5 + 0.5 * Math.sin(this.t * 18);
      if (h.kind === 'lava') {
        var remain = clamp(h.timer / (h.total || 4.5), 0, 1);
        var lg = ctx.createRadialGradient(0, 0, h.r * 0.08, 0, 0, h.r);
        lg.addColorStop(0, 'rgba(255,225,110,' + (0.5 * remain) + ')');
        lg.addColorStop(0.45, 'rgba(255,124,48,' + (0.42 * remain) + ')');
        lg.addColorStop(0.82, 'rgba(168,44,20,' + (0.38 * remain) + ')');
        lg.addColorStop(1, 'rgba(62,18,10,0)');
        ctx.fillStyle = lg;
        ctx.beginPath(); ctx.arc(0, 0, h.r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,142,66,' + (0.35 + 0.35 * remain) + ')'; ctx.lineWidth = 3;
        ctx.setLineDash([12, 8]); ctx.lineDashOffset = -this.t * 26;
        ctx.beginPath(); ctx.arc(0, 0, h.r, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        // 熔岩气泡与火舌
        for (var lb = 0; lb < 7; lb++) {
          var la = lb * 1.71 + this.t * (0.3 + lb * 0.04);
          var lr = h.r * (0.2 + 0.62 * ((lb * 29) % 10) / 10);
          var lx = Math.cos(la) * lr, ly = Math.sin(la) * lr;
          var br = 4 + 3.5 * pulse * (0.5 + ((lb * 17) % 10) / 10);
          ctx.fillStyle = 'rgba(255,226,120,' + (0.55 * remain) + ')';
          ctx.beginPath(); ctx.arc(lx, ly, br, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(255,110,42,' + (0.5 * remain) + ')';
          ctx.beginPath(); ctx.arc(lx + 2, ly + 3, br * 0.7, 0, Math.PI * 2); ctx.fill();
        }
        ctx.strokeStyle = 'rgba(255,196,110,' + (0.42 * remain) + ')'; ctx.lineWidth = 2.2;
        for (var lc = 0; lc < 5; lc++) {
          var ca = lc * 1.26 + 0.4;
          ctx.beginPath(); ctx.moveTo(Math.cos(ca) * h.r * 0.2, Math.sin(ca) * h.r * 0.2);
          ctx.lineTo(Math.cos(ca + 0.3) * h.r * 0.48, Math.sin(ca + 0.3) * h.r * 0.48);
          ctx.lineTo(Math.cos(ca - 0.08) * h.r * 0.72, Math.sin(ca - 0.08) * h.r * 0.72);
          ctx.stroke();
        }
        ctx.restore();
        continue;
      }
      ctx.fillStyle = 'rgba(255,96,80,' + (0.10 + 0.10 * prog) + ')';
      ctx.beginPath(); ctx.arc(0, 0, h.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,120,100,' + (0.6 + 0.35 * pulse) + ')'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(0, 0, h.r, 0, Math.PI * 2); ctx.stroke();
      var inner = h.r * (1 - prog * 0.86);
      ctx.fillStyle = 'rgba(255,140,90,0.18)'; ctx.strokeStyle = 'rgba(255,200,150,0.85)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, Math.max(2, inner), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // 中心十字
      ctx.strokeStyle = 'rgba(255,180,140,0.5)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-h.r * 0.5, 0); ctx.lineTo(h.r * 0.5, 0); ctx.moveTo(0, -h.r * 0.5); ctx.lineTo(0, h.r * 0.5); ctx.stroke();
      ctx.restore();
    }
  };

  ArenaRenderer.prototype._drawEntities = function (ctx, view, opts, dt) {
    var t = this.t;
    var list = [];
    var self = this;
    (view.players || []).forEach(function (p) { if (!p.left) list.push({ e: p, kind: 'player' }); });
    (view.enemies || []).forEach(function (e) { if (e.alive) list.push({ e: e, kind: e.kind }); });
    list.sort(function (a, b) { return a.e.y - b.e.y; });

    for (var i = 0; i < list.length; i++) {
      var item = list[i], e = item.e;
      if (item.kind === 'player') {
        if (!e.alive) {
          // 复活倒计时
          if (view.mode === 'pvp' && e.respawnTimer > 0) {
            ctx.save();
            ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'center';
            var sx = e.id === opts.myId ? (self._spawnPos ? self._spawnPos.x : e.x) : e.x;
            ctx.fillText('复活 ' + (Math.round(e.respawnTimer * 10) / 10) + 's', e.x, e.y + 5);
            ctx.restore();
          }
          continue;
        }
        var isMe = e.id === opts.myId;
        var ringColor = isMe ? 'rgba(126,240,255,0.85)' : null;
        drawCharacter(ctx, e.charId, e.x, e.y, e.r, e.facing || 0, t, {
          ring: ringColor, hitFlash: e.hitFlash || 0, phase: (parseInt(String(e.id).replace(/\D/g, ''), 10) || 0) * 1.3
        });
        // 护盾：环绕角色的冰蓝能量罩
        if (e.shieldTimer > 0) {
          var shR = e.r * 1.48 + Math.sin(t * 6 + e.x * 0.05) * 2.2;
          ctx.save(); ctx.translate(e.x, e.y);
          var shG = ctx.createRadialGradient(0, 0, shR * 0.55, 0, 0, shR);
          shG.addColorStop(0, 'rgba(140,225,255,0)'); shG.addColorStop(0.78, 'rgba(140,225,255,0.16)'); shG.addColorStop(1, 'rgba(180,240,255,0.42)');
          ctx.fillStyle = shG; ctx.beginPath(); ctx.arc(0, 0, shR, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = 'rgba(175,236,255,0.92)'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(0, 0, shR, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.5; ctx.setLineDash([8, 7]); ctx.lineDashOffset = -t * 26;
          ctx.beginPath(); ctx.arc(0, 0, shR + 5, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
        // ASD 暴走：紫绿暗蚀光环 + 上升粒子
        if (e.rageTimer > 0) {
          var rgR = e.r * 1.36 + Math.sin(t * 9 + e.x * 0.04) * 2.4;
          ctx.save(); ctx.translate(e.x, e.y);
          var rgG = ctx.createRadialGradient(0, 0, rgR * 0.5, 0, 0, rgR * 1.1);
          rgG.addColorStop(0, 'rgba(160,90,255,0)'); rgG.addColorStop(0.72, 'rgba(160,90,255,0.26)'); rgG.addColorStop(1, 'rgba(205,255,120,0.08)');
          ctx.fillStyle = rgG; ctx.beginPath(); ctx.arc(0, 0, rgR * 1.1, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = 'rgba(198,134,255,0.9)'; ctx.lineWidth = 3; ctx.setLineDash([10, 8]); ctx.lineDashOffset = -t * 48;
          ctx.beginPath(); ctx.arc(0, 0, rgR, 0, Math.PI * 2); ctx.stroke();
          ctx.setLineDash([]);
          for (var rp = 0; rp < 4; rp++) {
            var rpA = rp * 1.57 + t * 2.8;
            var rpY = ((t * 46 + rp * 17) % 44) - 22;
            ctx.fillStyle = 'rgba(205,255,120,' + (0.78 * (1 - Math.abs(rpY) / 26)) + ')';
            ctx.beginPath(); ctx.arc(Math.cos(rpA) * e.r * 0.95, rpY, 2.6, 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore();
        }
        // 状态小标：减速/眩晕
        if (e.stunTimer > 0) {
          ctx.save(); ctx.translate(e.x, e.y - e.r - 26);
          ctx.fillStyle = '#ffe27a'; ctx.font = 'bold 15px system-ui'; ctx.textAlign = 'center'; ctx.fillText('✦', 0, Math.sin(t * 10) * 3);
          ctx.restore();
        } else if (e.slowTimer > 0) {
          ctx.save(); ctx.translate(e.x, e.y - e.r - 26);
          ctx.fillStyle = '#9fe8ff'; ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'center'; ctx.fillText('❄', 0, Math.sin(t * 8) * 2);
          ctx.restore();
        }
        // 血条 + 名字
        var bw = isMe ? 48 : 42, bh = 5.5, bx = e.x - bw / 2, by = e.y - e.r - 17;
        ctx.fillStyle = 'rgba(3,10,20,0.75)'; roundRect(ctx, bx - 1, by - 1, bw + 2, bh + 2, 3); ctx.fill();
        var hpPct = clamp(e.hp / e.maxHp, 0, 1);
        var hpColor = view.mode === 'pvp' && !isMe ? '#ff6b81' : (isMe ? '#4be3a8' : '#5bb8ff');
        ctx.fillStyle = hpColor; roundRect(ctx, bx, by, Math.max(2, bw * hpPct), bh, 2.5); ctx.fill();
        ctx.font = 'bold 11px system-ui, "PingFang SC", sans-serif'; ctx.textAlign = 'center';
        var label = isMe ? '你' : e.name;
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(2,10,20,0.85)'; ctx.strokeText(label, e.x, by - 5);
        ctx.fillStyle = isMe ? '#bff5ff' : (view.mode === 'pvp' ? '#ffb3c0' : '#d3edff');
        ctx.fillText(label, e.x, by - 5);
      } else {
        // 敌人
        if (item.kind === 'boss') drawBoss(ctx, e, t); else drawMinion(ctx, e, t);
        // 血条
        var ebw = item.kind === 'boss' ? 96 : 32, ebh = item.kind === 'boss' ? 7 : 4.5;
        var ebx = e.x - ebw / 2, eby = e.y - e.r - (item.kind === 'boss' ? 24 : 15);
        ctx.fillStyle = 'rgba(3,10,20,0.75)'; roundRect(ctx, ebx - 1, eby - 1, ebw + 2, ebh + 2, 3); ctx.fill();
        var ep = clamp(e.hp / e.maxHp, 0, 1);
        ctx.fillStyle = item.kind === 'boss' ? '#ff7b5c' : '#63d8ff';
        roundRect(ctx, ebx, eby, Math.max(2, ebw * ep), ebh, 2.5); ctx.fill();
        if (e.slowTimer > 0) {
          ctx.save(); ctx.translate(e.x, e.y - e.r - (item.kind === 'boss' ? 38 : 28));
          ctx.fillStyle = '#9fe8ff'; ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'center'; ctx.fillText('❄', 0, 0); ctx.restore();
        }
      }
    }
  };

  ArenaRenderer.prototype._drawProjectiles = function (ctx, view, dt) {
    var projs = view.projectiles || [];
    var seen = new Set();
    for (var i = 0; i < projs.length; i++) {
      var p = projs[i];
      seen.add(p.id);
      var ang = Math.atan2(p.vy || 0, p.vx || 0);
      // 拖尾缓存
      var tr = this.trail.get(p.id);
      if (!tr) { tr = []; this.trail.set(p.id, tr); }
      tr.push({ x: p.x, y: p.y, life: 0.18 });
      if (tr.length > 8) tr.shift();
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(ang);
      if (p.kind === 'arrow') {
        ctx.strokeStyle = 'rgba(200,240,255,0.35)'; ctx.lineWidth = 6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(-6, 0); ctx.stroke();
        ctx.strokeStyle = '#ffe6a8'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(8, 0); ctx.stroke();
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(4, -5); ctx.lineTo(6, 0); ctx.lineTo(4, 5); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#9fe8ff'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(-28, -4); ctx.moveTo(-22, 0); ctx.lineTo(-28, 4); ctx.stroke();
      } else if (p.kind === 'firearrow') {
        // 火焰箭：橙红拖尾 + 炽白箭头
        var fg = ctx.createLinearGradient(-30, 0, 14, 0);
        fg.addColorStop(0, 'rgba(255,80,30,0)'); fg.addColorStop(0.55, 'rgba(255,128,48,0.65)'); fg.addColorStop(1, 'rgba(255,220,120,0.95)');
        ctx.strokeStyle = fg; ctx.lineWidth = 8; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-30, 0); ctx.lineTo(6, 0); ctx.stroke();
        ctx.fillStyle = '#fff5b8'; ctx.strokeStyle = '#ff6b2c'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(3, -6); ctx.lineTo(6, 0); ctx.lineTo(3, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,170,70,0.75)';
        ctx.beginPath(); ctx.arc(-10 + Math.sin(this.t * 34 + p.id.length) * 2, -4, 3.2, 0, Math.PI * 2); ctx.arc(-20, 4, 2.2, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'lavaorb') {
        // 熔岩爆裂巨弹：跳动炽热核心与环绕火星
        var og = ctx.createRadialGradient(2, -2, 1, 0, 0, 18);
        og.addColorStop(0, '#fffbe0'); og.addColorStop(0.35, '#ffd15c'); og.addColorStop(0.68, '#ff6a2c'); og.addColorStop(1, 'rgba(130,26,10,0)');
        ctx.fillStyle = og; ctx.beginPath(); ctx.arc(0, 0, 18 + Math.sin(this.t * 22) * 1.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,120,42,0.55)';
        ctx.beginPath(); ctx.arc(-16, 0, 7, 0, Math.PI * 2); ctx.arc(-29, 2, 4, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,226,130,0.75)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, 12, 0.4, Math.PI * 1.25); ctx.stroke();
      } else if (p.kind === 'snowball') {
        var g = ctx.createRadialGradient(2, -2, 1, 0, 0, 12);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.65, '#d9f4ff'); g.addColorStop(1, 'rgba(120,200,255,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(200,240,255,0.35)';
        ctx.beginPath(); ctx.arc(-14, 0, 5, 0, Math.PI * 2); ctx.arc(-25, 0, 3.2, 0, Math.PI * 2); ctx.fill();
      } else {
        // 冰晶
        var gr = ctx.createLinearGradient(-10, 0, 10, 0);
        gr.addColorStop(0, '#4da6ff'); gr.addColorStop(1, '#d6fbff');
        ctx.fillStyle = gr; ctx.strokeStyle = 'rgba(230,250,255,0.85)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(3, -6); ctx.lineTo(-10, 0); ctx.lineTo(3, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    }
    // 清理消失的拖尾
    var self = this;
    this.trail.forEach(function (v, k) { if (!seen.has(k)) self.trail.delete(k); });
  };

  ArenaRenderer.prototype._drawFx = function (ctx, dt) {
    var i;
    // AOE
    for (i = this.aoes.length - 1; i >= 0; i--) {
      var a = this.aoes[i];
      a.life -= dt;
      if (a.life <= 0) { this.aoes.splice(i, 1); continue; }
      var k = 1 - a.life / a.maxLife;
      ctx.save(); ctx.translate(a.x, a.y);
      if (a.kind === 'whirl') {
        ctx.strokeStyle = 'rgba(185,240,255,' + (0.9 * (1 - k)) + ')'; ctx.lineWidth = 9;
        ctx.beginPath(); ctx.arc(0, 0, a.radius * (0.55 + 0.45 * k), -0.3 + k * 4, Math.PI * 1.5 + k * 4); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,' + (0.7 * (1 - k)) + ')'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, a.radius * (0.4 + 0.5 * k), 1 + k * 5, Math.PI * 1.2 + k * 5); ctx.stroke();
      } else if (a.kind === 'spin') {
        var spinR = a.radius * (0.58 + 0.42 * k);
        var sg = ctx.createRadialGradient(0, 0, spinR * 0.35, 0, 0, spinR);
        sg.addColorStop(0, 'rgba(210,240,255,0)'); sg.addColorStop(0.75, 'rgba(170,225,255,' + (0.25 * (1 - k)) + ')'); sg.addColorStop(1, 'rgba(220,245,255,' + (0.42 * (1 - k)) + ')');
        ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(0, 0, spinR, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(205,240,255,' + (0.95 * (1 - k)) + ')'; ctx.lineWidth = 11; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(0, 0, spinR, k * 7, Math.PI * 1.55 + k * 7); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,' + (0.8 * (1 - k)) + ')'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(0, 0, spinR, Math.PI * 0.7 - k * 6, Math.PI * 1.9 - k * 6); ctx.stroke();
        ctx.strokeStyle = 'rgba(120,190,230,' + (0.65 * (1 - k)) + ')'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, spinR * 0.72, -k * 8, Math.PI * 1.35 - k * 8); ctx.stroke();
      } else if (a.kind === 'lavaBurst') {
        var lbR = a.radius * (0.45 + 0.55 * k);
        var lbg = ctx.createRadialGradient(0, 0, lbR * 0.1, 0, 0, lbR);
        lbg.addColorStop(0, 'rgba(255,246,180,' + (0.65 * (1 - k)) + ')');
        lbg.addColorStop(0.45, 'rgba(255,128,48,' + (0.48 * (1 - k)) + ')');
        lbg.addColorStop(1, 'rgba(120,24,10,0)');
        ctx.fillStyle = lbg; ctx.beginPath(); ctx.arc(0, 0, lbR, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,190,96,' + (0.95 * (1 - k)) + ')'; ctx.lineWidth = 9 * (1 - k * 0.6);
        ctx.beginPath(); ctx.arc(0, 0, a.radius * (0.6 + 0.4 * k), 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,245,200,' + (0.8 * (1 - k)) + ')'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, a.radius * (0.36 + 0.4 * k), 0, Math.PI * 2); ctx.stroke();
      } else if (a.kind === 'lavaRain') {
        var lrg = ctx.createRadialGradient(0, 0, 4, 0, 0, a.radius);
        lrg.addColorStop(0, 'rgba(255,214,100,' + (0.34 * (1 - k)) + ')'); lrg.addColorStop(0.7, 'rgba(255,104,42,' + (0.24 * (1 - k)) + ')'); lrg.addColorStop(1, 'rgba(255,80,30,0)');
        ctx.fillStyle = lrg; ctx.beginPath(); ctx.arc(0, 0, a.radius, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,150,72,' + (0.85 * (1 - k)) + ')'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(0, 0, a.radius * (0.75 + 0.25 * k), 0, Math.PI * 2); ctx.stroke();
      } else if (a.kind === 'lavaTick') {
        ctx.fillStyle = 'rgba(255,150,62,' + (0.22 * (1 - k)) + ')';
        ctx.beginPath(); ctx.arc(0, 0, a.radius * (0.55 + 0.45 * k), 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,224,128,' + (0.65 * (1 - k)) + ')'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, a.radius * (0.5 + 0.45 * k), 0, Math.PI * 2); ctx.stroke();
      } else if (a.kind === 'zombieWhirl') {
        var zwR = a.radius * (0.62 + 0.38 * k);
        var zwg = ctx.createRadialGradient(0, 0, zwR * 0.15, 0, 0, zwR);
        zwg.addColorStop(0, 'rgba(200,255,120,' + (0.28 * (1 - k)) + ')');
        zwg.addColorStop(0.55, 'rgba(150,84,255,' + (0.34 * (1 - k)) + ')');
        zwg.addColorStop(1, 'rgba(60,20,110,0)');
        ctx.fillStyle = zwg; ctx.beginPath(); ctx.arc(0, 0, zwR, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(205,255,120,' + (0.92 * (1 - k)) + ')'; ctx.lineWidth = 9; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(0, 0, zwR, k * 5.5, Math.PI * 1.5 + k * 5.5); ctx.stroke();
        ctx.strokeStyle = 'rgba(198,134,255,' + (0.95 * (1 - k)) + ')'; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.arc(0, 0, zwR * 0.8, Math.PI * 0.8 - k * 7, Math.PI * 2.1 - k * 7); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,' + (0.6 * (1 - k)) + ')'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(0, 0, zwR * 0.56, 1 + k * 6, Math.PI * 1.4 + k * 6); ctx.stroke();
        for (var zs = 0; zs < 8; zs++) {
          var zaa = zs * 0.785 + k * 3.2;
          ctx.fillStyle = 'rgba(200,255,120,' + (0.7 * (1 - k)) + ')';
          ctx.beginPath(); ctx.arc(Math.cos(zaa) * zwR * 0.9, Math.sin(zaa) * zwR * 0.9, 3.4 * (1 - k * 0.5), 0, Math.PI * 2); ctx.fill();
        }
      } else if (a.kind === 'bloodStorm') {
        var bsR = a.radius * (0.6 + 0.4 * k);
        var bsg = ctx.createRadialGradient(0, 0, bsR * 0.12, 0, 0, bsR);
        bsg.addColorStop(0, 'rgba(255,150,180,' + (0.34 * (1 - k)) + ')');
        bsg.addColorStop(0.5, 'rgba(190,70,255,' + (0.3 * (1 - k)) + ')');
        bsg.addColorStop(1, 'rgba(70,10,110,0)');
        ctx.fillStyle = bsg; ctx.beginPath(); ctx.arc(0, 0, bsR, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,140,175,' + (0.95 * (1 - k)) + ')'; ctx.lineWidth = 10; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(0, 0, bsR, -k * 6, Math.PI * 1.3 - k * 6); ctx.stroke();
        ctx.strokeStyle = 'rgba(200,120,255,' + (0.9 * (1 - k)) + ')'; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.arc(0, 0, bsR * 0.78, Math.PI * 0.9 + k * 7, Math.PI * 2.2 + k * 7); ctx.stroke();
        for (var bsi = 0; bsi < 10; bsi++) {
          var baa = bsi * 0.628 - k * 3.4;
          ctx.fillStyle = 'rgba(255,170,195,' + (0.75 * (1 - k)) + ')';
          ctx.beginPath(); ctx.arc(Math.cos(baa) * bsR * (0.55 + 0.4 * ((bsi * 13) % 10) / 10), Math.sin(baa) * bsR * (0.55 + 0.4 * ((bsi * 13) % 10) / 10), 3.6 * (1 - k * 0.5), 0, Math.PI * 2); ctx.fill();
        }
      } else if (a.kind === 'overclock') {
        var ocR = a.radius * (0.35 + 0.65 * k);
        var ocg = ctx.createRadialGradient(0, 0, ocR * 0.4, 0, 0, ocR);
        ocg.addColorStop(0, 'rgba(200,255,140,' + (0.3 * (1 - k)) + ')');
        ocg.addColorStop(0.7, 'rgba(150,110,255,' + (0.26 * (1 - k)) + ')');
        ocg.addColorStop(1, 'rgba(60,20,120,0)');
        ctx.fillStyle = ocg; ctx.beginPath(); ctx.arc(0, 0, ocR, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(210,255,150,' + (0.9 * (1 - k)) + ')'; ctx.lineWidth = 6 * (1 - k * 0.5);
        ctx.beginPath(); ctx.arc(0, 0, ocR, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,' + (0.75 * (1 - k)) + ')'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(0, 0, ocR * 0.72, 0, Math.PI * 2); ctx.stroke();
      } else if (a.kind === 'blizzard') {
        var g = ctx.createRadialGradient(0, 0, 4, 0, 0, a.radius);
        g.addColorStop(0, 'rgba(235,250,255,' + (0.42 * (1 - k * 0.6)) + ')'); g.addColorStop(0.7, 'rgba(140,220,255,' + (0.26 * (1 - k)) + ')'); g.addColorStop(1, 'rgba(120,200,255,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, a.radius * (0.75 + 0.25 * k), 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(210,245,255,' + (0.8 * (1 - k)) + ')'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, a.radius * (0.8 + 0.2 * k), 0, Math.PI * 2); ctx.stroke();
        for (var s = 0; s < 10; s++) {
          var aa = s * 0.63 + this.t * 2.5; var rr = a.radius * (0.3 + 0.65 * ((s * 37) % 10) / 10);
          ctx.fillStyle = 'rgba(255,255,255,' + (0.65 * (1 - k)) + ')';
          ctx.beginPath(); ctx.arc(Math.cos(aa) * rr, Math.sin(aa) * rr, 2.8, 0, Math.PI * 2); ctx.fill();
        }
      } else { // slam
        ctx.strokeStyle = 'rgba(255,180,120,' + (0.85 * (1 - k)) + ')'; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.arc(0, 0, a.radius * (0.5 + 0.5 * k), 0, Math.PI * 2); ctx.stroke();
        var g2 = ctx.createRadialGradient(0, 0, 8, 0, 0, a.radius);
        g2.addColorStop(0, 'rgba(255,150,90,' + (0.35 * (1 - k)) + ')'); g2.addColorStop(1, 'rgba(255,90,60,0)');
        ctx.fillStyle = g2; ctx.beginPath(); ctx.arc(0, 0, a.radius, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    // 斩击
    for (i = this.slashes.length - 1; i >= 0; i--) {
      var sl = this.slashes[i];
      sl.life -= dt;
      if (sl.life <= 0) { this.slashes.splice(i, 1); continue; }
      var kk = 1 - sl.life / sl.maxLife;
      ctx.save(); ctx.translate(sl.x, sl.y); ctx.rotate(sl.angle);
      var col = sl.kind === 'spear' ? '255,205,130' : (sl.kind === 'volley' ? '150,235,255' : (sl.kind === 'proSword' ? '255,140,175' : (sl.kind === 'zombieSword' ? '198,134,255' : '190,240,255')));
      ctx.strokeStyle = 'rgba(' + col + ',' + (0.85 * (1 - kk)) + ')'; ctx.lineWidth = 10 - kk * 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, 0, sl.range * (0.72 + 0.28 * kk), -sl.arc / 2, sl.arc / 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.7 * (1 - kk)) + ')'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, sl.range * (0.62 + 0.26 * kk), -sl.arc / 2, sl.arc / 2); ctx.stroke();
      ctx.restore();
    }
    // 圆环
    for (i = this.rings.length - 1; i >= 0; i--) {
      var rg = this.rings[i];
      rg.life -= dt;
      if (rg.life <= 0) { this.rings.splice(i, 1); continue; }
      var rk = 1 - rg.life / rg.maxLife;
      ctx.save(); ctx.globalAlpha = 1 - rk;
      ctx.strokeStyle = rg.color || '#8ff4ff'; ctx.lineWidth = (rg.width || 3) * (1 - rk * 0.5);
      ctx.beginPath(); ctx.arc(rg.x, rg.y, rg.r0 + (rg.r1 - rg.r0) * rk, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    // 粒子
    for (i = this.particles.length - 1; i >= 0; i--) {
      var p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) { this.particles.splice(i, 1); continue; }
      p.vy += (p.gravity || 0) * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= Math.pow(0.15, dt); p.vy *= Math.pow(0.3, dt);
      ctx.save(); ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * p.life / p.maxLife), 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    // 飘字
    for (i = this.floaters.length - 1; i >= 0; i--) {
      var f = this.floaters[i];
      f.life -= dt;
      if (f.life <= 0) { this.floaters.splice(i, 1); continue; }
      f.y += f.vy * dt; f.vy *= Math.pow(0.25, dt);
      var fa = clamp(f.life / 0.45, 0, 1);
      ctx.save(); ctx.globalAlpha = fa;
      ctx.font = '900 ' + f.size + 'px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center'; ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(4,12,24,0.9)'; ctx.lineWidth = 4.5;
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }
  };

  ArenaRenderer.prototype._drawOverlay = function (ctx, view, opts) {
    // 使用 CSS 像素坐标
    var dpr = this.dpr, W = this.cw, H = this.ch, cam = this.cam;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // 离屏指示
    var targets = [];
    if (opts.mode === 'pvp') {
      (view.players || []).forEach(function (p) {
        if (p.id !== opts.myId && p.alive && !p.left) targets.push({ x: p.x, y: p.y, color: '#ff6b81', label: '对手' });
      });
    } else {
      (view.enemies || []).forEach(function (e) {
        if (e.alive) targets.push({ x: e.x, y: e.y, color: e.kind === 'boss' ? '#ff8a5b' : '#63d8ff', label: e.kind === 'boss' ? 'BOSS' : '', big: e.kind === 'boss' });
      });
    }
    var cx = W / 2, cy = H / 2;
    var marginX = 26, topM = 72, botM = 150;
    for (var i = 0; i < targets.length; i++) {
      var t = targets[i];
      var sx = t.x * cam.scale + cam.ox, sy = t.y * cam.scale + cam.oy;
      if (sx >= 8 && sx <= W - 8 && sy >= 62 && sy <= H - 132) continue;
      if (!t.big && i > 5) continue;
      var dx = sx - cx, dy = sy - cy;
      // 找与屏幕安全矩形的交点
      var left = marginX, right = W - marginX, top = topM, bottom = H - botM;
      var scale = 1;
      var tx = dx > 0 ? (right - cx) / dx : (dx < 0 ? (left - cx) / dx : Infinity);
      var ty = dy > 0 ? (bottom - cy) / dy : (dy < 0 ? (top - cy) / dy : Infinity);
      scale = Math.min(Math.abs(tx), Math.abs(ty));
      if (!isFinite(scale)) continue;
      var ex = cx + dx * scale, ey = cy + dy * scale;
      var ang = Math.atan2(dy, dx);
      ctx.save();
      ctx.translate(ex, ey); ctx.rotate(ang);
      ctx.fillStyle = t.color; ctx.strokeStyle = 'rgba(4,12,24,0.85)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-7, -7); ctx.lineTo(-3, 0); ctx.lineTo(-7, 7); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
      if (t.label) {
        ctx.save();
        ctx.font = 'bold 11px system-ui, "PingFang SC", sans-serif'; ctx.textAlign = 'center';
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(4,12,24,0.85)'; ctx.strokeText(t.label, ex, ey - 12);
        ctx.fillStyle = t.color; ctx.fillText(t.label, ex, ey - 12);
        ctx.restore();
      }
    }
    // 小地图
    var mw = 84, mh = 56, mx = W - mw - 12, my = 68;
    ctx.save();
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = 'rgba(4,14,28,0.62)'; roundRect(ctx, mx, my, mw, mh, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(120,210,255,0.45)'; ctx.lineWidth = 1.5; roundRect(ctx, mx, my, mw, mh, 8); ctx.stroke();
    var sc = mw / WORLD.w;
    function dot(x, y, color, r) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(mx + x * sc, my + y * sc, r || 2.6, 0, Math.PI * 2); ctx.fill(); }
    (view.players || []).forEach(function (p) {
      if (p.left) return;
      var col = p.id === opts.myId ? '#4be3a8' : (opts.mode === 'pvp' ? '#ff6b81' : '#5bb8ff');
      if (p.alive) dot(p.x, p.y, col, p.id === opts.myId ? 3.2 : 2.8);
    });
    (view.enemies || []).forEach(function (e) {
      if (e.alive) dot(e.x, e.y, e.kind === 'boss' ? '#ff7b5c' : '#63d8ff', e.kind === 'boss' ? 4.5 : 2.2);
    });
    if (cam.narrow) {
      var vw = cam.visW * sc, vh = cam.visH * sc;
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1;
      ctx.strokeRect(mx + clamp((cam.camX - cam.visW / 2) * sc, 0, mw - vw), my + clamp((cam.camY - cam.visH / 2) * sc, 0, mh - vh), Math.min(vw, mw), Math.min(vh, mh));
    }
    ctx.restore();
  };

  ArenaRenderer.prototype.draw = function (view, dt, opts) {
    if (!view) return;
    dt = Math.min(Math.max(dt || 0.016, 0.0005), 0.05);
    this.t += dt;
    var ctx = this.ctx, W = this.cw, H = this.ch;
    // 更新镜头
    var cam = this.cam;
    if (this._wide.ox === 0 && this._wide.oy === 0 && W / H < 1.25) {
      cam.narrow = true;
      var scale = this._wide.scale;
      cam.scale = scale;
      var visW = W / scale, visH = H / scale;
      var me = null;
      for (var i = 0; i < (view.players || []).length; i++) if (view.players[i].id === opts.myId) me = view.players[i];
      var tx = me ? me.x : 450, ty = me ? me.y : 300;
      // 死亡时镜头停在中点或出生点：这里仍跟随玩家残留位置；若玩家不存在则看中心
      var halfW = visW / 2;
      var camX = clamp(tx, Math.min(halfW, 450), Math.max(WORLD.w - halfW, 450));
      var camY = 300;
      if (visH < WORLD.h) camY = clamp(ty, visH / 2, WORLD.h - visH / 2);
      cam.visW = visW; cam.visH = visH; cam.camX = camX; cam.camY = camY;
      cam.ox = W / 2 - camX * scale;
      cam.oy = H / 2 - camY * scale;
    } else {
      cam.narrow = false;
      cam.scale = this._wide.scale; cam.ox = this._wide.ox; cam.oy = this._wide.oy;
      cam.visW = W / cam.scale; cam.visH = H / cam.scale; cam.camX = 450; cam.camY = 300;
    }
    // 抖动衰减
    this.shake = Math.max(0, this.shake - dt * 26);
    var shx = (Math.random() * 2 - 1) * this.shake, shy = (Math.random() * 2 - 1) * this.shake;

    // 背景
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    var bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#050e1c'); bg.addColorStop(1, '#0a1a30');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

    // 世界变换
    ctx.setTransform(this.dpr * cam.scale, 0, 0, this.dpr * cam.scale, this.dpr * (cam.ox + shx), this.dpr * (cam.oy + shy));
    var bossAlive = false;
    (view.enemies || []).forEach(function (e) { if (e.kind === 'boss' && e.alive) bossAlive = true; });
    this._drawArena(ctx, this.t, bossAlive, cam.narrow);
    this._drawHazards(ctx, view.hazards || []);
    this._drawProjectiles(ctx, view, dt);
    this._drawEntities(ctx, view, opts, dt);
    this._drawFx(ctx, dt);

    // 屏幕空间悬浮层
    this._drawOverlay(ctx, view, opts);
  };

  root.FrostRender = {
    ArenaRenderer: ArenaRenderer,
    drawCharacter: drawCharacter,
    drawHeroPreview: drawHeroPreview,
    drawPortrait: drawPortrait,
    mix: mix,
    rgba: rgba
  };
})(window);