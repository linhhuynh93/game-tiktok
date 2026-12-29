// Kiểm thử server: khởi động trên cổng riêng, gọi các API chính, kiểm tra WebSocket nhận sự kiện.
// Chạy: npm test
import { spawn } from 'node:child_process';
import { WebSocket } from 'ws';
import assert from 'node:assert/strict';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';

const PORT = 3990 + Math.floor(Math.random() * 9);
const base = `http://localhost:${PORT}`;
const STATE_FILE = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'tlg-')), 'state.json');
const srv = spawn(process.execPath, ['server/index.js'], { env: { ...process.env, PORT: String(PORT), STATE_FILE }, stdio: ['ignore', 'pipe', 'pipe'] });
let out = '';
srv.stdout.on('data', (d) => (out += d));
srv.stderr.on('data', (d) => (out += d));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const post = (p, b) => fetch(base + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }).then(async (r) => ({ status: r.status, body: await r.json() }));
let passed = 0;
async function t(name, fn) {
  try { await fn(); passed++; console.log('  ✔', name); } catch (e) { console.log('  ✘', name, '\n    ', e.message); process.exitCode = 1; }
}

try {
  for (let i = 0; i < 50 && !out.includes('đang chạy'); i++) await sleep(100);
  console.log(`Server test trên cổng ${PORT}`);

  const ws = new WebSocket(`ws://localhost:${PORT}/ws`);
  const msgs = [];
  ws.on('message', (m) => msgs.push(JSON.parse(m)));
  await new Promise((r) => ws.on('open', r));
  await sleep(200);

  await t('WebSocket gửi hello + danh sách game', () => {
    const h = msgs.find((m) => m.kind === 'hello');
    assert.ok(h, 'không có hello');
    assert.equal(h.config.games.length, 20);
  });
  await t('Trang tĩnh: game.html, control.html, engine, matter', async () => {
    for (const p of ['/game.html', '/control.html', '/core/engine.js', '/vendor/matter.js', '/games/tug.js', '/data/quiz.json']) {
      const r = await fetch(base + p);
      assert.equal(r.status, 200, p);
    }
  });
  await t('Chặn path traversal', async () => {
    const r = await fetch(base + '/..%2f..%2fconfig.json');
    assert.notEqual(r.status, 200);
  });
  await t('Giả lập quà -> chuẩn hoá tier + phát WS', async () => {
    const r = await post('/api/sim', { type: 'gift', user: { id: 'u1', name: 'Lan' }, count: 2, gift: { name: 'Donut', coins: 30 } });
    assert.equal(r.status, 200);
    assert.equal(r.body.ev.gift.tier, 3);
    assert.equal(r.body.ev.power, 60);
    await sleep(100);
    assert.ok(msgs.find((m) => m.kind === 'event' && m.ev.id === r.body.ev.id), 'WS không nhận event');
  });
  await t('Tier theo bậc xu (1/5/30/500)', async () => {
    for (const [coins, tier] of [[1, 1], [4, 1], [5, 2], [29, 2], [30, 3], [499, 3], [500, 4], [29999, 4]]) {
      const r = await post('/api/sim', { type: 'gift', user: { id: 'u', name: 'U' }, gift: { name: 'x', coins } });
      assert.equal(r.body.ev.gift.tier, tier, `coins ${coins}`);
    }
  });
  await t('Lọc từ cấm trong comment và tên', async () => {
    const r = await post('/api/sim', { type: 'comment', user: { id: 'u2', name: 'vcl bot' }, text: 'đm hay quá vlog' });
    assert.equal(r.body.ev.text, '*** hay quá vlog');
    assert.equal(r.body.ev.user.name, '*** bot');
  });
  await t('Từ chối sự kiện sai loại', async () => {
    const r = await post('/api/sim', { type: 'hack', user: { id: 'x' } });
    assert.equal(r.status, 400);
  });
  await t('Đổi game -> WS switch, game lạ bị từ chối', async () => {
    const r = await post('/api/game', { game: 'quiz' });
    assert.equal(r.status, 200);
    await sleep(100);
    assert.ok(msgs.find((m) => m.kind === 'switch' && m.game === 'quiz'));
    const bad = await post('/api/game', { game: 'nope' });
    assert.equal(bad.status, 400);
    await post('/api/game', { game: 'tug' });
  });
  await t('Lưu / đọc trạng thái', async () => {
    await fetch(base + '/api/state/test_smoke', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ value: { a: 1 } }) });
    const r = await (await fetch(base + '/api/state/test_smoke')).json();
    assert.deepEqual(r.value, { a: 1 });
    const bad = await fetch(base + '/api/state/..%2Fx');
    assert.equal(bad.status, 400);
  });
  await t('Demo bật/tắt sinh sự kiện', async () => {
    const before = msgs.filter((m) => m.kind === 'event').length;
    await post('/api/demo', { on: true });
    await sleep(1200);
    await post('/api/demo', { on: false });
    const after = msgs.filter((m) => m.kind === 'event' && m.ev.source === 'demo').length;
    assert.ok(after >= 2, `chỉ có ${after} sự kiện demo`);
    assert.ok(msgs.filter((m) => m.kind === 'event').length > before);
  });
  await t('Random hàng loạt (repeat=50)', async () => {
    const r = await post('/api/sim', { random: true, repeat: 50 });
    assert.equal(r.status, 200);
  });
  await t('AI không có key -> trả null (game dùng nội dung soạn sẵn)', async () => {
    const r = await post('/api/ai/chat', { name: 'Lan', text: 'chào' });
    assert.equal(r.status, 200);
    assert.ok('result' in r.body);
  });
  await t('Phần cứng tắt -> không gửi', async () => {
    const r = await post('/api/hardware', { action: 'claw' });
    assert.equal(r.body.ok, false);
  });
  ws.close();
} finally {
  srv.kill();
  console.log(`\n${passed} bài kiểm tra đạt${process.exitCode ? ' – CÓ LỖI' : ''}`);
}
