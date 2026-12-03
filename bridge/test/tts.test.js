import { test } from 'node:test';
import assert from 'node:assert/strict';
import { speechText, TtsService, tiktokSpeech, loadTtsConfig } from '../src/tts.js';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { ProfanityFilter } from '../src/profanity.js';

const filter = new ProfanityFilter(['địt', 'dcm', 'fuck', 'ditmemay']);

test('speechText keeps normal Vietnamese lines', () => {
  assert.equal(speechText('Ê Lan_99, vô đây làm gì?', filter), 'Ê Lan 99, vô đây làm gì?');
  assert.equal(speechText('Mày hả bưởi!!!', filter), 'Mày hả bưởi!');
});

test('speechText drops emoji, urls and reads # as "số"', () => {
  assert.equal(speechText('Lính #1234 🔥🔥 https://x.y/z tới', filter), 'Lính số 1234 tới');
});

test('speechText removes profanity instead of reading stars', () => {
  assert.equal(speechText('Bay đi dcm Lan', filter), 'Bay đi Lan');
  assert.equal(speechText('fuck', filter), '');
  assert.equal(speechText('ditmemay', filter), '');
});

test('speechText squashes spam and never starts with a dash', () => {
  assert.equal(speechText('hahaaaaaaa', filter), 'hahaa');
  assert.equal(speechText('--rate 999 xin chào', filter), 'rate 999 xin chào');
});

test('speechText limits length at a word boundary', () => {
  const t = speechText('một hai ba bốn năm sáu bảy tám chín mười', filter, 20);
  assert.ok([...t].length <= 20);
  assert.ok(!t.endsWith(' '));
});

test('TtsService disabled engine answers without throwing', async () => {
  const tts = new TtsService({ engine: 'none', cacheDir: 'cache/tts-test' }, { filter, root: '/tmp' });
  assert.deepEqual(await tts.synth('xin chào'), { ok: false, error: 'tts disabled' });
});

const okFetch = (calls) => async (url, opts) => {
  calls.push({ url, opts });
  return { status: 200, json: async () => ({ status_code: 0, data: { v_str: Buffer.from('MP3DATA').toString('base64') } }) };
};
const tk = { sessionId: 'abc', voice: 'BV074_streaming', hosts: ['h1.test', 'h2.test'], timeoutMs: 1000 };

test('tiktokSpeech sends voice, encoded text and the session cookie', async () => {
  const calls = [];
  const buf = await tiktokSpeech('Mày hả bưởi & bạn', tk, okFetch(calls));
  assert.equal(buf.toString(), 'MP3DATA');
  const u = new URL(calls[0].url);
  assert.equal(u.host, 'h1.test');
  assert.equal(u.searchParams.get('text_speaker'), 'BV074_streaming');
  assert.equal(u.searchParams.get('req_text'), 'Mày hả bưởi & bạn');
  assert.equal(calls[0].opts.headers.Cookie, 'sessionid=abc');
});

test('tiktokSpeech tries the next host on network errors and reports TikTok codes', async () => {
  const hosts = [];
  const flaky = async (url) => {
    hosts.push(new URL(url).host);
    if (hosts.length === 1) throw new Error('ECONNRESET');
    return { status: 200, json: async () => ({ status_code: 1, status_msg: 'Couldn’t load speech' }) };
  };
  await assert.rejects(tiktokSpeech('xin chào', tk, flaky), (e) => e.code === 1 && /sessionid/.test(e.message));
  assert.deepEqual(hosts, ['h1.test', 'h2.test']);
});

test('TtsService falls back to macOS say and stops calling TikTok after a dead session', { skip: process.platform !== 'darwin' }, async () => {
  let n = 0;
  const dead = async () => { n++; return { status: 200, json: async () => ({ status_code: 1 }) }; };
  const root = mkdtempSync(path.join(tmpdir(), 'tts-'));
  const cfg = loadTtsConfig('/nonexistent');
  const tts = new TtsService({ ...cfg, engine: 'tiktok' }, { filter, root, sessionId: 'x', fetchImpl: dead });
  const r1 = await tts.synth('xin chào bạn');
  assert.equal(r1.ok, true);
  assert.equal(r1.engine, 'say');
  assert.equal(tts.remote, null);
  await tts.synth('câu thứ hai');
  assert.equal(n, 1);
  rmSync(root, { recursive: true, force: true });
});

test('TtsService with engine tiktok but no sessionid uses the macOS voice', () => {
  const tts = new TtsService({ ...loadTtsConfig('/nonexistent'), engine: 'tiktok' }, { filter, root: '/tmp', sessionId: '', platform: 'darwin' });
  assert.equal(tts.remote, null);
  assert.equal(tts.enabled, true);
});

test('TtsService on Windows keeps the Google MP3 (no afconvert)', async () => {
  const { mkdtempSync, readFileSync } = await import('node:fs');
  const os = await import('node:os');
  const dir = mkdtempSync(path.join(os.tmpdir(), 'tts-win-'));
  const mp3 = Buffer.alloc(400, 7);
  const fetchImpl = async () => ({ status: 200, arrayBuffer: async () => mp3 });
  const tts = new TtsService({ ...loadTtsConfig('/nonexistent'), engine: 'google', cacheDir: dir },
    { filter, root: dir, fetchImpl, platform: 'win32' });
  const r = await tts.synth('Xin chào Lan');
  assert.equal(r.ok, true);
  assert.equal(r.engine, 'google');
  assert.ok(r.path.endsWith('.mp3'));
  assert.deepEqual(readFileSync(r.path), mp3);
  const again = await tts.synth('Xin chào Lan');
  assert.equal(again.cached, true);
});
