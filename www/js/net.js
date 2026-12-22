/* 雪境乱斗 · 联机 WebSocket 客户端（心跳 / 超时 / 状态回调） */
(function (root) {
  'use strict';
  function Client(onMessage, onStatus) {
    this.ws = null;
    this.onMessage = onMessage || function () {};
    this.onStatus = onStatus || function () {};
    this.url = '';
    this.id = null;
    this.opened = false;
    this.closedByUser = false;
    this._hb = null;
    this._lastPong = 0;
  }
  Client.prototype.connect = function (url, timeoutMs) {
    var self = this;
    this.close();
    this.closedByUser = false;
    this.url = url;
    return new Promise(function (resolve, reject) {
      var settled = false;
      var ws;
      try { ws = new WebSocket(url); } catch (e) { reject(new Error('无法创建 WebSocket：' + e.message)); return; }
      self.ws = ws;
      self.onStatus('connecting', { url: url });
      var timer = setTimeout(function () {
        if (settled) return;
        settled = true;
        try { ws.close(); } catch (e) {}
        self.onStatus('error', { message: '连接超时' });
        reject(new Error('连接服务器超时'));
      }, timeoutMs || 15000);
      ws.onopen = function () {
        if (settled) return;
        settled = true; clearTimeout(timer);
        self.opened = true; self._lastPong = Date.now();
        self.onStatus('open', { url: url });
        self._startHeartbeat();
        resolve();
      };
      ws.onmessage = function (ev) {
        var m;
        try { m = JSON.parse(ev.data); } catch (e) { return; }
        if (m.t === 'welcome' && m.id) self.id = m.id;
        if (m.t === 'pong') { self._lastPong = Date.now(); return; }
        self.onMessage(m);
      };
      ws.onerror = function () {
        if (!settled) {
          settled = true; clearTimeout(timer);
          self.onStatus('error', { message: '连接失败' });
          reject(new Error('连接服务器失败'));
        }
      };
      ws.onclose = function (ev) {
        clearTimeout(timer);
        self.opened = false;
        self._stopHeartbeat();
        if (!settled) {
          settled = true;
          self.onStatus('error', { message: '连接已断开' });
          reject(new Error('连接服务器失败'));
          return;
        }
        self.onStatus('closed', { code: ev && ev.code, byUser: self.closedByUser });
      };
    });
  };
  Client.prototype._startHeartbeat = function () {
    var self = this;
    this._stopHeartbeat();
    this._hb = setInterval(function () {
      if (!self.ws || self.ws.readyState !== 1) return;
      if (Date.now() - self._lastPong > 26000) {
        self.onStatus('error', { message: '服务器心跳超时' });
        try { self.ws.close(); } catch (e) {}
        return;
      }
      self.send({ t: 'ping', ts: Date.now() });
    }, 8000);
  };
  Client.prototype._stopHeartbeat = function () { if (this._hb) { clearInterval(this._hb); this._hb = null; } };
  Client.prototype.isOpen = function () { return !!(this.ws && this.ws.readyState === 1); };
  Client.prototype.send = function (obj) {
    if (!this.isOpen()) return false;
    try { this.ws.send(JSON.stringify(obj)); return true; } catch (e) { return false; }
  };
  Client.prototype.close = function () {
    this.closedByUser = true;
    this._stopHeartbeat();
    if (this.ws) {
      try { this.ws.onclose = null; this.ws.onmessage = null; this.ws.onerror = null; this.ws.close(); } catch (e) {}
      this.ws = null;
    }
    this.opened = false;
  };
  root.FrostNet = { Client: Client };
})(window);