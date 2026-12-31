import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { forTrack, item, sections, stepOf } from '../next-step.mjs';

const md = fs.readFileSync(new URL('../../MASTER_PROMPT_VI.md', import.meta.url), 'utf8').replaceAll('\r\n', '\n');

test('Cắt đủ 7 bước và luật từ Mục A, không sót chữ', () => {
  const s = sections(md);
  for (const k of ['0', '1', '2', '3', '4', '5', '6', 'luat']) assert.ok(s[k]?.length > 150, k);
  const body = md.slice(md.indexOf('\n## A.')).match(/```text\n([\s\S]*?)\n```/)[1];
  assert.equal(['0', '1', '2', '3', '4', '5', '6', 'luat'].map((k) => s[k]).join('\n\n'), body.slice(body.indexOf('BƯỚC 0')).trim());
});

test('Bước suy từ lời duyệt còn hiệu lực', () => {
  assert.equal(stepOf({ gates: {} }), 1);
  assert.equal(stepOf({ gates: { plan: {} } }), 2);
  assert.equal(stepOf({ gates: { plan: {}, voice: {} } }), 3);
  assert.equal(stepOf({ gates: { plan: {}, voice: {} }, renderKey: 'r', demoKey: 'd' }), 4);
  const ok = { gates: { plan: {}, voice: {}, demo: {} }, renderKey: 'r', demoKey: 'd', approved: true };
  assert.equal(stepOf(ok), 5);
  assert.equal(stepOf({ ...ok, stages: { deliver: { status: 'DONE' } } }), 6);
});

test('Hướng khác không phải đọc phần hoạt hình 2D', () => {
  const s = sections(md);
  for (const k of ['2', '3']) {
    assert.ok(!forTrack(s[k], 'trading-chart').includes('mascot:poses') && !forTrack(s[k], 'trading-chart').includes('cungBeats'));
    assert.equal(forTrack(s[k], 'cartoon-edutainment'), s[k]);
  }
  assert.ok(forTrack(s[2], 'trading-chart').includes('CỔNG 2'));
});

test('Lấy được từng mục lẻ', () => {
  for (const id of ['0', 'B1', 'B13', 'C1', 'C4', 'D', 'E']) assert.ok(item(md, id)?.length > 80, id);
  assert.equal(item(md, 'Z9'), null);
});
