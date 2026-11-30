#!/usr/bin/env node
// Debug client: print every message the bridge sends (acts like Unity).
//   node src/tail.js [ws://localhost:8765]
//   node src/tail.js --inject '{"type":"gift","user":{"id":"1","name":"Lan_99"},"gift":{"name":"Rose","coins":1,"count":5}}'
import WebSocket from 'ws';

const argv = process.argv.slice(2);
const injectIdx = argv.indexOf('--inject');
const inject = injectIdx >= 0 ? argv.splice(injectIdx, 2)[1] : null;
const url = argv[0] ?? 'ws://127.0.0.1:8765';

const ws = new WebSocket(url);
ws.on('open', () => {
  console.error(`Đã nối ${url}`);
  if (inject) {
    ws.send(JSON.stringify({ type: 'inject', event: JSON.parse(inject) }));
    setTimeout(() => ws.close(), 300);
  }
});
ws.on('message', (buf) => console.log(buf.toString()));
ws.on('close', () => process.exit(0));
ws.on('error', (e) => {
  console.error(`Lỗi: ${e.message}`);
  process.exit(1);
});
