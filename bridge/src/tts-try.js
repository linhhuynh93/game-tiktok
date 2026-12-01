#!/usr/bin/env node
// Quick listen: `npm run tts -- "Mày hả bưởi"` synthesizes with the configured voice and plays it.
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ProfanityFilter } from './profanity.js';
import { TtsService, loadTtsConfig } from './tts.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const envFile = path.join(ROOT, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);
const filter = ProfanityFilter.fromFile(path.join(ROOT, 'config', 'banned-words.txt'));
const tts = new TtsService(loadTtsConfig(path.join(ROOT, 'config', 'tts.json')), { filter, root: ROOT });
const text = process.argv.slice(2).join(' ') || 'Ê Lan 99, mày hả bưởi! Tặng hoa hồng mà tưởng thoát hả?';
console.log(`TTS: ${tts.describe()}`);
const r = await tts.synth(text);
if (!r.ok) { console.error(`Lỗi: ${r.error}`); process.exit(1); }
console.log(`[${r.engine}${r.cached ? ', cache' : ''}] ${r.text}\n→ ${r.path}`);
if (process.platform === 'darwin') execFile('afplay', [r.path]);
