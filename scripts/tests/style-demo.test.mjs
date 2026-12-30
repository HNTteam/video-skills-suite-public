import assert from 'node:assert/strict';
import test from 'node:test';
import { readableInk, soften } from '../../tracks/01-remotion-social/src/templates/style-demo/palette.mjs';

test('Demo Na Mít dùng chữ tối trên nền be kể cả khi nạp cấu hình cũ', () => {
  for (const amount of [0, 0.05, 0.12]) {
    const bg = soften('#AC9C84', amount);
    assert.equal(readableInk(bg), '#1A1917');
    assert.equal(readableInk(bg, '#F4F1EA'), '#1A1917');
  }
});

test('Nhãn và số lớn kiểm tra màu trên đúng nền đang hiển thị', () => {
  assert.equal(readableInk('#E4C414', '#AC9C84'), '#1A1917');
  assert.equal(readableInk('#0C5CA4', '#040404'), '#F4F1EA');
  assert.equal(readableInk('#AC9C84', '#E4C414', 3), '#1A1917');
});

test('Giữ màu chữ đủ rõ và hỗ trợ nền trung tính, mã màu 3 chữ số', () => {
  assert.equal(readableInk('#fff', '#404045'), '#404045');
  assert.equal(readableInk('#040404', '#F4F1EA'), '#F4F1EA');
  assert.equal(readableInk('#777'), '#000000');
  assert.equal(soften('#abc', 0), '#aabbcc');
});

