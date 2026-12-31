import test from 'node:test';
import assert from 'node:assert/strict';
import { planVibes, vibeToQuery } from '../bgm-gen.mjs';
import { bgmGain, buildBgmBlocks } from '../../tracks/01-remotion-social/src/templates/cartoon-edutainment/bgmBlocks.ts';

test('Chỉ ghi vibe ở cảnh đổi không khí, các cảnh sau giữ nhạc', () => {
  const q = planVibes([{}, {bgmVibe:'căng thẳng'}, {caption:'cà phê'}, {bgmVibe:'mộc mạc'}, {}]).map(v => v.query);
  assert.equal(new Set(q.slice(0,3)).size, 1);
  assert.equal(q[3], q[4]);
  assert.notEqual(q[2], q[3]);
});

test('Tiếng Việt có vần ai không bị hiểu thành công nghệ', () => {
  assert.doesNotMatch(vibeToQuery('hai chị em sáng mai'), /tech/);
});

test('Cảnh liền nhau cùng bài thành một khối, bài khác đan chéo, chỗ trống giữ im lặng', () => {
  const s = file => ({durationSec:3, ...(file ? {bgmAudio:file} : {})});
  const blocks = buildBgmBlocks([s('a'),s('a'),s('a'),s('b')],30);
  assert.deepEqual(blocks.map(b => [b.file,b.from,b.frames]),[['a',0,276],['b',264,96]]);
  assert.equal(bgmGain(90,blocks[0]),1);
  assert.equal(bgmGain(270,blocks[0]) + bgmGain(6,blocks[1]),1);
  assert.deepEqual(buildBgmBlocks([s('a'),s(),s('b')],30).map(b => [b.from,b.frames]),[[0,90],[180,90]]);
});
