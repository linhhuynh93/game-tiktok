// WebSocket hub: Unity (and any debug client) connects here and receives
// every event as one JSON text message.
import { WebSocketServer } from 'ws';
import { log } from './log.js';

export class Hub {
  /**
   * @param {object} opts
   * @param {number} opts.port
   * @param {string} opts.host
   * @param {string} opts.mode  'tiktok' | 'simulate'
   * @param {(msg: any) => void} [opts.onInject] handler for {type:"inject"} messages; null = disabled
   */
  constructor({ port, host, mode, onInject = null }) {
    this.mode = mode;
    this.onInject = onInject;
    this.lastStatus = null;
    this.wss = new WebSocketServer({ port, host });
    this.wss.on('listening', () => log.info(`WebSocket: ws://${host}:${port}`));
    this.wss.on('error', (err) => {
      log.error(`WebSocket server lỗi: ${err.message}`);
      process.exitCode = 1;
    });
    this.wss.on('connection', (ws, req) => this.#onConnection(ws, req));
    this.heartbeat = setInterval(() => this.#ping(), 15_000);
  }

  #onConnection(ws, req) {
    ws.isAlive = true;
    ws.on('pong', () => (ws.isAlive = true));
    log.info(`Client kết nối (${req.socket.remoteAddress}), tổng: ${this.wss.clients.size}`);
    ws.send(JSON.stringify({ type: 'hello', protocol: 1, mode: this.mode, inject: Boolean(this.onInject) }));
    if (this.lastStatus) ws.send(JSON.stringify(this.lastStatus));

    ws.on('message', (buf) => {
      if (!this.onInject) return;
      let msg;
      try {
        msg = JSON.parse(buf.toString());
      } catch {
        return;
      }
      if (msg?.type === 'inject' && msg.event) this.onInject(msg.event);
    });
    ws.on('close', () => log.info(`Client ngắt, còn: ${this.wss.clients.size}`));
    ws.on('error', () => {});
  }

  #ping() {
    for (const ws of this.wss.clients) {
      if (!ws.isAlive) {
        ws.terminate();
        continue;
      }
      ws.isAlive = false;
      ws.ping();
    }
  }

  broadcast(obj) {
    const data = JSON.stringify(obj);
    for (const ws of this.wss.clients) {
      if (ws.readyState === ws.OPEN) ws.send(data);
    }
  }

  status(state, extra = {}) {
    this.lastStatus = { type: 'status', state, ...extra, ts: Math.floor(Date.now() / 1000) };
    this.broadcast(this.lastStatus);
  }

  get clientCount() {
    return this.wss.clients.size;
  }

  close() {
    clearInterval(this.heartbeat);
    for (const ws of this.wss.clients) ws.terminate();
    return new Promise((r) => this.wss.close(() => r()));
  }
}
