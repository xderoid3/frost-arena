/* 雪境乱斗 · 公共免费联机中继客户端（MQTT over WebSocket）
 * 不需要任何内网穿透 / 自建服务器：通过公共免费 MQTT Broker（默认 EMQX 公共节点）
 * 的主题做大厅匹配、房间通信与房主权威状态广播。
 * 仅实现游戏所需的最小子集：CONNECT / CONNACK / SUBSCRIBE / PUBLISH(QoS0) / PING。
 */
(function (root) {
  'use strict';
  var enc = new TextEncoder();
  var dec = new TextDecoder('utf-8');

  function encodeRemainLen(n) {
    var out = [];
    do {
      var d = n % 128;
      n = Math.floor(n / 128);
      if (n > 0) d |= 128;
      out.push(d);
    } while (n > 0);
    return out;
  }
  function utf8(s) { return enc.encode(String(s)); }
  function fromUtf8(bytes) { return dec.decode(bytes); }

  function MqttClient(opts) {
    opts = opts || {};
    this.url = opts.url || '';
    this.clientId = opts.clientId || ('fa_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4));
    this.onMessage = opts.onMessage || function () {};
    this.onStatus = opts.onStatus || function () {};
    this.ws = null;
    this.buf = new Uint8Array(0);
    this.connected = false;
    this.closedByUser = false;
    this._pid = 1;
    this._subs = {};
    this._hb = null;
    this._lastRx = 0;
    this._pendingResolve = null;
    this._qos1 = {};
    this._qosTimer = null;
  }

  MqttClient.prototype.connect = function (timeoutMs) {
    var self = this;
    return new Promise(function (resolve, reject) {
      self.closedByUser = false;
      self.connected = false;
      self.buf = new Uint8Array(0);
      var settled = false;
      var ws;
      try { ws = new WebSocket(self.url, 'mqtt'); } catch (e) { reject(new Error('无法创建 WebSocket：' + e.message)); return; }
      ws.binaryType = 'arraybuffer';
      self.ws = ws;
      self.onStatus('connecting', { url: self.url });
      var timer = setTimeout(function () {
        if (settled) return;
        settled = true; self._pendingResolve = null;
        try { ws.close(); } catch (e) {}
        self.onStatus('error', { message: '连接公共联机中继超时' });
        reject(new Error('连接公共联机中继超时，请检查网络后重试'));
      }, timeoutMs || 9000);
      sethandlers();
      self._pendingResolve = function (ok, err) {
        if (settled) return;
        settled = true; clearTimeout(timer); self._pendingResolve = null;
        if (ok) {
          self._lastRx = Date.now();
          self._startHb();
          Object.keys(self._subs).forEach(function (t) { if (self._subs[t]) self._sendSubscribe(t); });
          self.onStatus('open', { url: self.url });
          resolve();
        } else {
          self.onStatus('error', { message: err || '公共联机中继拒绝连接' });
          reject(new Error(err || '公共联机中继拒绝连接'));
          try { ws.close(); } catch (e) {}
        }
      };
      function sethandlers() {
        ws.onopen = function () {
          if (settled && self.closedByUser) return;
          self._sendConnect();
        };
        ws.onmessage = function (ev) {
          var data = ev.data;
          if (data instanceof ArrayBuffer) self._onBytes(new Uint8Array(data));
          else if (data && typeof data.arrayBuffer === 'function') {
            data.arrayBuffer().then(function (ab) { self._onBytes(new Uint8Array(ab)); }).catch(function () {});
          }
        };
        ws.onerror = function () {
          if (settled) return;
          if (self._pendingResolve) self._pendingResolve(false, '无法连接公共联机中继');
          else { settled = true; clearTimeout(timer); self.onStatus('error', { message: '无法连接公共联机中继' }); reject(new Error('无法连接公共联机中继')); }
        };
        ws.onclose = function (ev) {
          clearTimeout(timer);
          var wasOpen = self.connected;
          self.connected = false;
          self._stopHb();
          if (!settled) {
            settled = true; self._pendingResolve = null;
            self.onStatus('error', { message: '联机中继连接已断开' });
            reject(new Error('无法连接公共联机中继'));
            return;
          }
          if (wasOpen || !self.closedByUser) self.onStatus('closed', { code: ev && ev.code, byUser: self.closedByUser });
        };
      }
    });
  };

  MqttClient.prototype._sendConnect = function () {
    var cid = utf8(this.clientId);
    var body = new Uint8Array(12 + cid.length);
    body[0] = 0; body[1] = 4; body[2] = 77; body[3] = 81; body[4] = 84; body[5] = 84; // MQTT
    body[6] = 4;       // protocol level 3.1.1
    body[7] = 2;       // clean session
    body[8] = 0; body[9] = 60; // keepalive 60s
    body[10] = (cid.length >> 8) & 255; body[11] = cid.length & 255;
    body.set(cid, 12);
    this._sendPacket(0x10, body);
  };

  MqttClient.prototype._sendPacket = function (firstByte, body) {
    var ws = this.ws;
    if (!ws || ws.readyState !== 1) return false;
    var len = encodeRemainLen(body.length);
    var buf = new Uint8Array(1 + len.length + body.length);
    buf[0] = firstByte;
    for (var i = 0; i < len.length; i++) buf[1 + i] = len[i];
    buf.set(body, 1 + len.length);
    try { ws.send(buf.buffer); return true; } catch (e) { return false; }
  };

  MqttClient.prototype._sendSubscribe = function (topic) {
    var t = utf8(topic);
    var pid = this._pid++;
    if (this._pid > 65000) this._pid = 1;
    var body = new Uint8Array(2 + 2 + t.length + 1);
    body[0] = (pid >> 8) & 255; body[1] = pid & 255;
    body[2] = (t.length >> 8) & 255; body[3] = t.length & 255;
    body.set(t, 4);
    body[4 + t.length] = 1; // QoS 1（关键消息由发布侧 QoS1 投递，客户端 PUBACK 确认；普通消息仍以 QoS0 发布）
    return this._sendPacket(0x82, body);
  };

  MqttClient.prototype.subscribe = function (topic) {
    if (!topic) return;
    this._subs[topic] = true;
    if (this.connected) this._sendSubscribe(topic);
  };

  MqttClient.prototype.unsubscribe = function (topic) {
    delete this._subs[topic];
    if (!this.connected) return;
    var t = utf8(topic);
    var pid = this._pid++;
    if (this._pid > 65000) this._pid = 1;
    var body = new Uint8Array(4 + t.length);
    body[0] = (pid >> 8) & 255; body[1] = pid & 255;
    body[2] = (t.length >> 8) & 255; body[3] = t.length & 255;
    body.set(t, 4);
    this._sendPacket(0xA2, body);
  };

  MqttClient.prototype._nextPid = function () {
    var pid = this._pid++;
    if (this._pid > 65000) this._pid = 1;
    if (this._qos1 && this._qos1[pid]) return this._nextPid();
    return pid;
  };

  MqttClient.prototype._ensureQosTimer = function () {
    var self = this;
    if (this._qosTimer) return;
    this._qosTimer = setInterval(function () {
      if (!self.connected || !self.ws || self.ws.readyState !== 1) return;
      var now = Date.now();
      Object.keys(self._qos1).forEach(function (k) {
        var q = self._qos1[k];
        if (!q) return;
        if (now < q.next) return;
        if (q.tries >= 6) { delete self._qos1[k]; return; }
        q.tries++;
        q.next = now + 1200;
        self._sendPacket(q.first, q.body);
      });
      if (!Object.keys(self._qos1).length && self._qosTimer) { clearInterval(self._qosTimer); self._qosTimer = null; }
    }, 500);
  };

  // qos 默认 0；传入 1 时带报文 ID 并等待 PUBACK，未确认会定时重发（用于结算 / 开始 / 退出等关键消息）
  MqttClient.prototype.publish = function (topic, obj, qos) {
    if (!this.connected) return false;
    qos = qos || 0;
    var t = utf8(topic);
    var payload = utf8(JSON.stringify(obj));
    if (qos === 1) {
      var pid = this._nextPid();
      var qbody = new Uint8Array(4 + t.length + payload.length);
      qbody[0] = (t.length >> 8) & 255; qbody[1] = t.length & 255;
      qbody.set(t, 2);
      qbody[2 + t.length] = (pid >> 8) & 255; qbody[3 + t.length] = pid & 255;
      qbody.set(payload, 4 + t.length);
      var ok = this._sendPacket(0x32, qbody);
      if (ok) {
        this._qos1[pid] = { first: 0x32, body: qbody, tries: 0, next: Date.now() + 1200 };
        this._ensureQosTimer();
      }
      return ok;
    }
    var body = new Uint8Array(2 + t.length + payload.length);
    body[0] = (t.length >> 8) & 255; body[1] = t.length & 255;
    body.set(t, 2);
    body.set(payload, 2 + t.length);
    return this._sendPacket(0x30, body);
  };

  /* 发布保留消息（retained，QoS1）：公共 Broker 会把最后一条保留消息存下来，
   * 后来订阅该主题的客户端立刻收到 —— 用于「账号云存档」这类无后端持久化。
   * obj 传对象按 JSON 序列化；传空字符串则清除该主题的保留消息。
   * cb(topic) 在收到 PUBACK 后回调（未确认时会按 QoS1 规则重发）。 */
  MqttClient.prototype.publishRetained = function (topic, obj, cb) {
    if (!this.connected) return false;
    var t = utf8(topic);
    var text = obj === '' || obj == null ? '' : (typeof obj === 'string' ? obj : JSON.stringify(obj));
    var payload = utf8(text);
    var pid = this._nextPid();
    var body = new Uint8Array(4 + t.length + payload.length);
    body[0] = (t.length >> 8) & 255; body[1] = t.length & 255;
    body.set(t, 2);
    body[2 + t.length] = (pid >> 8) & 255; body[3 + t.length] = pid & 255;
    body.set(payload, 4 + t.length);
    var first = 0x33; // PUBLISH | QoS1 | RETAIN
    var ok = this._sendPacket(first, body);
    if (ok) {
      this._qos1[pid] = { first: first, body: body, tries: 0, next: Date.now() + 1200, cb: cb || null };
      this._ensureQosTimer();
    }
    return ok;
  };

  MqttClient.prototype._startHb = function () {
    var self = this;
    this._stopHb();
    this._hb = setInterval(function () {
      if (!self.connected || !self.ws || self.ws.readyState !== 1) return;
      if (Date.now() - self._lastRx > 50000) {
        self.onStatus('error', { message: '公共联机中继心跳超时' });
        try { self.ws.close(); } catch (e) {}
        return;
      }
      self._sendPacket(0xC0, new Uint8Array(0));
    }, 15000);
  };
  MqttClient.prototype._stopHb = function () { if (this._hb) { clearInterval(this._hb); this._hb = null; } };

  MqttClient.prototype._onBytes = function (bytes) {
    var nb = new Uint8Array(this.buf.length + bytes.length);
    nb.set(this.buf); nb.set(bytes, this.buf.length);
    this.buf = nb;
    this._parse();
  };

  MqttClient.prototype._parse = function () {
    while (this.buf.length >= 2) {
      var mult = 1, rem = 0, pos = 1, done = false;
      while (pos < this.buf.length) {
        var b = this.buf[pos++];
        rem += (b & 127) * mult; mult *= 128;
        if ((b & 128) === 0) { done = true; break; }
        if (pos > 5) { this.buf = new Uint8Array(0); return; }
      }
      if (!done) return;
      if (this.buf.length < pos + rem) return;
      var packet = this.buf.slice(0, pos + rem);
      this.buf = this.buf.slice(pos + rem);
      this._handlePacket(packet, pos);
    }
  };

  MqttClient.prototype._handlePacket = function (packet, hdrEnd) {
    var type = packet[0] >> 4;
    var body = packet.subarray(hdrEnd);
    this._lastRx = Date.now();
    if (type === 2) { // CONNACK
      this.connected = body.length >= 2 && body[1] === 0;
      if (this._pendingResolve) {
        this._pendingResolve(this.connected, this.connected ? null : ('公共联机中继拒绝连接（rc=' + (body[1] || 0) + '）'));
      }
    } else if (type === 3) { // PUBLISH
      var qos = (packet[0] >> 1) & 3;
      if (body.length < 2) return;
      var tl = (body[0] << 8) | body[1];
      if (body.length < 2 + tl) return;
      var topic = fromUtf8(body.subarray(2, 2 + tl));
      var off = 2 + tl;
      if (qos > 0) {
        if (body.length < off + 2) return;
        var pid = (body[off] << 8) | body[off + 1];
        off += 2;
        if (qos === 1) {
          this._sendPacket(0x40, new Uint8Array([(pid >> 8) & 255, pid & 255]));
        }
      }
      var txt = fromUtf8(body.subarray(off));
      var obj;
      try { obj = JSON.parse(txt); } catch (e) { return; }
      try { this.onMessage(topic, obj); } catch (e) { if (root.console) console.error(e); }
    } else if (type === 4) { // PUBACK
      if (body.length >= 2) {
        var ackPid = (body[0] << 8) | body[1];
        if (this._qos1 && this._qos1[ackPid]) {
          var q1 = this._qos1[ackPid];
          delete this._qos1[ackPid];
          if (q1.cb) { try { q1.cb(); } catch (e) {} }
        }
      }
    } else if (type === 9) {
      // SUBACK：忽略
    } else if (type === 6) {
      // PUBREL (QoS2) → PUBCOMP
      if (body.length >= 2) this._sendPacket(0x70, new Uint8Array([body[0], body[1]]));
    }
  };

  MqttClient.prototype.isOpen = function () { return !!(this.connected && this.ws && this.ws.readyState === 1); };

  MqttClient.prototype.close = function () {
    this.closedByUser = true;
    this.connected = false;
    this._stopHb();
    if (this._qosTimer) { clearInterval(this._qosTimer); this._qosTimer = null; }
    this._qos1 = {};
    this._pendingResolve = null;
    if (this.ws) {
      try { this.ws.onclose = null; this.ws.onmessage = null; this.ws.onerror = null; this.ws.onopen = null; this.ws.close(); } catch (e) {}
      this.ws = null;
    }
    this.buf = new Uint8Array(0);
  };

  root.FrostNet = { MqttClient: MqttClient, encodeRemainLen: encodeRemainLen };
})(window);