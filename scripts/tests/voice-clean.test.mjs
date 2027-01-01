import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { MODEL, findModel, levels, noiseFloor, parseArgs } from '../voice-clean.mjs';

test('Đo được nền và lời khi nửa file lặng, nửa file to', () => {
  const pcm = Float32Array.from({ length: 32000 }, (_, i) => (i < 16000 ? 0.001 : 0.1) * (i % 2 ? 1 : -1));
  const m = levels(pcm);
  assert.equal(m.nenDb, -60); assert.equal(m.loiDb, -20); assert.equal(m.chenhDb, 40);
  assert.equal(levels(new Float32Array(3)), null);
});

test('Tham số sai thì dừng trước khi chạy', () => {
  assert.throws(() => parseArgs([]), /--in/);
  assert.throws(() => parseArgs(['--in', 'a.wav', '--muc', 'cuc-manh']), /--muc/);
  assert.throws(() => parseArgs(['--in', 'a.mp4', '--tach-nhac', '--ghep-video']), /lọc ồn/);
  assert.equal(parseArgs(['--in', 'a.wav', '--video-mau']).mau, true);
});

test('Chỉ nhận mô hình khi đủ file trên đĩa', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vc-'));
  try {
    const snap = path.join(root, 'hf', `models--${MODEL.repo.replace('/', '--')}`, 'snapshots', 'x');
    fs.mkdirSync(snap, { recursive: true });
    fs.writeFileSync(path.join(snap, MODEL.files[0]), '');
    assert.equal(findModel([path.join(root, 'hf')], []), null);
    fs.writeFileSync(path.join(snap, MODEL.files[1]), '');
    assert.equal(findModel([path.join(root, 'hf')], []).kieu, 'hf');
    const ck = path.join(root, 'torch', 'hub', 'checkpoints'); fs.mkdirSync(ck, { recursive: true });
    fs.writeFileSync(path.join(ck, MODEL.hubFile), '');
    assert.equal(findModel([], [path.join(root, 'torch')]).kieu, 'torch');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('Ngưỡng ồn bám nền đo được và chừa giọng', () => {
  assert.equal(noiseFloor({ nenDb: -50, loiDb: -24 }), -42);
  assert.equal(noiseFloor({ nenDb: -30, loiDb: -24 }), -39);
  assert.equal(noiseFloor({ nenDb: -100, loiDb: -24 }), -80);
});
