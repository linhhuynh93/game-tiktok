import { test } from 'node:test';
import assert from 'node:assert/strict';
import { speechText, TtsService } from '../src/tts.js';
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
